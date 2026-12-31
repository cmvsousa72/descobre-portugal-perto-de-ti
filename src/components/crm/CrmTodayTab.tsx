import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowRight, Bell, Building2, CalendarClock, Camera, CheckCircle2, CreditCard, QrCode, Users, MessageSquare, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { PHOTO_TABLES } from "@/lib/crm-photos";
import { relativeLisbonDay, type CrmTabId } from "@/lib/crm-workspace";
type CardKey="due"|"leads"|"payment"|"active"|"renewals"|"qr"|"suggestions"|"affiliates"|"photos";
type DueLead={id:string;entidade:string;concelho:string;proxima_acao:string;data_seguimento:string};
const CARDS:{key:CardKey;label:string;detail:string;tab:CrmTabId;icon:typeof Bell;priority?:boolean;filter?:string}[]=[
 {key:"due",label:"Seguimentos a fazer",detail:"Vencidos ou para hoje",tab:"comercial",icon:CalendarClock,priority:true,filter:"@due"},
 {key:"payment",label:"Adesões por validar",detail:"Confirmar pagamento antes de aprovar",tab:"empresas",icon:CreditCard,priority:true,filter:"@pending"},
 {key:"renewals",label:"Renovações próximas",detail:"Fichas ativas a expirar em 30 dias",tab:"empresas",icon:CalendarClock,priority:true,filter:"@renewals"},
 {key:"qr",label:"Pré-adesões QR visíveis",detail:"Oportunidades de conversão",tab:"qr-partners",icon:QrCode},
 {key:"leads",label:"Oportunidades abertas",detail:"Municípios e negócios locais",tab:"comercial",icon:TrendingUp},
 {key:"active",label:"Clientes ativos",detail:"Fichas comerciais em vigor",tab:"empresas",icon:Building2,filter:"@active"},
 {key:"suggestions",label:"Sugestões por rever",detail:"Contribuições da comunidade",tab:"sugestoes",icon:MessageSquare},
 {key:"affiliates",label:"Rede de comunidade",detail:"Afiliados e embaixadores ativos",tab:"afiliados",icon:Users},
 {key:"photos",label:"Fichas sem fotografia",detail:"Fila editorial prioritária",tab:"fotografias",icon:Camera,filter:"@missing"},
];
const TEST_SLUGS="(passeios-teste-algarve,passeios-teste-algarve-b51p)";
const PAID_PLANS=["comercio_local","operador_turistico","multi_experiencia","profissional","destaque"];
type CountResult={count:number|null;error:unknown};
export function CrmTodayTab({onNavigate,refresh=0}:{onNavigate:(tab:CrmTabId,filter?:string)=>void;refresh?:number}){
 const [counts,setCounts]=useState<Partial<Record<CardKey,number|null>>>({});const [tasks,setTasks]=useState<DueLead[]>([]);const [loading,setLoading]=useState(true);const [issues,setIssues]=useState<string[]>([]);
 useEffect(()=>{let cancelled=false;const client=supabase;setLoading(true);setCounts({});setTasks([]);setIssues([]);
  if(!client){setIssues(["Base de dados indisponível."]);setLoading(false);return;}
  const now=new Date().toISOString(),today=relativeLisbonDay(),end=relativeLisbonDay(31)+"T00:00:00Z";
  const dueQuery=()=>client.from("pt365_crm_oportunidades").select("id",{count:"exact",head:true}).not("estado","in","(ganho,perdido)").lte("data_seguimento",today);
  const business=()=>client.from("empresas").select("id",{count:"exact",head:true}).not("slug","in",TEST_SLUGS).in("plano",PAID_PLANS);
  const active=()=>business().eq("estado","ativo").or(`data_expiracao.is.null,data_expiracao.gt.${now}`);
  const requests:Record<CardKey,PromiseLike<CountResult>>={due:dueQuery(),leads:client.from("pt365_crm_oportunidades").select("id",{count:"exact",head:true}).not("estado","in","(ganho,perdido)"),payment:business().eq("estado","pendente"),active:active(),renewals:business().eq("estado","ativo").gt("data_expiracao",now).lt("data_expiracao",end),qr:client.from("pt365_qr_parceiros").select("id",{count:"exact",head:true}).eq("oculto",false).gt("expira_em",now),suggestions:client.from("sugestoes_comunidade").select("id",{count:"exact",head:true}).eq("estado","pendente"),affiliates:client.from("comercio_local_sugestoes").select("id",{count:"exact",head:true}).eq("tipo","afiliado_parceiro").eq("estado","ativo"),photos:Promise.all(PHOTO_TABLES.map(table=>client.from(table).select("id",{count:"exact",head:true}).or("imagem_url.is.null,imagem_url.eq."))).then(r=>({count:r.some(x=>x.error||x.count===null)?null:r.reduce((sum,x)=>sum+(x.count??0),0),error:r.find(x=>x.error)?.error??null}))};
  void Promise.allSettled(Object.entries(requests).map(async([key,request])=>[key,await request] as const)).then(results=>{if(cancelled)return;const data:Partial<Record<CardKey,number|null>>={};const failures:string[]=[];results.forEach((result,i)=>{const key=Object.keys(requests)[i] as CardKey;if(result.status==="fulfilled"&&!result.value[1].error&&result.value[1].count!==null)data[key]=result.value[1].count;else{data[key]=null;failures.push(CARDS.find(c=>c.key===key)?.label??key);}});setCounts(data);setIssues(failures);setLoading(false);});
  void (async()=>{try{const {data,error}=await client.from("pt365_crm_oportunidades").select("id,entidade,concelho,proxima_acao,data_seguimento").not("estado","in","(ganho,perdido)").lte("data_seguimento",today).order("data_seguimento").limit(6);if(!cancelled&&!error)setTasks((data??[]) as DueLead[]);}catch{/* counts show availability */}})();
  return()=>{cancelled=true;};
 },[refresh]);
 const urgent=CARDS.filter(c=>c.priority).reduce((n,c)=>n+(counts[c.key]??0),0);
 const complete=CARDS.filter(c=>c.priority).every(c=>typeof counts[c.key]==="number");
 return <section className="space-y-6">
  <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-muted-foreground capitalize">{new Intl.DateTimeFormat("pt-PT",{dateStyle:"full",timeZone:"Europe/Lisbon"}).format(new Date())}</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-foreground">O meu dia</h1></div><Button onClick={()=>onNavigate("comercial","@new")}>+ Nova oportunidade</Button></div>
  <div className="flex gap-3 items-center rounded-2xl bg-[#163d30] p-5 text-white shadow-sm"><div className="rounded-xl bg-white/10 p-3">{!loading&&complete&&urgent===0?<CheckCircle2 className="h-6 w-6"/>:<Bell className="h-6 w-6"/>}</div><div><h2 className="font-semibold text-lg">{loading?"A consultar as prioridades…":complete?urgent===0?"Sem prioridades comerciais pendentes":`${urgent} ações comerciais a acompanhar`:"Prioridades parcialmente disponíveis"}</h2><p className="text-sm text-white/80">{loading?"A carregar apenas os indicadores essenciais.":"Começa pelos seguimentos, pagamentos e renovações."}</p></div></div>
  {issues.length>0&&<p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Sem confirmação de: {issues.join(", ")}. Os valores indisponíveis aparecem como —.</p>}
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{CARDS.map(c=>{const Icon=c.icon;const count=counts[c.key];return <button key={c.key} type="button" className="group rounded-2xl border bg-card p-4 text-left shadow-xs transition hover:border-primary/40 hover:shadow-sm" onClick={()=>onNavigate(c.tab,c.filter)}><div className="flex items-center justify-between gap-2"><span className="rounded-xl bg-[#e8f1eb] p-2.5 text-[#23573f]"><Icon className="h-5 w-5"/></span><ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary"/></div><div className="mt-3 flex items-baseline gap-2"><span className="text-3xl font-bold tabular-nums">{loading?"…":count??"—"}</span>{c.priority&&typeof count==="number"&&count>0&&<span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">A tratar</span>}</div><p className="mt-1 font-semibold">{c.label}</p><p className="text-xs text-muted-foreground">{c.detail}</p></button>})}</div>
  <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4"><div><h2 className="font-semibold">Crescimento nacional</h2><p className="text-sm text-muted-foreground">5 descobertas gratuitas com fotografia em cada concelho.</p></div><Button variant="outline" onClick={()=>onNavigate("crescimento")}>Ver prioridades <ArrowRight className="h-4 w-4"/></Button></section>
  <section className="rounded-2xl border bg-card p-4 sm:p-5"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold text-lg">Próximos seguimentos</h2><Button variant="ghost" size="sm" onClick={()=>onNavigate("comercial","@due")}>Ver todos <ArrowDownRight className="h-4 w-4"/></Button></div>{tasks.length? <div className="mt-2 divide-y">{tasks.map(task=><button type="button" className="flex w-full items-center justify-between gap-2 py-3 text-left" key={task.id} onClick={()=>onNavigate("comercial",task.entidade)}><div><p className="font-medium">{task.entidade}</p><p className="text-xs text-muted-foreground">{task.proxima_acao||"Definir próxima ação"} · {task.concelho}</p></div><span className="text-xs font-medium whitespace-nowrap">{task.data_seguimento}</span></button>)}</div>:<p className="mt-3 text-sm text-muted-foreground">{loading?"A carregar…":counts.due===0?"Nenhum seguimento vence hoje.":"Consulta as oportunidades para veres os seguimentos."}</p>}</section>
  <p className="text-xs text-muted-foreground">Os valores de planos são estimativas nos relatórios. Recebimentos e renovação no Stripe continuam sujeitos a confirmação.</p>
 </section>;
}
