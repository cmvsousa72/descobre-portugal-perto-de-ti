import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  BUSINESS_PLANS,
  COMERCIO_ANNUAL_BONUS_MONTHS,
  COMERCIO_LAUNCH_SPOTS,
  EMPRESA_PLAN_IDS,
  STRIPE_PLAN_LINKS,
  toLegacyPayload,
  buildEmpresaInsertPayload,
  generateEmpresaSlug,
  getDefaultAreaForCategory,
  getEffectiveMonthlyPrice,
  getEmpresaPlanPriority,
  getListingMonths,
  hasProfessionalFeatures,
  submitEmpresa,
  validateEmpresaForm,
  type EmpresaAreaId,
  type EmpresaFormValues,
} from "@/lib/empresas";

const VALID_FORM: EmpresaFormValues = {
  plan: "operador_turistico",
  period: "anual",
  area: "turismo",
  name: "Passeio às Grutas & Falésias do Algarve!",
  district: "algarve",
  municipality: "Lagos",
  category: "tours",
  priceFrom: "35",
  whatsapp: "+351 912 345 678",
  email: "reservas@grutas.pt",
  website: "https://grutas.pt",
  description: "Passeios diários de barco com saída da Marina de Lagos.",
};

describe("Business plans and empresas submission rules", () => {
  it("sells the three plans at the yearly and half-yearly prices, with the monthly equivalent", () => {
    expect(EMPRESA_PLAN_IDS).toEqual(["comercio_local", "operador_turistico", "multi_experiencia"]);
    expect(BUSINESS_PLANS.map((p) => ({ id: p.id, ...p.prices, listings: p.listings }))).toEqual([
      { id: "comercio_local", anual: { total: 99, monthly: 8.25 }, semestral: { total: 59, monthly: 9.8 }, listings: 1 },
      { id: "operador_turistico", anual: { total: 199, monthly: 16.5 }, semestral: { total: 119, monthly: 19.8 }, listings: 1 },
      { id: "multi_experiencia", anual: { total: 349, monthly: 29 }, semestral: { total: 199, monthly: 33.15 }, listings: 4 },
    ]);
  });

  it("has a payment link for each of the 6 plan and period combinations", () => {
    const links = Object.values(STRIPE_PLAN_LINKS).flatMap((byPeriod) => [byPeriod.anual, byPeriod.semestral]);
    expect(links).toHaveLength(6);
    expect(links.every((link) => link.length > 0)).toBe(true);
  });

  it("offers the first 20 Comércio Local annual founders 18 months for 99€, effectively 5,50€/month", () => {
    expect(COMERCIO_LAUNCH_SPOTS).toBe(20);
    expect(COMERCIO_ANNUAL_BONUS_MONTHS).toBe(6);
    expect(getListingMonths("comercio_local", "anual")).toBe(18);
    expect(getEffectiveMonthlyPrice("comercio_local", "anual")).toBe(5.5);
    expect(getEffectiveMonthlyPrice("comercio_local", "semestral")).toBe(9.8);
    expect(getEffectiveMonthlyPrice("operador_turistico", "anual")).toBe(16.5);
  });

  it("never writes a founder code, including when an old caller still sends one", () => {
    const legacyForm = { ...VALID_FORM, founderCode: "FUNDADOR2026" } as EmpresaFormValues;
    expect(buildEmpresaInsertPayload(legacyForm).codigo_fundador).toBeNull();
    expect(buildEmpresaInsertPayload(VALID_FORM).estado).toBe("pendente");
  });

  it("generates a normalized URL-safe slug from Portuguese business names", () => {
    expect(generateEmpresaSlug("Passeio às Grutas & Falésias do Algarve!")).toBe(
      "passeio-as-grutas-falesias-do-algarve",
    );
    expect(generateEmpresaSlug("  Prova de Vinhos — São João  ")).toBe("prova-de-vinhos-sao-joao");
    expect(generateEmpresaSlug("!!!")).toBe("empresa");
  });

  it("builds an insert payload with origem='organica', estado='pendente', slug and chosen plan", () => {
    const payload = buildEmpresaInsertPayload(VALID_FORM);
    expect(payload).toEqual({
      nome: "Passeio às Grutas & Falésias do Algarve!",
      slug: "passeio-as-grutas-falesias-do-algarve",
      area: "turismo",
      categoria: "tours",
      distrito: "algarve",
      concelho: "Lagos",
      whatsapp: "+351 912 345 678",
      email: "reservas@grutas.pt",
      website: "https://grutas.pt",
      descricao: "Passeios diários de barco com saída da Marina de Lagos.",
      plano: "operador_turistico",
      origem: "organica",
      estado: "pendente",
      periodo: "anual",
      codigo_fundador: null,
    });
  });

  it.each(["comercio_local", "operador_turistico", "multi_experiencia"] as const)(
    "saves the selected plano='%s' without translating it",
    (plan) => {
      expect(buildEmpresaInsertPayload({ ...VALID_FORM, plan }).plano).toBe(plan);
    },
  );

  it("ranks every paying plan equally (fair rotation) and the old free plan last", () => {
    expect(getEmpresaPlanPriority("comercio_local")).toBe(getEmpresaPlanPriority("multi_experiencia"));
    expect(getEmpresaPlanPriority("operador_turistico")).toBeLessThan(getEmpresaPlanPriority("gratuito"));
  });

  it("keeps contact features for every paying plan, old or new", () => {
    expect(hasProfessionalFeatures("gratuito")).toBe(false);
    for (const plan of ["profissional", "destaque", ...EMPRESA_PLAN_IDS]) {
      expect(hasProfessionalFeatures(plan)).toBe(true);
    }
  });

  it("falls back to the old columns and plan values when the database update is missing", async () => {
    const insertMock = vi
      .fn()
      .mockResolvedValueOnce({ error: { code: "PGRST204", message: "column periodo not found" } })
      .mockResolvedValueOnce({ error: null });
    const fakeClient = { from: vi.fn().mockReturnValue({ insert: insertMock }) } as unknown as SupabaseClient;
    const result = await submitEmpresa(fakeClient, { ...VALID_FORM, plan: "multi_experiencia" });
    expect(result).toMatchObject({ ok: true, legacy: true });
    const second = insertMock.mock.calls[1]?.[0] as Record<string, unknown>;
    expect(second["plano"]).toBe("destaque");
    expect(second["estado"]).toBe("pendente");
    expect(second).not.toHaveProperty("periodo");
    expect(toLegacyPayload(buildEmpresaInsertPayload(VALID_FORM)).plano).toBe("profissional");
  });

  it("validates empty, negative, non-numeric, email and website inputs", () => {
    expect(validateEmpresaForm(VALID_FORM, "pt")).toBeNull();
    expect(validateEmpresaForm({ ...VALID_FORM, priceFrom: "0" }, "pt")).toBeNull();
    expect(validateEmpresaForm({ ...VALID_FORM, name: "   " }, "pt")).not.toBeNull();
    expect(validateEmpresaForm({ ...VALID_FORM, priceFrom: "-5" }, "pt")).not.toBeNull();
    expect(validateEmpresaForm({ ...VALID_FORM, priceFrom: "abc" }, "pt")).not.toBeNull();
    expect(validateEmpresaForm({ ...VALID_FORM, email: "invalido" }, "pt")).not.toBeNull();
    expect(validateEmpresaForm({ ...VALID_FORM, website: "grutas.pt" }, "pt")).not.toBeNull();
  });

  it("keeps area limited to turismo or comercio_local and defaults it from the category", () => {
    expect(getDefaultAreaForCategory("tours")).toBe("turismo");
    expect(getDefaultAreaForCategory("gastronomy")).toBe("turismo");
    expect(getDefaultAreaForCategory("gardens")).toBe("turismo");
    expect(getDefaultAreaForCategory("markets")).toBe("comercio_local");

    const commercePayload = buildEmpresaInsertPayload({ ...VALID_FORM, area: "comercio_local" });
    expect(commercePayload.area).toBe("comercio_local");
    expect(commercePayload.distrito).toBe("algarve");

    const tourismPayload = buildEmpresaInsertPayload(VALID_FORM);
    expect(tourismPayload.area).toBe("turismo");
  });

  it("rejects an area that is neither turismo nor comercio_local", () => {
    expect(
      validateEmpresaForm({ ...VALID_FORM, area: "lisboa" as unknown as EmpresaAreaId }, "pt"),
    ).not.toBeNull();
    expect(validateEmpresaForm({ ...VALID_FORM, area: "comercio_local" }, "pt")).toBeNull();
  });

  it("inserts into the 'empresas' table and retries with a unique slug on 23505 conflict", async () => {
    const insertMock = vi
      .fn()
      .mockResolvedValueOnce({ error: { code: "23505", message: "duplicate key" } })
      .mockResolvedValueOnce({ error: null });
    const fromMock = vi.fn().mockReturnValue({ insert: insertMock });
    const fakeClient = { from: fromMock } as unknown as SupabaseClient;

    const result = await submitEmpresa(fakeClient, VALID_FORM);

    expect(fromMock).toHaveBeenCalledWith("empresas");
    expect(insertMock).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.slug).toMatch(/^passeio-as-grutas-falesias-do-algarve-[a-z0-9]{4}$/);
      expect(result.data.origem).toBe("organica");
      expect(result.data.estado).toBe("pendente");
      expect(result.data.plano).toBe("operador_turistico");
    }
  });

  it("returns not_configured when Supabase client is unavailable", async () => {
    const result = await submitEmpresa(null, VALID_FORM);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("not_configured");
    }
  });
});