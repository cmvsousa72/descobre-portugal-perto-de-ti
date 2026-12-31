import { ArrowRight, Award, Handshake, Landmark, Store } from "lucide-react";
import footerQr from "@/assets/footer-qr.png";
import participationPhotos from "@/assets/participation-photos.webp";
import { cmsActionConfig, type SiteLayout } from "@/lib/cms-home";
import type { Language } from "@/lib/i18n";

/** Five independent programme links. The photos are illustrative, never inventory photos. */
export function HomeParticipation({site,lang}:{site?:SiteLayout|undefined;lang:Language}) {
  const pt=lang==="pt";
  const qr=cmsActionConfig(site,"footerQr",lang,pt?"QR Grátis":"Free QR","/kit-qr");
  const affiliate=cmsActionConfig(site,"footerAffiliates",lang,pt?"Afiliados":"Affiliates","/afiliados");
  const ambassador=cmsActionConfig(site,"footerAmbassadors",lang,pt?"Embaixadores":"Ambassadors","/afiliados");
  const commerce=cmsActionConfig(site,"footerCommerce",lang,pt?"Gastronomia e Comércio Local":"Food & local businesses","/empresas");
  const municipal=cmsActionConfig(site,"footerMunicipalities",lang,pt?"Municípios":"Municipalities","/municipios");
  const cards=[
    {key:"affiliates",action:affiliate,icon:Handshake,position:"0% 0%",tone:"#07374c",accent:"#f8ce35",text:pt?"Promove Portugal e gera rendimento.":"Promote Portugal and earn income."},
    {key:"ambassadors",action:{...ambassador,href:ambassador.href==="/afiliados"?"/afiliados?modo=embaixador":ambassador.href},icon:Award,position:"100% 0%",tone:"#245820",accent:"#f8ce35",text:pt?"Partilha as tuas raízes e dá a conhecer Portugal.":"Share your roots and help others discover Portugal."},
    {key:"commerce",action:commerce,icon:Store,position:"0% 100%",tone:"#f4e3bf",accent:"#123b33",text:pt?"Valoriza os sabores e os negócios locais.":"Showcase local flavours and businesses.",light:true},
    {key:"municipalities",action:municipal,icon:Landmark,position:"100% 100%",tone:"#d6e8ed",accent:"#07374c",text:pt?"Valoriza o teu território.":"Showcase your region.",light:true},
  ];
  return <section className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5" aria-label={pt?"Participar no Portugal365":"Join Portugal365"} data-testid="participation-cards">
    {qr.visible&&<a href={qr.href} className="group relative flex min-h-[140px] items-center gap-3 overflow-hidden rounded-xl border border-[#d1e4e6] bg-[#d6e9f1] p-3 text-[#0b2939] shadow-xs transition hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring">
      <img src={footerQr} alt={pt?"QR para criar um QR Grátis":"QR to create a free QR"} width={76} height={76} loading="lazy" className="h-[76px] w-[76px] shrink-0 rounded-lg bg-white p-1"/>
      <div className="min-w-0"><h3 className="font-display text-lg font-bold leading-tight">{qr.label}</h3><p className="mt-1 text-xs leading-snug">{pt?"Descobre e partilha Portugal ainda mais facilmente.":"Discover and share Portugal more easily."}</p><span className="mt-2 inline-flex items-center gap-1 text-xs font-bold">{pt?"Criar QR":"Create QR"}<ArrowRight className="h-3.5 w-3.5"/></span></div>
    </a>}
    {cards.filter(c=>c.action.visible).map(c=><a key={c.key} href={c.action.href} style={{backgroundColor:c.tone,color:c.light?"#102c35":"white"}} className="group relative isolate flex min-h-[140px] min-w-0 flex-col overflow-hidden rounded-xl border border-black/5 p-3 shadow-xs transition hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring">
      <span aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 w-[53%]" style={{backgroundImage:`url(${participationPhotos})`,backgroundSize:"200% 200%",backgroundPosition:c.position}}/>
      <span aria-hidden="true" className="absolute inset-0 -z-10" style={{background:`linear-gradient(90deg,${c.tone} 0%,${c.tone} 42%,${c.tone}ed 57%,${c.tone}18 83%,transparent 100%)`}}/>
      <c.icon className="mb-1 h-6 w-6" style={{color:c.accent}} strokeWidth={1.8} aria-hidden="true"/>
      <div className="max-w-[76%]"><h3 className="font-display text-lg font-bold leading-[1.05]">{c.action.label}</h3><p className="mt-1 text-xs font-medium leading-snug">{c.text}</p></div>
      <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{backgroundColor:c.accent,color:c.light?"white":"#142614"}}>{pt?"Saber mais":"Learn more"}<ArrowRight className="h-3 w-3"/></span>
    </a>)}
  </section>;
}
