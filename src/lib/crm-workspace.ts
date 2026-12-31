export const CRM_GROUPS = [
  { id: "hoje", label: "Hoje", tabs: [{id:"hoje",label:"O meu dia"},{id:"dashboard",label:"Relatórios"},{id:"indicadores",label:"Impacto e qualidade"}] },
  { id: "comercial", label: "Comercial", tabs: [{id:"comercial",label:"Oportunidades"},{id:"qr-partners",label:"Pré-adesões e QR"}] },
  { id: "clientes", label: "Clientes e pagamentos", tabs: [{id:"empresas",label:"Empresas e comissões"}] },
  { id: "conteudos", label: "Conteúdos", tabs: [{id:"locais",label:"Fichas do guia"},{id:"crescimento",label:"Crescimento nacional"},{id:"fotografias",label:"Fotografias"},{id:"sugestoes",label:"Sugestões"},{id:"agenda",label:"Agenda municipal"}] },
  { id: "comunidade", label: "Comunidade", tabs: [{id:"afiliados",label:"Afiliados e embaixadores"}] },
  { id: "site", label: "Gestão do site", tabs: [{id:"editor",label:"Editor do site"},{id:"marketing",label:"Marketing"}] },
] as const;
export type CrmTabId = (typeof CRM_GROUPS)[number]["tabs"][number]["id"];
export type CrmDataset = "places"|"empresas"|"sugestoes";
export function validCrmTab(value:unknown):value is CrmTabId {
  return typeof value==="string" && CRM_GROUPS.some(g=>g.tabs.some(t=>t.id===value));
}
export function crmSearch(search:Record<string,unknown>):{tab?:CrmTabId} { return validCrmTab(search["tab"])?{tab:search["tab"]}:{}; }
export function crmGroup(tab:CrmTabId){return CRM_GROUPS.find(g=>g.tabs.some(t=>t.id===tab))??CRM_GROUPS[0];}
export function crmTabLabel(tab:CrmTabId){return crmGroup(tab).tabs.find(t=>t.id===tab)?.label??"Hoje";}
export function requiredCrmData(tab:CrmTabId):CrmDataset[]{
  if(tab==="dashboard")return ["places","empresas","sugestoes"];
  if(tab==="locais"||tab==="marketing")return ["places"];
  if(tab==="empresas")return ["empresas","sugestoes"];
  if(tab==="qr-partners")return ["empresas"];
  if(tab==="afiliados"||tab==="sugestoes")return ["sugestoes"];
  return [];
}
export const CRM_STAGES = [
  ["identificado","Por contactar"],["contactado","Contactado"],["reuniao","Reunião"],
  ["proposta","Proposta"],["negociacao","Negociação"],["ganho","Contrato ganho"],["perdido","Encerrado"],
] as const;
export type CrmStage=(typeof CRM_STAGES)[number][0];
export function isOpenOpportunity(stage:string){return stage!=="ganho"&&stage!=="perdido";}
export function relativeLisbonDay(days=0,now=new Date()){
  const date=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Lisbon"}).format(now);
  const local=new Date(date+"T12:00:00Z");local.setUTCDate(local.getUTCDate()+days);return local.toISOString().slice(0,10);
}
export function isDue(stage:string,date:string|null|undefined,today=relativeLisbonDay()){return isOpenOpportunity(stage)&&Boolean(date&&date<=today);}
// Do not accept PostgREST filter syntax in text entered into the CRM search box.
export function cleanCrmSearch(value:string){return value.trim().replace(/[%_*(),\\]/g," ").replace(/\s+/g," ").slice(0,100);}
export type QrOpportunity={id:string;name:string;municipality:string;affiliate:string};
export function qrOpportunityFilter(value:QrOpportunity){return "@qr:"+JSON.stringify(value);}
export function readQrOpportunity(filter:string):QrOpportunity|null{
 if(!filter.startsWith("@qr:"))return null;
 try{const x=JSON.parse(filter.slice(4));if(!x||typeof x.id!=="string"||!/^[a-f0-9-]{36}$/i.test(x.id)||typeof x.name!=="string"||!x.name.trim()||typeof x.municipality!=="string"||typeof x.affiliate!=="string")return null;return {id:x.id,name:x.name.slice(0,160),municipality:x.municipality.slice(0,120),affiliate:x.affiliate.slice(0,80)};}catch{return null;}
}
export function appendCrmActivity(notes:string,kind:string,description:string,now=new Date()){
 const clean=description.trim();if(!clean)return notes;
 const date=new Intl.DateTimeFormat("pt-PT",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Lisbon"}).format(now);
 return [notes.trim(),`[${date}] ${kind}: ${clean}`].filter(Boolean).join("\n");
}
