// أدوات مشتركة بين route بيجيب نص المسألة وscript الاستيراد.
// الملف .mjs عشان يشتغل في Next وفي node سوا.

export function htmlToText(html) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h1|h2|h3|tr|pre)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function sliceBetween(html, startMarker, endMarkers) {
  const start = html.indexOf(startMarker);
  if (start === -1) return '';
  let end = html.length;
  for (const marker of endMarkers) {
    const found = html.indexOf(marker, start + startMarker.length);
    if (found !== -1 && found < end) end = found;
  }
  return html.slice(start + startMarker.length, end);
}

export function extractStatement(html) {
  const body = sliceBetween(html, '<div class="problem-statement">', [
    '<script',
    '<div class="input-specification">',
  ]);

  const inputFormat = htmlToText(
    sliceBetween(html, '<div class="input-specification">', [
      '<div class="output-specification">',
      '<div class="sample-test">',
    ])
  );
  const outputFormat = htmlToText(
    sliceBetween(html, '<div class="output-specification">', [
      '<div class="sample-test">',
      '<div class="note">',
    ])
  );

  return {
    statement: htmlToText(body),
    inputFormat: inputFormat.replace(/^Input\s*/i, '') || null,
    outputFormat: outputFormat.replace(/^Output\s*/i, '') || null,
  };
}

export function extractSamples(html) {
  const start = html.indexOf('class="sample-test"');
  if (start === -1) return [];

  const section = html.slice(start);
  const inputs = [...section.matchAll(/<div class="input">[\s\S]*?<pre[^>]*>([\s\S]*?)<\/pre>/g)].map(
    (match) => match[1]
  );
  const outputs = [...section.matchAll(/<div class="output">[\s\S]*?<pre[^>]*>([\s\S]*?)<\/pre>/g)].map(
    (match) => match[1]
  );

  return inputs.map((input, index) => ({
    input: `${htmlToText(input)}\n`,
    output: `${htmlToText(outputs[index] || '')}\n`,
  }));
}

export function extractLimits(html) {
  const time = html.match(/time limit per test[\s\S]{0,120}?([\d.]+)\s*second/i);
  const memory = html.match(/memory limit per test[\s\S]{0,120}?(\d+)\s*megabyte/i);
  return {
    timeLimit: time ? Number(time[1]) : 2,
    memoryLimit: memory ? Number(memory[1]) : 256,
  };
}

export function splitProblemId(id) {
  const match = /^(\d+)([A-Z]\d*)$/.exec(String(id || '').toUpperCase());
  if (!match) return null;
  return { contestId: Number(match[1]), index: match[2] };
}

export async function fetchProblemPage(contestId, index) {
  const url = `https://codeforces.com/problemset/problem/${contestId}/${index}`;
  const response = await fetch(url, {
    headers: {
      'user-agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
      accept: 'text/html',
    },
  });
  if (!response.ok) throw new Error(`Problem page returned ${response.status}`);
  return response.text();
}
