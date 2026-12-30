import { useEffect,useMemo,useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PHOTO_TABLES,type PhotoTable,validPhotoAddress,isPhotoProductionHost } from "@/lib/crm-photos";
import { METRIC_EVENTS,METRIC_LABELS,type MetricEvent } from "@/lib/pt365-metrics";
import { DISCOVERY_AREAS,areaKey } from "@/lib/discovery-context";
import { lisbonDate } from "@/lib/municipal-agenda";
import { downloadCsvFile } from "@/lib/crm-curadoria";
import { CrmRecordEditor,type CrmRecordTarget } from "@/components/crm/CrmRecordEditor";
import { parseRecursoDurationMinutes } from "@/lib/recursos-turisticos";
import { supabase } from "@/lib/supabase";
import { NATIONAL_DISTRICTS } from "@/data/distritos";
import { buildCoverage, type CoverageRecord } from "@/lib/editorial-quality";
type Audit={table:PhotoTable;id:string;slug:string;nome:string;concelho:string;issues:string[]};
type Metric={dia:string;area:string;evento:MetricEvent;total:number};
const isEmpty=(value:unknown)=>value===null||value===undefined||String(value).trim()===""||/^(não publicad|não indicad|por confirmar|desconhecid)/i.test(String(value).trim());
const safeCell=(value:string)=>/^[=+\-@\t\r]/.test(value)?"'"+value:value;
export function CrmIndicatorsTab({onReviewPhoto}:{onReviewPhoto?:(key:string)=>void}={}){
  const [audit,setAudit]=useState<Audit[]>([]);const [metrics,setMetrics]=useState<Metric[]>([]);const [search,setSearch]=useState("");const [area,setArea]=useState("all");const [metricMessage,setMetricMessage]=useState("");const [auditMessage,setAuditMessage]=useState("");const [busy,setBusy]=useState(true);const [target,setTarget]=useState<CrmRecordTarget|null>(null);
  const test=typeof window==="undefined"||!isPhotoProductionHost(window.location.hostname);
  const [page,setPage]=useState(0);
  const [coverageRecords,setCoverageRecords]=useState<CoverageRecord[]|null>(null);
  const [coverageError,setCoverageError]=useState("");
  const [showAllCoverage,setShowAllCoverage]=useState(false);
  async function loadCoverage(){if(!supabase){setCoverageError("Base de dados indisponível.");return;}const {data,error}=await supabase.from("vw_seo_concelhos").select("distrito,distrito_slug,concelho,total_locais,total_gratuitos").limit(1000);
    if(error){setCoverageRecords(null);setCoverageError(error.message);return;}
    setCoverageError("");setCoverageRecords((data??[]).map(r=>({district:String(r.distrito_slug||r.distrito),municipality:String(r.concelho),total:Number(r.total_locais)||0,free:Number(r.total_gratuitos)||0})));
  }
  useEffect(()=>{void loadCoverage();},[]);
  const coverage=useMemo(()=>coverageRecords===null?[]:buildCoverage(NATIONAL_DISTRICTS.map(d=>({id:d.id,name:d.label.pt,municipalities:d.municipalities})),coverageRecords),[coverageRecords]);
  const gaps=coverage.filter(row=>row.total<4);
  async function loadAudit(){if(!supabase)return;setBusy(true);const client=supabase;const errors:string[]=[];
    const result=await Promise.all(PHOTO_TABLES.map(async table=>{
      const list:Audit[]=[];const columns="id,slug,nome,concelho,imagem_url,descricao,fonte_oficial,latitude,longitude,verificado"+(table==="miradouros"?",acessibilidade":table==="monumentos"?",horarios":",horarios,acessibilidade,estacionamento,duracao_estimada");
      for(let offset=0;;offset+=500){const {data,error}=await client.from(table).select(columns).order("id").range(offset,offset+499);if(error){errors.push(table+": "+error.message);break;}for(const raw of data??[]){const row=raw as unknown as Record<string,unknown>;const issues:string[]=[];
        if(!validPhotoAddress(row["imagem_url"]))issues.push("Fotografia");if(isEmpty(row["descricao"]))issues.push("Descrição");if(isEmpty(row["fonte_oficial"]))issues.push("Fonte");if(row["latitude"]==null||row["longitude"]==null)issues.push("Coordenadas");if(row["verificado"]!==true)issues.push("Verificação");
        if(table!=="miradouros"&&isEmpty(row["horarios"]))issues.push("Horário");if(table!=="monumentos"&&isEmpty(row["acessibilidade"]))issues.push("Acessibilidade");if(table==="recursos_turisticos"&&isEmpty(row["estacionamento"]))issues.push("Estacionamento");if(table==="recursos_turisticos"&&!(parseRecursoDurationMinutes(row["duracao_estimada"])>0))issues.push("Duração");
        list.push({table,id:String(row["id"]),slug:String(row["slug"]??""),nome:String(row["nome"]??""),concelho:String(row["concelho"]??""),issues});}if((data?.length??0)<500)break;}return list;
    }));setAudit(result.flat());setAuditMessage(errors.join("; "));setBusy(false);}
  async function loadMetrics(){if(!supabase)return;const start=new Date();start.setDate(start.getDate()-29);
    let query=supabase.from("pt365_metricas_diarias").select("dia,area,evento,total").gte("dia",lisbonDate(start)).order("dia",{ascending:false});
    if(area!=="all")query=query.eq("area",area);
    const {data,error}=await query.limit(1000);
    if(error){setMetrics([]);setMetricMessage("Medição ainda não instalada ou sem acesso. Não existem métricas simuladas no relatório.");return;}
    setMetrics((data??[]) as Metric[]);setMetricMessage((data?.length??0)>=1000?"Amostra limitada a 1.000 linhas; escolhe um concelho para obter resultados mais específicos.":"Últimos 30 dias. Contagens indicativas, sujeitas a repetição e limites de recolha. Não são visitantes únicos, reservas nem vendas.");}
  useEffect(()=>{void loadAudit();},[]);useEffect(()=>{void loadMetrics();},[area]);
  const queue=useMemo(()=>audit.filter(r=>r.issues.length&&[r.nome,r.concelho,r.table,...r.issues].join(" ").toLowerCase().includes(search.toLowerCase())).sort((a,b)=>b.issues.length-a.issues.length||a.nome.localeCompare(b.nome,"pt")),[audit,search]);
  const counts=useMemo(()=>{const result:Record<string,number>={};for(const record of audit)for(const issue of record.issues)result[issue]=(result[issue]??0)+1;return result;},[audit]);
  return <section className="space-y-6"><div><h2 className="font-display text-2xl font-bold">Indicadores de impacto</h2><p className="text-sm text-muted-foreground">Métricas agregadas por território, sem identificação ou coordenadas na tabela. Limites: 60 ações/minuto e 10.000/dia por evento e território.</p></div><div className="flex flex-wrap gap-2"><select aria-label="Território" className="h-10 rounded-md border bg-background px-2" value={area} onChange={e=>setArea(e.target.value)}><option value="all">Todos os territórios</option><option value="national">Portugal (sem concelho)</option>{DISCOVERY_AREAS.map(a=><option key={areaKey(a)} value={areaKey(a)}>{a.municipality} · {a.district}</option>)}</select><Button variant="outline" onClick={()=>void loadMetrics()}>Atualizar</Button><Button variant="outline" disabled={!metrics.length} onClick={()=>downloadCsvFile("Portugal365-indicadores.csv",["Dia","Território","Evento","Ações"],metrics.map(m=>[m.dia,safeCell(m.area),METRIC_LABELS[m.evento],m.total]))}>Exportar CSV</Button></div><p className="text-xs text-muted-foreground">{metricMessage}</p>
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{METRIC_EVENTS.map(event=><div key={event} className="rounded-xl border bg-card p-3"><p className="text-xs text-muted-foreground">{METRIC_LABELS[event]}</p><p className="text-xl font-bold">{metricMessage.startsWith("Medição")?"—":metrics.filter(m=>m.evento===event).reduce((n,m)=>n+m.total,0)}</p></div>)}</div>
  <section className="space-y-3 rounded-xl border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-display text-xl font-bold">Cobertura dos 308 concelhos</h2><p className="text-xs text-muted-foreground">Fichas na vista pública; os rascunhos não são contados. Prioriza os territórios com menos de quatro locais.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={()=>void loadCoverage()}>Atualizar</Button><Button variant="outline" size="sm" disabled={!coverage.length} onClick={()=>downloadCsvFile("Portugal365-cobertura.csv",["Distrito","Concelho","Fichas públicas","Gratuitas"],coverage.map(r=>[r.districtName,r.municipality,r.total,r.free]))}>Exportar CSV</Button></div></div>
  {coverageError?<p role="alert" className="text-sm text-destructive">{coverageError}</p>:coverageRecords===null?<p className="text-sm text-muted-foreground">A consultar cobertura...</p>:<><div className="grid gap-2 grid-cols-3">{[[coverage.filter(r=>r.total===0).length,"Sem fichas"],[coverage.filter(r=>r.total>0&&r.total<4).length,"1–3 fichas"],[coverage.filter(r=>r.total>=4).length,"4 ou mais"]].map(([n,label])=><div key={label} className="rounded-lg border p-3"><p className="text-xl font-bold">{n}</p><p className="text-xs text-muted-foreground">{label}</p></div>)}</div>
  <div className="divide-y">{gaps.slice(0,showAllCoverage?gaps.length:12).map(r=><div key={r.district+"|"+r.municipality} className="flex items-center justify-between gap-2 py-2"><div><p className="text-sm font-semibold">{r.municipality}</p><p className="text-xs text-muted-foreground">{r.districtName} · {r.total} locais · {r.free} grátis</p></div><Button size="sm" variant="outline" onClick={()=>{setSearch(r.municipality);setPage(0);}}>Rever fichas</Button></div>)}</div>{gaps.length>12&&<Button size="sm" variant="outline" onClick={()=>setShowAllCoverage(v=>!v)}>{showAllCoverage?"Mostrar menos":`Ver todos os ${gaps.length} concelhos prioritários`}</Button>}</>}
  </section>
  <section className="space-y-3"><h2 className="font-display text-2xl font-bold">Fila de qualidade das fichas</h2><p className="text-sm text-muted-foreground">Prioriza campos que precisam de confirmação. Um campo preenchido não comprova a exatidão do conteúdo. Só são avaliados os campos existentes na respetiva tabela.</p>{auditMessage&&<p role="alert" className="text-sm text-destructive">Inventário parcial: {auditMessage}</p>}<div className="flex flex-wrap gap-2">{Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([label,count])=><button key={label} type="button" className="rounded-full border bg-card px-3 py-1 text-xs" onClick={()=>{setSearch(label);setPage(0);}}>{label}: {count}</button>)}</div><div className="flex flex-wrap gap-2"><Input className="min-w-[220px] flex-1" placeholder="Pesquisar por lugar, concelho ou campo" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/><Button variant="outline" disabled={busy} onClick={()=>void loadAudit()}>Atualizar</Button><Button variant="outline" disabled={!queue.length} onClick={()=>downloadCsvFile("Portugal365-fila-qualidade.csv",["Local","Concelho","Tabela","A rever"],queue.map(r=>[safeCell(r.nome),safeCell(r.concelho),r.table,r.issues.join(", ")]))}>Exportar fila</Button></div><p className="text-xs text-muted-foreground">{busy?"A consultar…":`${audit.length} fichas consultadas · ${queue.length} com itens a rever neste filtro`}{test?" · Edição apenas simulada neste teste.":""}</p>
  <div className="divide-y rounded-xl border bg-card">{queue.slice(page*25,(page+1)*25).map(r=><div key={r.table+":"+r.id} className="flex flex-wrap items-center justify-between gap-2 p-3"><div><p className="text-sm font-bold">{r.nome} · {r.concelho}</p><p className="text-xs text-muted-foreground">{r.table} · {r.issues.join(" · ")}</p></div><Button size="sm" variant="outline" onClick={()=>setTarget({table:r.table,id:r.id,slug:r.slug,title:r.nome})}>Editar ficha</Button></div>)}</div>
  <div className="flex justify-between"><Button size="sm" disabled={page===0} variant="outline" onClick={()=>setPage(p=>p-1)}>Anterior</Button><Button size="sm" disabled={(page+1)*25>=queue.length} variant="outline" onClick={()=>setPage(p=>p+1)}>Seguinte</Button></div>
  </section><CrmRecordEditor target={target} onClose={()=>setTarget(null)} onSaved={loadAudit} onReviewPhoto={target=>{setTarget(null);onReviewPhoto?.(target.table+":"+target.id);}}/>
  </section>;
}
