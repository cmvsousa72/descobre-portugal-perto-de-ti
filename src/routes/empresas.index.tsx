import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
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
          "QR Code Grátis para particulares e espaços locais, planos sem comissões para Comércio Local, Alojamento, Mobilidade e Operadores Turísticos, e Destaques por Zona.",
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
  "Snack-Bar / Café",
  "Restaurante",
  "Alojamento Local (AL)",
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
  const search = Route.useSearch();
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
        {search.renovar ? (
          <div className="mb-8 flex flex-col justify-between gap-4 rounded-2xl border border-primary/40 bg-primary/5 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-bold text-primary uppercase">Condição Especial Fundador</p>
              <h2 className="font-display text-2xl font-bold">Renovar ({search.renovar}) por 29€/ano</h2>
            </div>
            <Button asChild size="lg" className="gap-2 rounded-full px-6">
              <a href={renewalUrl} target="_blank" rel="noopener noreferrer">
                <CreditCard className="h-4 w-4" />
                Pagar Renovação (29€/ano)
              </a>
            </Button>
          </div>
        ) : null}

        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold tracking-[0.18em] text-paid-ink uppercase">{t(UI_COPY.bizEyebrow)}</p>
          <h1 className="font-display text-3xl font-bold text-primary sm:text-5xl">{t(UI_COPY.bizTitle)}</h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            {pt
              ? "No Portugal365 cobramos 0% de comissões: os clientes falam diretamente contigo. Começa gratuitamente com o Kit QR ou escolhe o plano ideal para teres ficha direta no guia."
              : "Portugal365 charges 0% commission: customers contact you directly. Start for free with the QR Kit or pick the ideal plan for a direct listing in the guide."}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { icon: ShieldCheck, text: pt ? "0% de Comissões" : "0% Commissions", tone: "text-free" },
            { icon: Shuffle, text: pt ? "Rotação Justa" : "Fair Rotation", tone: "text-primary" },
            { icon: Store, text: pt ? "Contacto Direto" : "Direct Contact", tone: "text-paid-ink" },
          ].map((item) => (
            <div key={item.text} className="rounded-xl border border-border bg-card/60 p-4">
              <item.icon className={`mb-2 h-5 w-5 ${item.tone}`} aria-hidden="true" />
              <p className="text-sm font-semibold">{item.text}</p>
            </div>
          ))}
        </div>

        <section className="mt-8 rounded-2xl border-2 border-free/40 bg-free-soft/70 p-6 sm:p-7">
          <div className="space-y-4">
            <div className="max-w-3xl space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-free px-3 py-0.5 text-xs font-bold text-free-foreground uppercase">
                <QrCode className="h-3.5 w-3.5" />
                {pt ? "Plano GRÁTIS • Kit QR Personalizado (0 €)" : "FREE Plan • Custom QR Kit (€0)"}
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
                  placeholder="Ex: Cantinho da Dora"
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
                  placeholder="Ex: Snack-Bar"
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
                  placeholder="Ex: Armação de Pêra"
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
                  placeholder="Ex: geral@espaco.pt"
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
            <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-xs">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary uppercase">
                    <Building2 className="h-3.5 w-3.5" />
                    Abrangência Comércio Local (36 €/ano)
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-3xl font-bold text-foreground">36 €</span>
                    <span className="text-sm text-muted-foreground">/ ano • 0% comissões</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Uma única anuidade acessível que integra todos os setores de apoio ao visitante com contacto direto:
                  </p>
                  <ul className="space-y-1.5 text-xs text-foreground/90 sm:text-sm">
                    <li>• <strong>Gastronomia & Comércio:</strong> Restaurantes, snack-bars, cafés e lojas</li>
                    <li>• <strong>Alojamento:</strong> Hotéis, pensões, Alojamento Local e turismo rural</li>
                    <li>• <strong>Mobilidade:</strong> Táxis, transfers, TVDE e rent-a-car</li>
                  </ul>
                </div>
                <div className="mt-6">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full gap-2 rounded-full"
                    onClick={() => selectPlan("comercio_local")}
                  >
                    <Store className="h-4 w-4" />
                    Selecionar Comércio Local (36 €/ano)
                  </Button>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-paid/40 bg-paid-soft/40 p-6 shadow-xs">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-paid px-3 py-1 text-xs font-bold text-paid-foreground uppercase">
                    <Sparkles className="h-3.5 w-3.5" />
                    16 Destaques Exclusivos por Zona
                  </div>
                  <h3 className="font-display text-xl font-bold text-foreground">
                    Máx. 4 vagas por categoria em cada nível
                  </h3>
                  <p className="text-xs text-muted-foreground sm:text-sm">
                    4 vagas em <strong>Operadores</strong>, 4 em <strong>Alojamento</strong>, 4 em <strong>Mobilidade</strong> e 4 em <strong>Gastronomia/Comércio</strong> (independentes por patamar):
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="rounded-xl border border-border bg-card p-2.5">
                      <span className="block text-[11px] font-semibold text-muted-foreground">Freguesia</span>
                      <span className="font-display text-lg font-bold text-foreground">35 €</span>
                      <span className="block text-[10px] text-muted-foreground">/ mês</span>
                    </div>
                    <div className="rounded-xl border border-primary/40 bg-card p-2.5">
                      <span className="block text-[11px] font-semibold text-primary">Concelho</span>
                      <span className="font-display text-lg font-bold text-foreground">65 €</span>
                      <span className="block text-[10px] text-muted-foreground">/ mês</span>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-2.5">
                      <span className="block text-[11px] font-semibold text-muted-foreground">Distrito</span>
                      <span className="font-display text-lg font-bold text-foreground">135 €</span>
                      <span className="block text-[10px] text-muted-foreground">/ mês</span>
                    </div>
                  </div>
                </div>
                <div className="mt-6">
                  <Button asChild variant="default" className="w-full gap-2 rounded-full">
                    <a
                      href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Reservar Vaga de Destaque por Zona — Portugal365")}`}
                    >
                      <MapPin className="h-4 w-4" />
                      Reservar Vaga na Minha Zona
                    </a>
                  </Button>
                </div>
              </div>
            </section>
            {paid ? (
              <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
                <h2 className="font-display text-2xl font-bold">
                  {pt ? "A tua ficha" : "Your listing"} — {t(selectedPlan.name)}{" "}
                  <span className="text-base font-normal text-muted-foreground">
                    ({formatEuro(selectedPlan.prices[form.period].total, lang)} / {form.period === "anual" ? (pt ? "ano" : "year") : pt ? "semestre" : "6 months"})
                  </span>
                </h2>
                {error ? (
                  <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm text-destructive">{error}</p>
                ) : null}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <p className="space-y-2 sm:col-span-2">
                    <Label htmlFor="biz-name">{pt ? "Nome do negócio *" : "Business name *"}</Label>
                    <Input id="biz-name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
                  </p>
                  <p className="space-y-2">
                    <Label>{pt ? "Distrito ou região *" : "District or region *"}</Label>
                    <Select
                      value={form.district}
                      onValueChange={(v) => {
                        const district = v as NationalDistrictId;
                        setForm((p) => ({ ...p, district, municipality: getMunicipalitiesForDistrict(district)[0] ?? "" }));
                      }}
                    >
                      <SelectTrigger aria-label={pt ? "Distrito" : "District"}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {NATIONAL_DISTRICTS.map((d) => (<SelectItem key={d.id} value={d.id}>{t(d.label)}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </p>
                  <p className="space-y-2">
                    <Label>{pt ? "Concelho *" : "Municipality *"}</Label>
                    <Select value={form.municipality} onValueChange={(v) => setForm((p) => ({ ...p, municipality: v }))}>
                      <SelectTrigger aria-label={pt ? "Concelho" : "Municipality"}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {municipalities.map((m) => (<SelectItem key={m} value={m}>{m}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </p>
                  <p className="space-y-2">
                    <Label>{pt ? "Tipo de negócio *" : "Business type *"}</Label>
                    <Select value={form.category} onValueChange={(v) => setForm((p) => ({ ...p, category: v as CategoryId }))}>
                      <SelectTrigger aria-label={pt ? "Tipo de negócio" : "Business type"}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {BUSINESS_CATEGORIES.map((c) => (<SelectItem key={c.id} value={c.id}>{t(c.label)}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </p>
                  <p className="space-y-2">
                    <Label htmlFor="biz-whatsapp">WhatsApp / {pt ? "Telefone" : "Phone"} *</Label>
                    <Input id="biz-whatsapp" required value={form.whatsapp} onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))} />
                  </p>
                  <p className="space-y-2">
                    <Label htmlFor="biz-email">Email *</Label>
                    <Input id="biz-email" type="email" required value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
                  </p>
                  <p className="space-y-2">
                    <Label htmlFor="biz-website">Website ({pt ? "opcional" : "optional"} — https://...)</Label>
                    <Input id="biz-website" value={form.website} onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))} />
                  </p>
                  <p className="space-y-2 sm:col-span-2">
                    <Label htmlFor="biz-desc">{pt ? "Descrição, morada e horários *" : "Description, address and opening hours *"}</Label>
                    <Textarea id="biz-desc" rows={4} required value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
                  </p>
                </div>
                <Button type="submit" size="lg" disabled={submitting} className="rounded-full px-8">
                  {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {pt ? "Submeter ficha para aprovação" : "Submit listing for approval"}
                </Button>
              </form>
            ) : (
              <p className="rounded-2xl border border-dashed border-border bg-sand/50 p-5 text-sm text-muted-foreground">
                {pt
                  ? "O formulário da ficha abre depois de subscreveres um plano através do pagamento Stripe."
                  : "The listing form opens after you subscribe to a plan through Stripe payment."}
              </p>
            )}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
