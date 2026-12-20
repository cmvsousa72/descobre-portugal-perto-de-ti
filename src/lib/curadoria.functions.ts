import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { PONTOS_VIEW } from "@/lib/pontos-interesse";
import { resolveSupabaseUrl } from "@/lib/supabase";

export interface CuradoriaItem {
  id: string;
  slug: string;
  nome: string;
  concelho: string;
  distrito: string;
  categoria: string;
  tabela: "recursos_turisticos" | "monumentos" | "miradouros";
  colunaFoto: "imagem_url" | "foto_url";
  fotoAtual: string;
}

function readServerEnv(name: string): string {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return (proc?.env?.[name] ?? "").trim();
}

function getAdminClient() {
  const url = resolveSupabaseUrl(readServerEnv("VITE_SUPABASE_URL") || readServerEnv("SUPABASE_URL"));
  const serviceKey = readServerEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!serviceKey) {
    throw new Error("Falta a variável SUPABASE_SERVICE_ROLE_KEY no servidor (Vercel).");
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function verifyPin(pin: string): void {
  const expected = readServerEnv("CURADORIA_PIN") || readServerEnv("ADMIN_PIN") || "portugal365";
  if (!pin || pin.trim() !== expected) {
    throw new Error("PIN de curadoria inválido.");
  }
}

function extractSlugFromInput(raw: string): string {
  const trimmed = raw.trim();
  const localMatch = trimmed.match(/\/local\/([^/?#]+)/i);
  if (localMatch?.[1]) return decodeURIComponent(localMatch[1]);
  const locaisMatch = trimmed.match(/\/locais\/(?:recurso|monumento|miradouro)%3A([^/?#]+)|\/locais\/(?:recurso|monumento|miradouro):([^/?#]+)/i);
  if (locaisMatch?.[1] || locaisMatch?.[2]) return decodeURIComponent(locaisMatch[1] ?? locaisMatch[2] ?? "");
  return trimmed;
}

function detectTableAndColumn(row: Record<string, unknown>): {
  tabela: "recursos_turisticos" | "monumentos" | "miradouros";
  colunaFoto: "imagem_url" | "foto_url";
} {
  const origem = String(row["origem_tabela"] ?? row["tabela_origem"] ?? row["tabela"] ?? row["tipo_ponto"] ?? row["categoria"] ?? "").toLowerCase();
  if (origem.includes("monumento")) {
    return { tabela: "monumentos", colunaFoto: "foto_url" in row ? "foto_url" : "imagem_url" };
  }
  if (origem.includes("miradouro")) {
    return { tabela: "miradouros", colunaFoto: "foto_url" in row ? "foto_url" : "imagem_url" };
  }
  return { tabela: "recursos_turisticos", colunaFoto: "imagem_url" in row ? "imagem_url" : "foto_url" };
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
const searchSchema = z.object({
  pin: z.string().min(1).max(100),
  query: z.string().min(1).max(300),
});

export const searchCuradoriaPlaces = createServerFn({ method: "POST" })
  .inputValidator((data) => searchSchema.parse(data))
  .handler(async ({ data }): Promise<CuradoriaItem[]> => {
    verifyPin(data.pin);
    const admin = getAdminClient();
    const cleaned = extractSlugFromInput(data.query);

    const { data: bySlug } = await admin
      .from(PONTOS_VIEW)
      .select("*")
      .eq("slug", cleaned)
      .limit(10)
      .returns<Record<string, unknown>[]>();

    let rows = bySlug ?? [];
    if (rows.length === 0) {
      const { data: byName, error } = await admin
        .from(PONTOS_VIEW)
        .select("*")
        .or(`nome.ilike.%${cleaned}%,concelho.ilike.%${cleaned}%,slug.ilike.%${cleaned}%`)
        .order("nome", { ascending: true })
        .limit(25)
        .returns<Record<string, unknown>[]>();
      if (error) throw new Error(error.message);
      rows = byName ?? [];
    }

    return rows.map((row) => {
      const { tabela, colunaFoto } = detectTableAndColumn(row);
      const foto = String(row["imagem_url"] ?? row["foto_url"] ?? row["foto_capa"] ?? row["imagem"] ?? "").trim();
      return {
        id: String(row["id"] ?? row["slug"] ?? ""),
        slug: String(row["slug"] ?? ""),
        nome: String(row["nome"] ?? row["titulo"] ?? ""),
        concelho: String(row["concelho"] ?? ""),
        distrito: String(row["distrito"] ?? ""),
        categoria: String(row["categoria"] ?? tabela),
        tabela,
        colunaFoto,
        fotoAtual: foto,
      };
    });
  });

const uploadSchema = z.object({
  pin: z.string().min(1).max(100),
  slug: z.string().min(1).max(200),
  fileName: z.string().min(1).max(200),
  mimeType: z.string().regex(/^image\/(jpeg|jpg|png|webp)$/i),
  base64: z.string().min(10).max(8_000_000),
});

export const uploadCuradoriaPhoto = createServerFn({ method: "POST" })
  .inputValidator((data) => uploadSchema.parse(data))
  .handler(async ({ data }): Promise<{ url: string }> => {
    verifyPin(data.pin);
    const admin = getAdminClient();
    const ext = data.mimeType.toLowerCase().includes("png") ? "png" : data.mimeType.toLowerCase().includes("webp") ? "webp" : "jpg";
    const safeSlug = data.slug.replace(/[^a-z0-9-]+/gi, "-").toLowerCase();
    const storagePath = `curadoria/${safeSlug}-${Date.now()}.${ext}`;
    const bytes = base64ToBytes(data.base64);

    const { error: uploadError } = await admin.storage
      .from("fotos-oficiais")
      .upload(storagePath, bytes, { contentType: data.mimeType, upsert: true });

    if (uploadError) throw new Error(`Erro no upload: ${uploadError.message}`);

    const { data: pub } = admin.storage.from("fotos-oficiais").getPublicUrl(storagePath);
    return { url: pub.publicUrl };
  });

const updateSchema = z.object({
  pin: z.string().min(1).max(100),
  id: z.string().min(1).max(200),
  slug: z.string().min(1).max(200),
  tabela: z.enum(["recursos_turisticos", "monumentos", "miradouros"]),
  colunaFoto: z.enum(["imagem_url", "foto_url"]),
  novaUrl: z.string().url().startsWith("https://"),
});

export const updateCuradoriaPhoto = createServerFn({ method: "POST" })
  .inputValidator((data) => updateSchema.parse(data))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    verifyPin(data.pin);
    const admin = getAdminClient();

    const tryTables: Array<"recursos_turisticos" | "monumentos" | "miradouros"> = [
      data.tabela,
      ...(["recursos_turisticos", "monumentos", "miradouros"] as const).filter((t) => t !== data.tabela),
    ];

    for (const table of tryTables) {
      const col = table === "recursos_turisticos" ? "imagem_url" : "foto_url";
      const { data: updated, error } = await admin
        .from(table)
        .update({ [col]: data.novaUrl })
        .eq("slug", data.slug)
        .select("slug");
      if (!error && updated && updated.length > 0) {
        return { ok: true };
      }
    }

    throw new Error("Não foi possível atualizar o registo nas tabelas (verifica se o slug existe).");
  });
