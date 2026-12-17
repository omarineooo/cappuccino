import { filterMockProblems, getMockProblem } from '@/mock/problems';
import { levelRange } from '@/constants/levels';

const CACHE_PREFIX = 'icpc:problem:';
const LIST_KEY = 'icpc:last-list';

function readCache(id) {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(CACHE_PREFIX + id);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function rememberList(problems) {
  if (typeof window === 'undefined' || !Array.isArray(problems)) return;
  try {
    window.sessionStorage.setItem(LIST_KEY, JSON.stringify(problems));
  } catch {
    // مش مشكلة
  }
}

function readList() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(LIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCache(problem) {
  if (typeof window === 'undefined' || !problem?.id) return;
  try {
    window.sessionStorage.setItem(CACHE_PREFIX + problem.id, JSON.stringify(problem));
  } catch {
    // التخزين ممكن يكون مقفول، مش مشكلة.
  }
}

/**
 * بيجيب مسائل من الـAPI، ولو فشل (مفيش نت، Codeforces واقع، مفيش مفتاح)
 * بيرجع بيانات تجريبية بنفس الشكل عشان الموقع يفضل شغال.
 */
export async function fetchProblems({ level = 'all', topic = 'all', count = 5 } = {}) {
  const { min, max } = levelRange(level);

  // مسائل الموقع الأول: نص كامل وتستات جاهزة، فالحكم والشرح بيشتغلوا عليها.
  const local = filterMockProblems({ min, max, topic, count });
  if (local.length >= count) {
    return { problems: local, source: 'local', notice: null, error: null };
  }

  const params = new URLSearchParams({ count: String(count) });
  if (min !== null) params.set('min', String(min));
  if (max !== null) params.set('max', String(max));
  if (topic !== 'all') params.set('topic', topic);

  try {
    const response = await fetch(`/api/problems?${params.toString()}`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));

    if (!response.ok || !Array.isArray(data.problems) || data.problems.length === 0) {
      throw new Error(data.error || 'No matching problems');
    }

    rememberList(data.problems);

    return {
      problems: data.problems,
      source: 'codeforces',
      notice: null,
      error: null,
    };
  } catch (error) {
    return {
      problems: filterMockProblems({ min, max, topic, count }),
      source: 'mock',
      notice: 'Cannot reach Codeforces right now, so these are demo problems with the same shape.',
      error: null,
    };
  }
}

/** مسألة واحدة بالـid، مع كاش في الـsession عشان التنقل يبقى فوري. */
export async function fetchProblem(id) {
  const cached = readCache(id);
  if (cached) return cached;

  const mock = getMockProblem(id);
  if (mock) {
    writeCache(mock);
    return mock;
  }

  // مسألة من Codeforces: بنجيب نصها وأمثلتها من صفحتها
  try {
    const response = await fetch(`/api/problem/${encodeURIComponent(id)}`, {
      cache: 'no-store',
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.problem) {
      // بنكمّل التقييم والمواضيع من القائمة اللي الطالب جا منها
      const fromList = readList().find((item) => item.id === data.problem.id);
      const merged = {
        ...data.problem,
        rating: data.problem.rating ?? fromList?.rating ?? null,
        tags: data.problem.tags?.length ? data.problem.tags : fromList?.tags || [],
        name: data.problem.name || fromList?.name || data.problem.id,
      };
      writeCache(merged);
      return merged;
    }
  } catch {
    // نكمّل على الميتاداتا
  }

  // آخر حل: ميتاداتا بس، والصفحة بتقول للطالب يفتح المسألة على Codeforces
  try {
    const response = await fetch(`/api/problems?id=${encodeURIComponent(id)}`, {
      cache: 'no-store',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.problem) return null;
    writeCache(data.problem);
    return data.problem;
  } catch {
    return null;
  }
}

export { writeCache as cacheProblem };
