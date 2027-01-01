import { ownPhoto } from "@/lib/place-cover";

export const PHOTO_TABLES = ["recursos_turisticos", "monumentos", "miradouros"] as const;
export type PhotoTable = typeof PHOTO_TABLES[number];
export const PHOTO_FOLDERS = [...PHOTO_TABLES, "curadoria", "comercio_local_sugestoes"] as const;
export type PhotoFolder = typeof PHOTO_FOLDERS[number];
export const PHOTO_BUCKET = "fotos-oficiais";
export const PHOTO_PAGE_SIZE = 24;
export const MAX_INPUT_BYTES = 15 * 1024 * 1024;
export const MAX_PHOTO_BYTES = 600 * 1024;
export const PHOTO_MIMES = ["image/jpeg", "image/png", "image/webp"] as const;
export interface PhotoRecord {
  table: PhotoTable;
  id: string;
  nome: string;
  slug: string;
  distrito: string;
  concelho: string;
  imagem_url: string | null;
  estado_funcionamento?: string | null;
  verificado?: boolean | null;
}

/** Visibility condition used by the public inventory policies. Unknown fields are not classified. */
export function isPhotoRecordUnpublished(row: PhotoRecord): boolean {
  return row.estado_funcionamento !== undefined && row.verificado !== undefined &&
    !(row.estado_funcionamento === "ativo" && row.verificado === true);
}

export function recordKey(row: PhotoRecord): string {
  return `${row.table}:${row.id}`;
}

export function isPhotoTable(value: unknown): value is PhotoTable {
  return PHOTO_TABLES.some((table) => table === value);
}

export function validPhotoAddress(value: unknown): string {
  const clean = ownPhoto(value);
  if (!clean) return "";
  try {
    const url = new URL(clean);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname || url.hostname === "unsplash.com" || url.hostname.endsWith(".unsplash.com")) return "";
    return clean;
  } catch {
    return "";
  }
}

export function photoCounts(rows: readonly PhotoRecord[]) {
  const addressCounts = new Map<string, number>();
  let missing = 0, invalid = 0;
  for (const row of rows) {
    if (!row.imagem_url?.trim()) { missing++; continue; }
    const url = validPhotoAddress(row.imagem_url);
    if (!url) { invalid++; continue; }
    addressCounts.set(url, (addressCounts.get(url) ?? 0) + 1);
  }
  const repeated = new Set([...addressCounts].filter(([, count]) => count > 1).map(([url]) => url));
  return { missing, invalid, repeated, matched: rows.filter((row) => repeated.has(validPhotoAddress(row.imagem_url))).length };
}

export function photoFileError(file: Pick<File, "type" | "size">): string | null {
  if (!PHOTO_MIMES.some((mime) => mime === file.type)) return "Escolhe uma imagem JPEG, PNG ou WebP.";
  if (!file.size || file.size > MAX_INPUT_BYTES) return "Escolhe uma imagem até 15 MB.";
  return null;
}

export function photoStoragePath(table: PhotoTable, slug: string, unique: string, mime: string): string {
  const clean = slug.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100) || "local";
  if (!isPhotoTable(table) || !/^[a-z0-9-]{8,80}$/i.test(unique)) throw new Error("Identificador de imagem inválido.");
  const ext = mime === "image/webp" ? "webp" : mime === "image/jpeg" ? "jpg" : null;
  if (!ext) throw new Error("Formato de imagem otimizada inválido.");
  return `${table}/${clean}-${unique}.${ext}`;
}

export function photoDimensions(width: number, height: number, maxEdge: number) {
  if (width <= 0 || height <= 0 || maxEdge <= 0 || ![width,height,maxEdge].every(Number.isFinite)) throw new Error("Dimensões inválidas.");
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** The preview project uses the same Supabase; only the official domains may write from this editor. */
export function isPhotoProductionHost(hostname: string) {
  return ["portugal365.pt", "www.portugal365.pt"].includes(hostname);
}

/** Client-side resizing keeps new uploads small and removes embedded metadata. Never modifies originals. */
export async function optimizePhoto(file: File): Promise<Blob> {
  const invalid = photoFileError(file);
  if (invalid) throw new Error(invalid);
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    if (image.naturalWidth * image.naturalHeight > 60_000_000) throw new Error("Imagem demasiado grande para processar neste dispositivo.");
    const canvas = document.createElement("canvas");
    for (const maxEdge of [1600, 1280, 960]) {
      const size = photoDimensions(image.naturalWidth, image.naturalHeight, maxEdge);
      canvas.width = size.width; canvas.height = size.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Este navegador não permite otimizar imagens.");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, size.width, size.height);
      ctx.drawImage(image, 0, 0, size.width, size.height);
      for (const quality of [0.82, 0.68, 0.52]) {
        const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
        let blob = await encode("image/webp");
        if (blob?.type !== "image/webp") blob = await encode("image/jpeg");
        if (blob && blob.size <= MAX_PHOTO_BYTES && ["image/jpeg","image/webp"].includes(blob.type)) return blob;
      }
    }
    throw new Error("Não foi possível reduzir a fotografia para 600 KB. Escolhe uma versão mais pequena.");
  } finally { URL.revokeObjectURL(objectUrl); }
}
