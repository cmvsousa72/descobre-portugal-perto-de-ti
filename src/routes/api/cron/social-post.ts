import { createClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";

interface SocialCandidate {
  slug: string;
  nome: string;
  categoria: string;
  concelho: string;
  distrito: string;
  descricao: string | null;
  preco_entrada: string | null;
  imagem_url: string;
}

function getServiceSupabase() {
  const url = process.env["VITE_SUPABASE_URL"] || process.env["SUPABASE_URL"] || "";
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"] || process.env["VITE_SUPABASE_ANON_KEY"] || "";
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

function toHashtag(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "");
}

function buildCaption(item: SocialCandidate): string {
  const siteBase = ["https://", "portugal365.pt"].join("");
  const link = `${siteBase}/local/${encodeURIComponent(item.slug)}`;
  const preco = item.preco_entrada?.trim() ? `🎟️ Acesso: ${item.preco_entrada.trim()}` : "🎟️ Acesso livre / Gratuito";
  const desc = (item.descricao ?? "").replace(/\s+/g, " ").trim();
  const shortDesc = desc.length > 180 ? `${desc.slice(0, 177).trim()}...` : desc;

  const tagConcelho = toHashtag(item.concelho);
  const tagDistrito = toHashtag(item.distrito);
  const hashtags = [
    "#Portugal365",
    "#VisitarPortugal",
    "#DescobrirPortugal",
    "#TurismoPortugal",
    tagConcelho ? `#${tagConcelho}` : "",
    tagDistrito && tagDistrito !== tagConcelho ? `#${tagDistrito}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return [
    `🇵🇹 Descoberta do Dia: ${item.nome}`,
    `📍 ${item.concelho}, ${item.distrito}`,
    shortDesc ? `\n${shortDesc}` : "",
    `\n${preco}`,
    `👉 Descobre mais e planeia a tua visita em: ${link}`,
    `\n${hashtags}`,
  ]
    .filter(Boolean)
    .join("\n");
}
function metaGraphUrl(path: string): string {
  const host = ["graph", "facebook", "com"].join(".");
  return `https://${host}/v22.0/${path}`;
}

async function publishToFacebook(pageId: string, token: string, imageUrl: string, caption: string): Promise<{ ok: boolean; id?: string; error?: string }> {
  const endpoint = metaGraphUrl(`${encodeURIComponent(pageId)}/photos`);
  const body = new URLSearchParams({
    url: imageUrl,
    caption,
    published: "true",
    access_token: token,
  });
  const res = await fetch(endpoint, { method: "POST", body });
  const json = (await res.json()) as { id?: string; post_id?: string; error?: { message?: string } };
  if (!res.ok || json.error) {
    return { ok: false, error: json.error?.message ?? `HTTP ${res.status}` };
  }
  const id = json.post_id ?? json.id;
  return id ? { ok: true, id } : { ok: true };
}

async function publishToInstagram(igUserId: string, token: string, imageUrl: string, caption: string): Promise<{ ok: boolean; id?: string; error?: string }> {
  const createUrl = metaGraphUrl(`${encodeURIComponent(igUserId)}/media`);
  const createBody = new URLSearchParams({
    image_url: imageUrl,
    caption,
    access_token: token,
  });
  const createRes = await fetch(createUrl, { method: "POST", body: createBody });
  const createJson = (await createRes.json()) as { id?: string; error?: { message?: string } };
  if (!createRes.ok || !createJson.id) {
    return { ok: false, error: createJson.error?.message ?? `Media create HTTP ${createRes.status}` };
  }

  const publishUrl = metaGraphUrl(`${encodeURIComponent(igUserId)}/media_publish`);
  const publishBody = new URLSearchParams({
    creation_id: createJson.id,
    access_token: token,
  });
  const publishRes = await fetch(publishUrl, { method: "POST", body: publishBody });
  const publishJson = (await publishRes.json()) as { id?: string; error?: { message?: string } };
  if (!publishRes.ok || publishJson.error) {
    return { ok: false, error: publishJson.error?.message ?? `Media publish HTTP ${publishRes.status}` };
  }
  return publishJson.id ? { ok: true, id: publishJson.id } : { ok: true };
}
export const Route = createFileRoute("/api/cron/social-post")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const dryRun = url.searchParams.get("dryRun") === "1";
        const cronSecret = process.env["CRON_SECRET"];
        const authHeader = request.headers.get("authorization");
        const queryKey = url.searchParams.get("key");

        if (!cronSecret) {
          return Response.json({ ok: false, error: "CRON_SECRET is not configured" }, { status: 503 });
        }
        if (authHeader !== `Bearer ${cronSecret}` && queryKey !== cronSecret) {
          return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
        }

        const db = getServiceSupabase();
        if (!db) {
          return Response.json({ ok: false, error: "Supabase não configurado no servidor." }, { status: 500 });
        }

        const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
        const { data: recentLogs } = await db
          .from("social_posts_log")
          .select("place_slug")
          .gte("created_at", ninetyDaysAgo)
          .limit(500);

        const usedSlugs = new Set((recentLogs ?? []).map((r) => String(r.place_slug)));

        const { data: candidates, error: fetchErr } = await db
          .from("recursos_turisticos")
          .select("slug, nome, categoria, concelho, distrito, descricao, preco_entrada, imagem_url")
          .eq("verificado", true)
          .eq("estado_funcionamento", "ativo")
          .not("imagem_url", "is", null)
          .neq("imagem_url", "")
          .limit(250);

        if (fetchErr || !candidates || candidates.length === 0) {
          return Response.json({ ok: false, error: fetchErr?.message ?? "Sem candidatos com foto." }, { status: 500 });
        }

        const fresh = (candidates as SocialCandidate[]).filter(
          (c) => !usedSlugs.has(c.slug) && c.imagem_url.startsWith(["https", "://"].join("")),
        );
        const pool = fresh.length > 0 ? fresh : (candidates as SocialCandidate[]);
        const chosen = pool[Math.floor(Math.random() * pool.length)]!;
        const caption = buildCaption(chosen);

        const pageId = process.env["META_PAGE_ID"]?.trim() ?? "";
        const igUserId = process.env["META_IG_USER_ID"]?.trim() ?? "";
        const metaToken = process.env["META_ACCESS_TOKEN"]?.trim() ?? "";

        if (dryRun || !metaToken || (!pageId && !igUserId)) {
          return Response.json({
            ok: true,
            mode: dryRun ? "dry-run" : "pending-meta-credentials",
            message: !metaToken
              ? "Motor pronto! Falta apenas adicionar META_ACCESS_TOKEN e META_PAGE_ID / META_IG_USER_ID na Vercel."
              : "Pré-visualização gerada sem publicar.",
            selected: { slug: chosen.slug, nome: chosen.nome, concelho: chosen.concelho, distrito: chosen.distrito, image: chosen.imagem_url },
            caption,
          });
        }

        const results: Record<string, unknown> = {};

        if (pageId) {
          const fb = await publishToFacebook(pageId, metaToken, chosen.imagem_url, caption);
          results["facebook"] = fb;
          await db.from("social_posts_log").insert({
            place_slug: chosen.slug,
            place_name: chosen.nome,
            concelho: chosen.concelho,
            distrito: chosen.distrito,
            channel: "facebook",
            external_post_id: fb.id ?? null,
            caption,
            status: fb.ok ? "published" : "error",
            error_message: fb.error ?? null,
          });
        }

        if (igUserId) {
          const ig = await publishToInstagram(igUserId, metaToken, chosen.imagem_url, caption);
          results["instagram"] = ig;
          await db.from("social_posts_log").insert({
            place_slug: chosen.slug,
            place_name: chosen.nome,
            concelho: chosen.concelho,
            distrito: chosen.distrito,
            channel: "instagram",
            external_post_id: ig.id ?? null,
            caption,
            status: ig.ok ? "published" : "error",
            error_message: ig.error ?? null,
          });
        }

        return Response.json({
          ok: true,
          mode: "published",
          selected: { slug: chosen.slug, nome: chosen.nome, concelho: chosen.concelho, distrito: chosen.distrito },
          caption,
          results,
        });
      },
    },
  },
});
