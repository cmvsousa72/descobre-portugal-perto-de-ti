import { describe, expect, it } from "vitest";
import { PLACES, type Place } from "@/data/places";
import { mapComercioLocalToPlace } from "@/lib/comercio-local";
import { getOpenStatus } from "@/lib/opening-hours";
import {
  applyFairRotation,
  getNearbyPartners,
  getPinKind,
  getPriceBadge,
  isPartner,
  mergeDuplicatePlaces,
  sortByProximity,
} from "@/lib/place-meta";
import { mapRecursoTuristicoToPlace, type RecursoTuristicoRow } from "@/lib/recursos-turisticos";
import { getVisitorLevel } from "@/lib/visitor-level";

// Winter dates, Lisbon = UTC.
const TUESDAY_11H = new Date("2026-12-01T11:00:00Z");
const TUESDAY_20H = new Date("2026-12-01T20:00:00Z");
const MONDAY_11H = new Date("2026-11-30T11:00:00Z");
const SUMMER_TUESDAY_1830 = new Date("2026-07-07T17:30:00Z"); // 18:30 in Lisbon

describe("visitor levels", () => {
  it("names the level from the number of Estive Aqui visits", () => {
    expect(getVisitorLevel(0).label.pt).toBe("Explorador");
    expect(getVisitorLevel(1).label.pt).toBe("Explorador Curioso");
    expect(getVisitorLevel(4).label.pt).toBe("Explorador Curioso");
    expect(getVisitorLevel(5).label.pt).toBe("Viajante Portugal365");
    expect(getVisitorLevel(14).label.pt).toBe("Viajante Portugal365");
    expect(getVisitorLevel(15).label.pt).toBe("Descobridor Local");
    expect(getVisitorLevel(29).label.pt).toBe("Descobridor Local");
    expect(getVisitorLevel(30).label.pt).toBe("Embaixador de Portugal");
    expect(getVisitorLevel(200).label.pt).toBe("Embaixador de Portugal");
  });
});

describe("Aberto agora", () => {
  it("reads weekday ranges and hours in Lisbon time", () => {
    const schedule = "Terça a domingo: 10:00 – 18:00";
    expect(getOpenStatus(schedule, [], TUESDAY_11H)).toMatchObject({ open: true, todayHours: "10:00–18:00" });
    expect(getOpenStatus(schedule, [], TUESDAY_20H)).toMatchObject({ open: false, todayHours: "10:00–18:00" });
    expect(getOpenStatus(schedule, [], MONDAY_11H)).toMatchObject({ open: false, closedToday: true });
  });

  it("uses the season's hours and ignores side notes in parentheses", () => {
    const seasonal = "09:00 – 19:00 (verão) / 09:00 – 17:00 (inverno)";
    expect(getOpenStatus(seasonal, [], SUMMER_TUESDAY_1830)?.open).toBe(true);
    expect(getOpenStatus(seasonal, [], new Date("2026-12-01T18:30:00Z"))?.open).toBe(false);
    expect(getOpenStatus("Acesso livre 24h (Basílica 08:00 – 19:00)", [], TUESDAY_20H)?.open).toBe(true);
  });

  it("handles split days, lunch breaks and the open weekdays of the guide", () => {
    const split = "Terça: 14:30 – 18:00 • Quarta a domingo: 10:00 – 18:00";
    expect(getOpenStatus(split, [], TUESDAY_11H)?.open).toBe(false);
    expect(getOpenStatus(split, [], new Date("2026-12-02T11:00:00Z"))?.open).toBe(true);
    const lunch = "Terça a domingo: 09:30 – 12:30 e 14:00 – 17:30";
    expect(getOpenStatus(lunch, [], new Date("2026-12-01T13:00:00Z"))?.open).toBe(false);
    expect(getOpenStatus(lunch, [], new Date("2026-12-01T15:00:00Z"))?.open).toBe(true);
    expect(getOpenStatus("Todos os sábados de manhã • 07:30 – 13:00", [6], TUESDAY_11H)).toMatchObject({
      open: false,
      closedToday: true,
    });
  });

  it("shows no label when the schedule is not published", () => {
    expect(getOpenStatus("Horário não publicado pela entidade gestora", [], TUESDAY_11H)).toBeNull();
    expect(getOpenStatus(null, [], TUESDAY_11H)).toBeNull();
    expect(getOpenStatus("Restaurante típico", [], TUESDAY_11H)).toBeNull();
  });
});

const editorial = (slug: string, concelho: string, lat: number, lng: number): Place =>
  mapComercioLocalToPlace({
    slug,
    nome: `Loja ${slug}`,
    tipo: "artesanato",
    distrito: "portalegre",
    concelho,
    morada: "Rua Direita, 1",
    latitude: lat,
    longitude: lng,
    descricao_pt: null,
    descricao_en: null,
    website: null,
    fonte: null,
    foto_capa: null,
  })!;

describe("partners, fair rotation and proximity", () => {
  const alamal = PLACES.find((place) => place.id === "passadicos-do-alamal")!;
  const partners = [
    editorial("a", "Gavião", 39.46, -7.93),
    editorial("b", "Gavião", 39.47, -7.94),
    editorial("c", "Gavião", 39.45, -7.92),
    editorial("d", "Marvão", 39.39, -7.38),
  ];

  it("labels editorial suggestions and colours the pins green, blue and terracotta", () => {
    expect(getPriceBadge(partners[0]!, "pt").text).toBe("SUGESTÃO EDITORIAL");
    expect(isPartner(partners[0]!)).toBe(true);
    expect(getPinKind(partners[0]!)).toBe("partner");
    expect(getPinKind(alamal)).toBe("free");
    expect(getPinKind(PLACES.find((place) => place.id === "benagil-boat-tour")!)).toBe("partner");
  });

  it("rotates partners among their own slots and never moves public places", () => {
    const list = [partners[0]!, alamal, partners[1]!, partners[2]!];
    const orders = new Set<string>();
    for (let seed = 1; seed <= 30; seed += 1) {
      const rotated = applyFairRotation(list, seed);
      expect(rotated[1]).toBe(alamal);
      expect(rotated.map((place) => place.id).sort()).toEqual(list.map((place) => place.id).sort());
      orders.add(rotated.map((place) => place.id).join(","));
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it("suggests at most 2 partners, from the same municipality first", () => {
    const nearby = getNearbyPartners(alamal, partners, 7);
    expect(nearby).toHaveLength(2);
    expect(nearby.every((place) => place.municipality === "Gavião")).toBe(true);
    const onlyFar = getNearbyPartners(alamal, [partners[3]!], 7);
    expect(onlyFar.map((place) => place.id)).toEqual(["comercio:d"]);
  });

  it("orders by distance from the visitor", () => {
    const sorted = sortByProximity([partners[3]!, partners[0]!], { lat: 39.46, lng: -7.93 });
    expect(sorted.map((place) => place.id)).toEqual(["comercio:a", "comercio:d"]);
  });

  it("merges the same place listed by the guide and by the inventory into one card", () => {
    const row = {
      id: "1", slug: "passadicos-do-alamal-x", nome: "Passadiços do Alamal", categoria: "passadicos",
      distrito: "portalegre", concelho: "Gavião", freguesia: null, morada: null, latitude: 39.47, longitude: -7.93,
      descricao: null, horarios: "Acesso livre 24h", preco_entrada: 0, periodicidade: null, dias_semana: null,
      extensao_km: 2, duracao_estimada: 60, dificuldade: null, acessibilidade: null, estacionamento: null,
      contactos: null, website: null, fonte_oficial: null, estado_funcionamento: "ativo", verificado: true,
      created_at: "2026-01-01",
    } satisfies RecursoTuristicoRow;
    const merged = mergeDuplicatePlaces([alamal, mapRecursoTuristicoToPlace(row), partners[0]!]);
    expect(merged.map((place) => place.id)).toEqual(["passadicos-do-alamal", "comercio:a"]);
    expect(merged[0]?.inventory?.slug).toBe("passadicos-do-alamal-x");
  });
});
