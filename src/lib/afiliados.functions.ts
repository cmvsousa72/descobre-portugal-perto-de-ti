import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getNationalDistrictForMunicipality } from "@/data/distritos";
import {
  AFFILIATE_CONTRIBUTION_PREFIX,
  AFFILIATE_TIPO,
  AMBASSADOR_GOAL,
  buildAffiliateLinks,
  buildAffiliateRecord,
  extractAffiliateCode,
  getAffiliateEmailSource,
} from "@/lib/afiliados";
import { CONTACT_EMAIL } from "@/lib/contact";
import { escapeHtml, sendToInbox } from "@/lib/empresas-registo.server";
import { supabase } from "@/lib/supabase";

const registerInput = z.object({
  nome: z.string().min(2).max(120),
  email: z.string().email().max(160),
  localidade: z.string().max(100).optional(),
});

const lookupInput = z.object({
  query: z.string().min(2).max(160),
});

const progressInput = z.object({
  code: z.string().min(2).max(80),
});

const contributionInput = z.object({
  code: z.string().min(2).max(80),
  categoria: z.enum(["ficha_gratis", "foto_real"]),
  titulo: z.string().min(2).max(140),
  localidade: z.string().min(2).max(100),
  descricao: z.string().max(600).optional(),
  fotoUrl: z.string().max(500).optional(),
});

const ambassadorProfileInput = z.object({
  code: z.string().min(2).max(80),
  nome: z.string().min(2).max(120),
  pais: z.string().min(2).max(80),
  bio: z.string().max(400).optional(),
  imagemUrl: z.string().max(500).optional(),
});

type AffiliateRow = {
  slug?: string | null;
  nome: string | null;
  concelho: string | null;
  descricao_pt: string | null;
  imagem_url?: string | null;
  pais?: string | null;
  bio_embaixador?: string | null;
};

function generateUniqueRefCode(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);
  const random = new Uint32Array(1);
  globalThis.crypto.getRandomValues(random);
  const suffix = 100 + ((random[0] ?? 0) % 900);
  return `${base || "pt365"}-${suffix}`;
}
async function sendAffiliateEmail(to: string, subject: string, html: string): Promise<boolean> {
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) return false;
  try {
    const endpoint = new URL("/emails", ["https", "://api.resend.", "com"].join("")).toString();
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: `Portugal365 <${CONTACT_EMAIL}>`,
        to: [to],
        subject,
        html,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export const registerAfiliado = createServerFn({ method: "POST" })
  .inputValidator((data) => registerInput.parse(data))
  .handler(async ({ data }) => {
    if (!supabase) return { ok: false as const, message: "Base de dados indisponível." };

    const cleanName = data.nome.trim();
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanLocal = (data.localidade ?? "").trim();
    const emailSource = await getAffiliateEmailSource(cleanEmail);

    const { data: existing, error: existingError } = await supabase
      .from("comercio_local_sugestoes")
      .select("slug, nome, concelho, descricao_pt")
      .eq("tipo", AFFILIATE_TIPO)
      .or(`fonte.eq.${emailSource},fonte.eq.${cleanEmail},descricao_pt.ilike.%${cleanEmail}%`)
      .limit(1)
      .maybeSingle();

    if (existingError) return { ok: false as const, message: `Erro ao verificar registo: ${existingError.message}` };

    const existingCode =
      extractAffiliateCode(existing?.descricao_pt) ||
      (existing?.slug?.startsWith("afiliado-") ? existing.slug.replace(/^afiliado-/, "") : "");
    if (existing && existingCode) {
      return {
        ok: true as const,
        code: existingCode,
        nome: existing.nome || cleanName,
        localidade: existing.concelho || cleanLocal,
        emailSent: false,
        alreadyExisted: true,
      };
    }

    const code = generateUniqueRefCode(cleanName);
    const record = buildAffiliateRecord({
      nome: cleanName,
      code,
      localidade: cleanLocal,
      distrito: getNationalDistrictForMunicipality(cleanLocal) ?? "faro",
      emailSource,
    });
    const { error: insertError } = await supabase.from("comercio_local_sugestoes").insert(record);
    if (insertError) return { ok: false as const, message: `Erro ao gravar registo: ${insertError.message}` };
    const { partnerLink, qrLink } = buildAffiliateLinks(code, cleanName, cleanLocal);
    const affiliateHtml = `<div style="font-family:Arial,sans-serif;color:#1B365D;max-width:560px">
      <h2 style="margin:0 0 8px">Bem-vindo ao Programa de Afiliados Portugal365!</h2>
      <p style="margin:0 0 16px;color:#333">Olá <strong>${escapeHtml(cleanName)}</strong>, o teu registo como afiliado está ativo.</p>
      <div style="background:#F6F2EA;border:1px solid #DDD;border-radius:12px;padding:16px;margin-bottom:16px">
        <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;color:#666">O teu Código de Afiliado</p>
        <p style="margin:0;font-size:22px;font-weight:bold;color:#1E7E53">${escapeHtml(code)}</p>
      </div>
      <p style="margin:0 0 8px"><strong>O teu Link de Recomendação:</strong><br/>
      <a href="${escapeHtml(partnerLink)}" style="color:#1B365D">${escapeHtml(partnerLink)}</a></p>
      <p style="margin:0 0 16px"><strong>O teu Cartaz QR Personalizado:</strong><br/>
      <a href="${escapeHtml(qrLink)}" style="color:#1E7E53">Abrir Kit QR Pronto a Imprimir</a></p>
      <p style="font-size:12px;color:#666">Guarda este email para consultares o teu código sempre que precisares.</p>
    </div>`;

    const emailSent = await sendAffiliateEmail(cleanEmail, `O teu Código de Afiliado Portugal365: ${code}`, affiliateHtml);

    try {
      await sendToInbox(
        `Novo Afiliado Registado: ${cleanName} (${code})`,
        `<p><strong>Nome:</strong> ${escapeHtml(cleanName)}</p><p><strong>Email:</strong> ${escapeHtml(cleanEmail)}</p><p><strong>Zona:</strong> ${escapeHtml(cleanLocal || "Portugal")}</p><p><strong>Código:</strong> ${escapeHtml(code)}</p>`,
      );
    } catch {
      // Ignora falha de notificação interna
    }

    return { ok: true as const, code, nome: cleanName, localidade: cleanLocal, emailSent, alreadyExisted: false };
  });

export const lookupAfiliado = createServerFn({ method: "POST" })
  .inputValidator((data) => lookupInput.parse(data))
  .handler(async ({ data }) => {
    const query = data.query.trim();
    if (!supabase) return { ok: false as const, message: "Base de dados indisponível." };

    let row: AffiliateRow | null = null;
    if (query.includes("@")) {
      const cleanEmail = query.toLowerCase();
      const emailSource = await getAffiliateEmailSource(cleanEmail);
      const { data: found, error } = await supabase
        .from("comercio_local_sugestoes")
        .select("slug, nome, concelho, descricao_pt")
        .eq("tipo", AFFILIATE_TIPO)
        .or(`fonte.eq.${emailSource},fonte.eq.${cleanEmail},descricao_pt.ilike.%${cleanEmail}%`)
        .limit(1)
        .maybeSingle();
      if (error) return { ok: false as const, message: "Não foi possível consultar o registo. Tenta novamente." };
      row = found;
    } else {
      const codeQuery = query.toLowerCase().replace(/^afiliado-/, "");
      if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(codeQuery)) {
        return { ok: false as const, message: "Não encontrámos nenhum registo com esse email ou código." };
      }
      const { data: foundList, error } = await supabase
        .from("comercio_local_sugestoes")
        .select("slug, nome, concelho, descricao_pt")
        .eq("tipo", AFFILIATE_TIPO)
        .or(`slug.eq.afiliado-${codeQuery},descricao_pt.ilike.%${codeQuery}%`)
        .limit(10);
      if (error) return { ok: false as const, message: "Não foi possível consultar o registo. Tenta novamente." };
      row =
        foundList?.find(
          (candidate) =>
            candidate.slug === `afiliado-${codeQuery}` || extractAffiliateCode(candidate.descricao_pt) === codeQuery,
        ) ?? null;
    }

    const code =
      extractAffiliateCode(row?.descricao_pt) ||
      (row?.slug?.startsWith("afiliado-") ? row.slug.replace(/^afiliado-/, "") : "");
    if (!row || !code) {
      return { ok: false as const, message: "Não encontrámos nenhum registo com esse email ou código." };
    }

    return { ok: true as const, code, nome: row.nome || code, localidade: row.concelho || "" };
  });
export const getAffiliateProgress = createServerFn({ method: "POST" })
  .inputValidator((data) => progressInput.parse(data))
  .handler(async ({ data }) => {
    if (!supabase) return { ok: false as const };
    const code = data.code.trim().toLowerCase();
    const sourceKey = `${AFFILIATE_CONTRIBUTION_PREFIX}${code}`;

    const [{ data: profile }, { data: items }] = await Promise.all([
      supabase
        .from("comercio_local_sugestoes")
        .select("nome, concelho, pais, imagem_url, bio_embaixador")
        .eq("tipo", AFFILIATE_TIPO)
        .eq("slug", `afiliado-${code}`)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("comercio_local_sugestoes")
        .select("slug, nome, concelho, estado, tipo")
        .eq("fonte", sourceKey)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const contributions = (items ?? []).map((item) => ({
      slug: item.slug ?? "",
      titulo: item.nome ?? "Contribuição",
      localidade: item.concelho ?? "Portugal",
      estado: item.estado ?? "pendente",
      tipo: item.tipo ?? "ficha_gratis",
    }));

    const approvedCount = contributions.filter((c) => c.estado === "aprovado" || c.estado === "ativo").length;

    return {
      ok: true as const,
      goal: AMBASSADOR_GOAL,
      approvedCount,
      unlocked: approvedCount >= AMBASSADOR_GOAL,
      contributions,
      profile: {
        nome: profile?.nome ?? "",
        localidade: profile?.concelho ?? "",
        pais: profile?.pais ?? "Portugal",
        imagemUrl: profile?.imagem_url ?? "",
        bio: profile?.bio_embaixador ?? "",
      },
    };
  });

export const submitAffiliateContribution = createServerFn({ method: "POST" })
  .inputValidator((data) => contributionInput.parse(data))
  .handler(async ({ data }) => {
    if (!supabase) return { ok: false as const, message: "Base de dados indisponível." };

    const code = data.code.trim().toLowerCase();
    const titulo = data.titulo.trim();
    const localidade = data.localidade.trim();
    const slugBase = titulo
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
    const stamp = Date.now().toString(36);
    const cleanPhoto = (data.fotoUrl ?? "").trim();
    const { error } = await supabase.from("comercio_local_sugestoes").insert({
      slug: `contrib-${slugBase || "local"}-${stamp}`,
      nome: titulo,
      tipo: data.categoria === "foto_real" ? "afiliado_foto" : "afiliado_ficha",
      distrito: getNationalDistrictForMunicipality(localidade) ?? "faro",
      concelho: localidade,
      descricao_pt: (data.descricao ?? "").trim() || `Contribuição submetida pelo afiliado ${code}`,
      imagem_url: cleanPhoto || null,
      fonte: `${AFFILIATE_CONTRIBUTION_PREFIX}${code}`,
      estado: "pendente",
    });

    if (error) return { ok: false as const, message: `Não foi possível registar a contribuição: ${error.message}` };

    try {
      await sendToInbox(
        `Nova Contribuição de Afiliado (${code}): ${titulo}`,
        `<p><strong>Afiliado:</strong> ${escapeHtml(code)}</p><p><strong>Tipo:</strong> ${escapeHtml(data.categoria)}</p><p><strong>Título:</strong> ${escapeHtml(titulo)}</p><p><strong>Localidade:</strong> ${escapeHtml(localidade)}</p>${cleanPhoto ? `<p><strong>Foto:</strong> ${escapeHtml(cleanPhoto)}</p>` : ""}`,
      );
    } catch {
      // Ignora falha de notificação
    }

    return { ok: true as const };
  });

export const updateAmbassadorProfile = createServerFn({ method: "POST" })
  .inputValidator((data) => ambassadorProfileInput.parse(data))
  .handler(async ({ data }) => {
    if (!supabase) return { ok: false as const, message: "Base de dados indisponível." };

    const code = data.code.trim().toLowerCase();
    const { error } = await supabase
      .from("comercio_local_sugestoes")
      .update({
        nome: data.nome.trim(),
        pais: data.pais.trim() || "Portugal",
        bio_embaixador: (data.bio ?? "").trim() || null,
        imagem_url: (data.imagemUrl ?? "").trim() || null,
      })
      .eq("tipo", AFFILIATE_TIPO)
      .eq("slug", `afiliado-${code}`);

    if (error) return { ok: false as const, message: `Não foi possível atualizar o perfil: ${error.message}` };

    return { ok: true as const };
  });

export const getAmbassadorPublicProfile = createServerFn({ method: "GET" })
  .inputValidator((data) => progressInput.parse(data))
  .handler(async ({ data }) => {
    if (!supabase) return { ok: false as const, reason: "unavailable" as const };
    const code = data.code.trim().toLowerCase();
    const sourceKey = `${AFFILIATE_CONTRIBUTION_PREFIX}${code}`;

    const [{ data: profile }, { data: items }] = await Promise.all([
      supabase
        .from("comercio_local_sugestoes")
        .select("nome, concelho, pais, imagem_url, bio_embaixador")
        .eq("tipo", AFFILIATE_TIPO)
        .eq("slug", `afiliado-${code}`)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("comercio_local_sugestoes")
        .select("slug, nome, concelho, descricao_pt, imagem_url, estado, tipo")
        .eq("fonte", sourceKey)
        .in("estado", ["aprovado", "ativo"])
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    if (!profile) return { ok: false as const, reason: "not_found" as const };

    const approvedItems = (items ?? []).map((item) => ({
      slug: item.slug ?? "",
      titulo: item.nome ?? "Tesouro Local",
      localidade: item.concelho ?? "Portugal",
      descricao: item.descricao_pt ?? "",
      imagemUrl: item.imagem_url ?? "",
      tipo: item.tipo ?? "afiliado_ficha",
    }));

    return {
      ok: true as const,
      code,
      goal: AMBASSADOR_GOAL,
      approvedCount: approvedItems.length,
      unlocked: approvedItems.length >= AMBASSADOR_GOAL,
      ambassador: {
        nome: profile.nome ?? code,
        localidade: profile.concelho ?? "Portugal",
        pais: profile.pais ?? "Portugal",
        imagemUrl: profile.imagem_url ?? "",
        bio: profile.bio_embaixador ?? "",
      },
      contributions: approvedItems,
    };
  });
