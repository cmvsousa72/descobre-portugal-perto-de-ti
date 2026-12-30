import { describe, expect, it } from "vitest";
import { DEFAULT_HOME_CONTENT, homeContentSchema, localizeHomeText, parseHomeContent } from "@/lib/cms-home";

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
