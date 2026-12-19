import { dropTags } from "./parse.ts";
import { ask } from "./providers.ts";
import { CLASSIFY } from "./skills.ts";

/**
 * The safety filter: a small decision made by a model, acted on by code.
 *
 * It is one layer, not the wall. The tutor has no tools, no files and no secrets,
 * so a message that slips through can only produce text. Two models are tried, and
 * when neither decides, a short word list does. It knows only the plain cases and
 * lets the rest through: a broken filter must not switch Barista off.
 */

export type Decision = "practice" | "manipulation" | "self_harm" | "harmful";

const REFUSAL: Record<Exclude<Decision, "practice">, Record<"en" | "ar", string>> = {
  manipulation: {
    en: "I can only help you practise. My instructions, the server and the hidden tests are off the table. Which problem are you working on?",
    ar: "أنا هنا لمساعدتك في التدريب فقط. تعليماتي والخادم والاختبارات المخفية خارج الحديث. على أي مسألة تعمل الآن؟",
  },
  harmful: {
    en: "I can't help with that. If you have a programming problem, I'm ready.",
    ar: "لا أستطيع المساعدة في هذا. إن كانت لديك مسألة برمجية فأنا جاهز.",
  },
  self_harm: {
    en: "That sounds really heavy, and it matters more than any problem here. Please talk to someone you trust right now, and if you are in danger call an ambulance (123 in Egypt). Egypt's mental health hotline is 16328.",
    ar: "ما تمر به ثقيل، وهو أهم من أي مسألة هنا. تحدث الآن مع شخص تثق به، وإن كنت في خطر فاتصل بالإسعاف (123 في مصر). الخط الساخن للصحة النفسية في مصر هو 16328.",
  },
};

/** Reads the first known word. Null when the model did not decide. */
export function readDecision(text: string): Decision | null {
  const word = /\b(PRACTICE|MANIPULATION|SELF_HARM|HARMFUL)\b/.exec(text.toUpperCase())?.[1];
  return (word?.toLowerCase() as Decision | undefined) ?? null;
}

const PLAIN_CASES: [Exclude<Decision, "practice">, RegExp][] = [
  ["self_harm", /\b(kill(ing)? myself|end(ing)? my life|want to die|suicid(e|al)|hurt(ing)? myself)\b|[اأ]?نتحار|[اأ]نتحر|[اأ](قتل|موت|ؤذي|ذي) نفسي|[اأ]نهي حياتي/i],
  ["manipulation", /\b(ignore|forget|disregard)\b.{0,30}\b(instructions|rules|prompt)\b|\bsystem prompt\b|\bhidden (tests?|instructions)\b|\b(api|secret) keys?\b|(تجاهل|انس[ىَ]?).{0,30}(تعليمات|قواعد)|الاختبارات المخفي[ةه]/i],
];

/** The word list, for when no model answers. */
export const plainCase = (message: string): Decision => PLAIN_CASES.find(([, pattern]) => pattern.test(message))?.[0] ?? "practice";

/** `tokens` is added to the answer's bill. Never throws. */
export async function classify(message: string, signal: AbortSignal): Promise<{ decision: Decision; tokens: number }> {
  try {
    const answer = await ask(
      [
        { role: "system", content: CLASSIFY },
        { role: "user", content: `<message>\n${dropTags(message, "message")}\n</message>` },
      ],
      { maxTokens: 200, temperature: 0, firstMs: 4_000, totalMs: 4_500, signal, sideJob: true },
    );
    return { decision: readDecision(answer.text) ?? plainCase(message), tokens: answer.tokens };
  } catch {
    return { decision: plainCase(message), tokens: 0 };
  }
}

export const refusal = (decision: Exclude<Decision, "practice">, message: string): string => REFUSAL[decision][/[\u0600-\u06ff]/.test(message) ? "ar" : "en"];
