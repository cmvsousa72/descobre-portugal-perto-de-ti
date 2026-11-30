import { describe, expect, it } from "vitest";
import { PLACES } from "@/data/places";
import {
  DEFAULT_FILTERS,
  filterPlaces,
  getMunicipalitiesForDistrict,
} from "@/lib/places-filter";

describe("Portugal365 filtering and sorting rules", () => {
  it("populates exactly 60 experiences across Porto, Lisboa, Algarve, and Alentejo", () => {
    expect(PLACES).toHaveLength(60);
    const districts = new Set(PLACES.map((p) => p.district));
    expect(districts).toEqual(new Set(["porto", "lisboa", "algarve", "alentejo"]));
  });

  it("includes at least 8 free outdoor activities in each region (32+ total)", () => {
    for (const district of ["porto", "lisboa", "algarve", "alentejo"] as const) {
      const freeOutdoors = filterPlaces(PLACES, {
        ...DEFAULT_FILTERS,
        district,
        type: "free",
        outdoorsOnly: true,
      });
      expect(freeOutdoors.length).toBeGreaterThanOrEqual(8);
    }

    const allFreeOutdoors = filterPlaces(PLACES, {
      ...DEFAULT_FILTERS,
      type: "free",
      outdoorsOnly: true,
    });
    expect(allFreeOutdoors.length).toBeGreaterThanOrEqual(32);
  });

  it("enriches every place with full bilingual outdoor metadata, coordinates, and valid municipalities", () => {
    for (const place of PLACES) {
      expect(place.distanceKm).toBeGreaterThan(0);
      expect(place.duration.pt.length).toBeGreaterThan(0);
      expect(place.duration.en.length).toBeGreaterThan(0);
      expect(place.bestTime.pt.length).toBeGreaterThan(0);
      expect(place.bestTime.en.length).toBeGreaterThan(0);
      expect(place.freeParkingTip.pt.length).toBeGreaterThan(0);
      expect(place.freeParkingTip.en.length).toBeGreaterThan(0);
      expect(place.whatToBring.pt.length).toBeGreaterThan(0);
      expect(place.whatToBring.en.length).toBeGreaterThan(0);
      expect(typeof place.petFriendly).toBe("boolean");
      expect(typeof place.familyFriendly).toBe("boolean");
      expect(typeof place.outdoors).toBe("boolean");
      expect(place.lat).toBeGreaterThan(36);
      expect(place.lat).toBeLessThan(43);
      expect(place.lng).toBeGreaterThan(-10);
      expect(place.lng).toBeLessThan(-6);
      expect(place.image.startsWith("https://images.unsplash.com/")).toBe(true);
      expect(getMunicipalitiesForDistrict(place.district)).toContain(place.municipality);
    }
  });

  it("returns dynamic municipalities matching the selected district", () => {
    expect(getMunicipalitiesForDistrict("porto")).toContain("Vila Nova de Gaia");
    expect(getMunicipalitiesForDistrict("porto")).toContain("Valongo");
    expect(getMunicipalitiesForDistrict("lisboa")).toContain("Cascais");
    expect(getMunicipalitiesForDistrict("lisboa")).toContain("Oeiras");
    expect(getMunicipalitiesForDistrict("algarve")).toContain("Silves");
    expect(getMunicipalitiesForDistrict("algarve")).toContain("Monchique");
    expect(getMunicipalitiesForDistrict("alentejo")).toContain("Évora");
    expect(getMunicipalitiesForDistrict("alentejo")).toContain("Gavião");
  });

  it("places featured (Destaque) paid experiences first in results", () => {
    const results = filterPlaces(PLACES, DEFAULT_FILTERS);
    const firstFour = results.slice(0, 4);
    expect(firstFour.every((p) => p.featured === true && p.type === "paid")).toBe(true);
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

  it("filters by Outdoors quick filter combined with Free and Region", () => {
    const indoors = PLACES.filter((p) => !p.outdoors);
    expect(indoors.length).toBeGreaterThan(0);

    const alentejoFreeOutdoors = filterPlaces(PLACES, {
      ...DEFAULT_FILTERS,
      district: "alentejo",
      type: "free",
      outdoorsOnly: true,
    });
    expect(alentejoFreeOutdoors.every((p) => p.district === "alentejo" && p.type === "free" && p.outdoors)).toBe(true);
    expect(alentejoFreeOutdoors.map((p) => p.id)).toContain("dark-sky-alqueva-monsaraz");
    expect(alentejoFreeOutdoors.map((p) => p.id)).toContain("passadicos-do-alamal");
  });
});