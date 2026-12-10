import { useServerFn } from "@tanstack/react-start";
import { Check, ListPlus, MapPinCheck, ThumbsUp } from "lucide-react";
import { useState } from "react";
import type { Place } from "@/data/place-types";
import { useLanguage } from "@/lib/i18n";
import { recommendPlace } from "@/lib/inventory.functions";
import type { RecommendationCount } from "@/lib/recomendacoes";
import { useVisitor } from "@/lib/visitor";
import { RECOMMENDATION_SEALS, type SealId } from "@/lib/visitor-level";

interface PlaceActionsProps {
  place: Place;
  count?: RecommendationCount | undefined;
}

const pill =
  "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer";

/** "👍 18 recomendações" plus the most voted seal. Positive only: no stars, no comments. */
export function RecommendationSummary({ place, count }: PlaceActionsProps) {
  const { lang } = useLanguage();
  const visitor = useVisitor();
  const total = (count?.total ?? 0) + (visitor.sessionRecommended.has(place.id) ? 1 : 0);
  if (total <= 0) return null;
  const sealId = count?.seal ?? visitor.recommended[place.id] ?? null;
  const seal = RECOMMENDATION_SEALS.find((item) => item.id === sealId);
  const word =
    lang === "pt" ? (total === 1 ? "recomendação" : "recomendações") : total === 1 ? "recommendation" : "recommendations";
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-free">
      <span>
        👍 {total} {word}
      </span>
      {seal ? (
        <span className="rounded-full bg-free-soft px-2 py-0.5 text-[11px] text-foreground/85">
          {seal.emoji} {seal.label[lang]}
        </span>
      ) : null}
    </p>
  );
}

export function PlaceActions({ place }: PlaceActionsProps) {
  const { lang } = useLanguage();
  const visitor = useVisitor();
  const recommend = useServerFn(recommendPlace);
  const [choosing, setChoosing] = useState(false);
  const visited = visitor.ready && visitor.hasVisited(place.id);
  const inItinerary = visitor.ready && visitor.inItinerary(place.id);
  const recommended = visitor.ready && place.id in visitor.recommended;
  const pt = lang === "pt";

  const sendRecommendation = (seal: SealId | null) => {
    visitor.markRecommended(place.id, seal);
    setChoosing(false);
    // The visitor's own mark is kept even if the shared counter cannot be reached.
    void recommend({ data: { placeId: place.id, seal } }).catch(() => undefined);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={visited}
          onClick={() => visitor.toggleVisited(place)}
          className={`${pill} ${
            visited
              ? "border-free bg-free text-free-foreground"
              : "border-free/40 bg-free-soft text-free hover:bg-free/15"
          }`}
        >
          {visited ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <MapPinCheck className="h-3.5 w-3.5" aria-hidden="true" />}
          {pt ? "Estive Aqui" : "I've Been Here"}
        </button>

        {visited ? (
          <button
            type="button"
            disabled={recommended}
            aria-expanded={choosing}
            onClick={() => setChoosing((open) => !open)}
            className={`${pill} ${
              recommended
                ? "cursor-default border-border bg-muted text-muted-foreground"
                : "border-primary/30 bg-card text-primary hover:bg-accent"
            }`}
          >
            <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
            {recommended ? (pt ? "Recomendado" : "Recommended") : pt ? "Recomendar" : "Recommend"}
          </button>
        ) : null}

        <button
          type="button"
          aria-pressed={inItinerary}
          onClick={() => visitor.toggleItinerary(place)}
          className={`${pill} ${
            inItinerary
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:border-primary/50"
          }`}
        >
          {inItinerary ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <ListPlus className="h-3.5 w-3.5" aria-hidden="true" />}
          {inItinerary ? (pt ? "No Meu Roteiro" : "In My Itinerary") : pt ? "Adicionar ao Meu Roteiro" : "Add to My Itinerary"}
        </button>
      </div>

      {choosing && !recommended ? (
        <div className="rounded-xl border border-border bg-sand/60 p-2.5">
          <p className="mb-2 text-[11px] font-medium text-muted-foreground">
            {pt ? "Escolhe um selo (opcional):" : "Pick a badge (optional):"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {RECOMMENDATION_SEALS.map((seal) => (
              <button
                key={seal.id}
                type="button"
                onClick={() => sendRecommendation(seal.id)}
                className="h-8 cursor-pointer rounded-full border border-border bg-card px-2.5 text-xs font-medium hover:border-free"
              >
                {seal.emoji} {seal.label[lang]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => sendRecommendation(null)}
              className="h-8 cursor-pointer rounded-full bg-free px-3 text-xs font-semibold text-free-foreground"
            >
              {pt ? "Só recomendar" : "Just recommend"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
