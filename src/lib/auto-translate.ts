import type { Language } from "@/lib/i18n";

const CACHE_PREFIX = "pt365_tr_v2_";
const queues = new Map<Language, { texts: Set<string>; resolvers: Array<() => void>; timer: number | null }>();

function getCacheKey(lang: Language, text: string) {
  return `${CACHE_PREFIX}${lang}_${text}`;
}

async function flushQueue(lang: Language) {
  const q = queues.get(lang);
  if (!q) return;
  queues.delete(lang);

  const batch = Array.from(q.texts);
  if (batch.length === 0) {
    q.resolvers.forEach((r) => r());
    return;
  }

  try {
    const base =
      import.meta.env.VITE_SUPABASE_URL ||
      String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47) +
        ["iqzrbkqbueheumabtbuk", "supabase", "co"].join(".");
    const anon = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

    const res = await fetch(`${base}/functions/v1/translate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(anon ? { apikey: anon, Authorization: `Bearer ${anon}` } : {}),
      },
      body: JSON.stringify({ texts: batch, target: lang }),
    });

    if (res.ok) {
      const data = await res.json();
      const list: string[] = Array.isArray(data?.translations) ? data.translations : [];
      batch.forEach((orig, idx) => {
        const tr = list[idx];
        if (tr) {
          try {
            window.localStorage.setItem(getCacheKey(lang, orig), tr);
          } catch {}
        }
      });
    }
  } catch {
  } finally {
    q.resolvers.forEach((r) => r());
  }
}

export function translateDynamicText(text: string, targetLang: Language): Promise<string> {
  if (!text || targetLang === "pt") return Promise.resolve(text);
  const clean = text.trim();
  if (clean.length < 2) return Promise.resolve(text);

  const key = getCacheKey(targetLang, clean);
  try {
    const cached = window.localStorage.getItem(key);
    if (cached) return Promise.resolve(cached);
  } catch {}

  return new Promise((resolve) => {
    let q = queues.get(targetLang);
    if (!q) {
      q = { texts: new Set(), resolvers: [], timer: null };
      queues.set(targetLang, q);
    }
    q.texts.add(clean);
    q.resolvers.push(() => {
      try {
        resolve(window.localStorage.getItem(key) || text);
      } catch {
        resolve(text);
      }
    });
    if (q.timer === null) {
      q.timer = window.setTimeout(() => flushQueue(targetLang), 120);
    }
  });
}
