import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase client dengan service role key. Bypass RLS — HANYA boleh dipakai di
 * server (Server Action / Route Handler) setelah memverifikasi bahwa pemanggil
 * adalah admin, atau untuk alur publik yang memang butuh tulis tanpa sesi
 * (mis. unsubscribe). Jangan pernah diimpor ke Client Component.
 */
export function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { autoRefreshToken: false, persistSession: false },
    },
  );
}
