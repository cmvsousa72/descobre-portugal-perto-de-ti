import { areaByKey, areaKey, setDiscoveryParams, type DiscoveryArea } from "@/lib/discovery-context";
import { supabase } from "@/lib/supabase";
import { lisbonDate } from "@/lib/municipal-agenda";
import { shouldRecordMetrics } from "@/lib/pt365-metrics";

export const QR_PARTNER_DAYS = 30;
export const QR_PARTNER_COLUMNS = "id,nome,categoria,area,afiliado_ref,criado_em,ativado_em,expira_em,oculto,imagem_url";
export type QrPartner = { id:string; nome:string; categoria:string; area:string; afiliado_ref:string; criado_em:string; ativado_em:string; expira_em:string; oculto:boolean; imagem_url:string };
export type QrPartnerRegistration = {id:string;expira_em:string;existente:boolean;afiliado_ref:string};
export type QrAction = "qr_open"|"qr_print"|"qr_download"|"qr_share";

export function validQrId(value:unknown):value is string {
  return typeof value==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
export function normalizeReferral(value:unknown) {
  return typeof value==="string" && /^[a-z0-9-]{1,40}$/i.test(value.trim()) ? value.trim().toLowerCase() : "";
}
export function cleanQrText(value:string) { return value.trim().replace(/\s+/g," "); }
export function hasQrContactNumber(value:string) { return /\d(?:[\s().+-]*\d){8}/.test(value); }
export function validQrText(value:string) {
  const clean=cleanQrText(value);
  return value.length<=60 && clean.length>=2 && !/[\x00-\x1f\x7f<>@]|https?:\/\//i.test(value) && !hasQrContactNumber(value);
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
  url.searchParams.set("anfitriao",row.nome);url.searchParams.set("negocio",row.categoria);
  const area=areaByKey(row.area);
  if(area) { url.searchParams.set("local",area.municipality); setDiscoveryParams(url.searchParams,area); }
  if(normalizeReferral(row.afiliado_ref))url.searchParams.set("ref",normalizeReferral(row.afiliado_ref));
  return url.toString();
}
export function qrUpgradeUrl(row:Pick<QrPartner,"id"|"nome"|"area"|"afiliado_ref">) {
  const params=new URLSearchParams({negocio:row.nome,concelho:areaByKey(row.area)?.municipality??"",pre_qr:row.id});
  if(normalizeReferral(row.afiliado_ref))params.set("ref",normalizeReferral(row.afiliado_ref));
  return "/empresas?"+params.toString();
}
export function validQrPhoto(value:string) {
  return !value || (value.length<=500 && /^https:\/\/iqzrbkqbueheumabtbuk\.supabase\.co\/storage\/v1\/object\/public\/fotos-oficiais\/[a-zA-Z0-9_/%.-]+$/.test(value));
}
export async function registerQrPartner(name:string,category:string,area:DiscoveryArea|null,consent:boolean,ref:string) {
  const message=qrPartnerInputError(name,category,area);
  if(message||!consent||!area)throw new Error(message||"Autoriza a publicação da ficha gratuita.");
  if(typeof window==="undefined"||!shouldRecordMetrics(window.location.hostname)||!supabase)throw new Error("Pré-adesão disponível no domínio oficial.");
  const {data,error}=await supabase.rpc("pt365_criar_qr_parceiro",{p_nome:cleanQrText(name),p_categoria:cleanQrText(category),p_area:areaKey(area),p_autorizado:true,p_ref:normalizeReferral(ref)});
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
