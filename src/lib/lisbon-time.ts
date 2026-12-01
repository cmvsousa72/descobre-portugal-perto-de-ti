import type { DayOfWeek, Place } from "@/data/place-types";
import type { BilingualText } from "@/lib/i18n";

export const LISBON_TIMEZONE = "Europe/Lisbon";

const WEEKDAY_SHORT_TO_INDEX: Record<string, DayOfWeek> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const WEEKDAY_LABELS: Record<DayOfWeek, BilingualText> = {
  0: { pt: "Domingo", en: "Sunday" },
  1: { pt: "Segunda-feira", en: "Monday" },
  2: { pt: "Terça-feira", en: "Tuesday" },
  3: { pt: "Quarta-feira", en: "Wednesday" },
  4: { pt: "Quinta-feira", en: "Thursday" },
  5: { pt: "Sexta-feira", en: "Friday" },
  6: { pt: "Sábado", en: "Saturday" },
};

const WEEKDAY_ABBR: Record<DayOfWeek, BilingualText> = {
  0: { pt: "Dom", en: "Sun" },
  1: { pt: "Seg", en: "Mon" },
  2: { pt: "Ter", en: "Tue" },
  3: { pt: "Qua", en: "Wed" },
  4: { pt: "Qui", en: "Thu" },
  5: { pt: "Sex", en: "Fri" },
  6: { pt: "Sáb", en: "Sat" },
};

export interface LisbonDateInfo {
  dayIndex: DayOfWeek;
  isWeekend: boolean;
  weekdayLabel: BilingualText;
  dateLabel: BilingualText;
  timezone: typeof LISBON_TIMEZONE;
}

export function getLisbonDateInfo(now: Date = new Date()): LisbonDateInfo {
  const shortWeekday = new Intl.DateTimeFormat("en-US", {
    timeZone: LISBON_TIMEZONE,
    weekday: "short",
  }).format(now);

  const dayIndex: DayOfWeek = WEEKDAY_SHORT_TO_INDEX[shortWeekday] ?? 0;

  const ptDate = new Intl.DateTimeFormat("pt-PT", {
    timeZone: LISBON_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);

  const enDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: LISBON_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);

  return {
    dayIndex,
    isWeekend: dayIndex === 0 || dayIndex === 6,
    weekdayLabel: WEEKDAY_LABELS[dayIndex],
    dateLabel: {
      pt: ptDate.charAt(0).toUpperCase() + ptDate.slice(1),
      en: enDate,
    },
    timezone: LISBON_TIMEZONE,
  };
}

export function isPlaceOpenOnDay(
  place: Pick<Place, "openDays">,
  dayIndex: DayOfWeek,
): boolean {
  return place.openDays.includes(dayIndex);
}

export function isPlaceOpenToday(
  place: Pick<Place, "openDays">,
  now: Date = new Date(),
): boolean {
  return isPlaceOpenOnDay(place, getLisbonDateInfo(now).dayIndex);
}

export function isPlaceOpenThisWeekend(place: Pick<Place, "openDays">): boolean {
  return place.openDays.includes(6) || place.openDays.includes(0);
}

export function isPlaceOpenTodayOrWeekend(
  place: Pick<Place, "openDays">,
  now: Date = new Date(),
): boolean {
  return isPlaceOpenToday(place, now) || isPlaceOpenThisWeekend(place);
}

export function formatOpenDays(openDays: readonly DayOfWeek[]): BilingualText {
  if (openDays.length === 7) {
    return { pt: "Todos os dias", en: "Every day" };
  }
  const ordered: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0].filter((d) =>
    openDays.includes(d as DayOfWeek),
  ) as DayOfWeek[];
  return {
    pt: ordered.map((d) => WEEKDAY_ABBR[d].pt).join(", "),
    en: ordered.map((d) => WEEKDAY_ABBR[d].en).join(", "),
  };
}