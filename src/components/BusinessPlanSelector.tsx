import { Check, CreditCard, QrCode } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { captureAffiliateRefFromUrl } from "@/lib/affiliate-tracking";
import {
  BUSINESS_PLANS,
  COMERCIO_LAUNCH_SPOTS,
  formatEuro,
  getBonusMonths,
  getEffectiveMonthlyPrice,
  getListingMonths,
  getStripeCheckoutUrl,
  type BillingPeriod,
  type EmpresaPlanId,
} from "@/lib/empresas";
import { useLanguage } from "@/lib/i18n";

interface BusinessPlanSelectorProps {
  selectedPlan: EmpresaPlanId;
  freeQrHref?: string;
  plan0Ready?: boolean;
  period: BillingPeriod;
  onSelectPlan: (plan: EmpresaPlanId) => void;
  onChangePeriod: (period: BillingPeriod) => void;
}

export function BusinessPlanSelector({ selectedPlan, period, onSelectPlan, onChangePeriod, freeQrHref="/kit-qr", plan0Ready=false }: BusinessPlanSelectorProps) {
  const { lang, t } = useLanguage();
  const pt = lang === "pt";
  const [affiliateRef, setAffiliateRef] = useState("");

  useEffect(() => {
    setAffiliateRef(captureAffiliateRefFromUrl());
  }, []);

  return (
    <section aria-labelledby="plan-selector-heading" className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 id="plan-selector-heading" className="font-display text-2xl font-bold text-foreground">
            {pt ? "Escolhe o teu plano" : "Choose your plan"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {pt
              ? "Começa gratuitamente ou escolhe um plano pago. Nos planos pagos, preenche a ficha depois de subscrever."
              : "Start for free or choose a paid plan. For paid plans, fill in your listing after subscribing."}
          </p>
        </div>
        <div role="group" aria-label={pt ? "Período de faturação" : "Billing period"} className="inline-flex h-11 rounded-full border border-border bg-card p-1">
          {(
            [
              { id: "anual", label: pt ? "Anual (Poupa 2 meses)" : "Yearly (Save 2 months)" },
              { id: "semestral", label: pt ? "Semestral" : "Half-yearly" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={period === option.id}
              onClick={() => onChangePeriod(option.id)}
              className={`cursor-pointer rounded-full px-4 text-xs font-semibold transition-colors sm:text-sm ${
                period === option.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="flex h-full flex-col justify-between rounded-2xl border border-free/40 bg-card p-5">
          <div className="space-y-4">
            <h3 className="font-display text-xl font-bold text-foreground">{pt ? "Plano 0 · QR Grátis" : "Plan 0 · Free QR"}</h3>
            <p>
              <span className="font-display text-4xl font-bold text-primary tabular-nums">{formatEuro(0, lang)}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{pt ? "Sem pagamento nem subscrição." : "No payment or subscription."}</span>
            </p>
            <ul className="space-y-2 text-sm text-foreground/85">
              {(pt
                ? ["QR personalizado para o teu negócio ou partilha pessoal", "Descarrega, imprime e partilha o cartaz", plan0Ready ? "Contactos comerciais autorizados durante 30 dias; a ficha permanece sem contactos" : "Pré-adesão comercial opcional com presença no diretório durante 30 dias", "O QR continua disponível para explorar Portugal"]
                : ["Custom QR for your business or personal use", "Download, print and share your poster", plan0Ready ? "Authorised business contacts for 30 days; listing remains without contact details" : "Optional business trial listing in the directory for 30 days", "The QR remains available to explore Portugal"]
              ).map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-free" aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
          </div>
          <Button asChild variant="outline" className="mt-5 h-11 gap-2 rounded-full border-free/50">
            <a href={freeQrHref}>
              <QrCode className="h-4 w-4" aria-hidden="true" />
              {pt ? "Criar QR grátis" : "Create free QR"}
            </a>
          </Button>
        </article>
        {BUSINESS_PLANS.map((plan) => {
          const isSelected = selectedPlan === plan.id;
          const price = plan.prices[period];
          const monthly = getEffectiveMonthlyPrice(plan.id, period);
          const bonus = getBonusMonths(plan.id, period);
          const checkoutUrl = getStripeCheckoutUrl(plan.id, period, affiliateRef);

          return (
            <div
              key={plan.id}
              className={`flex h-full flex-col justify-between rounded-2xl border p-5 transition-all ${
                isSelected ? "border-primary bg-accent/50 ring-2 ring-primary/25" : "border-border bg-card"
              }`}
            >
              <button type="button" aria-pressed={isSelected} onClick={() => onSelectPlan(plan.id)} className="cursor-pointer space-y-4 text-left">
                <h3 className="font-display text-xl font-bold text-foreground">{t(plan.name)}</h3>
                {bonus > 0 ? (
                  <span className="inline-block rounded-full bg-paid px-3 py-1 text-xs font-bold text-paid-foreground">
                    {pt
                      ? `Primeiros ${COMERCIO_LAUNCH_SPOTS} Fundadores: ${getListingMonths(plan.id, period)} meses pelo preço de 12 (apenas ${formatEuro(monthly, lang)}/mês)`
                      : `First ${COMERCIO_LAUNCH_SPOTS} Founders: ${getListingMonths(plan.id, period)} months for the price of 12 (only ${formatEuro(monthly, lang)}/month)`}
                  </span>
                ) : null}
                <p>
                  <span className="font-display text-4xl font-bold text-primary tabular-nums">{formatEuro(price.total, lang)}</span>
                  <span className="text-sm text-muted-foreground">{period==="anual"?(pt?" / ano":" / year"):(pt?" / semestre":" / 6 months")}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {pt?"Equivalente a":"Equivalent to"} {formatEuro(price.total/(period==="anual"?12:6),lang)}{pt?"/mês. Pagamento do período completo; confirma condições e renovação no checkout.":"/month. Full-period payment; check terms and renewal at checkout."}
                  </span>
                </p>
                <ul className="space-y-2 text-sm text-foreground/85">
                  {plan.features.map((feature) => (
                    <li key={feature.pt} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-free" aria-hidden="true" />
                      {t(feature)}
                    </li>
                  ))}
                </ul>
              </button>
              <Button asChild className="mt-5 min-h-11 h-auto gap-2 rounded-full whitespace-normal text-center">
                <a href={checkoutUrl} onClick={() => onSelectPlan(plan.id)}>
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  {pt ? "Subscrever" : "Subscribe"} {t(plan.name)}
                </a>
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
