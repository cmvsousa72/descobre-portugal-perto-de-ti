import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Check,
  CheckCircle2,
  Loader2,
  Mail,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { BusinessPlanSelector } from "@/components/BusinessPlanSelector";
import { SiteHeader } from "@/components/SiteHeader";
import { Badge } from "@/components/ui/badge";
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
import { supabase } from "@/lib/supabase";

const ADMIN_EMAIL = "geral@portugal365.pt";
const ADMIN_WHATSAPP = "351910000000";

export const Route = createFileRoute("/empresas")({
  head: () => ({
    meta: [
      { title: "Para Empresas — Portugal365" },
      {
        name: "description",
        content:
          "Regista a tua atividade turística ou pede destaque no teu concelho no Portugal365 — 0% de comissões e contacto direto.",
      },
      { property: "og:title", content: "Para Empresas — Portugal365" },
      {
        property: "og:description",
        content:
          "Regista a tua atividade turística ou pede destaque no teu concelho no Portugal365 — 0% de comissões e contacto direto.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForBusinessesPage,
});

const INITIAL_FORM: EmpresaFormValues = {
  plan: "profissional",
  area: "turismo",
  name: "",
  district: "porto",
  municipality: "Porto",
  category: "tours",
  priceFrom: "",
  whatsapp: "",
  email: "",
  website: "",
  description: "",
};

function ForBusinessesPage() {
  const { lang, t } = useLanguage();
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

  const buildSummaryMessage = (record: EmpresaInsert) => {
    const planInfo = getPlanById(record.plano);
    const planSummary = `${planInfo.name.pt} (${planInfo.priceLabel.pt}${planInfo.priceEuro > 0 ? planInfo.billingPeriod.pt : " - Gratuito"})`;
    return [
      `Novo pedido Portugal365 — ${planSummary}`,
      `Negócio: ${record.nome}`,
      `Slug: ${record.slug}`,
      `Região / Concelho: ${record.distrito.toUpperCase()} - ${record.concelho}`,
      `${lang === "pt" ? "Área" : "Area"}: ${record.area}`,
      `Categoria: ${record.categoria}`,
      `Preço inicial: ${form.priceFrom}€`,
      `WhatsApp/Tel: ${record.whatsapp}`,
      `Email: ${record.email}`,
      record.website ? `Website: ${record.website}` : null,
      `Descrição: ${record.descricao}`,
    ]
      .filter(Boolean)
      .join("\n");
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
          ? lang === "pt"
            ? "Ligação ao Supabase ainda não configurada (define VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para gravar os pedidos)."
            : "Supabase connection is not configured yet (set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to save submissions)."
          : lang === "pt"
            ? `Não foi possível gravar o registo na base de dados: ${result.message}`
            : `Could not save your registration to the database: ${result.message}`,
      );
      return;
    }

    setSavedRecord(result.data);
  };

  const summaryText = savedRecord ? buildSummaryMessage(savedRecord) : "";
  const whatsappShareUrl = `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(summaryText)}`;
  const mailtoShareUrl = savedRecord
    ? `mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent(
        `Portugal365 — Pedido de Adesão: ${savedRecord.nome} (${savedRecord.concelho})`,
      )}&body=${encodeURIComponent(summaryText)}`
    : `mailto:${ADMIN_EMAIL}`;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/empresas" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
            {t(UI_COPY.bizEyebrow)}
          </p>
          <h1 className="font-display text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-5xl">
            {t(UI_COPY.bizTitle)}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t(UI_COPY.bizSubtitle)}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card/60 p-4">
            <ShieldCheck className="mb-2 h-5 w-5 text-free" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">
              {lang === "pt" ? "0% de Comissões" : "0% Commissions"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {lang === "pt"
                ? "Contacto e reserva direta no teu WhatsApp ou site."
                : "Direct inquiries and bookings via your WhatsApp or site."}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/60 p-4">
            <TrendingUp className="mb-2 h-5 w-5 text-primary" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">
              {lang === "pt" ? "Tráfego Hiperlocal" : "Hyperlocal Traffic"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {lang === "pt"
                ? "Turistas já a pesquisar o que fazer no teu concelho."
                : "Travelers actively searching your municipality."}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/60 p-4">
            <Sparkles className="mb-2 h-5 w-5 text-paid" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">
              {lang === "pt" ? "Destaque no Topo" : "Top Spotlight"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {lang === "pt"
                ? "Posição prioritária na lista e pin em destaque no mapa."
                : "Priority placement at the top of lists and map."}
            </p>
          </div>
        </div>

        {savedRecord ? (
          <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-free/30 bg-free-soft p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-free" aria-hidden="true" />
              <div className="space-y-3">
                <h2 className="font-display text-2xl font-bold text-foreground">
                  {t(UI_COPY.bizSuccessTitle)}
                </h2>
                <p className="text-sm leading-relaxed text-foreground/85">
                  {t(UI_COPY.bizSuccessBody)}
                </p>
                <p className="text-xs font-medium text-muted-foreground">
                  {savedRecord.nome} • {savedRecord.concelho} • {t(getPlanById(savedRecord.plano).name)}{" "}
                  ({t(getPlanById(savedRecord.plano).priceLabel)}
                  {getPlanById(savedRecord.plano).priceEuro > 0
                    ? t(getPlanById(savedRecord.plano).billingPeriod)
                    : ""}
                  ) • {form.priceFrom}€
                </p>
                <p className="text-xs text-muted-foreground">
                  {lang === "pt" ? "Referência:" : "Reference:"}{" "}
                  <span className="font-mono text-foreground">{savedRecord.slug}</span>
                </p>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <Button asChild variant="default" className="gap-2">
                    <a href={whatsappShareUrl} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      {lang === "pt" ? "Confirmar via WhatsApp" : "Confirm via WhatsApp"}
                    </a>
                  </Button>
                  <Button asChild variant="outline" className="gap-2">
                    <a href={mailtoShareUrl}>
                      <Mail className="h-4 w-4" aria-hidden="true" />
                      {lang === "pt" ? "Enviar por Email" : "Send via Email"}
                    </a>
                  </Button>
                </div>

                <div className="flex flex-wrap gap-3 pt-3">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setForm(INITIAL_FORM);
                      setSavedRecord(null);
                      setError(null);
                    }}
                  >
                    {t(UI_COPY.bizSubmitAnother)}
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/">{t(UI_COPY.backToGuide)}</Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            <BusinessPlanSelector
              selectedPlan={form.plan}
              onSelectPlan={(plan) => setForm((prev) => ({ ...prev, plan }))}
            />

            <form
              onSubmit={handleSubmit}
              noValidate
              className="mx-auto mt-8 max-w-3xl space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/50 px-4 py-3">
                <span className="text-xs font-medium text-muted-foreground">
                  {lang === "pt" ? "Plano selecionado" : "Selected plan"}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {t(selectedPlan.name)}
                  </span>
                  <Badge variant="secondary">
                    {t(selectedPlan.priceLabel)}
                    {selectedPlan.priceEuro > 0
                      ? t(selectedPlan.billingPeriod)
                      : ` · ${t(selectedPlan.billingPeriod)}`}
                  </Badge>
                </div>
              </div>

            <div className="space-y-1.5">
              <Label htmlFor="biz-name">{t(UI_COPY.bizNameLabel)} *</Label>
              <Input
                id="biz-name"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder={t(UI_COPY.bizNamePlaceholder)}
                className="h-11 rounded-xl"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="biz-district">{t(UI_COPY.districtLabel)} *</Label>
                <Select
                  value={form.district}
                  onValueChange={(value) => handleDistrictChange(value as DistrictId)}
                >
                  <SelectTrigger id="biz-district" className="h-11 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DISTRICTS.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {t(d.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="biz-municipality">{t(UI_COPY.municipalityLabel)} *</Label>
                <Select
                  value={form.municipality}
                  onValueChange={(municipality) => setForm((prev) => ({ ...prev, municipality }))}
                >
                  <SelectTrigger id="biz-municipality" className="h-11 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {municipalities.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-sm font-medium text-foreground">
                {t(UI_COPY.bizAreaLabel)} *
              </span>
              <div
                role="radiogroup"
                aria-label={t(UI_COPY.bizAreaLabel)}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                {EMPRESA_AREAS.map((areaOption) => {
                  const isSelected = form.area === areaOption.id;
                  return (
                    <button
                      key={areaOption.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setForm((prev) => ({ ...prev, area: areaOption.id }))}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                        isSelected
                          ? "border-primary bg-accent/45 ring-2 ring-primary/25"
                          : "border-border bg-card hover:border-primary/45"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          isSelected ? "border-primary bg-primary" : "border-border bg-background"
                        }`}
                        aria-hidden="true"
                      >
                        {isSelected ? (
                          <Check className="h-3 w-3 text-primary-foreground" />
                        ) : null}
                      </span>
                      <span className="space-y-0.5">
                        <span className="block text-sm font-semibold text-foreground">
                          {t(areaOption.label)}
                        </span>
                        <span className="block text-xs leading-snug text-muted-foreground">
                          {t(areaOption.hint)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="biz-category">{t(UI_COPY.bizCategoryLabel)} *</Label>
                <Select
                  value={form.category}
                  onValueChange={(value) => {
                    const nextCategory = value as CategoryId;
                    setForm((prev) => ({
                      ...prev,
                      category: nextCategory,
                      area: getDefaultAreaForCategory(nextCategory),
                    }));
                  }}
                >
                  <SelectTrigger id="biz-category" className="h-11 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {t(c.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="biz-price">{t(UI_COPY.bizPriceLabel)} *</Label>
                <Input
                  id="biz-price"
                  type="number"
                  min="0"
                  step="1"
                  value={form.priceFrom}
                  onChange={(e) => setForm((prev) => ({ ...prev, priceFrom: e.target.value }))}
                  placeholder="25"
                  className="h-11 rounded-xl"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="biz-whatsapp">{t(UI_COPY.bizWhatsappLabel)} *</Label>
                <Input
                  id="biz-whatsapp"
                  type="tel"
                  value={form.whatsapp}
                  onChange={(e) => setForm((prev) => ({ ...prev, whatsapp: e.target.value }))}
                  placeholder="+351 912 345 678"
                  className="h-11 rounded-xl"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="biz-email">{t(UI_COPY.bizEmailLabel)} *</Label>
                <Input
                  id="biz-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="reservas@operador.pt"
                  className="h-11 rounded-xl"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="biz-website">{t(UI_COPY.bizWebsiteLabel)}</Label>
              <Input
                id="biz-website"
                type="url"
                value={form.website}
                onChange={(e) => setForm((prev) => ({ ...prev, website: e.target.value }))}
                placeholder="https://www.teunegocio.pt"
                className="h-11 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="biz-desc">{t(UI_COPY.bizDescLabel)} *</Label>
              <Textarea
                id="biz-desc"
                rows={4}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder={t(UI_COPY.bizDescPlaceholder)}
                className="rounded-xl"
                required
              />
            </div>

            {error ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="h-12 w-full rounded-xl text-base font-semibold"
            >
              {submitting ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t(UI_COPY.bizSubmitting)}
                </span>
              ) : (
                t(UI_COPY.bizSubmit)
              )}
            </Button>
          </form>
          </>
        )}
      </main>
    </div>
  );
}
