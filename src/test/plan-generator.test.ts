import { describe, expect, it } from "vitest";
import type { Place } from "@/data/places";
import { mapComercioLocalToPlace, type ComercioLocalRow } from "@/lib/comercio-local";
import { getBonusMonths, getListingMonths, STRIPE_PLAN_LINKS, toLegacyDistrict, buildEmpresaInsertPayload } from "@/lib/empresas";
import {
  getOwnerClaimSearch,
  getPlaceCost,
  getPlacesWithinRadius,
  getPriceBadge,
  isFreeAccess,
  isKidsPick,
  matchesContext,
} from "@/lib/place-meta";
import {
  buildPlanShareText,
  buildRouteUrl,
  generatePlan,
  swapStop,
  type PlanRequest,
} from "@/lib/plan-generator";
import { mapRecursoTuristicoToPlace, normalizeRecursoRow } from "@/lib/recursos-turisticos";

const ORIGIN = { lat: 40.0, lng: -8.0 };

function recurso(slug: string, categoria: string, extra: Record<string, unknown> = {}): Place {
  const row = normalizeRecursoRow({
    id: slug,
    slug,
    nome: `Local ${slug}`,
    categoria,
    distrito: "coimbra",
    concelho: "Coimbra",
    latitude: 40.0,
    longitude: -8.0,
    duracao_estimada: "90",
    estado_funcionamento: "ativo",
    verificado: true,
    ...extra,
  });
  if (!row) throw new Error(`row ${slug} rejected`);
  return mapRecursoTuristicoToPlace(row);
}

function comercio(slug: string, tipo: string, extra: Partial<ComercioLocalRow> = {}): Place {
  const place = mapComercioLocalToPlace({
    slug,
    nome: `Negócio ${slug}`,
    tipo,
    distrito: "coimbra",
    concelho: "Coimbra",
    morada: "Rua Direita, 1",
    latitude: 40.01,
    longitude: -8.01,
    descricao_pt: null,
    descricao_en: null,
    website: "https://exemplo.pt",
    fonte: "https://fonte.pt",
    foto_capa: null,
    ...extra,
  });
  if (!place) throw new Error(`comercio ${slug} rejected`);
  return place;
}

const request = (overrides: Partial<PlanRequest> = {}): PlanRequest => ({
  origin: ORIGIN,
  label: "Coimbra",
  company: "adults",
  budget: "full",
  weather: "sun",
  seed: 7,
  ...overrides,
});

const SHORT_DAY: Place[] = [
  recurso("jardim-a", "jardins"),
  recurso("jardim-b", "jardins"),
  recurso("jardim-c", "jardins"),
  recurso("museu-pago", "museus", { preco_entrada: "20" }),
  comercio("tasca", "restaurante"),
  comercio("tasca-2", "restaurante"),
  comercio("doces", "pastelaria"),
];

describe("Parques & Crianças", () => {
  it("accepts the six new categories, written with or without accents", () => {
    expect(recurso("zoo", "Zoos & Aquários").category).toBe("zoos_aquarios");
    expect(recurso("agua", "Parques Aquáticos & Piscinas").category).toBe("parques_aquaticos");
    expect(recurso("tema", "parques_tematicos").category).toBe("parques_tematicos");
    expect(recurso("praia", "Praias").category).toBe("praias");
    expect(recurso("baloicos", "Parques Infantis").category).toBe("parques_infantis");
    expect(recurso("quinta", "Quintas Pedagógicas").category).toBe("quintas_pedagogicas");
  });

  it("files them under the quick filter, leaving museums and businesses out", () => {
    expect(isKidsPick(recurso("zoo", "zoos_aquarios"))).toBe(true);
    expect(matchesContext(recurso("praia", "praias"), "kids", new Date(0))).toBe(true);
    expect(isKidsPick(recurso("museu", "museus"))).toBe(false);
    expect(isKidsPick(comercio("tasca", "restaurante"))).toBe(false);
  });

  it("shows free access or the indicative price, never an invented one", () => {
    const playground = recurso("baloicos", "parques_infantis");
    expect(isFreeAccess(playground)).toBe(true);
    expect(getPriceBadge(playground, "pt").text).toBe("ACESSO LIVRE");
    expect(getPriceBadge(recurso("zoo", "zoos_aquarios", { preco_entrada: "12" }), "pt").text).toBe("Entrada 12 €");
    expect(getPriceBadge(recurso("tema", "parques_tematicos"), "pt").text).toBe("Preço sob consulta");
  });

  it("keeps pushchair access and toilets only when the record states them", () => {
    const stated = recurso("quinta", "quintas_pedagogicas", { acessivel_carrinhos: true, casas_de_banho: "sim" });
    expect(stated.strollerFriendly).toBe(true);
    expect(stated.toilets).toBe(true);
    const unknown = recurso("praia", "praias");
    expect(unknown.strollerFriendly).toBeUndefined();
    expect(unknown.toilets).toBeUndefined();
  });

  it("uses the record's own photo, a bank photo of its own category when it has none, and a bank photo on local businesses", () => {
    expect(recurso("zoo", "zoos_aquarios", { imagem_url: "https://fotos.pt/zoo.jpg" }).image).toBe("https://fotos.pt/zoo.jpg");
    expect(recurso("zoo", "zoos_aquarios").image).toMatch(/^https:\/\/images\.unsplash\.com\/photo-/);
    expect(comercio("tasca", "restaurante").image).toMatch(/^https:\/\/images\.unsplash\.com\/photo-/);
  });
});

describe("municipalities with few listings", () => {
  it("offers real places within 25 km, nearest first, without repeating listed ones", () => {
    const near = { ...recurso("perto", "jardins"), lat: 40.05, lng: -8.0 };
    const nearer = { ...recurso("mais-perto", "jardins"), lat: 40.01, lng: -8.0 };
    const far = { ...recurso("longe", "jardins"), lat: 40.4, lng: -8.0 };
    const listed = recurso("listado", "jardins");
    const result = getPlacesWithinRadius([near, far, listed, nearer], ORIGIN, new Set([listed.id]));
    expect(result.map((item) => item.place.id)).toEqual([nearer.id, near.id]);
    expect(result.every((item) => item.km <= 25)).toBe(true);
  });
});

describe("Monta o Meu Plano", () => {
  it("gives a full-day attraction 10:00–16:30, then a viewpoint or pastry shop at 17:00", () => {
    const plan = generatePlan([recurso("zoo", "zoos_aquarios", { preco_entrada: "25" }), comercio("doces", "pastelaria")], request());
    expect(plan.stops.map((stop) => [stop.kind, stop.start, stop.end])).toEqual([
      ["main", "10:00", "16:30"],
      ["snack", "17:00", null],
    ]);
    expect(plan.stops[1]?.place?.businessType).toBe("pastelaria");
  });

  it("builds Manhã → Almoço Local → Tarde → Lanche from short activities", () => {
    const plan = generatePlan(SHORT_DAY, request({ budget: "free_lunch" }));
    expect(plan.stops.map((stop) => stop.kind)).toEqual(["morning", "lunch", "afternoon", "snack"]);
    expect(plan.stops.map((stop) => stop.start)).toEqual(["10:00", "13:00", "15:00", "17:30"]);
    expect(plan.stops[1]?.place?.businessType).toBe("restaurante");
    expect(new Set(plan.stops.map((stop) => stop.place?.id)).size).toBe(4);
  });

  it("keeps a 100% free plan free: no paid entry and no business", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const plan = generatePlan(SHORT_DAY, request({ budget: "free", seed }));
      expect(plan.stops.length).toBeGreaterThan(0);
      for (const stop of plan.stops) {
        if (stop.place) {
          expect(getPlaceCost(stop.place)).toBe(0);
          expect(stop.place.partner).not.toBe(true);
        }
      }
      expect(plan.stops.find((stop) => stop.kind === "lunch")?.place).toBeNull();
    }
  });

  it("keeps Económico at 15 € of entries per person", () => {
    const places = [...SHORT_DAY, recurso("museu-10", "museus", { preco_entrada: "10" }), recurso("museu-9", "museus", { preco_entrada: "9" })];
    for (let seed = 1; seed <= 30; seed += 1) {
      const plan = generatePlan(places, request({ budget: "economy", seed }));
      const entries = plan.stops
        .filter((stop) => stop.kind === "morning" || stop.kind === "afternoon")
        .reduce((sum, stop) => sum + (stop.place ? (getPlaceCost(stop.place) ?? 0) : 0), 0);
      expect(entries).toBeLessThanOrEqual(15);
      expect(plan.stops.some((stop) => stop.place?.id === "recurso:museu-pago")).toBe(false);
    }
  });

  it("rotates fairly: different visits get different plans", () => {
    const firsts = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      firsts.add(generatePlan(SHORT_DAY, request({ budget: "free_lunch", seed })).stops[0]?.place?.id ?? "");
    }
    expect(firsts.size).toBeGreaterThan(1);
  });

  it("puts the chosen municipality's own places before the ones around it", () => {
    const outside = { ...recurso("fora", "jardins"), municipality: "Penacova" };
    for (let seed = 1; seed <= 20; seed += 1) {
      const plan = generatePlan([outside, recurso("jardim-a", "jardins")], request({ municipality: "Coimbra", seed }));
      expect(plan.stops[0]?.place?.id).toBe("recurso:jardim-a");
    }
  });

  it("swaps one stop and leaves the others", () => {
    const req = request({ budget: "free_lunch" });
    const plan = generatePlan(SHORT_DAY, req);
    const swapped = swapStop(SHORT_DAY, req, plan, 1);
    expect(swapped.stops[1]?.place?.id).not.toBe(plan.stops[1]?.place?.id);
    expect(swapped.stops[1]?.place?.businessType).toBe("restaurante");
    expect(swapped.stops[0]).toEqual(plan.stops[0]);
    expect(swapped.stops[2]).toEqual(plan.stops[2]);
  });

  it("respects company and weather", () => {
    const trail = recurso("trilho", "passadicos", { dificuldade: "Moderado" });
    const museum = recurso("museu", "museus", { preco_entrada: "0" });
    const stroller = generatePlan([trail, museum], request({ company: "stroller" }));
    expect(stroller.stops.some((stop) => stop.place?.id === trail.id)).toBe(false);
    const rain = generatePlan([recurso("jardim-a", "jardins"), museum], request({ weather: "rain" }));
    expect(rain.stops.map((stop) => stop.place?.id ?? null)).toEqual([museum.id, null]);
  });

  it("shares the stops, the times and live Portugal365 links", () => {
    const plan = generatePlan(SHORT_DAY, request({ budget: "free_lunch" }));
    const text = buildPlanShareText(plan, "Coimbra", "pt");
    expect(text).toContain("10:00 – 12:30 · Manhã");
    expect(text).toContain("13:00 – 14:30 · Almoço Local");
    expect(text).toContain("https://portugal365.pt/locais/");
    expect(text.trim().endsWith("https://portugal365.pt/")).toBe(true);
    expect(buildRouteUrl(plan)).toContain("https://www.google.com/maps/dir/?api=1&origin=");
    expect(buildRouteUrl(plan)).toContain("waypoints=");
  });
});

describe("Para Empresas: links, bónus e ativação de ficha", () => {
  it("uses the six real Stripe links", () => {
    expect(STRIPE_PLAN_LINKS).toEqual({
      comercio_local: {
        anual: "https://buy.stripe.com/fZu5kveFY7FKg3v9Cv43S05",
        semestral: "https://buy.stripe.com/aFaaEP55o6BGaJbcOH43S06",
      },
      operador_turistico: {
        anual: "https://buy.stripe.com/3cIfZ9apIe482cF2a343S07",
        semestral: "https://buy.stripe.com/cNicMXapId04dVnbKD43S08",
      },
      multi_experiencia: {
        anual: "https://buy.stripe.com/fZuaEP1Tc7FK04x6qj43S09",
        semestral: "https://buy.stripe.com/bJe5kv0P8bW06sVeWP43S0a",
      },
    });
  });

  it("gives 6 bonus months only to Comércio Local on the yearly plan: 18 months for 99€", () => {
    expect(getBonusMonths("comercio_local", "anual")).toBe(6);
    expect(getListingMonths("comercio_local", "anual")).toBe(18);
    expect(getBonusMonths("comercio_local", "semestral")).toBe(0);
    expect(getBonusMonths("operador_turistico", "anual")).toBe(0);
    expect(getBonusMonths("multi_experiencia", "anual")).toBe(0);
    expect(getListingMonths("operador_turistico", "anual")).toBe(12);
    expect(getListingMonths("multi_experiencia", "semestral")).toBe(6);
  });

  it("carries the business name and municipality when the owner activates a listing", () => {
    expect(getOwnerClaimSearch(comercio("tasca", "restaurante"))).toEqual({
      negocio: "Negócio tasca",
      concelho: "Coimbra",
      plano: "comercio_local",
      periodo: "anual",
    });
  });

  it("keeps the municipality when a national district has to be saved as an old region", () => {
    const payload = buildEmpresaInsertPayload({
      plan: "comercio_local",
      period: "anual",
      area: "comercio_local",
      name: "Tasca",
      district: "braga",
      municipality: "Guimarães",
      category: "markets",
      priceFrom: "0",
      whatsapp: "912345678",
      email: "a@b.pt",
      website: "",
      description: "x",
    });
    expect(payload.distrito).toBe("braga");
    expect(toLegacyDistrict(payload)).toMatchObject({ distrito: "porto", concelho: "Guimarães" });
  });
});
