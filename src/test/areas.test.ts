import { describe, expect, it } from "vitest";
import {
  buildConcelhoSeo,
  buildDistritoSeo,
  concelhoPageSlug,
  DISTRICT_PAGES,
  toSeoConcelhos,
  toSeoDistrito,
} from "@/lib/areas";
import { getLocalSlug, getPlacePath } from "@/lib/place-meta";

describe("district, municipality and place pages", () => {
  it("links the 20 districts and regions with the slugs of vw_seo_distritos", () => {
    expect(DISTRICT_PAGES).toHaveLength(20);
    const slugs = DISTRICT_PAGES.map((district) => district.slug);
    for (const slug of ["acores", "madeira", "castelo-branco", "evora", "viana-do-castelo", "santarem", "braganca", "setubal"]) {
      expect(slugs).toContain(slug);
    }
  });

  it("puts total_locais and total_gratuitos in the district title and description", () => {
    const area = toSeoDistrito({ distrito: "Faro", distrito_slug: "faro", total_locais: 84, total_gratuitos: 55, total_concelhos: 16 });
    expect(area).not.toBeNull();
    const seo = buildDistritoSeo(area!);
    expect(seo.title).toBe("O que visitar em Faro: 84 locais, 55 gratuitos | Portugal365");
    expect(seo.description).toContain("84 locais");
    expect(seo.description).toContain("55 gratuitos");
    expect(seo.description).toContain("16 concelhos");
  });

  it("puts the counters in the municipality title and description", () => {
    const [area] = toSeoConcelhos([
      { distrito: "Faro", distrito_slug: "faro", concelho: "Tavira", concelho_slug: "tavira", total_locais: 1, total_gratuitos: 1 },
    ]);
    const seo = buildConcelhoSeo(area!);
    expect(seo.title).toBe("O que visitar em Tavira: 1 local, 1 gratuito | Portugal365");
    expect(seo.description).toContain("Tavira (Faro)");
  });

  it("gives each municipality its own address when two share a slug", () => {
    const rows = [
      { distrito: "Açores", distrito_slug: "acores", concelho: "Calheta", concelho_slug: "calheta", total_locais: 3, total_gratuitos: 1 },
      { distrito: "Madeira", distrito_slug: "madeira", concelho: "Calheta", concelho_slug: "calheta", total_locais: 11, total_gratuitos: 2 },
      { distrito: "Madeira", distrito_slug: "madeira", concelho: "Funchal", concelho_slug: "funchal", total_locais: 20, total_gratuitos: 5 },
    ];
    expect(toSeoConcelhos(rows).map((row) => row.slug)).toEqual(["calheta-acores", "calheta-madeira", "funchal"]);
    expect(concelhoPageSlug("lagoa", "faro", true)).toBe("lagoa-faro");
  });

  it("sends resources, monuments and viewpoints to /local/<slug>", () => {
    expect(getPlacePath({ id: "monumento:castelo-de-montalegre" })).toBe("/local/castelo-de-montalegre");
    expect(getPlacePath({ id: "recurso:museu-x" })).toBe("/local/museu-x");
    expect(getPlacePath({ id: "miradouro:serra" })).toBe("/local/serra");
    expect(getLocalSlug("comercio:cafe")).toBeNull();
    expect(getPlacePath({ id: "comercio:cafe" })).toBe("/locais/comercio%3Acafe");
    expect(getPlacePath({ id: "empresa:kayak" })).toBe("/empresas/kayak");
  });
});
