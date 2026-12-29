import { describe, expect, it } from "vitest";
import { buildRecordPatch, toDraftValue } from "@/lib/crm-record";

const stored = {
  id: "abc",
  created_at: "2026-12-01",
  nome: "Praia do Carvalho",
  freguesia: null,
  latitude: 37.08,
  verificado: false,
  website: "https://exemplo.pt",
};
const draftOf = (row: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(row).map(([key, value]) => [key, toDraftValue(value)]));

describe("curation record editor", () => {
  it("writes nothing when no field was changed", () => {
    expect(buildRecordPatch(stored, draftOf(stored))).toEqual({ ok: true, patch: {} });
  });

  it("writes only the changed fields, with numbers, booleans and emptied fields converted", () => {
    const draft = { ...draftOf(stored), freguesia: " Lagoa e Carvoeiro ", latitude: "37,1", verificado: true, website: "" };
    expect(buildRecordPatch(stored, draft)).toEqual({
      ok: true,
      patch: { freguesia: "Lagoa e Carvoeiro", latitude: 37.1, verificado: true, website: null },
    });
  });

  it("never writes automatic columns and refuses text in a number field", () => {
    const tampered = { ...draftOf(stored), id: "other", created_at: "2020-01-01" };
    expect(buildRecordPatch(stored, tampered)).toEqual({ ok: true, patch: {} });
    expect(buildRecordPatch(stored, { ...draftOf(stored), latitude: "norte" }).ok).toBe(false);
  });
});
