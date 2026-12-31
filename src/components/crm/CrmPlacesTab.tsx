import { useMemo, useState, type FormEvent } from "react";
import { ImageOff, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CrmRecordEditor, type CrmRecordTarget } from "@/components/crm/CrmRecordEditor";
import { RECURSO_CATEGORIES } from "@/data/distritos";
import type { CrmPlaceRecord } from "@/lib/crm-curadoria";
import { isPhotoProductionHost, validPhotoAddress } from "@/lib/crm-photos";
import { normalizePhotoSearch } from "@/lib/crm-photo-review";
import { municipalityKey, parseGrowthFilter } from "@/lib/crm-growth";
import { supabase } from "@/lib/supabase";

type Props = { places: CrmPlaceRecord[]; onRefresh: () => Promise<void>; onReviewPhoto: (key:string)=>void; initialQuery?:string };
const PAGE = 30;
const blank = {nome:"",slug:"",categoria:"monumentos",distrito:"",concelho:"",freguesia:"",descricao:"",fonte_oficial:""};
const cleanSlug = (value:string)=>normalizePhotoSearch(value).replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
const originalId = (id:string)=>id.includes(":")?id.split(":").at(-1)??"":id;
const keyOf = (p:CrmPlaceRecord)=>p.tabela+":"+originalId(p.id);

export function CrmPlacesTab({places,onRefresh,onReviewPhoto,initialQuery=""}:Props){
  const initialTerritory=parseGrowthFilter(initialQuery);
  const [territory,setTerritory]=useState(initialTerritory);
  const [query,setQuery]=useState(initialTerritory?"":initialQuery);
  const [filter,setFilter]=useState<"all"|"missing"|"with">("all");
  const [page,setPage]=useState(0);
  const [target,setTarget]=useState<CrmRecordTarget|null>(null);
  const [creating,setCreating]=useState(false);
  const [draft,setDraft]=useState(blank);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState(false);
  const test=typeof window==="undefined"||!isPhotoProductionHost(window.location.hostname);
  const matches=useMemo(()=>places.filter(p=>{
    if(territory&&municipalityKey(p.distrito,p.concelho)!==municipalityKey(territory.district,territory.municipality))return false;
    if(filter==="missing"&&validPhotoAddress(p.imagem_url))return false;
    if(filter==="with"&&!validPhotoAddress(p.imagem_url))return false;
    return normalizePhotoSearch([p.nome,p.slug,p.distrito,p.concelho,p.freguesia].join(" ")).includes(normalizePhotoSearch(query));
  }).sort((a,b)=>a.nome.localeCompare(b.nome,"pt")),[places,filter,query,territory]);
  const maxPage=Math.max(0,Math.ceil(matches.length/PAGE)-1), currentPage=Math.min(page,maxPage);
  async function create(e:FormEvent){
    e.preventDefault();setMessage("");setError(false);
    const slug=cleanSlug(draft.slug||[draft.nome,draft.concelho].join(" "));
    if(!slug||!draft.nome.trim()||!draft.distrito.trim()||!draft.concelho.trim()||!draft.fonte_oficial.trim()){setMessage("Preenche nome, categoria, distrito, concelho e fonte oficial.");setError(true);return;}
    if(test){setMessage("Simulação concluída: nenhuma ficha criada.");return;}
    if(!supabase)return;
    setBusy(true);
    try{
      const payload={...Object.fromEntries(Object.entries(draft).map(([k,v])=>[k,v.trim()||null])),slug,distrito:draft.distrito.trim().toLowerCase(),verificado:false,estado_funcionamento:"pendente_confirmacao"};
      const {data,error}=await supabase.from("recursos_turisticos").insert(payload).select("id");
      if(error||data?.length!==1)throw new Error(error?.message||"Criação não confirmada.");
      setMessage("Nova ficha criada por verificar; completa os dados e associa a fotografia na curadoria.");
      setCreating(false);setDraft(blank);await onRefresh();
    }catch(e){setError(true);setMessage(e instanceof Error?e.message:"Erro ao criar ficha.");}finally{setBusy(false);}
  }
  return <section className="space-y-4">
    <div className="flex flex-wrap justify-between gap-2"><div><h2 className="font-display text-2xl font-bold">Fichas do guia</h2><p className="text-sm text-muted-foreground">Edita a ficha na tabela de origem. Valida ou muda a fotografia na fila própria.</p></div><Button onClick={()=>{setCreating(true);setDraft(territory?{...blank,distrito:territory.district,concelho:territory.municipality}:blank);setMessage("");}}><Plus className="h-4 w-4"/> Novo local</Button></div>
    {territory&&<div className="flex items-center justify-between rounded-lg border p-2 text-sm"><strong>{territory.municipality} · {territory.district.replaceAll("_"," ")}</strong><Button size="sm" variant="ghost" onClick={()=>{setTerritory(null);setPage(0);}}>Limpar concelho</Button></div>}
    <div className="flex flex-wrap items-center gap-2"><Input aria-label="Pesquisar locais" placeholder="Pesquisar nome, concelho ou distrito" className="min-w-[220px] flex-1" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/><select aria-label="Filtrar por fotografia" className="rounded-md border bg-background p-2 text-sm" value={filter} onChange={e=>{setFilter(e.target.value as typeof filter);setPage(0);}}><option value="all">Todos</option><option value="missing">Sem URL de foto válida</option><option value="with">Com URL de foto válida</option></select></div>
    {message&&<p role="status" className={"rounded-lg border p-3 text-sm "+(error?"text-destructive":"")}>{message}</p>}
    {creating&&<form onSubmit={create} className="space-y-3 rounded-xl border bg-card p-4"><h3 className="font-semibold">Novo recurso turístico</h3><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Categoria<select className="block h-10 w-full rounded-md border bg-background px-2" value={draft.categoria} onChange={e=>setDraft(old=>({...old,categoria:e.target.value}))}>{RECURSO_CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.label.pt}</option>)}</select></label>{([["nome","Nome"],["slug","Slug (opcional)"],["distrito","Distrito"],["concelho","Concelho"],["freguesia","Freguesia"],["fonte_oficial","Fonte oficial"]] as const).map(([key,label])=><label key={key} className="text-sm">{label}<Input value={draft[key]} required={["nome","categoria","distrito","concelho","fonte_oficial"].includes(key)} onChange={e=>setDraft(old=>({...old,[key]:e.target.value}))}/></label>)}</div><label className="block text-sm">Descrição<Textarea value={draft.descricao} onChange={e=>setDraft(old=>({...old,descricao:e.target.value}))}/></label><p className="text-xs text-muted-foreground">A ficha será criada por verificar e sem imagem. Completa os restantes campos e valida a fotografia de seguida.</p><div className="flex gap-2"><Button type="submit" disabled={busy}>{test?"Simular criação":"Criar ficha"}</Button><Button type="button" variant="outline" disabled={busy} onClick={()=>{setCreating(false);setDraft(blank);setMessage("Rascunho descartado.");}}>Descartar</Button></div></form>}
    <p className="text-xs text-muted-foreground">{matches.length} fichas encontradas</p>
    {!matches.length&&<p className="rounded-lg border p-4 text-sm text-muted-foreground"><Search className="inline h-4 w-4"/> Nenhuma ficha corresponde aos filtros.</p>}
    <div className="divide-y rounded-xl border bg-card">{matches.slice(currentPage*PAGE,(currentPage+1)*PAGE).map(p=><article key={keyOf(p)} className="flex flex-wrap items-center gap-3 p-3">
      {validPhotoAddress(p.imagem_url)?<img src={p.imagem_url} alt="" loading="lazy" className="h-12 w-12 rounded-lg object-cover"/>:<div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted"><ImageOff className="h-5 w-5"/></div>}
      <div className="min-w-[140px] flex-1"><p className="text-sm font-bold">{p.nome}</p><p className="text-xs text-muted-foreground">{p.concelho} · {p.distrito} · {p.tabela.replaceAll("_"," ")} · {p.estado_funcionamento?.replaceAll("_"," ")}</p></div>
      <Button type="button" size="sm" variant="outline" onClick={()=>setTarget({table:p.tabela,id:originalId(p.id),slug:p.slug,title:p.nome})}>Editar ficha</Button><Button type="button" size="sm" variant="outline" onClick={()=>onReviewPhoto(keyOf(p))}>Rever fotografia</Button>
    </article>)}</div>
    <div className="flex items-center justify-between"><Button size="sm" variant="outline" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Anterior</Button><span className="text-xs">Página {currentPage+1} de {maxPage+1}</span><Button size="sm" variant="outline" disabled={currentPage===maxPage} onClick={()=>setPage(currentPage+1)}>Seguinte</Button></div>
    <CrmRecordEditor target={target} onClose={()=>setTarget(null)} onSaved={onRefresh} onReviewPhoto={value=>{setTarget(null);onReviewPhoto(value.table+":"+originalId(value.id));}}/>
  </section>;
}
