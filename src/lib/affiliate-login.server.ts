import { createAccessKey, hashAccessKey } from "@/lib/affiliate-access";
import { escapeHtml } from "@/lib/empresas-registo.server";
import { isPasswordlessEnabled, sendPtispEmail } from "@/lib/pt365-email.server";
import { supabase } from "@/lib/supabase";
import { auditedAffiliateMail } from "@/lib/affiliate-email-audit.server";
export type LoginMode = "embaixador" | "afiliado";

export function affiliatePasswordlessReady() { return isPasswordlessEnabled(); }

/** The database only returns the destination to the trusted server, never the browser. */
export async function issueAffiliateLogin(query: string, mode: LoginMode, welcome = ""): Promise<boolean> {
  const secret = process.env["PT365_LOGIN_SERVER_SECRET"];
  if (!affiliatePasswordlessReady() || !secret || !supabase) return false;
  const token = createAccessKey();
  const tokenHash = await hashAccessKey(token);
  const { data: email, error } = await supabase.rpc("pt365_afiliado_pedir_login", {
    p_query:query.trim(),p_token_hash:tokenHash,p_segredo:secret,
  });
  if (error || typeof email !== "string" || !email) return false;
  const url = new URL(mode==="embaixador"?"/embaixadores":"/afiliados","https://portugal365.pt");
  // Fragment keeps the bearer token out of HTTP request/referrer logs.
  url.hash="acesso="+token;
  const html=`<div style="font-family:Arial,sans-serif;color:#173c2b;max-width:560px">
    ${welcome}
    <h2>Entra no teu painel de ${mode==="embaixador"?"Embaixador":"Afiliado"} Portugal365</h2>
    <p>Usa a ligação abaixo para confirmar o acesso. É válida durante 15 minutos e só pode ser utilizada uma vez.</p>
    <p><a href="${escapeHtml(url.toString())}" style="display:inline-block;padding:13px 22px;background:#124b35;color:white;border-radius:8px;font-weight:bold;text-decoration:none">Entrar no meu painel</a></p>
    <p>Se não pediste este acesso, ignora este email. Não partilhes a ligação.</p>
  </div>`;
  return auditedAffiliateMail(query,welcome?"boas_vindas":"acesso",mode,()=>sendPtispEmail(email, `Portugal365 — confirma o teu acesso de ${mode==="embaixador"?"Embaixador":"Afiliado"}`,html),tokenHash);
}

export async function redeemAffiliateLogin(token: string) {
  const secret=process.env["PT365_LOGIN_SERVER_SECRET"];
  if(!affiliatePasswordlessReady()||!secret||!supabase)return null;
  const accessKey=createAccessKey();
  const {data:profile,error}=await supabase.rpc("pt365_afiliado_confirmar_login",{
    p_token_hash:await hashAccessKey(token),p_sessao_hash:await hashAccessKey(accessKey),p_segredo:secret,
  });
  if(error||typeof profile?.code!=="string"||typeof profile?.nome!=="string")return null;
  return {code:profile.code as string,nome:profile.nome as string,localidade:String(profile.localidade??""),accessKey};
}
export async function revokeAffiliateSession(accessKey: string) {
  const secret=process.env["PT365_LOGIN_SERVER_SECRET"];
  if(!secret||!supabase)return false;
  const {data,error}=await supabase.rpc("pt365_afiliado_terminar_sessao",{p_sessao_hash:await hashAccessKey(accessKey),p_segredo:secret});
  return !error&&data===true;
}
