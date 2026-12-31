import { createFileRoute } from "@tanstack/react-router";
import { ParticipationProgram } from "@/components/ParticipationProgram";
import { getAffiliateLoginMode } from "@/lib/afiliados.functions";

export const Route = createFileRoute("/afiliados")({
  validateSearch: (search:Record<string,unknown>):{modo?:"embaixador"}=>search["modo"]==="embaixador"?{modo:"embaixador"}:{},
  head: () => ({
    meta: [
      {title:"Afiliados — Portugal365"},
      {name:"description",content:"Promove Portugal e gera rendimentos através de recomendações a negócios locais, em part-time ou full-time."},
      {property:"og:title",content:"Afiliados — Portugal365"},
    ],
  }),
  loader:()=>getAffiliateLoginMode().catch(()=>({passwordless:false})),
  component: AffiliateRoute,
});
function AffiliateRoute(){
  // Retain legacy emailed access links (including their one-time fragment).
  const isAmbassador=Route.useSearch().modo==="embaixador";
  return <ParticipationProgram key={isAmbassador?"embaixador":"afiliado"} isAmbassador={isAmbassador} passwordless={Route.useLoaderData()?.passwordless===true}/>;
}
