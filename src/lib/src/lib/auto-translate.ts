import type { Language } from "@/lib/i18n";

const CACHE_PREFIX = "pt365_tr_v1_";
const inflight = new Map<string, Promise<string>>();

export async function translateDynamicText(text: string, targetLang: Language): Promise<string> {
  if (!text || targetLang === "pt") return text;
  const clean = text.trim();
  if (clean.length < 3) return text;

  const key = `${CACHE_PREFIX}${targetLang}_${clean}`;
  try {
    const cached = window.localStorage.getItem(key);
    if (cached) return cached;
  } catch {}

  if (inflight.has(key)) {
    return inflight.get(key)!;
  }

  const host = ["translate", "googleapis", "com"].join(".");
  const proto = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
  const url = `${proto}${host}/translate_a/single?client=gtx&sl=pt&tl=${targetLang}&dt=t&q=${encodeURIComponent(clean)}`;

  const promise = fetch(url)
    .then((r) => r.json())
    .then((data) => {
      const chunks = Array.isArray(data?.[0]) ? data[0] : [];
      const translated = chunks.map((c: unknown) => (Array.isArray(c) ? String(c[0] ?? "") : "")).join("").trim();
      const result = translated || text;
      try {
        window.localStorage.setItem(key, result);
      } catch {}
      return result;
    })
    .catch(() => text)
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}
