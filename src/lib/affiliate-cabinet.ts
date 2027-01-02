import { affiliateCommissionRate } from "@/lib/affiliate-commission";
import { BUSINESS_PLANS } from "@/lib/empresas";
export const CONTACT_STAGES=[["identificado","Por contactar"],["contactado","Contactado"],["reuniao","Reunião"],["proposta","Proposta enviada"],["negociacao","Em negociação"],["ganho","Acordo comercial"],["perdido","Sem interesse"]] as const;
export type ContactStage=typeof CONTACT_STAGES[number][0];
export type AffiliateContact={id?:string;entidade:string;concelho:string;contacto:string;email:string;telefone:string;estado:ContactStage;proxima_acao:string;data_seguimento:string|null;notas:string;morada_comercial:string;local_lat:number|null;local_lng:number|null;atualizado_em?:string};
export type AffiliateQr={id:string;nome:string;categoria:string;area:string;criado_em:string;expira_em:string;oculto:boolean};
export type AffiliateCompany={id:string;nome:string;slug:string;estado:string;plano:string;periodo:string;data_expiracao:string|null;codigo_fundador:string|null;ativado_em:string|null};
export type AffiliatePayout={empresa_id:string|null;empresa_nome:string;valor:number;pago_em:string};
export const AFFILIATE_DOC_KINDS=["guia","apresentacao","brochura","powerpoint"] as const;
export type AffiliateDocKind=typeof AFFILIATE_DOC_KINDS[number];
export const DOCUMENT_NAMES:Record<AffiliateDocKind,string>={guia:"Portugal365_Guia_Afiliado.pdf",apresentacao:"Portugal365_Apresentacao_Empresas.pdf",brochura:"Portugal365_Brochura_Comercial.pdf",powerpoint:"Portugal365_Apresentacao_Comercial.pptx"};
export const DOCUMENT_MIME:Record<AffiliateDocKind,string>={guia:"application/pdf",apresentacao:"application/pdf",brochura:"application/pdf",powerpoint:"application/vnd.openxmlformats-officedocument.presentationml.presentation"};
export const DOCUMENT_CHUNK_LENGTH=1_000_000;
export const DOCUMENT_MAX_LENGTH=12_000_000;
export type AffiliateDocumentPart={content:string;length:number;version:string};
export function assembleAffiliateDocumentParts(parts:AffiliateDocumentPart[]):string{
 const first=parts[0];
 if(!first||!Number.isInteger(first.length)||first.length<1||first.length>DOCUMENT_MAX_LENGTH||parts.length!==Math.ceil(first.length/DOCUMENT_CHUNK_LENGTH))throw new Error("Documento incompleto.");
 if(parts.some((part,index)=>part.length!==first.length||part.version!==first.version||part.content.length!==Math.min(DOCUMENT_CHUNK_LENGTH,first.length-index*DOCUMENT_CHUNK_LENGTH)))throw new Error("Documento alterado durante a descarga.");
 return parts.map(part=>part.content).join("");
}
export type AffiliateCabinetData={contactos:AffiliateContact[];qrs:AffiliateQr[];empresas:AffiliateCompany[];liquidacoes:AffiliatePayout[];documentos:{tipo:AffiliateDocKind;atualizado_em:string}[]};
export const newAffiliateContact=():AffiliateContact=>({entidade:"",concelho:"",contacto:"",email:"",telefone:"",estado:"identificado",proxima_acao:"",data_seguimento:null,notas:"",morada_comercial:"",local_lat:null,local_lng:null});
export const contactLabel=(stage:string)=>CONTACT_STAGES.find(([s])=>s===stage)?.[1]??stage;
const price=(e:AffiliateCompany)=>BUSINESS_PLANS.find(p=>p.id===(e.plano==="profissional"?"operador_turistico":e.plano==="destaque"?"multi_experiencia":e.plano))?.prices[e.periodo==="semestral"?"semestral":"anual"].total??0;
export function cabinetMetrics(data:AffiliateCabinetData,now=Date.now()){
 const active=data.empresas.filter(e=>e.estado==="ativo"&&(!e.data_expiracao||Date.parse(e.data_expiracao)>now)&&price(e)>0);
 const rate=affiliateCommissionRate(active.length);
 const settled=new Set(data.liquidacoes.map(p=>p.empresa_id));
 const marked=(e:AffiliateCompany)=>/\[PAGO\]/i.test(e.codigo_fundador??"")||settled.has(e.id);
 const estimated=active.filter(e=>!marked(e)).reduce((sum,e)=>sum+Math.round(price(e)*rate*100),0)/100;
 return {active:active.length,pending:data.empresas.filter(e=>e.estado==="pendente").length,rate,estimated,paid:data.liquidacoes.reduce((sum,p)=>sum+Math.round(Number(p.valor)*100),0)/100,legacyPaid:data.empresas.filter(e=>marked(e)&&!settled.has(e.id)).length,contacted:data.contactos.filter(c=>c.estado!=="identificado").length,qrActive:data.qrs.filter(q=>!q.oculto&&Date.parse(q.expira_em)>now).length};
}

