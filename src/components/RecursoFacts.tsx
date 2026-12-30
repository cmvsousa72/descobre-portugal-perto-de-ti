import {
  Accessibility,
  Activity,
  Baby,
  BadgeCheck,
  CalendarDays,
  Clock,
  Compass,
  ExternalLink,
  Footprints,
  Globe,
  Landmark,
  MapPin,
  ParkingCircle,
  Phone,
  Repeat,
  Ticket,
  Toilet,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import {
  getRecursoEstadoLabel,
  getRecursoFacts,
  type RecursoFactKey,
  type RecursoTuristicoRow,
} from "@/lib/recursos-turisticos";

const ICONS: Record<RecursoFactKey, LucideIcon> = {
  morada: MapPin,
  horarios: Clock,
  preco: Ticket,
  periodicidade: Repeat,
  dias: CalendarDays,
  extensao: Footprints,
  duracao: Clock,
  dificuldade: Compass,
  acessibilidade: Accessibility,
  carrinhos: Baby,
  wc: Toilet,
  estacionamento: ParkingCircle,
  estado: Activity,
  contactos: Phone,
  website: Globe,
  fonte: Landmark,
};

/** Facts the card already shows elsewhere (badge, metrics row, schedule line). */
const CARD_KEYS: readonly RecursoFactKey[] = [
  "morada",
  "periodicidade",
  "dias",
  "acessibilidade",
  "estacionamento",
  "fonte",
];

interface RecursoFactsProps {
  row: RecursoTuristicoRow;
  variant: "card" | "detail";
}

export function RecursoFacts({ row, variant }: RecursoFactsProps) {
  const { lang } = useLanguage();
  const facts = getRecursoFacts(row, lang);

  if (variant === "card") {
    const cardFacts = facts.filter((fact) => CARD_KEYS.includes(fact.key));
    if (cardFacts.length === 0) return null;
    return (
      <dl className="space-y-1 text-xs leading-relaxed text-muted-foreground" data-testid="recurso-card-facts">
        {cardFacts.map((fact) => {
          const Icon = ICONS[fact.key];
          return (
            <div key={fact.key} className="grid grid-cols-[auto_minmax(0,1fr)] gap-1.5">
              <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="sr-only">{fact.label}</dt>
                <dd className="line-clamp-2 break-words">
                  <span className="font-semibold text-foreground/85">{fact.label}:</span> {fact.value}
                </dd>
              </div>
            </div>
          );
        })}
      </dl>
    );
  }

  const needsNotice = row.estado_funcionamento !== "ativo";
  const updated=row.updated_at?new Date(row.updated_at):null;
  const lastChange=updated&&Number.isFinite(updated.getTime())?updated.toLocaleDateString(lang==="pt"?"pt-PT":"en-GB",{timeZone:"Europe/Lisbon"}):null;

  return (
    <section className="space-y-3" data-testid="recurso-detail-facts">
      <div className="flex flex-wrap items-center gap-2">
        {row.verificado ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-free-soft px-3 py-1 text-xs font-semibold text-free">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === "pt" ? "Informação verificada" : "Verified information"}
          </span>
        ) : null}
        {needsNotice ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paid-soft px-3 py-1 text-xs font-semibold text-paid-foreground">
            <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
            {getRecursoEstadoLabel(row.estado_funcionamento, lang)}
          </span>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">{lastChange?(lang==="pt"?`Registo atualizado em ${lastChange} (não equivale a uma visita de verificação).`:`Record updated on ${lastChange} (not a site visit).`):(lang==="pt"?"Data de atualização não disponível.":"Last update unavailable.")} {lang==="pt"?"Confirma horários e acessibilidade junto da fonte antes de sair.":"Confirm opening hours and accessibility with the source before visiting."}</p>
      <dl className="grid gap-4 rounded-xl bg-sand p-4 text-sm sm:grid-cols-2 sm:p-5">
        {facts.map((fact) => {
          const Icon = ICONS[fact.key];
          return (
            <div key={fact.key} className="flex items-start gap-2.5">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-xs font-semibold text-muted-foreground uppercase">{fact.label}</dt>
                <dd className="mt-0.5 font-medium break-words text-foreground">
                  {fact.href ? (
                    <a
                      href={fact.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <span className="break-all">{fact.value}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  ) : (
                    fact.value
                  )}
                </dd>
              </div>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
