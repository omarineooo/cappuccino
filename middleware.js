import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';

/**
 * بيحدّث جلسة Supabase مع كل طلب، عشان الـserver components
 * تلاقي المستخدم مسجّل دخول من غير ما الجلسة تنتهي فجأة.
 * لو المفاتيح مش موجودة، بيعدّي الطلب عادي والموقع يشتغل بوضع الديمو.
 */
export async function middleware(request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // السطر ده هو اللي بيجدّد الـtoken. متشيلهوش.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: [
    /*
     * كل المسارات ما عدا الملفات الثابتة والصور،
     * عشان ما نضيّعش وقت على كل أيقونة.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
