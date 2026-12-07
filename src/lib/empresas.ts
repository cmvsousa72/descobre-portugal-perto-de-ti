import type { SupabaseClient } from "@supabase/supabase-js";
import type { CategoryId, DistrictId } from "@/data/place-types";
import type { BilingualText, Language } from "@/lib/i18n";

export const EMPRESA_PLAN_IDS = ["gratuito", "profissional", "destaque"] as const;

/** Single source of truth for the values accepted by empresas.plano. */
export type EmpresaPlanId = (typeof EMPRESA_PLAN_IDS)[number];
export type EmpresaPlanoDbValue = EmpresaPlanId;

const EMPRESA_PLAN_PRIORITY: Record<EmpresaPlanId, number> = {
  destaque: 1,
  profissional: 2,
  gratuito: 3,
};

export function isEmpresaPlan(value: unknown): value is EmpresaPlanId {
  return typeof value === "string" && EMPRESA_PLAN_IDS.includes(value as EmpresaPlanId);
}

export function getEmpresaPlanPriority(plan: string): number {
  return isEmpresaPlan(plan) ? EMPRESA_PLAN_PRIORITY[plan] : 99;
}

export function hasProfessionalFeatures(plan: string): boolean {
  return plan === "profissional" || plan === "destaque";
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
      pt: "Atividades turísticas, alojamento, restauração e tours.",
      en: "Tourist activities, accommodation, restaurants and tours.",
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

export interface BusinessPlan {
  id: EmpresaPlanId;
  name: BilingualText;
  priceEuro: number;
  priceLabel: BilingualText;
  billingPeriod: BilingualText;
  badge?: BilingualText;
  maxPhotos: number;
  features: readonly BilingualText[];
}

export const BUSINESS_PLANS: readonly BusinessPlan[] = [
  {
    id: "gratuito",
    name: { pt: "Plano Base", en: "Base Plan" },
    priceEuro: 0,
    priceLabel: { pt: "0€", en: "€0" },
    billingPeriod: { pt: "Gratuito", en: "Free" },
    maxPhotos: 1,
    features: [
      { pt: "Presença no diretório", en: "Presence in the directory" },
      { pt: "Morada e telefone", en: "Address and phone number" },
      { pt: "1 foto incluída", en: "1 photo included" },
    ],
  },
  {
    id: "profissional",
    name: { pt: "Plano Profissional", en: "Professional Plan" },
    priceEuro: 39,
    priceLabel: { pt: "39€", en: "€39" },
    billingPeriod: { pt: "/ano", en: "/year" },
    badge: { pt: "Mais popular", en: "Most popular" },
    maxPhotos: 6,
    features: [
      { pt: "Tudo do Plano Base", en: "Everything in Base Plan" },
      { pt: "Botão WhatsApp direto", en: "Direct WhatsApp button" },
      { pt: "Website, redes sociais e horário", en: "Website, social media & schedule" },
      { pt: "Até 6 fotos", en: "Up to 6 photos" },
      { pt: "Prioridade nas listas", en: "Priority placement in lists" },
    ],
  },
  {
    id: "destaque",
    name: { pt: "Plano Destaque Turismo", en: "Tourism Spotlight Plan" },
    priceEuro: 79,
    priceLabel: { pt: "79€", en: "€79" },
    billingPeriod: { pt: "/ano", en: "/year" },
    badge: { pt: "Recomendado Portugal365", en: "Portugal365 Recommended" },
    maxPhotos: 15,
    features: [
      { pt: "Tudo do Plano Profissional", en: "Everything in Professional Plan" },
      { pt: "1.º lugar na categoria/concelho", en: "#1 spot in category/municipality" },
      { pt: "Até 15 fotos", en: "Up to 15 photos" },
      { pt: 'Selo "Recomendado Portugal365"', en: '"Recommended Portugal365" badge' },
      { pt: "Destaque na página inicial", en: "Homepage spotlight" },
    ],
  },
];

export interface EmpresaFormValues {
  plan: EmpresaPlanId;
  area: EmpresaAreaId;
  name: string;
  district: DistrictId;
  municipality: string;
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
  distrito: DistrictId;
  concelho: string;
  whatsapp: string;
  email: string;
  website: string | null;
  descricao: string;
  plano: EmpresaPlanoDbValue;
  origem: "organica";
  estado: "pendente";
}

export type SubmitEmpresaResult =
  | { ok: true; data: EmpresaInsert }
  | { ok: false; reason: "not_configured" | "insert_failed"; message: string };

export function getPlanById(planId: EmpresaPlanId): BusinessPlan {
  const match = BUSINESS_PLANS.find((plan) => plan.id === planId);
  return match ?? BUSINESS_PLANS[0]!;
}

export function isEmpresaArea(value: unknown): value is EmpresaAreaId {
  return value === "turismo" || value === "comercio_local";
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

  if (!isEmpresaArea(form.area)) {
    return lang === "pt"
      ? "Escolhe uma área válida: Turismo ou Comércio Local."
      : "Please choose a valid area: Tourism or Local Commerce.";
  }

  return null;
}

export function buildEmpresaInsertPayload(form: EmpresaFormValues, slugOverride?: string): EmpresaInsert {
  const nome = form.name.trim();
  const website = form.website.trim();
  return {
    nome,
    slug: slugOverride ?? generateEmpresaSlug(nome),
    area: form.area,
    categoria: form.category,
    distrito: form.district,
    concelho: form.municipality.trim(),
    whatsapp: form.whatsapp.trim(),
    email: form.email.trim(),
    website: website ? website : null,
    descricao: form.description.trim(),
    plano: form.plan,
    origem: "organica",
    estado: "pendente",
  };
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

export async function submitEmpresa(
  client: SupabaseClient | null,
  form: EmpresaFormValues,
): Promise<SubmitEmpresaResult> {
  if (!client) {
    return {
      ok: false,
      reason: "not_configured",
      message: "VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY not configured",
    };
  }

  const payload = buildEmpresaInsertPayload(form);
  const error = await safeInsert(client, payload);

  if (!error) {
    return { ok: true, data: payload };
  }

  if (error.code === "23505") {
    const retryPayload = buildEmpresaInsertPayload(form, `${payload.slug}-${makeSlugSuffix()}`);
    const retryError = await safeInsert(client, retryPayload);
    if (!retryError) {
      return { ok: true, data: retryPayload };
    }
    return { ok: false, reason: "insert_failed", message: formatSupabaseError(retryError) };
  }

  return { ok: false, reason: "insert_failed", message: formatSupabaseError(error) };
}