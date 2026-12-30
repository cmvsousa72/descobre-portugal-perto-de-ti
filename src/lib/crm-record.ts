/** Columns the database fills in by itself; shown in the curation editor but never written. */
export const READ_ONLY_RECORD_FIELDS: readonly string[] = ["id", "created_at", "updated_at"];

export type RecordFieldKind = "boolean" | "number" | "json" | "text";
export type RecordDraft = Record<string, string | boolean>;

const NUMBER_FIELDS = new Set(["latitude","longitude","altitude_metros","extensao_km","valor"]);
const BOOLEAN_FIELDS = new Set(["verificado","acessivel_carrinhos","casas_de_banho","estacionamento","destaque"]);
export function getFieldKind(value: unknown, key?: string): RecordFieldKind {
  if (value == null && key && NUMBER_FIELDS.has(key)) return "number";
  if (value == null && key && BOOLEAN_FIELDS.has(key) && key !== "estacionamento") return "boolean";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  if (value !== null && typeof value === "object") return "json";
  return "text";
}

export function toDraftValue(value: unknown): string | boolean {
  if (typeof value === "boolean") return value;
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export type RecordPatchResult =
  | { ok: true; patch: Record<string, unknown> }
  | { ok: false; message: string };

/**
 * The changes to write for an edited record: only columns whose value differs from the stored one,
 * an emptied field as null, numbers accepted with a decimal comma, and never an automatic column.
 */
export function buildRecordPatch(original: Record<string, unknown>, draft: RecordDraft): RecordPatchResult {
  const patch: Record<string, unknown> = {};
  for (const key of Object.keys(original)) {
    if (READ_ONLY_RECORD_FIELDS.includes(key)) continue;
    const next = draft[key];
    if (next === undefined || next === toDraftValue(original[key])) continue;
    const kind = getFieldKind(original[key], key);
    if (kind === "boolean") {
      patch[key] = next === true;
      continue;
    }
    const text = typeof next === "string" ? next.trim() : "";
    if (text === "") {
      patch[key] = null;
    } else if (kind === "number") {
      const parsed = Number(text.replace(",", "."));
      if (!Number.isFinite(parsed) || (key === "latitude" && Math.abs(parsed)>90) || (key === "longitude" && Math.abs(parsed)>180)) return { ok: false, message: `O campo "${key}" tem de ser um número.` };
      patch[key] = parsed;
    } else if (kind === "json") {
      try {
        patch[key] = JSON.parse(text) as unknown;
      } catch {
        return { ok: false, message: `O campo "${key}" não tem um formato válido.` };
      }
    } else {
      patch[key] = text;
    }
  }
  return { ok: true, patch };
}
