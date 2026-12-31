import { areaByKey, areaKey, setDiscoveryParams, type DiscoveryArea } from "@/lib/discovery-context";
import { supabase } from "@/lib/supabase";
import { lisbonDate } from "@/lib/municipal-agenda";
import { shouldRecordMetrics } from "@/lib/pt365-metrics";
import { businessCategoryFromText, businessCategoryLabel, type BusinessCategory } from "@/lib/business-categories";

export const QR_PARTNER_DAYS = 30;
export const QR_PARTNER_COLUMNS = "id,nome,categoria,area,afiliado_ref,criado_em,ativado_em,expira_em,oculto,imagem_url";
export type QrPartner = { id:string; nome:string; categoria:string; area:string; afiliado_ref:string; criado_em:string; ativado_em:string; expira_em:string; oculto:boolean; imagem_url:string; categoria_fixa?:BusinessCategory; freguesia?:string; email?:string; telefone?:string; website?:string };
export type QrPartnerRegistration = {id:string;expira_em:string;existente:boolean;afiliado_ref:string;versao?:number;contactos_registados?:boolean};
export type QrAction = "qr_open"|"qr_print"|"qr_download"|"qr_share";

export function validQrId(value:unknown):value is string {
  return typeof value==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
export function normalizeReferral(value:unknown) {
  return typeof value==="string" && /^[a-z0-9-]{1,40}$/i.test(value.trim()) ? value.trim().toLowerCase() : "";
}
export function cleanQrText(value:string) { return value.trim().replace(/\s+/g," "); }
/** Contacts never belong in the permanent display name or QR URL. */
export function safeQrDisplayText(value:string) { return cleanQrText(value.replace(/[0-9](?:[ .()+-]*[0-9]){8,}/g,"").replace(/\S+@\S+|https?:\/\/\S+/gi,"")); }
export function validQrText(value:string) {
  const clean=cleanQrText(value);
  return value.length<=60 && clean.length>=2 && !/[0-9](?:[ .()+-]*[0-9]){8,}/.test(clean) && !/[\x00-\x1f\x7f<>@]|https?:\/\//i.test(value);
}
export function qrPartnerInputError(name:string,category:string,area:DiscoveryArea|null) {
  if(!validQrText(name)||!validQrText(category)) return "Indica o nome comercial e a categoria (2–60 caracteres), sem contactos, emails ou links.";
  if(!area) return "Seleciona o concelho real do estabelecimento.";
  return "";
}
export function qrListingActive(row:Pick<QrPartner,"oculto"|"expira_em">,now=Date.now()) { return !row.oculto && Date.parse(row.expira_em)>now; }
export function qrPartnerUrl(row:Pick<QrPartner,"id"|"nome"|"categoria"|"area"|"afiliado_ref">,origin="https://portugal365.pt") {
  const url=new URL("/",origin);
  url.searchParams.set("qr","1");url.searchParams.set("parceiro_qr",row.id);
  url.searchParams.set("anfitriao",safeQrDisplayText(row.nome));url.searchParams.set("negocio",safeQrDisplayText(row.categoria));
  const area=areaByKey(row.area);
  if(area) { url.searchParams.set("local",area.municipality); setDiscoveryParams(url.searchParams,area); }
  if(normalizeReferral(row.afiliado_ref))url.searchParams.set("ref",normalizeReferral(row.afiliado_ref));
  return url.toString();
}
export function qrUpgradeUrl(row:Pick<QrPartner,"id"|"nome"|"area"|"afiliado_ref">) {
  const params=new URLSearchParams({negocio:safeQrDisplayText(row.nome),concelho:areaByKey(row.area)?.municipality??"",pre_qr:row.id});
  if(normalizeReferral(row.afiliado_ref))params.set("ref",normalizeReferral(row.afiliado_ref));
  return "/empresas?"+params.toString();
}
export function validQrPhoto(value:string) {
  return !value || (value.length<=500 && /^https:\/\/iqzrbkqbueheumabtbuk\.supabase\.co\/storage\/v1\/object\/public\/fotos-oficiais\/[a-zA-Z0-9_/%.-]+$/.test(value));
}
export interface QrContactDetails {
  parish: string;
  email: string;
  phone: string;
  website: string;
  consent: boolean;
}
export function normalizedQrContacts(details: QrContactDetails) {
  return {...details, parish: cleanQrText(details.parish), email: details.email.trim(), phone: details.phone.trim().replace(/[ .()-]/g,""), website: details.website.trim()};
}
export function validBusinessWebsite(value: string) {
  return !value || (value.length<=500 && /^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:[:/?#][^\s<>@]*)?$/i.test(value));
}
export function qrContactError(details: QrContactDetails) {
  const clean=normalizedQrContacts(details);
  if(clean.parish.length>120 || /[\x00-\x1f\x7f<>@]|https?:\/\/|[0-9](?:[ .()+-]*[0-9]){8,}/i.test(clean.parish))return "Indica uma freguesia, sem contactos.";
  if(clean.email && (clean.email.length>254 || !/^[^\s<>@]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(clean.email)))return "Email comercial inválido.";
  if(clean.phone && !/^\+?[0-9]{9,15}$/.test(clean.phone))return "Telefone comercial inválido.";
  if(!validBusinessWebsite(clean.website))return "Indica um website público com http:// ou https://.";
  if((clean.email||clean.phone||clean.website)&&!clean.consent)return "Autoriza a publicação temporária dos contactos comerciais.";
  return "";
}
/** Defensive UI check as well as database-side expiry. Never expose a stale response after its deadline. */
export function publicQrContacts(row: Pick<QrPartner,"expira_em"|"oculto"|"email"|"telefone"|"website">,now=Date.now()) {
  if(!qrListingActive(row,now))return {email:"",phone:"",website:""};
  return {email:row.email&&/^[^\s<>@]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(row.email)?row.email:"",phone:row.telefone&&/^\+?[0-9]{9,15}$/.test(row.telefone)?row.telefone:"",website:row.website&&validBusinessWebsite(row.website)?row.website:""};
}
export interface QrDirectoryFilters { district:string; area:string; parish:string; category: BusinessCategory|""; query:string }
const EMPTY_QR_FILTERS: QrDirectoryFilters = {district:"",area:"",parish:"",category:"",query:""};
export function qrDirectoryArgs(filters: QrDirectoryFilters,offset:number,limit:number) {
  return {p_distrito:filters.district,p_area:filters.area,p_freguesia:filters.parish,p_categoria:filters.category,p_query:filters.query.trim().slice(0,120),p_offset:offset,p_limit:limit};
}
function missingPlan0Rpc(error:{code?:string}|null) {
  return error?.code==="PGRST202" || error?.code==="42883";
}
export async function plan0Available() {
  if(!supabase)return false;
  const {data,error}=await supabase.rpc("pt365_listar_plano0",qrDirectoryArgs(EMPTY_QR_FILTERS,0,1));
  return !error && Array.isArray(data);
}
export function matchesLegacyQr(row: QrPartner,filters:QrDirectoryFilters) {
  const query=filters.query.trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const hay=[safeQrDisplayText(row.nome),safeQrDisplayText(row.categoria),row.area,row.freguesia??""].join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  return qrListingActive(row) && (!filters.district||row.area.split("|")[0]===filters.district) && (!filters.area||row.area===filters.area) && (!filters.category||(row.categoria_fixa??businessCategoryFromText(row.categoria))===filters.category) && (!filters.parish||row.freguesia===filters.parish) && (!query||hay.includes(query));
}
export async function readQrDirectory(filters:QrDirectoryFilters,page:number,size:number):Promise<{rows:QrPartner[];more:boolean;v2:boolean}> {
  if(!supabase)throw Error("Supabase indisponível.");
  const client=supabase;
  const {data,error}=await client.rpc("pt365_listar_plano0",qrDirectoryArgs(filters,page*size,size+1));
  if(!error&&Array.isArray(data)){
    const all=(data as QrPartner[]).filter(row=>!row.oculto);
    return {rows:all.slice(0,size),more:all.length>size,v2:true};
  }
  if(!missingPlan0Rpc(error))throw Error("Não foi possível consultar os parceiros.");
  // Compatibility until the owner installs the SQL proposal. Read ONLY the existing public, unexpired columns.
  const rows: QrPartner[]=[];
  for(let offset=0;;offset+=500){
    let req=client.from("pt365_qr_parceiros").select(QR_PARTNER_COLUMNS).eq("oculto",false).gt("expira_em",new Date().toISOString()).order("ativado_em",{ascending:false}).order("id").range(offset,offset+499);
    if(filters.area)req=req.eq("area",filters.area);
    const result=await req;
    if(result.error)throw Error("Não foi possível consultar os parceiros.");
    rows.push(...((result.data??[]) as QrPartner[]).filter(row=>matchesLegacyQr(row,filters)));
    if((result.data?.length??0)<500)break;
  }
  const start=page*size;
  return {rows:rows.slice(start,start+size).map(row=>({...row,nome:safeQrDisplayText(row.nome)||"Estabelecimento local",categoria:safeQrDisplayText(row.categoria)||"Outros"})),more:rows.length>start+size,v2:false};
}
export async function registerQrPartner(name:string,category:string,area:DiscoveryArea|null,consent:boolean,ref:string,details?:QrContactDetails) {
  const message=qrPartnerInputError(name,category,area);
  if(message||!consent||!area)throw new Error(message||"Autoriza a publicação da ficha gratuita.");
  if(typeof window==="undefined"||!shouldRecordMetrics(window.location.hostname)||!supabase)throw new Error("Pré-adesão disponível no domínio oficial.");
  if(details){
    const contactError=qrContactError(details);
    if(contactError)throw Error(contactError);
    const clean=normalizedQrContacts(details);
    const {data,error}=await supabase.rpc("pt365_criar_plano0",{p_nome:cleanQrText(name),p_categoria:businessCategoryFromText(category),p_area:areaKey(area),p_freguesia:clean.parish,p_autorizado:true,p_ref:normalizeReferral(ref),p_email:clean.email,p_telefone:clean.phone,p_website:clean.website,p_contactos_autorizados:clean.consent});
    if(error||!data||!validQrId(data.id))throw Error("Não foi possível criar o Plano 0. Os contactos não foram confirmados. Podes usar o QR sem publicação, ou tentar novamente.");
    return data as QrPartnerRegistration;
  }
  const {data,error}=await supabase.rpc("pt365_criar_qr_parceiro",{p_nome:cleanQrText(name),p_categoria:businessCategoryLabel(businessCategoryFromText(category)),p_area:areaKey(area),p_autorizado:true,p_ref:normalizeReferral(ref)});
  if(error||!data||!validQrId(data.id))throw new Error("Não foi possível criar a ficha. Podes usar o QR sem publicação, ou tentar novamente.");
  return data as QrPartnerRegistration;
}
export function recordQrPartnerAction(id:string|null|undefined,event:QrAction) {
  if(!validQrId(id)||typeof window==="undefined"||!shouldRecordMetrics(window.location.hostname)||!supabase)return;
  // Dedupe reloads within a tab, not downloads or new sessions. No visitor IDs sent.
  const key="pt365-partner-open:"+lisbonDate()+":"+id;
  if(event==="qr_open")try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,"1");}catch{/* optional */}
  void supabase.rpc("pt365_registar_qr_parceiro",{p_id:id,p_evento:event}).then(({error})=>{
    if(error&&event==="qr_open")try{sessionStorage.removeItem(key);}catch{/* optional */}
  });
}
