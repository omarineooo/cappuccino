// أدوات مشتركة بين السيرفر والفرونت.
// الملف ده آمن إنه يتعمل import من أي مكان لأنه بيقرأ المفاتيح العامة بس.
// المفتاح السري (service role) مكانه lib/supabase/server.js ومش بيتلمس من الفرونت.

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

/** هل Supabase متوصّل؟ لو لأ، الموقع بيشتغل بوضع الديمو من غير حسابات. */
export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/** مفاتيح ناقصة في البيئة، بنستخدمها في رسايل الخطأ الواضحة. */
export function missingEnv(...keys) {
  return keys.filter((key) => !process.env[key]);
}

export function envHint(keys) {
  return `Missing keys: ${keys.join(', ')}. Add them to .env.local and run npm run dev again.`;
}
