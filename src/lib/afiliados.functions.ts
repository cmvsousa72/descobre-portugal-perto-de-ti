import { createServerFn } from "@tanstack/react-start";
import { isCommunityPhoto, MAX_COMMUNITY_PHOTO_DATA } from "@/lib/community-photo";
import { z } from "zod";
import { getNationalDistrictForMunicipality } from "@/data/distritos";
import {
  AFFILIATE_CONTRIBUTION_PREFIX,
  AFFILIATE_TIPO,
  AMBASSADOR_GOAL,
  getAffiliateEmailSource,
} from "@/lib/afiliados";
import { createAccessKey, hashAccessKey, ACCESS_KEY_PATTERN } from "@/lib/affiliate-access";
import { CONTACT_EMAIL } from "@/lib/contact";
import { auditedAffiliateMail, beginAffiliateMail, finishAffiliateMail } from "@/lib/affiliate-email-audit.server";
import { renderAffiliateWelcome } from "@/lib/affiliate-welcome";
import { escapeHtml, sendToInbox } from "@/lib/empresas-registo.server";
import { supabase } from "@/lib/supabase";
import { affiliatePasswordlessReady, issueAffiliateLogin, redeemAffiliateLogin, revokeAffiliateSession } from "@/lib/affiliate-login.server";
import { isPtispEmailConfigured, sendPortugal365Email, sendPtispEmail, type PdfAttachment } from "@/lib/pt365-email.server";

const registerInput = z.object({
  nome: z.string().min(2).max(120),
  email: z.string().email().max(160),
  localidade: z.string().max(100).optional(),
  modo: z.enum(["embaixador","afiliado"]).optional(),
});

const lookupInput = z.object({
  query: z.string().min(2).max(160),
  accessKey: z.string().regex(ACCESS_KEY_PATTERN),
});

const progressInput = z.object({
  code: z.string().min(2).max(80),
});

const privateProgressInput = progressInput.extend({ accessKey: z.string().regex(ACCESS_KEY_PATTERN) });
const contributionInput = z.object({
  accessKey: z.string().regex(ACCESS_KEY_PATTERN),
  code: z.string().min(2).max(80),
  categoria: z.enum(["ficha_gratis", "foto_real"]),
  titulo: z.string().min(2).max(140),
  localidade: z.string().min(2).max(100),
  descricao: z.string().max(600).optional(),
  fotoUrl: z.string().max(500).optional(),
  originalPhoto: z.string().max(MAX_COMMUNITY_PHOTO_DATA).optional(),
  photoDeclared: z.boolean().optional(),
}).refine(data=>!data.originalPhoto || (data.photoDeclared && isCommunityPhoto(data.originalPhoto)), "Confirma a autoria e o ficheiro da fotografia.");

const ambassadorProfileInput = z.object({
  accessKey: z.string().regex(ACCESS_KEY_PATTERN),
  code: z.string().min(2).max(80),
  nome: z.string().min(2).max(120),
  pais: z.string().min(2).max(80),
  bio: z.string().max(400).optional(),
  imagemUrl: z.string().max(500).optional(),
});

function generateUniqueRefCode(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);
  const random = new Uint32Array(1);
  globalThis.crypto.getRandomValues(random);
  const suffix = 100 + ((random[0] ?? 0) % 900);
  return `${base || "pt365"}-${suffix}`;
}
const loginRequestInput=z.object({query:z.string().trim().min(2).max(160),modo:z.enum(["embaixador","afiliado"])});
const tokenInput=z.object({token:z.string().regex(ACCESS_KEY_PATTERN)});

export const getAffiliateLoginMode=createServerFn({method:"GET"}).handler(async()=>({passwordless:affiliatePasswordlessReady()}));
export const requestAffiliateLogin=createServerFn({method:"POST"}).inputValidator(data=>loginRequestInput.parse(data)).handler(async({data})=>{
  if(!affiliatePasswordlessReady())return {ok:false as const,message:"O acesso por email ainda não está disponível."};
  // Always return the same response, whether or not a matching account exists.
  try { await issueAffiliateLogin(data.query,data.modo); } catch { /* do not disclose the account or destination */ }
  return {ok:true as const};
});
export const confirmAffiliateLogin=createServerFn({method:"POST"}).inputValidator(data=>tokenInput.parse(data)).handler(async({data})=>{
  try {const profile=await redeemAffiliateLogin(data.token);if(profile)return {ok:true as const,...profile};}catch{/* safe generic error */}
  return {ok:false as const,message:"Esta ligação expirou ou já foi utilizada. Pede uma nova ligação de acesso."};
});
export const logoutAffiliateSession=createServerFn({method:"POST"}).inputValidator(data=>z.object({accessKey:z.string().regex(ACCESS_KEY_PATTERN)}).parse(data)).handler(async({data})=>({ok:await revokeAffiliateSession(data.accessKey)}));

let lastMailTest=0;
export const testPortugal365Email=createServerFn({method:"POST"}).inputValidator(data=>z.object({accessToken:z.string().min(20).max(8192)}).parse(data)).handler(async({data})=>{
  if(!supabase)return {ok:false as const,message:"Base de dados indisponível."};
  const {data:auth,error}=await supabase.auth.getUser(data.accessToken);
  if(error||auth.user?.email?.toLowerCase()!==CONTACT_EMAIL.toLowerCase()||!auth.user.email_confirmed_at)return {ok:false as const,message:"Operação reservada ao administrador."};
  if(!isPtispEmailConfigured())return {ok:false as const,message:"Falta configurar PT365_SMTP_PASSWORD no Vercel e publicar novamente."};
  if(Date.now()-lastMailTest<60_000)return {ok:false as const,message:"Aguarda um minuto antes de testar novamente."};
  lastMailTest=Date.now();
  const ok=await sendPtispEmail(CONTACT_EMAIL,"Portugal365 — teste de envio PTisp","<h2>Teste de correio Portugal365</h2><p>O servidor enviou este email pelo SMTP da PTisp. Se recebeste esta mensagem, a caixa está pronta para receber os avisos de novas adesões.</p>");
  return {ok,message:ok?"Mensagem aceite pelo servidor SMTP. Confirma a chegada na caixa geral@portugal365.pt (e spam).":"O SMTP não aceitou a mensagem. Confirma a palavra-passe e os dados de envio PTisp."};
});

/** Administrator-only, one follow-up per affiliate, reserved in the database before SMTP. */
export const sendAffiliateFollowup=createServerFn({method:"POST"}).inputValidator(data=>z.object({
  accessToken:z.string().min(20).max(8192),code:z.string().regex(/^[a-z0-9-]{2,80}$/),
}).parse(data)).handler(async({data})=>{
  if(!supabase)return {ok:false as const,message:"Base de dados indisponível."};
  const {data:auth,error}=await supabase.auth.getUser(data.accessToken);
  if(error||auth.user?.email?.toLowerCase()!==CONTACT_EMAIL.toLowerCase()||!auth.user.email_confirmed_at)
    return {ok:false as const,message:"Operação reservada ao administrador."};
  if(!isPtispEmailConfigured())return {ok:false as const,message:"O correio ainda não está configurado."};
  function pdfAttachment(value:string,filename:string):PdfAttachment|null {
    if(!/^[A-Za-z0-9+/]+={0,2}$/.test(value))return null;
    const content=Buffer.from(value,"base64");
    if(content.length<8||content.length>1_125_000||content.subarray(0,5).toString()!=="%PDF-")return null;
    return {filename,content,contentType:"application/pdf"};
  }
  const secret=process.env["PT365_LOGIN_SERVER_SECRET"];
  if(!secret)return {ok:false as const,message:"Configuração de acesso indisponível."};
  const {data:docs,error:docsError}=await supabase.rpc("pt365_afiliado_docs_email",{p_segredo:secret});
  if(docsError||typeof docs?.guia!=="string"||typeof docs?.apresentacao!=="string")return {ok:false as const,message:"Carrega os documentos privados no gabinete pela curadoria."};
  const guide=pdfAttachment(docs.guia,"Portugal365_Guia_Afiliado.pdf");
  const presentation=pdfAttachment(docs.apresentacao,"Portugal365_Apresentacao_Empresas.pdf");
  if(!guide||!presentation)return {ok:false as const,message:"Documentos PDF inválidos. Atualiza-os na curadoria."};
  const event=await beginAffiliateMail(data.code,"acompanhamento","afiliado");
  if(!event?.email||!event?.code)return {ok:false as const,message:"Envio bloqueado: já existe tentativa, não há contacto ativo ou a auditoria está indisponível."};
  const html=renderAffiliateWelcome(event.nome??"Afiliado",event.code,event.localidade??"").replace("Bem-vindo ao Portugal365,","O teu guia de início,").replace("<h3>Começa em três passos</h3>","<p>Enviamos em anexo dois documentos: o guia prático para ti e a apresentação comercial para partilhares com os negócios locais. Usa sempre o teu link pessoal ao encaminhar uma adesão.</p><h3>Começa em três passos</h3>");
  let accepted=false;
  try{accepted=await sendPtispEmail(event.email,"Portugal365 — começa a recomendar negócios locais",html,[guide,presentation]);}catch{/* no mailbox details */}
  const recorded=await finishAffiliateMail(event.id,accepted);
  return {ok:accepted&&recorded,message:!recorded?"Resultado não registado. Não repitas o envio; confirma no servidor.":accepted?"Mensagem aceite pelo servidor de correio. A entrega na caixa de entrada não está confirmada.":"Envio não confirmado. Verifica o correio antes de qualquer novo contacto."};
});

export const registerAfiliado = createServerFn({ method: "POST" })
  .inputValidator((data) => registerInput.parse(data))
  .handler(async ({ data }) => {
    if (!supabase) return { ok: false as const, message: "Base de dados indisponível." };

    const cleanName = data.nome.trim();
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanLocal = (data.localidade ?? "").trim();
    if (cleanName.length < 2) return { ok: false as const, message: "Indica um nome válido." };
    const code = generateUniqueRefCode(cleanName);
    const accessKey = createAccessKey();
    const { data: created, error: insertError } = await supabase.rpc("pt365_afiliado_registar", {
      p_code: code, p_nome: cleanName, p_local: cleanLocal, p_distrito: getNationalDistrictForMunicipality(cleanLocal) ?? "faro",
      p_email: cleanEmail, p_chave_hash: await hashAccessKey(accessKey),
    });
    if (insertError || created !== true) return { ok: false as const, message: "Não foi possível criar o acesso. Se já tens registo, escolhe Já tenho acesso." };
    const affiliateHtml = renderAffiliateWelcome(cleanName, code, cleanLocal);

    const passwordless=affiliatePasswordlessReady();
    const mode=data.modo??"afiliado";
    const role=mode==="embaixador"?"Embaixador":"Afiliado";
    const welcomeHtml=role==="Embaixador"?`<div style="font-family:Arial,sans-serif;color:#173c2b;max-width:560px">
      <h2>Bem-vindo à comunidade de Embaixadores Portugal365!</h2>
      <p>Olá <strong>${escapeHtml(cleanName)}</strong>, partilha os lugares, as tradições e as fotografias originais do Portugal que conheces.</p>
      <p>O teu código de acesso: <strong>${escapeHtml(code)}</strong></p>
      <p><a href="https://portugal365.pt/embaixadores#aderir">Aceder ao painel de Embaixador</a> para sugerir locais e acompanhar as tuas contribuições.</p>
      <p>Com cinco contribuições aprovadas, desbloqueias o perfil público de Embaixador.</p>
    </div>`:affiliateHtml;
    // Independent notifications: failure of one does not prevent the other or the registration.
    const [emailSent, adminEmailSent]=await Promise.all([
      (passwordless
        ? issueAffiliateLogin(code,mode,welcomeHtml)
        : auditedAffiliateMail(code,"boas_vindas",mode,()=>sendPortugal365Email(cleanEmail,`O teu código de ${role} Portugal365: ${code}`,welcomeHtml))).catch(()=>false),
      auditedAffiliateMail(code,"aviso_empresa",mode,()=>sendToInbox(
        `Portugal365 — Novo ${role}: ${cleanName} (${code})`,
        `<h2>Nova adesão — ${role}</h2><p><strong>Nome:</strong> ${escapeHtml(cleanName)}</p><p><strong>Email:</strong> ${escapeHtml(cleanEmail)}</p><p><strong>Zona:</strong> ${escapeHtml(cleanLocal || "Portugal")}</p><p><strong>Código:</strong> ${escapeHtml(code)}</p><p><a href="https://portugal365.pt/admin/curadoria">Consultar adesão na curadoria</a></p>`,
      )).catch(()=>false),
    ]);
    if(!adminEmailSent) console.warn("[afiliados] Notificação interna não enviada; registo disponível na curadoria.");
    // Credential is returned only to this new registration, never to the administrator.
    // The panel opens immediately; if email failed the user gets a local recovery option.
    return {ok:true as const,code,accessKey:mode==="afiliado"&&passwordless?"":accessKey,nome:cleanName,localidade:cleanLocal,emailSent,adminEmailSent,passwordless};
  });

export const lookupAfiliado = createServerFn({ method: "POST" })
  .inputValidator((data) => lookupInput.parse(data))
  .handler(async ({ data }) => {
    const query = data.query.trim();
    if (!supabase) return { ok: false as const, message: "Base de dados indisponível." };

    let code = query.toLowerCase().replace(/^afiliado-/, "");
    if (query.includes("@")) {
      const emailSource = await getAffiliateEmailSource(query);
      const { data: row } = await supabase.from("comercio_local_sugestoes").select("slug,descricao_pt").eq("tipo", AFFILIATE_TIPO).eq("fonte", emailSource).limit(1).maybeSingle();
      code = row?.slug?.replace(/^afiliado-/, "") || "";
    }
    if (!/^[a-z0-9-]{2,80}$/.test(code)) return { ok: false as const, message: "Código ou chave privada inválidos." };
    const { data: result, error } = await supabase.rpc("pt365_afiliado_progresso", { p_code: code, p_chave: data.accessKey });
    if (error || !result?.profile) return { ok: false as const, message: "Código ou chave privada inválidos. Pede recuperação se necessário." };
    return { ok: true as const, code, nome: result.profile.nome as string, localidade: result.profile.localidade as string };
  });

export const getAffiliateProgress = createServerFn({ method: "POST" })
  .inputValidator((data) => privateProgressInput.parse(data))
  .handler(async ({ data }) => {
    if (!supabase) return { ok: false as const };
    const { data: result, error } = await supabase.rpc("pt365_afiliado_progresso", { p_code: data.code.trim().toLowerCase(), p_chave: data.accessKey });
    if (error || !result?.profile) return { ok: false as const };
    return { ok: true as const, goal: AMBASSADOR_GOAL, approvedCount: Number(result.approvedCount), unlocked: Number(result.approvedCount) >= AMBASSADOR_GOAL,
      contributions: result.contributions as { slug: string; titulo: string; localidade: string; estado: string; tipo: string }[],
      profile: result.profile as { nome: string; localidade: string; pais: string; imagemUrl: string; bio: string } };
  });

export const submitAffiliateContribution = createServerFn({ method: "POST" })
  .inputValidator((data) => contributionInput.parse(data))
  .handler(async ({ data }) => {
    if (!supabase) return { ok: false as const, message: "Base de dados indisponível." };

    const code = data.code.trim().toLowerCase();
    const titulo = data.titulo.trim();
    const localidade = data.localidade.trim();
    const cleanPhoto = (data.fotoUrl ?? "").trim();
    if (data.categoria === "foto_real" && !data.originalPhoto) return { ok: false as const, message: "Seleciona uma fotografia original." };
    const district=getNationalDistrictForMunicipality(localidade);
    if(!district)return {ok:false as const,message:"Seleciona um concelho válido."};
    const args = {
      p_code: code, p_chave: data.accessKey, p_titulo: titulo, p_local: localidade,
      p_distrito: district, p_tipo: data.categoria === "foto_real" ? "afiliado_foto" : "afiliado_ficha",
      p_desc: (data.descricao ?? "").trim(), p_imagem: "",
    };
    const {data:saved,error}=data.originalPhoto ? await supabase.rpc("pt365_afiliado_contribuir_foto",{...args,p_foto:data.originalPhoto,p_declaracao:data.photoDeclared===true}) : await supabase.rpc("pt365_afiliado_contribuir",args);
    if (error || saved !== true) return { ok: false as const, message: "Não foi possível registar a contribuição. Confirma a chave, os dados e o ficheiro da fotografia." };
    try {
      await sendToInbox(
        `Nova Contribuição de Afiliado (${code}): ${titulo}`,
        `<p><strong>Afiliado:</strong> ${escapeHtml(code)}</p><p><strong>Tipo:</strong> ${escapeHtml(data.categoria)}</p><p><strong>Título:</strong> ${escapeHtml(titulo)}</p><p><strong>Localidade:</strong> ${escapeHtml(localidade)}</p>${cleanPhoto ? `<p><strong>Foto:</strong> ${escapeHtml(cleanPhoto)}</p>` : ""}`,
      );
    } catch {
      // Ignora falha de notificação
    }

    return { ok: true as const };
  });

export const updateAmbassadorProfile = createServerFn({ method: "POST" })
  .inputValidator((data) => ambassadorProfileInput.parse(data))
  .handler(async ({ data }) => {
    if (!supabase) return { ok: false as const, message: "Base de dados indisponível." };

    const code = data.code.trim().toLowerCase();
    const { data: updated, error } = await supabase.rpc("pt365_afiliado_guardar_perfil", {
      p_code: code, p_chave: data.accessKey, p_nome: data.nome.trim(), p_pais: data.pais.trim() || "Portugal",
      p_bio: (data.bio ?? "").trim(), p_imagem: (data.imagemUrl ?? "").trim(),
    });
    if (error || updated !== true) return { ok: false as const, message: "Alteração não autorizada. Confirma a chave, as cinco contribuições aprovadas e o URL HTTPS da foto." };
    return { ok: true as const };
  });

export const getAmbassadorPublicProfile = createServerFn({ method: "GET" })
  .inputValidator((data) => progressInput.parse(data))
  .handler(async ({ data }) => {
    if (!supabase) return { ok: false as const, reason: "unavailable" as const };
    const code = data.code.trim().toLowerCase();
    const sourceKey = `${AFFILIATE_CONTRIBUTION_PREFIX}${code}`;

    const [{ data: profile }, { data: items, count }] = await Promise.all([
      supabase
        .from("comercio_local_sugestoes")
        .select("nome, concelho, pais, imagem_url, bio_embaixador")
        .eq("tipo", AFFILIATE_TIPO)
        .eq("estado", "ativo")
        .eq("slug", `afiliado-${code}`)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("comercio_local_sugestoes")
        .select("slug, nome, concelho, descricao_pt, imagem_url, estado, tipo", { count: "exact" })
        .in("tipo", ["afiliado_ficha", "afiliado_foto"])
        .eq("fonte", sourceKey)
        .in("estado", ["aprovado", "ativo"])
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    if (!profile) return { ok: false as const, reason: "not_found" as const };

    const approvedItems = (items ?? []).map((item) => ({
      slug: item.slug ?? "",
      titulo: item.nome ?? "Tesouro Local",
      localidade: item.concelho ?? "Portugal",
      descricao: item.descricao_pt ?? "",
      imagemUrl: item.imagem_url ?? "",
      tipo: item.tipo ?? "afiliado_ficha",
    }));

    return {
      ok: true as const,
      code,
      goal: AMBASSADOR_GOAL,
      approvedCount: count ?? approvedItems.length,
      unlocked: (count ?? approvedItems.length) >= AMBASSADOR_GOAL,
      ambassador: {
        nome: profile.nome ?? code,
        localidade: profile.concelho ?? "Portugal",
        pais: profile.pais ?? "Portugal",
        imagemUrl: profile.imagem_url ?? "",
        bio: profile.bio_embaixador ?? "",
      },
      contributions: approvedItems,
    };
  });

