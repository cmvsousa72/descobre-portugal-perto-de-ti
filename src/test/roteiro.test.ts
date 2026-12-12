import { describe, expect, it } from "vitest";
import {
  countDays,
  decodeRoteiro,
  encodeRoteiro,
  groupByDay,
  moveStop,
  orderByProximity,
  setStopDay,
  splitByProximity,
  type SavedPlace,
} from "@/lib/roteiro";
import { buildSuggestionRow, parseMapsCoords } from "@/lib/sugestoes-comunidade";

const stop = (id: string, lat: number, lng: number, day?: number): SavedPlace => ({
  id,
  name: `Sé de ${id}`,
  municipality: "Évora",
  lat,
  lng,
  ...(day ? { day } : {}),
});

// Two around Porto, two around Faro.
const PORTO_A = stop("porto-a", 41.15, -8.61);
const FARO_A = stop("faro-a", 37.02, -7.93);
const PORTO_B = stop("porto-b", 41.18, -8.6);
const FARO_B = stop("faro-b", 37.1, -7.65);

describe("O Meu Roteiro", () => {
  it("keeps old saved places, which have no day, on day 1", () => {
    expect(countDays([PORTO_A, FARO_A])).toBe(1);
    expect(groupByDay([PORTO_A, FARO_A], 2).map((day) => day.length)).toEqual([2, 0]);
  });

  it("orders stops by proximity using latitude and longitude", () => {
    const ordered = orderByProximity([PORTO_A, FARO_A, PORTO_B, FARO_B]);
    expect(ordered.map((item) => item.id)).toEqual(["porto-a", "porto-b", "faro-a", "faro-b"]);
  });

  it("groups nearby places on the same day", () => {
    const arranged = splitByProximity([PORTO_A, FARO_A, PORTO_B, FARO_B], 2);
    expect(groupByDay(arranged).map((day) => day.map((item) => item.id))).toEqual([
      ["porto-a", "porto-b"],
      ["faro-a", "faro-b"],
    ]);
    expect(splitByProximity([PORTO_A], 3).map((item) => item.day)).toEqual([1]);
  });

  it("moves a stop inside its day and between days", () => {
    const stops = [stop("a", 1, 1, 1), stop("x", 2, 2, 2), stop("b", 3, 3, 1)];
    expect(moveStop(stops, "b", -1).map((item) => item.id)).toEqual(["b", "x", "a"]);
    const moved = setStopDay(stops, "a", 2);
    expect(groupByDay(moved).map((day) => day.map((item) => item.id))).toEqual([["b"], ["x", "a"]]);
  });

  it("shares the itinerary in a link and reads it back", () => {
    const stops = [stop("monumento:se-de-evora", 38.57123456, -7.90712345, 2), PORTO_A];
    const value = encodeRoteiro(stops);
    expect(value).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeRoteiro(value)).toEqual([
      { id: "monumento:se-de-evora", name: "Sé de monumento:se-de-evora", municipality: "Évora", lat: 38.57123, lng: -7.90712, day: 2 },
      { ...PORTO_A, day: 1 },
    ]);
    expect(decodeRoteiro("não-é-um-roteiro")).toBeNull();
    expect(decodeRoteiro(btoa(JSON.stringify({ a: 1 })))).toBeNull();
  });
});

describe("Sugerir um Local", () => {
  it("saves every suggestion as pending", () => {
    const row = buildSuggestionRow({
      name: " Miradouro do Zebro ",
      district: "Castelo Branco",
      municipality: "Oleiros",
      category: "miradouros",
      description: "",
      free: true,
      mapsLink: "https://www.google.com/maps/@39.9123,-7.9145,15z",
      authorName: "",
      authorEmail: "",
    });
    expect(row["estado"]).toBe("pendente");
    expect(row["nome_local"]).toBe("Miradouro do Zebro");
    expect(row["gratuito"]).toBe(true);
    expect(row["latitude"]).toBe(39.9123);
    expect(row["longitude"]).toBe(-7.9145);
    expect(row["email_autor"]).toBeNull();
  });

  it("reads coordinates only from links that carry them", () => {
    expect(parseMapsCoords("https://www.google.com/maps/search/?api=1&query=37.125278,-7.651389")).toEqual({ lat: 37.125278, lng: -7.651389 });
    expect(parseMapsCoords("https://maps.app.goo.gl/abc123")).toBeNull();
  });
});
