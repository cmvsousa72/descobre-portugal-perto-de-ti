import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Award,
  Camera,
  CheckCircle2,
  Compass,
  Globe,
  MapPin,
  QrCode,
  Sparkles,
} from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { getAmbassadorPublicProfile } from "@/lib/afiliados.functions";

export const Route = createFileRoute("/embaixador/$codigo")({
  loader: async ({ params }) => {
    const code = (params.codigo ?? "").trim().toLowerCase();
    if (!code) return { ok: false as const, reason: "not_found" as const };
    return getAmbassadorPublicProfile({ data: { code } });
  },
  head: ({ loaderData }) => {
    const name = loaderData?.ok ? loaderData.ambassador.nome : "Embaixador Portugal365";
    return {
      meta: [
        { title: `${name} — Embaixador Oficial Portugal365` },
        {
          name: "description",
          content: `Conhece os tesouros gratuitos e contribuições locais recomendados por ${name} no guia Portugal365.`,
        },
      ],
    };
  },
  component: AmbassadorPublicPage,
});

function AmbassadorPublicPage() {
  const result = Route.useLoaderData();

  if (!result.ok) {
    return (
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <SiteHeader currentPath="/embaixadores" />
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
          <div className="rounded-full bg-primary/10 p-4 text-primary">
            <Award className="h-8 w-8" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Perfil de Embaixador não encontrado
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Este código de embaixador ainda não existe ou o link está incompleto.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild className="rounded-full">
              <Link to="/">Explorar Portugal365</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-full">
              <Link to="/embaixadores">Programa de Embaixadores</Link>
            </Button>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }
  const { ambassador, approvedCount, goal, unlocked, contributions, code } = result;
  const initials = ambassador.nome
    .split(/\s+/)
    .slice(0, 2)
    .map((part: string) => part[0]?.toUpperCase() ?? "")
    .join("");

  if (!unlocked) {
    return (
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <SiteHeader currentPath="/embaixadores" />
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-4 py-1.5 text-xs font-bold text-amber-800 uppercase">
            <Sparkles className="h-4 w-4" />
            Em Qualificação ({approvedCount}/{goal})
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-foreground sm:text-3xl">
            {ambassador.nome} está a construir o seu Perfil de Embaixador
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            A página pública de Embaixador Oficial Portugal365 desbloqueia automaticamente assim que o membro atinge {goal} contribuições comunitárias aprovadas (fichas gratuitas ou fotografias reais).
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild className="rounded-full">
              <Link to="/">Descobrir Tesouros Grátis</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-full">
              <Link to="/embaixadores">Participar na Comunidade</Link>
            </Button>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/embaixadores" />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <section className="rounded-3xl border border-primary/20 bg-card p-6 shadow-xs sm:p-8">
          <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
            {ambassador.imagemUrl ? (
              <img
                src={ambassador.imagemUrl}
                alt={ambassador.nome}
                className="h-24 w-24 shrink-0 rounded-2xl border-2 border-free/50 object-cover shadow-xs sm:h-28 sm:w-28"
              />
            ) : (
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border-2 border-free/50 bg-primary/10 font-display text-2xl font-bold text-primary sm:h-28 sm:w-28">
                {initials || "PT"}
              </div>
            )}
            <div className="flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-free px-3 py-1 text-xs font-bold text-free-foreground uppercase">
                  <Award className="h-3.5 w-3.5" />
                  Embaixador Oficial Portugal365
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 text-free" />
                  {approvedCount} contribuições verificadas
                </span>
              </div>

              <h1 className="font-display text-2xl font-bold text-primary sm:text-4xl">
                {ambassador.nome}
              </h1>

              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-muted-foreground sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-primary" />
                  {ambassador.localidade}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-4 w-4 text-primary" />
                  {ambassador.pais}
                </span>
              </div>

              {ambassador.bio ? (
                <p className="pt-1 text-sm leading-relaxed text-foreground/85">
                  {ambassador.bio}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-5">
            <p className="text-xs text-muted-foreground">
              Explora o guia gratuito recomendado por <strong>{ambassador.nome}</strong> ou cria o teu QR Code pessoal.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Button asChild variant="free" size="sm" className="gap-1.5 rounded-full font-bold">
                <Link to="/" search={{ ref: code }}>
                  <Compass className="h-4 w-4" />
                  Explorar Tesouros Grátis
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="gap-1.5 rounded-full">
                <Link to="/aderir">
                  <QrCode className="h-4 w-4" />
                  Gerar QR Grátis
                </Link>
              </Button>
            </div>
          </div>
        </section>
        <section className="mt-10 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              Tesouros & Fotos Partilhados na Comunidade
            </h2>
            <span className="text-xs font-semibold text-muted-foreground">
              {contributions.length} {contributions.length === 1 ? "registo" : "registos"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {contributions.map((item) => (
              <article
                key={item.slug || item.titulo}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs"
              >
                {item.imagemUrl ? (
                  <img
                    src={item.imagemUrl}
                    alt={item.titulo}
                    className="h-44 w-full object-cover"
                    loading="lazy"
                  />
                ) : null}
                <div className="space-y-2 p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      <MapPin className="h-3.5 w-3.5" />
                      {item.localidade}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-free-soft px-2.5 py-0.5 font-semibold text-free">
                      {item.tipo === "afiliado_foto" ? (
                        <>
                          <Camera className="h-3 w-3" /> Foto Real
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3 w-3" /> Local Grátis
                        </>
                      )}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-foreground sm:text-lg">
                    {item.titulo}
                  </h3>
                  {item.descricao ? (
                    <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      {item.descricao}
                    </p>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

