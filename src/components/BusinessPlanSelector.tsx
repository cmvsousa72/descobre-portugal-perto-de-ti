import { Check, Crown, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { BUSINESS_PLANS, type EmpresaPlanId } from "@/lib/empresas";
import { useLanguage } from "@/lib/i18n";

interface BusinessPlanSelectorProps {
  selectedPlan: EmpresaPlanId;
  onSelectPlan: (plan: EmpresaPlanId) => void;
}

export function BusinessPlanSelector({ selectedPlan, onSelectPlan }: BusinessPlanSelectorProps) {
  const { lang, t } = useLanguage();

  return (
    <section aria-labelledby="plan-selector-heading" className="mt-8 space-y-4">
      <div className="space-y-1">
        <h2 id="plan-selector-heading" className="font-display text-2xl font-bold text-foreground">
          {lang === "pt" ? "Escolhe o teu plano" : "Choose your plan"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {lang === "pt"
            ? "Seleciona o plano ideal para o teu negócio antes de preencheres os dados."
            : "Select the plan that best fits your business before submitting your details."}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {BUSINESS_PLANS.map((plan) => {
          const isSelected = selectedPlan === plan.id;
          const isSpotlight = plan.id === "destaque";
          const isPro = plan.id === "profissional";

          const cardClasses = isSelected
            ? isSpotlight
              ? "border-paid bg-paid-soft/45 ring-2 ring-paid/35 shadow-sm"
              : "border-primary bg-accent/45 ring-2 ring-primary/25 shadow-sm"
            : "border-border bg-card hover:border-primary/45";

          return (
            <button
              key={plan.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectPlan(plan.id)}
              className={`group flex h-full cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left transition-all ${cardClasses}`}
            >
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <div className="flex min-h-6 items-center">
                    {plan.badge ? (
                      <Badge
                        className={
                          isSpotlight
                            ? "bg-featured text-featured-foreground hover:bg-featured"
                            : "bg-primary text-primary-foreground hover:bg-primary"
                        }
                      >
                        {t(plan.badge)}
                      </Badge>
                    ) : (
                      <Badge variant="secondary">{t(plan.billingPeriod)}</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isSpotlight ? (
                      <Crown className="h-4 w-4 shrink-0 text-paid" aria-hidden="true" />
                    ) : isPro ? (
                      <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    ) : null}
                    <h3 className="font-display text-lg leading-snug font-bold text-foreground">
                      {t(plan.name)}
                    </h3>
                  </div>
                </div>

                <div className="flex items-baseline gap-1.5 border-b border-border/70 pb-3">
                  <span className="font-display text-3xl font-bold tracking-tight text-foreground">
                    {t(plan.priceLabel)}
                  </span>
                  <span className="text-sm font-medium text-muted-foreground">
                    {t(plan.billingPeriod)}
                  </span>
                </div>

                <ul className="space-y-2">
                  {plan.features.map((feature) => (
                    <li
                      key={feature.pt}
                      className="flex items-start gap-2 text-sm leading-snug text-foreground/90"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-free" aria-hidden="true" />
                      <span>{t(feature)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 pt-2">
                <span
                  className={`flex h-10 w-full items-center justify-center rounded-xl text-sm font-semibold transition-colors ${
                    isSelected
                      ? isSpotlight
                        ? "bg-featured text-featured-foreground"
                        : "bg-primary text-primary-foreground"
                      : "border border-border bg-background text-foreground group-hover:bg-muted"
                  }`}
                >
                  {isSelected
                    ? lang === "pt"
                      ? "Plano selecionado"
                      : "Selected plan"
                    : lang === "pt"
                      ? "Escolher este plano"
                      : "Choose this plan"}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}