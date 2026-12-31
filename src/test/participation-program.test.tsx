import { cleanup,render,screen,within,fireEvent,waitFor } from "@testing-library/react";
import { afterEach,describe,expect,it,vi } from "vitest";
import { ParticipationProgram } from "@/components/ParticipationProgram";
import { registerAfiliado,getAffiliateProgress } from "@/lib/afiliados.functions";

vi.mock("@/components/SiteHeader",()=>({SiteHeader:()=>null}));
vi.mock("@/components/SiteFooter",()=>({SiteFooter:()=>null}));
vi.mock("@tanstack/react-router",()=>({Link:({children}:{children:React.ReactNode})=><a href="/kit-qr">{children}</a>}));
vi.mock("@tanstack/react-start",()=>({useServerFn:(fn:unknown)=>fn}));
vi.mock("@/lib/afiliados.functions",()=>({
  getAffiliateProgress:vi.fn(async()=>({ok:true,goal:5,approvedCount:0,unlocked:false,contributions:[],profile:{}})),
  registerAfiliado:vi.fn(async()=>({ok:true,code:"demo-local",nome:"Exemplo",localidade:"Silves",accessKey:"a".repeat(64),passwordless:true,emailSent:true})),
  getAffiliateLoginMode:vi.fn(),requestAffiliateLogin:vi.fn(),confirmAffiliateLogin:vi.fn(),logoutAffiliateSession:vi.fn(),
  lookupAfiliado:vi.fn(),submitAffiliateContribution:vi.fn(),updateAmbassadorProfile:vi.fn(),
}));
afterEach(()=>{cleanup();localStorage.clear();vi.clearAllMocks();});
async function join(){
  fireEvent.change(screen.getByLabelText(/O teu nome/i),{target:{value:"Exemplo"}});
  fireEvent.change(screen.getByLabelText("Email *"),{target:{value:"example@example.test"}});
  fireEvent.click(screen.getByRole("button",{name:/Criar acesso de/}));
  await waitFor(()=>expect(screen.getByText(/Bem-vindo, Exemplo/)).toBeInTheDocument());
}
describe("Independent public programs",()=>{
  it("keeps the affiliate offer and dashboard strictly commercial",async()=>{
    render(<ParticipationProgram isAmbassador={false} passwordless/>);
    const main=within(screen.getByRole("main"));
    expect(main.getByRole("heading",{name:"Promove Portugal e gera rendimentos"})).toBeInTheDocument();
    expect(main.queryByText(/Conhecer os embaixadores/)).not.toBeInTheDocument();
    await join();
    expect(registerAfiliado).toHaveBeenCalledWith({data:expect.objectContaining({modo:"afiliado"})});
    expect(main.getByText("Simulador de Rendimento")).toBeInTheDocument();
    expect(main.queryByText("Comunidade • Selo Embaixador Portugal365")).not.toBeInTheDocument();
    expect(getAffiliateProgress).not.toHaveBeenCalled();
  });
  it("keeps ambassador copy and dashboard about culture and contributions only",async()=>{
    render(<ParticipationProgram isAmbassador passwordless/>);
    const main=within(screen.getByRole("main"));
    expect(main.getByRole("heading",{name:"Partilha o Portugal que conheces"})).toBeInTheDocument();
    expect(main.queryByText(/Comissões \(10% a 20%\)/)).not.toBeInTheDocument();
    await join();
    expect(registerAfiliado).toHaveBeenCalledWith({data:expect.objectContaining({modo:"embaixador"})});
    expect(main.getByRole("heading",{name:"Sugerir um local ou fotografia"})).toBeInTheDocument();
    expect(main.queryByText("Simulador de Rendimento")).not.toBeInTheDocument();
    expect(main.queryByText("O teu Link Exclusivo de Recomendação")).not.toBeInTheDocument();
  });
});
