import { describe, expect, it } from "vitest";
import rawPlacesJson from "@/data/places.json";
import { getPlaceById, PLACES } from "@/data/places";
import { getNationalDistrictForMunicipality } from "@/data/distritos";
import {
  getLisbonDateInfo,
  isPlaceOpenOnDay,
  isPlaceOpenThisWeekend,
  isPlaceOpenTodayOrWeekend,
} from "@/lib/lisbon-time";
import {
  DEFAULT_FILTERS,
  filterPlaces,
  getMunicipalitiesForDistrict,
} from "@/lib/places-filter";
import { classifyWeather, getWeatherRecommendations } from "@/lib/weather";

describe("Portugal365 filtering and sorting rules", () => {
  it("loads all places from src/data/places.json across Porto, Lisboa, Algarve, and Alentejo", () => {
    expect(PLACES).toHaveLength(rawPlacesJson.length);
    expect(PLACES.length).toBeGreaterThanOrEqual(60);
    const districts = new Set(PLACES.map((p) => p.district));
    expect(districts).toEqual(new Set(["porto", "lisboa", "algarve", "alentejo"]));
    expect(getPlaceById("passadicos-do-alamal")?.municipality).toBe("Gavião");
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

  it("enriches every place in places.json with openDays, tags, bilingual metadata, and coordinates", () => {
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
      expect(place.openDays.length).toBeGreaterThan(0);
      expect(place.openDays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)).toBe(true);
      expect(Array.isArray(place.tags)).toBe(true);
      expect(place.lat).toBeGreaterThan(36);
      expect(place.lat).toBeLessThan(43);
      expect(place.lng).toBeGreaterThan(-10);
      expect(place.lng).toBeLessThan(-6);
      expect(place.image.startsWith("https://images.unsplash.com/")).toBe(true);
      const administrativeDistrict = getNationalDistrictForMunicipality(place.municipality);
      expect(administrativeDistrict).toBeDefined();
      if (administrativeDistrict) {
        expect(getMunicipalitiesForDistrict(administrativeDistrict)).toContain(place.municipality);
      }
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

  it("supports all 5 top quick filters: Free, Outdoors, River Beaches, Viewpoints, Markets & Fairs", () => {
    const riverBeaches = filterPlaces(PLACES, {
      ...DEFAULT_FILTERS,
      quickTag: "river-beach",
    });
    expect(riverBeaches.length).toBeGreaterThanOrEqual(5);
    expect(riverBeaches.map((p) => p.id)).toContain("passadicos-do-alamal");
    expect(riverBeaches.map((p) => p.id)).toContain("praia-fluvial-lomba-gondomar");
    expect(riverBeaches.map((p) => p.id)).toContain("praia-fluvial-pego-fundo-alcoutim");

    const viewpoints = filterPlaces(PLACES, {
      ...DEFAULT_FILTERS,
      quickTag: "viewpoint",
    });
    expect(viewpoints.length).toBeGreaterThanOrEqual(10);
    expect(viewpoints.map((p) => p.id)).toContain("miradouros-alfama-santa-luzia");
    expect(viewpoints.map((p) => p.id)).toContain("miradouros-exteriores-marvao");

    const markets = filterPlaces(PLACES, {
      ...DEFAULT_FILTERS,
      quickTag: "market",
    });
    expect(markets.length).toBeGreaterThanOrEqual(8);
    expect(markets.map((p) => p.id)).toContain("mercado-bolhao-porto");
    expect(markets.map((p) => p.id)).toContain("feira-de-silves");
    expect(markets.map((p) => p.id)).toContain("mercado-municipal-evora");
  });

  it("syncs Happening Today / This Weekend with Europe/Lisbon timezone and openDays (0=Sun..6=Sat)", () => {
    // 2026-07-04T23:30:00Z is Saturday in UTC, but Sunday (0) in Europe/Lisbon (WEST, UTC+1)
    const lisbonSunday = getLisbonDateInfo(new Date("2026-07-04T23:30:00Z"));
    expect(lisbonSunday.dayIndex).toBe(0);
    expect(lisbonSunday.isWeekend).toBe(true);

    // 2026-12-01T12:00:00Z is Tuesday (2) in Europe/Lisbon
    const tuesdayDate = new Date("2026-12-01T12:00:00Z");
    const lisbonTuesday = getLisbonDateInfo(tuesdayDate);
    expect(lisbonTuesday.dayIndex).toBe(2);
    expect(lisbonTuesday.isWeekend).toBe(false);

    const feiraSilves = getPlaceById("feira-de-silves")!;
    expect(feiraSilves.openDays).toEqual([6]);
    expect(isPlaceOpenOnDay(feiraSilves, 2)).toBe(false);
    expect(isPlaceOpenOnDay(feiraSilves, 6)).toBe(true);
    expect(isPlaceOpenThisWeekend(feiraSilves)).toBe(true);
    expect(isPlaceOpenTodayOrWeekend(feiraSilves, tuesdayDate)).toBe(true);

    // Synthetic Wednesday-only place is excluded on Tuesday's Today/Weekend filter
    const wednesdayOnly = { ...feiraSilves, id: "wed-only", openDays: [3] as const };
    const filtered = filterPlaces(
      [feiraSilves, wednesdayOnly],
      { ...DEFAULT_FILTERS, happeningSoonOnly: true },
      tuesdayDate,
    );
    expect(filtered.map((p) => p.id)).toEqual(["feira-de-silves"]);
  });

  it("recommends outdoor activities when sunny and covered markets when rainy for all 4 regions", () => {
    expect(classifyWeather(0, 0).recommendationMode).toBe("outdoors");
    expect(classifyWeather(63, 2.4).recommendationMode).toBe("covered-markets");
    expect(classifyWeather(3, 0.5).recommendationMode).toBe("covered-markets");

    // Tuesday (dayIndex 2): all 4 regional covered markets are open
    for (const district of ["porto", "lisboa", "algarve", "alentejo"] as const) {
      const rainyPicks = getWeatherRecommendations(PLACES, district, "covered-markets", 2);
      expect(rainyPicks.length).toBeGreaterThan(0);
      expect(rainyPicks.every((p) => p.tags.includes("covered-market"))).toBe(true);

      const sunnyPicks = getWeatherRecommendations(PLACES, district, "outdoors", 2);
      expect(sunnyPicks.length).toBeGreaterThan(0);
      expect(sunnyPicks.every((p) => p.outdoors && p.openDays.includes(2))).toBe(true);
    }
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