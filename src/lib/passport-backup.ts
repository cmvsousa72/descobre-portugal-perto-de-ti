import { z } from "zod";
import type { SavedPlace } from "@/lib/roteiro";
const saved=z.object({
  id:z.string().min(1).max(200).regex(/^[\p{L}\p{N}:._-]+$/u),
  name:z.string().min(1).max(240),
  municipality:z.string().max(120),
  lat:z.number().min(-90).max(90),
  lng:z.number().min(-180).max(180),
  day:z.number().int().min(1).max(7).optional(),
  district:z.string().max(60).optional(),
  category:z.string().max(80).optional(),
});
const schema=z.object({version:z.literal(1),visited:z.array(saved).max(5000),itinerary:z.array(saved).max(1000)});
export function parsePassportBackup(text:string) {
  if(text.length>1_000_000) throw new Error("Ficheiro demasiado grande.");
  const value=schema.parse(JSON.parse(text));
  const clean = ({day,district,category,...place}:z.infer<typeof saved>):SavedPlace=>({
    ...place,...(day===undefined?{}:{day}),...(district===undefined?{}:{district}),...(category===undefined?{}:{category})
  });
  return {version:value.version,visited:value.visited.map(clean),itinerary:value.itinerary.map(clean)};
}
export function passportBackup(visited:readonly SavedPlace[],itinerary:readonly SavedPlace[]) {
  return JSON.stringify({version:1,visited,itinerary},null,2);
}
export function mergeSavedPlaces(current:readonly SavedPlace[],incoming:readonly SavedPlace[]) {
  const merged=new Map(current.map(place=>[place.id,place]));
  for(const place of incoming) if(!merged.has(place.id)) merged.set(place.id,place);
  return [...merged.values()];
}
export function passportMilestones(visited:readonly SavedPlace[]) {
  const municipalities=new Set(visited.filter(p=>p.municipality).map(p=>`${p.district??""}|${p.municipality}`));
  return {places:new Set(visited.map(p=>p.id)).size,municipalities:municipalities.size,districts:new Set(visited.flatMap(p=>p.district?[p.district]:[])).size};
}
