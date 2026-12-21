import { describe, expect, it } from "vitest";
import { getPlaceTheme } from "@/data/places";
import { getPriceBadge } from "@/lib/place-meta";
import { mergePontos, normalizePontoRow } from "@/lib/pontos-interesse";
import { mapRecursoTuristicoToPlace } from "@/lib/recursos-turisticos";

function toPlace(raw: Record<string, unknown>) {
  const row = normalizePontoRow(raw);
  return row ? mapRecursoTuristicoToPlace(row) : null;
}

describe("unified points of interest view", () => {
  it("lists a monument under Cultura with its own page id", () => {
    const place = toPlace({
      tipo: "monumento",
      categoria: "castelo",
      slug: "castelo-de-guimaraes",
      nome: "Castelo de Guimarães",
      distrito: "Braga",
      concelho: "Guimarães",
      latitude: "41.4479",
      longitude: "-8.2902",
    });
    expect(place?.id).toBe("monumento:castelo-de-guimaraes");
    expect(place && getPlaceTheme(place)).toBe("cultura");
    expect(place?.image).toBe("");
  });

  it("lists a viewpoint under Natureza as free access, even without slug or district columns", () => {
    const place = toPlace({
      origem: "miradouros",
      nome: "Miradouro de São Leonardo de Galafura",
      concelho: "Peso da Régua",
      lat: 41.1806,
      lng: -7.7233,
    });
    expect(place?.id).toBe("miradouro:miradouro-de-sao-leonardo-de-galafura-peso-da-regua");
    expect(place?.district).toBe("vila_real");
    expect(place && getPlaceTheme(place)).toBe("natureza");
    expect(place && getPriceBadge(place, "pt").text).toBe("ACESSO LIVRE");
  });

  it("keeps an inventory row from the view on its existing page id", () => {
    const place = toPlace({
      tipo: "recurso",
      categoria: "museus",
      slug: "museu-do-abade-de-bacal",
      nome: "Museu do Abade de Baçal",
      distrito: "braganca",
      concelho: "Bragança",
      latitude: 41.8061,
      longitude: -6.7567,
    });
    expect(place?.id).toBe("recurso:museu-do-abade-de-bacal");
  });

  it("keeps the translated names and descriptions from the unified view", () => {
    const place = toPlace({
      tipo: "recurso",
      categoria: "museus",
      slug: "museu-traduzido",
      nome: "Museu Português",
      nome_en: "Portuguese Museum",
      nome_fr: "Musée portugais",
      descricao: "Descrição portuguesa",
      descricao_en: "English description",
      descricao_fr: "Description française",
      distrito: "porto",
      concelho: "Porto",
      latitude: 41.1,
      longitude: -8.6,
    });
    expect(place?.inventory).toMatchObject({
      nome_en: "Portuguese Museum",
      nome_fr: "Musée portugais",
      descricao_en: "English description",
      descricao_fr: "Description française",
    });
    expect(place?.name.en).toBe("Portuguese Museum");
    expect(place?.name.fr).toBe("Musée portugais");
    expect(place?.description.en).toBe("English description");
    expect(place?.description.fr).toBe("Description française");
  });

  it("drops rows that are closed or cannot be placed", () => {
    const base = { tipo: "monumento", nome: "Torre", concelho: "Braga", latitude: 41.5, longitude: -8.4 };
    expect(toPlace({ ...base, estado: "encerrado" })).toBeNull();
    expect(toPlace({ ...base, latitude: null })).toBeNull();
    expect(toPlace({ ...base, tipo: "restaurante" })).toBeNull();
  });

  it("counts every point of the view once, keeping the full facts of inventory rows", () => {
    const museum = toPlace({ categoria: "museus", slug: "m", nome: "Museu", distrito: "porto", concelho: "Porto", latitude: 41.1, longitude: -8.6, horarios: "10:00-18:00" })!;
    const sameFromView = { ...museum, schedule: { pt: "", en: "" } };
    const castle = toPlace({ tipo: "monumento", slug: "c", nome: "Castelo", distrito: "porto", concelho: "Porto", latitude: 41.1, longitude: -8.6 })!;
    const merged = mergePontos([museum], [sameFromView, castle]);
    expect(merged.map((place) => place.id)).toEqual(["recurso:m", "monumento:c"]);
    expect(merged[0]?.schedule.pt).toBe("10:00-18:00");
  });
});
