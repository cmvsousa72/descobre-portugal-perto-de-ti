import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Building2, BarChart3, Map, QrCode, CalendarDays, Route as RouteIcon, HeartHandshake } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { areaByKey, areaKey, DISCOVERY_AREAS, municipalityPagePath } from "@/lib/discovery-context";
import { CONTACT_EMAIL } from "@/lib/contact";
import { recordMetric } from "@/lib/pt365-metrics";
import { useLanguage } from "@/lib/i18n";
import heroPortugal from "@/assets/hero-portugal.webp";

export const Route=createFileRoute("/municipios")({
  head:()=>({meta:[{title:"Municípios Portugal365 — Valorizar o território"},{name:"description",content:"Proposta de divulgação digital do território, património gratuito, roteiros e comércio local para municípios portugueses."}]}),
  component:MunicipalitiesPage
});
function MunicipalitiesPage(){
  const {lang}=useLanguage();const pt=lang==="pt";
  const [selected,setSelected]=useState("");
  const area=areaByKey(selected);
  const localUrl=area ? municipalityPagePath(area) : "";
  const subject=pt?"Portugal365 — informação sobre parceria municipal":"Portugal365 — municipal partnership information";
  const mail=`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(area?area.municipality+" — ":"")}`;
  return <div className="flex min-h-screen flex-col bg-background">
    <SiteHeader />
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <section className="grid items-center gap-8 overflow-hidden rounded-3xl border bg-card lg:grid-cols-[1.1fr_1fr]">
        <div className="p-6 sm:p-9">
          <div className="mb-3 inline-flex items-center gap-2 text-sm font-bold text-primary"><Building2 className="h-5 w-5"/>{pt?"Municípios Portugal365":"Portugal365 municipalities"}</div>
          <h1 className="font-display text-4xl font-bold leading-tight sm:text-5xl">{pt?"O teu território merece ser descoberto.":"Your territory deserves to be discovered."}</h1>
          <p className="mt-4 text-muted-foreground">{pt?"Uma proposta de colaboração para tornar o património, a cultura e o comércio tradicional mais próximos de quem vive e visita cada concelho.":"A collaboration proposal making heritage, culture and local commerce more accessible to residents and visitors."}</p>
          <Button asChild className="mt-6 rounded-full"><a href={mail} onClick={()=>recordMetric("municipal_interest",area)}>{pt?"Pedir proposta":"Request proposal"}</a></Button>
        </div>
        <img src={heroPortugal} alt={pt?"Paisagem da costa portuguesa":"Portuguese coast"} className="h-64 w-full object-cover lg:h-full" />
      </section>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {([
          {icon:Map,title:pt?"Guia do concelho":"Municipal guide",text:pt?"Descobertas gratuitas, freguesias, praias, património e natureza.":"Free discoveries, parishes, beaches, heritage and nature."},
          {icon:RouteIcon,title:pt?"Roteiros personalizados":"Personalized routes",text:pt?"Propostas de visita por tempo, interesses e orçamento.":"Visits by time, interests and budget."},
          {icon:QrCode,title:pt?"QR do território":"Territory QR",text:pt?"Cartazes para postos de turismo, espaços e eventos.":"Posters for information offices, venues and events."},
          {icon:CalendarDays,title:pt?"Agenda cultural":"Cultural agenda",text:pt?"Publicação manual de eventos confirmados pela curadoria.":"Manually curated and verified events."},
          {icon:HeartHandshake,title:pt?"Economia local":"Local economy",text:pt?"Valorização das tradições, empresas e produtores locais.":"Promote local traditions, businesses and producers."},
          {icon:BarChart3,title:pt?"Indicadores":"Reporting",text:pt?"Ações agregadas do guia e QR por território, quando a medição estiver ativa.":"Aggregated guide and QR actions per territory, when measurement is enabled."},
        ] as const).map(({icon:Icon,title,text})=><article key={title} className="rounded-2xl border bg-card p-5"><Icon className="mb-3 h-6 w-6 text-primary"/><h2 className="font-display text-xl font-bold">{title}</h2><p className="mt-2 text-sm text-muted-foreground">{text}</p></article>)}
      </section>
      <section className="space-y-4 rounded-2xl border bg-sand p-6">
        <h2 className="font-display text-2xl font-bold">{pt?"Experimenta com o teu concelho":"Try your municipality"}</h2>
        <label className="block max-w-lg space-y-1 text-sm font-semibold">{pt?"Escolher concelho":"Choose municipality"}<select value={selected} onChange={e=>setSelected(e.target.value)} className="block h-11 w-full rounded-md border bg-background px-3"><option value="">{pt?"Selecionar…":"Select…"}</option>{DISCOVERY_AREAS.map(a=><option key={areaKey(a)} value={areaKey(a)}>{a.municipality} · {a.district.replaceAll("_"," ")}</option>)}</select></label>
        <div className="flex flex-wrap gap-2">{area ? <Button asChild variant="outline"><a href={localUrl}>{pt?"Ver descobertas do concelho":"Explore the municipality"}</a></Button> : <Button disabled variant="outline">{pt?"Ver descobertas do concelho":"Explore the municipality"}</Button>}<Button asChild variant="outline"><Link to="/kit-qr" search={area?{local:area.municipality,distrito:area.district,concelho:area.municipality}:{}}>{pt?"Experimentar QR grátis":"Try a free QR"}</Link></Button><Button asChild variant="outline"><a href={area ? "/sugerir?"+new URLSearchParams({concelho:area.municipality,distrito:area.district}) : "/sugerir"}>{pt?"Sugerir um local · Embaixadores":"Suggest a place · Ambassadors"}</a></Button><Button asChild><a href={mail} onClick={()=>recordMetric("municipal_interest",area)}>{pt?"Pedir informações sobre parceria municipal":"Request municipal partnership information"}</a></Button></div>
        <p className="text-xs text-muted-foreground">{pt?"O Portugal365 é um guia independente, aberto à colaboração com municípios e freguesias para valorizar o património, a cultura, o turismo e a economia local. Existem atualmente contactos em análise.":"Portugal365 is an independent guide, open to collaboration with municipalities and parishes to promote heritage, culture, tourism and the local economy. Discussions are currently under consideration."}</p>
      </section>
    </main>
    <SiteFooter/>
  </div>;
}
