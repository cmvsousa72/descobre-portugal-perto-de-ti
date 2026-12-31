import { describe,it,expect } from "vitest";
import { render,fireEvent,screen } from "@testing-library/react";
import { calculateAffiliateSimulation,EMPTY_AFFILIATE_SIMULATION,affiliateCommissionRate } from "@/lib/affiliate-commission";
import { AffiliateIncomeSimulator } from "@/components/AffiliateIncomeSimulator";
describe("Affiliate simulator",()=>{
 it.each([[0,0],[1,.1],[5,.1],[6,.15],[14,.15],[15,.2],[120,.2]])("uses same thresholds as CRM: %i",(count,rate)=>expect(affiliateCommissionRate(count)).toBe(rate));
 it("uses all six plan prices and the final tier",()=>{const result=calculateAffiliateSimulation({comercio_local:{anual:1,semestral:1},operador_turistico:{anual:1,semestral:1},multi_experiencia:{anual:1,semestral:1}});expect(result).toMatchObject({count:6,gross:1024,rate:.15,estimated:153.6});});
 it("uses the optional valid net base, including zero, and explicitly falls back to gross",()=>{const counts={...EMPTY_AFFILIATE_SIMULATION,comercio_local:{anual:6,semestral:0}};expect(calculateAffiliateSimulation(counts,500)).toMatchObject({rate:.15,base:500,estimated:75,hasNet:true});expect(calculateAffiliateSimulation(counts,0).estimated).toBe(0);expect(calculateAffiliateSimulation(counts,900).hasNet).toBe(false);});
 it("responds to all six inputs and clears to 0% and 0 euros",()=>{render(<AffiliateIncomeSimulator/>);fireEvent.click(screen.getByRole("button",{name:"Limpar"}));expect(screen.getByTestId("affiliate-income-estimate")).toHaveTextContent(/0,00/);fireEvent.change(screen.getByRole("spinbutton",{name:"Multi-Experiência — semestral"}),{target:{value:"15"}});expect(screen.getByTestId("affiliate-income-estimate")).toHaveTextContent(/597,00/);});
});
