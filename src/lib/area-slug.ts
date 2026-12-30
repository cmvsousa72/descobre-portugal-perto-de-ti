/** Canonical path slug for national territorial pages. Do not remove spaces before slugifying. */
export function slugifyArea(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function municipalityBaseSlug(name: string): string {
  return slugifyArea(name.replace(/\s*\([^)]*\)$/, ""));
}
