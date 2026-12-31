import { createFileRoute } from "@tanstack/react-router";
import { ParticipationProgram } from "@/components/ParticipationProgram";
import { getAffiliateLoginMode } from "@/lib/afiliados.functions";

export const Route = createFileRoute("/embaixadores")({
  head: () => ({
    meta: [
      {title:"Embaixadores — Portugal365"},
      {name:"description",content:"Partilha as tuas raízes, sugere locais, tradições e fotografias originais. A comunidade Portugal365 é aberta a todos."},
      {property:"og:title",content:"Embaixadores — Portugal365"},
    ],
  }),
  loader:()=>getAffiliateLoginMode().catch(()=>({passwordless:false})),
  component: AmbassadorRoute,
});
function AmbassadorRoute(){
  return <ParticipationProgram isAmbassador passwordless={Route.useLoaderData()?.passwordless===true}/>;
}
