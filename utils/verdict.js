// Map Judge0 status ids to a verdict, and compare output with the expected one.

export const VERDICTS = {
  accepted: { label: 'Accepted', tone: 'good' },
  wrong_answer: { label: 'Wrong Answer', tone: 'bad' },
  tle: { label: 'Time Limit Exceeded', tone: 'warn' },
  compilation_error: { label: 'Compilation Error', tone: 'bad' },
  runtime_error: { label: 'Runtime Error', tone: 'bad' },
  pending: { label: 'Pending', tone: 'muted' },
  demo: { label: 'Demo', tone: 'muted' },
};

const STATUS_MAP = {
  1: 'pending',
  2: 'pending',
  3: 'accepted',
  4: 'wrong_answer',
  5: 'tle',
  6: 'compilation_error',
  7: 'runtime_error',
  8: 'runtime_error',
  9: 'runtime_error',
  10: 'runtime_error',
  11: 'runtime_error',
  12: 'runtime_error',
  13: 'runtime_error',
  14: 'pending',
};

export function verdictFromStatus(statusId) {
  return STATUS_MAP[statusId] || 'runtime_error';
}

export function getVerdictMeta(verdict) {
  return VERDICTS[verdict] || VERDICTS.pending;
}

/** Normalise output: trim trailing spaces per line and unify line endings. */
export function normalizeOutput(value) {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trim();
}

export function outputsMatch(actual, expected) {
  return normalizeOutput(actual) === normalizeOutput(expected);
}
