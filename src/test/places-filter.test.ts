import { describe, expect, it } from "vitest";
import { PLACES } from "@/data/places";
import {
  DEFAULT_FILTERS,
  filterPlaces,
  getMunicipalitiesForDistrict,
} from "@/lib/places-filter";

describe("DescobrePT filtering and sorting rules", () => {
  it("populates at least 12 real examples across Porto, Lisboa, and Algarve", () => {
    expect(PLACES.length).toBeGreaterThanOrEqual(12);
    const districts = new Set(PLACES.map((p) => p.district));
    expect(districts).toEqual(new Set(["porto", "lisboa", "algarve"]));
  });

  it("returns dynamic municipalities matching the selected district", () => {
    expect(getMunicipalitiesForDistrict("porto")).toEqual([
      "Porto",
      "Matosinhos",
      "Vila Nova de Gaia",
    ]);
    expect(getMunicipalitiesForDistrict("lisboa")).toEqual(["Lisboa", "Sintra", "Cascais"]);
    expect(getMunicipalitiesForDistrict("algarve")).toEqual([
      "Faro",
      "Loulé",
      "Silves",
      "Albufeira",
      "Lagos",
    ]);
  });

  it("places featured (Destaque) paid experiences first in results", () => {
    const results = filterPlaces(PLACES, DEFAULT_FILTERS);
    const firstThree = results.slice(0, 3);
    expect(firstThree.every((p) => p.featured === true && p.type === "paid")).toBe(true);
  });

  it("filters by free vs paid type and municipality", () => {
    const freeAlgarve = filterPlaces(PLACES, {
      ...DEFAULT_FILTERS,
      district: "algarve",
      type: "free",
    });
    expect(freeAlgarve.length).toBeGreaterThan(0);
    expect(freeAlgarve.every((p) => p.district === "algarve" && p.type === "free")).toBe(true);

    const silves = filterPlaces(PLACES, {
      ...DEFAULT_FILTERS,
      district: "algarve",
      municipality: "Silves",
    });
    expect(silves.map((p) => p.id)).toContain("feira-de-silves");
  });

  it("filters by Happening Today / This Weekend flag", () => {
    const soon = filterPlaces(PLACES, {
      ...DEFAULT_FILTERS,
      happeningSoonOnly: true,
    });
    expect(soon.length).toBeGreaterThan(0);
    expect(soon.length).toBeLessThan(PLACES.length);
    expect(soon.every((p) => p.happeningSoon)).toBe(true);
  });
});