import { useEffect, useState } from "react";
import { ArrowDownToLine, ImageOff, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PHOTO_BUCKET, PHOTO_FOLDERS, PHOTO_PAGE_SIZE, type PhotoFolder } from "@/lib/crm-photos";
import { supabase } from "@/lib/supabase";

type LibraryFile = { path: string; url: string; size: number; name: string };
export function CrmPhotoLibrary({ onSelect, initialSearch = "", initialFolder = "curadoria" }: { onSelect?: (url: string) => void; initialSearch?: string; initialFolder?: PhotoFolder }) {
  const [folder, setFolder] = useState<PhotoFolder>(initialFolder);
  const [search, setSearch] = useState(initialSearch);
  const [query, setQuery] = useState(initialSearch);
  const [page, setPage] = useState(0);
  const [files, setFiles] = useState<LibraryFile[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    setBusy(true); setError(""); setFiles([]); setMore(false); setFailed(new Set());
    if (!supabase) { setBusy(false); setError("Supabase indisponível."); return; }
    const bucket = supabase.storage.from(PHOTO_BUCKET);
    void bucket.list(folder, { limit: PHOTO_PAGE_SIZE + 1, offset: page * PHOTO_PAGE_SIZE, sortBy: { column: "name", order: "asc" }, ...(query ? { search: query } : {}) }).then(({ data, error }) => {
      if (cancelled) return;
      setBusy(false);
      if (error) { setError(error.message); return; }
      const result = data ?? [];
      setMore(result.length > PHOTO_PAGE_SIZE);
      setFiles(result.slice(0, PHOTO_PAGE_SIZE).filter((file) => file.id != null).map((file) => {
        const path = `${folder}/${file.name}`;
        return { name: file.name, path, size: Number(file.metadata?.size ?? 0), url: bucket.getPublicUrl(path).data.publicUrl };
      }));
    }).catch(() => { if (!cancelled) { setBusy(false); setError("Não foi possível carregar a biblioteca."); } });
    return () => { cancelled = true; };
  }, [folder, page, query]);

  return <section className="space-y-3">
    <div className="flex flex-wrap items-end gap-2">
      <label className="space-y-1 text-sm font-medium">Pasta<select className="block h-10 w-full rounded-md border bg-background px-2" value={folder} onChange={(e) => { setFolder(e.target.value as PhotoFolder); setPage(0); }}>{PHOTO_FOLDERS.map((name) => <option value={name} key={name}>{name.replaceAll("_", " ")}</option>)}</select></label>
      <form className="flex flex-1 items-end gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); setPage(0); }}>
        <label className="flex-1 space-y-1 text-sm font-medium">Nome do ficheiro<Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nome, local ou slug" /></label>
        <Button type="submit" variant="outline"><Search className="h-4 w-4" /> Pesquisar</Button>
      </form>
    </div>
    {busy && <p role="status" className="text-sm text-muted-foreground">A carregar biblioteca...</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!busy && !error && !files.length && <p className="text-sm text-muted-foreground">Nenhuma fotografia nesta página.</p>}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {files.map((file) => <article key={file.path} className="min-w-0 overflow-hidden rounded-xl border bg-card">
        <a href={file.url} target="_blank" rel="noreferrer" aria-label={`Abrir ${file.name}`} className="block">
          {failed.has(file.path) ? <div className="flex aspect-[4/3] items-center justify-center bg-muted"><ImageOff className="h-7 w-7 text-muted-foreground" /></div> : <img src={file.url} alt={file.name} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="aspect-[4/3] w-full object-cover" onError={() => setFailed((prev) => new Set(prev).add(file.path))} />}
        </a>
        <div className="space-y-2 p-2"><p className="break-words text-xs font-semibold" title={file.name}>{file.name}</p><p className="text-xs text-muted-foreground">{file.size ? `${Math.round(file.size / 1024)} KB` : "Tamanho indisponível"}</p>
          {onSelect ? <Button type="button" size="sm" className="w-full" disabled={failed.has(file.path)} onClick={() => onSelect(file.url)}>Escolher</Button> : <Button asChild size="sm" variant="outline" className="w-full"><a href={file.url} target="_blank" rel="noreferrer"><ArrowDownToLine className="h-3.5 w-3.5" /> Abrir</a></Button>}
        </div>
      </article>)}
    </div>
    <div className="flex items-center justify-between gap-2"><Button type="button" variant="outline" size="sm" disabled={page === 0 || busy} onClick={() => setPage((p) => p - 1)}>Anterior</Button><span className="text-xs text-muted-foreground">Página {page + 1}</span><Button type="button" variant="outline" size="sm" disabled={!more || busy} onClick={() => setPage((p) => p + 1)}>Seguinte</Button></div>
  </section>;
}
