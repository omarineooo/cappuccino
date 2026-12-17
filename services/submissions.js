const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// MOCK: short code = Wrong Answer, otherwise Accepted.
// Later: POST /api/submit, then poll /api/submission/[id] until the verdict is final.
export async function submitSolution({ problemId, code, language }) {
  await wait(1200);
  return { verdict: code.trim().length < 20 ? "Wrong Answer" : "Accepted" };
}

// MOCK Arabic explanation. Later: POST /api/explain with { problemId, code, verdict }.
export async function explainMistake({ problemId, code, verdict }) {
  await wait(800);
  return "الحل بيرجّع إجابة غلط. راجع الحالات الحدّية، زي أصغر قيمة ممكنة للمدخلات، وتأكد إن الحلقة بتبدأ وتنتهي في المكان الصح.";
}
