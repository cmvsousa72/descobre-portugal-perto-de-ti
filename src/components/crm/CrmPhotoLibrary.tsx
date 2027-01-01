import { useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, ImageOff, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PHOTO_BUCKET, PHOTO_FOLDERS, PHOTO_PAGE_SIZE, type PhotoFolder, type PhotoRecord } from "@/lib/crm-photos";
import { filterLibraryFiles, nameLibraryFiles, type LibraryFile, type LibraryRecord } from "@/lib/crm-photo-library";
import { supabase } from "@/lib/supabase";

const EMPTY_RECORDS: readonly PhotoRecord[] = [];
const STORAGE_PAGE_SIZE = 500;

export function CrmPhotoLibrary({ onSelect, initialSearch = "", initialFolder = "curadoria", records = EMPTY_RECORDS, preferredRecord }: {
  onSelect?: (url: string) => void; initialSearch?: string; initialFolder?: PhotoFolder;
  records?: readonly PhotoRecord[]; preferredRecord?: string;
}) {
  const [folder, setFolder] = useState<PhotoFolder>(initialFolder);
  const [search, setSearch] = useState(initialSearch);
  const [query, setQuery] = useState(initialSearch);
  const [page, setPage] = useState(0);
  const [files, setFiles] = useState<LibraryFile[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const [commerce, setCommerce] = useState<LibraryRecord[]>([]);
  const [commerceReady, setCommerceReady] = useState(false);
  const [commerceError, setCommerceError] = useState(false);

  // Fetch storage metadata once per folder. Searching/paging the name index never downloads photos.
  useEffect(() => {
    let cancelled = false;
    setBusy(true); setError(""); setFiles([]); setFailed(new Set());
    if (!supabase) { setBusy(false); setError("Supabase indisponível."); return; }
    const bucket = supabase.storage.from(PHOTO_BUCKET);
    async function load() {
      const result = new Map<string, LibraryFile>();
      for (let offset = 0; ; offset += STORAGE_PAGE_SIZE) {
        const { data, error } = await bucket.list(folder, { limit: STORAGE_PAGE_SIZE, offset, sortBy: { column: "name", order: "asc" } });
        if (cancelled) return;
        if (error) throw new Error(error.message);
        const batch = data ?? [];
        for (const file of batch) {
          if (file.id == null) continue;
          const path = `${folder}/${file.name}`;
          result.set(path, { name: file.name, path, size: Number(file.metadata?.size ?? 0), url: bucket.getPublicUrl(path).data.publicUrl });
        }
        if (batch.length < STORAGE_PAGE_SIZE) break;
      }
      if (!cancelled) { setFiles([...result.values()]); setBusy(false); }
    }
    void load().catch(e => { if (!cancelled) { setBusy(false); setError(e instanceof Error ? e.message : "Não foi possível carregar a biblioteca."); } });
    return () => { cancelled = true; };
  }, [folder]);

  // Commercial photos use a separate catalogue; read only the fields needed for identification.
  useEffect(() => {
    if (folder !== "comercio_local_sugestoes" || commerceReady || !supabase) return;
    let cancelled = false;
    const client = supabase;
    setCommerceError(false);
    async function load() {
      const result: LibraryRecord[] = [];
      for (let offset = 0; ; offset += STORAGE_PAGE_SIZE) {
        const { data, error } = await client.from("comercio_local_sugestoes").select("id,nome,slug,distrito,concelho,imagem_url").order("id").range(offset, offset + STORAGE_PAGE_SIZE - 1);
        if (cancelled) return;
        if (error) throw new Error(error.message);
        for (const row of data ?? []) result.push({ table: "comercio_local_sugestoes", id: String(row.id), nome: String(row.nome ?? ""), slug: String(row.slug ?? ""), distrito: String(row.distrito ?? ""), concelho: String(row.concelho ?? ""), imagem_url: typeof row.imagem_url === "string" ? row.imagem_url : null });
        if ((data?.length ?? 0) < STORAGE_PAGE_SIZE) break;
      }
      if (!cancelled) { setCommerce(result); setCommerceReady(true); }
    }
    void load().catch(() => { if (!cancelled) { setCommerceError(true); setCommerceReady(true); } });
    return () => { cancelled = true; };
  }, [folder, commerceReady]);

  const named = useMemo(() => nameLibraryFiles(files, [...records, ...commerce]), [files, records, commerce]);
  const filtered = useMemo(() => filterLibraryFiles(named, query, preferredRecord), [named, query, preferredRecord]);
  const lastPage = Math.max(0, Math.ceil(filtered.length / PHOTO_PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const visible = filtered.slice(currentPage * PHOTO_PAGE_SIZE, (currentPage + 1) * PHOTO_PAGE_SIZE);

  return <section className="space-y-3">
    <div className="flex flex-wrap items-end gap-2">
      <label className="space-y-1 text-sm font-medium">Pasta<select className="block h-10 w-full rounded-md border bg-background px-2" value={folder} onChange={(e) => { setBusy(true); setFiles([]); setFolder(e.target.value as PhotoFolder); setPage(0); }}>{PHOTO_FOLDERS.map((name) => <option value={name} key={name}>{name.replaceAll("_", " ")}</option>)}</select></label>
      <form className="flex min-w-[220px] flex-1 items-end gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); setPage(0); }}>
        <label className="flex-1 space-y-1 text-sm font-medium">Nome do local ou fotografia<Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nome, concelho ou ficheiro" /></label>
        <Button type="submit" variant="outline"><Search className="h-4 w-4" /> Pesquisar</Button>
        {query && <Button type="button" variant="ghost" onClick={() => { setSearch(""); setQuery(""); setPage(0); }}>Limpar</Button>}
      </form>
    </div>
    {busy && <p role="status" className="text-sm text-muted-foreground">A carregar biblioteca...</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {folder === "comercio_local_sugestoes" && commerceError && <p role="status" className="text-sm text-muted-foreground">Não foi possível consultar os nomes dos registos de comércio.</p>}
    {!busy && !error && <p className="text-xs text-muted-foreground">{filtered.length} de {files.length} fotografias · {named.filter(file => file.match === "unknown").length} por identificar. Uma associação ou um nome de ficheiro não confirma o local nem os direitos.</p>}
    {!busy && !error && !visible.length && <p className="text-sm text-muted-foreground">Nenhuma fotografia encontrada. Tenta outro nome ou limpa a pesquisa.</p>}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {visible.map((file) => <article key={file.path} className="min-w-0 overflow-hidden rounded-xl border bg-card">
        <a href={file.url} target="_blank" rel="noreferrer" aria-label={`Abrir ${file.label}`} className="block">
          {failed.has(file.path) ? <div className="flex aspect-[4/3] items-center justify-center bg-muted"><ImageOff className="h-7 w-7 text-muted-foreground" /></div> : <img src={file.url} alt={file.label} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="aspect-[4/3] w-full object-cover" onError={() => setFailed((prev) => new Set(prev).add(file.path))} />}
        </a>
        <div className="space-y-2 p-2"><p className="break-words text-sm font-semibold" title={file.records.map(row => row.nome).join(" · ") || file.name}>{file.label}</p>
          <p className="text-xs text-muted-foreground">{file.detail}</p><p className="text-xs text-muted-foreground" title={file.name}>{file.size ? `${Math.round(file.size / 1024)} KB` : "Tamanho indisponível"}</p>
          {onSelect ? <Button type="button" size="sm" className="w-full" disabled={failed.has(file.path)} onClick={() => onSelect(file.url)}>Escolher</Button> : <Button asChild size="sm" variant="outline" className="w-full"><a href={file.url} target="_blank" rel="noreferrer"><ArrowDownToLine className="h-3.5 w-3.5" /> Abrir</a></Button>}
        </div>
      </article>)}
    </div>
    <div className="flex items-center justify-between gap-2"><Button type="button" variant="outline" size="sm" disabled={currentPage === 0 || busy} onClick={() => setPage(currentPage - 1)}>Anterior</Button><span className="text-xs text-muted-foreground">Página {currentPage + 1} de {lastPage + 1}</span><Button type="button" variant="outline" size="sm" disabled={currentPage >= lastPage || busy} onClick={() => setPage(currentPage + 1)}>Seguinte</Button></div>
  </section>;
}
