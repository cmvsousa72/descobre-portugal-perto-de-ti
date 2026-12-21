import { getPlaceTheme } from "@/data/places";
import { getPriceBadge } from "@/lib/place-meta";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { getMapFrameForDistrict, NATIONAL_DISTRICTS, RECURSO_CATEGORIES } from "@/data/distritos";
import { getMunicipalityCoords } from "@/lib/concelhos";
import { FILTER_CATEGORIES, getCategoryLabel, PLACES } from "@/data/places";
import { DEFAULT_FILTERS, filterPlaces, getMunicipalitiesForDistrict } from "@/lib/places-filter";

const { from, result } = vi.hoisted(() => ({ from: vi.fn(), result: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { from } }));

import {
  fetchRecursosTuristicos,
  formatRecursoPrice,
  getRecursoFacts,
  getRecursoLocalizedText,
  normalizeRecursoRow,
  mapRecursoTuristicoToPlace,
  RECURSO_TURISTICO_FIELDS,
  type RecursoTuristicoRow,
} from "@/lib/recursos-turisticos";

// Unit-test fixture only: never inserted or displayed by the application.
const row: RecursoTuristicoRow = {
  id: "fixture", slug: "jardim-do-morro", nome: "Jardim do Morro", categoria: "jardins",
  distrito: "porto", concelho: "Vila Nova de Gaia", freguesia: null, morada: null,
  latitude: 41.138, longitude: -8.609, descricao: null, horarios: null,
  preco_entrada: 0, periodicidade: null, dias_semana: [0, 1, 2, 3, 4, 5, 6],
  extensao_km: null, duracao_estimada: 60, dificuldade: null, acessibilidade: null,
  estacionamento: null, contactos: null, website: null, fonte_oficial: null,
  estado_funcionamento: "pendente_confirmacao", verificado: false, created_at: "2026-12-07T00:00:00Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  const builder = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(), returns: result,
  };
  from.mockReturnValue(builder);
});

describe("National tourism inventory", () => {
  it("covers the 18 mainland districts, Madeira and Açores with 308 unique municipalities", () => {
    expect(NATIONAL_DISTRICTS).toHaveLength(20);
    const municipalities = NATIONAL_DISTRICTS.flatMap((district) => [...district.municipalities]);
    expect(municipalities).toHaveLength(308);
    expect(new Set(municipalities).size).toBe(308);
    expect(getMunicipalitiesForDistrict("madeira")).toHaveLength(11);
    expect(getMunicipalitiesForDistrict("madeira")).toContain("Porto Santo");
    expect(getMunicipalitiesForDistrict("acores")).toHaveLength(19);
    for (const name of municipalities) expect(getMunicipalityCoords(name), name).not.toBeNull();
    expect(getMunicipalitiesForDistrict("faro")).toHaveLength(16);
    expect(getMunicipalitiesForDistrict("lisboa")).not.toContain("Setúbal");
    expect(getMunicipalitiesForDistrict("setubal")).toContain("Setúbal");
  });

  it("supports the four original inventory categories, the six family ones, monuments and viewpoints", () => {
    expect(RECURSO_CATEGORIES.map((category) => category.id)).toEqual([
      "passadicos", "museus", "jardins", "mercados_feiras",
      "parques_tematicos", "zoos_aquarios", "parques_aquaticos", "praias", "parques_infantis", "quintas_pedagogicas",
      "monumentos", "miradouros",
    ]);
    for (const category of RECURSO_CATEGORIES) {
      const place = mapRecursoTuristicoToPlace({ ...row, categoria: category.id });
      expect(filterPlaces([place], { ...DEFAULT_FILTERS, theme: getPlaceTheme(place) })).toEqual([place]);
    }
    const themeOf = (categoria: (typeof RECURSO_CATEGORIES)[number]["id"]) =>
      getPlaceTheme(mapRecursoTuristicoToPlace({ ...row, categoria }));
    expect(themeOf("museus")).toBe("cultura");
    expect(themeOf("passadicos")).toBe("natureza");
    expect(themeOf("jardins")).toBe("natureza");
    expect(themeOf("mercados_feiras")).toBe("mercados");
  });

  it("filters a resource by its national district and dynamic municipality", () => {
    const place = mapRecursoTuristicoToPlace(row);
    expect(filterPlaces([place], { ...DEFAULT_FILTERS, district: "porto", municipality: "Vila Nova de Gaia" })).toHaveLength(1);
    expect(filterPlaces([place], { ...DEFAULT_FILTERS, district: "braga" })).toHaveLength(0);
    expect(filterPlaces([place], { ...DEFAULT_FILTERS, municipality: "Matosinhos" })).toHaveLength(0);
  });

  it("preserves coordinates, numeric visit minutes and municipality for 4h–5h itineraries", () => {
    expect(RECURSO_TURISTICO_FIELDS).toEqual(expect.arrayContaining([
      "latitude", "longitude", "duracao_estimada", "concelho",
    ]));
    const place = mapRecursoTuristicoToPlace(row);
    expect(place.inventory).toMatchObject({ latitude: 41.138, longitude: -8.609, duracao_estimada: 60, concelho: "Vila Nova de Gaia" });
    expect(place.lat).toBe(41.138);
    expect(place.lng).toBe(-8.609);
  });

  it("does not classify an unknown entry price as free", () => {
    const place = mapRecursoTuristicoToPlace({ ...row, categoria: "museus", preco_entrada: null });
    expect(place.type).toBe("unknown");
    expect(filterPlaces([place], { ...DEFAULT_FILTERS, intent: "free" })).toHaveLength(0);
    expect(getPriceBadge(place, "pt").text).toBe("Preço sob consulta");
    expect(place.priceFrom).toBeUndefined();
  });

  it("keeps legacy free places accessible through canonical districts and preserves featured priority", () => {
    const resource = mapRecursoTuristicoToPlace(row);
    const all = filterPlaces([...PLACES, resource], DEFAULT_FILTERS);
    expect(all).toHaveLength(PLACES.length + 1);
    expect(all[0]?.featured).toBe(true);
    const faro = filterPlaces(PLACES, { ...DEFAULT_FILTERS, district: "faro" });
    expect(faro.length).toBeGreaterThan(0);
    expect(faro.every((place) => place.district === "algarve")).toBe(true);
    const portalegre = filterPlaces(PLACES, { ...DEFAULT_FILTERS, district: "portalegre" });
    expect(portalegre.map((place) => place.id)).toContain("passadicos-do-alamal");
  });

  it("fetches all pages rather than silently truncating the national inventory", async () => {
    result.mockResolvedValueOnce({ data: Array.from({ length: 5000 }, () => row), error: null });
    result.mockResolvedValueOnce({ data: [row], error: null });
    result.mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchRecursosTuristicos()).toHaveLength(5001);
    expect(from).toHaveBeenCalledTimes(3);
    expect(from).toHaveBeenCalledWith("recursos_turisticos");
    const builder = from.mock.results[0]?.value;
    expect(builder.range).toHaveBeenNthCalledWith(1, 0, 4999);
    expect(builder.range).toHaveBeenNthCalledWith(2, 5000, 9999);
    expect(builder.range).toHaveBeenNthCalledWith(3, 5001, 10000);
  });

  it("continues when Supabase caps the requested 5000 rows at 1000", async () => {
    result.mockResolvedValueOnce({ data: Array.from({ length: 1000 }, () => row), error: null });
    result.mockResolvedValueOnce({ data: [row], error: null });
    result.mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchRecursosTuristicos()).toHaveLength(1001);
    const builder = from.mock.results[0]?.value;
    expect(builder.range).toHaveBeenNthCalledWith(1, 0, 4999);
    expect(builder.range).toHaveBeenNthCalledWith(2, 1000, 5999);
    expect(builder.range).toHaveBeenNthCalledWith(3, 1001, 6000);
  });

  it("keeps the existing catalogue available before the new table is created", async () => {
    result.mockResolvedValueOnce({ data: null, error: { code: "PGRST205" } });
    expect(await fetchRecursosTuristicos()).toEqual([]);
    expect(filterPlaces(PLACES, DEFAULT_FILTERS)).toHaveLength(PLACES.length);
  });

  it("never requests closed resources", async () => {
    result.mockResolvedValueOnce({ data: [row], error: null });
    result.mockResolvedValueOnce({ data: [], error: null });
    await fetchRecursosTuristicos();
    const builder = from.mock.results[0]?.value;
    expect(builder.eq).toHaveBeenCalledWith("estado_funcionamento", "ativo");
  });

  it("maps every requested column from the table", () => {
    for (const field of [
      "id", "slug", "nome", "categoria", "distrito", "concelho", "freguesia", "morada", "latitude",
      "longitude", "descricao", "horarios", "preco_entrada", "periodicidade", "dias_semana",
      "extensao_km", "duracao_estimada", "dificuldade", "acessibilidade", "estacionamento",
      "contactos", "website", "fonte_oficial", "estado_funcionamento", "verificado",
    ]) {
      expect(RECURSO_TURISTICO_FIELDS).toContain(field);
    }
  });

  it("accepts numeric text and accented district names, and drops rows without coordinates", () => {
    const normalized = normalizeRecursoRow({
      ...row, distrito: "Viana do Castelo", latitude: "41.69", longitude: "-8.83",
      preco_entrada: "2.5", duracao_estimada: "90",
    });
    expect(normalized).toMatchObject({
      distrito: "viana_do_castelo", latitude: 41.69, longitude: -8.83, preco_entrada: 2.5, duracao_estimada: 90,
    });
    expect(normalizeRecursoRow({ ...row, latitude: null })).toBeNull();
    expect(normalizeRecursoRow({ ...row, categoria: "hoteis" })).toBeNull();
  });

  it("uses the requested translation and falls back to Portuguese when it is missing", () => {
    const translated = {
      ...row,
      descricao: "Descrição em português",
      nome_en: "Morro Garden",
      nome_fr: " ",
      descricao_en: "English description",
      descricao_fr: null,
    };
    expect(getRecursoLocalizedText(translated, "nome", "en")).toBe("Morro Garden");
    expect(getRecursoLocalizedText(translated, "nome", "fr")).toBe("Jardim do Morro");
    expect(getRecursoLocalizedText(translated, "nome", "pt")).toBe("Jardim do Morro");
    expect(getRecursoLocalizedText(translated, "descricao", "en")).toBe("English description");
    expect(getRecursoLocalizedText(translated, "descricao", "fr")).toBe("Descrição em português");
  });

  it("shows free, paid and unknown entry prices distinctly", () => {
    expect(formatRecursoPrice(0, "pt")).toBe("Grátis");
    expect(formatRecursoPrice(2.5, "pt")).toBe("2,50 €");
    expect(formatRecursoPrice(5, "en")).toBe("€5");
    expect(formatRecursoPrice(null, "pt")).toBe("Por confirmar");
  });

  it("lists only the facts the row actually has", () => {
    const facts = getRecursoFacts(
      { ...row, morada: "Avenida da República", periodicidade: "Semanal", dias_semana: [6],
        extensao_km: 1.5, acessibilidade: "Rampas", estacionamento: "Parque público",
        fonte_oficial: "https://www.cm-gaia.pt" },
      "pt",
    );
    const byKey = Object.fromEntries(facts.map((fact) => [fact.key, fact]));
    expect(byKey["morada"]?.value).toBe("Avenida da República, Vila Nova de Gaia");
    expect(byKey["dias"]?.value).toBe("Sáb");
    expect(byKey["extensao"]?.value).toBe("1,5 km");
    expect(byKey["duracao"]?.value).toBe("1h");
    expect(byKey["preco"]?.value).toBe("Grátis");
    expect(byKey["fonte"]?.href).toBe("https://www.cm-gaia.pt");
    expect(byKey["horarios"]).toBeUndefined();
    expect(byKey["contactos"]).toBeUndefined();
  });

  it("names the categories Passadiços & Trilhos and Jardins & Natureza, with one filter each", () => {
    expect(getCategoryLabel("passadicos").pt).toBe("Passadiços & Trilhos");
    expect(getCategoryLabel("jardins").pt).toBe("Jardins & Natureza");
    expect(getCategoryLabel("gardens").pt).toBe("Jardins & Natureza");
    const labels = FILTER_CATEGORIES.map((category) => category.label.pt);
    expect(labels.filter((label) => label === "Jardins & Natureza")).toHaveLength(1);
    expect(labels).toContain("Passadiços & Trilhos");
    expect(labels).not.toContain("Jardins Públicos");
    expect(labels).not.toContain("Praias Fluviais");
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("shows public gardens from the inventory under the Jardins & Natureza filter", () => {
    const garden = mapRecursoTuristicoToPlace({ ...row, categoria: "jardins" });
    const museum = mapRecursoTuristicoToPlace({ ...row, slug: "museu", categoria: "museus" });
    expect(filterPlaces([garden, museum], { ...DEFAULT_FILTERS, theme: "natureza" })).toEqual([garden]);
  });

  it("has no Happening Today / This Weekend filter", () => {
    expect(Object.keys(DEFAULT_FILTERS)).not.toContain("happeningSoonOnly");
  });

  it("lists the operating status among a resource's details", () => {
    const facts = getRecursoFacts({ ...row, estado_funcionamento: "condicionado" }, "pt");
    expect(facts.find((fact) => fact.key === "estado")?.value).toBe("Acesso condicionado");
    expect(getRecursoFacts({ ...row, estado_funcionamento: "ativo" }, "pt").find((fact) => fact.key === "estado")?.value).toBe("Em funcionamento");
  });

  it("reads price, duration and days written as text in the table", () => {
    const free = normalizeRecursoRow({ ...row, preco_entrada: "Grátis (Elevador hidráulico pago à parte)", duracao_estimada: "2h30 – 3h", dias_semana: "Terça a Domingo", website: "passadicosdopaiva.pt" });
    expect(free).toMatchObject({ preco_entrada: 0, duracao_estimada: 165, dias_semana: null, dias_texto: "Terça a Domingo" });
    const place = mapRecursoTuristicoToPlace(free!);
    expect(place.type).toBe("free");
    expect(place.duration.pt).toBe("2h30 – 3h");
    const facts = Object.fromEntries(getRecursoFacts(free!, "pt").map((fact) => [fact.key, fact]));
    expect(facts["preco"]?.value).toBe("Grátis (Elevador hidráulico pago à parte)");
    expect(facts["dias"]?.value).toBe("Terça a Domingo");
    expect(facts["website"]?.href).toBe("https://passadicosdopaiva.pt");

    const paid = normalizeRecursoRow({ ...row, preco_entrada: "3€ (Grátis domingos e feriados até às 14:00)", duracao_estimada: "45 min – 1h15" });
    expect(paid).toMatchObject({ preco_entrada: 3, duracao_estimada: 60 });
    expect(mapRecursoTuristicoToPlace(paid!).type).toBe("paid");
    expect(normalizeRecursoRow({ ...row, preco_entrada: "Sob consulta" })?.preco_entrada).toBeNull();
  });

  it("shows trails, gardens and public fairs without a published price as Acesso Livre, never museums", () => {
    for (const categoria of ["passadicos", "jardins", "mercados_feiras"] as const) {
      const place = mapRecursoTuristicoToPlace({ ...row, categoria, preco_entrada: null });
      expect(getPriceBadge(place, "pt")).toEqual({ text: "ACESSO LIVRE", tone: "free" });
      expect(filterPlaces([place], { ...DEFAULT_FILTERS, intent: "free" })).toEqual([place]);
      expect(getRecursoFacts(place.inventory!, "pt").find((fact) => fact.key === "preco")?.value).toBe("Acesso livre");
    }
    const paid = mapRecursoTuristicoToPlace({ ...row, categoria: "museus", preco_entrada: 5 });
    expect(getPriceBadge(paid, "pt")).toEqual({ text: "Entrada 5 €", tone: "paid" });
    expect(getPriceBadge(mapRecursoTuristicoToPlace({ ...row, preco_entrada: 0 }), "pt").text).toBe("GRÁTIS");
  });

  it("hides accessibility, parking and schedule lines that only say the information is not published", () => {
    const facts = getRecursoFacts(
      {
        ...row,
        horarios: "Horário não publicado pela entidade gestora",
        acessibilidade: "Informação de acessibilidade não publicada pela entidade gestora",
        estacionamento: "Informação de estacionamento não publicada nas fontes consultadas",
      },
      "pt",
    ).map((fact) => fact.key);
    expect(facts).not.toContain("acessibilidade");
    expect(facts).not.toContain("estacionamento");
    expect(facts).not.toContain("horarios");
    const kept = getRecursoFacts({ ...row, acessibilidade: "Rampas", estacionamento: "Parque gratuito" }, "pt");
    expect(kept.find((fact) => fact.key === "acessibilidade")?.value).toBe("Rampas");
    expect(kept.find((fact) => fact.key === "estacionamento")?.value).toBe("Parque gratuito");
  });

  it("places Madeira and Açores rows in their archipelago, with every label kept", () => {
    const funchal = normalizeRecursoRow({
      ...row, slug: "jardim-funchal", distrito: "Região Autónoma da Madeira", concelho: "Funchal",
      latitude: 32.65, longitude: -16.91, acessivel_carrinhos: true, casas_de_banho: true,
    });
    const lagoa = normalizeRecursoRow({
      ...row, slug: "praia-lagoa", distrito: "Açores", concelho: "Lagoa", latitude: 37.75, longitude: -25.54,
    });
    expect(funchal).toMatchObject({ distrito: "madeira", concelho: "Funchal", acessivel_carrinhos: true, casas_de_banho: true });
    expect(lagoa).toMatchObject({ distrito: "acores", concelho: "Lagoa (Açores)" });
    const places = [funchal!, lagoa!].map(mapRecursoTuristicoToPlace);
    expect(filterPlaces(places, { ...DEFAULT_FILTERS, district: "madeira" }).map((p) => p.id)).toEqual([places[0]!.id]);
    expect(filterPlaces(places, { ...DEFAULT_FILTERS, district: "acores", municipality: "Lagoa (Açores)" })).toHaveLength(1);
    expect(filterPlaces(places, { ...DEFAULT_FILTERS, district: "faro" })).toHaveLength(0);
    expect(getMapFrameForDistrict("madeira")).toBe("madeira");
    expect(getMapFrameForDistrict("acores")).toBe("acores");
    expect(getMapFrameForDistrict("porto")).toBeNull();
    expect(getMapFrameForDistrict("all")).toBeNull();
  });
});
