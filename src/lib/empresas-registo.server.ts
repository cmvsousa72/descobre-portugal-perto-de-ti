import { CONTACT_EMAIL } from "@/lib/contact";
import {
  getListingMonths,
  formatEuro,
  getPlanById,
  submitEmpresa,
  type EmpresaFormValues,
  type EmpresaInsert,
} from "@/lib/empresas";
import { supabase } from "@/lib/supabase";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env["LOVABLE_API_KEY"] && process.env["RESEND_API_KEY"]);
}

/** Sends to the Portugal365 inbox, falling back to Resend's test sender. Never throws. */
export async function sendToInbox(subject: string, html: string): Promise<boolean> {
  if (!isEmailConfigured()) return false;
  try {
    const status = await sendViaResend(`Portugal365 <${CONTACT_EMAIL}>`, subject, html);
    if (status < 300) return true;
    return (await sendViaResend("Portugal365 <onboarding@resend.dev>", subject, html)) < 300;
  } catch (error) {
    console.error("[email] Resend inacessível:", error);
    return false;
  }
}

async function sendViaResend(from: string, subject: string, html: string): Promise<number> {
  const response = await fetch("https://connector-gateway.lovable.dev/resend/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env["LOVABLE_API_KEY"] ?? ""}`,
      "X-Connection-Api-Key": process.env["RESEND_API_KEY"] ?? "",
    },
    body: JSON.stringify({ from, to: [CONTACT_EMAIL], subject, html }),
  });
  if (!response.ok) {
    console.error(`[registo] Resend falhou [${response.status}]: ${await response.text()}`);
  }
  return response.status;
}

/** Alerts the Portugal365 inbox about a pending listing. Never throws: the listing is already saved. */
async function sendApprovalEmail(record: EmpresaInsert, origin: string, canApprove: boolean): Promise<boolean> {
  if (!process.env["LOVABLE_API_KEY"] || !process.env["RESEND_API_KEY"]) {
    console.error("[registo] Resend não está ligado: alerta de nova ficha não enviado.");
    return false;
  }
  const plan = getPlanById(record.plano);
  const period = record.periodo ?? "anual";
  const approveUrl = `${origin}/api/public/aprovar-empresa?slug=${encodeURIComponent(record.slug)}&token=${encodeURIComponent(record.token_aprovacao ?? "")}`;
  const rows: Array<[string, string]> = [
    ["Negócio", record.nome],
    [
      "Plano",
      `${plan.name.pt} — ${period} (${formatEuro(plan.prices[period].total, "pt")}, ${getListingMonths(record.plano, period)} meses de ficha)`,
    ],
    ["Acesso", "Regresso do pagamento Stripe (confirma o pagamento no Stripe antes de aprovar)"],
    ["Área", record.area],
    ["Categoria", record.categoria],
    ["Local", `${record.concelho} (${record.distrito})`],
    ["WhatsApp", record.whatsapp],
    ["Email", record.email],
    ["Website", record.website ?? "—"],
    ["Descrição", record.descricao],
    ["Slug", record.slug],
  ];
  const html = `<div style="font-family:Arial,sans-serif;color:#1B365D;max-width:560px">
<h2 style="margin:0 0 4px">Nova ficha pendente de aprovação</h2>
<p style="margin:0 0 16px;color:#555">A ficha não aparece no site até ser aprovada.</p>
<table style="border-collapse:collapse;width:100%;font-size:14px">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee;font-weight:bold;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;color:#222">${escapeHtml(value)}</td></tr>`,
    )
    .join("")}</table>
${
  canApprove
    ? `<p style="margin:24px 0"><a href="${escapeHtml(approveUrl)}" style="background:#1E7E53;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold">Aprovar ficha com 1 clique</a></p>`
    : `<p style="margin:24px 0;color:#D95D39"><strong>Aprovação num clique indisponível:</strong> a atualização da base de dados ainda não foi executada. Aprova esta ficha manualmente no Supabase (estado = 'ativo').</p>`
}
</div>`;
  return sendToInbox(`Nova ficha pendente: ${record.nome} (${record.concelho})`, html);
}

export type RegisterEmpresaResult =
  | { ok: true; slug: string; nome: string; concelho: string; emailSent: boolean }
  | { ok: false; message: string };

export async function registerEmpresa(form: EmpresaFormValues, origin: string): Promise<RegisterEmpresaResult> {
  const result = await submitEmpresa(supabase, form, { approvalToken: crypto.randomUUID() });
  if (!result.ok) {
    return {
      ok: false,
      message:
        result.reason === "not_configured"
          ? "Ligação à base de dados ainda não configurada."
          : `Não foi possível gravar o registo na base de dados: ${result.message}`,
    };
  }
  const emailSent = await sendApprovalEmail(result.data, origin, !result.legacy);
  return {
    ok: true,
    slug: result.data.slug,
    nome: result.data.nome,
    concelho: result.data.concelho,
    emailSent,
  };
}

/** Publishes a pending listing when the slug and its one-time token match. */
export async function approveEmpresa(slug: string, token: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc("aprovar_empresa", { p_slug: slug, p_token: token });
  if (error) console.error(`[registo] aprovação falhou: ${error.message}`);
  return !error && data === true;
}
