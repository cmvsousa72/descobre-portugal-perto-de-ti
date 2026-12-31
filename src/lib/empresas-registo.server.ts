import { isPtispEmailConfigured, sendPortugal365Email } from "@/lib/pt365-email.server";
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
  return isPtispEmailConfigured() || Boolean(process.env["RESEND_API_KEY"]);
}

/** Save records first; send the notification via the existing mailbox when configured. */
export async function sendToInbox(subject: string, html: string): Promise<boolean> {
  if (!isEmailConfigured()) { console.warn("[email] Configuração de envio ausente; consulta a curadoria."); return false; }
  return sendPortugal365Email(CONTACT_EMAIL,subject,html);
}

/** Alerts the Portugal365 inbox about a pending listing. Never throws: the listing is already saved. */
async function sendApprovalEmail(record: EmpresaInsert, origin: string): Promise<boolean> {
  if (!isEmailConfigured()) {
    console.error("[registo] Email não está ligado: alerta de nova ficha não enviado.");
    return false;
  }
  const plan = getPlanById(record.plano);
  const period = record.periodo ?? "anual";
  const approveUrl = `${origin}/admin/curadoria?tab=empresas`;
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
<p style="margin:24px 0"><a href="${escapeHtml(approveUrl)}" style="background:#1E7E53;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold">Consultar na curadoria e confirmar pagamento</a></p>
</div>`;
  return sendToInbox(`Nova ficha pendente: ${record.nome} (${record.concelho})`, html);
}

export type RegisterEmpresaResult =
  | { ok: true; slug: string; nome: string; concelho: string; emailSent: boolean }
  | { ok: false; message: string };

export async function registerEmpresa(form: EmpresaFormValues, origin: string): Promise<RegisterEmpresaResult> {
  const result = await submitEmpresa(supabase, form);
  if (!result.ok) {
    return {
      ok: false,
      message:
        result.reason === "not_configured"
          ? "Ligação à base de dados ainda não configurada."
          : `Não foi possível gravar o registo na base de dados: ${result.message}`,
    };
  }
  const emailSent = await sendApprovalEmail(result.data, origin);
  return {
    ok: true,
    slug: result.data.slug,
    nome: result.data.nome,
    concelho: result.data.concelho,
    emailSent,
  };
}
