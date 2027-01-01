import { describe, expect, it } from "vitest";
import { cmsActionConfig, cmsText, publicationFits, DEFAULT_HOME_CONTENT, homeContentSchema, localizeHomeText, parseHomeContent } from "@/lib/cms-home";

describe("homepage CMS", () => {
  it("uses the current original hero when no published content exists", () => {
    expect(parseHomeContent(null)).toEqual(DEFAULT_HOME_CONTENT);
  });
  it("rejects incomplete or oversized titles", () => {
    expect(homeContentSchema.safeParse({ titulo: { pt: "", en: "A" }, subtitulo: DEFAULT_HOME_CONTENT.subtitulo }).success).toBe(false);
    expect(homeContentSchema.safeParse({ ...DEFAULT_HOME_CONTENT, titulo: { pt: "a".repeat(181), en: "A" } }).success).toBe(false);
  });
  it("preserves translations and falls back to English for other languages", () => {
    const content = parseHomeContent({ ...DEFAULT_HOME_CONTENT, titulo: { pt: "Portugal", en: "Discover", fr: "Découvrez" } });
    expect(localizeHomeText(content.titulo, "pt")).toBe("Portugal");
    expect(localizeHomeText(content.titulo, "fr")).toBe("Découvrez");
    expect(localizeHomeText(content.titulo, "de")).toBe("Discover");
  });
});

describe("shared site CMS layout", () => {
  it("preserves old publications and the original links", () => {
    expect(parseHomeContent(DEFAULT_HOME_CONTENT)).toEqual(DEFAULT_HOME_CONTENT);
    expect(cmsActionConfig(undefined, "headerQr", "pt", "QR Grátis", "/kit-qr")).toEqual({ label: "QR Grátis", href: "/kit-qr", visible: true });
  });
  it("relabels legacy combined commerce links as the business area", () => {
    const old = {actions:{footerCommerce:{label:{pt:"Gastronomia e Comércio Local"},href:"/empresas" as const}}};
    expect(cmsActionConfig(old,"footerCommerce","pt","Para empresas","/empresas")).toEqual({label:"Para empresas",href:"/empresas",visible:true});
  });
  it("applies language, destination, visibility and text overrides", () => {
    const value = parseHomeContent({ ...DEFAULT_HOME_CONTENT, site: { texts: { tagline: { pt: "Descobre Portugal" } }, actions: { headerQr: { label: { pt: "Kit grátis" }, href: "/ajuda", hidden: true } } } });
    expect(cmsText(value.site, "tagline", "pt", "original")).toBe("Descobre Portugal");
    expect(cmsText(value.site, "tagline", "en", "original")).toBe("original");
    expect(cmsActionConfig(value.site, "headerQr", "pt", "QR Grátis", "/kit-qr")).toEqual({ label: "Kit grátis", href: "/ajuda", visible: false });
  });
  it("rejects unsafe or unknown destinations, preserving valid hero", () => {
    for (const href of ["javascript:alert(1)", "//example.com", "/admin/curadoria", "/nonexistent"]) {
      const bad = { ...DEFAULT_HOME_CONTENT, site: { actions: { headerQr: { href } } } };
      expect(homeContentSchema.safeParse(bad).success).toBe(false);
      expect(parseHomeContent(bad)).toEqual(DEFAULT_HOME_CONTENT);
    }
  });
  it("checks the UTF-8 publication size before saving", () => {
    expect(publicationFits(DEFAULT_HOME_CONTENT)).toBe(true);
    expect(publicationFits({ ...DEFAULT_HOME_CONTENT, subtitulo: { pt: "ç".repeat(6000), en: "Test" } })).toBe(false);
  });
});
