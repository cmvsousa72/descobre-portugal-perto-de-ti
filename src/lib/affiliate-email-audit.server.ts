import { supabase } from "@/lib/supabase";
export type AffiliateMailKind = "boas_vindas" | "aviso_empresa" | "acesso" | "acompanhamento";
export type AffiliateMailMode = "afiliado" | "embaixador";
type MailReservation = {id:string;email?:string;nome?:string;localidade?:string;code?:string};

export async function beginAffiliateMail(query:string,kind:AffiliateMailKind,mode:AffiliateMailMode,loginHash:string|null=null):Promise<MailReservation|null>{
  const secret=process.env["PT365_LOGIN_SERVER_SECRET"];
  if(!secret||!supabase)return null;
  try {
    const {data,error}=await supabase.rpc("pt365_afiliado_email_iniciar",{p_query:query,p_tipo:kind,p_modo:mode,p_login_hash:loginHash,p_segredo:secret});
    if(error||typeof data?.id!=="string")return null;
    return data as MailReservation;
  }catch{return null;}
}
export async function finishAffiliateMail(id:string,accepted:boolean):Promise<boolean>{
  const secret=process.env["PT365_LOGIN_SERVER_SECRET"];
  if(!secret||!supabase)return false;
  try {
    const {data,error}=await supabase.rpc("pt365_afiliado_email_terminar",{p_id:id,p_aceite:accepted,p_segredo:secret});
    return !error&&data===true;
  }catch{return false;}
}
/** Preserve ordinary registration/recovery if audit service is temporarily unavailable. */
export async function auditedAffiliateMail(query:string,kind:AffiliateMailKind,mode:AffiliateMailMode,send:()=>Promise<boolean>,loginHash:string|null=null):Promise<boolean>{
  const event=await beginAffiliateMail(query,kind,mode,loginHash);
  let accepted=false;
  try{accepted=await send();}catch{/* do not expose recipient or transport data */}
  if(!event||!await finishAffiliateMail(event.id,accepted)) console.warn("[affiliate-mail] Resultado não registado.");
  return accepted;
}
