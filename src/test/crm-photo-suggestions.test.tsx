import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { CrmPhotoSuggestions } from "@/components/crm/CrmPhotoSuggestions";
import { commonsCandidates, suggestionCredit } from "@/lib/crm-photo-suggestions";

const page={title:"File:Igreja_de_Silves.jpg",index:1,imageinfo:[{url:"https://upload.wikimedia.org/wikipedia/commons/a/a0/Igreja.jpg",thumburl:"https://upload.wikimedia.org/wikipedia/commons/thumb/a/a0/Igreja.jpg/800px-Igreja.jpg",descriptionurl:"https://commons.wikimedia.org/wiki/File:Igreja.jpg",extmetadata:{ImageDescription:{value:"<p>Fachada da igreja &amp; torre</p>"},Artist:{value:"<a>Autor de exemplo</a>"},LicenseShortName:{value:"CC BY-SA 4.0"}}}]};
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("Fotografias sugeridas",()=>{
  it("uses the source title, caption, author and licence as text, never the queried name",()=>{
    const [photo]=commonsCandidates([page]);
    expect(photo).toMatchObject({title:"Igreja de Silves",description:"Fachada da igreja & torre",author:"Autor de exemplo",license:"CC BY-SA 4.0"});
    expect(suggestionCredit(photo!)).toContain("https://commons.wikimedia.org/wiki/File:Igreja.jpg");
  });
  it("rejects unrelated formats, unsafe addresses, duplicates and preserves missing metadata",()=>{
    const photos=commonsCandidates([page,page,{...page,title:"File:Map.png"},{...page,title:"File:Outra.jpg",imageinfo:[{...page.imageinfo[0]!,url:"https://evil.example/x.jpg"}]}]);
    expect(photos).toHaveLength(1);
    expect(commonsCandidates([{...page,imageinfo:[{...page.imageinfo[0]!,extmetadata:{}}]}])[0]?.description).toBe("");
  });
  it("presents the actual caption and credit when the user requests suggestions and selects only on click",async()=>{
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:true,json:async()=>({query:{pages:[page]}})}));
    const choose=vi.fn();
    render(<CrmPhotoSuggestions nome="Sé" concelho="Silves" onChoose={choose}/>);
    fireEvent.click(screen.getByRole("button",{name:"Pesquisar"}));
    expect(await screen.findByText("Igreja de Silves")).toBeTruthy();
    expect(screen.getByText("Fachada da igreja & torre")).toBeTruthy();
    expect(screen.getByText(/Autor: Autor de exemplo/)).toBeTruthy();
    expect(choose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"Selecionar para rever"}));
    expect(choose).toHaveBeenCalledWith(expect.objectContaining({title:"Igreja de Silves",license:"CC BY-SA 4.0"}));
  });
});
