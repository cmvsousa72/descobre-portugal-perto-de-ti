import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BusinessPlanSelector } from "@/components/BusinessPlanSelector";
import { LanguageProvider } from "@/lib/i18n";
import { BUSINESS_PLANS, getStripeCheckoutUrl, type BillingPeriod } from "@/lib/empresas";

vi.mock("@/lib/affiliate-tracking", () => ({
  captureAffiliateRefFromUrl: () => "teste-afiliado",
}));

describe("BusinessPlanSelector", () => {
  it.each(["anual", "semestral"] as const)("shows Plano 0 beside unchanged paid checkout links (%s)", (period: BillingPeriod) => {
    const onSelectPlan = vi.fn();
    const onChangePeriod = vi.fn();
    const view = render(
      <LanguageProvider>
        <BusinessPlanSelector selectedPlan="comercio_local" period={period} onSelectPlan={onSelectPlan} onChangePeriod={onChangePeriod} />
      </LanguageProvider>,
    );
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(4);
    expect(screen.getByRole("heading", { name: "Plano 0 · QR Grátis" })).toBeTruthy();
    const free = screen.getByRole("link", { name: "Criar QR grátis" });
    expect(free.getAttribute("href")).toBe("#plano-0");
    fireEvent.click(free);
    expect(onSelectPlan).not.toHaveBeenCalled();
    for (const plan of BUSINESS_PLANS) {
      const link = screen.getByRole("link", { name: "Subscrever " + plan.name.pt });
      expect(link.getAttribute("href")).toBe(getStripeCheckoutUrl(plan.id, period, "teste-afiliado"));
    }
    fireEvent.click(screen.getByRole("button", { name: period === "anual" ? "Semestral" : "Anual (Poupa 2 meses)" }));
    expect(onChangePeriod).toHaveBeenCalledWith(period === "anual" ? "semestral" : "anual");
    view.unmount();
  });
});
