import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  ImageOff,
  Loader2,
  Lock,
  LogOut,
  Save,
  Search,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PONTOS_VIEW } from "@/lib/pontos-interesse";
import { supabase } from "@/lib/supabase";

const PAGE_SIZE = 40;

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
  fonteOficial: string;
}

interface PendingApprovalItem {
  id: string;
  nome: string;
  concelho: string;
  distrito: string;
  categoria: string;
  plano: string;
  email: string;
  whatsapp: string;
  descricao: string;
  sourceTable: "empresas" | "comercio_local_sugestoes";
}

interface WikiPhotoCandidate {
  title: string;
  thumbUrl: string;
  fullUrl: string;
}

type FilterMode = "missing" | "with_photo" | "search";

function extractSlugFromInput(raw: string): string {
  const trimmed = raw.trim();
  const localMatch = trimmed.match(/\/local\/([^/?#]+)/i);
  if (localMatch?.[1]) return decodeURIComponent(localMatch[1]);
  const locaisMatch = trimmed.match(
    /\/locais\/(?:recurso|monumento|miradouro)%3A([^/?#]+)|\/locais\/(?:recurso|monumento|miradouro):([^/?#]+)/i,
  );
  if (locaisMatch?.[1] || locaisMatch?.[2]) {
    return decodeURIComponent(locaisMatch[1] ?? locaisMatch[2] ?? "");
  }
  return trimmed;
}

function detectTable(row: Record<string, unknown>): "recursos_turisticos" | "monumentos" | "miradouros" {
  const origem = String(
    row["origem_tabela"] ?? row["tabela_origem"] ?? row["tabela"] ?? row["tipo_ponto"] ?? row["categoria"] ?? "",
  ).toLowerCase();
  if (origem.includes("monumento")) return "monumentos";
  if (origem.includes("miradouro")) return "miradouros";
  return "recursos_turisticos";
}

function mapRows(rows: Array<Record<string, unknown>>): CuradoriaItem[] {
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
    fonteOficial: String(row["fonte_oficial"] ?? row["fonte"] ?? "").trim(),
  }));
}
async function searchWikimediaPhotos(item: CuradoriaItem, customTerm?: string): Promise<WikiPhotoCandidate[]> {
  const baseName =
    customTerm?.trim() ||
    item.nome
      .replace(/^Aldeia (?:do Xisto|de Montanha|Vinhateira) (?:de|do|da|dos|das)\s+/i, "")
      .replace(/^Praia (?:Fluvial )?(?:de|do|da|dos|das)\s+/i, "")
      .replace(/\s*\([^)]*\)/g, "")
      .split("/")[0]
      ?.trim() ||
    item.nome;

  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const targetTokens = norm(baseName)
    .split(/\s+/)
    .filter(
      (w) =>
        w.length >= 4 &&
        !["praia", "aldeia", "trilho", "percurso", "rota", "igreja", "capela", "museu", "centro", "castelo"].includes(w),
    );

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
      if (/map|mapa|bras[aã]o|coat_of_arms|flag|bandeira|logo|icon|planta|location|locator|chart|graph/i.test(title)) {
        continue;
      }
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
    const resWiki = await fetch(
      `${ptWikiApi}?action=query&generator=search&gsrsearch=${qWiki}&gsrlimit=5&prop=pageimages&piprop=thumbnail&pithumbsize=800&format=json&origin=*`,
    );
    if (resWiki.ok) {
      const jsonWiki = await resWiki.json();
      const wikiPages = jsonWiki?.query?.pages as
        | Record<string, { title?: string; thumbnail?: { source?: string } }>
        | undefined;
      if (wikiPages) {
        for (const wp of Object.values(wikiPages)) {
          const wpTitle = wp.title ?? "";
          const src = wp.thumbnail?.source;
          if (
            !src ||
            !matchesSubject(wpTitle) ||
            /map|mapa|bras[aã]o|coat_of_arms|flag|bandeira|logo|icon/i.test(src)
          ) {
            continue;
          }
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
    const res1 = await fetch(
      `${commonsApi}?action=query&generator=search&gsrsearch=${qExact}&gsrnamespace=6&gsrlimit=15&prop=imageinfo&iiprop=url&iiurlwidth=800&format=json&origin=*`,
    );
    if (res1.ok) {
      const json1 = await res1.json();
      addPages(json1?.query?.pages);
    }

    if (candidates.size < 4 && item.latitude && item.longitude && !customTerm?.trim()) {
      const res2 = await fetch(
        `${commonsApi}?action=query&generator=geosearch&ggscoord=${item.latitude}|${item.longitude}&ggsradius=150&ggsnamespace=6&ggslimit=10&prop=imageinfo&iiprop=url&iiurlwidth=800&format=json&origin=*`,
      );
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
      { title: "Curadoria & Aprovações — Portugal365" },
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

  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovalItem[]>([]);
  const [loadingApprovals, setLoadingApprovals] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("missing");
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState<number>(0);

  const [results, setResults] = useState<CuradoriaItem[]>([]);
  const [selected, setSelected] = useState<CuradoriaItem | null>(null);
  const [newUrl, setNewUrl] = useState("");
  const [fonteOficial, setFonteOficial] = useState("");
  const [wikiQuery, setWikiQuery] = useState("");
  const [wikiPhotos, setWikiPhotos] = useState<WikiPhotoCandidate[]>([]);
  const [loadingWiki, setLoadingWiki] = useState(false);
  const [importingWikiUrl, setImportingWikiUrl] = useState<string | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchStatus, setBatchStatus] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadPendingApprovals = async () => {
    if (!supabase) return;
    setLoadingApprovals(true);
    try {
      const [{ data: empRows }, { data: sugRows }] = await Promise.all([
        supabase.from("empresas").select("*").eq("estado", "pendente").order("created_at", { ascending: false }).limit(50),
        supabase
          .from("comercio_local_sugestoes")
          .select("*")
          .eq("estado", "pendente")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      const mappedEmp: PendingApprovalItem[] = ((empRows ?? []) as Array<Record<string, unknown>>).map((r) => ({
        id: String(r["id"] ?? ""),
        nome: String(r["nome"] ?? ""),
        concelho: String(r["concelho"] ?? ""),
        distrito: String(r["distrito"] ?? ""),
        categoria: String(r["categoria"] ?? r["area"] ?? ""),
        plano: String(r["plano"] ?? "aderente"),
        email: String(r["email"] ?? ""),
        whatsapp: String(r["whatsapp"] ?? r["telefone"] ?? ""),
        descricao: String(r["descricao"] ?? ""),
        sourceTable: "empresas",
      }));

      const mappedSug: PendingApprovalItem[] = ((sugRows ?? []) as Array<Record<string, unknown>>).map((r) => ({
        id: String(r["id"] ?? ""),
        nome: String(r["nome"] ?? ""),
        concelho: String(r["concelho"] ?? ""),
        distrito: String(r["distrito"] ?? ""),
        categoria: String(r["tipo"] ?? "sugestao_comunidade"),
        plano: "Sugestão Comunidade / Grátis",
        email: String(r["email_contacto"] ?? r["email"] ?? ""),
        whatsapp: String(r["telefone"] ?? ""),
        descricao: String(r["descricao_pt"] ?? ""),
        sourceTable: "comercio_local_sugestoes",
      }));

      setPendingApprovals([...mappedEmp, ...mappedSug]);
    } finally {
      setLoadingApprovals(false);
    }
  };

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const mail = data.session?.user?.email ?? null;
      setUserEmail(mail);
      if (mail) void loadPendingApprovals();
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
      const mail = data.user.email ?? email.trim();
      setUserEmail(mail);
      await loadPendingApprovals();
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (supabase) await supabase.auth.signOut();
    setUserEmail(null);
    setResults([]);
    setSelected(null);
    setPendingApprovals([]);
  };

  const handleApprovePending = async (item: PendingApprovalItem, action: "ativo" | "rejeitado") => {
    if (!supabase) return;
    setApprovingId(item.id);
    setError(null);
    setSuccess(null);
    try {
      const { error: updErr } = await supabase.from(item.sourceTable).update({ estado: action }).eq("id", item.id);
      if (updErr) throw new Error(updErr.message);

      setPendingApprovals((prev) => prev.filter((p) => p.id !== item.id));
      if (action === "ativo") {
        setSuccess(`"${item.nome}" aprovado e publicado no Portugal365!`);
        if (item.email) {
          const subject = encodeURIComponent(`Bem-vindo ao Portugal365 — ${item.nome} já está publicado!`);
          const body = encodeURIComponent(
            `Olá!\n\nConfirmamos a aprovação e publicação da ficha "${item.nome}" (${item.concelho}) no Portugal365 (https://portugal365.pt).\n\nObrigado por fazer parte do guia local de Portugal com 0% de comissões.\n\nCumprimentos,\nEquipa Portugal365\ngeral@portugal365.pt`,
          );
          window.open(`mailto:${item.email}?subject=${subject}&body=${body}`, "_blank");
        }
      } else {
        setSuccess(`Pedido de "${item.nome}" marcado como rejeitado.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao processar aprovação.");
    } finally {
      setApprovingId(null);
    }
  };
  const persistPhotoToDb = async (item: CuradoriaItem, photoUrl: string, sourceText?: string): Promise<boolean> => {
    if (!supabase) return false;
    const tryTables: Array<"recursos_turisticos" | "monumentos" | "miradouros"> = [
      item.tabela,
      ...(["recursos_turisticos", "monumentos", "miradouros"] as const).filter((t) => t !== item.tabela),
    ];
    const cleanId = item.id.includes(":") ? (item.id.split(":")[1] ?? item.id) : item.id;
    const payload: Record<string, string> = { imagem_url: photoUrl };
    if (sourceText !== undefined) {
      payload["fonte_oficial"] = sourceText;
    }

    for (const table of tryTables) {
      const { data: byId, error: idErr } = await supabase.from(table).update(payload).eq("id", cleanId).select("id");
      if (!idErr && byId && byId.length > 0) return true;
      const { data: byName, error: nameErr } = await supabase
        .from(table)
        .update(payload)
        .eq("nome", item.nome)
        .eq("concelho", item.concelho)
        .select("id");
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
    setFonteOficial(item.fonteOficial);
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
      if (!fonteOficial.trim()) {
        setFonteOficial("Wikimedia Commons / Wikipédia PT");
      }
      setSuccess("Foto real carregada! Clica em 'Guardar na Ficha' para aplicar.");
    } finally {
      setImportingWikiUrl(null);
    }
  };

  const handleBatchAutoFill = async () => {
    if (!supabase || batchRunning) return;
    const pending = results.filter((it) => !it.fotoAtual);
    if (pending.length === 0) {
      setError("Carrega primeiro uma página do separador 'Sem Foto' antes de executar o lote.");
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
        const ok = await persistPhotoToDb(item, storedUrl, item.fonteOficial || "Wikimedia Commons / Wikipédia PT");
        if (ok) {
          updatedCount++;
          setResults((prev) => prev.map((it) => (it.slug === item.slug ? { ...it, fotoAtual: storedUrl } : it)));
        }
      }
      setSuccess(`Lote concluído! ${updatedCount} de ${pending.length} fichas receberam foto real e foram guardadas.`);
    } finally {
      setBatchRunning(false);
      setBatchStatus(null);
    }
  };
  const fetchCuradoriaPage = async (mode: FilterMode, targetPage: number, searchTerm = query) => {
    if (!supabase) return;
    setError(null);
    setSuccess(null);
    setLoadingList(true);
    setFilterMode(mode);
    setPage(targetPage);

    try {
      const from = targetPage * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const cleaned = searchTerm.trim() ? extractSlugFromInput(searchTerm) : "";

      let req = supabase
        .from(PONTOS_VIEW)
        .select("*", { count: "exact" })
        .order("distrito", { ascending: true })
        .order("concelho", { ascending: true })
        .order("nome", { ascending: true })
        .range(from, to);

      if (mode === "missing") {
        req = req.or("imagem_url.is.null,imagem_url.eq.");
      } else if (mode === "with_photo") {
        req = req.not("imagem_url", "is", null).neq("imagem_url", "");
      }

      if (cleaned) {
        req = req.or(
          `nome.ilike.%${cleaned}%,concelho.ilike.%${cleaned}%,distrito.ilike.%${cleaned}%,slug.ilike.%${cleaned}%`,
        );
      }

      const { data, count, error: fetchErr } = await req.returns<Array<Record<string, unknown>>>();
      if (fetchErr) throw new Error(fetchErr.message);

      const mapped = mapRows(data ?? []);
      setResults(mapped);
      setTotalCount(count ?? mapped.length);

      if (mapped.length === 1 && mapped[0]) {
        await selectItem(mapped[0]);
      } else {
        setSelected(null);
      }

      if (mapped.length === 0) {
        setError(
          mode === "missing"
            ? "Nenhuma ficha sem foto encontrada para este filtro."
            : "Nenhuma ficha encontrada para este filtro.",
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar fichas.");
    } finally {
      setLoadingList(false);
    }
  };

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const nextMode: FilterMode = query.trim() ? "search" : "missing";
    await fetchCuradoriaPage(nextMode, 0, query);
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
      const savedOk = await persistPhotoToDb(selected, cleanUrl, fonteOficial.trim());
      if (!savedOk) {
        throw new Error("Nenhuma ficha encontrada para atualizar.");
      }
      const updatedItem: CuradoriaItem = { ...selected, fotoAtual: cleanUrl, fonteOficial: fonteOficial.trim() };
      setSelected(updatedItem);
      setResults((prev) => prev.map((it) => (it.slug === updatedItem.slug ? updatedItem : it)));
      setSuccess("Foto e fonte atualizadas com sucesso na base de dados!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao guardar a foto.");
    } finally {
      setSaving(false);
    }
  };

  const protoCheck = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/admin/curadoria" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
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
          <h1 className="font-display text-3xl font-bold text-foreground">Curadoria & Aprovações</h1>
          <p className="text-sm text-muted-foreground">
            Valida pedidos de <strong>Parceiros Aderentes / Sugestões Grátis</strong> em 1 clique ou retifica fotografias ({PAGE_SIZE} por página).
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
            <section className="rounded-2xl border border-primary/25 bg-card p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  <h2 className="font-display text-lg font-bold">
                    Fila de Aprovação ({pendingApprovals.length} pendentes)
                  </h2>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={loadPendingApprovals} disabled={loadingApprovals} className="rounded-full">
                  {loadingApprovals ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                  Atualizar Fila
                </Button>
              </div>

              {pendingApprovals.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">Sem pedidos pendentes de aprovação neste momento.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {pendingApprovals.map((item) => (
                    <div key={item.id} className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">{item.nome}</span>
                          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{item.plano}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {item.concelho} ({item.distrito}) • {item.categoria} • {item.email || "Sem email"}
                        </p>
                        {item.descricao ? <p className="line-clamp-2 text-xs text-foreground/80">{item.descricao}</p> : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={approvingId === item.id}
                          onClick={() => handleApprovePending(item, "ativo")}
                          className="gap-1.5 rounded-full bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Aprovar + E-mail
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={approvingId === item.id}
                          onClick={() => handleApprovePending(item, "rejeitado")}
                          className="gap-1 rounded-full text-destructive hover:bg-destructive/10"
                        >
                          <X className="h-3.5 w-3.5" />
                          Rejeitar
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant={filterMode === "missing" ? "default" : "outline"}
                  size="sm"
                  onClick={() => fetchCuradoriaPage("missing", 0)}
                  disabled={loadingList}
                  className="gap-1.5 rounded-full"
                >
                  <ImageOff className="h-4 w-4" />
                  Sem Foto (40/pág)
                </Button>
                <Button
                  type="button"
                  variant={filterMode === "with_photo" ? "default" : "outline"}
                  size="sm"
                  onClick={() => fetchCuradoriaPage("with_photo", 0)}
                  disabled={loadingList}
                  className="gap-1.5 rounded-full"
                >
                  <ImageIcon className="h-4 w-4" />
                  Com Foto (Retificar)
                </Button>
                {filterMode === "missing" && results.some((r) => !r.fotoAtual) ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleBatchAutoFill}
                    disabled={batchRunning}
                    className="gap-1.5 rounded-full"
                  >
                    <Wand2 className="h-4 w-4" />
                    {batchRunning ? "A preencher lote..." : "Auto-Preencher Página (Wiki)"}
                  </Button>
                ) : null}
              </div>

              <form onSubmit={handleSearch} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  placeholder="Pesquisar por nome, concelho, distrito ou colar link /local/..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit" disabled={loadingList} className="gap-1.5 rounded-full">
                  {loadingList ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  Pesquisar
                </Button>
              </form>

              {batchStatus ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                  {batchStatus}
                </div>
              ) : null}
              {error ? (
                <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              ) : null}
              {success ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                  {success}
                </div>
              ) : null}

              {results.length > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-y border-border py-2.5 text-xs text-muted-foreground">
                  <span>
                    A mostrar <strong>{results.length}</strong> de <strong>{totalCount}</strong> fichas • Página{" "}
                    <strong>{page + 1}</strong> de <strong>{totalPages}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page === 0 || loadingList}
                      onClick={() => fetchCuradoriaPage(filterMode, page - 1)}
                      className="h-8 gap-1 rounded-full px-3"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Anterior
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page + 1 >= totalPages || loadingList}
                      onClick={() => fetchCuradoriaPage(filterMode, page + 1)}
                      className="h-8 gap-1 rounded-full px-3"
                    >
                      Seguinte
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ) : null}

              {results.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {results.map((item) => {
                    const isSelected = selected?.slug === item.slug;
                    return (
                      <button
                        key={`${item.tabela}-${item.id}`}
                        type="button"
                        onClick={() => selectItem(item)}
                        className={`flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                          isSelected
                            ? "border-primary ring-2 ring-primary/30 bg-primary/5"
                            : "border-border bg-background hover:border-primary/50"
                        }`}
                      >
                        <div className="aspect-[4/3] w-full bg-muted">
                          {item.fotoAtual ? (
                            <img src={item.fotoAtual} alt={item.nome} className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                              Sem foto
                            </div>
                          )}
                        </div>
                        <div className="p-2.5">
                          <p className="line-clamp-1 text-xs font-semibold text-foreground">{item.nome}</p>
                          <p className="line-clamp-1 text-[11px] text-muted-foreground">
                            {item.concelho} • {item.distrito}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </section>
            {selected ? (
              <section className="space-y-5 rounded-2xl border border-primary/30 bg-card p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                      {selected.tabela} • {selected.concelho}
                    </span>
                    <h2 className="font-display text-xl font-bold text-foreground">{selected.nome}</h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`https://unsplash.com/s/photos/${encodeURIComponent(`${selected.nome} ${selected.concelho} Portugal`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
                    >
                      Unsplash <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={`https://www.pexels.com/search/${encodeURIComponent(`${selected.nome} Portugal`)}/`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
                    >
                      Pexels <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-border bg-background p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                      Sugestões Automáticas (Wikimedia / Wikipédia PT)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Input
                        placeholder="Refinar termo Wiki..."
                        value={wikiQuery}
                        onChange={(e) => setWikiQuery(e.target.value)}
                        className="h-8 w-44 text-xs"
                      />
                      <Button type="button" size="sm" variant="outline" onClick={handleCustomWikiSearch} className="h-8 rounded-full text-xs">
                        Buscar
                      </Button>
                    </div>
                  </div>

                  {loadingWiki ? (
                    <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" /> A procurar fotografias reais...
                    </div>
                  ) : wikiPhotos.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Sem correspondência exata na Wikimedia. Usa os botões <strong>Unsplash</strong> ou <strong>Pexels</strong> acima ou faz upload manual.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {wikiPhotos.map((cand) => (
                        <button
                          key={cand.thumbUrl}
                          type="button"
                          disabled={importingWikiUrl === cand.thumbUrl}
                          onClick={() => handleUseWikiPhoto(cand)}
                          className="group relative overflow-hidden rounded-lg border border-border text-left hover:border-primary"
                        >
                          <img src={cand.thumbUrl} alt={cand.title} className="aspect-[4/3] w-full object-cover" />
                          <p className="line-clamp-1 p-1.5 text-[11px] font-medium">{cand.title}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <form onSubmit={handleSave} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="foto-url">URL da Fotografia (https://...)</Label>
                      <Input
                        id="foto-url"
                        value={newUrl}
                        onChange={(e) => setNewUrl(e.target.value)}
                        placeholder="https://..."
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="fonte-oficial">Crédito / Fonte Oficial</Label>
                      <Input
                        id="fonte-oficial"
                        value={fonteOficial}
                        onChange={(e) => setFonteOficial(e.target.value)}
                        placeholder="Ex: Câmara Municipal / Unsplash / Arquivo Próprio"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-xs font-medium hover:bg-accent">
                      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      {uploading ? "A enviar..." : "Upload do Computador (JPG/PNG/WebP)"}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} className="hidden" disabled={uploading} />
                    </label>
                    <Button type="submit" disabled={saving || !newUrl.startsWith(protoCheck)} className="gap-1.5 rounded-full">
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Guardar na Ficha
                    </Button>
                  </div>

                  {newUrl.startsWith(protoCheck) ? (
                    <div className="overflow-hidden rounded-xl border border-border bg-muted/40 p-2">
                      <img src={newUrl} alt="Pré-visualização" className="mx-auto max-h-64 rounded-lg object-contain" />
                    </div>
                  ) : null}
                </form>
              </section>
            ) : null}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}



