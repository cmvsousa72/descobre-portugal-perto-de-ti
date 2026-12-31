import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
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
import { useEffect, useState, type FormEvent } from "react";
import { QrPartnerDirectory } from "@/components/QrPartnerDirectory";
import { normalizeReferral, plan0Available, safeQrDisplayText } from "@/lib/qr-partners";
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
import { BUSINESS_CATEGORIES as FIXED_BUSINESS_CATEGORIES, businessCategoryFromText, type BusinessCategory } from "@/lib/business-categories";
import { getParishesForArea } from "@/lib/home-feed.functions";
import { CONTACT_EMAIL } from "@/lib/contact";

const STRIPE_HOST = "buy." + "stripe.com";
const RENEWAL_LINK = "https://" + STRIPE_HOST + "/fZu7sDgO6aRW04xcOH43S03";

export interface EmpresasSearch {
  renovar?: string;
  pagamento?: string;
  plano?: string;
  periodo?: string;
  negocio?: string;
  concelho?: string;
  ref?: string;
  pre_qr?: string;
}

export const Route = createFileRoute("/empresas/")({
  validateSearch: (search: Record<string, unknown>): EmpresasSearch => {
    const result: EmpresasSearch = {};
    for (const key of ["renovar", "pagamento", "plano", "periodo", "negocio", "concelho", "ref", "pre_qr"] as const) {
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

interface Saved {
  slug: string;
  nome: string;
  concelho: string;
  emailSent: boolean;
}

export function ForBusinessesPage() {
  const { lang, t } = useLanguage();
  const pt = lang === "pt";
  const search = useSearch({ strict: false }) as EmpresasSearch;
  const paid = search.pagamento === "sucesso";
  const submit = useServerFn(submitEmpresaRegistration);

  const [plan0Ready,setPlan0Ready]=useState(false);
  useEffect(()=>{let active=true;void plan0Available().then(ready=>{if(active)setPlan0Ready(ready);}).catch(()=>{});return()=>{active=false;};},[]);
  const qrParams=new URLSearchParams();
  if(search.negocio)qrParams.set("anfitriao",safeQrDisplayText(search.negocio));
  if(search.concelho){qrParams.set("local",search.concelho);qrParams.set("concelho",search.concelho);}
  if(normalizeReferral(search.ref))qrParams.set("ref",normalizeReferral(search.ref));
  const freeQrHref="/kit-qr"+(qrParams.size?"?"+qrParams.toString():"");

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
  const [parishes,setParishes]=useState<string[]>([]);
  useEffect(()=>{let active=true;setParishes([]);if(paid&&plan0Ready)void getParishesForArea({data:{district:form.district,municipality:form.municipality}}).then(list=>{if(active)setParishes(list);}).catch(()=>{});return()=>{active=false;};},[form.district,form.municipality,paid,plan0Ready]);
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
      businessCategory: undefined,
    }));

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
      const data = plan0Ready ? {...form,businessCategory:form.businessCategory??businessCategoryFromText(form.category)} : form;
      const result = await submit({ data });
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
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold tracking-[0.18em] text-paid-ink uppercase">{t(UI_COPY.bizEyebrow)}</p>
          <h1 className="font-display text-3xl font-bold text-primary sm:text-5xl">{t(UI_COPY.bizTitle)}</h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            {pt
              ? "O Portugal365 não cobra comissão sobre contactos e reservas diretas dos parceiros: os clientes falam diretamente contigo. Começa gratuitamente com o Kit QR ou escolhe o plano ideal para teres ficha direta no guia."
              : "Portugal365 charges 0% commission: customers contact you directly. Start for free with the QR Kit or pick the ideal plan for a direct listing in the guide."}
          </p>
        </div>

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
              freeQrHref={freeQrHref}
              plan0Ready={plan0Ready}
              period={form.period}
              onSelectPlan={selectPlan}
              onChangePeriod={(period) => setForm((prev) => ({ ...prev, period }))}
            />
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
                        setForm((p) => ({ ...p, district, parish: "", municipality: getMunicipalitiesForDistrict(district)[0] ?? "" }));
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
                    <Select value={form.municipality} onValueChange={(v) => setForm((p) => ({ ...p, municipality: v, parish: "" }))}>
                      <SelectTrigger aria-label={pt ? "Concelho" : "Municipality"}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {municipalities.map((m) => (<SelectItem key={m} value={m}>{m}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </p>
                  {plan0Ready ? <>
                    <div className="space-y-2">
                      <Label htmlFor="biz-parish">{pt?"Freguesia (opcional)":"Parish (optional)"}</Label>
                      <Input id="biz-parish" list="paid-parishes" maxLength={120} value={form.parish??""} onChange={event=>setForm(prev=>({...prev,parish:event.target.value}))}/>
                      <datalist id="paid-parishes">{parishes.map(item=><option key={item} value={item}/>)}</datalist>
                    </div>
                    <div className="space-y-2">
                      <Label>{pt?"Categoria do negócio *":"Business category *"}</Label>
                      <Select value={form.businessCategory??businessCategoryFromText(form.category)} onValueChange={(v)=>{
                        const businessCategory=v as BusinessCategory;
                        setForm(prev=>({...prev,businessCategory,category:businessCategory==="atividades"?"tours":businessCategory==="gastronomia_comercio"?"gastronomy":"markets"}));
                      }}>
                        <SelectTrigger aria-label={pt?"Categoria do negócio":"Business category"}><SelectValue/></SelectTrigger>
                        <SelectContent>{FIXED_BUSINESS_CATEGORIES.map(item=><SelectItem key={item.id} value={item.id}>{t(item.label)}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </> : <>
                  <p className="space-y-2">
                    <Label>{pt ? "Tipo de negócio *" : "Business type *"}</Label>
                    <Select value={form.category} onValueChange={(v) => setForm((p) => ({ ...p, category: v as CategoryId }))}>
                      <SelectTrigger aria-label={pt ? "Tipo de negócio" : "Business type"}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {BUSINESS_CATEGORIES.map((c) => (<SelectItem key={c.id} value={c.id}>{t(c.label)}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </p>
                  </>}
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
                  ? "Nos planos pagos, o formulário da ficha abre depois de subscreveres através do Stripe."
                  : "For paid plans, the listing form opens after you subscribe through Stripe."}
              </p>
            )}
          </div>
        )}
        <QrPartnerDirectory/>
      </main>
      <SiteFooter />
    </div>
  );
}
