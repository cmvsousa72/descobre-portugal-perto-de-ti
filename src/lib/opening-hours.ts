import { LISBON_TIMEZONE } from "@/lib/lisbon-time";

export interface OpenStatus {
  /** Open at this moment, Lisbon time. */
  open: boolean;
  /** Today's opening hours ("10:00–18:00"), when the schedule gives them. */
  todayHours: string | null;
  /** The schedule says the place does not open on this weekday. */
  closedToday: boolean;
}

interface LisbonNow {
  day: number;
  minutes: number;
  month: number;
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const DAY_WORDS: Record<string, number> = {
  domingo: 0,
  segunda: 1,
  terca: 2,
  quarta: 3,
  quinta: 4,
  sexta: 5,
  sabado: 6,
};

export function getLisbonNow(now: Date): LisbonNow {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: LISBON_TIMEZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    month: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    day: WEEKDAYS[get("weekday")] ?? 0,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
    month: Number(get("month")),
  };
}

function plain(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60) % 24;
  return `${String(hours).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

interface Slot {
  days: Set<number> | null;
  start: number;
  end: number;
  season: "summer" | "winter" | null;
}

const TOKEN =
  /(domingo|segunda|terca|quarta|quinta|sexta|sabado)s?(?:-feiras?)?|(todos os dias|diariamente|diari[ao]s?)|(\d{1,2})[:h](\d{2})?\s*(?:–|-|—|as|a)\s*(\d{1,2})[:h](\d{2})?\s*(@v|@i)?/g;

function parseSlots(text: string): Slot[] {
  const slots: Slot[] = [];
  let days: Set<number> | null = null;
  let lastDay: number | null = null;
  let lastDayEnd = 0;
  let daysClosed = true; // the current day set was followed by a time range, so the next day starts a new set
  for (const match of text.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (match[1]) {
      const day = DAY_WORDS[match[1]] ?? 0;
      if (daysClosed || days === null) {
        days = new Set([day]);
      } else if (lastDay !== null && /^\s*a\s*$/.test(text.slice(lastDayEnd, index))) {
        for (let cursor: number = lastDay; cursor !== day; cursor = (cursor + 1) % 7) days.add(cursor);
        days.add(day);
      } else {
        days.add(day);
      }
      daysClosed = false;
      lastDay = day;
      lastDayEnd = index + match[0].length;
    } else if (match[2]) {
      days = null;
      daysClosed = true;
    } else if (match[3] && match[5]) {
      const start = Number(match[3]) * 60 + Number(match[4] ?? 0);
      let end = Number(match[5]) * 60 + Number(match[6] ?? 0);
      if (end <= start) end += 24 * 60;
      slots.push({
        days: days ? new Set(days) : null,
        start,
        end,
        season: match[7] === "@v" ? "summer" : match[7] === "@i" ? "winter" : null,
      });
      daysClosed = true;
    }
  }
  return slots;
}

/**
 * Whether a place is open now, read from its free-text schedule (Portuguese) and its open
 * weekdays. Returns null when the schedule gives nothing to go on, so no label is shown.
 */
export function getOpenStatus(
  schedule: string | null | undefined,
  openDays: readonly number[],
  now: Date,
): OpenStatus | null {
  const raw = plain(schedule ?? "");
  if (!raw || /nao publicad|nao indicad|por confirmar|de cada mes|mensal|quinzenal/.test(raw)) {
    return null;
  }
  const lisbon = getLisbonNow(now);
  const closed: OpenStatus = { open: false, todayHours: null, closedToday: true };
  if (openDays.length > 0 && !openDays.includes(lisbon.day)) return closed;

  if (/24\s*h/.test(raw)) return { open: true, todayHours: null, closedToday: false };

  // Season markers survive; every other parenthesis is a side note (another building, a tip).
  const text = raw
    .replace(/\(\s*verao\s*\)/g, " @v ")
    .replace(/\(\s*inverno\s*\)/g, " @i ")
    .replace(/\([^)]*\)/g, " ");
  const slots = parseSlots(text);

  if (slots.length === 0) {
    if (!/acesso livre|entrada livre|sempre aberto/.test(raw)) return null;
    if (/durante o dia/.test(raw)) {
      const open = lisbon.minutes >= 8 * 60 && lisbon.minutes < 19 * 60;
      return { open, todayHours: null, closedToday: false };
    }
    return { open: true, todayHours: null, closedToday: false };
  }

  const summer = lisbon.month >= 4 && lisbon.month <= 9;
  const today = slots.filter(
    (slot) =>
      (slot.days === null || slot.days.has(lisbon.day)) &&
      (slot.season === null || (slot.season === "summer") === summer),
  );
  if (today.length === 0) return closed;
  return {
    open: today.some((slot) => lisbon.minutes >= slot.start && lisbon.minutes < slot.end),
    todayHours: today.map((slot) => `${formatMinutes(slot.start)}–${formatMinutes(slot.end)}`).join(", "),
    closedToday: false,
  };
}
