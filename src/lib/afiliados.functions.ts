import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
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

function generateUniqueRefCode(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);
  const suffix = Math.floor(100 + Math.random() * 900);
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
    const cleanName = data.nome.trim();
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanLocal = (data.localidade ?? "").trim();

    // 1. Verifica se este email já tem um código registado no Supabase
    if (supabase) {
      const { data: existing } = await supabase
        .from("comercio_local_sugestoes")
        .select("nome, concelho, descricao_pt")
        .eq("tipo", "afiliado_parceiro")
        .ilike("email_contacto", cleanEmail)
        .limit(1)
        .maybeSingle();

      if (existing?.descricao_pt) {
        const match = existing.descricao_pt.match(/ref:\s*([a-z0-9-]+)/i);
        if (match?.[1]) {
          return {
            ok: true as const,
            code: match[1],
            nome: existing.nome || cleanName,
            localidade: existing.concelho || cleanLocal,
            emailSent: false,
            alreadyExisted: true,
          };
        }
      }
    }

    // 2. Gera novo código único e grava no Supabase
    const code = generateUniqueRefCode(cleanName);
    if (supabase) {
      await supabase.from("comercio_local_sugestoes").insert({
        nome: cleanName,
        concelho: cleanLocal || "Portugal",
        tipo: "afiliado_parceiro",
        email_contacto: cleanEmail,
        descricao_pt: `Afiliado Portugal365 (ref: ${code})`,
        estado: "ativo",
      });
    }

    const partnerLink = `https://portugal365.pt{code}`;
    const qrLink = `https://portugal365.pt{encodeURIComponent(cleanName)}&ref=${encodeURIComponent(code)}${cleanLocal ? `&local=${encodeURIComponent(cleanLocal)}` : ""}`;

    // 3. Envia email de confirmação ao afiliado com o seu código e condições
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

    // 4. Alerta também a caixa geral@portugal365.pt
    await sendToInbox(
      `Novo Afiliado Registado: ${cleanName} (${code})`,
      `<p><strong>Nome:</strong> ${escapeHtml(cleanName)}</p><p><strong>Email:</strong> ${escapeHtml(cleanEmail)}</p><p><strong>Zona:</strong> ${escapeHtml(cleanLocal || "Portugal")}</p><p><strong>Código:</strong> ${escapeHtml(code)}</p>`,
    );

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
    const q = data.query.trim();
    if (!supabase) return { ok: false as const, message: "Base de dados indisponível." };

    const { data: row } = await supabase
      .from("comercio_local_sugestoes")
      .select("nome, concelho, descricao_pt")
      .eq("tipo", "afiliado_parceiro")
      .or(`email_contacto.ilike.${q},descricao_pt.ilike.%${q}%`)
      .limit(1)
      .maybeSingle();

    if (!row?.descricao_pt) {
      return { ok: false as const, message: "Não encontrámos nenhum registo com esse email ou código." };
    }
    const match = row.descricao_pt.match(/ref:\s*([a-z0-9-]+)/i);
    const code = match?.[1];
    if (!code) {
      return { ok: false as const, message: "Não foi possível recuperar o código desse registo." };
    }

    return {
      ok: true as const,
      code,
      nome: row.nome || code,
      localidade: row.concelho || "",
    };
  });

