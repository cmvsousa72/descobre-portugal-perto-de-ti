import { afterEach,describe,expect,it,vi } from "vitest";
import { cleanup,render,screen,fireEvent,waitFor } from "@testing-library/react";
import { affiliateCommissionRate, getCommissionEstimate, type CrmEmpresaRecord,type CrmSugestaoRecord } from "@/lib/crm-curadoria";
import { CrmBusinessesTab } from "@/components/crm/CrmBusinessesTab";
import { supabase } from "@/lib/supabase";
vi.mock("@/lib/supabase",()=>({supabase:{rpc:vi.fn(async()=>({data:"2028-07-01T12:00:00Z",error:null}))}}));
const now=Date.parse("2026-12-31T12:00:00Z");
const base:CrmEmpresaRecord={id:"base",slug:"real-base",nome:"Loja Exemplo",area:"comercio_local",categoria:"gastronomy",distrito:"faro",concelho:"Silves",whatsapp:"",email:"",website:"",descricao:"",plano:"comercio_local",periodo:"anual",estado:"ativo",codigo_fundador:"ref:teste",origem:"organica",destaque:false,created_at:"2026-12-31",data_expiracao:"2028-06-30T12:00:00Z"};
const codes=new Set(["teste"]);
const aff={slug:"afiliado-teste",tipo:"afiliado_parceiro",estado:"ativo"} as CrmSugestaoRecord;
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.clearAllMocks();});
describe("Internal commercial operation",()=>{
  it("uses the current tier and excludes tests, expired, pending, unknown and settled records",()=>{
    expect([0,1,5,6,14,15].map(affiliateCommissionRate)).toEqual([0,.1,.1,.15,.15,.2]);
    const records=Array.from({length:15},(_,i)=>({...base,id:String(i),slug:"real-"+i}));
    expect(getCommissionEstimate(records[0]!,records.slice(0,6),codes,now)).toMatchObject({rate:.15,estimated:14.85});
    expect(getCommissionEstimate(records[0]!,records,codes,now)).toMatchObject({rate:.2,estimated:19.8});
    const excluded=[{...base,slug:"passeios-teste-algarve"},{...base,estado:"pendente"},{...base,data_expiracao:"2025-01-01"},{...base,codigo_fundador:"unknown"}];
    expect(getCommissionEstimate(base,[base,...excluded],codes,now)).toMatchObject({rate:.1,estimated:9.9});
    expect(getCommissionEstimate({...base,codigo_fundador:"ref:teste [PAGO]"},[base],codes,now).estimated).toBe(0);
  });
  it("requires explicit confirmation and invokes only the administrator activation RPC",async()=>{
    const pending={...base,estado:"pendente"};
    const confirm=vi.spyOn(window,"confirm").mockReturnValue(false);
    const refresh=vi.fn(async()=>{});
    render(<CrmBusinessesTab empresas={[pending]} sugestoes={[aff]} onRefresh={refresh}/>);
    const approve=screen.getByRole("button",{name:"Confirmar pagamento e ativar"});
    fireEvent.click(approve);
    expect(supabase?.rpc).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    fireEvent.click(approve);
    await waitFor(()=>expect(supabase?.rpc).toHaveBeenCalledWith("pt365_admin_ativar_empresa",{p_id:pending.id}));
    expect(refresh).toHaveBeenCalled();
  });
  it("registers confirmed renewal with the previous expiry, never a charge",async()=>{
    vi.spyOn(window,"confirm").mockReturnValue(true);
    render(<CrmBusinessesTab empresas={[base]} sugestoes={[aff]} onRefresh={async()=>{}}/>);
    fireEvent.click(screen.getByText("Loja Exemplo"));
    fireEvent.click(screen.getByRole("button",{name:"Registar renovação confirmada"}));
    await waitFor(()=>expect(supabase?.rpc).toHaveBeenCalledWith("pt365_admin_renovar_empresa",{p_id:base.id,p_validade_anterior:base.data_expiracao}));
  });
});
