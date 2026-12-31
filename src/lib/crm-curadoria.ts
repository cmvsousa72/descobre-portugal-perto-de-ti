import { supabase } from "@/lib/supabase";
import { BUSINESS_PLANS } from "@/lib/empresas";
import { affiliateCommissionRate } from "@/lib/affiliate-commission";
export { affiliateCommissionRate } from "@/lib/affiliate-commission";

export const PILOT_PENDING_SLUGS = [
  "capela-dos-ossos-alcantarilha-silves",
  "castelo-muralhas-alcantarilha-silves",
  "igreja-matriz-alcantarilha-silves",
  "mercado-mensal-alcantarilha-silves",
  "capela-nossa-senhora-da-rocha-porches",
  "praia-cova-redonda-porches-lagoa",
  "trilho-costeiro-porches-albandeira-lagoa",
  "igreja-matriz-porches-lagoa",
  "igreja-matriz-pera-silves",
  "observatorio-aves-lagoa-salgados-pera",
  "passadicos-dunas-pera-salgados",
  "lavadouro-chamines-tradicionais-pera-silves",
  "praia-dos-pescadores-armacao-de-pera",
  "fortaleza-armacao-de-pera-silves",
  "capela-santo-antonio-miradouro-fortaleza-armacao-de-pera",
  "chale-caldas-vasconcelos-armacao-de-pera",
  "igreja-matriz-armacao-de-pera-silves",
  "rotunda-do-barco-armacao-de-pera",
  "minigolfe-jardim-frente-maritima-armacao-de-pera",
] as const;

export interface CrmPlaceRecord {
  id: string;
  slug: string;
  nome: string;
  categoria: string;
  subtipo: string;
  distrito: string;
  concelho: string;
  freguesia: string;
  morada: string;
  latitude: string;
  longitude: string;
  descricao: string;
  descricao_en: string;
  imagem_url: string;
  horarios: string;
  website: string;
  contactos: string;
  fonte_oficial: string;
  verificado: boolean;
  estado_funcionamento?: string;
  tabela: "recursos_turisticos" | "monumentos" | "miradouros";
}

export interface CrmEmpresaRecord {
  id: string;
  nome: string;
  slug: string;
  area: string;
  categoria: string;
  distrito: string;
  concelho: string;
  whatsapp: string;
  email: string;
  website: string;
  descricao: string;
  plano: string;
  periodo: string;
  estado: string;
  codigo_fundador: string;
  origem: string;
  destaque: boolean;
  created_at: string;
  data_expiracao?: string | null;
  pt365_ativado_em?: string | null;
  pt365_bonus_lancamento?: boolean;
}

export interface CrmSugestaoRecord {
  id: string;
  slug: string;
  nome: string;
  tipo: string;
  distrito: string;
  concelho: string;
  descricao_pt: string;
  imagem_url: string;
  pais: string;
  bio_embaixador: string;
  email_contacto: string;
  telefone: string;
  fonte: string;
  estado: string;
  created_at: string;
}

export interface CrmMarketingPost {
  id: string;
  titulo: string;
  canal: string;
  conteudo: string;
  estado: string;
  created_at: string;
}

export { searchWikimediaForPlace, type WikiPhotoCandidate } from "@/lib/crm-photo-suggestions";

/** The two explicitly identified historical demo listings. Keep the records for audit, not reporting. */
export function isTestEmpresa(emp: Pick<CrmEmpresaRecord, "slug">): boolean {
  return emp.slug === "passeios-teste-algarve" || emp.slug === "passeios-teste-algarve-b51p";
}

export function isLegacyQrContact(suggestion: Pick<CrmSugestaoRecord, "tipo">): boolean {
  return suggestion.tipo === "parceiro_qr_gratis" || suggestion.tipo === "partilha_qr_pessoal";
}

export function getPlanRevenueEur(plano: string, periodo: string): number {
  const planId=plano==="profissional"?"operador_turistico":plano==="destaque"?"multi_experiencia":plano;
  return BUSINESS_PLANS.find(p=>p.id===planId)?.prices[periodo==="semestral"?"semestral":"anual"].total??0;
}

export function extractAffiliateRefFromEmpresa(emp: CrmEmpresaRecord): {
  refCode: string;
  commissionPaid: boolean;
} {
  const raw = (emp.codigo_fundador || "").trim();
  if (!raw) return { refCode: "", commissionPaid: false };
  const paid = raw.toUpperCase().includes("[PAGO]");
  const cleaned = raw.replace(/\[PAGO\]/gi, "").replace(/^ref:/i, "").trim();
  return { refCode: cleaned, commissionPaid: paid };
}

/** Financial figures are indicative at today's tier, not confirmed net receipts or a payout. */
export function isCommerciallyActive(emp: CrmEmpresaRecord, now=Date.now()):boolean {
  return !isTestEmpresa(emp) && emp.estado==="ativo" && (!emp.data_expiracao || Date.parse(emp.data_expiracao)>now) && getPlanRevenueEur(emp.plano,emp.periodo)>0;
}
export function affiliateCodes(sugestoes: CrmSugestaoRecord[]):Set<string> {
  return new Set(sugestoes.filter(s=>s.tipo==="afiliado_parceiro"&&s.estado==="ativo").map(s=>s.slug.replace(/^afiliado-/i,"").toLowerCase()));
}
export function getCommissionEstimate(emp:CrmEmpresaRecord, empresas:CrmEmpresaRecord[], codes:ReadonlySet<string>, now=Date.now()){
  const {refCode,commissionPaid}=extractAffiliateRefFromEmpresa(emp);
  const code=refCode.toLowerCase();
  const valid=Boolean(code&&codes.has(code)&&isCommerciallyActive(emp,now));
  const count=valid?empresas.filter(e=>isCommerciallyActive(e,now)&&extractAffiliateRefFromEmpresa(e).refCode.toLowerCase()===code).length:0;
  const rate=affiliateCommissionRate(count);
  return {refCode,commissionPaid,eligible:valid,rate,count,estimated:valid&&!commissionPaid?Math.round(getPlanRevenueEur(emp.plano,emp.periodo)*rate*100)/100:0};
}

export function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<string | number | boolean>>): void {
  const escapeCell = (val: string | number | boolean) => {
    const raw = String(val ?? "");
    const str = (typeof val === "string" && /^[\s]*[=+\-@]|^[\t\r]/.test(raw) ? "'" + raw : raw).replace(/"/g, '""');
    return `"${str}"`;
  };
  const csvLines = [
    headers.map(escapeCell).join(";"),
    ...rows.map((r) => r.map(escapeCell).join(";")),
  ];
  const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function detectPlaceTable(row: Record<string, unknown>): "recursos_turisticos" | "monumentos" | "miradouros" {
  const origem = String(
    row["origem_tabela"] ?? row["tabela_origem"] ?? row["tabela"] ?? row["tipo_ponto"] ?? row["categoria"] ?? "",
  ).toLowerCase();
  if (origem.includes("monumento")) return "monumentos";
  if (origem.includes("miradouro")) return "miradouros";
  return "recursos_turisticos";
}
export function mapRowToCrmPlace(row: Record<string, unknown>): CrmPlaceRecord {
  const tabela = detectPlaceTable(row);
  return {
    id: String(row["id"] ?? row["slug"] ?? ""),
    slug: String(row["slug"] ?? ""),
    nome: String(row["nome"] ?? row["titulo"] ?? ""),
    categoria: String(row["categoria"] ?? ""),
    subtipo: String(row["subtipo"] ?? row["subcategoria"] ?? ""),
    distrito: String(row["distrito"] ?? ""),
    concelho: String(row["concelho"] ?? ""),
    freguesia: String(row["freguesia"] ?? ""),
    morada: String(row["morada"] ?? ""),
    latitude: row["latitude"] != null ? String(row["latitude"]) : "",
    longitude: row["longitude"] != null ? String(row["longitude"]) : "",
    descricao: String(row["descricao"] ?? row["descricao_pt"] ?? ""),
    descricao_en: String(row["descricao_en"] ?? ""),
    imagem_url: String(row["imagem_url"] ?? row["foto_url"] ?? row["foto_capa"] ?? row["imagem"] ?? "").trim(),
    horarios: String(row["horarios"] ?? row["horario"] ?? ""),
    website: String(row["website"] ?? ""),
    contactos: String(row["contactos"] ?? row["telefone"] ?? ""),
    fonte_oficial: String(row["fonte_oficial"] ?? row["fonte"] ?? "").trim(),
    verificado: row["verificado"] === undefined ? true : Boolean(row["verificado"]),
    estado_funcionamento: String(row["estado_funcionamento"] ?? "ativo"),
    tabela,
  };
}

export async function uploadFileToOfficialBucket(slug: string, file: File | Blob, contentType?: string): Promise<string | null> {
  if (!supabase) return null;
  const mime = contentType || file.type || "image/jpeg";
  const ext = mime.toLowerCase().includes("png") ? "png" : mime.toLowerCase().includes("webp") ? "webp" : "jpg";
  const safeSlug = slug.replace(/[^a-z0-9-]+/gi, "-").toLowerCase();
  const storagePath = `curadoria/${safeSlug || "local"}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from("fotos-oficiais")
    .upload(storagePath, file, { contentType: mime, upsert: true });
  if (error) return null;
  const { data } = supabase.storage.from("fotos-oficiais").getPublicUrl(storagePath);
  return data.publicUrl;
}
