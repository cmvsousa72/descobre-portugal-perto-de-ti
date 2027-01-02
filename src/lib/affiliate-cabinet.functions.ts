import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {supabase} from "@/lib/supabase";
import {ACCESS_KEY_PATTERN} from "@/lib/affiliate-access";
import {AFFILIATE_DOC_KINDS,DOCUMENT_CHUNK_LENGTH,DOCUMENT_MAX_LENGTH,type AffiliateCabinetData} from "@/lib/affiliate-cabinet";
const access=z.object({code:z.string().regex(/^[a-z0-9-]{2,80}$/),accessKey:z.string().regex(ACCESS_KEY_PATTERN)});
const contact=z.object({id:z.string().uuid().optional(),entidade:z.string().trim().min(1).max(160),concelho:z.string().max(120),contacto:z.string().max(120),email:z.string().max(160),telefone:z.string().max(40),estado:z.enum(["identificado","contactado","reuniao","proposta","negociacao","ganho","perdido"]),proxima_acao:z.string().max(240),data_seguimento:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),notas:z.string().max(3000),morada_comercial:z.string().max(240),local_lat:z.number().min(-90).max(90).nullable(),local_lng:z.number().min(-180).max(180).nullable(),atualizado_em:z.string().max(60).optional()}).refine(c=>(c.local_lat===null)===(c.local_lng===null));
export const getAffiliateCabinet=createServerFn({method:"POST"}).inputValidator(data=>access.parse(data)).handler(async({data})=>{
 if(!supabase)return {ok:false as const,message:"Base de dados indisponível."};
 const {data:result,error}=await supabase.rpc("pt365_afiliado_gabinete",{p_code:data.code,p_chave:data.accessKey});
 if(error)return {ok:false as const,message:"Não foi possível carregar o gabinete. Tenta novamente."};
 if(!result)return {ok:false as const,message:"Confirma uma nova ligação de acesso enviada para o teu email."};
 return {ok:true as const,cabinet:result as AffiliateCabinetData};
});
export const saveAffiliateContact=createServerFn({method:"POST"}).inputValidator(data=>access.extend({contact:contact}).parse(data)).handler(async({data})=>{
 if(!supabase)return {ok:false as const};
 const {id,...fields}=data.contact;
 const {data:result,error}=await supabase.rpc("pt365_afiliado_contacto_guardar",{p_code:data.code,p_chave:data.accessKey,p_id:id??null,p_dados:fields});
 return {ok:!error&&typeof result==="string"};
});
export const downloadAffiliateDocument=createServerFn({method:"POST"}).inputValidator(data=>access.extend({tipo:z.enum(AFFILIATE_DOC_KINDS),part:z.number().int().min(0).max(11)}).parse(data)).handler(async({data})=>{
 if(!supabase)return {ok:false as const};
 const {data:result,error}=await supabase.rpc("pt365_afiliado_documento_parte",{p_code:data.code,p_chave:data.accessKey,p_tipo:data.tipo,p_parte:data.part});
 const parsed=z.object({content:z.string().min(1).max(DOCUMENT_CHUNK_LENGTH),length:z.number().int().min(1).max(DOCUMENT_MAX_LENGTH),version:z.string()}).safeParse(result);
 return error||!parsed.success?{ok:false as const}:{ok:true as const,...parsed.data};
});

