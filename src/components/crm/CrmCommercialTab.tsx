import { useEffect, useState, type FormEvent } from "react";
import { CalendarClock, Plus, Search, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase";

import { CRM_STAGES as STAGES, appendCrmActivity, readQrOpportunity, isDue, isOpenOpportunity, relativeLisbonDay, type CrmStage as Stage } from "@/lib/crm-workspace";
type Lead = {
  id?: string; afiliado_id?:string|null; morada_comercial?:string; local_lat?:number|null; local_lng?:number|null; entidade: string; tipo: "municipio" | "empresa" | "parceiro"; concelho: string;
  contacto: string; email: string; telefone: string; estado: Stage; valor: number;
  proxima_acao: string; data_seguimento: string | null; notas: string;
};
const empty = (): Lead => ({ entidade: "", tipo: "municipio", concelho: "", contacto: "", email: "",
  telefone: "", estado: "identificado", valor: 0, proxima_acao: "", data_seguimento: null, notas: "" });
const euro = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const stageLabel = (s: Stage) => STAGES.find(([value]) => value === s)?.[1] ?? s;

export function CrmCommercialTab({initialFilter="",production=false}:{initialFilter?:string;production?:boolean}={}) {
  const qr=readQrOpportunity(initialFilter);
  const [activity,setActivity]=useState("");
  const [activityKind,setActivityKind]=useState("Contacto");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [owners,setOwners]=useState<Record<string,string>>({});
  const [ownerFilter,setOwnerFilter]=useState("all");
  const [edit, setEdit] = useState<Lead | null>(initialFilter==="@new"?empty():null);
  const [search, setSearch] = useState(initialFilter.startsWith("@")?"":initialFilter);
  const [stage, setStage] = useState<Stage | "all">("all");
  const [dueOnly,setDueOnly]=useState(initialFilter==="@due");
  const [type,setType]=useState<Lead["tipo"]|"all">("all");
  const [view,setView]=useState<"board"|"list">("board");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function load() {
    if (!supabase) { setFailed(true); setMessage("Supabase indisponível."); setLoading(false); return; }
    setLoading(true);
    setFailed(false);
    const all: Lead[] = [];
    try {
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase.from("pt365_crm_oportunidades").select("*")
          .order("atualizado_em", { ascending: false }).order("id").range(offset, offset + 499);
        if (error) throw error;
        all.push(...((data ?? []) as Lead[]));
        if ((data?.length ?? 0) < 500) break;
      }
      setLeads(all);
      if(all.some(l=>l.afiliado_id)){const {data:af}=await supabase.from("comercio_local_sugestoes").select("id,nome").eq("tipo","afiliado_parceiro");setOwners(Object.fromEntries((af??[]).map(row=>[String(row.id),String(row.nome)])));}
      if(qr){const existing=all.find(l=>l.notas.includes("[QR:"+qr.id+"]"));if(existing){setEdit(existing);setSearch(existing.entidade);}else setEdit({...empty(),tipo:"parceiro",entidade:qr.name,concelho:qr.municipality,proxima_acao:"Contactar pré-adesão QR",notas:`[QR:${qr.id}] Pré-adesão QR Grátis. Afiliado original: ${qr.affiliate||"Sem afiliado"}.`});}
    } catch (error) {
      setFailed(true); setMessage("Não foi possível carregar o CRM. Confirma a instalação e as permissões. " + (error as { message?: string }).message);
    } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !edit) return;
    setBusy(true); setFailed(false); setMessage("");
    try {
      const { id, ...values } = edit;
      const payload = { ...values, entidade: values.entidade.trim(), notas:appendCrmActivity(values.notas,activityKind,activity), atualizado_em: new Date().toISOString() };
      if (!payload.entidade || !Number.isFinite(payload.valor) || payload.valor < 0) throw new Error("Verifica os campos.");
      if(!production){const entry={...payload,id:id??"sim-"+crypto.randomUUID()};setLeads(old=>id?old.map(l=>l.id===id?entry:l):[entry,...old]);setEdit(null);setActivity("");setMessage("Simulação: oportunidade guardada nesta sessão, sem alterar a base de dados.");return;}
      const result = id
        ? await supabase.from("pt365_crm_oportunidades").update(payload).eq("id", id).select("id").single()
        : await supabase.from("pt365_crm_oportunidades").insert(payload).select("id").single();
      if (result.error) throw result.error;
      setEdit(null);setActivity(""); setMessage("Oportunidade guardada."); await load();
    } catch (error) { setFailed(true); setMessage((error as { message?: string }).message || "Erro ao guardar."); }
    finally { setBusy(false); }
  }
  async function move(lead:Lead,estado:Stage){
    if(!lead.id||estado===lead.estado||busy)return;
    if(estado==="ganho"&&!window.confirm("Marcar contrato como ganho? Isto não confirma pagamento nem publica uma ficha."))return;
    setBusy(true);setFailed(false);setMessage("");
    try{const notas=appendCrmActivity(lead.notas,"Etapa",stageLabel(lead.estado)+" → "+stageLabel(estado));
      if(!production){setLeads(old=>old.map(l=>l.id===lead.id?{...l,estado,notas}:l));setMessage("Simulação: etapa alterada nesta sessão.");return;}
      if(!supabase)throw new Error("Base de dados indisponível.");const {data,error}=await supabase.from("pt365_crm_oportunidades").update({estado,notas,atualizado_em:new Date().toISOString()}).eq("id",lead.id).eq("estado",lead.estado).eq("notas",lead.notas).select("id");
      if(error||data?.length!==1)throw new Error(error?.message??"A oportunidade foi alterada entretanto. Atualiza antes de tentar novamente.");setMessage("Etapa atualizada.");await load();
    }catch(error){setFailed(true);setMessage((error as Error).message||"Não foi possível mover a oportunidade.");}finally{setBusy(false);}
  }
  const visible = leads.filter((lead) =>
    (!dueOnly||isDue(lead.estado,lead.data_seguimento))&&(type==="all"||lead.tipo===type)&&
    (stage === "all" || lead.estado === stage) && (ownerFilter==="all"|| (ownerFilter==="none"?!lead.afiliado_id:lead.afiliado_id===ownerFilter)) &&
    [lead.entidade, lead.concelho, lead.contacto, lead.email,lead.afiliado_id?owners[lead.afiliado_id]:""].join(" ").toLowerCase().includes(search.toLowerCase()));
  const active = leads.filter((l) => isOpenOpportunity(l.estado));
  const localToday = relativeLisbonDay();
  const due = active.filter((l) => l.data_seguimento && l.data_seguimento <= localToday).length;
  const isMunicipio = (l: Lead) => l.tipo === "municipio";
  const setField = <K extends keyof Lead>(key: K, value: Lead[K]) => setEdit((prev) => prev ? { ...prev, [key]: value } : prev);

  const leadCard=(lead:Lead)=><article key={lead.id} className="space-y-2 rounded-xl border border-border bg-card p-3 shadow-xs">
      <h3 className="font-semibold break-words">{lead.entidade}</h3><p className="text-xs text-muted-foreground">{lead.tipo==="municipio"?"Município":lead.tipo==="empresa"?"Empresa":"Parceiro"} · {lead.concelho||"Sem concelho"}</p>
      {lead.afiliado_id&&<p className="text-xs font-semibold text-primary">Afiliado: {owners[lead.afiliado_id]||"Registo associado"}</p>}<p className="font-bold">{euro(Number(lead.valor))}</p>{lead.contacto&&<p className="text-sm">{lead.contacto}</p>}
      {lead.proxima_acao&&<p className={"flex gap-2 text-xs "+(isDue(lead.estado,lead.data_seguimento)?"text-amber-800 font-semibold":"text-muted-foreground")}><CalendarClock className="h-4 w-4 shrink-0"/>{lead.proxima_acao}{lead.data_seguimento?" · "+lead.data_seguimento:""}</p>}
      <div className="flex flex-wrap gap-2">{lead.email&&<Button asChild size="sm" variant="outline"><a href={"mailto:"+lead.email}>Email</a></Button>}{lead.telefone&&<Button asChild size="sm" variant="outline"><a href={"tel:"+lead.telefone.replace(/[^+0-9]/g,"")}>Ligar</a></Button>}<Button size="sm" variant="outline" onClick={()=>{setActivity("");setEdit({...lead});}}>Editar</Button></div>
      <label className="block text-xs text-muted-foreground">Etapa<select aria-label={"Mover "+lead.entidade} disabled={busy} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm" value={lead.estado} onChange={e=>void move(lead,e.target.value as Stage)}>{STAGES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    </article>;
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-display text-2xl font-bold">Oportunidades comerciais</h2><p className="text-sm text-muted-foreground">Municípios, empresas, propostas e seguimentos.</p></div>
      <Button onClick={() => {setActivity("");setEdit(empty());}} disabled={loading || failed || busy}><Plus className="mr-2 h-4 w-4" /> Nova oportunidade</Button>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[["Municípios", leads.filter(isMunicipio).length], ["Oportunidades abertas", active.length],
        ["Valor potencial", euro(active.reduce((sum, l) => sum + Number(l.valor), 0))], ["Seguimentos a fazer", due]]
        .map(([label, value]) => <div key={label} className="rounded-2xl border border-border bg-card p-4"><p className="text-xs font-semibold text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p></div>)}
    </div>
    {message && <p role="status" className={failed ? "rounded-xl bg-destructive/10 p-3 text-sm text-destructive" : "rounded-xl bg-muted p-3 text-sm"}>{message}</p>}
    {edit && <form onSubmit={save} className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <h3 className="font-semibold">{edit.id ? "Editar oportunidade" : "Nova oportunidade"}</h3>{edit.afiliado_id&&<p className="text-xs text-primary">Afiliado: {owners[edit.afiliado_id]||"Registo associado"}. As notas deste contacto são partilhadas com o afiliado.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-medium">Entidade<Input required maxLength={160} value={edit.entidade} onChange={(e) => setField("entidade", e.target.value)} /></label>
        <label className="space-y-1 text-sm font-medium">Tipo<select className="block h-10 w-full rounded-md border bg-background px-3" value={edit.tipo} onChange={(e) => setField("tipo", e.target.value as Lead["tipo"])}><option value="municipio">Município</option><option value="empresa">Empresa</option><option value="parceiro">Parceiro</option></select></label>
        {([["concelho","Concelho"],["contacto","Pessoa / departamento"],["email","Email"],["telefone","Telefone"],["proxima_acao","Próxima ação"]] as const).map(([field,label]) =>
          <label key={field} className="space-y-1 text-sm font-medium">{label}<Input value={edit[field]} onChange={(e) => setField(field,e.target.value)} /></label>)}
        <label className="space-y-1 text-sm font-medium">Estado<select className="block h-10 w-full rounded-md border bg-background px-3" value={edit.estado} onChange={(e) => setField("estado",e.target.value as Stage)}>{STAGES.map(([v,l]) => <option value={v} key={v}>{l}</option>)}</select></label>
        <label className="space-y-1 text-sm font-medium">Valor da proposta (€)<Input type="number" min={0} step="0.01" value={edit.valor} onChange={(e) => setField("valor",Number(e.target.value))} /></label>
        <label className="space-y-1 text-sm font-medium">Data de seguimento<Input type="date" value={edit.data_seguimento ?? ""} onChange={(e) => setField("data_seguimento",e.target.value || null)} /></label>
      </div>
      <div className="rounded-xl bg-muted/40 border p-3 space-y-2"><h4 className="font-semibold text-sm">Histórico e notas</h4><label className="block text-sm">Registos anteriores<Textarea rows={4} value={edit.notas} onChange={(e)=>setField("notas",e.target.value)}/></label><div className="grid gap-2 sm:grid-cols-[145px_1fr]"><label className="text-xs">Registar atividade<select className="block h-10 w-full rounded-md border bg-background px-2 text-sm" value={activityKind} onChange={e=>setActivityKind(e.target.value)}>{["Contacto","Chamada","Email","Reunião","Proposta","Nota"].map(v=><option key={v}>{v}</option>)}</select></label><label className="text-xs">Resumo da atividade<Input placeholder="Ex.: proposta enviada; responder na próxima semana" value={activity} onChange={e=>setActivity(e.target.value)}/></label></div><p className="text-xs text-muted-foreground">Ao guardar, a atividade é acrescentada às notas, com data e hora. O histórico é editável; não é um registo de auditoria inviolável.</p></div>
      <div className="flex flex-wrap gap-2"><Button disabled={busy||loading}><Save className="mr-2 h-4 w-4" />Guardar</Button><Button type="button" variant="outline" disabled={busy} onClick={() => {if(window.confirm("Descartar as alterações não guardadas?")){setEdit(null);setActivity("");}}}><X className="mr-2 h-4 w-4" />Descartar edição</Button></div>
    </form>}
    <div className="flex flex-wrap items-center gap-2"><div className="relative min-w-[180px] flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Pesquisar entidade ou contacto" value={search} onChange={(e)=>setSearch(e.target.value)}/></div><select aria-label="Filtrar por afiliado" value={ownerFilter} onChange={e=>setOwnerFilter(e.target.value)} className="h-10 rounded-md border bg-background px-2 text-sm"><option value="all">Todos os afiliados</option><option value="none">Sem afiliado</option>{Object.entries(owners).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select><select aria-label="Tipo de oportunidade" className="h-10 rounded-md border bg-background px-2 text-sm" value={type} onChange={e=>setType(e.target.value as Lead["tipo"]|"all")}><option value="all">Todos os tipos</option><option value="municipio">Municípios</option><option value="empresa">Empresas</option><option value="parceiro">Parceiros</option></select><select aria-label="Filtrar por estado" className="h-10 rounded-md border bg-background px-2 text-sm" value={stage} onChange={e=>setStage(e.target.value as Stage|"all")}><option value="all">Todas as etapas</option>{STAGES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><Button variant={dueOnly?"default":"outline"} type="button" onClick={()=>setDueOnly(v=>!v)}>A acompanhar hoje</Button><div className="flex gap-1"><Button variant={view==="board"?"default":"outline"} onClick={()=>setView("board")}>Quadro</Button><Button variant={view==="list"?"default":"outline"} onClick={()=>setView("list")}>Lista</Button></div></div>
    {!production&&<p className="text-xs text-muted-foreground">As alterações neste quadro de teste são locais e desaparecem ao recarregar.</p>}
    {loading?<p className="text-sm text-muted-foreground">A carregar oportunidades…</p>:!failed&&visible.length===0?<p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Nenhuma oportunidade encontrada. Começa por criar um contacto.</p>:null}
    {!loading&&(view==="board"?<div className="flex gap-3 overflow-x-auto pb-3" aria-label="Quadro de oportunidades">{STAGES.filter(([v])=>stage==="all"||stage===v).map(([v,label])=>{const column=visible.filter(l=>l.estado===v);return <section className="min-w-[220px] w-[240px] shrink-0 rounded-xl bg-[#e9efeb] p-2.5 space-y-3" key={v}><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-bold">{label}</h3><span className="rounded-md bg-white px-2 py-1 text-xs font-medium">{column.length}</span></div>{column.map(leadCard)}{!column.length&&<p className="py-4 text-center text-xs text-muted-foreground">Sem entidades</p>}</section>})}</div>:<div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{visible.map(leadCard)}</div>)}
  </section>;
}

