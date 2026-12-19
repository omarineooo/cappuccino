import { ask } from "./providers.ts";
import { CLASSIFY } from "./skills.ts";

/**
 * The safety filter: a small decision made by a model, acted on by code.
 *
 * It is one layer, not the wall. The tutor has no tools, no files and no secrets,
 * so a message that slips through can only produce text. That is why the filter
 * fails open: when it is slow or down the tutor's own rules still apply, and a
 * broken filter must not switch Barista off.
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

/** Reads the first known word. Anything else counts as practice. */
export function readDecision(text: string): Decision {
  const word = /\b(PRACTICE|MANIPULATION|SELF_HARM|HARMFUL)\b/.exec(text.toUpperCase())?.[1];
  return (word?.toLowerCase() as Decision | undefined) ?? "practice";
}

/** `tokens` is added to the answer's bill. Never throws. */
export async function classify(message: string, signal: AbortSignal): Promise<{ decision: Decision; tokens: number }> {
  try {
    const answer = await ask(
      [
        { role: "system", content: CLASSIFY },
        { role: "user", content: `<message>\n${message.replace(/<\s*\/?\s*message\s*>/gi, "")}\n</message>` },
      ],
      { maxTokens: 200, temperature: 0, firstMs: 5_000, totalMs: 6_000, signal, sideJob: true },
    );
    return { decision: readDecision(answer.text), tokens: answer.tokens };
  } catch {
    return { decision: "practice", tokens: 0 };
  }
}

export const refusal = (decision: Exclude<Decision, "practice">, message: string): string => REFUSAL[decision][/[\u0600-\u06ff]/.test(message) ? "ar" : "en"];
