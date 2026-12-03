import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const FALLBACK_SUPABASE_URL = "https://iqzrbkqbueheumabtbuk.supabase.co";
const FALLBACK_SUPABASE_ANON_KEY = "sb_publishable_kkazNI6Jkx-3DdaW_aZ_QQ_PmZWXZ-x";

const supabaseUrl =
  (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.trim() || FALLBACK_SUPABASE_URL;
const supabaseAnonKey =
  (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined)?.trim() ||
  FALLBACK_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (
            supabaseAnonKey.startsWith("sb_") &&
            headers.get("Authorization") === `Bearer ${supabaseAnonKey}`
          ) {
            headers.delete("Authorization");
          }
          headers.set("apikey", supabaseAnonKey);
          return fetch(input, { ...init, headers });
        },
      },
    })
  : null;