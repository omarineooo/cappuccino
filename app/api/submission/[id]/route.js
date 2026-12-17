import { NextResponse } from 'next/server';

export async function GET(request, { params }) {
  const { id } = await params;

  const base = (process.env.JUDGE0_URL || '').replace(/\/+$/, '');
  const key = process.env.JUDGE0_KEY || '';
  const host = process.env.JUDGE0_HOST || '';

  if (!base) {
    return NextResponse.json(
      {
        error: 'Judge0 is not connected. Set JUDGE0_URL in .env.local.',
        missing: ['JUDGE0_URL'],
      },
      { status: 503 }
    );
  }

  const headers = {};
  if (key) {
    headers['X-RapidAPI-Key'] = key;
    if (host) headers['X-RapidAPI-Host'] = host;
  }

  try {
    const response = await fetch(
      `${base}/submissions/${encodeURIComponent(id)}?base64_encoded=false&fields=status,stdout,stderr,compile_output,time,memory`,
      { headers, cache: 'no-store' }
    );

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 400);
      return NextResponse.json(
        { error: `Judge0 rejected the request (${response.status})`, detail },
        { status: 502 }
      );
    }

    const data = await response.json();
    const statusId = data?.status?.id ?? null;

    return NextResponse.json({
      result: {
        statusId,
        statusLabel: data?.status?.description || null,
        // 1 = في الطابور، 2 = بيتنفّذ
        done: typeof statusId === 'number' ? statusId >= 3 : false,
        stdout: data?.stdout || '',
        stderr: data?.stderr || '',
        compileOutput: data?.compile_output || '',
        time: data?.time || null,
        memory: data?.memory || null,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Cannot ask Judge0 for the result.',
        detail: String(error?.message || error),
      },
      { status: 502 }
    );
  }
}
