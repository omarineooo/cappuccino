import { NextResponse } from 'next/server';
import {
  extractLimits,
  extractSamples,
  extractStatement,
  fetchProblemPage,
  splitProblemId,
} from '@/lib/codeforces.mjs';

// كاش بسيط في الذاكرة: نص المسألة مش بيتغير، فمش محتاجين نسأل Codeforces كل مرة.
const cache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export async function GET(request, { params }) {
  const { id } = await params;
  const problemId = String(id || '').toUpperCase();

  const cached = cache.get(problemId);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return NextResponse.json({ problem: cached.problem, cached: true });
  }

  const parts = splitProblemId(problemId);
  if (!parts) {
    return NextResponse.json({ error: 'Invalid problem id' }, { status: 400 });
  }

  try {
    const html = await fetchProblemPage(parts.contestId, parts.index);
    const { statement, inputFormat, outputFormat } = extractStatement(html);
    const samples = extractSamples(html);
    const { timeLimit, memoryLimit } = extractLimits(html);

    if (!statement) {
      return NextResponse.json(
        { error: 'Cannot read the statement from Codeforces' },
        { status: 502 }
      );
    }

    const problem = {
      id: problemId,
      contestId: parts.contestId,
      index: parts.index,
      name: (html.match(/<div class="title">\s*([^<]+?)\s*<\/div>/) || [])[1] || problemId,
      rating: null,
      tags: [],
      url: `https://codeforces.com/problemset/problem/${parts.contestId}/${parts.index}`,
      timeLimit,
      memoryLimit,
      statement,
      inputFormat,
      outputFormat,
      samples,
      tests: samples.map((sample) => ({ input: sample.input, expected: sample.output })),
    };

    cache.set(problemId, { at: Date.now(), problem });

    return NextResponse.json({ problem });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Cannot fetch the statement from Codeforces right now.',
        detail: String(error?.message || error),
      },
      { status: 502 }
    );
  }
}
