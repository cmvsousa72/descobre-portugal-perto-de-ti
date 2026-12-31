import { useState } from "react";
import { BUSINESS_PLANS, BILLING_PERIODS } from "@/lib/empresas";
import { calculateAffiliateSimulation, EMPTY_AFFILIATE_SIMULATION, normalizeSimulationCount, type AffiliateSimulationCounts } from "@/lib/affiliate-commission";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
const money=(value:number)=>new Intl.NumberFormat("pt-PT",{style:"currency",currency:"EUR"}).format(value);
export function AffiliateIncomeSimulator(){
 const [counts,setCounts]=useState<AffiliateSimulationCounts>({...EMPTY_AFFILIATE_SIMULATION,comercio_local:{anual:4,semestral:0},operador_turistico:{anual:2,semestral:0}});
 const [net,setNet]=useState("");
 const netValue=net.trim()===""?undefined:Number(net.replace(",","."));
 const result=calculateAffiliateSimulation(counts,netValue);
 const badNet=netValue!==undefined&&!result.hasNet;
 return <div className="space-y-4 rounded-xl border border-border bg-card p-5">
   <div className="flex items-center justify-between gap-2"><h3 className="font-display text-lg font-bold">Simulador de Rendimento</h3><Button size="sm" variant="ghost" onClick={()=>{setCounts(EMPTY_AFFILIATE_SIMULATION);setNet("");}}>Limpar</Button></div>
   <p className="text-xs text-muted-foreground">Indica o número de novas subscrições pagas que estimas angariar.</p>
   <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-2 gap-y-3 text-sm">
     <span className="font-semibold">Plano</span><span className="text-center text-xs font-semibold">Anual</span><span className="text-center text-xs font-semibold">Semestral</span>
     {BUSINESS_PLANS.map(plan=><div key={plan.id} className="contents"><p className="font-medium text-sm break-words leading-tight">{plan.name.pt}</p>{BILLING_PERIODS.map(period=><label key={period} className="min-w-0 space-y-1 text-center"><span className="block text-xs text-muted-foreground whitespace-nowrap">{plan.prices[period].total} €</span><Input type="number" min={0} max={999} step={1} aria-label={`${plan.name.pt} — ${period}`} className="w-full text-center tabular-nums" value={counts[plan.id][period]} onChange={e=>setCounts(prev=>({...prev,[plan.id]:{...prev[plan.id],[period]:normalizeSimulationCount(Number(e.target.value))}}))}/></label>)}</div>)}
   </div>
   <details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Ajustar ao valor líquido recebido (opcional)</summary><label className="mt-2 block text-xs text-muted-foreground">Base líquida total em euros<Input inputMode="decimal" value={net} aria-invalid={badNet} onChange={e=>setNet(e.target.value)} placeholder="Se não conheces, deixa em branco" className="mt-1"/></label>{badNet&&<p role="alert" className="text-xs text-destructive mt-1">Indica um valor entre 0 € e {money(result.gross)}.</p>}</details>
   <div className="rounded-xl bg-primary/10 p-4" aria-live="polite"><div className="flex justify-between gap-2 text-sm"><span>Adesões simuladas</span><strong>{result.count}</strong></div><div className="mt-1 flex justify-between gap-2 text-sm"><span>Valor dos planos</span><strong>{money(result.gross)}</strong></div><div className="mt-1 flex justify-between gap-2 text-sm"><span>Patamar final</span><strong>{Math.round(result.rate*100)}%</strong></div>{result.hasNet&&<div className="mt-1 flex justify-between text-sm"><span>Base líquida indicada</span><strong>{money(result.base)}</strong></div>}<div className="mt-4 border-t border-primary/15 pt-3 text-center"><p className="text-xs font-semibold uppercase text-muted-foreground">Comissão estimada {result.hasNet?"(base líquida)":"(antes de ajustes do valor líquido)"}</p><p data-testid="affiliate-income-estimate" className="mt-1 font-display text-3xl font-bold text-primary">{badNet?"—":money(result.estimated)}</p></div></div>
   <p className="text-xs text-muted-foreground">Aplica o patamar atingido ao conjunto simulado (10%, 15% ou 20%). Não recalcula comissões já liquidadas nem garante rendimentos. O valor final depende das subscrições efetivamente pagas e do valor líquido confirmado.</p>
 </div>
}
