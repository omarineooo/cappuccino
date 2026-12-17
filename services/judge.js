import { getLanguage } from '@/constants/languages';
import { outputsMatch, verdictFromStatus } from '@/utils/verdict';

const POLL_INTERVAL_MS = 700;
const POLL_TIMEOUT_MS = 25000;
const MAX_TESTS = 3;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

/** بيستعلم عن نتيجة submission في Judge0 لحد ما تخلص. */
async function pollSubmission(token) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < POLL_TIMEOUT_MS) {
    const response = await fetch(`/api/submission/${encodeURIComponent(token)}`, {
      cache: 'no-store',
    });
    const data = await response.json().catch(() => ({}));

    if (response.ok && data?.result && data.result.done) {
      return data.result;
    }
    if (response.status === 503) {
      return { error: data.error || 'Judge0 is not connected' };
    }
    await sleep(POLL_INTERVAL_MS);
  }

  return { error: 'The verdict is taking longer than expected. Try again.' };
}

/**
 * بيبعت الكود على Judge0 لكل تست، وبيقارن الناتج بالمتوقع.
 * لو Judge0 مش متوصّل بيرجع وضع الديمو مع رسالة واضحة، من غير ما يكسر الصفحة.
 */
export async function runSubmission({ problem, code, language }) {
  const tests = (problem?.tests || []).slice(0, MAX_TESTS);

  if (tests.length === 0) {
    return {
      mode: 'error',
      verdict: 'runtime_error',
      notice: 'This problem has no saved tests. Connect Supabase or try another problem.',
      tests: [],
    };
  }

  if (!code || code.trim().length < 5) {
    return {
      mode: 'error',
      verdict: 'compilation_error',
      notice: 'Write some code first.',
      tests: [],
    };
  }

  const languageMeta = getLanguage(language);
  const results = [];
  let demoNotice = null;

  for (let index = 0; index < tests.length; index += 1) {
    const test = tests[index];

    const created = await postJson('/api/submit', {
      source_code: code,
      language_id: languageMeta.judge0Id,
      stdin: test.input,
      expected_output: test.expected,
      problem_id: problem.id,
    });

    if (!created.ok) {
      if (created.status === 503) {
        demoNotice = created.data.error || 'Judge0 is not connected, this is demo mode.';
        break;
      }
      return {
        mode: 'error',
        verdict: 'runtime_error',
        notice: created.data.error || 'The server rejected the request',
        tests: results,
      };
    }

    const token = created.data.token;
    const result = await pollSubmission(token);

    if (result.error) {
      demoNotice = result.error;
      break;
    }

    const passed = result.statusId === 3 && outputsMatch(result.stdout, test.expected);

    results.push({
      index: index + 1,
      verdict: passed ? 'accepted' : verdictFromStatus(result.statusId) === 'accepted' ? 'wrong_answer' : verdictFromStatus(result.statusId),
      statusId: result.statusId,
      statusLabel: result.statusLabel,
      stdout: result.stdout,
      stderr: result.stderr || result.compileOutput,
      time: result.time,
      memory: result.memory,
      expected: test.expected,
      input: test.input,
    });

    if (!passed) break;
  }

  if (demoNotice) {
    return {
      mode: 'demo',
      verdict: 'demo',
      notice: demoNotice,
      tests: tests.map((test, index) => ({
        index: index + 1,
        verdict: 'demo',
        input: test.input,
        expected: test.expected,
        stdout: '',
        stderr: '',
      })),
    };
  }

  const failed = results.find((item) => item.verdict !== 'accepted');
  const verdict = failed ? failed.verdict : 'accepted';

  return {
    mode: 'judge0',
    verdict,
    notice: null,
    tests: results,
    passedCount: results.filter((item) => item.verdict === 'accepted').length,
    totalCount: tests.length,
  };
}

/** Asks the AI for an Arabic explanation of the mistake. */
export async function requestExplanation({ problem, code, language, verdict, approach }) {
  const response = await fetch('/api/explain', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      problem: {
        id: problem.id,
        name: problem.name,
        statement: problem.statement,
        inputFormat: problem.inputFormat,
        outputFormat: problem.outputFormat,
      },
      code,
      language,
      verdict,
      approach: approach || '',
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    return { ok: false, error: data.error || 'Could not get the explanation right now.' };
  }
  return { ok: true, explanation: data.explanation, model: data.model };
}
