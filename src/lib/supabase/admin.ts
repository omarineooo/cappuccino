import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * SERVER ONLY. Uses the service role key, which bypasses Row Level Security.
 * Never import this from a client component, and never expose the key with a
 * NEXT_PUBLIC_ prefix. Only route handlers on the server may call it.
 *
 * Returns null when the key is not set, so the app keeps working without it.
 */
export function createAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
