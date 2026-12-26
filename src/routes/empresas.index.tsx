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
          "Kit QR GRÁTIS para particulares e espaços locais, planos sem comissões para Comércio Local (99€/ano), Operadores Turísticos (199€/ano) e Destaques por Zona.",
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
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/empresas" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold tracking-[0.18em] text-paid-ink uppercase">{t(UI_COPY.bizEyebrow)}</p>
          <h1 className="font-display text-3xl font-bold text-primary sm:text-5xl">{t(UI_COPY.bizTitle)}</h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            {pt
              ? "No Portugal365 cobramos 0% de comissões: os clientes falam diretamente contigo. Começa gratuitamente com o Kit QR ou escolhe o plano ideal para teres ficha direta no guia."
              : "Portugal365 charges 0% commission: customers contact you directly. Start for free with the QR Kit or pick the ideal plan for a direct listing in the guide."}
          </p>
        </div>

        <section className="mt-8 rounded-2xl border-2 border-free/40 bg-free-soft/70 p-6 sm:p-7">
          <div className="space-y-4">
            <div className="max-w-3xl space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-free px-3 py-0.5 text-xs font-bold text-free-foreground uppercase">
                <QrCode className="h-3.5 w-3.5" />
                {pt ? "Plano GRÁTIS • Kit QR Personalizado" : "FREE Plan • Custom QR Kit"}
              </div>
              <h2 className="font-display text-2xl font-bold text-foreground">
                {pt
                  ? "Gera já o teu Cartaz QR GRÁTIS para o teu espaço ou para partilhar com amigos"
                  : "Generate your FREE QR Poster now for your venue or to share with friends"}
              </h2>
              <p className="text-sm text-foreground/85">
                {pt
                  ? "Ideal para Alojamentos Locais, Hotéis, Snack-Bars, Cafés, Táxis e também para particulares partilharem com amigos e família. Gera imediatamente o teu cartaz pronto a imprimir (A5, A6 ou A7)."
                  : "Ideal for Local Accommodations, Hotels, Snack-Bars, Cafés, Taxis and also for individuals sharing with friends and family. Generate your ready-to-print poster (A5, A6 or A7) immediately."}
              </p>
            </div>

            <form onSubmit={handleFreeQrOnboarding} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
              <div className="space-y-1">
                <Label htmlFor="free-host" className="text-xs font-semibold">
                  {pt ? "Nome do Espaço / Serviço *" : "Venue / Service Name *"}
                </Label>
                <Input
                  id="free-host"
                  required
                  placeholder="Ex: Casa da Serra"
                  value={freeHostName}
                  onChange={(e) => setFreeHostName(e.target.value)}
                  className="bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="free-type" className="text-xs font-semibold">
                  {pt ? "Tipo de Negócio (opcional)" : "Business Type (optional)"}
                </Label>
                <Input
                  id="free-type"
                  list="qr-business-types"
                  placeholder="Ex: Alojamento Local"
                  value={freeBusinessType}
                  onChange={(e) => setFreeBusinessType(e.target.value)}
                  className="bg-background"
                />
                <datalist id="qr-business-types">
                  {QR_BUSINESS_TYPES.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1">
                <Label htmlFor="free-local" className="text-xs font-semibold">
                  {pt ? "Localidade no Cartaz" : "Town on Poster"}
                </Label>
                <Input
                  id="free-local"
                  placeholder="Ex: Sintra"
                  value={freeMunicipality}
                  onChange={(e) => setFreeMunicipality(e.target.value)}
                  className="bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="free-contact" className="text-xs font-semibold">
                  {pt ? "Email ou WhatsApp (opcional)" : "Email or WhatsApp (optional)"}
                </Label>
                <Input
                  id="free-contact"
                  placeholder="Ex: contacto@exemplo.pt"
                  value={freeContact}
                  onChange={(e) => setFreeContact(e.target.value)}
                  className="bg-background"
                />
              </div>
              <Button type="submit" size="lg" variant="free" disabled={freeSubmitting} className="gap-2 rounded-full font-bold shadow-sm">
                {freeSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
                {pt ? "Gerar Kit QR" : "Generate QR"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </section>
        {saved ? (
          <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-free/30 bg-free-soft p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-free" aria-hidden="true" />
              <div className="space-y-4">
                <h2 className="font-display text-2xl font-bold">
                  {pt ? "Ficha recebida — Pendente de Aprovação" : "Listing received — Pending Approval"}
                </h2>
                <p className="text-sm text-foreground/85">
                  {pt ? (
                    <>
                      A ficha de <strong>{saved.nome}</strong> ({saved.concelho}) fica invisível no site até a equipa a aprovar.
                    </>
                  ) : (
                    <>
                      The listing for <strong>{saved.nome}</strong> ({saved.concelho}) stays hidden until our team approves it.
                    </>
                  )}
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button asChild variant="outline" className="gap-2 rounded-full">
                    <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(summaryText)}`}>
                      <Mail className="h-4 w-4" />
                      {CONTACT_EMAIL}
                    </a>
                  </Button>
                </div>
                <Button asChild variant="link" className="px-0 text-primary">
                  <Link to="/">{pt ? "Voltar à página inicial" : "Back to the home page"}</Link>
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-10 space-y-10">
            {paid ? (
              <div className="rounded-2xl border border-free/40 bg-free-soft p-5">
                <h2 className="font-display text-xl font-bold">
                  {pt ? "Pagamento recebido. Preenche agora a tua ficha." : "Payment received. Now fill in your listing."}
                </h2>
                <p className="mt-1 text-sm text-foreground/80">
                  {pt
                    ? "Confirma abaixo o plano que subscreveste. A ficha fica pendente até validarmos o pagamento."
                    : "Confirm the plan you subscribed to below. The listing stays pending until we validate the payment."}
                </p>
              </div>
            ) : null}

            <BusinessPlanSelector
              selectedPlan={form.plan}
              period={form.period}
              onSelectPlan={selectPlan}
              onChangePeriod={(period) => setForm((prev) => ({ ...prev, period }))}
            />
