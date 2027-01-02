import {beforeEach,afterEach,describe,it,expect,vi} from "vitest";
import {auditedAffiliateMail,beginAffiliateMail,finishAffiliateMail} from "@/lib/affiliate-email-audit.server";
const mocks=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock("@/lib/supabase",()=>({supabase:{rpc:mocks.rpc}}));
beforeEach(()=>{mocks.rpc.mockReset();vi.stubEnv("PT365_LOGIN_SERVER_SECRET","a".repeat(64));});
afterEach(()=>vi.unstubAllEnvs());
describe("affiliate email audit",()=>{
  it("reserves the event before mailing and records acceptance, not delivery",async()=>{
    mocks.rpc.mockResolvedValueOnce({data:{id:"event"},error:null}).mockResolvedValueOnce({data:true,error:null});
    const send=vi.fn(async()=>{expect(mocks.rpc).toHaveBeenCalledTimes(1);return true;});
    expect(await auditedAffiliateMail("test","boas_vindas","afiliado",send)).toBe(true);
    expect(mocks.rpc).toHaveBeenNthCalledWith(2,"pt365_afiliado_email_terminar",expect.objectContaining({p_id:"event",p_aceite:true}));
  });
  it("records unconfirmed SMTP without claiming delivery",async()=>{
    mocks.rpc.mockResolvedValueOnce({data:{id:"event"},error:null}).mockResolvedValueOnce({data:true,error:null});
    expect(await auditedAffiliateMail("test","acesso","afiliado",async()=>false,"hash")).toBe(false);
    expect(mocks.rpc).toHaveBeenNthCalledWith(2,"pt365_afiliado_email_terminar",expect.objectContaining({p_aceite:false}));
  });
  it("fails closed for the follow-up reservation and never fabricates a contact",async()=>{
    mocks.rpc.mockResolvedValueOnce({data:null,error:null});
    expect(await beginAffiliateMail("test","acompanhamento","afiliado")).toBeNull();
    mocks.rpc.mockResolvedValueOnce({data:false,error:null});
    expect(await finishAffiliateMail("event",true)).toBe(false);
  });
});