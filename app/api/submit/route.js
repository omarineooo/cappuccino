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
        error: 'Judge0 is not connected. Set JUDGE0_URL in .env.local and real judging will work.',
        missing: ['JUDGE0_URL'],
      },
      { status: 503 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body is not valid JSON' }, { status: 400 });
  }

  const { source_code: sourceCode, language_id: languageId, stdin } = body || {};

  if (!sourceCode || typeof sourceCode !== 'string') {
    return NextResponse.json({ error: 'No code in the request' }, { status: 400 });
  }
  if (!languageId) {
    return NextResponse.json({ error: 'No language selected' }, { status: 400 });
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
        { error: `Judge0 rejected the request (${response.status})`, detail },
        { status: 502 }
      );
    }

    const data = await response.json();
    if (!data?.token) {
      return NextResponse.json({ error: 'Judge0 returned no token' }, { status: 502 });
    }

    return NextResponse.json({ token: data.token });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Cannot reach Judge0. Check that the server is running and the URL is correct.',
        detail: String(error?.message || error),
      },
      { status: 502 }
    );
  }
}
