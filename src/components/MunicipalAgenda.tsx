import { useEffect,useState } from "react";
import { CalendarDays } from "lucide-react";
import { areaKey,resolveDiscoveryArea } from "@/lib/discovery-context";
import { agendaSchema,lisbonDate,type AgendaEvent } from "@/lib/municipal-agenda";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
export function MunicipalAgenda({district,municipality}:{district:string;municipality:string}) {
  const {lang}=useLanguage();const pt=lang==="pt";
  const [events,setEvents]=useState<AgendaEvent[]>([]);
  useEffect(()=>{
    // Current area pages use the district name; use the slug/id when supplied.
    const normalized=district.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replaceAll(" ","_");
    const area=resolveDiscoveryArea(municipality,normalized)??resolveDiscoveryArea(municipality);
    if(!area||!supabase)return;
    let cancelled=false;
    void supabase.from("pt365_agenda_municipal").select("id,area,titulo,descricao,inicio,fim,hora,fonte_url,entrada_livre,publicado").eq("area",areaKey(area)).eq("publicado",true).gte("fim",lisbonDate()).order("inicio").limit(15).then(({data,error})=>{
      if(cancelled)return;if(error){setEvents([]);return;}
      setEvents((data??[]).flatMap(row=>{const parsed=agendaSchema.safeParse(row);return parsed.success?[{...parsed.data,id:String(row.id)}]:[];}));
    });
    return()=>{cancelled=true;};
  },[district,municipality]);
  if(!events.length)return null;
  return <section className="mt-8 space-y-3"><h2 className="font-display text-xl font-bold">{pt?"Agenda do concelho":"Municipal agenda"}</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{events.map(event=><article key={event.id} className="rounded-xl border bg-card p-4"><p className="flex items-center gap-2 text-xs font-semibold text-primary"><CalendarDays className="h-4 w-4"/>{event.inicio}{event.fim!==event.inicio?" – "+event.fim:""} {event.hora}</p><h3 className="mt-2 font-bold">{event.titulo}</h3>{event.entrada_livre&&<span className="text-xs font-bold text-free">{pt?"Entrada livre":"Free admission"}</span>}<p className="mt-1 text-sm text-muted-foreground">{event.descricao}</p>{event.fonte_url&&<a href={event.fonte_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-primary underline">{pt?"Confirmar na fonte":"Check source"}</a>}</article>)}</div></section>;
}
