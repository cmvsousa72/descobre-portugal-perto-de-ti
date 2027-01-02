import { describe, expect, it } from "vitest";
import type { Place } from "@/data/place-types";
import { PLACES } from "@/data/places";
import { mapComercioLocalToPlace } from "@/lib/comercio-local";
import {
  FEED_PAGE_SIZE,
  fetchHomeFeedPage,
  fetchNearbyFeed,
  hydratePoints,
  planFeed,
  wordCondition,
  type ComercioWhere,
  type FeedRequest,
  type FeedSource,
  type RowWhere,
} from "@/lib/home-feed";
import { getDiscoveryKind, isFreeAccess, isPartner } from "@/lib/place-meta";
import { DEFAULT_FILTERS, selectDiscoveryKind, selectedDiscoveryKind, type PlaceFilterState } from "@/lib/places-filter";
import { normalizePontoRow } from "@/lib/pontos-interesse";
import {
  mapRecursoTuristicoToPlace,
  parseRecursoPrice,
  PRICE_FREE_PATTERN,
  PRICE_KNOWN_PATTERN,
} from "@/lib/recursos-turisticos";

type Raw = Record<string, unknown>;

const CATEGORIES = ["museus", "jardins", "passadicos", "praias", "mercados_feiras", "zoos_aquarios", "castelos", "miradouros"];
const AREAS = [
  { distrito: "Aveiro", id: "aveiro", concelho: "Arouca", lat: 40.93, lng: -8.25 },
  { distrito: "Braga", id: "braga", concelho: "Guimarães", lat: 41.44, lng: -8.29 },
  { distrito: "Açores", id: "acores", concelho: "Lagoa", lat: 37.74, lng: -25.57 },
];
const PRICES = ["Gratuito", null, "3,00 €", "0", "Grátis (jardins)", "5,00 € (gratuito aos domingos)"];

const VIEW_ROWS: Raw[] = Array.from({ length: 90 }, (_, index) => {
  const area = AREAS[index % AREAS.length]!;
  const categoria = CATEGORIES[index % CATEGORIES.length]!;
  return {
    id: `id-${String(index).padStart(3, "0")}`,
    origem_tabela: categoria === "castelos" ? "monumento" : categoria === "miradouros" ? "miradouro" : "recurso",
    nome: `Local ${String(index).padStart(3, "0")}`,
    slug: `local-${index}`,
    categoria,
    distrito: area.distrito,
    concelho: area.concelho,
    latitude: area.lat + index / 1000,
    longitude: area.lng,
    horarios: "Todos os dias: 10h00–18h00",
    preco_entrada: PRICES[index % PRICES.length],
    descricao: `Descrição ${index}`,
    imagem_url: `https://fotos.pt/local-${index}.jpg`,
  };
});

const COMERCIO: Place[] = Array.from({ length: 30 }, (_, index) => {
  const area = AREAS[index % AREAS.length]!;
  return mapComercioLocalToPlace({
    slug: `loja-${index}`, nome: `Loja ${index}`, tipo: "restaurante", distrito: area.id, concelho: area.concelho,
    morada: null, latitude: area.lat, longitude: area.lng, descricao_pt: null, descricao_en: null, website: null,
    fonte: null, foto_capa: null,
  })!;
});

function place(raw: Raw): Place {
  return mapRecursoTuristicoToPlace(normalizePontoRow(raw)!);
}

function inArea(where: ComercioWhere, district: string, concelho: string): boolean {
  if (where.distritos && !where.distritos.includes(district)) return false;
  return !where.concelhos || where.concelhos.includes(concelho);
}

/** The database conditions applied in memory, by their meaning. */
function matching(where: RowWhere): Raw[] {
  return VIEW_ROWS.filter((raw) => {
    const area = AREAS.find((item) => item.distrito === raw["distrito"])!;
    if (!inArea(where, area.id, String(raw["concelho"]))) return false;
    if (!where.categorias.includes(String(raw["categoria"]))) return false;
    if (where.excludeSlugs?.includes(String(raw["slug"]))) return false;
    return !where.free || isFreeAccess(place(raw));
  });
}

const calls = { viewAllFull: 0, mapRows: 0 };
const source: FeedSource = {
  empresas: async () => [],
  viewPage: async (where, offset, limit) => {
    const rows = matching(where);
    return { rows: rows.slice(offset, offset + limit), count: rows.length };
  },
  viewAll: async (where, light) => {
    if (!light) calls.viewAllFull += 1;
    return matching(where);
  },
  mapRows: async (where) => {
    calls.mapRows += 1;
    return matching(where).map(({ descricao: _d, horarios: _h, imagem_url: _i, ...pin }) => pin);
  },
  recursoRows: async (slugs) =>
    VIEW_ROWS.filter((raw) => slugs.includes(String(raw["slug"]))).map((raw) => ({
      ...raw, estado_funcionamento: "ativo", verificado: true, casas_de_banho: true, imagem_url: "https://fotos.pt/tabela.jpg",
    })),
  recursoRowsAll: async () => [],
  miradouroTipos: async () => Object.fromEntries(VIEW_ROWS.map((raw) => [String(raw["slug"]), "serra_montanha"])),
  comercioSlugs: async (where) =>
    COMERCIO.filter((item) => inArea(where, item.district, item.inventory?.concelho ?? (item.municipality.replace(/ \(.*/, "")))).map((item) => item.id.replace("comercio:", "")),
  comercioBySlugs: async (slugs) => COMERCIO.filter((item) => slugs.includes(item.id.replace("comercio:", ""))),
  comercioAll: async (where) => COMERCIO.filter((item) => inArea(where, item.district, item.municipality.replace(/ \(.*/, ""))),
};

function request(filters: Partial<PlaceFilterState>, extra: Partial<FeedRequest> = {}): FeedRequest {
  return {
    filters: { ...DEFAULT_FILTERS, ...filters }, offset: 0, limit: FEED_PAGE_SIZE, seed: 42, coords: null, now: null,
    all: false, ...extra,
  };
}

async function allPages(filters: Partial<PlaceFilterState>): Promise<{ ids: string[]; total: number; sizes: number[] }> {
  const ids: string[] = [];
  const sizes: number[] = [];
  let total = 0;
  for (let offset = 0; offset === 0 || offset < total; offset += FEED_PAGE_SIZE) {
    const page = await fetchHomeFeedPage(request(filters, { offset }), source);
    total = page.total;
    sizes.push(page.items.length);
    ids.push(...page.items.map((item) => item.id));
  }
  return { ids, total, sizes };
}

describe("home list, 24 at a time", () => {
  it("loads 24 cards first and reports how many match", async () => {
    const page = await fetchHomeFeedPage(request({}), source);
    expect(FEED_PAGE_SIZE).toBe(24);
    expect(page.items).toHaveLength(24);
    expect(page.total).toBe(VIEW_ROWS.length + COMERCIO.length);
  });

  it("lists only database records, never the sample places written in the code", async () => {
    const sampleIds = new Set(PLACES.map((item) => item.id));
    const full = await fetchHomeFeedPage(request({}, { all: true }), source);
    expect(full.items.length).toBe(VIEW_ROWS.length + COMERCIO.length);
    expect(full.items.filter((item) => sampleIds.has(item.id))).toEqual([]);
    const first = await fetchHomeFeedPage(request({}), source);
    expect(first.items.filter((item) => sampleIds.has(item.id))).toEqual([]);
  });

  it("does not read every row to show a page", async () => {
    calls.viewAllFull = 0;
    await fetchHomeFeedPage(request({ district: "aveiro", theme: "cultura", intent: "free" }), source);
    expect(calls.viewAllFull).toBe(0);
  });

  const cases: Array<[string, Partial<PlaceFilterState>]> = [
    ["no filters", {}],
    ["district", { district: "aveiro" }],
    ["category", { theme: "cultura" }],
    ["free", { intent: "free" }],
    ["partners", { intent: "partners" }],
    ["kids chip", { context: "kids" }],
    ["rain chip in a district", { context: "rain", district: "braga" }],
    ["island municipality with a shared name", { municipality: "Lagoa (Açores)" }],
    ["local commerce", { theme: "comercio" }],
  ];
  it.each(cases)("pages add up to the full filtered list, in the same order: %s", async (_name, filters) => {
    const paged = await allPages(filters);
    const full = await fetchHomeFeedPage(request(filters, { all: true }), source);
    expect(paged.ids).toEqual(full.items.map((item) => item.id));
    expect(paged.total).toBe(full.total);
    expect(paged.sizes.slice(0, -1).every((size) => size === 24)).toBe(true);
    expect(new Set(paged.ids).size).toBe(paged.ids.length);
  });

  it("keeps fair rotation: another visit gives partners other slots, public places stay", async () => {
    const one = await fetchHomeFeedPage(request({ theme: "comercio" }), source);
    const other = await fetchHomeFeedPage(request({ theme: "comercio" }, { seed: 43 }), source);
    expect(one.items.every(isPartner)).toBe(true);
    expect(one.items.map((item) => item.id)).not.toEqual(other.items.map((item) => item.id));
    const culture = await fetchHomeFeedPage(request({ theme: "cultura", district: "aveiro" }), source);
    const again = await fetchHomeFeedPage(request({ theme: "cultura", district: "aveiro" }, { seed: 43 }), source);
    expect(culture.items.map((item) => item.id)).toEqual(again.items.map((item) => item.id));
  });

  it("applies the search text and keeps the kind and family facts of each card", async () => {
    const page = await fetchHomeFeedPage(request({ query: "local 007" }), source);
    expect(page.items.map((item) => item.name.pt)).toEqual(["Local 007"]);
    expect(page.total).toBe(1);
    const first = await fetchHomeFeedPage(request({ theme: "natureza", district: "aveiro" }), source);
    expect(first.items.find((item) => item.category === "miradouros")?.subtype).toBe("serra_montanha");
    expect(first.items.find((item) => item.id.startsWith("recurso:"))?.toilets).toBe(true);
    const castle = await fetchHomeFeedPage(request({ theme: "cultura", district: "aveiro" }), source);
    expect(castle.items.find((item) => item.category === "monumentos")?.subtype).toBe("castelos");
  });

  it("sends district, category and free price to the database, and text as a loose pre-filter", () => {
    const plan = planFeed(request({ district: "aveiro", theme: "cultura", intent: "free" }));
    expect(plan.paged).toBe(true);
    expect(plan.view?.distritos).toEqual(["aveiro"]);
    expect(plan.view?.categorias).toEqual(expect.arrayContaining(["museus", "castelos", "palacios"]));
    expect(plan.view?.categorias).not.toContain("jardins");
    expect(plan.view?.free).toBe(true);
    expect(plan.comercio).toBeNull();
    expect(planFeed(request({ query: "museu" })).paged).toBe(false);
    expect(planFeed(request({ query: "museu" })).view?.words).toEqual(["museu"]);
    expect(wordCondition("passadicos")).toContain("nome.ilike.*p_ss_d___*");
    expect(wordCondition("a")).toBeNull();
  });
});

describe("map pins", () => {
  it("reads the light map view for the pins, and the full view only when text or the clock is needed", async () => {
    calls.mapRows = 0;
    calls.viewAllFull = 0;
    const pins = await fetchHomeFeedPage(request(DEFAULT_FILTERS, { all: true }), source);
    expect(calls.mapRows).toBe(1);
    expect(calls.viewAllFull).toBe(0);
    expect(pins.items.length).toBe(pins.total);
    expect(pins.items.filter((place) => place.inventory).every((place) => Number.isFinite(place.lat))).toBe(true);
    await fetchHomeFeedPage(request({ ...DEFAULT_FILTERS, query: "Local 001" }, { all: true }), source);
    expect(calls.mapRows).toBe(1);
    expect(calls.viewAllFull).toBe(1);
  });

  it("keeps the view's photo on a card completed from the resources table", async () => {
    const page = await fetchHomeFeedPage(request({ ...DEFAULT_FILTERS, theme: "cultura" }), source);
    const museum = page.items.find((place) => place.id.startsWith("recurso:"));
    expect(museum?.image).toBe(`https://fotos.pt/${museum?.inventory?.slug}.jpg`);
  });
});

describe("free price as a database pattern", () => {
  const js = (pattern: string) => new RegExp(pattern.replaceAll("[[:space:]]", "\\s"), "i");
  const samples = [
    "Gratuito", "Grátis", "0", "0,00 €", "0€", "Grátis (Museu pago à parte)", "Entrada livre", "Acesso livre 24h",
    "2,00 €", "3€ (Grátis ao domingo)", "16", "22.90", "5,00 € (gratuito aos domingos)", "Entrada 3 €",
    "Variável por atividade (a partir de 10,00 €)", "Pago (bilhete diário entre 4,00 € e 6,00 €)", "Free", "10 EUR",
  ];
  it.each(samples)("agrees with the price reader: %s", (sample) => {
    const price = parseRecursoPrice(sample);
    expect(js(PRICE_FREE_PATTERN).test(sample)).toBe(price === 0);
    expect(js(PRICE_KNOWN_PATTERN).test(sample)).toBe(price !== null);
  });
});

describe("nearby suggestions", () => {
  it("uses GPS for the database search, displayed distances, ordering and the final radius", async () => {
    const gps = { lat: 37.1, lng: -8.35 }; // Synthetic coordinates for the regression.
    const point = (slug: string, km: number): Raw => ({
      ...VIEW_ROWS[0], id: slug, nome: slug, slug, distrito: "Faro", concelho: "Silves",
      origem_tabela: "recurso", categoria: "praias", preco_entrada: "Gratuito",
      latitude: gps.lat + km / 6371 * 180 / Math.PI, longitude: gps.lng,
    });
    const rows = [point("far", 27), point("middle", 12), point("near", 0.2), point("selected", 1.3), point("moved", 2)];
    let bounds: RowWhere["box"];
    const fixture: FeedSource = {
      ...source,
      viewAll: async (where) => { bounds = where.box; return rows; },
      recursoRows: async (slugs) => rows.filter(row => slugs.includes(String(row["slug"])))
        .map(row => row["slug"] === "moved" ? point("moved", 30) : row),
      comercioAll: async () => [],
    };
    const nearby = await fetchNearbyFeed({
      ...request({ district: "faro", municipality: "Silves", intent: "free" }, { coords: gps }),
      excludeIds: ["recurso:selected"],
    }, fixture);
    expect(bounds).toBeDefined();
    expect((bounds!.minLat + bounds!.maxLat) / 2).toBeCloseTo(gps.lat);
    expect((bounds!.minLng + bounds!.maxLng) / 2).toBeCloseTo(gps.lng);
    expect(nearby.map(item => item.place.id)).toEqual(["recurso:near", "recurso:middle"]);
    expect(nearby[0]?.km).toBeCloseTo(0.2);
    expect(nearby[1]?.km).toBeCloseTo(12);
  });
});


describe("resource provenance in the unified feed", () => {
  it("hydrates resource monuments and viewpoints, without borrowing legacy data", async () => {
    const base = { nome: "Local", distrito: "lisboa", concelho: "Lisboa", latitude: 38.72, longitude: -9.14, preco_entrada: "Gratuito", imagem_url: "https://fotos.pt/local.jpg" };
    const monument = { ...base, slug: "resource-monument", origem_tabela: "recurso", categoria: "monumentos" };
    const viewpoint = { ...base, slug: "resource-viewpoint", origem_tabela: "recurso", categoria: "miradouros", subtipo: "serra_montanha" };
    const legacy = { ...base, slug: "legacy-viewpoint", origem_tabela: "miradouro", categoria: "miradouros" };
    const fullRows = [monument, viewpoint].map(raw => ({ ...raw, morada: "Rua Confirmada", verificado: true, updated_at: "2026-12-30T00:00:00Z", estado_funcionamento: "ativo" }));
    const mock: FeedSource = { ...source, recursoRows: async slugs => {
      expect(slugs).toEqual(["resource-monument", "resource-viewpoint"]);
      return fullRows;
    }, miradouroTipos: async slugs => {
      expect(slugs).toEqual(["legacy-viewpoint"]);
      return { "resource-viewpoint": "costeiro_mar", "legacy-viewpoint": "urbano_historico" };
    } };
    const places = await hydratePoints([monument, viewpoint, legacy], mock);
    expect(places[0]?.inventory?.morada).toBe("Rua Confirmada");
    expect(places[0]?.inventory?.verificado).toBe(true);
    expect(places[1]?.subtype).toBe("serra_montanha");
    expect(places[1]?.inventory?.updated_at).toBe("2026-12-30T00:00:00Z");
    expect(places[2]?.subtype).toBe("urbano_historico");
    expect(places[2]?.inventory?.morada).toBeNull();
    expect(places.map(p => p.id)).toEqual(["monumento:resource-monument", "miradouro:resource-viewpoint", "miradouro:legacy-viewpoint"]);
  });
});

describe("exclusive mobility map filter", () => {
  const base = COMERCIO[0]!;
  const taxi: Place = { ...base, id: "empresa:taxi-test", name: {pt:"Táxis da Região",en:"Regional Taxis"}, partner:true, type:"paid" };
  const transfer: Place = { ...base, id: "empresa:transfer-test", name: {pt:"Transfers da Região",en:"Regional transfers"}, category:"tours",theme:"atividades",partner:true,type:"paid" };
  const experienceTransfer: Place = {...transfer,id:"gyg:transfer-experience",name:{pt:"Funchal: PR1 – Transfer para caminhada",en:"Funchal: hiking transfer"}};
  const boat: Place = { ...transfer,id:"gyg:boat-test", name:{pt:"Sesimbra: Transferência de barco para a praia",en:"Boat trip"} };
  const tour: Place = { ...transfer,id:"gyg:tour-test", name:{pt:"Tour de Monsanto com transferência",en:"Tour with transfer"} };
  const shop = {...base,id:"comercio:shop"};
  const routeSource: FeedSource = {...source, empresas: async()=>[taxi,transfer], gyg:async()=>[experienceTransfer,boat,tour], comercioAll:async()=>[shop]};
  it("only keeps one selected theme, clears previous search, and returns to free on deselect",()=>{
    const initial = {...DEFAULT_FILTERS,intent:"free" as const, district:"faro" as const,municipality:"Silves",theme:"natureza" as const,query:"praia"};
    const paid=selectDiscoveryKind(initial,"commerce");
    const mobility=selectDiscoveryKind(paid,"mobility");
    expect(selectedDiscoveryKind(mobility)).toBe("mobility");
    expect(mobility).toMatchObject({intent:"all",kinds:["mobility"],theme:"all",query:"",district:"faro",municipality:"Silves"});
    expect(selectDiscoveryKind(mobility,"mobility")).toMatchObject({intent:"free",kinds:undefined,theme:"all",query:""});
    expect(selectDiscoveryKind(mobility,"activities").kinds).toEqual(["activities"]);
    expect(selectedDiscoveryKind(DEFAULT_FILTERS)).toBeNull();
  });
  it("recognises taxi and transfer providers without mixing in the experiences catalogue",()=>{
    expect([taxi,transfer,experienceTransfer,boat,tour,shop].map(getDiscoveryKind)).toEqual(["mobility","mobility","activities","activities","activities","commerce"]);
  });
  it("uses the same exclusive filter for list and map; does not load the unrelated inventory",async()=>{
    const filters=selectDiscoveryKind(DEFAULT_FILTERS,"mobility",false);
    expect(planFeed(request(filters)).view).toBeNull();
    const list=await fetchHomeFeedPage(request(filters),routeSource);
    const map=await fetchHomeFeedPage(request(filters,{all:true}),routeSource);
    expect(list.items.map(p=>p.id).sort()).toEqual([taxi.id,transfer.id].sort());
    expect(map.items.map(p=>p.id).sort()).toEqual([taxi.id,transfer.id].sort());
  });
});
