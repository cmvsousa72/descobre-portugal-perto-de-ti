import {describe,expect,it} from "vitest";
import {affiliateCommissionRate,getCommissionEstimate,type CrmEmpresaRecord} from "@/lib/crm-curadoria";
const now=Date.parse("2026-12-31T12:00:00Z");
const base:CrmEmpresaRecord={id:"base",slug:"real-base",nome:"Loja Exemplo",area:"comercio_local",categoria:"gastronomy",distrito:"faro",concelho:"Silves",whatsapp:"",email:"",website:"",descricao:"",plano:"comercio_local",periodo:"anual",estado:"ativo",codigo_fundador:"ref:teste",origem:"organica",destaque:false,created_at:"2026-12-31",data_expiracao:"2028-06-30T12:00:00Z"};
const codes=new Set(["teste"]);
describe("Commission estimates",()=>{
  it("uses the current tier and excludes tests, expired, pending, unknown and settled records",()=>{
    expect([0,1,5,6,14,15].map(affiliateCommissionRate)).toEqual([0,.1,.1,.15,.15,.2]);
    const records=Array.from({length:15},(_,i)=>({...base,id:String(i),slug:"real-"+i}));
    expect(getCommissionEstimate(records[0]!,records.slice(0,6),codes,now)).toMatchObject({rate:.15,estimated:14.85});
    expect(getCommissionEstimate(records[0]!,records,codes,now)).toMatchObject({rate:.2,estimated:19.8});
    const excluded=[{...base,slug:"passeios-teste-algarve"},{...base,estado:"pendente"},{...base,data_expiracao:"2025-01-01"},{...base,codigo_fundador:"unknown"}];
    expect(getCommissionEstimate(base,[base,...excluded],codes,now)).toMatchObject({rate:.1,estimated:9.9});
    expect(getCommissionEstimate({...base,codigo_fundador:"ref:teste [PAGO]"},[base],codes,now).estimated).toBe(0);
  });
});
