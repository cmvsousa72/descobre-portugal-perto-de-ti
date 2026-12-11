import { escapeHtml, sendToInbox } from "@/lib/empresas-registo.server";

export interface PlaceSuggestion {
  name: string;
  municipality: string;
  kind: "passeio_gratis" | "parque_criancas" | "outro";
  note: string;
  email: string;
}

const KIND_LABELS: Record<PlaceSuggestion["kind"], string> = {
  passeio_gratis: "Passeio grátis",
  parque_criancas: "Parque para crianças",
  outro: "Outro",
};

/** Sends a visitor's 30-second suggestion to the Portugal365 inbox. */
export async function sendPlaceSuggestion(suggestion: PlaceSuggestion): Promise<boolean> {
  const rows: Array<[string, string]> = [
    ["Local sugerido", suggestion.name],
    ["Concelho", suggestion.municipality],
    ["Tipo", KIND_LABELS[suggestion.kind]],
    ["Nota", suggestion.note || "—"],
    ["Email do visitante", suggestion.email || "—"],
  ];
  const html = `<div style="font-family:Arial,sans-serif;color:#1B365D;max-width:560px">
<h2 style="margin:0 0 4px">Nova sugestão de um visitante</h2>
<p style="margin:0 0 16px;color:#555">Enviada pelo botão "Sugere em 30s" do site. Confirma os dados antes de publicar.</p>
<table style="border-collapse:collapse;width:100%;font-size:14px">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee;font-weight:bold;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;color:#222">${escapeHtml(value)}</td></tr>`,
    )
    .join("")}</table></div>`;
  return sendToInbox(`Sugestão de local: ${suggestion.name} (${suggestion.municipality})`, html);
}
