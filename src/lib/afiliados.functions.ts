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
      .select("nome, concelho, descricao_pt")
      .eq("tipo", AFFILIATE_TIPO)
      .eq("fonte", emailSource)
      .limit(1)
      .maybeSingle();

    if (existingError) return { ok: false as const, message: `Erro ao verificar registo: ${existingError.message}` };

    const existingCode = extractAffiliateCode(existing?.descricao_pt);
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
    if (existing) return { ok: false as const, message: "O registo existente não tem um código válido." };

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
