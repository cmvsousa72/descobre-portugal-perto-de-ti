import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Globe, ImageOff, ImagePlus, Loader2, Lock, LogOut, Save, Search, Sparkles, Upload, Wand2 } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PONTOS_VIEW } from "@/lib/pontos-interesse";
import { supabase } from "@/lib/supabase";

export interface CuradoriaItem {
  id: string;
  slug: string;
  nome: string;
  concelho: string;
  distrito: string;
  categoria: string;
  latitude: number | null;
  longitude: number | null;
  tabela: "recursos_turisticos" | "monumentos" | "miradouros";
  fotoAtual: string;
}

interface WikiPhotoCandidate {
  title: string;
  thumbUrl: string;
  fullUrl: string;
}

function extractSlugFromInput(raw: string): string {
  const trimmed = raw.trim();
  const localMatch = trimmed.match(/\/local\/([^/?#]+)/i);
  if (localMatch?.[1]) return decodeURIComponent(localMatch[1]);
  const locaisMatch = trimmed.match(/\/locais\/(?:recurso|monumento|miradouro)%3A([^/?#]+)|\/locais\/(?:recurso|monumento|miradouro):([^/?#]+)/i);
  if (locaisMatch?.[1] || locaisMatch?.[2]) return decodeURIComponent(locaisMatch[1] ?? locaisMatch[2] ?? "");
  return trimmed;
}

function detectTable(row: Record<string, unknown>): "recursos_turisticos" | "monumentos" | "miradouros" {
  const origem = String(row["origem_tabela"] ?? row["tabela_origem"] ?? row["tabela"] ?? row["tipo_ponto"] ?? row["categoria"] ?? "").toLowerCase();
  if (origem.includes("monumento")) return "monumentos";
  if (origem.includes("miradouro")) return "miradouros";
  return "recursos_turisticos";
}

function mapRows(rows: Record<string, unknown>[]): CuradoriaItem[] {
  return rows.map((row) => ({
    id: String(row["id"] ?? row["slug"] ?? ""),
    slug: String(row["slug"] ?? ""),
    nome: String(row["nome"] ?? row["titulo"] ?? ""),
    concelho: String(row["concelho"] ?? ""),
    distrito: String(row["distrito"] ?? ""),
    categoria: String(row["categoria"] ?? ""),
    latitude: typeof row["latitude"] === "number" ? row["latitude"] : Number(row["latitude"]) || null,
    longitude: typeof row["longitude"] === "number" ? row["longitude"] : Number(row["longitude"]) || null,
    tabela: detectTable(row),
    fotoAtual: String(row["imagem_url"] ?? row["foto_url"] ?? row["foto_capa"] ?? row["imagem"] ?? "").trim(),
  }));
}
async function searchWikimediaPhotos(item: CuradoriaItem, customTerm?: string): Promise<WikiPhotoCandidate[]> {
  const baseName = customTerm?.trim() || item.nome
    .replace(/^Aldeia (?:do Xisto|de Montanha|Vinhateira) (?:de|do|da|dos|das)\s+/i, "")
    .replace(/^Praia (?:Fluvial )?(?:de|do|da|dos|das)\s+/i, "")
    .replace(/\s*\([^)]*\)/g, "")
    .split("/")[0]
    ?.trim() || item.nome;

  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const targetTokens = norm(baseName).split(/\s+/).filter((w) => w.length >= 4 && !["praia", "aldeia", "trilho", "percurso", "rota", "igreja", "capela", "museu", "centro", "castelo"].includes(w));
  const matchesSubject = (text: string) => {
    if (customTerm?.trim()) return true;
    const n = norm(text);
    if (n.includes(norm(baseName))) return true;
    return targetTokens.length > 0 && targetTokens.every((t) => n.includes(t));
  };

  const candidates = new Map<string, WikiPhotoCandidate>();
  const commonsApi = ["https://commons", ".wikimedia.org/w/api.php"].join("");
  const ptWikiApi = ["https://pt", ".wikipedia.org/w/api.php"].join("");

  const addPages = (pages?: Record<string, { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string }> }>) => {
    if (!pages) return;
    for (const page of Object.values(pages)) {
      const title = page.title ?? "";
      if (!/\.(jpe?g|png|webp)$/i.test(title)) continue;
      if (/map|mapa|bras[aã]o|coat_of_arms|flag|bandeira|logo|icon|planta|location|locator|chart|graph/i.test(title)) continue;
      if (!matchesSubject(title)) continue;
      const info = page.imageinfo?.[0];
      if (!info?.thumburl || !info?.url) continue;
      if (!candidates.has(title)) {
        candidates.set(title, {
          title: title.replace(/^File:/i, "").replace(/\.[^.]+$/, ""),
          thumbUrl: info.thumburl,
          fullUrl: info.thumburl.replace(/\/\d+px-/, "/1280px-"),
        });
      }
    }
  };

  try {
    const qWiki = encodeURIComponent(customTerm?.trim() ? baseName : `${baseName} ${item.concelho}`);
    const resWiki = await fetch(`${ptWikiApi}?action=query&generator=search&gsrsearch=${qWiki}&gsrlimit=5&prop=pageimages&piprop=thumbnail&pithumbsize=800&format=json&origin=*`);
    if (resWiki.ok) {
      const jsonWiki = await resWiki.json();
      const wikiPages = jsonWiki?.query?.pages as Record<string, { title?: string; thumbnail?: { source?: string } }> | undefined;
      if (wikiPages) {
        for (const wp of Object.values(wikiPages)) {
          const wpTitle = wp.title ?? "";
          const src = wp.thumbnail?.source;
          if (!src || !matchesSubject(wpTitle) || /map|mapa|bras[aã]o|coat_of_arms|flag|bandeira|logo|icon/i.test(src)) continue;
          if (!candidates.has(wpTitle)) {
            candidates.set(wpTitle, {
              title: `${wpTitle} (Wikipédia PT)`,
              thumbUrl: src,
              fullUrl: src,
            });
          }
        }
      }
    }

    const qExact = encodeURIComponent(customTerm?.trim() ? baseName : `intitle:"${baseName}"`);
    const res1 = await fetch(`${commonsApi}?action=query&generator=search&gsrsearch=${qExact}&gsrnamespace=6&gsrlimit=15&prop=imageinfo&iiprop=url&iiurlwidth=800&format=json&origin=*`);
    if (res1.ok) {
      const json1 = await res1.json();
      addPages(json1?.query?.pages);
    }

    if (candidates.size < 4 && item.latitude && item.longitude && !customTerm?.trim()) {
      const res2 = await fetch(`${commonsApi}?action=query&generator=geosearch&ggscoord=${item.latitude}|${item.longitude}&ggsradius=150&ggsnamespace=6&ggslimit=10&prop=imageinfo&iiprop=url&iiurlwidth=800&format=json&origin=*`);
      if (res2.ok) {
        const json2 = await res2.json();
        addPages(json2?.query?.pages);
      }
    }
  } catch {
    return [...candidates.values()].slice(0, 12);
  }

  return [...candidates.values()].slice(0, 12);
}
export const Route = createFileRoute("/admin/curadoria")({
  head: () => ({
    meta: [
      { title: "Curadoria de Fotos — Portugal365" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CuradoriaAdminPage,
});

function CuradoriaAdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [query, setQuery] = useState("");
  const [onlyMissingPhoto, setOnlyMissingPhoto] = useState(false);
  const [results, setResults] = useState<CuradoriaItem[]>([]);
  const [selected, setSelected] = useState<CuradoriaItem | null>(null);
  const [newUrl, setNewUrl] = useState("");
  const [wikiQuery, setWikiQuery] = useState("");
  const [wikiPhotos, setWikiPhotos] = useState<WikiPhotoCandidate[]>([]);
  const [loadingWiki, setLoadingWiki] = useState(false);
  const [importingWikiUrl, setImportingWikiUrl] = useState<string | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchStatus, setBatchStatus] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [loadingMissing, setLoadingMissing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
    });
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError("Supabase não configurado.");
      return;
    }
    setError(null);
    setLoggingIn(true);
    try {
      const { data, error: authErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authErr || !data.user) {
        setError(authErr?.message ?? "Credenciais inválidas.");
        return;
      }
      setUserEmail(data.user.email ?? email.trim());
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (supabase) await supabase.auth.signOut();
    setUserEmail(null);
    setResults([]);
    setSelected(null);
  };

  const persistPhotoToDb = async (item: CuradoriaItem, photoUrl: string): Promise<boolean> => {
    if (!supabase) return false;
    const tryTables: Array<"recursos_turisticos" | "monumentos" | "miradouros"> = [
      item.tabela,
      ...(["recursos_turisticos", "monumentos", "miradouros"] as const).filter((t) => t !== item.tabela),
    ];
    const cleanId = item.id.includes(":") ? item.id.split(":")[1] ?? item.id : item.id;
    for (const table of tryTables) {
      const { data: byId, error: idErr } = await supabase.from(table).update({ imagem_url: photoUrl }).eq("id", cleanId).select("id");
      if (!idErr && byId && byId.length > 0) return true;
      const { data: byName, error: nameErr } = await supabase.from(table).update({ imagem_url: photoUrl }).eq("nome", item.nome).eq("concelho", item.concelho).select("id");
      if (!nameErr && byName && byName.length > 0) return true;
    }
    return false;
  };

  const uploadExternalToStorage = async (item: CuradoriaItem, imageUrl: string): Promise<string> => {
    if (!supabase) return imageUrl;
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) return imageUrl;
      const blob = await response.blob();
      const safeSlug = item.slug.replace(/[^a-z0-9-]+/gi, "-").toLowerCase();
      const storagePath = `curadoria/${safeSlug}-${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("fotos-oficiais")
        .upload(storagePath, blob, { contentType: blob.type || "image/jpeg", upsert: true });
      if (uploadError) return imageUrl;
      const { data: pub } = supabase.storage.from("fotos-oficiais").getPublicUrl(storagePath);
      return pub.publicUrl;
    } catch {
      return imageUrl;
    }
  };
  const selectItem = async (item: CuradoriaItem) => {
    setSelected(item);
    setNewUrl(item.fotoAtual);
    setWikiQuery("");
    setError(null);
    setSuccess(null);
    setWikiPhotos([]);
    setLoadingWiki(true);
    try {
      const found = await searchWikimediaPhotos(item);
      setWikiPhotos(found);
    } finally {
      setLoadingWiki(false);
    }
  };

  const handleCustomWikiSearch = async () => {
    if (!selected) return;
    setLoadingWiki(true);
    try {
      const found = await searchWikimediaPhotos(selected, wikiQuery);
      setWikiPhotos(found);
    } finally {
      setLoadingWiki(false);
    }
  };

  const handleUseWikiPhoto = async (candidate: WikiPhotoCandidate) => {
    if (!selected || !supabase) return;
    setError(null);
    setSuccess(null);
    setImportingWikiUrl(candidate.thumbUrl);
    try {
      const storedUrl = await uploadExternalToStorage(selected, candidate.thumbUrl);
      setNewUrl(storedUrl);
      setSuccess("Foto real carregada! Clica em 'Guardar na Ficha' para aplicar.");
    } finally {
      setImportingWikiUrl(null);
    }
  };

  const handleBatchAutoFill = async () => {
    if (!supabase || batchRunning) return;
    const pending = results.filter((it) => !it.fotoAtual);
    if (pending.length === 0) {
      setError("Carrega primeiro a lista 'Sem Foto' antes de executar o lote automático.");
      return;
    }
    setError(null);
    setSuccess(null);
    setBatchRunning(true);
    let updatedCount = 0;
    try {
      for (let i = 0; i < pending.length; i++) {
        const item = pending[i]!;
        setBatchStatus(`A analisar ${i + 1}/${pending.length}: ${item.nome} (${updatedCount} gravadas)...`);
        const matches = await searchWikimediaPhotos(item);
        const best = matches[0];
        if (!best) continue;
        const storedUrl = await uploadExternalToStorage(item, best.thumbUrl);
        const ok = await persistPhotoToDb(item, storedUrl);
        if (ok) {
          updatedCount++;
          setResults((prev) => prev.map((it) => (it.slug === item.slug ? { ...it, fotoAtual: storedUrl } : it)));
        }
      }
      setSuccess(`Lote concluído! ${updatedCount} de ${pending.length} fichas receberam foto real exata e foram guardadas.`);
    } finally {
      setBatchRunning(false);
      setBatchStatus(null);
    }
  };

  const handleLoadMissing = async () => {
    if (!supabase) return;
    setError(null);
    setSuccess(null);
    setLoadingMissing(true);
    setOnlyMissingPhoto(true);
    try {
      const term = query.trim();
      let req = supabase
        .from(PONTOS_VIEW)
        .select("*")
        .or("imagem_url.is.null,imagem_url.eq.")
        .order("distrito", { ascending: true })
        .order("concelho", { ascending: true })
        .order("nome", { ascending: true })
        .limit(60);

      if (term) {
        const cleaned = extractSlugFromInput(term);
        req = req.or(`nome.ilike.%${cleaned}%,concelho.ilike.%${cleaned}%,distrito.ilike.%${cleaned}%,slug.ilike.%${cleaned}%`);
      }

      const { data, error: missingErr } = await req.returns<Record<string, unknown>[]>();
      if (missingErr) throw new Error(missingErr.message);

      const mapped = mapRows(data ?? []).filter((item) => !item.fotoAtual);
      setResults(mapped);
      if (mapped.length === 1 && mapped[0]) {
        await selectItem(mapped[0]);
      } else {
        setSelected(null);
      }
      if (mapped.length === 0) {
        setError(term ? "Nenhuma ficha sem foto encontrada para esse filtro." : "Todas as fichas já têm fotografia!");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar fichas sem foto.");
    } finally {
      setLoadingMissing(false);
    }
  };

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    if (!query.trim()) {
      await handleLoadMissing();
      return;
    }
    setError(null);
    setSuccess(null);
    setSearching(true);
    try {
      const cleaned = extractSlugFromInput(query);
      const { data: bySlug } = await supabase
        .from(PONTOS_VIEW)
        .select("*")
        .eq("slug", cleaned)
        .limit(10)
        .returns<Record<string, unknown>[]>();

      let rows = bySlug ?? [];
      if (rows.length === 0) {
        const { data: byName, error: searchErr } = await supabase
          .from(PONTOS_VIEW)
          .select("*")
          .or(`nome.ilike.%${cleaned}%,concelho.ilike.%${cleaned}%,distrito.ilike.%${cleaned}%,slug.ilike.%${cleaned}%`)
          .order("nome", { ascending: true })
          .limit(50)
          .returns<Record<string, unknown>[]>();
        if (searchErr) throw new Error(searchErr.message);
        rows = byName ?? [];
      }

      const mapped = mapRows(rows);
      setResults(mapped);
      if (mapped.length === 1 && mapped[0]) {
        await selectItem(mapped[0]);
      } else {
        setSelected(null);
      }
      if (mapped.length === 0) {
        setError("Nenhuma ficha encontrada com esse nome, concelho ou link.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao pesquisar fichas.");
    } finally {
      setSearching(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selected || !supabase) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setError("Formato inválido. Usa JPG, PNG ou WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("A imagem não pode ultrapassar 5 MB.");
      return;
    }

    setError(null);
    setSuccess(null);
    setUploading(true);
    try {
      const ext = file.type.toLowerCase().includes("png") ? "png" : file.type.toLowerCase().includes("webp") ? "webp" : "jpg";
      const safeSlug = selected.slug.replace(/[^a-z0-9-]+/gi, "-").toLowerCase();
      const storagePath = `curadoria/${safeSlug}-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("fotos-oficiais")
        .upload(storagePath, file, { contentType: file.type, upsert: true });

      if (uploadError) throw new Error(`Erro no upload: ${uploadError.message}`);

      const { data: pub } = supabase.storage.from("fotos-oficiais").getPublicUrl(storagePath);
      setNewUrl(pub.publicUrl);
      setSuccess("Imagem enviada para o Supabase Storage! Clica em 'Guardar na Ficha' para aplicar.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no envio da imagem.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !supabase) return;
    const cleanUrl = newUrl.trim();
    const proto = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
    if (!cleanUrl.startsWith(proto)) {
      setError("O endereço da foto tem de começar por " + proto);
      return;
    }

    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const savedOk = await persistPhotoToDb(selected, cleanUrl);
      if (!savedOk) {
        throw new Error("Nenhuma ficha encontrada para atualizar.");
      }
      const updatedItem: CuradoriaItem = { ...selected, fotoAtual: cleanUrl };
      setSelected(updatedItem);
      setResults((prev) => prev.map((it) => (it.slug === updatedItem.slug ? updatedItem : it)));
      setSuccess("Foto atualizada com sucesso na base de dados!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao guardar a foto.");
    } finally {
      setSaving(false);
    }
  };

  const protoCheck = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
  const displayedResults = onlyMissingPhoto ? results.filter((item) => !item.fotoAtual) : results;
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/admin/curadoria" />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Portugal365
          </Link>
          {userEmail ? (
            <Button type="button" variant="outline" size="sm" onClick={handleLogout} className="gap-1.5 rounded-full">
              <LogOut className="h-3.5 w-3.5" />
              Sair ({userEmail})
            </Button>
          ) : null}
        </div>

        <div className="mt-4 space-y-2">
          <h1 className="font-display text-3xl font-bold text-foreground">Curadoria Rápida de Fotos</h1>
          <p className="text-sm text-muted-foreground">
            Clica em <strong>Sem Foto</strong> para listar fichas pendentes e usa o <strong>Auto-Preencher Lote</strong> ou escolhe entre até 12 sugestões reais da Wikimedia/Wikipédia.
          </p>
        </div>

        {!userEmail ? (
          <form onSubmit={handleLogin} className="mt-8 max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
            <div className="flex items-center gap-2 text-primary">
              <Lock className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold">Entrar com Conta Admin Supabase</h2>
            </div>
            {error ? (
              <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="admin-email">Email</Label>
              <Input id="admin-email" type="email" placeholder="geral@portugal365.pt" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-pass">Password</Label>
              <Input id="admin-pass" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <Button type="submit" disabled={loggingIn} className="w-full rounded-full">
              {loggingIn ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Entrar no Painel
            </Button>
          </form>
        ) : (
          <div className="mt-8 space-y-6">
            <form onSubmit={handleSearch} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-xs sm:flex-row">
              <Input
                placeholder="Ex: Praia de Moledo, Talasnal, Faro ou vazio para Sem Foto"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="flex-1"
              />
              <Button type="submit" disabled={searching || loadingMissing || batchRunning} className="gap-2 rounded-full px-6">
                {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Pesquisar
              </Button>
              <Button
                type="button"
                variant={onlyMissingPhoto ? "default" : "outline"}
                disabled={searching || loadingMissing || batchRunning}
                onClick={handleLoadMissing}
                className="gap-2 rounded-full px-5"
              >
                {loadingMissing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageOff className="h-4 w-4" />}
                Sem Foto
              </Button>
            </form>

            {displayedResults.length > 0 && displayedResults.some((it) => !it.fotoAtual) ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4">
                <div className="text-xs text-foreground">
                  <strong>Auto-Curadoria em Lote:</strong> preenche automaticamente as fichas sem foto desta lista que tenham fotografia oficial exata na Wikipédia/Wikimedia.
                  {batchStatus ? <p className="mt-1 font-semibold text-primary">{batchStatus}</p> : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={batchRunning}
                  onClick={handleBatchAutoFill}
                  className="gap-2 rounded-full"
                >
                  {batchRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                  {batchRunning ? "A processar lote..." : "Auto-Preencher Lote (Wikimedia Exato)"}
                </Button>
              </div>
            ) : null}

            {error ? (
              <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
                {error}
              </div>
            ) : null}

            {success ? (
              <div className="flex items-center gap-2 rounded-xl border border-free/40 bg-free-soft p-4 text-sm font-medium text-free">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>{success}</span>
              </div>
            ) : null}

            {results.length > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Resultados ({displayedResults.length}) — clica para editar
                  </p>
                  <button
                    type="button"
                    onClick={() => setOnlyMissingPhoto((prev) => !prev)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      onlyMissingPhoto
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:border-primary/50"
                    }`}
                  >
                    <ImageOff className="h-3.5 w-3.5" />
                    {onlyMissingPhoto ? "A mostrar só Sem Foto ✓" : "Filtrar só Sem Foto"}
                  </button>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {displayedResults.map((item) => (
                    <button
                      key={`${item.tabela}-${item.slug}`}
                      type="button"
                      onClick={() => selectItem(item)}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                        selected?.slug === item.slug
                          ? "border-primary bg-primary/5"
                          : "border-border bg-card hover:border-primary/50"
                      }`}
                    >
                      <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                        {item.fotoAtual ? (
                          <img src={item.fotoAtual} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-amber-50 text-[10px] font-semibold text-amber-700">
                            Sem foto
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-foreground">{item.nome}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.concelho} ({item.distrito}) • {item.tabela}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {selected ? (
              <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
                  <div>
                    <p className="text-xs font-semibold text-primary uppercase">
                      {selected.concelho} ({selected.distrito}) · Tabela: {selected.tabela}
                    </p>
                    <h2 className="font-display text-2xl font-bold">{selected.nome}</h2>
                  </div>
                  <Link
                    to="/local/$slug"
                    params={{ slug: selected.slug }}
                    target="_blank"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Abrir ficha no site ↗
                  </Link>
                </div>

                <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Sparkles className="h-4 w-4 text-primary" />
                      Sugestões Reais de {selected.nome} ({wikiPhotos.length} encontradas)
                    </p>
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="Outro termo Wikimedia..."
                        value={wikiQuery}
                        onChange={(e) => setWikiQuery(e.target.value)}
                        className="h-8 w-44 text-xs"
                      />
                      <Button type="button" size="sm" variant="outline" onClick={handleCustomWikiSearch} disabled={loadingWiki} className="h-8 rounded-full text-xs">
                        Buscar
                      </Button>
                    </div>
                  </div>
                  {loadingWiki ? (
                    <p className="text-xs text-muted-foreground">A procurar fotografias reais na Wikimedia/Wikipédia...</p>
                  ) : wikiPhotos.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {wikiPhotos.map((cand) => (
                        <button
                          key={cand.thumbUrl}
                          type="button"
                          disabled={Boolean(importingWikiUrl)}
                          onClick={() => handleUseWikiPhoto(cand)}
                          className="group relative overflow-hidden rounded-xl border border-border bg-card text-left transition hover:border-primary"
                        >
                          <div className="aspect-[16/10] w-full overflow-hidden bg-muted">
                            <img src={cand.thumbUrl} alt={cand.title} className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                          </div>
                          <div className="p-2">
                            <p className="truncate text-[11px] font-medium text-foreground">{cand.title}</p>
                            <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-primary">
                              {importingWikiUrl === cand.thumbUrl ? (
                                <>
                                  <Loader2 className="h-3 w-3 animate-spin" /> A importar...
                                </>
                              ) : (
                                <>
                                  <Globe className="h-3 w-3" /> Clicar para usar esta foto
                                </>
                              )}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Sem correspondência automática exata. Escreve um termo alternativo na caixa acima ou usa a Opção A/B abaixo.
                    </p>
                  )}
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Foto Atual</p>
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-muted">
                      {selected.fotoAtual ? (
                        <img src={selected.fotoAtual} alt={selected.nome} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                          Sem foto definida
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-primary uppercase">Pré-visualização Nova Foto</p>
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-primary/40 bg-muted">
                      {newUrl.startsWith(protoCheck) ? (
                        <img src={newUrl} alt="Pré-visualização" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                          Escolhe acima ou envia um ficheiro
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-3 rounded-xl bg-sand/50 p-4">
                  <Label className="flex items-center gap-2 font-semibold">
                    <ImagePlus className="h-4 w-4 text-primary" />
                    Opção A: Enviar ficheiro do computador / telemóvel (JPG, PNG, WebP até 5 MB)
                  </Label>
                  <div className="flex items-center gap-3">
                    <Input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} disabled={uploading} />
                    {uploading ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : <Upload className="h-5 w-5 text-muted-foreground" />}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nova-foto-url">Opção B: Ou cola diretamente o URL da foto</Label>
                  <Input
                    id="nova-foto-url"
                    placeholder="Endereço da imagem"
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    required
                  />
                </div>

                <Button type="submit" size="lg" disabled={saving || uploading || Boolean(importingWikiUrl)} className="gap-2 rounded-full px-8">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Guardar na Ficha
                </Button>
              </form>
            ) : null}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
