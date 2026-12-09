import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  Mail,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  TrendingUp,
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
import { CATEGORIES, DISTRICTS, type CategoryId, type DistrictId } from "@/data/places";
import {
  EMPRESA_AREAS,
  getDefaultAreaForCategory,
  getPlanById,
  submitEmpresa,
  validateEmpresaForm,
  type EmpresaFormValues,
  type EmpresaInsert,
} from "@/lib/empresas";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { getMunicipalitiesForDistrict } from "@/lib/places-filter";
import { CONTACT_EMAIL } from "@/lib/contact";
import { supabase } from "@/lib/supabase";

const ADMIN_EMAIL = CONTACT_EMAIL;
const ADMIN_WHATSAPP = "351910000000";

const STRIPE_LINKS = {
  profissional: "https://buy.stripe.com/00wdR1cxQ7FK6sV6qj43S00",
  destaque: "https://buy.stripe.com/5kQcMXeFYf8cdVnaGz43S01",
  renovacaoFundador: "https://buy.stripe.com/fZu7sDgO6aRW04xcOH43S03",
} as const;

export const Route = createFileRoute("/empresas/")({
  validateSearch: (search: Record<string, unknown>): { renovar?: string } =>
    typeof search["renovar"] === "string" ? { renovar: search["renovar"] } : {},
  head: () => ({
    meta: [
      { title: "Para Empresas — Portugal365" },
      {
        name: "description",
        content:
          "Regista a tua atividade turística ou pede destaque no teu concelho no Portugal365 — 0% de comissões e contacto direto.",
      },
      { property: "og:title", content: "Para Empresas — Portugal365" },
      { property: "og:description", content: "Regista o teu negócio local no Portugal365 com contacto direto e sem comissões." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForBusinessesPage,
});

const INITIAL_FORM: EmpresaFormValues = {
  plan: "profissional",
  area: "turismo",
  name: "",
  district: "algarve",
  municipality: "Lagoa",
  category: "tours",
  priceFrom: "",
  whatsapp: "",
  email: "",
  website: "",
  description: "",
};

function ForBusinessesPage() {
  const { lang, t } = useLanguage();
  const { renovar } = Route.useSearch();
  const [form, setForm] = useState<EmpresaFormValues>(INITIAL_FORM);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedRecord, setSavedRecord] = useState<EmpresaInsert | null>(null);

  const municipalities = getMunicipalitiesForDistrict(form.district);
  const selectedPlan = getPlanById(form.plan);

  const handleDistrictChange = (nextDistrict: DistrictId) => {
    const nextList = getMunicipalitiesForDistrict(nextDistrict);
    setForm((prev) => ({
      ...prev,
      district: nextDistrict,
      municipality: nextList[0] ?? "",
    }));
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
    const result = await submitEmpresa(supabase, form);
    setSubmitting(false);

    if (!result.ok) {
      setError(
        result.reason === "not_configured"
          ? "Ligação ao Supabase ainda não configurada."
          : `Não foi possível gravar o registo na base de dados: ${result.message}`,
      );
      return;
    }

    setSavedRecord(result.data);
  };

  const stripeCheckoutUrl = (() => {
    if (!savedRecord) return null;
    const base =
      savedRecord.plano === "destaque"
        ? STRIPE_LINKS.destaque
        : savedRecord.plano === "profissional"
          ? STRIPE_LINKS.profissional
          : null;
    if (!base) return null;
    const url = new URL(base);
    url.searchParams.set("prefilled_email", savedRecord.email);
    url.searchParams.set("client_reference_id", savedRecord.slug);
    return url.toString();
  })();

  const renewalUrl = (() => {
    const url = new URL(STRIPE_LINKS.renovacaoFundador);
    if (renovar) url.searchParams.set("client_reference_id", renovar);
    return url.toString();
  })();

  const summaryText = savedRecord
    ? `Pedido Portugal365 (${savedRecord.plano}): ${savedRecord.nome} — ${savedRecord.concelho} (${savedRecord.email})`
    : "";
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/empresas" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {renovar ? (
          <div className="mb-8 flex flex-col justify-between gap-4 rounded-2xl border border-primary/40 bg-primary/5 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-bold text-primary uppercase">Condição Especial Fundador</p>
              <h2 className="font-display text-2xl font-bold">Renovar ({renovar}) por 29€/ano</h2>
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
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
            {t(UI_COPY.bizEyebrow)}
          </p>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">{t(UI_COPY.bizTitle)}</h1>
          <p className="text-sm text-muted-foreground sm:text-base">{t(UI_COPY.bizSubtitle)}</p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card/60 p-4">
            <ShieldCheck className="mb-2 h-5 w-5 text-free" />
            <p className="text-sm font-semibold">0% de Comissões</p>
          </div>
          <div className="rounded-xl border border-border bg-card/60 p-4">
            <TrendingUp className="mb-2 h-5 w-5 text-primary" />
            <p className="text-sm font-semibold">Tráfego Hiperlocal</p>
          </div>
          <div className="rounded-xl border border-border bg-card/60 p-4">
            <Sparkles className="mb-2 h-5 w-5 text-paid" />
            <p className="text-sm font-semibold">Destaque no Topo</p>
          </div>
        </div>

        {savedRecord ? (
          <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-free/30 bg-free-soft p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-free" />
              <div className="space-y-4">
                <h2 className="font-display text-2xl font-bold">
                  {stripeCheckoutUrl ? "Dados registados! Conclui o pagamento abaixo" : "Pedido registado com sucesso!"}
                </h2>
                <p className="text-sm text-foreground/85">
                  Negócio <strong>{savedRecord.nome}</strong> ({savedRecord.concelho}) gravado com sucesso.
                </p>
                <div className="flex flex-wrap gap-3">
                  {stripeCheckoutUrl ? (
                    <Button asChild size="lg" className="gap-2 rounded-full bg-free px-6 text-white hover:bg-free/90">
                      <a href={stripeCheckoutUrl} target="_blank" rel="noopener noreferrer">
                        <CreditCard className="h-4 w-4" />
                        Concluir Pagamento ({selectedPlan.priceLabel.pt}/ano)
                      </a>
                    </Button>
                  ) : null}
                  <Button asChild variant="outline" className="gap-2 rounded-full">
                    <a href={`https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(summaryText)}`} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp
                    </a>
                  </Button>
                  <Button asChild variant="ghost" className="gap-2 rounded-full">
                    <a href={`mailto:${ADMIN_EMAIL}?body=${encodeURIComponent(summaryText)}`}>
                      <Mail className="h-4 w-4" />
                      Email
                    </a>
                  </Button>
                </div>
                <Button asChild variant="link" className="px-0 text-primary">
                  <Link to="/">Voltar à página inicial</Link>
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-10 space-y-8">
            <BusinessPlanSelector
              selectedPlan={form.plan}
              onSelectPlan={(plan) => setForm((prev) => ({ ...prev, plan }))}
            />

            <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
              <h2 className="font-display text-2xl font-bold">
                Dados do Negócio ({selectedPlan.name.pt} — {selectedPlan.priceLabel.pt})
              </h2>

              {error ? (
                <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm text-destructive">{error}</p>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <p className="space-y-2">
                  <Label htmlFor="biz-name">Nome do negócio *</Label>
                  <Input id="biz-name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
                </p>

                <p className="space-y-2">
                  <Label>Área *</Label>
                  <Select value={form.area} onValueChange={(v) => setForm((p) => ({ ...p, area: v as EmpresaFormValues["area"] }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {EMPRESA_AREAS.map((a) => (<SelectItem key={a.id} value={a.id}>{t(a.label)}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </p>

                <p className="space-y-2">
                  <Label>Região *</Label>
                  <Select value={form.district} onValueChange={(v) => handleDistrictChange(v as DistrictId)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {DISTRICTS.map((d) => (<SelectItem key={d.id} value={d.id}>{t(d.label)}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </p>

                <p className="space-y-2">
                  <Label>Concelho *</Label>
                  <Select value={form.municipality} onValueChange={(v) => setForm((p) => ({ ...p, municipality: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {municipalities.map((m) => (<SelectItem key={m} value={m}>{m}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </p>

                <p className="space-y-2">
                  <Label>Categoria *</Label>
                  <Select value={form.category} onValueChange={(v) => { const c = v as CategoryId; setForm((p) => ({ ...p, category: c, area: getDefaultAreaForCategory(c) })); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => (<SelectItem key={c.id} value={c.id}>{t(c.label)}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </p>

                <p className="space-y-2">
                  <Label htmlFor="biz-price">Preço inicial (€) *</Label>
                  <Input id="biz-price" type="number" min={0} required value={form.priceFrom} onChange={(e) => setForm((p) => ({ ...p, priceFrom: e.target.value }))} />
                </p>

                <p className="space-y-2">
                  <Label htmlFor="biz-whatsapp">WhatsApp / Telefone *</Label>
                  <Input id="biz-whatsapp" required value={form.whatsapp} onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))} />
                </p>

                <p className="space-y-2">
                  <Label htmlFor="biz-email">Email *</Label>
                  <Input id="biz-email" type="email" required value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
                </p>

                <p className="space-y-2 sm:col-span-2">
                  <Label htmlFor="biz-website">Website (opcional — https://...)</Label>
                  <Input id="biz-website" value={form.website} onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))} />
                </p>

                <p className="space-y-2 sm:col-span-2">
                  <Label htmlFor="biz-desc">Descrição e horários *</Label>
                  <Textarea id="biz-desc" rows={3} required value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
                </p>
              </div>

              <Button type="submit" size="lg" disabled={submitting} className="rounded-full px-8">
                {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {selectedPlan.priceEuro > 0 ? `Continuar para Pagamento (${selectedPlan.priceLabel.pt}/ano)` : "Enviar Pedido Gratuito"}
              </Button>
            </form>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
