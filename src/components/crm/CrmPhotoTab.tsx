import { useEffect, useMemo, useState } from "react";
import { ImageOff, RefreshCw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmPhotoLibrary } from "@/components/crm/CrmPhotoLibrary";
import { coverSources } from "@/lib/place-cover";
import { PHOTO_BUCKET, PHOTO_PAGE_SIZE, PHOTO_TABLES, isPhotoProductionHost, optimizePhoto, photoCounts, photoStoragePath, recordKey, validPhotoAddress, type PhotoRecord, type PhotoTable } from "@/lib/crm-photos";
import { supabase } from "@/lib/supabase";

const TABLE_LABELS: Record<PhotoTable, string> = { recursos_turisticos: "Recursos turísticos", monumentos: "Monumentos", miradouros: "Miradouros" };
type Check = "loaded" | "failed";
type Filter = "all" | "missing" | "invalid" | "repeated" | "failed";

/** Try the same Wikimedia candidates as public cards. Only visible thumbnails are requested. */
function PhotoPreview({ value, alt, onResult }: { value: string; alt: string; onResult?: (status: Check) => void }) {
  const sources = useMemo(() => coverSources(validPhotoAddress(value), 960), [value]);
  const [attempt, setAttempt] = useState(0);
  const current = sources[attempt];
  return current ? <img src={current} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="aspect-[4/3] w-full rounded-lg object-cover" onLoad={() => onResult?.("loaded")} onError={() => {
    if (attempt + 1 >= sources.length) onResult?.("failed");
    setAttempt((n) => n + 1);
  }} /> : <div className="flex aspect-[4/3] w-full items-center justify-center rounded-lg border border-dashed bg-muted"><ImageOff className="h-6 w-6 text-muted-foreground" /></div>;
}

function PhotoReplacement({ row, onSaved, onClose }: { row: PhotoRecord; onSaved: (row: PhotoRecord) => void; onClose: () => void }) {
  const [address, setAddress] = useState(row.imagem_url ?? "");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [originalSize, setOriginalSize] = useState(0);
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [library, setLibrary] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [previous, setPrevious] = useState<string | null>(null);
  const [canRestore, setCanRestore] = useState(false);
  const test = typeof window === "undefined" || !isPhotoProductionHost(window.location.hostname);
  useEffect(() => {
    if (!blob) { setPreviewUrl(""); return; }
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  function chooseUrl(url: string) {
    setAddress(url); setBlob(null); setRights(false); setLibrary(false); setMessage("");
  }

  async function pick(file: File) {
    setBusy(true); setFailed(false); setMessage("");
    try {
      const optimized = await optimizePhoto(file);
      setBlob(optimized); setOriginalSize(file.size); setRights(false);
      setMessage("Fotografia otimizada. Confirma o local e os direitos de utilização antes de publicar.");
    } catch (e) { setFailed(true); setMessage(e instanceof Error ? e.message : "Não foi possível preparar a imagem."); }
    finally { setBusy(false); }
  }

  async function publish() {
    if (!supabase || busy || !rights) return;
    if (!blob && !validPhotoAddress(address)) { setFailed(true); setMessage("Seleciona uma fotografia HTTPS válida."); return; }
    const confirmation = test ? "Simular a associação da fotografia? Nenhum ficheiro ou registo será alterado." : `Publicar a nova fotografia de "${row.nome}"? A imagem anterior não será apagada.`;
    if (!window.confirm(confirmation)) return;
    if (test) { setMessage("Simulação concluída. A fotografia está apenas nesta sessão de teste; nada foi enviado para a base de dados."); setFailed(false); return; }
    setBusy(true); setMessage(""); setFailed(false);
    let next = validPhotoAddress(address);
    let uploaded = false;
    try {
      // Verify the exact original table and primary key and prevent overwriting a concurrent change.
      const current = await supabase.from(row.table).select("imagem_url").eq("id", row.id).single();
      if (current.error || current.data?.imagem_url !== row.imagem_url) throw new Error("A fotografia original mudou. Fecha a ficha e sincroniza antes de continuar.");
      if (blob) {
        const path = photoStoragePath(row.table, row.slug || row.nome, crypto.randomUUID(), blob.type);
        const bucket = supabase.storage.from(PHOTO_BUCKET);
        const result = await bucket.upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: "31536000" });
        if (result.error) throw new Error(result.error.message);
        next = bucket.getPublicUrl(path).data.publicUrl;
        uploaded = true;
        setAddress(next); setBlob(null);
      }
      const update = supabase.from(row.table).update({ imagem_url: next }).eq("id", row.id);
      const constrained = row.imagem_url === null ? update.is("imagem_url", null) : update.eq("imagem_url", row.imagem_url);
      const result = await constrained.select("id,imagem_url");
      if (result.error || result.data?.length !== 1 || result.data[0]?.imagem_url !== next) throw new Error(result.error?.message || "A ficha não foi atualizada; verifica a sessão e sincroniza.");
      setPrevious(row.imagem_url); setCanRestore(Boolean(validPhotoAddress(row.imagem_url)));
      onSaved({ ...row, imagem_url: next }); setRights(false);
      setMessage("Fotografia publicada. A imagem anterior não foi eliminada.");
    } catch (e) {
      setFailed(true);
      setMessage((e instanceof Error ? e.message : "Falha ao publicar.") + (uploaded ? " O novo ficheiro ficou no armazenamento, mas não foi possível confirmar a associação; o endereço foi mantido no editor." : ""));
    } finally { setBusy(false); }
  }

  return <section id="crm-photo-editor-top" className="scroll-mt-32 space-y-4 rounded-2xl border bg-card p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-display text-xl font-bold">{row.nome}</h3><p className="text-sm text-muted-foreground">{row.concelho} · {TABLE_LABELS[row.table]}</p></div><Button variant="outline" type="button" disabled={busy} onClick={onClose}>Fechar</Button></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1"><h4 className="text-sm font-semibold">Fotografia atual</h4><PhotoPreview key={row.imagem_url ?? ""} value={row.imagem_url ?? ""} alt={row.nome} />{row.imagem_url && <a className="block truncate text-xs text-primary hover:underline" href={validPhotoAddress(row.imagem_url) || undefined} target="_blank" rel="noreferrer">Ver endereço original</a>}</div>
      <div className="space-y-1"><h4 className="text-sm font-semibold">Pré-visualização da alteração</h4>{previewUrl ? <img src={previewUrl} className="aspect-[4/3] w-full rounded-lg object-cover" alt="Nova fotografia" /> : <PhotoPreview key={address} value={address} alt="Nova fotografia" />}
        {blob && <p className="text-xs text-muted-foreground">{Math.round(originalSize / 1024)} KB → {Math.round(blob.size / 1024)} KB após otimização</p>}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"><Upload className="h-4 w-4" />Carregar fotografia<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => {const file = e.target.files?.[0]; if (file) void pick(file); e.target.value = "";}} /></label>
      <Button type="button" variant="outline" disabled={busy} onClick={() => setLibrary((x) => !x)}>{library ? "Fechar biblioteca" : "Escolher da biblioteca"}</Button>
      {canRestore && previous && <Button type="button" variant="outline" disabled={busy} onClick={() => chooseUrl(previous)}>Preparar reposição anterior</Button>}
    </div>
    <label className="block space-y-1 text-sm font-medium">Ou introduz o endereço da fotografia<Input disabled={busy} value={blob ? "" : address} placeholder="https://..." onChange={(e) => chooseUrl(e.target.value)} /></label>
    {library && <CrmPhotoLibrary onSelect={chooseUrl} initialFolder={row.table} />}
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={rights} disabled={busy} onChange={(e) => setRights(e.target.checked)} />Confirmo que esta fotografia corresponde ao local e que tenho autorização ou licença para a utilizar.</label>
    <p className="text-xs text-muted-foreground">Só é alterado o campo da fotografia. O ficheiro anterior é preservado. O rascunho é local e não persiste ao fechar esta sessão.</p>
    {message && <p role="status" className={failed ? "rounded-lg bg-destructive/10 p-3 text-sm text-destructive" : "rounded-lg bg-muted p-3 text-sm"}>{message}</p>}
    <div className="flex flex-wrap gap-2"><Button type="button" disabled={busy || !rights || (!blob && !validPhotoAddress(address))} onClick={() => void publish()}>{busy ? "A processar..." : test ? "Simular publicação" : "Publicar fotografia"}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => {chooseUrl(row.imagem_url ?? ""); setFailed(false); setMessage("Alterações descartadas.");}}>Descartar</Button></div>
  </section>;
}

export function CrmPhotoTab() {
  const [rows, setRows] = useState<PhotoRecord[]>([]);
  const [query, setQuery] = useState("");
  const [tableFilter, setTableFilter] = useState<PhotoTable | "all">("all");
  const [filter, setFilter] = useState<Filter>("missing");
  const [mode, setMode] = useState<"audit" | "library">("audit");
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  async function load() {
    if (!supabase) { setErrors(["Supabase indisponível."]); setBusy(false); return; }
    const client = supabase;
    setBusy(true); setErrors([]); setChecks({}); setSelected(null); setPage(0);
    const results = await Promise.all(PHOTO_TABLES.map(async (table) => {
      const records: PhotoRecord[] = [];
      try {
        for (let offset = 0; ; offset += 500) {
          const { data, error } = await client.from(table).select("id,nome,slug,distrito,concelho,imagem_url").order("id").range(offset, offset + 499);
          if (error) throw new Error(error.message);
          for (const raw of data ?? []) records.push({ table, id: String(raw.id), nome: String(raw.nome ?? ""), slug: String(raw.slug ?? ""), distrito: String(raw.distrito ?? ""), concelho: String(raw.concelho ?? ""), imagem_url: typeof raw.imagem_url === "string" ? raw.imagem_url : null });
          if ((data?.length ?? 0) < 500) break;
        }
        return { records, error: "" };
      } catch (e) { return { records, error: TABLE_LABELS[table] + ": " + (e instanceof Error ? e.message : "erro na leitura") }; }
    }));
    setRows(results.flatMap((r) => r.records)); setErrors(results.map((r) => r.error).filter(Boolean)); setBusy(false);
  }
  useEffect(() => { void load(); }, []);

  const summary = useMemo(() => photoCounts(rows), [rows]);
  const failedCount = Object.values(checks).filter((value) => value === "failed").length;
  const checkedCount = Object.keys(checks).length;
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt");
    return rows.filter((row) => {
      const url = validPhotoAddress(row.imagem_url);
      if (tableFilter !== "all" && row.table !== tableFilter) return false;
      if (term && ![row.nome, row.slug, row.distrito, row.concelho].some((text) => text.toLocaleLowerCase("pt").includes(term))) return false;
      if (filter === "missing") return !row.imagem_url?.trim();
      if (filter === "invalid") return !!row.imagem_url?.trim() && !url;
      if (filter === "repeated") return summary.repeated.has(url);
      if (filter === "failed") return checks[recordKey(row)] === "failed";
      return true;
    }).sort((a,b) => a.nome.localeCompare(b.nome,"pt"));
  }, [rows, query, filter, tableFilter, summary, checks]);
  const maxPage = Math.max(0, Math.ceil(filtered.length / PHOTO_PAGE_SIZE) - 1);
  const currentPage = Math.min(page, maxPage);
  const active = rows.find((row) => recordKey(row) === selected);
  const test = typeof window === "undefined" || !isPhotoProductionHost(window.location.hostname);

  return <section className="space-y-4">
    <div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-display text-2xl font-bold">Fotografias</h2><p className="text-sm text-muted-foreground">Auditoria, biblioteca oficial e substituição manual de imagens.</p></div><Button variant="outline" type="button" disabled={busy} onClick={() => void load()}><RefreshCw className="h-4 w-4" /> Sincronizar</Button></div>
    {test && <p className="rounded-lg border bg-muted p-3 text-sm">Versão de teste: as substituições são simulações e nenhum novo ficheiro é enviado para o Supabase.</p>}
    {errors.length > 0 && <div role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">Inventário incompleto: {errors.join("; ")}</div>}
    <div className="flex flex-wrap gap-2"><Button variant={mode === "audit" ? "default" : "outline"} onClick={() => setMode("audit")}>Auditoria das fichas</Button><Button variant={mode === "library" ? "default" : "outline"} onClick={() => setMode("library")}>Biblioteca de fotografias</Button></div>
    {mode === "library" ? <CrmPhotoLibrary /> : <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[["Fichas", rows.length], ["Sem fotografia", summary.missing], ["URL repetido", summary.matched], ["Falha nesta sessão", failedCount]].map(([label, count]) => <div key={label} className="rounded-xl border bg-card p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-bold">{busy ? "…" : count}</p></div>)}
      </div>
      <div className="flex flex-wrap gap-2">
        {([["missing","Sem fotografia"],["all","Todas"],["invalid",`URL inválido (${summary.invalid})`],["repeated","URL repetido"],["failed","Falha de carregamento"]] as const).map(([id,label]) => <Button size="sm" key={id} variant={filter === id ? "default" : "outline"} onClick={() => {setFilter(id);setPage(0);}}>{label}</Button>)}
      </div>
      <div className="flex flex-wrap gap-2"><Input aria-label="Pesquisar fichas" className="min-w-[220px] flex-1" placeholder="Pesquisar nome, distrito ou concelho" value={query} onChange={(e) => {setQuery(e.target.value); setPage(0);}} /><select aria-label="Tipo de ficha" value={tableFilter} className="rounded-md border bg-background px-3 text-sm" onChange={(e) => {setTableFilter(e.target.value as PhotoTable | "all"); setPage(0);}}><option value="all">Todos os tipos</option>{PHOTO_TABLES.map((table) => <option key={table} value={table}>{TABLE_LABELS[table]}</option>)}</select></div>
      <p className="text-xs text-muted-foreground">{filtered.length} fichas neste filtro · {checkedCount} imagens verificadas pelo navegador nesta sessão. Uma falha de carregamento não prova que a fotografia esteja errada.</p>
      {busy && <p role="status" className="text-sm text-muted-foreground">A consultar o inventário original...</p>}
      {active && <PhotoReplacement key={recordKey(active)} row={active} onClose={() => setSelected(null)} onSaved={(updated) => { setRows((current) => current.map((row) => recordKey(row) === recordKey(updated) ? updated : row)); setChecks((current) => { const next = { ...current }; delete next[recordKey(updated)]; return next; }); }} />}
      {!busy && !filtered.length && <p className="rounded-lg border p-4 text-sm text-muted-foreground">Não existem fichas neste filtro.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {filtered.slice(currentPage * PHOTO_PAGE_SIZE, (currentPage + 1) * PHOTO_PAGE_SIZE).map((row) => {
          const key = recordKey(row); const status = checks[key];
          return <article className="space-y-2 rounded-xl border bg-card p-2" key={key}><PhotoPreview key={row.imagem_url ?? ""} value={row.imagem_url ?? ""} alt={row.nome} onResult={(result) => setChecks((current) => current[key] === result ? current : { ...current, [key]: result })} /><p className="line-clamp-2 min-h-9 text-sm font-semibold">{row.nome}</p><p className="truncate text-xs text-muted-foreground">{row.concelho} · {TABLE_LABELS[row.table]}</p><p className="text-xs text-muted-foreground">{status === "loaded" ? "Carregou no navegador" : status === "failed" ? "Falhou nesta sessão" : row.imagem_url ? "Por verificar" : "Sem fotografia"}</p><Button size="sm" variant="outline" className="w-full" onClick={() => {setSelected(key); requestAnimationFrame(() => document.getElementById("crm-photo-editor-top")?.scrollIntoView({block:"start"}));}}>Rever fotografia</Button></article>;
        })}
      </div>
      <div className="flex items-center justify-between gap-3"><Button size="sm" variant="outline" disabled={currentPage === 0 || busy} onClick={() => setPage(currentPage - 1)}>Anterior</Button><span className="text-xs text-muted-foreground">Página {currentPage + 1} de {maxPage + 1}</span><Button size="sm" variant="outline" disabled={currentPage >= maxPage || busy} onClick={() => setPage(currentPage + 1)}>Seguinte</Button></div>
    </>}
  </section>;
}
