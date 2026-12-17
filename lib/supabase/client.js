'use client';

import { createBrowserClient } from '@supabase/ssr';
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from '@/lib/supabase';

let browserClient = null;

/**
 * عميل Supabase في المتصفح. بيستخدم المفتاح العام بس،
 * وبيشارك الكوكيز مع middleware عشان الجلسة تفضل شغالة.
 */
export function getSupabaseBrowserClient() {
  if (!isSupabaseConfigured()) return null;
  if (!browserClient) {
    browserClient = createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return browserClient;
}
