import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Compass, Link2, MessageCircle, Minus, Navigation, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PlanGenerator } from "@/components/PlanGenerator";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { SavedPlaceLink } from "@/components/VisitorPanels";
import { useLanguage } from "@/lib/i18n";
import { SITE_URL } from "@/lib/plan-generator";
import {
  buildStopsRouteUrl,
  countDays,
  dayLengthKm,
  dayOf,
  decodeRoteiro,
  encodeRoteiro,
  groupByDay,
  MAX_DAYS,
  mergeLastDay,
  moveStop,
  setStopDay,
  splitByProximity,
  type SavedPlace,
} from "@/lib/roteiro";
import { useVisitor } from "@/lib/visitor";

const URL = `${SITE_URL.replace(/\/$/, "")}/roteiro`;
const TITLE = "O Meu Roteiro: organiza a visita por dias | Portugal365";
const DESCRIPTION =
  "Junta os locais que queres visitar, organiza-os por dias ou por proximidade e partilha o roteiro com um link.";

export const Route = createFileRoute("/roteiro")({
  // `r` carries a shared itinerary.
  validateSearch: (search): { r?: string } => {
    const value = search["r"];
    return typeof value === "string" && value ? { r: value } : {};
  },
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
  component: RoteiroPage,
});

function formatKm(km: number, pt: boolean): string {
  const value = km < 10 ? km.toFixed(1) : km.toFixed(0);
  return `${pt ? value.replace(".", ",") : value} km`;
}

function DayHeader({ day, stops, pt }: { day: number; stops: readonly SavedPlace[]; pt: boolean }) {
  const route = buildStopsRouteUrl(stops);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
      <h2 className="font-display text-xl font-bold text-foreground">
        {pt ? "Dia" : "Day"} {day}
        <span className="ml-2 font-sans text-xs font-medium text-muted-foreground">
          {stops.length} {pt ? (stops.length === 1 ? "paragem" : "paragens") : stops.length === 1 ? "stop" : "stops"}
          {stops.length > 1 ? ` · ${formatKm(dayLengthKm(stops), pt)} ${pt ? "em linha reta" : "as the crow flies"}` : ""}
        </span>
      </h2>
      {route ? (
        <a
          href={route}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
          {pt ? `Rota do dia ${day} no Google Maps` : `Day ${day} route on Google Maps`}
        </a>
      ) : null}
    </div>
  );
}

function StopNumber({ value }: { value: number }) {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
      {value}
    </span>
  );
}

function SharedRoteiro({ stops }: { stops: SavedPlace[] }) {
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const visitor = useVisitor();
  const navigate = useNavigate();
  const groups = groupByDay(stops);
  const hasOwn = visitor.ready && visitor.itinerary.length > 0;

  const save = () => {
    visitor.replaceItinerary(stops);
    toast.success(pt ? "Roteiro guardado neste dispositivo." : "Itinerary saved on this device.");
    void navigate({ to: "/roteiro", search: {} });
  };

  return (
    <>
      <h1 className="font-display text-3xl leading-tight font-bold text-foreground sm:text-4xl">
        {pt ? "Roteiro partilhado" : "Shared itinerary"}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground sm:text-base">
        {pt
          ? `Alguém partilhou contigo um roteiro de ${stops.length} ${stops.length === 1 ? "paragem" : "paragens"} em ${groups.length} ${groups.length === 1 ? "dia" : "dias"}.`
          : `Someone shared an itinerary of ${stops.length} ${stops.length === 1 ? "stop" : "stops"} over ${groups.length} ${groups.length === 1 ? "day" : "days"}.`}
      </p>
      <div className="mt-5 flex flex-wrap gap-2.5">
        <Button type="button" onClick={save} disabled={!visitor.ready} className="h-11 rounded-full px-6">
          {hasOwn
            ? pt
              ? "Substituir o meu roteiro por este"
              : "Replace my itinerary with this one"
            : pt
              ? "Guardar no Meu Roteiro"
              : "Save to My Itinerary"}
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-full px-6">
          <Link to="/roteiro" search={{}}>
            {pt ? "Ver o meu roteiro" : "See my itinerary"}
          </Link>
        </Button>
      </div>
      <div className="mt-8 space-y-8">
        {groups.map((group, index) => (
          <section key={index} className="space-y-3">
            <DayHeader day={index + 1} stops={group} pt={pt} />
            <ol className="space-y-2">
              {group.map((stop, position) => (
                <li key={stop.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                  <StopNumber value={position + 1} />
                  <SavedPlaceLink place={stop} />
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}

function OwnRoteiro() {
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const visitor = useVisitor();
  const stops = visitor.itinerary;
  const [wantedDays, setWantedDays] = useState(1);
  const days = Math.min(Math.max(wantedDays, countDays(stops)), MAX_DAYS);
  const groups = groupByDay(stops, days);

  const shareUrl = () => `${window.location.origin}/roteiro?r=${encodeRoteiro(stops)}`;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl());
      toast.success(pt ? "Link do roteiro copiado." : "Itinerary link copied.");
    } catch {
      toast.error(pt ? "Não foi possível copiar o link." : "Could not copy the link.");
    }
  };
  const shareWhatsapp = () => {
    const text = `${pt ? "O meu roteiro no Portugal365" : "My Portugal365 itinerary"}: ${shareUrl()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const removeDay = () => {
    visitor.replaceItinerary(mergeLastDay(stops, days));
    setWantedDays(days - 1);
  };
  const arrangeByProximity = () => {
    visitor.replaceItinerary(splitByProximity(stops, days));
    toast.success(
      pt
        ? days > 1
          ? `Locais próximos agrupados em ${days} dias.`
          : "Paragens ordenadas da mais próxima para a mais distante."
        : days > 1
          ? `Nearby places grouped into ${days} days.`
          : "Stops ordered nearest first.",
    );
  };

  return (
    <>
      <h1 className="font-display text-3xl leading-tight font-bold text-foreground sm:text-4xl">
        {pt ? "O Meu Roteiro" : "My Itinerary"}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground sm:text-base">
        {pt
          ? "Guardado apenas neste dispositivo. Organiza os locais por dias ou por proximidade e partilha o plano com um link."
          : "Saved on this device only. Arrange the places by day or by proximity and share the plan with a link."}
      </p>

      <div className="mt-5">
        <PlanGenerator onNavigate={() => undefined} />
      </div>

      {!visitor.ready ? (
        <div className="mt-6 h-32 animate-pulse rounded-2xl bg-muted" aria-hidden="true" />
      ) : stops.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-card p-6 text-center">
          <p className="text-sm text-muted-foreground">
            {pt
              ? "Ainda não guardaste nenhum local. Usa “Adicionar ao Meu Roteiro” num local, ou gera um plano à medida."
              : "No places saved yet. Use “Add to My Itinerary” on a place, or build a tailored plan."}
          </p>
          <Button asChild className="mt-4 rounded-full px-6">
            <Link to="/">{pt ? "Descobrir locais" : "Discover places"}</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-sand/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div role="group" aria-label={pt ? "Número de dias" : "Number of days"} className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">{pt ? "Organizar por dias" : "Arrange by days"}</span>
              <button
                type="button"
                onClick={removeDay}
                disabled={days <= 1}
                aria-label={pt ? "Menos um dia" : "One day less"}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card hover:border-primary/50 disabled:cursor-default disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <output className="min-w-16 text-center text-sm font-bold text-foreground tabular-nums">
                {days} {pt ? (days === 1 ? "dia" : "dias") : days === 1 ? "day" : "days"}
              </output>
              <button
                type="button"
                onClick={() => setWantedDays(days + 1)}
                disabled={days >= MAX_DAYS}
                aria-label={pt ? "Mais um dia" : "One more day"}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card hover:border-primary/50 disabled:cursor-default disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <Button type="button" variant="outline" onClick={arrangeByProximity} disabled={stops.length < 2} className="h-10 rounded-full px-5">
              <Compass className="h-4 w-4" aria-hidden="true" />
              {pt ? "Organizar por proximidade" : "Arrange by proximity"}
            </Button>
          </div>

          <div className="mt-6 space-y-8">
            {groups.map((group, index) => (
              <section key={index} aria-label={`${pt ? "Dia" : "Day"} ${index + 1}`} className="space-y-3">
                <DayHeader day={index + 1} stops={group} pt={pt} />
                {group.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                    {pt ? "Dia vazio. Escolhe este dia numa paragem para a mover para aqui." : "Empty day. Pick this day on a stop to move it here."}
                  </p>
                ) : (
                  <ol className="space-y-2">
                    {group.map((stop, position) => (
                      <li key={stop.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
                        <StopNumber value={position + 1} />
                        <SavedPlaceLink place={stop} />
                        <div className="flex shrink-0 items-center gap-1">
                          <select
                            aria-label={`${pt ? "Dia de" : "Day of"} ${stop.name}`}
                            value={dayOf(stop)}
                            onChange={(event) => visitor.replaceItinerary(setStopDay(stops, stop.id, Number(event.target.value)))}
                            className="h-9 cursor-pointer rounded-full border border-border bg-background px-2 text-xs font-semibold text-foreground"
                          >
                            {groups.map((_, option) => (
                              <option key={option} value={option + 1}>
                                {pt ? "Dia" : "Day"} {option + 1}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={position === 0}
                            onClick={() => visitor.replaceItinerary(moveStop(stops, stop.id, -1))}
                            aria-label={`${pt ? "Subir" : "Move up"} ${stop.name}`}
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full hover:bg-muted disabled:cursor-default disabled:opacity-30"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={position === group.length - 1}
                            onClick={() => visitor.replaceItinerary(moveStop(stops, stop.id, 1))}
                            aria-label={`${pt ? "Descer" : "Move down"} ${stop.name}`}
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full hover:bg-muted disabled:cursor-default disabled:opacity-30"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => visitor.removeFromItinerary(stop.id)}
                            aria-label={`${pt ? "Remover" : "Remove"} ${stop.name}`}
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            ))}
          </div>

          <div className="mt-8 flex flex-col gap-2.5 border-t border-border pt-6 sm:flex-row sm:flex-wrap">
            <Button type="button" onClick={copyLink} className="h-12 rounded-xl px-6">
              <Link2 className="h-4 w-4" aria-hidden="true" />
              {pt ? "Copiar link do roteiro" : "Copy itinerary link"}
            </Button>
            <Button type="button" variant="whatsapp" onClick={shareWhatsapp} className="h-12 rounded-xl px-6">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {pt ? "Partilhar no WhatsApp" : "Share on WhatsApp"}
            </Button>
            <Button type="button" variant="ghost" onClick={visitor.clearItinerary} className="h-12 rounded-xl sm:ml-auto">
              {pt ? "Limpar roteiro" : "Clear itinerary"}
            </Button>
          </div>
        </>
      )}
    </>
  );
}

function RoteiroPage() {
  const { r } = Route.useSearch();
  const { lang } = useLanguage();
  const shared = r ? decodeRoteiro(r) : null;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/locais" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {r && !shared ? (
          <p role="alert" className="mb-6 rounded-xl border border-border bg-sand p-4 text-sm text-foreground">
            {lang === "pt"
              ? "Este link de roteiro não é válido. Em baixo está o teu próprio roteiro."
              : "This itinerary link is not valid. Your own itinerary is below."}
          </p>
        ) : null}
        {shared ? <SharedRoteiro stops={shared} /> : <OwnRoteiro />}
      </main>
      <SiteFooter />
    </div>
  );
}
