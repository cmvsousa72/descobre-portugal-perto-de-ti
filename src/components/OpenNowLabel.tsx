import type { Place } from "@/data/place-types";
import { useLanguage } from "@/lib/i18n";
import { getPlaceOpenStatus } from "@/lib/place-meta";

/** "● Aberto agora", today's hours, or nothing when the schedule gives no usable hours. */
export function OpenNowLabel({ place, now }: { place: Place; now: Date | null }) {
  const { lang } = useLanguage();
  if (!now) return null;
  const status = getPlaceOpenStatus(place, now);
  if (!status) return null;
  const pt = lang === "pt";
  if (status.open) {
    return <span className="text-xs font-bold text-free">● {pt ? "Aberto agora" : "Open now"}</span>;
  }
  return (
    <span className="text-xs font-semibold text-muted-foreground">
      {status.closedToday
        ? pt
          ? "Fechado hoje"
          : "Closed today"
        : status.todayHours
          ? `${pt ? "Hoje" : "Today"}: ${status.todayHours}`
          : pt
            ? "Fechado agora"
            : "Closed now"}
    </span>
  );
}
