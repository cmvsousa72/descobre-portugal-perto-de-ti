import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  BUSINESS_PLANS,
  buildEmpresaInsertPayload,
  generateEmpresaSlug,
  submitEmpresa,
  validateEmpresaForm,
  type EmpresaFormValues,
} from "@/lib/empresas";

const VALID_FORM: EmpresaFormValues = {
  plan: "destaque",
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
  it("defines the 3 requested plans with exact prices and photo limits", () => {
    expect(BUSINESS_PLANS.map((p) => ({ id: p.id, price: p.priceEuro, photos: p.maxPhotos }))).toEqual([
      { id: "base", price: 0, photos: 1 },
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
      distrito: "algarve",
      concelho: "Lagos",
      categoria: "tours",
      preco_inicial: 35,
      whatsapp: "+351 912 345 678",
      email: "reservas@grutas.pt",
      website: "https://grutas.pt",
      descricao: "Passeios diários de barco com saída da Marina de Lagos.",
      plano: "destaque",
      origem: "organica",
      estado: "pendente",
    });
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