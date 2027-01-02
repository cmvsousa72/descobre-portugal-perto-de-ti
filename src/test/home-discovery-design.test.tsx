import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { HomeHero } from "@/components/HomeHero";
import { DiscoveryMiniCard } from "@/components/DiscoveryMiniCard";
import { DISCOVERY_CATEGORIES, discoveryFilter, discoveryHref, freeDiscoveryLabel, selectNationalHighlights } from "@/lib/home-discovery-design";
import { DEFAULT_FILTERS, filterPlaces } from "@/lib/places-filter";
import { mapRecursoTuristicoToPlace, normalizeRecursoRow } from "@/lib/recursos-turisticos";
import { LanguageProvider } from "@/lib/i18n";

vi.mock("@/components/PlaceCard", () => ({
  // The actual route destinations are already tested by app-routing; isolate the card visual contract.
  PlaceDetailLink: ({ children, className }: { children: React.ReactNode, className: string }) => <a href="/local/teste" className={className}>{children}</a>,
  BADGE_TONE_CLASS: {free:"bg-free", paid:"bg-culture", partner:"bg-paid", neutral:"bg-card"},
}));
afterEach(cleanup);

describe("approved Portugal365 visual design", () => {
  it("only states over 1500 when the genuine free catalogue supports it", () => {
    expect(freeDiscoveryLabel(1501, "pt")).toBe("Mais de 1500 experiências GRÁTIS");
    expect(freeDiscoveryLabel(1500, "pt")).toContain("experiências GRÁTIS");
    expect(freeDiscoveryLabel(1500, "pt")).not.toContain("Mais de");
    expect(freeDiscoveryLabel(0, "pt")).toBe("Descobertas gratuitas em todo o país");
    expect(freeDiscoveryLabel(1, "pt")).toBe("1 experiência GRÁTIS");
  });

  it("renders a readable, real text hero with absolute imagery and personalized QR context", () => {
    render(<HomeHero title="Descobre Portugal. Começa perto de ti." subtitle="Praias, aldeias e cultura." total={1680} lang="pt" hostName="Casa teste" hostLocal="Silves" />);
    const hero = screen.getByTestId("home-hero");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Descobre Portugal");
    expect(hero.querySelector("img")).toHaveClass("absolute", "inset-0");
    expect(screen.getByText("Casa teste")).toBeInTheDocument();
    expect(screen.getByText("Mais de 1500 experiências GRÁTIS")).toBeInTheDocument();
  });

  it("shares the same eight discovery categories in home, header and footer", () => {
    expect(DISCOVERY_CATEGORIES).toHaveLength(8);
    expect(new Set(DISCOVERY_CATEGORIES.map(c => c.id)).size).toBe(8);
    for (const category of DISCOVERY_CATEGORIES) {
      expect(discoveryHref(category.id)).toBe(`/?categoria=${category.id}#explorador`);
      const filter = discoveryFilter({ ...DEFAULT_FILTERS, district:"faro", municipality:"Silves" }, category.id);
      expect(filter).toMatchObject({intent:"free", district:"faro", municipality:"Silves", query:category.query, theme:category.theme});
      expect(discoveryFilter(filter, category.id, true)).toMatchObject({intent:"free", query:"", theme:"all"});
    }
    const commerce=discoveryFilter({...DEFAULT_FILTERS,intent:"free",district:"faro",municipality:"Silves",query:"old"},"comercio");
    expect(discoveryHref("comercio")).toBe("/?categoria=comercio#explorador");
    expect(commerce).toMatchObject({intent:"all",theme:"comercio",district:"faro",municipality:"Silves",query:""});
    expect(discoveryFilter(commerce,"comercio",true)).toMatchObject({intent:"free",theme:"all",kinds:undefined});
    const original = {...DEFAULT_FILTERS, query:"X"};
    expect(discoveryFilter(original, "invalid")).toBe(original);
    expect(discoveryFilter(original, "gratis")).toMatchObject({intent:"free", query:"", theme:"all"});
  });

  it("uses the supplied photo and truthful price for a photographed card", () => {
    const row = normalizeRecursoRow({id:"test-card", slug:"test-card", nome:"Jardim teste", categoria:"jardins", distrito:"Faro", concelho:"Silves", latitude:37.18, longitude:-8.44, preco_entrada:"0", imagem_url:"https://example.test/actual-spot.jpg"})!;
    const place = mapRecursoTuristicoToPlace(row);
    render(<LanguageProvider><DiscoveryMiniCard place={place} onUnavailable={vi.fn()} /></LanguageProvider>);
    expect(screen.getByRole("heading", {name:"Jardim teste"})).toBeInTheDocument();
    expect(screen.getByRole("img", {name:"Jardim teste"})).toHaveAttribute("src", "https://example.test/actual-spot.jpg");
    expect(screen.getByText("GRÁTIS")).toBeInTheDocument();
    expect(screen.getByText("Silves")).toBeInTheDocument();
  });

  it("selects only real free photographed cards, preferring different districts and categories", () => {
    const make = (id: string, category: string, district: string, municipality: string, price: string, image: string) =>
      mapRecursoTuristicoToPlace(normalizeRecursoRow({id, slug:id, nome:id, categoria:category, distrito:district, concelho:municipality, latitude:37.18, longitude:-8.44, preco_entrada:price, imagem_url:image})!);
    const photo = "https://example.test/actual-spot.jpg";
    const candidates = [
      make("Praia A","praias","Faro","Silves","0",photo),
      make("Praia B","praias","Faro","Lagos","0",photo),
      make("Jardim C","jardins","Madeira","Funchal","0",photo),
      make("Museu D","museus","Lisboa","Lisboa","0",photo),
      make("Miradouro E","miradouros","Açores","Ponta Delgada","0",photo),
      make("Pago","museus","Porto","Porto","5",photo),
      make("Sem foto","jardins","Braga","Braga","0",""),
    ];
    const selected = selectNationalHighlights(candidates, 17);
    expect(selected).toHaveLength(5);
    expect(new Set(selected.map(p => p.id)).size).toBe(5);
    expect(selected.slice(0,4).map(p=>p.district)).toContain("madeira");
    expect(selected.every(p=>p.image && p.type === "free")).toBe(true);
    expect(selectNationalHighlights(candidates,17)).toEqual(selected);
  });

  it("historic village search also matches a recorded monument subtype", () => {
    const row = normalizeRecursoRow({id:"test-aldeia", slug:"test-aldeia", nome:"Local de teste", categoria:"monumentos", subtipo:"aldeias_historicas", distrito:"Faro", concelho:"Silves", latitude:37.18, longitude:-8.44, preco_entrada:"0"})!;
    const place = mapRecursoTuristicoToPlace(row);
    expect(filterPlaces([place], discoveryFilter(DEFAULT_FILTERS, "aldeias"))).toHaveLength(1);
  });
});
