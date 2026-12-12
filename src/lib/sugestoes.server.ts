import { escapeHtml, sendToInbox } from "@/lib/empresas-registo.server";
import type { CommunitySuggestion } from "@/lib/sugestoes-comunidade";

/** Tells the Portugal365 inbox that a visitor's suggestion is waiting in `sugestoes_comunidade`. */
export async function sendPlaceSuggestion(suggestion: CommunitySuggestion): Promise<boolean> {
  const rows: Array<[string, string]> = [
    ["Local sugerido", suggestion.name],
    ["Distrito", suggestion.district],
    ["Concelho", suggestion.municipality],
    ["Categoria", suggestion.category || "—"],
    ["Gratuito", suggestion.free ? "Sim" : "Não"],
    ["Descrição", suggestion.description || "—"],
    ["Google Maps", suggestion.mapsLink || "—"],
    ["Nome do visitante", suggestion.authorName || "—"],
    ["Email do visitante", suggestion.authorEmail || "—"],
  ];
  const html = `<div style="font-family:Arial,sans-serif;color:#1B365D;max-width:560px">
<h2 style="margin:0 0 4px">Nova sugestão de um visitante</h2>
<p style="margin:0 0 16px;color:#555">Guardada como pendente em sugestoes_comunidade. Confirma os dados antes de publicar.</p>
<table style="border-collapse:collapse;width:100%;font-size:14px">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee;font-weight:bold;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;color:#222">${escapeHtml(value)}</td></tr>`,
    )
    .join("")}</table></div>`;
  return sendToInbox(`Sugestão de local: ${suggestion.name} (${suggestion.municipality})`, html);
}
