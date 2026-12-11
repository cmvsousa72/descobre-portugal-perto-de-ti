import { describe, expect, it } from "vitest";
import covers from "@/data/recurso-covers.json";
import { PLACES } from "@/data/places";
import { mapComercioLocalToPlace, type ComercioLocalRow } from "@/lib/comercio-local";
import { getComercioCover, getRecursoCover, spreadCovers } from "@/lib/recurso-covers";

describe("cover photos", () => {
  it("never repeats a photo across the guide places and the inventory resources", () => {
    const all = [
      ...PLACES.map((place) => place.image),
      ...Object.keys(covers.covers).map((slug) => getRecursoCover(slug, "museus")),
    ];
    expect(new Set(all).size).toBe(all.length);
    expect(all.every((url) => url.startsWith("https://images.unsplash.com/photo-"))).toBe(true);
  });

  it("gives a resource without a reviewed photo a stable photo from its own category", () => {
    const first = getRecursoCover("recurso-novo-sem-foto", "passadicos");
    expect(first).toBe(getRecursoCover("recurso-novo-sem-foto", "passadicos"));
    expect(covers.fallback.passadicos.some((id) => first.includes(id))).toBe(true);
    expect(getRecursoCover("recurso-novo-sem-foto", "categoria_desconhecida")).toBe("");
  });
  it("keeps a bank of at least 10 different photos for each category", () => {
    for (const category of ["museus", "jardins", "praias", "passadicos", "mercados_feiras", "monumentos", "miradouros", "comercio"] as const) {
      const bank = covers.fallback[category];
      expect(new Set(bank).size, category).toBe(bank.length);
      expect(bank.length, category).toBeGreaterThanOrEqual(10);
    }
  });

  it("gives every listing the same photo each time, chosen by its slug", () => {
    expect(getRecursoCover("praia-da-rocha", "praias")).toBe(getRecursoCover("praia-da-rocha", "praias"));
    const used = new Set(Array.from({ length: 60 }, (_, index) => getRecursoCover(`praia-${index}`, "praias")));
    expect(used.size).toBeGreaterThan(5);
  });

  it("shows a food or café photo on a local business with no photo, and keeps its own photo when it has one", () => {
    const row: ComercioLocalRow = {
      slug: "tasca-do-ze", nome: "Tasca do Zé", tipo: "restaurante", distrito: "porto", concelho: "Porto", morada: null,
      latitude: 41.15, longitude: -8.61, descricao_pt: null, descricao_en: null, website: null, fonte: null, foto_capa: null,
    };
    const image = mapComercioLocalToPlace(row)?.image ?? "";
    expect(covers.fallback.comercio.some((id) => image.includes(id))).toBe(true);
    expect(mapComercioLocalToPlace({ ...row, foto_capa: "https://exemplo.pt/foto.jpg" })?.image).toBe("https://exemplo.pt/foto.jpg");
    expect(covers.fallback.comercio_lojas.some((id) => getComercioCover("olaria-x", "artesanato").includes(id))).toBe(true);
  });

  it("never shows the same photo on neighbouring cards", () => {
    const cards = Array.from({ length: 300 }, (_, index) => ({ id: index, image: getRecursoCover(`museu-${index}`, "museus") }));
    const spread = spreadCovers(cards);
    spread.forEach((card, index) => {
      for (const other of spread.slice(Math.max(0, index - 3), index)) expect(other.image).not.toBe(card.image);
    });
    expect(spread.map((card) => card.id)).toEqual(cards.map((card) => card.id));
    const own = [{ image: "https://exemplo.pt/a.jpg" }, { image: "https://exemplo.pt/a.jpg" }];
    expect(spreadCovers(own)).toEqual(own);
  });
});
