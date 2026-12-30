import { z } from "zod";
import { areaByKey } from "@/lib/discovery-context";
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;});
export const agendaSchema=z.object({
  area:z.string().refine(v=>!!areaByKey(v),"Seleciona um concelho."),
  titulo:z.string().trim().min(1).max(150),
  descricao:z.string().trim().max(1000),
  inicio:date,fim:date,
  hora:z.string().trim().max(60),
  fonte_url:z.string().trim().max(750).refine(value=>{if(!value)return true;try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}},"Usa uma fonte HTTPS válida."),
  entrada_livre:z.boolean(),publicado:z.boolean()
}).refine(value=>value.fim>=value.inicio,"A data final não pode anteceder o início.");
export type AgendaDraft=z.infer<typeof agendaSchema>;
export type AgendaEvent=AgendaDraft&{id:string};
export function lisbonDate(now=new Date()){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Lisbon",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  return ["year","month","day"].map(type=>parts.find(p=>p.type===type)?.value).join("-");
}
