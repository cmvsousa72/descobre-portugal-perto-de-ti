import { describe, expect, it } from "vitest";
import rawPlacesJson from "@/data/places.json";
import { getPlaceById, PLACES, THEMES } from "@/data/places";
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
        intent: "free",
        theme: "natureza",
      });
      expect(freeOutdoors.length).toBeGreaterThanOrEqual(8);
    }

    const allFreeOutdoors = filterPlaces(PLACES, {
      ...DEFAULT_FILTERS,
      intent: "free",
      theme: "natureza",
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

  it("filters by free vs paid type and municipality", () => {
    const freeAlgarve = filterPlaces(PLACES, {
      ...DEFAULT_FILTERS,
      district: "algarve",
      intent: "free",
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

  it("groups everything into the five thematic categories and drops Eventos & Festas", () => {
    expect(THEMES.map((theme) => theme.label.pt)).toEqual([
      "Cultura",
      "Natureza",
      "Feiras & Mercados",
      "Atividades Turísticas",
      "Comércio Local",
    ]);
    const nature = filterPlaces(PLACES, { ...DEFAULT_FILTERS, theme: "natureza" }).map((p) => p.id);
    expect(nature).toContain("passadicos-do-alamal");
    expect(nature).toContain("praia-fluvial-lomba-gondomar");
    expect(nature).toContain("miradouros-alfama-santa-luzia");
    expect(nature).toContain("dark-sky-alqueva-monsaraz");
    const culture = filterPlaces(PLACES, { ...DEFAULT_FILTERS, theme: "cultura" }).map((p) => p.id);
    expect(culture).toContain("aqueduto-amoreira-muralhas-elvas");
    expect(culture).toContain("noites-fado-alfama");
    const markets = filterPlaces(PLACES, { ...DEFAULT_FILTERS, theme: "mercados" }).map((p) => p.id);
    expect(markets).toContain("mercado-bolhao-porto");
    expect(markets).toContain("feira-de-silves");
    const activities = filterPlaces(PLACES, { ...DEFAULT_FILTERS, theme: "atividades" });
    expect(activities.map((p) => p.id)).toContain("benagil-boat-tour");
    expect(activities.every((p) => p.category === "tours" || p.category === "gastronomy")).toBe(true);
    // Every former "Eventos & Festas" entry now sits in another theme.
    const total = THEMES.reduce(
      (sum, theme) => sum + filterPlaces(PLACES, { ...DEFAULT_FILTERS, theme: theme.id }).length,
      0,
    );
    expect(total).toBe(PLACES.length);
  });

  it("splits Grátis from Operadores & Parceiros", () => {
    const free = filterPlaces(PLACES, { ...DEFAULT_FILTERS, intent: "free" });
    const partners = filterPlaces(PLACES, { ...DEFAULT_FILTERS, intent: "partners" });
    expect(free.every((p) => p.type === "free")).toBe(true);
    expect(partners.every((p) => p.type === "paid")).toBe(true);
    expect(free.length + partners.length).toBe(PLACES.length);
  });

  it("searches by text without accents and offers the rain and shade contexts", () => {
    const search = filterPlaces(PLACES, { ...DEFAULT_FILTERS, query: "passadicos alamal" }).map((p) => p.id);
    expect(search).toEqual(["passadicos-do-alamal"]);
    expect(filterPlaces(PLACES, { ...DEFAULT_FILTERS, query: "zzzz" })).toHaveLength(0);
    const rain = filterPlaces(PLACES, { ...DEFAULT_FILTERS, context: "rain" });
    expect(rain.map((p) => p.id)).toContain("mercado-bolhao-porto");
    expect(rain.map((p) => p.id)).not.toContain("passadicos-do-alamal");
    const shade = filterPlaces(PLACES, { ...DEFAULT_FILTERS, context: "shade" }).map((p) => p.id);
    expect(shade).toContain("praia-fluvial-lomba-gondomar");
    expect(shade).toContain("benagil-boat-tour");
    expect(shade).not.toContain("mercado-bolhao-porto");
  });

  it("reads openDays against the Europe/Lisbon weekday (0=Sun..6=Sat)", () => {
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

  it("filters Free combined with Region", () => {
    const indoors = PLACES.filter((p) => !p.outdoors);
    expect(indoors.length).toBeGreaterThan(0);

    const alentejoFreeOutdoors = filterPlaces(PLACES, {
      ...DEFAULT_FILTERS,
      district: "alentejo",
      intent: "free",
    });
    expect(alentejoFreeOutdoors.every((p) => p.district === "alentejo" && p.type === "free")).toBe(true);
    expect(alentejoFreeOutdoors.map((p) => p.id)).toContain("dark-sky-alqueva-monsaraz");
    expect(alentejoFreeOutdoors.map((p) => p.id)).toContain("passadicos-do-alamal");
  });
});