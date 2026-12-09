import { describe, expect, it } from "vitest";
import covers from "@/data/recurso-covers.json";
import { PLACES } from "@/data/places";
import { getRecursoCover } from "@/lib/recurso-covers";

describe("cover photos", () => {
  it("never repeats a photo across the guide places and the inventory resources", () => {
    const all = [
      ...PLACES.map((place) => place.image),
      ...Object.keys(covers.covers).map((slug) => getRecursoCover(slug, "museus")),
    ];
    expect(new Set(all).size).toBe(all.length);
    expect(all.every((url) => url.startsWith("https://images.unsplash.com/photo-"))).toBe(true);
  });

  it("gives a resource without a reviewed photo a stable photo from its own category", () => {
    const first = getRecursoCover("recurso-novo-sem-foto", "passadicos");
    expect(first).toBe(getRecursoCover("recurso-novo-sem-foto", "passadicos"));
    expect(covers.fallback.passadicos.some((id) => first.includes(id))).toBe(true);
    expect(getRecursoCover("recurso-novo-sem-foto", "categoria_desconhecida")).toBe("");
  });
});
