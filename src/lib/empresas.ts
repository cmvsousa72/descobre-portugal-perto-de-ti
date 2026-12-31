import type { SupabaseClient } from "@supabase/supabase-js";
import type { CategoryId, DistrictId, PlaceDistrictId } from "@/data/place-types";
import type { BilingualText, Language } from "@/lib/i18n";
import type { BusinessCategory } from "@/lib/business-categories";

/** Plans sold today. Single source of truth for the values written to empresas.plano. */
export const EMPRESA_PLAN_IDS = ["comercio_local", "operador_turistico", "multi_experiencia"] as const;
/** Plans of businesses registered before December 2026; still read, no longer sold. */
export const LEGACY_PLAN_IDS = ["gratuito", "profissional", "destaque"] as const;

export type EmpresaPlanId = (typeof EMPRESA_PLAN_IDS)[number];
export type LegacyPlanId = (typeof LEGACY_PLAN_IDS)[number];
export type EmpresaPlanoDbValue = EmpresaPlanId | LegacyPlanId;

export const BILLING_PERIODS = ["anual", "semestral"] as const;
export type BillingPeriod = (typeof BILLING_PERIODS)[number];

export function isEmpresaPlan(value: unknown): value is EmpresaPlanId {
  return typeof value === "string" && EMPRESA_PLAN_IDS.includes(value as EmpresaPlanId);
}

export function isBillingPeriod(value: unknown): value is BillingPeriod {
  return value === "anual" || value === "semestral";
}

/** Paying plans share one rank (fair rotation decides the order); the old free plan comes last. */
export function getEmpresaPlanPriority(plan: string): number {
  if (isEmpresaPlan(plan) || plan === "destaque") return 1;
  if (plan === "profissional") return 2;
  return plan === "gratuito" ? 3 : 99;
}

export function hasProfessionalFeatures(plan: string): boolean {
  return isEmpresaPlan(plan) || plan === "profissional" || plan === "destaque";
}

export function getMaxPhotos(plan: string): number {
  if (plan === "gratuito") return 1;
  if (plan === "profissional") return 6;
  return 15;
}

/** Paid launch offer: only Comércio Local, only on the yearly plan. */
export const COMERCIO_ANNUAL_BONUS_MONTHS = 6;
export const COMERCIO_LAUNCH_SPOTS = 20;

export function getBonusMonths(plan: string, period: BillingPeriod): number {
  return plan === "comercio_local" && period === "anual" ? COMERCIO_ANNUAL_BONUS_MONTHS : 0;
}

/** Months of listing a payment buys: 12 or 6, plus the Comércio Local yearly bonus. */
export function getListingMonths(plan: string, period: BillingPeriod): number {
  return (period === "anual" ? 12 : 6) + getBonusMonths(plan, period);
}

/** Effective monthly price during the launch offer, or the regular monthly equivalent. */
export function getEffectiveMonthlyPrice(planId: EmpresaPlanId, period: BillingPeriod): number {
  const plan = getPlanById(planId);
  return getBonusMonths(planId, period) > 0
    ? plan.prices[period].total / getListingMonths(planId, period)
    : plan.prices[period].monthly;
}

export type EmpresaAreaId = "turismo" | "comercio_local";

export interface BusinessArea {
  id: EmpresaAreaId;
  label: BilingualText;
  hint: BilingualText;
}
export const EMPRESA_AREAS: readonly BusinessArea[] = [
  {
    id: "turismo",
    label: { pt: "Turismo", en: "Tourism" },
    hint: {
      pt: "Atividades turísticas, alojamento, restauração, tours e mobilidade.",
      en: "Tourist activities, accommodation, restaurants, tours and mobility.",
    },
  },
  {
    id: "comercio_local",
    label: { pt: "Comércio Local", en: "Local Commerce" },
    hint: {
      pt: "Comércio e serviços locais do concelho.",
      en: "Local shops and services in your municipality.",
    },
  },
];

export interface PlanPrice {
  /** Charged once per period, in euros. */
  total: number;
  /** Monthly equivalent shown on the plan card, in euros. */
  monthly: number;
}

export interface BusinessPlan {
  id: EmpresaPlanId;
  name: BilingualText;
  area: EmpresaAreaId;
  prices: Record<BillingPeriod, PlanPrice>;
  /** Listings included in the plan. */
  listings: number;
  features: readonly BilingualText[];
}

export const BUSINESS_PLANS: readonly BusinessPlan[] = [
  {
    id: "comercio_local",
    name: { pt: "Comércio Local", en: "Local Commerce" },
    area: "comercio_local",
    prices: { anual: { total: 99, monthly: 8.25 }, semestral: { total: 59, monthly: 9.8 } },
    listings: 1,
    features: [
      {
        pt: "1 ficha completa na tua área (Gastronomia, Comércio, Alojamento, Mobilidade (Táxis e Transfers) ou Serviços)",
        en: "1 complete listing in your field (Dining, Retail, Accommodation, Mobility (Taxis & Transfers) or Services)",
      },
      { pt: "Contacto direto sem intermediários: WhatsApp, telefone, morada e website", en: "Direct contact with no middlemen: WhatsApp, phone, address and website" },
      { pt: "0% de comissões sobre contactos ou reservas", en: "0% commissions on leads or bookings" },
      { pt: "Visibilidade local em rotação justa no concelho", en: "Local visibility in fair rotation across your municipality" },
    ],
  },
  {
    id: "operador_turistico",
    name: { pt: "Operador Turístico", en: "Tour Operator" },
    area: "turismo",
    prices: { anual: { total: 199, monthly: 16.5 }, semestral: { total: 119, monthly: 19.8 } },
    listings: 1,
    features: [
      { pt: "Tudo do plano Comércio Local incluído", en: "Everything in the Local Commerce plan included" },
      { pt: "1 ficha dedicada em Atividades Turísticas, Tours, Barcos ou Mobilidade", en: "1 dedicated listing in Tourist Activities, Tours, Boats or Mobility" },
      { pt: "Presença na secção de Experiências & Atividades da região", en: "Placement in the regional Experiences & Activities section" },
      { pt: "0% de comissões e rotação justa garantida", en: "0% commissions and guaranteed fair rotation" },
    ],
  },
  {
    id: "multi_experiencia",
    name: { pt: "Multi-Experiência", en: "Multi-Experience" },
    area: "turismo",
    prices: { anual: { total: 349, monthly: 29 }, semestral: { total: 199, monthly: 33.15 } },
    listings: 4,
    features: [
      { pt: "Tudo do plano Operador Turístico incluído", en: "Everything in the Tour Operator plan included" },
      { pt: "Até 4 fichas distintas, mesmo em áreas ou ramos de negócio diferentes", en: "Up to 4 separate listings, even across different business areas or sectors" },
      { pt: "Ideal para grupos, alojamentos com serviços extra ou vários espaços", en: "Ideal for business groups, stays with extra services or multiple venues" },
      { pt: "Máxima visibilidade regional em múltiplas categorias com 0% comissões", en: "Maximum regional visibility across multiple categories with 0% commissions" },
    ],
  },
];
const STRIPE_HOST = ["https:/", ["buy", "stripe", "com"].join(".")].join("/");

function buildStripeLink(code: string): string {
  return `${STRIPE_HOST}/${code}`;
}

/** Stripe Payment Links per plan and period. */
export const STRIPE_PLAN_LINKS: Record<EmpresaPlanId, Record<BillingPeriod, string>> = {
  comercio_local: {
    anual: buildStripeLink("fZu5kveFY7FKg3v9Cv43S05"),
    semestral: buildStripeLink("aFaaEP55o6BGaJbcOH43S06"),
  },
  operador_turistico: {
    anual: buildStripeLink("3cIfZ9apIe482cF2a343S07"),
    semestral: buildStripeLink("cNicMXapId04dVnbKD43S08"),
  },
  multi_experiencia: {
    anual: buildStripeLink("fZuaEP1Tc7FK04x6qj43S09"),
    semestral: buildStripeLink("bJe5kv0P8bW06sVeWP43S0a"),
  },
};

/** Returns the Stripe Checkout URL, attaching client_reference_id when an affiliate code is present. */
export function getStripeCheckoutUrl(
  planId: EmpresaPlanId,
  period: BillingPeriod,
  affiliateRef?: string | null,
): string {
  const base = STRIPE_PLAN_LINKS[planId][period];
  const cleanRef = (affiliateRef ?? "").trim().toUpperCase();
  if (!cleanRef) return base;
  const url = new URL(base);
  url.searchParams.set("client_reference_id", cleanRef);
  return url.toString();
}

export function formatEuro(value: number, lang: Language): string {
  const text = Number.isInteger(value) ? String(value) : value.toFixed(2);
  return lang === "pt" ? `${text.replace(".", ",")}€` : `€${text}`;
}

export interface EmpresaFormValues {
  plan: EmpresaPlanId;
  period: BillingPeriod;
  area: EmpresaAreaId;
  name: string;
  district: PlaceDistrictId;
  municipality: string;
  parish?: string;
  businessCategory?: BusinessCategory;
  category: CategoryId;
  priceFrom: string;
  whatsapp: string;
  email: string;
  website: string;
  description: string;
}

export interface EmpresaInsert {
  nome: string;
  slug: string;
  area: EmpresaAreaId;
  categoria: CategoryId;
  distrito: PlaceDistrictId;
  concelho: string;
  freguesia?: string;
  categoria_comercial?: BusinessCategory;
  whatsapp: string;
  email: string;
  website: string | null;
  descricao: string;
  plano: EmpresaPlanoDbValue;
  origem: "organica";
  estado: "pendente";
  periodo?: BillingPeriod;
  codigo_fundador?: string | null;
  token_aprovacao?: string;
}
export type SubmitEmpresaResult =
  | { ok: true; data: EmpresaInsert; legacy: boolean }

  | { ok: false; reason: "not_configured" | "insert_failed"; message: string };

export function getPlanById(planId: string): BusinessPlan {
  const match = BUSINESS_PLANS.find((plan) => plan.id === planId);
  return match ?? BUSINESS_PLANS[0]!;
}

export function isEmpresaArea(value: unknown): value is EmpresaAreaId {
  return value === "turismo" || value === "comercio_local";
}

/** The area a plan belongs to: the Comércio Local plan is local commerce, the others tourism. */
export function getAreaForPlan(planId: EmpresaPlanId): EmpresaAreaId {
  return getPlanById(planId).area;
}

export function getDefaultAreaForCategory(category: CategoryId): EmpresaAreaId {
  return category === "markets" ? "comercio_local" : "turismo";
}

export function generateEmpresaSlug(name: string): string {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "empresa";
}

export function validateEmpresaForm(form: EmpresaFormValues, lang: Language): string | null {
  const trimmedName = form.name.trim();
  const trimmedMunicipality = form.municipality.trim();
  const trimmedWhatsapp = form.whatsapp.trim();
  const trimmedEmail = form.email.trim();
  const trimmedDesc = form.description.trim();
  const trimmedWebsite = form.website.trim();
  const trimmedPrice = form.priceFrom.trim();
  const parsedPrice = Number(trimmedPrice);

  if (!trimmedName || !trimmedMunicipality || !trimmedWhatsapp || !trimmedEmail || !trimmedDesc) {
    return lang === "pt"
      ? "Preenche todos os campos obrigatórios antes de enviar."
      : "Please fill in all required fields before submitting.";
  }

  if (!trimmedPrice || !Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 10000) {
    return lang === "pt"
      ? "Indica um preço inicial válido em euros (entre 0 e 10000)."
      : "Please enter a valid starting price in euros (between 0 and 10000).";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return lang === "pt"
      ? "Indica um endereço de email válido."
      : "Please enter a valid email address.";
  }

  if (trimmedWebsite && !/^https?:\/\/.+/i.test(trimmedWebsite)) {
    return lang === "pt"
      ? "O website deve começar por https:// ou http://."
      : "Website URL must start with https:// or http://.";
  }

  if (form.parish && (form.parish.length > 120 || /[\x00-\x1f\x7f<>@]|https?:\/\/|[0-9](?:[ .()+-]*[0-9]){8,}/i.test(form.parish))) return lang === "pt" ? "Indica uma freguesia real, sem contactos." : "Enter a real parish without contact details.";

  if (!isEmpresaArea(form.area)) {
    return lang === "pt"
      ? "Escolhe uma área válida: Turismo ou Comércio Local."
      : "Please choose a valid area: Tourism or Local Commerce.";
  }

  return null;
}
export interface EmpresaInsertExtras {
  slug?: string;
  /** One-time token that the approval link must present. */
  approvalToken?: string;
}

/** Every submitted listing is saved as pending: nothing is public before approval. */
export function buildEmpresaInsertPayload(form: EmpresaFormValues, extras: EmpresaInsertExtras = {}): EmpresaInsert {
  const nome = form.name.trim();
  const website = form.website.trim();
  return {
    nome,
    slug: extras.slug ?? generateEmpresaSlug(nome),
    area: form.area,
    categoria: form.category,
    distrito: form.district,
    concelho: form.municipality.trim(),
    ...(form.parish?.trim() ? { freguesia: form.parish.trim() } : {}),
    ...(form.businessCategory ? { categoria_comercial: form.businessCategory } : {}),
    whatsapp: form.whatsapp.trim(),
    email: form.email.trim(),
    website: website ? website : null,
    descricao: form.description.trim(),
    plano: form.plan,
    origem: "organica",
    estado: "pendente",
    periodo: form.period,
    codigo_fundador: null,
    ...(extras.approvalToken ? { token_aprovacao: extras.approvalToken } : {}),
  };
}

/**
 * The same listing in the columns and plan values the table had before the December 2026
 * update, used when that update has not been run yet so registrations are never lost.
 */
export function toLegacyPayload(payload: EmpresaInsert): EmpresaInsert {
  const { periodo: _periodo, codigo_fundador: _codigo, token_aprovacao: _token, freguesia: _parish, categoria_comercial: _commercial, ...rest } = payload;
  return { ...rest, plano: payload.plano === "multi_experiencia" ? "destaque" : "profissional" };
}

const LEGACY_REGION: Record<string, DistrictId> = {
  porto: "porto", aveiro: "porto", braga: "porto", braganca: "porto", viana_do_castelo: "porto",
  vila_real: "porto", viseu: "porto", guarda: "porto", coimbra: "porto",
  lisboa: "lisboa", setubal: "lisboa", leiria: "lisboa", santarem: "lisboa", castelo_branco: "lisboa",
  faro: "algarve", algarve: "algarve",
  beja: "alentejo", evora: "alentejo", portalegre: "alentejo", alentejo: "alentejo",
};

/**
 * The same listing with the district written as one of the four old regions, used when the
 * table still refuses the national districts and island regions. The municipality is kept, so nothing is lost.
 */
export function toLegacyDistrict(payload: EmpresaInsert): EmpresaInsert {
  return { ...payload, distrito: LEGACY_REGION[payload.distrito] ?? "lisboa" };
}

export function formatSupabaseError(error: {
  message?: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}): string {
  const parts = [error.message || "Erro desconhecido"];
  if (error.code) parts.push(`código: ${error.code}`);
  if (error.details) parts.push(`detalhes: ${error.details}`);
  if (error.hint) parts.push(`sugestão: ${error.hint}`);
  return parts.join(" | ");
}

async function safeInsert(client: SupabaseClient, payload: EmpresaInsert) {
  try {
    const { error } = await client.from("empresas").insert(payload);
    return error;
  } catch (err) {
    return { message: err instanceof Error ? err.message : String(err), code: "network" };
  }
}

function makeSlugSuffix(): string {
  return Math.random().toString(36).slice(2, 6);
}

const SCHEMA_ERROR_CODES = ["23514", "42703", "PGRST204"];

export async function submitEmpresa(
  client: SupabaseClient | null,
  form: EmpresaFormValues,
  extras: EmpresaInsertExtras = {},
): Promise<SubmitEmpresaResult> {
  if (!client) {
    return {
      ok: false,
      reason: "not_configured",
      message: "VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY not configured",
    };
  }

  let payload = buildEmpresaInsertPayload(form, extras);
  let legacy = false;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const error = await safeInsert(client, legacy ? toLegacyPayload(payload) : payload);
    if (!error) return { ok: true, data: payload, legacy };
    if (error.code === "23505" && !payload.slug.match(/-[a-z0-9]{4}$/)) {
      payload = { ...payload, slug: `${payload.slug}-${makeSlugSuffix()}` };
    } else if (error.code === "23514" && toLegacyDistrict(payload).distrito !== payload.distrito) {
      payload = toLegacyDistrict(payload);
    } else if (!legacy && SCHEMA_ERROR_CODES.includes(error.code ?? "")) {
      // Do not downgrade a paid plan or silently discard newer geographic/category data.
      if(payload.freguesia || payload.categoria_comercial)return {ok:false,reason:"insert_failed",message:"A nova integração de categorias e freguesias ainda não está disponível. Confirma a configuração antes de tentar novamente."};
      legacy = true;
    } else {
      return { ok: false, reason: "insert_failed", message: formatSupabaseError(error) };
    }
  }
  return { ok: false, reason: "insert_failed", message: "Não foi possível gravar o registo." };
}
