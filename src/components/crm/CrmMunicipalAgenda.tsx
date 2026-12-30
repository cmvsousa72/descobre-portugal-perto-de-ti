import { useEffect,useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DISCOVERY_AREAS,areaKey } from "@/lib/discovery-context";
import { agendaSchema,lisbonDate,type AgendaDraft,type AgendaEvent } from "@/lib/municipal-agenda";
import { supabase } from "@/lib/supabase";
import { isPhotoProductionHost } from "@/lib/crm-photos";

const blank=():AgendaDraft=>({area:"",titulo:"",descricao:"",inicio:lisbonDate(),fim:lisbonDate(),hora:"",fonte_url:"",entrada_livre:false,publicado:false});
export function CrmMunicipalAgenda(){
  const [rows,setRows]=useState<AgendaEvent[]>([]);const [draft,setDraft]=useState<AgendaDraft>(blank);const [editing,setEditing]=useState<string|null>(null);
  const [message,setMessage]=useState("");const [ready,setReady]=useState(false);const [busy,setBusy]=useState(false);
  const test=typeof window==="undefined"||!isPhotoProductionHost(window.location.hostname);
  async function load(){if(!supabase)return;setBusy(true);try{const {data,error}=await supabase.from("pt365_agenda_municipal").select("*").order("inicio").limit(250);
    if(error){setMessage("Agenda ainda não instalada. Nesta versão de teste podes simular os eventos.");setReady(false);return;}
    setRows((data??[]).flatMap(row=>{const p=agendaSchema.safeParse(row);return p.success?[{...p.data,id:String(row.id)}]:[];}));setReady(true);
  }finally{setBusy(false);}}
  useEffect(()=>{void load();},[]);
  const patch=(part:Partial<AgendaDraft>)=>setDraft(p=>({...p,...part}));
  async function save(publish:boolean){
    const value=agendaSchema.safeParse({...draft,publicado:publish});if(!value.success){setMessage(value.error.issues[0]?.message??"Verifica os campos.");return;}
    if(publish&&!value.data.fonte_url){setMessage("Indica uma fonte oficial HTTPS antes de publicar.");return;}
    if(publish&&!window.confirm(test?"Simular publicação deste evento?":"Publicar este evento no guia municipal?"))return;
    if(test){const id=editing??crypto.randomUUID();setRows(old=>[...old.filter(r=>r.id!==id),{...value.data,id}]);setEditing(id);setDraft(value.data);setMessage("Simulação guardada nesta sessão. Não alterou a base de dados.");return;}
    if(!ready||!supabase)return;setBusy(true);try{const result=editing?await supabase.from("pt365_agenda_municipal").update(value.data).eq("id",editing).select("id"):await supabase.from("pt365_agenda_municipal").insert(value.data).select("id");if(result.error||result.data?.length!==1)throw new Error(result.error?.message??"Não foi possível guardar.");setEditing(String(result.data[0]?.id));setDraft(value.data);setMessage(publish?"Evento publicado.":"Rascunho guardado ou evento retirado do guia.");await load();}catch(e){setMessage(e instanceof Error?e.message:"Erro.");}finally{setBusy(false);}
  }
  return <section className="space-y-4"><h2 className="font-display text-2xl font-bold">Agenda municipal</h2><p className="text-sm text-muted-foreground">Cria eventos reais com fonte confirmada. Só os publicados aparecem no respetivo concelho.{test?" Teste: alterações locais nesta sessão.":""}</p>
    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]"><div className="space-y-2"><Button variant="outline" type="button" onClick={()=>{setEditing(null);setDraft(blank());}}>Novo evento</Button>{rows.map(row=><button key={row.id} type="button" onClick={()=>{setEditing(row.id);setDraft(row);}} className="block w-full rounded-xl border bg-card p-3 text-left"><strong>{row.titulo}</strong><p className="text-xs text-muted-foreground">{row.inicio} · {row.area.split("|")[1]} · {row.publicado?"Publicado":"Rascunho"}</p></button>)}</div>
    <div className="space-y-3 rounded-xl border bg-card p-4"><label className="block text-sm">Concelho<select className="block h-10 w-full rounded-md border bg-background" value={draft.area} onChange={e=>patch({area:e.target.value})}><option value="">Escolher</option>{DISCOVERY_AREAS.map(a=><option key={areaKey(a)} value={areaKey(a)}>{a.municipality} · {a.district}</option>)}</select></label>
    <label className="block text-sm">Título<Input value={draft.titulo} maxLength={150} onChange={e=>patch({titulo:e.target.value})}/></label>
    <label className="block text-sm">Descrição<Textarea rows={4} maxLength={1000} value={draft.descricao} onChange={e=>patch({descricao:e.target.value})}/></label>
    <div className="grid grid-cols-2 gap-3"><label className="text-sm">Início<Input type="date" value={draft.inicio} onChange={e=>patch({inicio:e.target.value,fim:draft.fim<e.target.value?e.target.value:draft.fim})}/></label><label className="text-sm">Fim<Input type="date" value={draft.fim} onChange={e=>patch({fim:e.target.value})}/></label></div>
    <label className="block text-sm">Horário<Input maxLength={60} value={draft.hora} onChange={e=>patch({hora:e.target.value})}/></label><label className="block text-sm">Fonte HTTPS<Input value={draft.fonte_url} onChange={e=>patch({fonte_url:e.target.value})}/></label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={draft.entrada_livre} onChange={e=>patch({entrada_livre:e.target.checked})}/> Entrada livre confirmada</label>
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy||(!test&&!ready)} onClick={()=>void save(false)}>Guardar rascunho / retirar</Button><Button disabled={busy||(!test&&!ready)} onClick={()=>void save(true)}>{test?"Simular publicação":"Publicar"}</Button><Button variant="ghost" onClick={()=>{setEditing(null);setDraft(blank());setMessage("Alterações descartadas.");}}>Descartar</Button></div>{message&&<p role="status" className="text-sm">{message}</p>}</div></div>
  </section>;
}
