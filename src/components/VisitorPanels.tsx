import { getLocalSlug } from "@/lib/place-meta";
import { Link } from "@tanstack/react-router";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useLanguage } from "@/lib/i18n";
import { useVisitor, type SavedPlace } from "@/lib/visitor";
import { getVisitorLevel } from "@/lib/visitor-level";

export function SavedPlaceLink({ place, onNavigate }: { place: SavedPlace; onNavigate?: () => void }) {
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

/** The visitor's passport drawer, mounted once for every page. "O Meu Roteiro" is the /roteiro page. */
export function VisitorPanels() {
  const { lang } = useLanguage();
  const visitor = useVisitor();
  const pt = lang === "pt";
  const close = () => visitor.setPanel(null);
  const level = getVisitorLevel(visitor.visited.length);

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

    </>
  );
}
