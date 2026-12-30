import { describe,it,expect,vi } from "vitest";
import { render,screen,fireEvent,within,waitFor } from "@testing-library/react";

const {from,rpc}=vi.hoisted(()=>({from:vi.fn(),rpc:vi.fn()}));
vi.mock("@/lib/supabase",()=>({supabase:{from,rpc}}));
vi.mock("@/components/crm/CrmPhotoLibrary",()=>({CrmPhotoLibrary:()=>null}));
import { CrmPhotoTab } from "@/components/crm/CrmPhotoTab";

const photos=[
  {id:"1",nome:"Jardim Alfa",slug:"jardim-alfa",distrito:"faro",concelho:"Silves",imagem_url:"https://example.com/alfa.jpg"},
  {id:"2",nome:"Jardim Beta",slug:"jardim-beta",distrito:"faro",concelho:"Silves",imagem_url:"https://example.com/beta.jpg"},
  {id:"3",nome:"Jardim Gama",slug:"jardim-gama",distrito:"faro",concelho:"Silves",imagem_url:null},
];
describe("photo queue UI",()=>{
  it("keeps batch results separate from editorial decisions and opens the next record",async()=>{
    from.mockImplementation((table:string)=>{
      const result={data:table==="recursos_turisticos"?photos:[],error:null};
      const builder={select:vi.fn().mockReturnThis(),order:vi.fn().mockReturnThis(),range:vi.fn().mockResolvedValue(result)};
      return builder;
    });
    render(<CrmPhotoTab/>);
    const test=await screen.findByRole("button",{name:"Testar imagens desta página (2)"});
    fireEvent.click(test);
    const card=screen.getByText("Jardim Alfa",{exact:true}).closest("article")!;
    const second=screen.getByText("Jardim Beta",{exact:true}).closest("article")!;
    fireEvent.load(within(card).getByRole("img"));
    fireEvent.error(within(second).getByRole("img"));
    await waitFor(()=>expect(screen.getByText(/1 carregaram · 1 falharam · 0 por testar/)).toBeTruthy());
    expect(screen.getAllByText("Por rever",{exact:true}).length).toBeGreaterThan(1);
    fireEvent.click(within(second).getByRole("button",{name:"Rever fotografia"}));
    expect(screen.getByRole("heading",{name:"Jardim Beta"})).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Próxima ficha"}));
    expect(screen.getByRole("heading",{name:"Jardim Gama"})).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
  });
});
