import { NextResponse } from 'next/server';

function judge0Config() {
  const base = (process.env.JUDGE0_URL || '').replace(/\/+$/, '');
  const key = process.env.JUDGE0_KEY || '';
  const host = process.env.JUDGE0_HOST || '';
  return { base, key, host };
}

export async function POST(request) {
  const { base, key, host } = judge0Config();

  if (!base) {
    return NextResponse.json(
      {
        error: 'Judge0 مش متوصّل. حط JUDGE0_URL في .env.local، وبعدها الحكم هيشتغل حقيقي.',
        missing: ['JUDGE0_URL'],
      },
      { status: 503 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'الطلب مش JSON صالح' }, { status: 400 });
  }

  const { source_code: sourceCode, language_id: languageId, stdin } = body || {};

  if (!sourceCode || typeof sourceCode !== 'string') {
    return NextResponse.json({ error: 'مفيش كود في الطلب' }, { status: 400 });
  }
  if (!languageId) {
    return NextResponse.json({ error: 'مفيش لغة محددة' }, { status: 400 });
  }

  const headers = { 'content-type': 'application/json' };
  if (key) {
    headers['X-RapidAPI-Key'] = key;
    if (host) headers['X-RapidAPI-Host'] = host;
  }

  try {
    const response = await fetch(`${base}/submissions?base64_encoded=false&wait=false`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        source_code: sourceCode,
        language_id: Number(languageId),
        stdin: stdin || '',
        cpu_time_limit: 5,
        wall_time_limit: 10,
        memory_limit: 128000,
      }),
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 400);
      return NextResponse.json(
        { error: `Judge0 رفض الطلب (${response.status})`, detail },
        { status: 502 }
      );
    }

    const data = await response.json();
    if (!data?.token) {
      return NextResponse.json({ error: 'Judge0 مرجّعش token' }, { status: 502 });
    }

    return NextResponse.json({ token: data.token });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'مش قادرين نوصل لـJudge0. اتأكد إن السيرفر شغال والـURL صح.',
        detail: String(error?.message || error),
      },
      { status: 502 }
    );
  }
}
