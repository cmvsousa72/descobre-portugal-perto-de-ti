import {describe,it,expect} from "vitest";
import {cabinetMetrics,newAffiliateContact,assembleAffiliateDocumentParts,DOCUMENT_MIME,DOCUMENT_CHUNK_LENGTH,type AffiliateCabinetData,type AffiliateCompany} from "@/lib/affiliate-cabinet";
const now=Date.parse("2027-01-02T00:00:00Z");
const base:AffiliateCompany={id:"a",nome:"Empresa",slug:"empresa-real",estado:"ativo",plano:"comercio_local",periodo:"anual",data_expiracao:"2027-12-31",codigo_fundador:"ref:test",ativado_em:"2026-12-31"};
describe("Gabinete metrics",()=>{
 it("uses only actual registered activity, separates estimate and recorded paid amounts",()=>{
  const data:AffiliateCabinetData={contactos:[newAffiliateContact(),{...newAffiliateContact(),estado:"contactado"}],qrs:[],empresas:[base,{...base,id:"b",codigo_fundador:"test [PAGO]"},{...base,id:"c",codigo_fundador:"test [PAGO]"},{...base,id:"d",estado:"pendente"},{...base,id:"e",data_expiracao:"2026-01-01"}],liquidacoes:[{empresa_id:"b",empresa_nome:"Empresa B",valor:8.37,pago_em:"2027-01-01"}],documentos:[]};
  expect(cabinetMetrics(data,now)).toMatchObject({contacted:1,active:3,pending:1,rate:.1,estimated:9.9,paid:8.37,legacyPaid:1});
 });
 it("shows zero for empty tracked records",()=>expect(cabinetMetrics({contactos:[],qrs:[],empresas:[],liquidacoes:[],documentos:[]},now)).toMatchObject({active:0,estimated:0,paid:0,contacted:0,qrActive:0}));
});


describe("Private document downloads",()=>{
 it("joins ordered chunks and preserves the PPTX type",()=>{
  const length=DOCUMENT_CHUNK_LENGTH+4;
  const parts:[{content:string;length:number;version:string},{content:string;length:number;version:string}]=[{content:"A".repeat(DOCUMENT_CHUNK_LENGTH),length,version:"v1"},{content:"UEsD",length,version:"v1"}];
  expect(assembleAffiliateDocumentParts(parts)).toBe(parts[0].content+"UEsD");
  expect(DOCUMENT_MIME.powerpoint).toBe("application/vnd.openxmlformats-officedocument.presentationml.presentation");
  expect(()=>assembleAffiliateDocumentParts(parts.slice(0,1))).toThrow();
  expect(()=>assembleAffiliateDocumentParts([parts[0],{...parts[1],version:"v2"}])).toThrow();
 });
});
