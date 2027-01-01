import { useEffect, useMemo, useRef, useState } from "react";
import { ImageOff, RefreshCw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmPhotoLibrary } from "@/components/crm/CrmPhotoLibrary";
import { CrmPhotoSuggestions } from "@/components/crm/CrmPhotoSuggestions";
import { suggestionCredit, type WikiPhotoCandidate } from "@/lib/crm-photo-suggestions";
import { coverSources } from "@/lib/place-cover";
import { PHOTO_BUCKET, PHOTO_PAGE_SIZE, PHOTO_TABLES, isPhotoProductionHost, isPhotoRecordUnpublished, optimizePhoto, photoCounts, photoStoragePath, recordKey, validPhotoAddress, type PhotoRecord, type PhotoTable } from "@/lib/crm-photos";
import { canValidatePhoto, editorialState, latestPhotoReviews, normalizePhotoSearch, nextReviewKey, technicalBatchSummary, type PhotoReview, type PhotoReviewAction } from "@/lib/crm-photo-review";
import { supabase } from "@/lib/supabase";
import { photoReviewPriority, photoSourceWarning } from "@/lib/editorial-quality";

const TABLE_LABELS: Record<PhotoTable, string> = { recursos_turisticos: "Recursos turísticos", monumentos: "Monumentos", miradouros: "Miradouros" };
type Check = "loaded" | "failed";
type Filter = "priority" | "source" | "pending" | "all" | "missing" | "invalid" | "repeated" | "failed" | "wrong" | "approved" | "unpublished";
const actionLabels: Record<PhotoReviewAction, string> = { validar:"Validada", incorreta:"Incorreta", reabrir:"Reaberta", substituir:"Substituída", repor:"Reposta" };

/** A technical test, never a visual or licence decision. */
function PhotoPreview({ value, alt, onResult, eager = false, contain = false }: { value: string; alt: string; onResult?: (status: Check) => void; eager?: boolean; contain?: boolean }) {
  const sources = useMemo(() => coverSources(validPhotoAddress(value), 960), [value]);
  const [attempt, setAttempt] = useState(0);
  const current = sources[attempt];
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (image.current?.complete && image.current.naturalWidth > 0) onResult?.("loaded");
  }, [current, onResult]);
  return current ? <img ref={image} src={current} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" className={"aspect-[4/3] w-full rounded-lg bg-muted " + (contain?"object-contain":"object-cover")} onLoad={() => onResult?.("loaded")} onError={() => {
    if (attempt + 1 >= sources.length) onResult?.("failed");
    setAttempt((n) => n + 1);
  }} /> : <div className="flex aspect-[4/3] w-full items-center justify-center rounded-lg border border-dashed bg-muted"><ImageOff className="h-6 w-6 text-muted-foreground" /></div>;
}

function PhotoReplacement({ row, records, history, available, onSaved, onClose, onNext }: { row: PhotoRecord; records: readonly PhotoRecord[]; history: PhotoReview[]; available: boolean; onSaved: (review: PhotoReview) => void; onClose: () => void; onNext: (()=>void) | null }) {
  const [address, setAddress] = useState(row.imagem_url ?? "");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [originalSize, setOriginalSize] = useState(0);
  const [rights, setRights] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [library, setLibrary] = useState(false);
  const [suggestions, setSuggestions] = useState(false);
  const [suggestedPhoto, setSuggestedPhoto] = useState<WikiPhotoCandidate|null>(null);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [currentCheck, setCurrentCheck] = useState<Check>();
  const [candidateCheck, setCandidateCheck] = useState<Check>();
  const test = typeof window === "undefined" || !isPhotoProductionHost(window.location.hostname);
  const currentState = editorialState(row.imagem_url, history[0]);
  const changed = Boolean(blob) || validPhotoAddress(address) !== validPhotoAddress(row.imagem_url);
  const candidateValid = canValidatePhoto(candidateCheck === "loaded", rights, Boolean(blob || validPhotoAddress(address)));
  const restore = history.find(h => (h.acao === "substituir" || h.acao === "repor") && h.imagem_url === row.imagem_url && h.anterior_url !== row.imagem_url);
  useEffect(() => {
    if (!blob) { setPreviewUrl(""); return; }
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  function leave(next:()=>void) {
    if((changed||rights||note.trim())&&!window.confirm("Existem alterações não guardadas. Pretendes descartá-las?"))return;
    next();
  }

  function chooseUrl(url: string) {
    if(suggestedPhoto&&note===suggestionCredit(suggestedPhoto))setNote("");
    setAddress(url); setSuggestedPhoto(null); setBlob(null); setRights(false); setCandidateCheck(undefined); setLibrary(false); setMessage("");
  }

  async function pick(file: File) {
    setBusy(true); setFailed(false); setMessage("");
    try {
      const optimized = await optimizePhoto(file);
      if(suggestedPhoto&&note===suggestionCredit(suggestedPhoto))setNote("");
      setBlob(optimized); setSuggestedPhoto(null); setOriginalSize(file.size); setRights(false); setCandidateCheck(undefined);
      setMessage("Fotografia otimizada. Confirma o local e os direitos de utilização.");
    } catch (e) { setFailed(true); setMessage(e instanceof Error ? e.message : "Não foi possível preparar a imagem."); }
    finally { setBusy(false); }
  }

  async function save(action: PhotoReviewAction, advance=false) {
    if (busy || !available) return;
    if (action === "validar" && (!canValidatePhoto(currentCheck === "loaded", rights, Boolean(validPhotoAddress(row.imagem_url))) || changed)) return;
    if (action === "substituir" && (!changed || !candidateValid)) return;
    if (action === "repor" && !restore) return;
    if (action === "incorreta" && !note.trim()) { setFailed(true); setMessage("Regista o motivo da rejeição (ex.: pertence a outro concelho)."); return; }
    let next = action === "repor" ? restore!.anterior_url : action === "substituir" ? validPhotoAddress(address) : row.imagem_url;
    if ((action === "substituir" || action === "repor") && !window.confirm(action === "repor" ? "Repor a associação anterior? A fotografia volta a ficar por rever." : "Publicar esta fotografia nesta ficha? O ficheiro anterior e o histórico são preservados.")) return;
    if (test) {
      if (action === "substituir" && blob) { setMessage("Simulação concluída: ficheiro preparado, não enviado para o Supabase."); setFailed(false); return; }
      onSaved({id:crypto.randomUUID(),tabela:row.table,local_id:row.id,imagem_url:next,anterior_url:row.imagem_url,estado:action==="validar"||action==="substituir"?"validada":action==="incorreta"?"incorreta":"por_rever",acao:action,nota:note,criado_em:new Date().toISOString()});
      setMessage("Simulação guardada apenas nesta sessão."); setFailed(false); setRights(false); if(advance)onNext?.(); return;
    }
    if (!supabase) return;
    setBusy(true); setMessage(""); setFailed(false);
    let uploaded = false;
    try {
      if (action === "substituir" && blob) {
        const path = photoStoragePath(row.table, row.slug || row.nome, crypto.randomUUID(), blob.type);
        const bucket = supabase.storage.from(PHOTO_BUCKET);
        const result = await bucket.upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: "31536000" });
        if (result.error) throw new Error(result.error.message);
        next = bucket.getPublicUrl(path).data.publicUrl;
        uploaded = true;
        setAddress(next); setBlob(null);
      }
      const result = await supabase.rpc("pt365_rever_foto", {p_tabela:row.table,p_local_id:row.id,p_atual:row.imagem_url,p_nova:next,p_acao:action,p_nota:note.trim()});
      if (result.error || !result.data) throw new Error(result.error?.message || "A alteração não foi confirmada.");
      const record = (Array.isArray(result.data) ? result.data[0] : result.data) as PhotoReview;
      if (!record?.id || record.local_id !== row.id || record.tabela !== row.table || record.imagem_url !== next) throw new Error("A alteração não foi confirmada. Sincroniza antes de continuar.");
      onSaved(record); setAddress(next ?? ""); setSuggestedPhoto(null); setBlob(null); setRights(false); setNote(""); if(next!==row.imagem_url)setCurrentCheck(undefined); setCandidateCheck(undefined);
      setMessage(action === "substituir" || action === "repor" ? "Fotografia atualizada e registada no histórico." : "Decisão guardada no histórico. A fotografia pública não foi alterada.");
      if(advance)onNext?.();
    } catch (e) {
      setFailed(true);
      setMessage((e instanceof Error ? e.message : "Falha ao guardar.") + (uploaded ? " O ficheiro foi enviado mas a associação não foi confirmada; o endereço foi mantido." : ""));
    } finally { setBusy(false); }
  }

  return <section id="crm-photo-editor-top" className="scroll-mt-24 space-y-4 rounded-2xl border-2 border-primary/30 bg-card p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-display text-xl font-bold">{row.nome}</h3><p className="text-sm text-muted-foreground">{row.concelho} · {TABLE_LABELS[row.table]} · {currentState.replace("_"," ")}</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" type="button" disabled={busy} onClick={()=>leave(onClose)}>Fechar ficha</Button>{onNext && <Button type="button" disabled={busy} onClick={()=>leave(onNext)}>Próxima ficha</Button>}</div></div>
    <div className="flex flex-wrap gap-3 text-sm"><a className="underline text-primary" href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(row.nome+" "+row.concelho)} target="_blank" rel="noreferrer">Confirmar localização no mapa</a>{row.slug&&<a className="underline text-primary" href={"/local/"+encodeURIComponent(row.slug)} target="_blank" rel="noreferrer">Ver ficha pública</a>}</div>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1"><h4 className="text-sm font-semibold">1. Fotografia atual</h4><PhotoPreview key={row.imagem_url ?? ""} value={row.imagem_url ?? ""} alt={row.nome} eager contain onResult={setCurrentCheck}/>{photoSourceWarning(row.imagem_url)&&<p className="text-xs text-amber-700">{photoSourceWarning(row.imagem_url)}</p>}<p className="text-xs text-muted-foreground">{currentCheck==="loaded"?"Carrega corretamente":currentCheck==="failed"?"Falhou neste navegador":validPhotoAddress(row.imagem_url)?"A testar...":"Sem endereço válido"}</p>{validPhotoAddress(row.imagem_url) && <a className="block truncate text-xs text-primary hover:underline" href={validPhotoAddress(row.imagem_url)} target="_blank" rel="noreferrer">Abrir fotografia original</a>}</div>
      <div className="space-y-1"><h4 className="text-sm font-semibold">2. Substituição (opcional)</h4>{previewUrl ? <img src={previewUrl} onLoad={()=>setCandidateCheck("loaded")} onError={()=>setCandidateCheck("failed")} className="aspect-[4/3] w-full rounded-lg bg-muted object-contain" alt="Nova fotografia" /> : changed ? <PhotoPreview key={address} value={address} alt={suggestedPhoto?.title||"Nova fotografia"} eager contain onResult={setCandidateCheck}/> : <div className="flex aspect-[4/3] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">Nenhuma alteração preparada</div>}
        {changed&&suggestedPhoto&&<div className="space-y-1"><p className="break-words text-sm font-semibold">{suggestedPhoto.title}</p><p className="break-words text-xs text-muted-foreground">{suggestedPhoto.description||"Sem descrição na fonte."}</p><a className="text-xs text-primary underline" href={suggestedPhoto.sourceUrl} target="_blank" rel="noreferrer">Confirmar fonte e licença</a></div>}
        {blob && <p className="text-xs text-muted-foreground">{Math.round(originalSize / 1024)} KB → {Math.round(blob.size / 1024)} KB após otimização</p>}
        {changed && <p className="text-xs text-muted-foreground">{candidateCheck==="loaded"?"Pré-visualização disponível":candidateCheck==="failed"?"A imagem não carregou":"A aguardar pré-visualização"}</p>}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"><Upload className="h-4 w-4" />Carregar fotografia<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => {const file = e.target.files?.[0]; if (file) void pick(file); e.target.value = "";}} /></label>
      <Button type="button" variant="outline" disabled={busy} onClick={() => setLibrary((x) => !x)}>{library ? "Fechar biblioteca" : "Escolher da biblioteca"}</Button>
      <Button type="button" variant="outline" disabled={busy} onClick={()=>setSuggestions(v=>!v)}>{suggestions?"Ocultar sugestões":"Sugerir fotografias"}</Button>
      <Button type="button" variant="outline" disabled={busy} asChild><a href={"https://commons.wikimedia.org/w/index.php?search="+encodeURIComponent(row.nome+" "+row.concelho)+"&title=Special:MediaSearch&type=image"} target="_blank" rel="noreferrer">Procurar no Commons</a></Button>
    </div>
    <label className="block space-y-1 text-sm font-medium">Endereço direto HTTPS da nova imagem<Input disabled={busy} value={blob ? "" : address} placeholder="https://..." onChange={(e) => chooseUrl(e.target.value)} /></label>
    {library && <CrmPhotoLibrary onSelect={chooseUrl} initialFolder={row.table} records={records} preferredRecord={recordKey(row)}/>}
    {suggestions&&<CrmPhotoSuggestions nome={row.nome} concelho={row.concelho} disabled={busy} onChoose={photo=>{chooseUrl(photo.fullUrl);setSuggestedPhoto(photo);setNote(suggestionCredit(photo));setSuggestions(false);}}/>}
    <div className="space-y-2 rounded-lg border p-3">
      <h4 className="font-semibold">3. Decisão editorial</h4>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={rights} disabled={busy} onChange={(e) => setRights(e.target.checked)} />Confirmo visualmente o local e tenho autorização/licença (incluindo os requisitos de atribuição, se aplicáveis).</label>
      <label className="block space-y-1 text-sm">Nota / fonte / autor / licença (obrigatório se incorreta)<Input maxLength={1000} disabled={busy} value={note} onChange={e=>setNote(e.target.value)} placeholder="Ex.: corresponde à igreja; autor e licença CC BY-SA"/></label>
      {!available && <p role="alert" className="text-sm text-destructive">Histórico indisponível. Escrita bloqueada; sincroniza ou verifica a instalação da base de dados.</p>}
      <div className="flex flex-wrap gap-2">
        {changed ? <Button type="button" disabled={busy||!available||!candidateValid} onClick={()=>void save("substituir",Boolean(onNext))}>{test?"Simular substituição":onNext?"Substituir e avançar":"Publicar substituição"}</Button> : <Button type="button" disabled={busy||!available||!canValidatePhoto(currentCheck==="loaded",rights,Boolean(validPhotoAddress(row.imagem_url)))} onClick={()=>void save("validar",Boolean(onNext))}>{onNext?"Validar e avançar":"Validar fotografia atual"}</Button>}
        <Button type="button" variant="outline" disabled={busy||!available||!row.imagem_url||!note.trim()} onClick={()=>void save("incorreta")}>Marcar incorreta</Button>
        <Button type="button" variant="outline" disabled={busy||!available||currentState==="por_rever"} onClick={()=>void save("reabrir")}>Voltar a rever</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={()=>{chooseUrl(row.imagem_url??"");setNote("");setFailed(false);setMessage("Alterações descartadas.");}}>Descartar</Button>
      </div>
      <p className="text-xs text-muted-foreground">Marcar incorreta regista um erro editorial e não apaga a imagem. Só publicar uma substituição ou repor uma versão altera a fotografia pública.</p>
    </div>
    {message && <p role="status" className={failed ? "rounded-lg bg-destructive/10 p-3 text-sm text-destructive" : "rounded-lg bg-muted p-3 text-sm"}>{message}</p>}
    <div className="space-y-2 border-t pt-3"><h4 className="font-semibold">Histórico da fotografia</h4>{history.length===0?<p className="text-sm text-muted-foreground">Ainda sem decisões registadas.</p>:history.slice(0,8).map(h=><div key={h.id} className="text-xs border-l-2 pl-2"><strong>{actionLabels[h.acao]}</strong> · {new Date(h.criado_em).toLocaleString("pt-PT")}{h.nota&&<p>{h.nota}</p>}</div>)}
      {restore && <Button type="button" size="sm" variant="outline" disabled={busy||!available} onClick={()=>void save("repor")}>Repor fotografia anterior</Button>}
    </div>
  </section>;
}

export function CrmPhotoTab({initialSelected, initialFilter, onChanged}: {initialSelected?: string | null; initialFilter?:string; onChanged?: () => void} = {}) {
  const [rows, setRows] = useState<PhotoRecord[]>([]);
  const [reviews, setReviews] = useState<PhotoReview[]>([]);
  const [reviewReady, setReviewReady] = useState(false);
  const [query, setQuery] = useState("");
  const [tableFilter, setTableFilter] = useState<PhotoTable | "all">("all");
  const [filter, setFilter] = useState<Filter>(initialFilter==="@missing"?"missing":"pending");
  const [mode, setMode] = useState<"audit" | "library">("audit");
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const [page, setPage] = useState(0);
  const [testBatch,setTestBatch]=useState<{pageKey:string;rows:string[];testable:string[];revision:number}|null>(null);
  const [selected, setSelected] = useState<string | null>(initialSelected ?? null);
  const [busy, setBusy] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const run = useRef(0);

  async function load() {
    if (!supabase) { setErrors(["Supabase indisponível."]); setBusy(false); return; }
    const client = supabase, version = ++run.current;
    setBusy(true); setErrors([]); setChecks({}); setPage(0); setTestBatch(null); setReviewReady(false);
    const results = await Promise.all(PHOTO_TABLES.map(async (table) => {
      const records: PhotoRecord[] = [];
      try {
        for (let offset = 0; ; offset += 500) {
          const { data, error } = await client.from(table).select("id,nome,slug,distrito,concelho,imagem_url,estado_funcionamento,verificado").order("id").range(offset, offset + 499);
          if (error) throw new Error(error.message);
          for (const raw of data ?? []) records.push({ table, id: String(raw.id), nome: String(raw.nome ?? ""), slug: String(raw.slug ?? ""), distrito: String(raw.distrito ?? ""), concelho: String(raw.concelho ?? ""), imagem_url: typeof raw.imagem_url === "string" ? raw.imagem_url : null, estado_funcionamento: raw.estado_funcionamento, verificado: raw.verificado });
          if ((data?.length ?? 0) < 500) break;
        }
        return { records, error: "" };
      } catch (e) { return { records, error: TABLE_LABELS[table] + ": " + (e instanceof Error ? e.message : "erro na leitura") }; }
    }));
    const history: PhotoReview[] = [];
    let reviewError = "";
    try {
      for (let offset = 0; ; offset += 500) {
        const {data,error} = await client.from("pt365_foto_revisoes").select("id,tabela,local_id,imagem_url,anterior_url,estado,acao,nota,criado_em").order("criado_em",{ascending:false}).order("id",{ascending:false}).range(offset,offset+499);
        if (error) throw new Error(error.message);
        history.push(...(data??[]) as PhotoReview[]);
        if ((data?.length??0)<500) break;
      }
    } catch (e) { reviewError="Histórico: "+(e instanceof Error?e.message:"erro na leitura"); }
    if (version !== run.current) return;
    setRows(results.flatMap((r) => r.records)); setReviews(history); setReviewReady(!reviewError);
    setErrors([...results.map(r=>r.error),reviewError].filter(Boolean)); setBusy(false);
  }
  useEffect(() => { void load(); return ()=>{run.current++}; }, []);

  const summary = useMemo(() => photoCounts(rows), [rows]);
  const latest = useMemo(()=>latestPhotoReviews(reviews),[reviews]);
  const stateOf = (row:PhotoRecord)=>editorialState(row.imagem_url, latest.get(recordKey(row)));
  const failedCount = Object.values(checks).filter((value) => value === "failed").length;
  const checkedCount = Object.keys(checks).length;
  const approved = rows.filter(r=>stateOf(r)==="validada").length;
  const wrong = rows.filter(r=>stateOf(r)==="incorreta").length;
  const pending = rows.length-approved-wrong;
  const unpublished = rows.filter(isPhotoRecordUnpublished).length;
  const priorityOf=(row:PhotoRecord)=>{const url=validPhotoAddress(row.imagem_url),state=stateOf(row);return photoReviewPriority({missing:!row.imagem_url?.trim(),invalid:!!row.imagem_url?.trim()&&!url,repeated:summary.repeated.has(url),suspicious:!!photoSourceWarning(row.imagem_url),failed:checks[recordKey(row)]==="failed",wrong:state==="incorreta",validated:state==="validada"});};
  const sourceWarnings=rows.filter(row=>!!photoSourceWarning(row.imagem_url)).length;
  const highPriority=rows.filter(row=>priorityOf(row)<2).length;
  const filtered = useMemo(() => {
    const term = normalizePhotoSearch(query);
    return rows.filter((row) => {
      const url = validPhotoAddress(row.imagem_url), state=editorialState(row.imagem_url, latest.get(recordKey(row)));
      if (tableFilter !== "all" && row.table !== tableFilter) return false;
      if (term && ![row.nome, row.slug, row.distrito, row.concelho].some((text) => normalizePhotoSearch(text).includes(term))) return false;
      if (filter === "priority") return priorityOf(row)<2;
      if (filter === "source") return Boolean(photoSourceWarning(row.imagem_url));
      if (filter === "missing") return !row.imagem_url?.trim();
      if (filter === "unpublished") return isPhotoRecordUnpublished(row);
      if (filter === "invalid") return !!row.imagem_url?.trim() && !url;
      if (filter === "repeated") return summary.repeated.has(url);
      if (filter === "failed") return checks[recordKey(row)] === "failed";
      if (filter === "pending") return state==="por_rever";
      if (filter === "approved") return state==="validada";
      if (filter === "wrong") return state==="incorreta";
      return true;
    }).sort((a,b) => priorityOf(a)-priorityOf(b)||a.nome.localeCompare(b.nome,"pt"));
  }, [rows, query, filter, tableFilter, summary, checks, latest]);
  const maxPage = Math.max(0, Math.ceil(filtered.length / PHOTO_PAGE_SIZE) - 1);
  const currentPage = Math.min(page, maxPage);
  const pageKey=JSON.stringify([page,query,filter,tableFilter]);
  const naturalPage=filtered.slice(currentPage*PHOTO_PAGE_SIZE,(currentPage+1)*PHOTO_PAGE_SIZE);
  // Keep the tested cards stable while their technical results change the filter order.
  const batch=testBatch?.pageKey===pageKey?testBatch:null;
  const pageRows=batch?batch.rows.flatMap(key=>{const row=rows.find(item=>recordKey(item)===key);return row?[row]:[];}):naturalPage;
  const batchStatus=batch?technicalBatchSummary(batch.testable,checks):null;
  const next=nextReviewKey(filtered.map(recordKey),selected);
  function openNext(){
    if(!next||next===selected)return;
    const index=filtered.findIndex(row=>recordKey(row)===next);
    if(index>=0){setPage(Math.floor(index/PHOTO_PAGE_SIZE));setTestBatch(null);}
    setSelected(next);
  }
  function testVisiblePage(){
    const keys=pageRows.map(recordKey);
    const testable=pageRows.filter(row=>Boolean(validPhotoAddress(row.imagem_url))).map(recordKey);
    setChecks(previous=>{const result={...previous};for(const key of testable)delete result[key];return result;});
    setTestBatch(previous=>({pageKey,rows:keys,testable,revision:(previous?.revision??0)+1}));
  }
  const active = rows.find((row) => recordKey(row) === selected);
  const test = typeof window === "undefined" || !isPhotoProductionHost(window.location.hostname);

  return <section className="space-y-4">
    <div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-display text-2xl font-bold">Curadoria de fotografias</h2><p className="text-sm text-muted-foreground">Abre uma ficha, decide se a fotografia corresponde ao local e guarda. Se estiver errada, marca-a ou substitui-a; depois avança para a próxima.</p></div><Button variant="outline" type="button" disabled={busy} onClick={() => void load()}><RefreshCw className="h-4 w-4" /> Sincronizar</Button></div>
    {test && <p className="rounded-lg border bg-muted p-3 text-sm">Versão de teste: as decisões e substituições são simulações, sem escrever no Supabase.</p>}
    {errors.length > 0 && <div role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">Inventário incompleto: {errors.join("; ")}</div>}
    <div className="flex flex-wrap gap-2"><Button variant={mode === "audit" ? "default" : "outline"} onClick={() => setMode("audit")}>Fila de revisão</Button><Button variant={mode === "library" ? "default" : "outline"} onClick={() => setMode("library")}>Biblioteca de fotografias</Button></div>
    {mode === "library" ? <CrmPhotoLibrary records={rows} /> : <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([["Por rever",pending,"pending"],["Validadas",approved,"approved"],["Incorretas",wrong,"wrong"],["Sem fotografia",summary.missing,"missing"]] as const).map(([label,count,id])=><button type="button" key={id} onClick={()=>{setFilter(id);setPage(0);setTestBatch(null);}} className={"rounded-xl border bg-card p-3 text-left "+(filter===id?"border-primary ring-1 ring-primary":"")}><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-bold">{busy || (!reviewReady&&id!=="missing") ? "…" : count}</p></button>)}
      </div>
      <p className="text-xs text-muted-foreground">{rows.length} fichas no inventário · “Por rever” refere-se à fotografia, não à publicação da ficha. O teste técnico verifica se a imagem abre; não confirma a identidade nem os direitos.</p>
      <div className="flex flex-wrap gap-2">
        {([["priority",`Prioridade (${highPriority})`],["source",`Fonte a confirmar (${sourceWarnings})`],["all","Todas"],["unpublished",`Não publicadas (${unpublished})`],["invalid",`URL inválido (${summary.invalid})`],["repeated",`URL repetido (${summary.matched})`],["failed",`Falha técnica (${failedCount})`]] as const).map(([id,label]) => <Button size="sm" key={id} variant={filter === id ? "default" : "outline"} onClick={() => {setFilter(id);setPage(0);setTestBatch(null);}}>{label}</Button>)}
      </div>
      <div className="flex flex-wrap gap-2"><Input aria-label="Pesquisar fichas" className="min-w-[220px] flex-1" placeholder="Pesquisar nome, distrito ou concelho" value={query} onChange={(e) => {setQuery(e.target.value); setPage(0);setTestBatch(null);}} /><select aria-label="Tipo de ficha" value={tableFilter} className="rounded-md border bg-background px-3 text-sm" onChange={(e) => {setTableFilter(e.target.value as PhotoTable | "all"); setPage(0);setTestBatch(null);}}><option value="all">Todos os tipos</option>{PHOTO_TABLES.map((table) => <option key={table} value={table}>{TABLE_LABELS[table]}</option>)}</select></div>
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{filtered.length} fichas neste filtro · {checkedCount} testes técnicos nesta sessão. Uma falha pode resultar da ligação à Internet.</p><Button size="sm" variant="outline" type="button" disabled={busy||!pageRows.some(row=>Boolean(validPhotoAddress(row.imagem_url)))||Boolean(batchStatus?.pending)} onClick={testVisiblePage}>{batchStatus?.pending?"A testar imagens…":batch?"Repetir teste desta página":`Testar imagens desta página (${pageRows.filter(row=>Boolean(validPhotoAddress(row.imagem_url))).length})`}</Button></div>
      {batchStatus && <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs"><span>Teste técnico: {batchStatus.loaded} carregaram · {batchStatus.failed} falharam · {batchStatus.pending} por testar. Não é uma validação editorial.</span><Button type="button" size="sm" variant="outline" onClick={()=>setTestBatch(null)}>Voltar a ordenar</Button></div>}
      {busy && <p role="status" className="text-sm text-muted-foreground">A consultar o inventário e o histórico...</p>}
      {active && summary.repeated.has(validPhotoAddress(active.imagem_url)) && <div className="rounded-lg border bg-muted/40 p-3 text-sm"><strong>Outras fichas com a mesma imagem:</strong> {rows.filter(r=>recordKey(r)!==recordKey(active)&&validPhotoAddress(r.imagem_url)===validPhotoAddress(active.imagem_url)).map(r=><Button key={recordKey(r)} type="button" size="sm" variant="link" onClick={()=>setSelected(recordKey(r))}>{r.nome} · {r.concelho}</Button>)}<p className="text-xs text-muted-foreground">Uma imagem partilhada não prova um erro; compara os locais antes de decidir.</p></div>}
      {active && <PhotoReplacement key={recordKey(active)} row={active} records={rows} available={reviewReady&&!busy} history={reviews.filter(r=>r.tabela===active.table&&r.local_id===active.id).sort((a,b)=>b.criado_em.localeCompare(a.criado_em)||b.id.localeCompare(a.id))} onClose={() => setSelected(null)} onNext={next&&next!==selected?openNext:null} onSaved={(review) => {
        setReviews(previous=>[review,...previous]);
        if (review.imagem_url!==active.imagem_url) {
          setRows(current=>current.map(row=>recordKey(row)===recordKey(active)?{...row,imagem_url:review.imagem_url}:row));
          setTestBatch(null);
          setChecks(current=>{const next={...current};delete next[recordKey(active)];return next;});
          if(!test) onChanged?.();
        }
      }} />}
      {!busy && !filtered.length && <p className="rounded-lg border p-4 text-sm text-muted-foreground">Não existem fichas neste filtro.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {pageRows.map((row) => {
          const key = recordKey(row); const status = checks[key], state=stateOf(row);
          return <article className="space-y-2 rounded-xl border bg-card p-2" key={key}><PhotoPreview key={(row.imagem_url ?? "")+":"+(batch?.testable.includes(key)?batch.revision:0)} value={row.imagem_url ?? ""} alt={row.nome} eager={Boolean(batch?.testable.includes(key))} onResult={(result) => setChecks((current) => current[key] === result ? current : { ...current, [key]: result })} /><p className="line-clamp-2 min-h-9 text-sm font-semibold">{row.nome}</p><p className="truncate text-xs text-muted-foreground">{row.concelho} · {TABLE_LABELS[row.table]}</p>{isPhotoRecordUnpublished(row)&&<p className="text-xs font-medium text-amber-700">Não publicada · {row.estado_funcionamento==="pendente_confirmacao"?"a confirmar":row.verificado!==true?"não verificada":"estado a rever"}</p>}<p className={"text-xs font-semibold "+(state==="validada"?"text-green-700":state==="incorreta"?"text-destructive":"text-muted-foreground")}>{state==="validada"?"Validada":state==="incorreta"?"Incorreta":"Por rever"}</p><p className="text-xs text-muted-foreground">{status === "loaded" ? "Teste: carregou" : status === "failed" ? "Teste: falhou" : !row.imagem_url ? "Sem fotografia" : !validPhotoAddress(row.imagem_url)?"URL inválido":"Sem teste técnico"}</p>{photoSourceWarning(row.imagem_url)&&<p className="text-xs text-amber-700">{photoSourceWarning(row.imagem_url)}</p>}<Button size="sm" variant="outline" className="w-full" onClick={() => {setSelected(key); requestAnimationFrame(() => document.getElementById("crm-photo-editor-top")?.scrollIntoView({block:"start"}));}}>Rever fotografia</Button></article>;
        })}
      </div>
      <div className="flex items-center justify-between gap-3"><Button size="sm" variant="outline" disabled={currentPage === 0 || busy} onClick={() => {setPage(currentPage - 1);setTestBatch(null);}}>Anterior</Button><span className="text-xs text-muted-foreground">Página {currentPage + 1} de {maxPage + 1}</span><Button size="sm" variant="outline" disabled={currentPage >= maxPage || busy} onClick={() => {setPage(currentPage + 1);setTestBatch(null);}}>Seguinte</Button></div>
    </>}
  </section>;
}
