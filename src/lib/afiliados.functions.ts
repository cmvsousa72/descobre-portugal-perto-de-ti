import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getNationalDistrictForMunicipality } from "@/data/distritos";
import {
  AFFILIATE_TIPO,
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

type AffiliateRow = {
  nome: string | null;
  concelho: string | null;
  descricao_pt: string | null;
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
  if (!process.env["LOVABLE_API_KEY"] || !process.env["RESEND_API_KEY"]) return false;
  try {
    const res = await fetch("https://connector-gateway.lovable.dev/resend/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env["LOVABLE_API_KEY"] ?? ""}`,
        "X-Connection-Api-Key": process.env["RESEND_API_KEY"] ?? "",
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

    if (existingError) return { ok: false as const, message: "Não foi possível verificar o registo. Tenta novamente." };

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
    if (insertError) return { ok: false as const, message: "Não foi possível gravar o registo. Tenta novamente." };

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
      <h3 style="margin:16px 0 8px;font-size:15px">Patamares de Comissão & Regras</h3>
      <ul style="margin:0 0 16px;padding-left:18px;color:#333;font-size:14px">
        <li><strong>1 a 5 adesões:</strong> 10% sobre cada subscrição paga</li>
        <li><strong>6 a 14 adesões:</strong> 15% sobre cada subscrição paga</li>
        <li><strong>15+ adesões:</strong> 20% sobre cada subscrição paga</li>
        <li><strong>Levantamento:</strong> A partir de 50 € acumulados, mediante pedido para ${CONTACT_EMAIL}</li>
      </ul>
      <p style="font-size:12px;color:#666">Guarda este email para consultares o teu código sempre que precisares.</p>
    </div>`;

    const emailSent = await sendAffiliateEmail(
      cleanEmail,
      `O teu Código de Afiliado Portugal365: ${code}`,
      affiliateHtml,
    );

    try {
      await sendToInbox(
        `Novo Afiliado Registado: ${cleanName} (${code})`,
        `<p><strong>Nome:</strong> ${escapeHtml(cleanName)}</p><p><strong>Email:</strong> ${escapeHtml(cleanEmail)}</p><p><strong>Zona:</strong> ${escapeHtml(cleanLocal || "Portugal")}</p><p><strong>Código:</strong> ${escapeHtml(code)}</p>`,
      );
    } catch {
      // O registo já está gravado; uma falha de email não deve bloquear o painel.
    }

    return {
      ok: true as const,
      code,
      nome: cleanName,
      localidade: cleanLocal,
      emailSent,
      alreadyExisted: false,
    };
  });

export const lookupAfiliado = createServerFn({ method: "POST" })
  .inputValidator((data) => lookupInput.parse(data))
  .handler(async ({ data }) => {
    const query = data.query.trim();
    if (!supabase) return { ok: false as const, message: "Base de dados indisponível." };

    let row: AffiliateRow | null = null;
    if (query.includes("@")) {
      const emailSource = await getAffiliateEmailSource(query);
      const { data, error } = await supabase
        .from("comercio_local_sugestoes")
        .select("nome, concelho, descricao_pt")
        .eq("tipo", AFFILIATE_TIPO)
        .eq("fonte", emailSource)
        .limit(1)
        .maybeSingle();
      if (error) return { ok: false as const, message: "Não foi possível consultar o registo. Tenta novamente." };
      row = data;
    } else {
      const codeQuery = query.toLowerCase();
      if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(codeQuery)) {
        return { ok: false as const, message: "Não encontrámos nenhum registo com esse email ou código." };
      }
      const { data, error } = await supabase
        .from("comercio_local_sugestoes")
        .select("nome, concelho, descricao_pt")
        .eq("tipo", AFFILIATE_TIPO)
        .ilike("descricao_pt", `%ref: ${codeQuery}%`)
        .limit(10);
      if (error) return { ok: false as const, message: "Não foi possível consultar o registo. Tenta novamente." };
      row = data?.find((candidate) => extractAffiliateCode(candidate.descricao_pt) === codeQuery) ?? null;
    }

    const code = extractAffiliateCode(row?.descricao_pt);
    if (!row || !code) {
      return { ok: false as const, message: "Não encontrámos nenhum registo com esse email ou código." };
    }

    return {
      ok: true as const,
      code,
      nome: row.nome || code,
      localidade: row.concelho || "",
    };
  });
