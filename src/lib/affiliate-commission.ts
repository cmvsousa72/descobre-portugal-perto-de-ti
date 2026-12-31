import { BUSINESS_PLANS, BILLING_PERIODS, type BillingPeriod, type EmpresaPlanId } from "@/lib/empresas";
export type AffiliateSimulationCounts = Record<EmpresaPlanId,Record<BillingPeriod,number>>;
export const EMPTY_AFFILIATE_SIMULATION:AffiliateSimulationCounts={comercio_local:{anual:0,semestral:0},operador_turistico:{anual:0,semestral:0},multi_experiencia:{anual:0,semestral:0}};
export function affiliateCommissionRate(count:number):number{return count>=15?0.20:count>=6?0.15:count>0?0.10:0;}
export function normalizeSimulationCount(value:number){return Number.isFinite(value)?Math.min(999,Math.max(0,Math.floor(value))):0;}
/** Final attained tier, estimated on selected subscriptions; does not reprice commissions already paid. */
export function calculateAffiliateSimulation(counts:AffiliateSimulationCounts,netBase?:number){
 let count=0,grossCents=0;
 for(const plan of BUSINESS_PLANS)for(const period of BILLING_PERIODS){const n=normalizeSimulationCount(counts[plan.id]?.[period]??0);count+=n;grossCents+=n*Math.round(plan.prices[period].total*100);}
 const rate=affiliateCommissionRate(count),gross=grossCents/100;
 const hasNet=netBase!==undefined&&Number.isFinite(netBase)&&netBase>=0&&netBase<=gross;
 const baseCents=hasNet?Math.round(netBase!*100):grossCents;
 return {count,gross,rate,base:baseCents/100,estimated:Math.round(baseCents*rate)/100,hasNet};
}
