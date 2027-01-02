import type { PhotoFolder, PhotoRecord } from "@/lib/crm-photos";

export type LibraryRecord = Omit<PhotoRecord, "table"> & { table: PhotoFolder };
export type LibraryFile = { path: string; url: string; size: number; name: string };
export type NamedLibraryFile = LibraryFile & {
  label: string;
  detail: string;
  match: "associated" | "candidate" | "unknown";
  records: LibraryRecord[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_SUFFIX = /-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt").replace(/[-_]+/g, " ").trim();
}

/** Compare the exact origin and decoded object path, not a filename on a different host. */
function objectKey(value: string | null) {
  if (!value) return "";
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password) return "";
    const path = decodeURIComponent(url.pathname);
    if (!path.startsWith("/storage/v1/object/public/fotos-oficiais/")) return "";
    return url.origin + path;
  } catch { return ""; }
}

function add(index: Map<string, LibraryRecord[]>, key: string, row: LibraryRecord) {
  if (!key || !row.nome.trim()) return;
  const list = index.get(key) ?? [];
  if (!list.some(item => item.table === row.table && item.id === row.id)) list.push(row);
  index.set(key, list);
}

/** A storage identifier suggests a local, but only a current image URL establishes an association.
 * Neither case constitutes an editorial validation of the image or its licence. */
export function nameLibraryFiles(files: readonly LibraryFile[], records: readonly LibraryRecord[]): NamedLibraryFile[] {
  const byUrl = new Map<string, LibraryRecord[]>(), byId = new Map<string, LibraryRecord[]>(), bySlug = new Map<string, LibraryRecord[]>();
  for (const row of records) {
    add(byUrl, objectKey(row.imagem_url), row);
    if (row.id) add(byId, row.table + "/" + row.id.toLowerCase(), row);
    if (row.slug) add(bySlug, row.table + "/" + row.slug.toLowerCase(), row);
  }
  return files.map(file => {
    const folder = file.path.split("/")[0];
    const stem = file.name.replace(/\.[^.]+$/, "").toLowerCase();
    const linked = byUrl.get(objectKey(file.url)) ?? [];
    const candidates = UUID.test(stem)
      ? byId.get(folder + "/" + stem) ?? []
      : bySlug.get(folder + "/" + stem.replace(UUID_SUFFIX, "")) ?? [];
    const match = linked.length ? "associated" : candidates.length ? "candidate" : "unknown";
    const matches = linked.length ? linked : candidates;
    const firstMatch = matches[0];
    const label = firstMatch
      ? (match === "candidate" ? "Possível: " : "") + firstMatch.nome + (matches.length > 1 ? " +" + (matches.length - 1) : "")
      : "Fotografia por identificar";
    const municipalities = [...new Set(matches.map(row => row.concelho).filter(Boolean))].join(" · ");
    const status = match === "associated" ? (matches.length > 1 ? matches.length + " fichas associadas" : "Associada à ficha") :
      match === "candidate" ? "Identificador a confirmar" : "Sem ficha identificada";
    return { ...file, label, detail: [municipalities, status].filter(Boolean).join(" · "), match, records: matches };
  });
}

export function filterLibraryFiles(files: readonly NamedLibraryFile[], query: string, preferred?: string) {
  const term = normalize(query);
  function selected(file: NamedLibraryFile) {
    return preferred != null && file.records.some(row => row.table + ":" + row.id === preferred);
  }
  return files.filter(file => !term || [
    file.name, file.label, file.detail, ...file.records.flatMap(row => [row.nome, row.slug, row.concelho, row.distrito]),
  ].some(value => normalize(value).includes(term))).sort((a,b) =>
    Number(selected(b)) - Number(selected(a)) ||
    Number(a.match === "unknown") - Number(b.match === "unknown") ||
    a.label.localeCompare(b.label, "pt") || a.path.localeCompare(b.path));
}
