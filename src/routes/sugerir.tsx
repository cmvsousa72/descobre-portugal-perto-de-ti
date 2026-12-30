import { createFileRoute, Link } from "@tanstack/react-router";
import { resolveDiscoveryArea } from "@/lib/discovery-context";
import { Award, ArrowRight } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SuggestPlaceForm } from "@/components/SuggestPlaceForm";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n";
import { SITE_URL } from "@/lib/plan-generator";

const URL = `${SITE_URL.replace(/\/$/, "")}/sugerir`;
const TITLE = "Sugerir um Local | Portugal365";
const DESCRIPTION =
  "Conheces um miradouro, jardim, museu ou passeio que falta no Portugal365? Sugere o local em menos de um minuto: a equipa confirma e publica.";

export const Route = createFileRoute("/sugerir")({
  validateSearch: (search:Record<string,unknown>):{concelho?:string;distrito?:string}=>({...(typeof search["concelho"]==="string"?{concelho:search["concelho"]}:{}),...(typeof search["distrito"]==="string"?{distrito:search["distrito"]}:{})}),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  component: SugerirPage,
});

function SugerirPage() {
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const search=Route.useSearch();
  const area=resolveDiscoveryArea(search.concelho,search.distrito);
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/locais" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="font-display text-3xl leading-tight font-bold text-foreground sm:text-4xl">
          {pt ? "Sugerir um local · Embaixadores" : "Suggest a Place · Ambassadors"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
          {pt
            ? "Conheces um sítio que falta no guia? Diz-nos qual é e onde fica. Demora menos de um minuto."
            : "Know a place missing from the guide? Tell us what it is and where. It takes less than a minute."}
        </p>

        <div className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8">
          <SuggestPlaceForm key={area?.municipality??"any"} municipality={area?.municipality??""}/>
        </div>

        <aside className="mt-8 rounded-2xl border border-primary/25 bg-gradient-to-br from-white via-[#FAF7F0] to-free/5 p-6 shadow-xs">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-free/15 px-3 py-1 text-xs font-bold text-free uppercase">
            <Award className="h-3.5 w-3.5" />
            {pt ? "Comunidade Portugal365" : "Portugal365 Community"}
          </div>
          <h2 className="mt-3 font-display text-xl font-bold text-foreground">
            {pt
              ? "Gostas de partilhar os tesouros da tua terra?"
              : "Love sharing the hidden treasures of your region?"}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {pt
              ? "Ativa gratuitamente o teu perfil comunitário: ao submeteres 5 locais gratuitos ou fotos reais aprovados pela curadoria, conquistas a tua Página Pública de Embaixador Portugal365 com foto, nome, país e selo oficial."
              : "Activate your free community profile: submit 5 approved free spots or real photos and unlock your official Portugal365 Ambassador page with your photo, name and country."}
          </p>
          <div className="mt-4">
            <Button asChild variant="outline" size="sm" className="gap-1.5 rounded-full border-primary/40 font-bold text-primary">
              <a href="/afiliados?modo=embaixador#aderir">
                <span>{pt ? "Ativar o Meu Perfil de Embaixador" : "Activate My Ambassador Profile"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        </aside>
      </main>
      <SiteFooter />
    </div>
  );
}
