import { NextResponse } from 'next/server';

const CODEFORCES_API = 'https://codeforces.com/api/problemset.problems';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

let cache = { at: 0, problems: null };

function intOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

async function loadProblems() {
  if (cache.problems && Date.now() - cache.at < CACHE_TTL_MS) return cache.problems;

  const response = await fetch(CODEFORCES_API, {
    next: { revalidate: 21600 },
    headers: { accept: 'application/json' },
  });

  if (!response.ok) throw new Error(`Codeforces returned ${response.status}`);

  const payload = await response.json();
  if (payload.status !== 'OK') throw new Error(payload.comment || 'Codeforces rejected the request');

  const problems = (payload.result?.problems || [])
    .filter((problem) => problem.contestId && problem.index)
    .map((problem) => ({
      id: `${problem.contestId}${problem.index}`,
      contestId: problem.contestId,
      index: problem.index,
      name: problem.name,
      rating: problem.rating ?? null,
      tags: problem.tags ?? [],
      url: `https://codeforces.com/problemset/problem/${problem.contestId}/${problem.index}`,
    }));

  cache = { at: Date.now(), problems };
  return problems;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const min = intOrNull(searchParams.get('min'));
  const max = intOrNull(searchParams.get('max'));
  const topic = searchParams.get('topic');
  const count = Math.min(Math.max(intOrNull(searchParams.get('count')) || 5, 1), 20);

  try {
    const all = await loadProblems();

    if (id) {
      const wanted = String(id).toUpperCase();
      const problem = all.find((item) => item.id.toUpperCase() === wanted);
      if (!problem) {
        return NextResponse.json({ error: 'Problem not found on Codeforces' }, { status: 404 });
      }
      return NextResponse.json({ problem, source: 'codeforces' });
    }

    let filtered = all;
    if (min !== null) filtered = filtered.filter((problem) => (problem.rating ?? 0) >= min);
    if (max !== null) filtered = filtered.filter((problem) => problem.rating && problem.rating <= max);
    if (topic && topic !== 'all') {
      filtered = filtered.filter((problem) => problem.tags.includes(topic));
    }

    if (filtered.length === 0) {
      return NextResponse.json(
        { error: 'No problems on Codeforces match that set' },
        { status: 404 }
      );
    }

    // بناخد شريحة عشوائية من أسهل المسائل المطابقة، وبنرتّبها من الأسهل للأصعب
    const sorted = [...filtered].sort(
      (a, b) => (a.rating ?? 0) - (b.rating ?? 0) || a.id.localeCompare(b.id)
    );
    const pool = sorted.slice(0, Math.max(count * 8, 40));
    const start = pool.length > count ? Math.floor(Math.random() * (pool.length - count)) : 0;
    const picked = pool.slice(start, start + count);

    return NextResponse.json({
      problems: picked,
      total: filtered.length,
      source: 'codeforces',
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Cannot fetch problems from Codeforces right now. Try again shortly.',
        detail: String(error?.message || error),
      },
      { status: 502 }
    );
  }
}
