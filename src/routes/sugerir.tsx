import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SuggestPlaceForm } from "@/components/SuggestPlaceForm";
import { useLanguage } from "@/lib/i18n";
import { SITE_URL } from "@/lib/plan-generator";

const URL = `${SITE_URL.replace(/\/$/, "")}/sugerir`;
const TITLE = "Sugerir um Local | Portugal365";
const DESCRIPTION =
  "Conheces um miradouro, jardim, museu ou passeio que falta no Portugal365? Sugere o local em menos de um minuto: a equipa confirma e publica.";

export const Route = createFileRoute("/sugerir")({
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
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/locais" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="font-display text-3xl leading-tight font-bold text-foreground sm:text-4xl">
          {pt ? "Sugerir um Local" : "Suggest a Place"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
          {pt
            ? "Conheces um sítio que falta no guia? Diz-nos qual é e onde fica. Demora menos de um minuto."
            : "Know a place missing from the guide? Tell us what it is and where. It takes less than a minute."}
        </p>
        <div className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8">
          <SuggestPlaceForm />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
