import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, CreditCard, Gift, KeyRound, Loader2, Mail, ShieldCheck, Shuffle, Store } from "lucide-react";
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
  COMERCIO_ANNUAL_BONUS_MONTHS,
  FOUNDER_CODE_LIMIT,
  FOUNDER_CODE_PLAN,
  FOUNDER_FREE_MONTHS,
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
import { submitEmpresaRegistration, validateFounderCode } from "@/lib/empresas.functions";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { getMunicipalitiesForDistrict } from "@/lib/places-filter";
import { CONTACT_EMAIL } from "@/lib/contact";

const RENEWAL_LINK = "https://buy.stripe.com/fZu7sDgO6aRW04xcOH43S03";

interface EmpresasSearch {
  renovar?: string;
  pagamento?: string;
  plano?: string;
  periodo?: string;
  /** Business name and municipality carried by "É o proprietário? Ative a sua ficha". */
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
      { title: "Para Empresas — Portugal365" },
      {
        name: "description",
        content:
          "Planos para comércio local e operadores turísticos no Portugal365: 0% de comissões, rotação justa e contacto direto.",
      },
      { property: "og:title", content: "Para Empresas — Portugal365" },
      { property: "og:description", content: "Regista o teu negócio local no Portugal365 com contacto direto e sem comissões." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForBusinessesPage,
});

const BUSINESS_CATEGORIES: ReadonlyArray<{ id: CategoryId; label: { pt: string; en: string } }> = [
  { id: "tours", label: { pt: "Tours, barcos e experiências guiadas", en: "Tours, boats and guided experiences" } },
  { id: "gastronomy", label: { pt: "Gastronomia, vinhos e restauração", en: "Food, wine and restaurants" } },
  { id: "markets", label: { pt: "Loja, artesanato e produtos regionais", en: "Shop, crafts and regional products" } },
];

interface Saved {
  slug: string;
  nome: string;
  concelho: string;
  founder: boolean;
  emailSent: boolean;
}

function ForBusinessesPage() {
  const { lang, t } = useLanguage();
  const pt = lang === "pt";
  const search = Route.useSearch();
  const paid = search.pagamento === "sucesso";
  const submit = useServerFn(submitEmpresaRegistration);
  const checkCode = useServerFn(validateFounderCode);

  const [form, setForm] = useState<EmpresaFormValues>(() => {
    const plan: EmpresaPlanId = isEmpresaPlan(search.plano) ? search.plano : "operador_turistico";
    const period: BillingPeriod = isBillingPeriod(search.periodo) ? search.periodo : "anual";
    const claimedDistrict = search.concelho ? getNationalDistrictForMunicipality(search.concelho) : undefined;
    return {
      plan,
      period,
      founderCode: "",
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
  const [codeInput, setCodeInput] = useState("");
  const [codeState, setCodeState] = useState<{ checking: boolean; error: string | null; remaining: number | null }>({
    checking: false,
    error: null,
    remaining: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);

  const founderUnlocked = form.founderCode !== "";
  const formUnlocked = paid || founderUnlocked;
  const municipalities = getMunicipalitiesForDistrict(form.district);
  const selectedPlan = getPlanById(form.plan);

  const selectPlan = (plan: EmpresaPlanId) =>
    setForm((prev) => ({
      ...prev,
      plan,
      // The founder code only opens the Comércio Local plan: another plan goes through payment.
      founderCode: plan === FOUNDER_CODE_PLAN ? prev.founderCode : "",
      area: getAreaForPlan(plan),
      category: plan === "comercio_local" ? "markets" : prev.category === "markets" ? "tours" : prev.category,
    }));

  const handleCode = async (event: FormEvent) => {
    event.preventDefault();
    setCodeState({ checking: true, error: null, remaining: null });
    try {
      const result = await checkCode({ data: { code: codeInput } });
      if (result.valid) {
        setForm((prev) => ({
          ...prev,
          founderCode: codeInput.trim().toUpperCase(),
          plan: FOUNDER_CODE_PLAN,
          area: getAreaForPlan(FOUNDER_CODE_PLAN),
          category: "markets",
        }));
        setCodeState({ checking: false, error: null, remaining: result.remaining });
      } else {
        setCodeState({ checking: false, error: result.message ?? "Código inválido.", remaining: null });
      }
    } catch {
      setCodeState({
        checking: false,
        error: pt ? "Não foi possível validar o código. Tenta de novo." : "Could not check the code. Try again.",
        remaining: null,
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
              ? "No Portugal365 cobramos 0% de comissões: os clientes falam diretamente contigo. Os parceiros aparecem em rotação justa junto dos locais gratuitos do teu concelho."
              : "Portugal365 charges 0% commission: customers contact you directly. Partners appear in fair rotation next to the free places in your municipality."}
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
                      {saved.founder ? ` Como Parceiro Fundador tens ${FOUNDER_FREE_MONTHS} meses gratuitos após a aprovação.` : ""}
                    </>
                  ) : (
                    <>
                      The listing for <strong>{saved.nome}</strong> ({saved.concelho}) stays hidden until our team approves it.
                      {saved.founder ? ` As a Founding Partner you get ${FOUNDER_FREE_MONTHS} free months after approval.` : ""}
                    </>
                  )}
                </p>
                {saved.emailSent ? null : (
                  <p className="text-sm text-foreground/85">
                    {pt
                      ? "Não conseguimos avisar a equipa automaticamente. Envia-nos uma mensagem para acelerar a aprovação:"
                      : "We could not alert the team automatically. Send us a message to speed up approval:"}
                  </p>
                )}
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
          <div className="mt-10 space-y-8">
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

            {search.negocio ? (
              <div className="rounded-2xl border border-paid/40 bg-paid-soft p-5" data-testid="claim-banner">
                <h2 className="font-display text-xl font-bold">
                  {pt ? `Ativar a ficha de ${search.negocio}` : `Activate the listing for ${search.negocio}`}
                  {search.concelho ? ` (${search.concelho})` : ""}
                </h2>
                <p className="mt-1 text-sm text-foreground/80">
                  {pt
                    ? "O nome do negócio e o concelho já ficam preenchidos no formulário. Subscreve o plano Comércio Local para o abrir."
                    : "The business name and municipality are already filled in. Subscribe to the Local Commerce plan to open the form."}
                </p>
              </div>
            ) : null}

            <p className="flex items-start gap-2.5 rounded-2xl border border-paid/40 bg-paid-soft p-4 text-sm text-foreground" data-testid="bonus-note">
              <Gift className="mt-0.5 h-5 w-5 shrink-0 text-paid-ink" aria-hidden="true" />
              <span>
                {pt ? (
                  <>
                    <strong>Só o Comércio Local tem {COMERCIO_ANNUAL_BONUS_MONTHS} meses gratuitos</strong>, na adesão ao plano Anual: 18 meses pelo preço de 1 ano (99€).
                  </>
                ) : (
                  <>
                    <strong>Only Local Commerce gets {COMERCIO_ANNUAL_BONUS_MONTHS} free months</strong>, when joining the yearly plan: 18 months for the price of 1 year (€99).
                  </>
                )}
              </span>
            </p>

            <BusinessPlanSelector
              selectedPlan={form.plan}
              period={form.period}
              onSelectPlan={selectPlan}
              onChangePeriod={(period) => setForm((prev) => ({ ...prev, period }))}
            />

            {paid ? null : (
              <section aria-labelledby="founder-heading" className="rounded-2xl border border-paid/40 bg-paid-soft p-5 sm:p-6">
                <h2 id="founder-heading" className="flex items-center gap-2 font-display text-xl font-bold">
                  <KeyRound className="h-5 w-5 text-paid-ink" aria-hidden="true" />
                  {pt ? "Código de Parceiro Fundador (opcional)" : "Founding Partner Code (optional)"}
                </h2>
                <p className="mt-1 text-sm text-foreground/80">
                  {pt
                    ? `Os primeiros ${FOUNDER_CODE_LIMIT} negócios de Comércio Local convidados têm ${FOUNDER_FREE_MONTHS} meses gratuitos, sem passar pelo pagamento. Válido apenas no plano Comércio Local.`
                    : `The first ${FOUNDER_CODE_LIMIT} invited Local Commerce businesses get ${FOUNDER_FREE_MONTHS} free months, with no payment step. Valid on the Local Commerce plan only.`}
                </p>
                {founderUnlocked ? (
                  <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-free">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {pt ? "Código aceite. Preenche a tua ficha abaixo." : "Code accepted. Fill in your listing below."}
                    {codeState.remaining !== null
                      ? pt
                        ? ` (${codeState.remaining} de ${FOUNDER_CODE_LIMIT} disponíveis)`
                        : ` (${codeState.remaining} of ${FOUNDER_CODE_LIMIT} left)`
                      : ""}
                  </p>
                ) : (
                  <form onSubmit={handleCode} className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Label htmlFor="founder-code" className="sr-only">
                      {pt ? "Código de Parceiro Fundador" : "Founding Partner Code"}
                    </Label>
                    <Input
                      id="founder-code"
                      value={codeInput}
                      onChange={(event) => setCodeInput(event.target.value)}
                      placeholder="FUNDADOR2026"
                      autoCapitalize="characters"
                      className="h-11 bg-card uppercase sm:max-w-xs"
                    />
                    <Button type="submit" disabled={codeState.checking || !codeInput.trim()} className="h-11 rounded-full px-6">
                      {codeState.checking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      {pt ? "Aplicar código" : "Apply code"}
                    </Button>
                  </form>
                )}
                {codeState.error ? <p role="alert" className="mt-2 text-sm font-medium text-destructive">{codeState.error}</p> : null}
              </section>
            )}

            {formUnlocked ? (
              <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
                <h2 className="font-display text-2xl font-bold">
                  {pt ? "A tua ficha" : "Your listing"} — {t(selectedPlan.name)}{" "}
                  <span className="text-base font-normal text-muted-foreground">
                    ({founderUnlocked
                      ? pt
                        ? `${FOUNDER_FREE_MONTHS} meses gratuitos`
                        : `${FOUNDER_FREE_MONTHS} free months`
                      : `${formatEuro(selectedPlan.prices[form.period].total, lang)} / ${form.period === "anual" ? (pt ? "ano" : "year") : pt ? "semestre" : "6 months"}`})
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
                    <Label>{pt ? "Distrito *" : "District *"}</Label>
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
                  ? "O formulário da ficha abre depois de subscreveres um plano ou de aplicares um Código de Parceiro Fundador."
                  : "The listing form opens after you subscribe to a plan or apply a Founding Partner Code."}
              </p>
            )}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
