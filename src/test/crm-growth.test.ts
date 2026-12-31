import {describe,it,expect} from "vitest";
import {buildGrowth,growthTotals,growthFilter,parseGrowthFilter,municipalityKey} from "@/lib/crm-growth";
const row=(nome:string,extra:Record<string,unknown>={})=>({id:nome,slug:nome,nome,categoria:"jardins",distrito:"faro",concelho:"Silves",latitude:37.2,longitude:-8.4,preco_entrada:"Gratuito",imagem_url:"https://example.com/place.jpg",...extra});
describe("Crescimento nacional",()=>{
 it("counts 308 municipalities and caps progress per municipality",()=>{
  const results=buildGrowth(Array.from({length:7},(_,i)=>row("Parque "+i)),[]);
  const t=growthTotals(results);
  expect(results.length).toBe(308);expect(t.complete).toBe(1);expect(t.target).toBe(1540);expect(t.covered).toBe(5);expect(t.missing).toBe(1535);
 });
 it("separates free, paid, no photo, drafts and deduplicates",()=>{
  const results=buildGrowth([row("Parque da Vila"),row("Parque Vila"),row("Pago",{preco_entrada:"Pago"}),row("Livre",{preco_entrada:null}),row("Pendente",{imagem_url:null}),row("Sem coordenadas",{latitude:null}),row("Preço sob consulta",{preco_entrada:"Sob consulta"}),row("Foto inválida",{imagem_url:"http://example.org/a.jpg"})],[{id:"draft",slug:"draft",distrito:"Faro",concelho:"Silves",verificado:false,estado_funcionamento:"pendente_confirmacao"}]);
  expect(results.find(r=>r.municipality==="Silves")).toMatchObject({freePhoto:2,explicitFree:1,needsPhoto:2,drafts:1,missing:3});
 });
 it("never combines free rows' missing images with paid rows' existing images",()=>{
  const results=buildGrowth([row("Jardim",{imagem_url:null}),row("Jardim",{preco_entrada:"10 €"})],[]);
  expect(results.find(r=>r.municipality==="Silves")).toMatchObject({freePhoto:0,needsPhoto:1});
 });
 it("normalizes district aliases and keeps homonyms separate",()=>{
  expect(municipalityKey("Açores","Calheta")).toBe(municipalityKey("acores","Calheta (São Jorge)"));
  expect(municipalityKey("Madeira","Calheta")).not.toBe(municipalityKey("acores","Calheta"));
  expect(parseGrowthFilter(growthFilter("acores","Calheta (São Jorge)"))).toEqual({district:"acores",municipality:"Calheta (São Jorge)"});
 });
});
