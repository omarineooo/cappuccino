import { NextResponse } from 'next/server';

// rate limit بسيط في الذاكرة: 5 طلبات في الدقيقة للـIP الواحد.
// على Vercel كل instance ليها ذاكرتها، فده حماية أساسية مش بديل عن حماية حقيقية.
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = 5;
const hits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const entry = hits.get(ip) || { count: 0, resetAt: now + WINDOW_MS };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + WINDOW_MS;
  }
  entry.count += 1;
  hits.set(ip, entry);
  return entry.count > MAX_REQUESTS;
}

function clip(value, limit) {
  const text = String(value || '');
  return text.length > limit ? `${text.slice(0, limit)}\n...(اتقص)` : text;
}

const SYSTEM_PROMPT = `انت مدرّب ICPC مصري بتشرح لطلبة جامعات بالعربي المصري البسيط.
هتستلم مسألة، كود الطالب، الحكم عليه، وممكن فكرة الطالب.
المطلوب:
1. قول غلطته فين بالظبط (منطق، حدود، قراءة إدخال، تعقيد، تفاصيل لغة).
2. اشرح الفكرة الصح اللي ناقصته من غير ما تكتب الحل كامل.
3. اقترح خطوة واحدة يعملها دلوقتي.
4. 3 لـ6 جمل قصيرة، من غير مقدمات ولا مجاملات.`;

export async function POST(request) {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'الشرح محتاج مفتاح AI. حط AI_API_KEY و AI_MODEL و AI_API_URL في .env.local وشغّل السيرفر تاني.',
        missing: ['AI_API_KEY'],
      },
      { status: 503 }
    );
  }

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'local';

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'كترت طلبات الشرح. استنى دقيقة وجرّب تاني.' },
      { status: 429 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'الطلب مش JSON صالح' }, { status: 400 });
  }

  const { problem, code, language, verdict, approach } = body || {};
  if (!problem?.name || !code) {
    return NextResponse.json({ error: 'ناقص بيانات المسألة أو الكود' }, { status: 400 });
  }

  const baseUrl = (process.env.AI_API_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const userPrompt = [
    `المسألة: ${problem.name} (${problem.id || ''})`,
    problem.statement ? `نص المسألة:\n${clip(problem.statement, 3000)}` : '',
    problem.inputFormat ? `الإدخال: ${clip(problem.inputFormat, 600)}` : '',
    problem.outputFormat ? `الإخراج: ${clip(problem.outputFormat, 600)}` : '',
    `اللغة: ${language || 'cpp'}`,
    `الحكم: ${verdict || 'غير معروف'}`,
    approach ? `فكرة الطالب اللي كتبها: ${clip(approach, 800)}` : '',
    `كود الطالب:\n\`\`\`\n${clip(code, 4000)}\n\`\`\``,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 700,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      return NextResponse.json(
        { error: `مزود الـAI رفض الطلب (${response.status})`, detail },
        { status: 502 }
      );
    }

    const data = await response.json();
    const explanation = data?.choices?.[0]?.message?.content?.trim();

    if (!explanation) {
      return NextResponse.json({ error: 'الـAI مرجّعش شرح' }, { status: 502 });
    }

    return NextResponse.json({ explanation, model });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'مش قادرين نوصل لمزود الـAI. راجع AI_API_URL والمفتاح.',
        detail: String(error?.message || error),
      },
      { status: 502 }
    );
  }
}
