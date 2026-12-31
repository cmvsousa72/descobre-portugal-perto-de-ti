import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomeHero } from "@/components/HomeHero";
import { HomeParticipation } from "@/components/HomeParticipation";
import { CrmDashboardTab } from "@/components/crm/CrmDashboardTab";
import { isLegacyQrContact, isTestEmpresa, type CrmEmpresaRecord } from "@/lib/crm-curadoria";
import { selectHeroSlides } from "@/lib/home-discovery-design";
import { mapRecursoTuristicoToPlace, normalizeRecursoRow } from "@/lib/recursos-turisticos";

afterEach(()=>{cleanup();vi.useRealTimers();});
const slides=[
  {src:"https://example.test/a.jpg",fallback:"https://example.test/a.jpg",caption:"Praia · Silves"},
  {src:"https://example.test/b.jpg",fallback:"https://example.test/b.jpg",caption:"Castelo · Silves"},
];
const base={title:"Descobre Portugal",subtitle:"Praias, aldeias e cultura.",total:1501,lang:"pt" as const};
describe("restoration of approved homepage and CRM semantics",()=>{
  it("uses the filtered photos first and advances every 6.5s, then pauses",()=>{
    vi.useFakeTimers();
    render(<HomeHero {...base} slides={slides} regional/>);
    expect(screen.getByRole("img")).toHaveAttribute("src",slides[0]!.src);
    act(()=>{vi.advanceTimersByTime(6500);});
    expect(screen.getByRole("img")).toHaveAttribute("src",slides[1]!.src);
    fireEvent.click(screen.getByRole("button",{name:"Pausar fotografias"}));
    act(()=>{vi.advanceTimersByTime(6500);});
    expect(screen.getByRole("img")).toHaveAttribute("src",slides[1]!.src);
  });
  it("replaces a prior territory image as soon as the photo set changes",()=>{
    const {rerender}=render(<HomeHero {...base} slides={slides} regional/>);
    rerender(<HomeHero {...base} slides={[{src:"https://example.test/c.jpg",fallback:"https://example.test/c.jpg",caption:"Porto"}]} regional/>);
    expect(screen.getByRole("img")).toHaveAttribute("src","https://example.test/c.jpg");
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByRole("img")).toHaveAttribute("alt","Portugal · Costa e falésias");
  });
  it("deduplicates photos and excludes invalid or stock URLs",()=>{
    const make=(slug:string,image:string)=>mapRecursoTuristicoToPlace(normalizeRecursoRow({id:slug,slug,nome:slug,categoria:"praias",distrito:"faro",concelho:"Silves",imagem_url:image,latitude:37.1,longitude:-8.4})!);
    expect(selectHeroSlides([make("a","https://example.test/a.jpg"),make("b","https://example.test/a.jpg"),make("c",""),make("d","https://images.unsplash.com/fake.jpg")],"pt")).toHaveLength(1);
  });
  it("keeps all five independent links and the CMS visibility overrides",()=>{
    const {rerender}=render(<HomeParticipation lang="pt"/>);
    const cards=screen.getByTestId("participation-cards");
    const links=within(cards).getAllByRole("link");
    expect(links.map(l=>l.getAttribute("href"))).toEqual(["/kit-qr","/afiliados","/embaixadores","/empresas","/municipios"]);
    rerender(<HomeParticipation lang="pt" site={{actions:{footerAmbassadors:{href:"/afiliados"}}}}/>);
    expect(within(cards).getAllByRole("link")[2]).toHaveAttribute("href","/embaixadores");
    rerender(<HomeParticipation lang="pt" site={{actions:{footerAffiliates:{hidden:true}}}}/>);
    expect(within(cards).getAllByRole("link")).toHaveLength(4);
  });
  it("does not count the two known demo companies or claim payments received",()=>{
    const record=(slug:string)=>({id:slug,slug,nome:"Passeios Teste Algarve",plano:"profissional",periodo:"anual",estado:"ativo",codigo_fundador:"",created_at:"2026-12-09"} as CrmEmpresaRecord);
    expect(isTestEmpresa(record("passeios-teste-algarve"))).toBe(true);
    expect(isTestEmpresa(record("real-business"))).toBe(false);
    render(<CrmDashboardTab places={[]} empresas={[record("passeios-teste-algarve"),record("passeios-teste-algarve-b51p")]} sugestoes={[]} onNavigateTab={vi.fn()}/>);
    expect(screen.getByText("Valor dos planos ativos")).toBeInTheDocument();
    expect(screen.getByText("0 empresas ativas • 0 pendentes")).toBeInTheDocument();
    expect(screen.getByText(/2 registos de teste excluídos/)).toBeInTheDocument();
    expect(screen.queryByText("398€")).not.toBeInTheDocument();
  });
  it("classifies both optional QR contact types without treating suggestions as QR contacts",()=>{
    expect(isLegacyQrContact({tipo:"parceiro_qr_gratis"})).toBe(true);
    expect(isLegacyQrContact({tipo:"partilha_qr_pessoal"})).toBe(true);
    expect(isLegacyQrContact({tipo:"afiliado_foto"})).toBe(false);
  });
});
