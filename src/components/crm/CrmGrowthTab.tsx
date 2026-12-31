import {useEffect,useMemo,useState} from "react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {supabase} from "@/lib/supabase";
import {NATIONAL_DISTRICTS} from "@/data/distritos";
import {buildGrowth,growthTotals,MUNICIPALITY_GOAL,territoryKey,growthFilter,type CoverageItem} from "@/lib/crm-growth";
import {downloadCsvFile} from "@/lib/crm-curadoria";
import {PHOTO_TABLES} from "@/lib/crm-photos";
import type {CrmTabId} from "@/lib/crm-workspace";
type Raw=Record<string,unknown>;
export function CrmGrowthTab({onNavigate}:{onNavigate:(tab:CrmTabId,filter?:string)=>void}){
 const [rows,setRows]=useState<CoverageItem[]|null>(null),[error,setError]=useState(""),[draftWarning,setDraftWarning]=useState(false),[busy,setBusy]=useState(true),[revision,setRevision]=useState(0);
 const [district,setDistrict]=useState("all"),[query,setQuery]=useState(""),[filter,setFilter]=useState("pending"),[page,setPage]=useState(0);
 useEffect(()=>{let cancelled=false;const client=supabase;setBusy(true);setError("");setDraftWarning(false);
   if(!client){setError("Base de dados indisponível.");setBusy(false);return;}
   async function load(table:string,columns:string,draft=false){const data:Raw[]=[];for(let offset=0;;offset+=500){
     let q=client!.from(table).select(columns).order("id").range(offset,offset+499);
     if(draft)q=q.or("verificado.is.false,verificado.is.null,estado_funcionamento.neq.ativo");
     const result=await q;if(result.error)throw new Error(table+": "+result.error.message);
     data.push(...((result.data??[]) as unknown as Raw[]));if((result.data?.length??0)<500)break;
   }return data;}
   void (async()=>{try{const published=await load("vw_todos_pontos_interesse","id,origem_tabela,nome,slug,categoria,subtipo,distrito,concelho,latitude,longitude,preco_entrada,imagem_url");
     const drafts=await Promise.allSettled(PHOTO_TABLES.map(t=>load(t,"id,slug,distrito,concelho,verificado,estado_funcionamento",true)));
     if(cancelled)return;setDraftWarning(drafts.some(x=>x.status==="rejected"));setRows(buildGrowth(published,drafts.flatMap(x=>x.status==="fulfilled"?x.value:[])));
   }catch(e){if(!cancelled){setRows(null);setError(e instanceof Error?e.message:"Erro na consulta de cobertura.");}}finally{if(!cancelled)setBusy(false);}})();
   return()=>{cancelled=true;};
 },[revision]);
 const t=rows?growthTotals(rows):null;
 const visible=useMemo(()=>(rows??[]).filter(r=>(district==="all"||district===r.district)&&(filter==="all"||filter==="pending"&&r.missing>0||filter==="empty"&&r.freePhoto===0||filter==="done"&&r.missing===0)&&territoryKey(r.municipality).includes(territoryKey(query))),[rows,district,query,filter]);
 const pages=Math.max(1,Math.ceil(visible.length/25)),current=Math.min(page,pages-1);
 return <section className="space-y-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="font-display text-2xl font-bold">Crescimento nacional</h1><p className="text-sm text-muted-foreground">Meta: 5 descobertas gratuitas e com fotografia em cada um dos 308 concelhos.</p></div><div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={()=>setRevision(v=>v+1)}>Atualizar</Button><Button variant="outline" disabled={!rows||busy} onClick={()=>downloadCsvFile("Portugal365-crescimento.csv",["Distrito","Concelho","Grátis com foto","Preço zero indicado","Sem fotografia","Por rever","Faltam para 5"],(rows??[]).map(r=>[r.districtName,r.municipality,r.freePhoto,r.explicitFree,r.needsPhoto,draftWarning?"Indisponível":r.drafts,r.missing]))}>Exportar CSV</Button></div></div>
 {error&&<p role="alert" className="rounded-lg border p-3 text-sm text-destructive">{error}. Não são mostradas estimativas falsas.</p>}
 {busy&&<p role="status" className="text-sm text-muted-foreground">A contar fichas públicas e rascunhos…</p>}
 {t&&<><div className="rounded-xl border bg-card p-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-semibold">Progresso da meta territorial</p><strong>{t.covered} / {t.target}</strong></div><div role="progressbar" aria-label="Meta territorial" aria-valuenow={t.covered} aria-valuemax={t.target} className="mt-2 h-3 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width:100*t.covered/t.target+"%"}}/></div><p className="mt-2 text-xs text-muted-foreground">Cada concelho contribui no máximo com cinco fichas. Excedentes de outros concelhos não compensam faltas.</p></div><div className="grid gap-3 grid-cols-2 lg:grid-cols-4">{[[t.complete,"Concelhos com 5+"],[t.priority,"Concelhos prioritários"],[t.empty,"Sem gratuitas com foto"],[t.missing,"Fichas em falta"]].map(([n,label])=><div key={label} className="rounded-xl border bg-card p-4"><p className="text-2xl font-bold">{n}</p><p className="text-sm text-muted-foreground">{label}</p></div>)}</div>
 <p className="text-xs text-muted-foreground">Contagem de locais públicos distintos com coordenadas, URL de fotografia válida e preço zero ou categoria de acesso livre sem preço indicado. A contagem não comprova autenticidade, licença ou carregamento da fotografia. Os rascunhos não contam.{draftWarning?" Algumas tabelas de rascunhos não foram carregadas.":""}</p>
 <div className="flex flex-wrap gap-2"><Input className="min-w-[170px] flex-1" aria-label="Pesquisar concelho" placeholder="Pesquisar concelho" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/><select aria-label="Região" className="rounded-md border bg-background p-2 text-sm" value={district} onChange={e=>{setDistrict(e.target.value);setPage(0);}}><option value="all">Todos os distritos</option>{NATIONAL_DISTRICTS.map(d=><option key={d.id} value={d.id}>{d.label.pt}</option>)}</select><select aria-label="Cobertura" className="rounded-md border bg-background p-2 text-sm" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}><option value="pending">Abaixo da meta</option><option value="empty">Sem gratuitas com foto</option><option value="done">Meta cumprida</option><option value="all">Todos os concelhos</option></select></div>
 <div className="divide-y rounded-xl border bg-card">{visible.slice(current*25,(current+1)*25).map(r=><article key={r.district+"|"+r.municipality} className="flex flex-wrap items-center justify-between gap-3 p-3"><div className="min-w-[180px] flex-1"><h3 className="font-semibold">{r.municipality} <span className="font-normal text-xs text-muted-foreground">· {r.districtName}</span></h3><p className="text-xs text-muted-foreground">{r.freePhoto} grátis com foto ({r.explicitFree} com preço zero indicado) · {r.needsPhoto} a completar foto · {draftWarning?"—":r.drafts} por rever</p></div><span className={r.missing?"rounded bg-amber-100 px-2 py-1 text-xs text-amber-900":"rounded bg-green-100 px-2 py-1 text-xs text-green-900"}>{r.missing? "Faltam "+r.missing:"Meta cumprida"}</span><Button variant="outline" size="sm" onClick={()=>onNavigate("locais",growthFilter(r.district,r.municipality))}>Gerir fichas</Button></article>)}{!visible.length&&<p className="p-3 text-sm text-muted-foreground">Sem concelhos neste filtro.</p>}</div>
 <div className="flex items-center justify-between"><Button size="sm" variant="outline" disabled={current===0} onClick={()=>setPage(current-1)}>Anterior</Button><span className="text-xs">{visible.length} concelhos · Página {current+1} de {pages}</span><Button size="sm" variant="outline" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>Seguinte</Button></div></>}
 </section>;
}
