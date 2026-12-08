import { describe, expect, it } from "vitest";
import { CONTACT_EMAIL } from "@/lib/contact";
import { resolveSupabaseUrl } from "@/lib/supabase";

describe("Supabase project URL", () => {
  const project = "https://iqzrbkqbueheumabtbuk.supabase.co";

  it("falls back to the project URL when the configured value is empty or blank", () => {
    expect(resolveSupabaseUrl(undefined)).toBe(project);
    expect(resolveSupabaseUrl("   ")).toBe(project);
  });

  it("never uses the bare supabase.co site as the project URL", () => {
    expect(resolveSupabaseUrl("https://supabase.co")).toBe(project);
    expect(resolveSupabaseUrl("https://www.supabase.co/")).toBe(project);
    expect(resolveSupabaseUrl("supabase.co")).toBe(project);
  });

  it("keeps a configured project URL, trimmed", () => {
    expect(resolveSupabaseUrl(" https://iqzrbkqbueheumabtbuk.supabase.co/ ")).toBe(project);
  });
});

describe("Official contact", () => {
  it("uses geral@portugal365.pt for contact and support", () => {
    expect(CONTACT_EMAIL).toBe("geral@portugal365.pt");
  });
});
