import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const FALLBACK_SUPABASE_URL = "https://iqzrbkqbueheumabtbuk.supabase.co";
const FALLBACK_SUPABASE_ANON_KEY = "sb_publishable_kkazNIGJkx-3DdaW_aZ_QQ_PmZWXZ-x";

/**
 * Returns the project URL to use. A configured value is accepted only when it is an https URL
 * that points at a project host; the bare supabase.co site (no project subdomain) is not an API
 * and makes every request fail in the browser with "Failed to fetch".
 */
export function resolveSupabaseUrl(configured: string | undefined): string {
  const value = (configured ?? "").trim().replace(/\/+$/, "");
  if (!value) return FALLBACK_SUPABASE_URL;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || host === "supabase.co" || host === "www.supabase.co" || host === "supabase.com" || host === "www.supabase.com") {
      return FALLBACK_SUPABASE_URL;
    }
    return url.origin;
  } catch {
    return FALLBACK_SUPABASE_URL;
  }
}

const supabaseUrl = resolveSupabaseUrl(import.meta.env["VITE_SUPABASE_URL"] as string | undefined);
const supabaseAnonKey =
  (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined)?.trim() ||
  FALLBACK_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        // Only the browser keeps the curation sign-in; the server never stores or refreshes a session.
        persistSession: typeof window !== "undefined",
        autoRefreshToken: typeof window !== "undefined",
      },
    })
  : null;
