import { NATIONAL_DISTRICTS, DISTRICT_ALIASES, canonicalMunicipality } from "@/data/distritos";
import { normalizePontoRow } from "@/lib/pontos-interesse";
import { mapRecursoTuristicoToPlace } from "@/lib/recursos-turisticos";
import { duplicateKey, isFreeAccess } from "@/lib/place-meta";
import { validPhotoAddress } from "@/lib/crm-photos";

export const MUNICIPALITY_GOAL=5;
export type CoverageItem={district:string;districtName:string;municipality:string;publicCount:number;freePhoto:number;explicitFree:number;needsPhoto:number;drafts:number;missing:number};
type Raw=Record<string,unknown>;
export const territoryKey=(v:string)=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s*\([^)]*\)$/,"").replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
export function municipalityKey(district:string,municipality:string){
  const k=territoryKey(district);
  const d=NATIONAL_DISTRICTS.find(d=>territoryKey(d.id)===k||territoryKey(d.label.pt)===k)?.id??DISTRICT_ALIASES[k]??k;
  return d+"|"+territoryKey(canonicalMunicipality(d,municipality));
}
/** The goal counts distinct public, geolocated free listings with a usable photo URL, not drafts or paid listings.
 * The public guide also treats open-air categories without a published price as free access.
 * The explicitFree counter separates recorded zero-price entries from those inferred open-access entries. */
export function buildGrowth(publicRows:readonly Raw[],draftRows:readonly Raw[]):CoverageItem[]{
  const groups=new Map<string,Map<string,{free:boolean;freePhoto:boolean;explicitPhoto:boolean}>>();
  for(const raw of publicRows){
    const row=normalizePontoRow(raw);if(!row)continue;
    const place=mapRecursoTuristicoToPlace(row);if(!place)continue;
    const k=municipalityKey(row.distrito,row.concelho),id=duplicateKey(place);
    const group=groups.get(k)??new Map();
    const old=group.get(id);
    const photo=Boolean(validPhotoAddress(row.imagem_url));
    // "Pago"/"sob consulta" is not a free-access assertion, even in an outdoor category.
    const unspecified=raw["preco_entrada"]==null||String(raw["preco_entrada"]).trim()==="";
    const explicit=place.type==="free";
    const free=explicit||(unspecified&&isFreeAccess(place));
    // Count each unique listing at most once; never combine a paid row's photo with a free row.
    group.set(id,{free:Boolean(old?.free||free),freePhoto:Boolean(old?.freePhoto||(free&&photo)),explicitPhoto:Boolean(old?.explicitPhoto||(explicit&&photo))});
    groups.set(k,group);
  }
  const drafts=new Map<string,Set<string>>();
  for(const row of draftRows){
    if(row["verificado"]===true&&row["estado_funcionamento"]==="ativo")continue;
    const k=municipalityKey(String(row["distrito"]??""),String(row["concelho"]??""));const s=drafts.get(k)??new Set<string>();
    const id=String(row["slug"]??row["id"]??"");if(id)s.add(id);drafts.set(k,s);
  }
  return NATIONAL_DISTRICTS.flatMap(d=>d.municipalities.map(municipality=>{
    const k=municipalityKey(d.id,municipality),items=[...(groups.get(k)?.values()??[])];
    const freePhoto=items.filter(x=>x.freePhoto).length;
    return {district:d.id,districtName:d.label.pt,municipality,publicCount:items.length,freePhoto,explicitFree:items.filter(x=>x.explicitPhoto).length,needsPhoto:items.filter(x=>x.free&&!x.freePhoto).length,drafts:drafts.get(k)?.size??0,missing:Math.max(0,MUNICIPALITY_GOAL-freePhoto)};
  })).sort((a,b)=>b.missing-a.missing||a.districtName.localeCompare(b.districtName,"pt")||a.municipality.localeCompare(b.municipality,"pt"));
}
export function growthTotals(rows:readonly CoverageItem[]){
  const target=rows.length*MUNICIPALITY_GOAL,missing=rows.reduce((n,r)=>n+r.missing,0);
  return {target,missing,complete:rows.filter(r=>r.missing===0).length,priority:rows.filter(r=>r.missing>0).length,empty:rows.filter(r=>r.freePhoto===0).length,publicFree:rows.reduce((n,r)=>n+r.freePhoto,0),covered:target-missing};
}
export function growthFilter(district:string,municipality:string){return "@territorio:"+JSON.stringify({district,municipality});}
export function parseGrowthFilter(value:string):{district:string;municipality:string}|null{
  if(!value.startsWith("@territorio:"))return null;
  try{const x=JSON.parse(value.slice("@territorio:".length));const d=NATIONAL_DISTRICTS.find(d=>d.id===x.district&&d.municipalities.includes(x.municipality));return d?{district:d.id,municipality:x.municipality}:null;}catch{return null;}
}
