import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  BUSINESS_PLANS,
  EMPRESA_PLAN_IDS,
  buildEmpresaInsertPayload,
  generateEmpresaSlug,
  getDefaultAreaForCategory,
  getEmpresaPlanPriority,
  hasProfessionalFeatures,
  submitEmpresa,
  validateEmpresaForm,
  type EmpresaAreaId,
  type EmpresaFormValues,
} from "@/lib/empresas";

const VALID_FORM: EmpresaFormValues = {
  plan: "destaque",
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
  it("uses the exact Supabase plan values with the requested prices and photo limits", () => {
    expect(EMPRESA_PLAN_IDS).toEqual(["gratuito", "profissional", "destaque"]);
    expect(BUSINESS_PLANS.map((p) => ({ id: p.id, price: p.priceEuro, photos: p.maxPhotos }))).toEqual([
      { id: "gratuito", price: 0, photos: 1 },
      { id: "profissional", price: 39, photos: 6 },
      { id: "destaque", price: 79, photos: 15 },
    ]);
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
      plano: "destaque",
      origem: "organica",
      estado: "pendente",
    });
  });

  it.each(["gratuito", "profissional", "destaque"] as const)(
    "saves the selected plano='%s' without translating it",
    (plan) => {
      expect(buildEmpresaInsertPayload({ ...VALID_FORM, plan }).plano).toBe(plan);
    },
  );

  it("orders destaque first, profissional second and gratuito last", () => {
    expect(getEmpresaPlanPriority("destaque")).toBeLessThan(getEmpresaPlanPriority("profissional"));
    expect(getEmpresaPlanPriority("profissional")).toBeLessThan(getEmpresaPlanPriority("gratuito"));
  });

  it("enables professional contact features only for profissional and destaque", () => {
    expect(hasProfessionalFeatures("gratuito")).toBe(false);
    expect(hasProfessionalFeatures("profissional")).toBe(true);
    expect(hasProfessionalFeatures("destaque")).toBe(true);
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
      expect(result.data.plano).toBe("destaque");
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