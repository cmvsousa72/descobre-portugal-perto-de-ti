import { describe, expect, it } from "vitest";
import { businessCategoryFromText, businessCategoryForPlace, BUSINESS_CATEGORIES } from "@/lib/business-categories";
import { PLACES } from "@/data/places";
import { DEFAULT_FILTERS, filterPlaces } from "@/lib/places-filter";

describe("Commercial category and parish search",()=>{
  it("uses the five fixed categories and recognizes legacy labels without requiring unrelated words",()=>{
    expect(BUSINESS_CATEGORIES).toHaveLength(5);
    expect(businessCategoryFromText("Táxi")).toBe("mobilidade");
    expect(businessCategoryFromText("Transfers")).toBe("mobilidade");
    expect(businessCategoryFromText("Hotel")).toBe("alojamento");
    expect(businessCategoryFromText("Alojamento Local")).toBe("alojamento");
    expect(businessCategoryFromText("Restaurante")).toBe("gastronomia_comercio");
    expect(businessCategoryFromText("Passeio de barco")).toBe("atividades");
    expect(businessCategoryFromText("Reparações")).toBe("outros");
  });
  it("combines a category, parish and free text instead of replacing the user's query",()=>{
    const base=PLACES[0]!;
    const place={...base,id:"empresa:hotel-teste",name:{pt:"Hotel Teste",en:"Hotel Test"},parish:"Freguesia Única",partner:true,businessType:"alojamento" as const};
    expect(businessCategoryForPlace(place)).toBe("alojamento");
    expect(filterPlaces([place],{...DEFAULT_FILTERS,commercialCategory:"alojamento",query:"freguesia unica"})).toHaveLength(1);
    expect(filterPlaces([place],{...DEFAULT_FILTERS,commercialCategory:"mobilidade",query:"freguesia unica"})).toHaveLength(0);
    expect(filterPlaces([place],{...DEFAULT_FILTERS,commercialCategory:"alojamento",parish:"Freguesia Única"})).toHaveLength(1);
  });
});
