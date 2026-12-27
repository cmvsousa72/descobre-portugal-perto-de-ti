const STORAGE_KEY = "pt365_affiliate_ref";
const EXPIRY_DAYS = 30;

interface StoredRef {
  code: string;
  expiresAt: number;
}

function normalizeRef(raw: string | null | undefined): string {
  const clean = (raw ?? "").trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{1,79}$/.test(clean) ? clean : "";
}

/** Captures ?ref= from the current URL (if present) and persists it for 30 days. */
export function captureAffiliateRefFromUrl(): string {
  if (typeof window === "undefined") return "";
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = normalizeRef(params.get("ref"));
    if (fromUrl) {
      const payload: StoredRef = {
        code: fromUrl,
        expiresAt: Date.now() + EXPIRY_DAYS * 24 * 60 * 60 * 1000,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return fromUrl;
    }
  } catch {
    // Ignore storage restrictions
  }
  return getStoredAffiliateRef();
}

/** Reads the active affiliate code from localStorage (returns "" if missing or expired). */
export function getStoredAffiliateRef(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw) as StoredRef;
    if (!parsed?.code || typeof parsed.expiresAt !== "number" || Date.now() > parsed.expiresAt) {
      window.localStorage.removeItem(STORAGE_KEY);
      return "";
    }
    return normalizeRef(parsed.code);
  } catch {
    return "";
  }
}
