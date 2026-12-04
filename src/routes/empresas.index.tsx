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
import { supabase } from "@/lib/supabase";

const ADMIN_EMAIL = "geral@portugal365.pt";
const ADMIN_WHATSAPP = "351910000000";

const STRIPE_LINKS = {
  profissional: "https://stripe.com",
  destaque: "https://stripe.com",
  renovacaoFundador: "https://stripe.com",
} as const;

export const Route = createFileRoute("/empresas/")({
  validateSearch: (search: Record<string, unknown>) => ({
    renovar: typeof search.renovar === "string" ? search.renovar : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Para Empresas — Portugal365" },
      {
        name: "description",
        content:
          "Regista a tua atividade turística ou pede destaque no teu concelho no Portugal365 — 0% de comissões e contacto direto.",
      },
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

  const buildSummaryMessage = (record: EmpresaInsert) => {
    const planInfo = getPlanById(record.plano);
    const planSummary = `${planInfo.name.pt} (${planInfo.priceLabel.pt}${planInfo.priceEuro > 0 ? planInfo.billingPeriod.pt : " - Gratuito"})`;
    return [
      `Novo pedido Portugal365 — ${planSummary}`,
      `Negócio: ${record.nome}`,
      `Slug: ${record.slug}`,
      `Região / Concelho: ${record.distrito.toUpperCase()} - ${record.concelho}`,
      `Área: ${record.area}`,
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
          ? "Ligação ao Supabase ainda não configurada."
          : `Não foi possível gravar o registo na base de dados: ${result.message}`,
      );
      return;
    }

    setSavedRecord(result.data);
  };

  const getStripeCheckoutUrl = (record: EmpresaInsert): string | null => {
    const baseUrl =
      record.plano === "destaque"
        ? STRIPE_LINKS.destaque
        : record.plano === "profissional"
          ? STRIPE_LINKS.profissional
          : null;

    if (!baseUrl) return null;
    const url = new URL(baseUrl);
    url.searchParams.set("prefilled_email", record.email);
    url.searchParams.set("client_reference_id", record.slug);
    return url.toString();
  };

  const renewalCheckoutUrl = (() => {
    const url = new URL(STRIPE_LINKS.renovacaoFundador);
    if (renovar) {
      url.searchParams.set("client_reference_id", renovar);
    }
    return url.toString();
  })();

  const summaryText = savedRecord ? buildSummaryMessage(savedRecord) : "";
  const whatsappShareUrl = `https://wa.me{ADMIN_WHATSAPP}?text=${encodeURIComponent(summaryText)}`;
  const mailtoShareUrl = savedRecord
    ? `mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent(
        `Portugal365 — Pedido de Adesão: ${savedRecord.nome} (${savedRecord.concelho})`,
      )}&body=${encodeURIComponent(summaryText)}`
    : `mailto:${ADMIN_EMAIL}`;

  const stripeCheckoutUrl = savedRecord ? getStripeCheckoutUrl(savedRecord) : null;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/empresas" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {renovar ? (
          <div className="mb-8 rounded-2xl border border-primary/40 bg-primary/5 p-6 shadow-xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-bold tracking-wider text-primary uppercase">
                  Condição Especial Empresa Fundadora
                </p>
                <h2 className="font-display text-2xl font-bold text-foreground">
                  Renovar perfil ({renovar}) por 29€/ano
                </h2>
                <p className="text-sm text-muted-foreground">
                  Mantém o teu perfil ativo por mais 12 meses, contacto direto por WhatsApp e 0% de comissões.
                </p>
              </div>
              <Button asChild size="lg" className="shrink-0 gap-2 rounded-full px-6">
                <a href={renewalCheckoutUrl} target="_blank" rel="noopener noreferrer">
                  <CreditCard className="h-4 w-4" />
                  Pagar Renovação (29€/ano)
                </a>
              </Button>
            </div>
          </div>
        ) : null}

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
            <p className="text-sm font-semibold text-foreground">0% de Comissões</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Contacto e reserva direta no teu WhatsApp ou site.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/60 p-4">
            <TrendingUp className="mb-2 h-5 w-5 text-primary" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">Tráfego Hiperlocal</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Turistas já a pesquisar o que fazer no teu concelho.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/60 p-4">
            <Sparkles className="mb-2 h-5 w-5 text-paid" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">Destaque no Topo</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Posição prioritária na lista e pin em destaque no mapa.
            </p>
          </div>
        </div>

        {savedRecord ? (
          <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-free/30 bg-free-soft p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-free" aria-hidden="true" />
              <div className="space-y-4">
                <h2 className="font-display text-2xl font-bold text-foreground">
                  {stripeCheckoutUrl
                    ? "Dados registados! Falta apenas concluir o pagamento"
                    : "Pedido registado com sucesso!"}
                </h2>
                <p className="text-sm leading-relaxed text-foreground/85">
                  {stripeCheckoutUrl
                    ? `O perfil "${savedRecord.nome}" (${savedRecord.concelho}) já está gravado no sistema. Clica no botão abaixo para ativar o ${selectedPlan.name.pt} (${selectedPlan.priceLabel.pt}/ano) via Stripe.`
                    : `O perfil "${savedRecord.nome}" (${savedRecord.concelho}) ficou registado no Plano Base gratuito e aguarda validação pela nossa equipa.`}
                </p>


