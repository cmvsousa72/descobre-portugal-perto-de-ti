import { describe, expect, it } from "vitest";
import covers from "@/data/recurso-covers.json";
import { PLACES } from "@/data/places";
import { mapComercioLocalToPlace, type ComercioLocalRow } from "@/lib/comercio-local";
import { assignCovers, getAlternateCover, getRecursoCover, getComercioCover } from "@/lib/recurso-covers";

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

  it("never shows the same photo twice in the visible grid while its bank has photos left", () => {
    const cards = Array.from({ length: 12 }, (_, index) => ({ id: index, image: getRecursoCover(`museu-${index}`, "museus") }));
    const grid = assignCovers(cards);
    expect(new Set(grid.map((card) => card.image)).size).toBe(12);
    expect(grid.map((card) => card.id)).toEqual(cards.map((card) => card.id));
    // Appending the next page never changes the cards already on screen.
    const more = assignCovers([...cards, { id: 99, image: cards[0]!.image }]);
    expect(more.slice(0, 12)).toEqual(grid);
    const own = [{ image: "https://exemplo.pt/a.jpg" }, { image: "https://exemplo.pt/a.jpg" }];
    expect(assignCovers(own)).toEqual(own);
  });

  it("keeps at least 15 photos for each leisure category and each kind of viewpoint and monument", () => {
    const banks: Record<string, string[]> = covers.fallback;
    const names = [
      "zoos_aquarios", "parques_tematicos", "parques_aquaticos", "parques_infantis", "quintas_pedagogicas",
      "miradouros:costeiro_mar", "miradouros:serra_montanha", "miradouros:rio_vale", "miradouros:urbano_historico",
      "miradouros:ilha_vulcanico", "monumentos:castelos", "monumentos:palacios", "monumentos:mosteiros_igrejas",
      "monumentos:fortalezas", "monumentos:sitios_arqueologicos",
    ];
    for (const name of names) expect(banks[name]?.length ?? 0, name).toBeGreaterThanOrEqual(15);
    const all = Object.values(banks).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it("picks a viewpoint's or monument's photo from the bank of its own kind", () => {
    const banks: Record<string, string[]> = covers.fallback;
    for (let index = 0; index < 40; index += 1) {
      const mountain = getRecursoCover(`miradouro-${index}`, "miradouros", "serra_montanha");
      expect(banks["miradouros:serra_montanha"]!.some((id) => mountain.includes(id))).toBe(true);
      const site = getRecursoCover(`sitio-${index}`, "monumentos", "sitios_arqueologicos");
      expect(banks["monumentos:sitios_arqueologicos"]!.some((id) => site.includes(id))).toBe(true);
    }
    expect(getRecursoCover("x", "praias")).toContain("auto=format&fit=crop&w=800&q=75");
  });

  it("offers another photo of the same bank when one fails to load", () => {
    const photo = getRecursoCover("zoo-x", "zoos_aquarios");
    const other = getAlternateCover(photo);
    expect(other).not.toBe(photo);
    expect(covers.fallback.zoos_aquarios.some((id) => other.includes(id))).toBe(true);
    expect(getAlternateCover("https://exemplo.pt/a.jpg")).toBe("");
  });
});
