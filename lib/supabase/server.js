
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from '@/lib/supabase';

/**
 * عميل السيرفر: بيقرأ الجلسة من كوكيز الطلب.
 * استخدمه في route handlers و server components لما تحتاج المستخدم الحالي.
 */
export async function getSupabaseServerClient() {
  if (!isSupabaseConfigured()) return null;

  const cookieStore = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // في server components مش مسموح نكتب كوكيز، وده طبيعي.
          // الـmiddleware هو اللي بيحدّث الجلسة.
        }
      },
    },
  });
}

/**
 * عميل الأدمن: بيتخطى RLS. سيرفر بس، ولا مرة يتحط في كود بيوصل للمتصفح.
 */
export function getSupabaseAdminClient() {
  const url = SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
