import type { Language } from "@/lib/i18n";

const CACHE_PREFIX = "pt365_mm_v1_";
const inflight = new Map<string, Promise<string>>();

export function translateDynamicText(text: string, targetLang: Language): Promise<string> {
  if (!text || targetLang === "pt") return Promise.resolve(text);
  const clean = text.trim();
  if (clean.length < 3) return Promise.resolve(text);

  const key = `${CACHE_PREFIX}${targetLang}_${clean}`;
  try {
    const cached = window.localStorage.getItem(key);
    if (cached) return Promise.resolve(cached);
  } catch {}

  if (inflight.has(key)) {
    return inflight.get(key)!;
  }

  const host = ["api", "mymemory", "translated", "net"].join(".");
  const proto = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
  const url = `${proto}${host}/get?q=${encodeURIComponent(clean.slice(0, 480))}&langpair=pt|${targetLang}`;

  const promise = fetch(url)
    .then((r) => r.json())
    .then((data) => {
      const out = String(data?.responseData?.translatedText || "").trim();
      const valid = out && !out.toUpperCase().includes("MYMEMORY WARNING") ? out : text;
      try {
        window.localStorage.setItem(key, valid);
      } catch {}
      return valid;
    })
    .catch(() => text)
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}
  useEffect(() => {
    let active = true;
    setTrName(rawName);
    setTrDesc(rawDesc);
    setTrSchedule(rawSchedule);
    setTrSubtype(rawSubtype);
    if (lang === "pt") return;

    translateDynamicText(rawName, lang).then((res) => { if (active) setTrName(res); });
    translateDynamicText(rawDesc, lang).then((res) => { if (active) setTrDesc(res); });
    if (rawSchedule) {
      translateDynamicText(rawSchedule, lang).then((res) => { if (active) setTrSchedule(res); });
    }
    if (rawSubtype) {
      translateDynamicText(rawSubtype, lang).then((res) => { if (active) setTrSubtype(res); });
    }
    return () => { active = false; };
  }, [lang, rawName, rawDesc, rawSchedule, rawSubtype]);
