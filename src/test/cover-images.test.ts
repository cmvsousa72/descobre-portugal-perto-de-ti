import { describe, expect, it } from "vitest";
import { PLACES } from "@/data/places";
import { mapComercioLocalToPlace, type ComercioLocalRow } from "@/lib/comercio-local";
import { coverSources, getCoverIconKey, ownPhoto } from "@/lib/place-cover";
import { mergeDuplicatePlaces } from "@/lib/place-meta";
import { normalizePontoRow } from "@/lib/pontos-interesse";
import { mapRecursoTuristicoToPlace } from "@/lib/recursos-turisticos";

function ponto(raw: Record<string, unknown>) {
  return mapRecursoTuristicoToPlace(
    normalizePontoRow({ distrito: "Braga", concelho: "Guimarães", latitude: 41.44, longitude: -8.29, ...raw })!,
  );
}

const COMERCIO: ComercioLocalRow = {
  slug: "tasca-do-ze", nome: "Tasca do Zé", tipo: "restaurante", distrito: "porto", concelho: "Porto", morada: null,
  latitude: 41.15, longitude: -8.61, descricao_pt: null, descricao_en: null, website: null, fonte: null, foto_capa: null,
};

describe("cover photos", () => {
  it("has no Unsplash photo anywhere in the guide", () => {
    expect(PLACES.filter((place) => place.image.includes("unsplash"))).toEqual([]);
  });

  it("shows only the photo the view gives for a point of interest", () => {
    const url = "https://upload.wikimedia.org/wikipedia/commons/a/ab/Castelo.jpg";
    expect(ponto({ origem_tabela: "monumento", categoria: "castelos", nome: "Castelo", slug: "castelo", imagem_url: url }).image).toBe(url);
    expect(ponto({ origem_tabela: "monumento", categoria: "castelos", nome: "Castelo", slug: "castelo", imagem_url: null }).image).toBe("");
    expect(ponto({ origem_tabela: "recurso", categoria: "praias", nome: "Praia", slug: "praia", imagem_url: "" }).image).toBe("");
  });

  it("never shows an Unsplash photo, even when a record carries one", () => {
    expect(ownPhoto("https://images.unsplash.com/photo-1-a?w=800")).toBe("");
    expect(ownPhoto("https://fotos.pt/a.jpg")).toBe("https://fotos.pt/a.jpg");
    expect(ownPhoto(null)).toBe("");
    expect(ponto({ origem_tabela: "recurso", categoria: "museus", nome: "Museu", slug: "museu", imagem_url: "https://images.unsplash.com/photo-1-a" }).image).toBe("");
  });

  it("gives a local business with no photo no photo at all, and keeps its own when it has one", () => {
    expect(mapComercioLocalToPlace(COMERCIO)?.image).toBe("");
    expect(mapComercioLocalToPlace({ ...COMERCIO, foto_capa: "https://exemplo.pt/foto.jpg" })?.image).toBe("https://exemplo.pt/foto.jpg");
  });

  it("picks the icon of the category, or of the kind of monument", () => {
    const icon = (categoria: string, origem = "recurso") =>
      getCoverIconKey(ponto({ origem_tabela: origem, categoria, nome: "X", slug: "x" }));
    for (const categoria of [
      "museus", "miradouros", "praias", "jardins", "passadicos", "mercados_feiras", "parques_infantis",
      "quintas_pedagogicas", "zoos_aquarios", "parques_tematicos", "parques_aquaticos",
    ]) {
      expect(icon(categoria, categoria === "miradouros" ? "miradouro" : "recurso"), categoria).toBe(categoria);
    }
    for (const kind of ["castelos", "mosteiros_igrejas", "fortalezas", "sitios_arqueologicos", "palacios"]) {
      expect(icon(kind, "monumento"), kind).toBe(kind);
    }
    expect(getCoverIconKey(mapComercioLocalToPlace(COMERCIO)!)).toBe("comercio_local");
    expect(getCoverIconKey({ id: "empresa:x", category: "tours" })).toBe("comercio_local");
  });

  it("asks Wikimedia for a size it serves, then tries the address as saved", () => {
    const saved = "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Ba%C3%ADa.jpg?utm_source=pt.wikipedia.org";
    expect(coverSources(saved, 960)).toEqual([
      "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Ba%C3%ADa.jpg/960px-Ba%C3%ADa.jpg",
      saved,
    ]);
    expect(coverSources("https://upload.wikimedia.org/wikipedia/commons/b/bb/Forte.jpg", 1280)[0]).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Forte.jpg/1280px-Forte.jpg",
    );
    expect(coverSources("https://thumb.wikimedia.org/wikipedia/commons/thumb/9/92/Elvas.jpg/1280px-Elvas.jpg?x=1", 960)[0]).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/92/Elvas.jpg/960px-Elvas.jpg",
    );
    expect(coverSources("https://fotos.pt/a.jpg", 960)).toEqual(["https://fotos.pt/a.jpg"]);
    expect(coverSources("", 960)).toEqual([]);
  });

  it("lets a guide place without a photo take the photo of its duplicate in the view", () => {
    const guide = PLACES[0]!;
    const twin = { ...guide, id: "recurso:x", image: "https://fotos.pt/x.jpg" };
    expect(mergeDuplicatePlaces([guide, twin])[0]?.image).toBe("https://fotos.pt/x.jpg");
  });
});
