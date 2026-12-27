export const AFFILIATE_TIPO = "afiliado_parceiro";
export const AFFILIATE_EMAIL_SOURCE_PREFIX = "afiliado-email-sha256:";
export const AFFILIATE_CONTRIBUTION_PREFIX = "afiliado-ref:";
export const AMBASSADOR_GOAL = 5;

export interface AffiliateLinks {
  partnerLink: string;
  qrLink: string;
  ambassadorLink: string;
}

export interface AffiliateRecordInput {
  nome: string;
  code: string;
  localidade: string;
  distrito: string;
  emailSource: string;
}

export function extractAffiliateCode(description: string | null | undefined): string | null {
  const match = description?.match(/\bref:\s*([a-z0-9-]+)\b/i);
  return match?.[1]?.toLowerCase() ?? null;
}

/** A one-way identifier lets the owner look up an email without publishing it in a public row. */
export async function getAffiliateEmailSource(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${AFFILIATE_EMAIL_SOURCE_PREFIX}${hex}`;
}

export function buildAffiliateLinks(code: string, name: string, localidade: string): AffiliateLinks {
  const origin = `https://${["portugal365", "pt"].join(".")}`;
  const partnerUrl = new URL("/empresas", origin);
  partnerUrl.searchParams.set("ref", code);

  const qrUrl = new URL("/kit-qr", origin);
  qrUrl.searchParams.set("anfitriao", name.trim());
  qrUrl.searchParams.set("ref", code);
  if (localidade.trim()) qrUrl.searchParams.set("local", localidade.trim());

  const ambassadorUrl = new URL(`/embaixador/${encodeURIComponent(code)}`, origin);

  return {
    partnerLink: partnerUrl.toString(),
    qrLink: qrUrl.toString(),
    ambassadorLink: ambassadorUrl.toString(),
  };
}

/** Uses only columns that exist in the live comercio_local_sugestoes table. */
export function buildAffiliateRecord({ nome, code, localidade, distrito, emailSource }: AffiliateRecordInput) {
  return {
    slug: `afiliado-${code}`,
    nome: nome.trim(),
    tipo: AFFILIATE_TIPO,
    distrito,
    concelho: localidade.trim() || "Portugal",
    pais: "Portugal",
    descricao_pt: `Afiliado Portugal365 (ref: ${code})`,
    fonte: emailSource,
    estado: "ativo",
  };
}
