import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const mocks=vi.hoisted(()=>({createTransport:vi.fn(),sendMail:vi.fn()}));
vi.mock("nodemailer",()=>({default:{createTransport:mocks.createTransport}}));
beforeEach(()=>{vi.resetModules();vi.clearAllMocks();mocks.createTransport.mockReturnValue({sendMail:mocks.sendMail});mocks.sendMail.mockResolvedValue({accepted:["geral@portugal365.pt"]});});
afterEach(()=>vi.unstubAllEnvs());
describe("PTisp email",()=>{
  it("uses verified TLS and only activates passwordless after explicitly enabled",async()=>{
    vi.stubEnv("PT365_SMTP_PASSWORD","test-only");vi.stubEnv("SMTP_PORT","465");vi.stubEnv("PT365_LOGIN_SERVER_SECRET","a".repeat(64));vi.stubEnv("PT365_PASSWORDLESS_ENABLED","false");
    const email=await import("@/lib/pt365-email.server");
    expect(email.isPasswordlessEnabled()).toBe(false);
    expect(await email.sendPtispEmail("geral@portugal365.pt","Teste","<p>Teste</p>")).toBe(true);
    expect(mocks.createTransport).toHaveBeenCalledWith(expect.objectContaining({port:465,secure:true,tls:expect.objectContaining({rejectUnauthorized:true})}));
    vi.stubEnv("PT365_PASSWORDLESS_ENABLED","true");
    expect(email.isPasswordlessEnabled()).toBe(true);
    expect(mocks.sendMail).toHaveBeenCalledWith(expect.objectContaining({disableUrlAccess:true,disableFileAccess:true}));
  });
  it("supports private in-memory PDF attachments without file or URL access",async()=>{
    vi.stubEnv("PT365_SMTP_PASSWORD","test-only");
    const email=await import("@/lib/pt365-email.server");
    const attachment={filename:"Guia.pdf",content:Buffer.from("%PDF-test"),contentType:"application/pdf" as const};
    expect(await email.sendPtispEmail("example@example.invalid","Teste","<p>Teste</p>",[attachment])).toBe(true);
    expect(mocks.sendMail).toHaveBeenCalledWith(expect.objectContaining({attachments:[attachment],disableFileAccess:true,disableUrlAccess:true}));
  });
  it("never tries SMTP without a password",async()=>{
    vi.stubEnv("PT365_SMTP_PASSWORD","");vi.stubEnv("PT365_PASSWORDLESS_ENABLED","true");vi.stubEnv("PT365_LOGIN_SERVER_SECRET","a".repeat(64));
    const email=await import("@/lib/pt365-email.server");
    expect(email.isPasswordlessEnabled()).toBe(false);
    expect(await email.sendPtispEmail("geral@portugal365.pt","Teste","<p>Teste</p>")).toBe(false);
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });
  it("does not claim delivery when SMTP rejects a message",async()=>{
    vi.stubEnv("PT365_SMTP_PASSWORD","test-only");vi.stubEnv("SMTP_PORT","587");
    mocks.sendMail.mockRejectedValue({code:"EAUTH"});
    const email=await import("@/lib/pt365-email.server");
    expect(await email.sendPtispEmail("geral@portugal365.pt","Teste","<p>Teste</p>")).toBe(false);
    expect(mocks.createTransport).toHaveBeenCalledWith(expect.objectContaining({port:587,secure:false,requireTLS:true}));
  });
});
