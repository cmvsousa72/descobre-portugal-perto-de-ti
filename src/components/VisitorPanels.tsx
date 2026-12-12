import { getLocalSlug } from "@/lib/place-meta";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, MessageCircle, Trash2 } from "lucide-react";
import { PlanGenerator } from "@/components/PlanGenerator";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useLanguage } from "@/lib/i18n";
import { useVisitor, type SavedPlace } from "@/lib/visitor";
import { getVisitorLevel } from "@/lib/visitor-level";

const SITE_URL = "https://portugal365.pt/";

function SavedPlaceLink({ place, onNavigate }: { place: SavedPlace; onNavigate: () => void }) {
  const className = "min-w-0 flex-1 text-left";
  const body = (
    <>
      <span className="block truncate text-sm font-semibold text-foreground">{place.name}</span>
      <span className="block truncate text-xs text-muted-foreground">{place.municipality}</span>
    </>
  );
  return place.id.startsWith("empresa:") ? (
    <Link to="/empresas/$slug" params={{ slug: place.id.replace("empresa:", "") }} onClick={onNavigate} className={className}>
      {body}
    </Link>
  ) : getLocalSlug(place.id) ? (
    <Link to="/local/$slug" params={{ slug: getLocalSlug(place.id) ?? "" }} onClick={onNavigate} className={className}>
      {body}
    </Link>
  ) : (
    <Link to="/locais/$placeId" params={{ placeId: place.id }} onClick={onNavigate} className={className}>
      {body}
    </Link>
  );
}

/** The visitor's passport and "O Meu Roteiro" drawer, mounted once for every page. */
export function VisitorPanels() {
  const { lang } = useLanguage();
  const visitor = useVisitor();
  const pt = lang === "pt";
  const close = () => visitor.setPanel(null);
  const level = getVisitorLevel(visitor.visited.length);

  const shareText = [
    pt ? "O meu roteiro no Portugal365:" : "My Portugal365 itinerary:",
    ...visitor.itinerary.map(
      (place, index) =>
        `${index + 1}. ${place.name} (${place.municipality}) — https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`,
    ),
    `${pt ? "Descobre mais em" : "Discover more at"} ${SITE_URL}`,
  ].join("\n");

  return (
    <>
      <Sheet open={visitor.panel === "passport"} onOpenChange={(open) => (open ? undefined : close())}>
        <SheetContent className="flex w-full flex-col gap-4 overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">{pt ? "O Meu Passaporte" : "My Passport"}</SheetTitle>
            <SheetDescription>
              {pt
                ? "Guardado apenas neste dispositivo. Marca “Estive Aqui” nos locais que visitaste."
                : "Saved on this device only. Tap “I've Been Here” on the places you visited."}
            </SheetDescription>
          </SheetHeader>
          <div className="rounded-xl border border-border bg-sand p-4">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{pt ? "Nível" : "Level"}</p>
            <p className="font-display text-xl font-bold text-primary">{level.label[lang]}</p>
            <p className="mt-1 text-sm text-foreground/80">
              {visitor.visited.length} {pt ? (visitor.visited.length === 1 ? "visita" : "visitas") : visitor.visited.length === 1 ? "visit" : "visits"}
              {level.nextAt !== null
                ? pt
                  ? ` • faltam ${level.nextAt - visitor.visited.length} para o próximo nível`
                  : ` • ${level.nextAt - visitor.visited.length} to the next level`
                : ""}
            </p>
          </div>
          {visitor.visited.length === 0 ? (
            <p className="text-sm text-muted-foreground">{pt ? "Ainda não marcaste nenhum local." : "No places marked yet."}</p>
          ) : (
            <ul className="space-y-2">
              {visitor.visited.map((place) => (
                <li key={place.id} className="flex items-center gap-2 rounded-xl border border-border bg-card p-3">
                  <span className="text-free" aria-hidden="true">✓</span>
                  <SavedPlaceLink place={place} onNavigate={close} />
                </li>
              ))}
            </ul>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={visitor.panel === "itinerary"} onOpenChange={(open) => (open ? undefined : close())}>
        <SheetContent className="flex w-full flex-col gap-4 overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">{pt ? "O Meu Roteiro" : "My Itinerary"}</SheetTitle>
            <SheetDescription>
              {pt ? "A tua lista do dia. Reordena e partilha o plano." : "Your list for the day. Reorder and share the plan."}
            </SheetDescription>
          </SheetHeader>
          <PlanGenerator onNavigate={close} />
          {visitor.itinerary.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {pt
                ? "Usa “Adicionar ao Meu Roteiro” num local, ou gera um plano à medida, para começar."
                : "Use “Add to My Itinerary” on a place, or build a tailored plan, to start."}
            </p>
          ) : (
            <>
              <ol className="space-y-2">
                {visitor.itinerary.map((place, index) => (
                  <li key={place.id} className="flex items-center gap-2 rounded-xl border border-border bg-card p-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {index + 1}
                    </span>
                    <SavedPlaceLink place={place} onNavigate={close} />
                    <button type="button" disabled={index === 0} onClick={() => visitor.moveItinerary(place.id, -1)} aria-label={`${pt ? "Subir" : "Move up"} ${place.name}`} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full hover:bg-muted disabled:cursor-default disabled:opacity-30">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" disabled={index === visitor.itinerary.length - 1} onClick={() => visitor.moveItinerary(place.id, 1)} aria-label={`${pt ? "Descer" : "Move down"} ${place.name}`} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full hover:bg-muted disabled:cursor-default disabled:opacity-30">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => visitor.removeFromItinerary(place.id)} aria-label={`${pt ? "Remover" : "Remove"} ${place.name}`} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-destructive hover:bg-destructive/10">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ol>
              <Button asChild variant="whatsapp" size="lg" className="h-12 shrink-0 rounded-xl">
                <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  {pt ? "Partilhar no WhatsApp" : "Share on WhatsApp"}
                </a>
              </Button>
              <Button type="button" variant="ghost" onClick={visitor.clearItinerary} className="shrink-0">
                {pt ? "Limpar roteiro" : "Clear itinerary"}
              </Button>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
