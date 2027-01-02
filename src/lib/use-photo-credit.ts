import { useEffect, useState } from "react";
import { photoCredit, type PhotoCredit } from "@/lib/photo-credit";
import { supabase } from "@/lib/supabase";

type CreditRow = {
  imagem_url: string; autor: string; titulo: string; fonte: string;
  licenca: string; licenca_url: string;
};

function httpsUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; }
  catch { return false; }
}

/** Only safe HTTPS destinations and complete attribution are displayed. */
export function parseCredit(row: CreditRow): PhotoCredit | undefined {
  if (!httpsUrl(row.imagem_url) || !httpsUrl(row.fonte) || !httpsUrl(row.licenca_url)
    || !row.autor?.trim() || !row.titulo?.trim() || !row.licenca?.trim()) return undefined;
  return { author: row.autor, title: row.titulo, source: row.fonte, license: row.licenca, licenseUrl: row.licenca_url };
}

const PAGE = 500;
let cached: Map<string, PhotoCredit> | undefined;
let expires = 0;
let pending: Promise<Map<string, PhotoCredit>> | undefined;

/** Shared, paginated lookup, rather than one network request per discovery card. */
function loadCredits(): Promise<Map<string, PhotoCredit>> {
  if (cached && Date.now() < expires) return Promise.resolve(cached);
  if (pending) return pending;
  pending = (async () => {
    const found = new Map<string, PhotoCredit>();
    if (!supabase) return found;
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await supabase.from("pt365_creditos_foto")
        .select("imagem_url,autor,titulo,fonte,licenca,licenca_url")
        .order("imagem_url").range(offset, offset + PAGE - 1).returns<CreditRow[]>();
      if (error) throw error;
      const rows = data ?? [];
      for (const row of rows) {
        const credit = parseCredit(row);
        if (credit) found.set(row.imagem_url, credit);
      }
      if (rows.length < PAGE) break;
    }
    cached = found;
    expires = Date.now() + 60_000;
    return found;
  })().catch(() => cached ?? new Map<string, PhotoCredit>()).finally(() => { pending = undefined; });
  return pending;
}

/** Preserve existing credits and display new database-managed credits in the same UI. */
export function usePhotoCredit(src: string): PhotoCredit | undefined {
  const legacy = photoCredit(src);
  const [result, setResult] = useState<{ src: string; credit?: PhotoCredit }>();
  useEffect(() => {
    let active = true;
    if (!legacy && httpsUrl(src)) {
      void loadCredits().then(map => { if (active) { const credit = map.get(src); setResult({ src, ...(credit ? { credit } : {}) }); } });
    }
    return () => { active = false; };
  }, [src, legacy]);
  return legacy ?? (result?.src === src ? result.credit : undefined);
}
