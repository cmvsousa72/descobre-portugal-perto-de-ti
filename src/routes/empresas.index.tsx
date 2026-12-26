import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  Mail,
  MapPin,
  QrCode,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Store,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { BusinessPlanSelector } from "@/components/BusinessPlanSelector";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getNationalDistrictForMunicipality, NATIONAL_DISTRICTS } from "@/data/distritos";
import type { CategoryId, NationalDistrictId } from "@/data/places";
import {
  formatEuro,
  getAreaForPlan,
  getPlanById,
  isBillingPeriod,
  isEmpresaPlan,
  validateEmpresaForm,
  type BillingPeriod,
  type EmpresaFormValues,
  type EmpresaPlanId,
} from "@/lib/empresas";
import { submitEmpresaRegistration } from "@/lib/empresas.functions";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { getMunicipalitiesForDistrict } from "@/lib/places-filter";
import { CONTACT_EMAIL } from "@/lib/contact";
import { supabase } from "@/lib/supabase";

const STRIPE_HOST = "buy." + "stripe.com";
const RENEWAL_LINK = "https://" + STRIPE_HOST + "/fZu7sDgO6aRW04xcOH43S03";

export interface EmpresasSearch {
  renovar?: string;
  pagamento?: string;
  plano?: string;
  periodo?: string;
  negocio?: string;
  concelho?: string;
}

export const Route = createFileRoute("/empresas/")({
  validateSearch: (search: Record<string, unknown>): EmpresasSearch => {
    const result: EmpresasSearch = {};
    for (const key of ["renovar", "pagamento", "plano", "periodo", "negocio", "concelho"] as const) {
      const value = search[key];
      if (typeof value === "string" && value) result[key] = value.slice(0, 160);
    }
    return result;
  },
  head: () => ({
    meta: [
      { title: "Aderir & Parceiros — Portugal365" },
      {
        name: "description",
        content:
          "Kit QR GRÁTIS para particulares e espaços comerciais, planos sem comissões para Comércio Local (99€/ano), Operadores Turísticos (199€/ano) e Destaques por Zona.",
      },
      { property: "og:title", content: "Aderir & Parceiros — Portugal365" },
      {
        property: "og:description",
        content:
          "Entra grátis com QR Code ou regista o teu negócio local no Portugal365 com contacto direto e 0% comissões.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForBusinessesPage,
});

const BUSINESS_CATEGORIES: ReadonlyArray<{ id: CategoryId; label: { pt: string; en: string } }> = [
  { id: "tours", label: { pt: "Tours, barcos e experiências guiadas", en: "Tours, boats and guided experiences" } },
  { id: "gastronomy", label: { pt: "Gastronomia, vinhos e restauração", en: "Food, wine and restaurants" } },
  { id: "markets", label: { pt: "Loja, alojamento, mobilidade e comércio local", en: "Shop, accommodation, mobility and local trade" } },
];

const QR_BUSINESS_TYPES = [
  "Alojamento Local (AL)",
  "Restaurante / Snack-Bar",
  "Café / Pastelaria",
  "Hotel / Turismo Rural",
  "Táxi / Transfer",
  "Loja / Comércio Local",
  "Partilha Pessoal (Amigos & Família)",
];

interface Saved {
  slug: string;
  nome: string;
  concelho: string;
  emailSent: boolean;
}

function buildRefCode(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
}
export function ForBusinessesPage() {
  const { lang, t } = useLanguage();
  const pt = lang === "pt";
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as EmpresasSearch;
  const paid = search.pagamento === "sucesso";
  const submit = useServerFn(submitEmpresaRegistration);

  const [freeHostName, setFreeHostName] = useState(search.negocio ?? "");
  const [freeBusinessType, setFreeBusinessType] = useState("");
  const [freeMunicipality, setFreeMunicipality] = useState(search.concelho ?? "");
  const [freeContact, setFreeContact] = useState("");
  const [freeSubmitting, setFreeSubmitting] = useState(false);

  const [form, setForm] = useState<EmpresaFormValues>(() => {
    const plan: EmpresaPlanId = isEmpresaPlan(search.plano) ? search.plano : "operador_turistico";
    const period: BillingPeriod = isBillingPeriod(search.periodo) ? search.periodo : "anual";
    const claimedDistrict = search.concelho ? getNationalDistrictForMunicipality(search.concelho) : undefined;
    return {
      plan,
      period,
      area: getAreaForPlan(plan),
      name: search.negocio ?? "",
      district: claimedDistrict ?? "faro",
      municipality: claimedDistrict && search.concelho ? search.concelho : "Lagoa",
      category: plan === "comercio_local" ? "markets" : "tours",
      priceFrom: "0",
      whatsapp: "",
      email: "",
      website: "",
      description: "",
    };
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  const municipalities = getMunicipalitiesForDistrict(form.district);
  const selectedPlan = getPlanById(form.plan);

  const selectPlan = (plan: EmpresaPlanId) =>
    setForm((prev) => ({
      ...prev,
      plan,
      area: getAreaForPlan(plan),
      category: plan === "comercio_local" ? "markets" : prev.category === "markets" ? "tours" : prev.category,
    }));

  const handleFreeQrOnboarding = async (e: FormEvent) => {
    e.preventDefault();
    const cleanHost = freeHostName.trim();
    const cleanType = freeBusinessType.trim();
    const cleanLocal = freeMunicipality.trim();
    if (!cleanHost) return;

    setFreeSubmitting(true);
    const isPersonal = cleanType.toLowerCase().includes("pessoal");
    const refCode = isPersonal ? "" : buildRefCode(cleanHost);

    try {
      if (supabase && freeContact.trim()) {
        await supabase.from("comercio_local_sugestoes").insert({
          nome: cleanHost,
          concelho: cleanLocal || "Portugal",
          tipo: isPersonal ? "partilha_qr_pessoal" : "parceiro_qr_gratis",
          email_contacto: freeContact.includes("@") ? freeContact.trim() : null,
          telefone: !freeContact.includes("@") ? freeContact.trim() : null,
          descricao_pt: `Kit QR Grátis (${cleanType || "Geral"})${refCode ? ` — ref: ${refCode}` : ""}`,
          estado: "pendente",
        });
      }
    } catch {
      // Continua para o gerador mesmo se a gravação opcional falhar
    } finally {
      setFreeSubmitting(false);
      void navigate({
        to: "/kit-qr",
        search: {
          anfitriao: cleanHost,
          ...(cleanType ? { negocio: cleanType } : {}),
          ...(cleanLocal ? { local: cleanLocal } : {}),
          ...(refCode ? { ref: refCode } : {}),
        },
      });
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const validationError = validateEmpresaForm(form, lang);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const result = await submit({ data: form });
      if (result.ok) setSaved(result);
      else setError(result.message);
    } catch {
      setError(pt ? "Não foi possível enviar a ficha. Tenta de novo." : "Could not send the listing. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const renewalUrl = (() => {
    const url = new URL(RENEWAL_LINK);
    if (search.renovar) url.searchParams.set("client_reference_id", search.renovar);
    return url.toString();
  })();

  const summaryText = saved ? `Ficha Portugal365 pendente: ${saved.nome} — ${saved.concelho} (${saved.slug})` : "";
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <div className="max-w-3xl">
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            {pt ? "Operadores Locais & Parceiros • Sem Comissões" : "Local Operators & Partners • Zero Commissions"}
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            {pt
              ? "Gera já o teu Cartaz QR GRÁTIS para o teu espaço comercial ou para partilhar com amigos"
              : "Generate your FREE QR Poster now for your business space or to share with friends"}
          </h1>
          <p className="mt-3 text-base text-slate-600">
            {pt
              ? "Destaca o teu negócio junto de quem já está na tua zona, sem comissões por reserva e com contacto direto."
              : "Showcase your business to visitors already in your area, with zero booking commissions and direct contact."}
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              {pt ? "Adesão Anual Base" : "Base Annual Membership"}
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {pt ? "Comércio Local 99 €/ano" : "Local Commerce €99/year"}
            </p>
            <p className="mt-1 text-sm font-medium text-emerald-800">
              {pt ? "Fundadores: 18 meses pelo preço de 12" : "Founders: 18 months for the price of 12"}
            </p>
            <p className="mt-2 text-xs text-slate-600">
              {pt
                ? "Operador Turístico 199 €/ano • Multi-Experiência 349 €/ano. Contacto direto sem intermediários."
                : "Tour Operator €199/year • Multi-Experience €349/year. Direct contact without middlemen."}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
              {pt ? "Visibilidade Prioritária" : "Priority Visibility"}
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {pt ? "16 Destaques Exclusivos por Zona" : "16 Exclusive Spotlights per Area"}
            </p>
            <p className="mt-1 text-sm font-medium text-amber-800">
              {pt ? "4 categorias × 4 vagas disponíveis" : "4 categories × 4 slots available"}
            </p>
            <p className="mt-2 text-xs text-slate-600">
              {pt
                ? "Freguesia 35 €/mês • Concelho 65 €/mês • Distrito 135 €/mês (opcional)."
                : "Parish €35/mo • Municipality €65/mo • District €135/mo (optional)."}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/kit-qr"
            className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            {pt ? "Gerar Cartaz QR GRÁTIS" : "Generate FREE QR Poster"}
          </Link>
          <a
            href={renewalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            {pt ? "Renovar Adesão Existente" : "Renew Existing Membership"}
          </a>
        </div>
      </section>
      <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <h2 className="text-2xl font-bold text-slate-900">
          {pt ? "Pedir Adesão Comercial" : "Request Business Listing"}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {pt
            ? "Preenche os dados do teu espaço ou atividade. Validamos o registo antes da publicação."
            : "Fill in your business or activity details. We review the submission before publishing."}
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        )}

        {saved ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
            <p className="text-base font-semibold text-emerald-900">
              {pt ? "Pedido registado com sucesso!" : "Request submitted successfully!"}
            </p>
            <p className="mt-1 text-sm text-emerald-800">{summaryText}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                {pt ? "Nome do Negócio *" : "Business Name *"}
              </label>
              <input
                type="text"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                placeholder={pt ? "Ex: Casa da Serra" : "Ex: Mountain House"}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {pt ? "Tipo de Negócio *" : "Business Type *"}
              </label>
              <input
                type="text"
                value={form.tipoNegocio ?? ""}
                onChange={(e) => setForm({ ...form, tipoNegocio: e.target.value })}
                placeholder={pt ? "Ex: Alojamento Local" : "Ex: Local Accommodation"}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {pt ? "Concelho *" : "Municipality *"}
              </label>
              <input
                type="text"
                value={form.concelho}
                onChange={(e) => setForm({ ...form, concelho: e.target.value })}
                placeholder={pt ? "Ex: Sintra" : "Ex: Sintra"}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {pt ? "Email de Contacto *" : "Contact Email *"}
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder={pt ? "Ex: contacto@exemplo.pt" : "Ex: contact@example.com"}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60 sm:w-auto"
              >
                {submitting
                  ? pt
                    ? "A enviar..."
                    : "Sending..."
                  : pt
                    ? "Submeter Pedido de Adesão"
                    : "Submit Membership Request"}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
