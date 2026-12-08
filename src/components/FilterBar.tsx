import { CalendarClock, MapPin, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EXPLORER_CATEGORIES,
  type PlaceCategoryId,
  type PlaceType,
} from "@/data/places";
import { NATIONAL_DISTRICTS } from "@/data/distritos";
import type { NationalDistrictId } from "@/data/place-types";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import {
  DEFAULT_FILTERS,
  getMunicipalitiesForDistrict,
  type PlaceFilterState,
} from "@/lib/places-filter";

interface FilterBarProps {
  filters: PlaceFilterState;
  onChange: (next: PlaceFilterState) => void;
}

export function FilterBar({ filters, onChange }: FilterBarProps) {
  const { t } = useLanguage();
  const municipalities = getMunicipalitiesForDistrict(filters.district);

  const hasActiveFilters =
    filters.district !== "all" ||
    filters.municipality !== "all" ||
    filters.type !== "all" ||
    filters.outdoorsOnly ||
    filters.quickTag !== null ||
    filters.category !== "all" ||
    filters.happeningSoonOnly;

  const handleDistrictChange = (value: string) => {
    const nextDistrict = value as NationalDistrictId | "all";
    onChange({ ...filters, district: nextDistrict, municipality: "all" });
  };

  const handleTypeChange = (type: PlaceType | "all") => {
    onChange({ ...filters, type });
  };

  const handleCategoryChange = (category: PlaceCategoryId | "all") => {
    onChange({ ...filters, category });
  };

  return (
    <section
      aria-label="Filtros"
      className="border-b border-border bg-sand/85 py-5 sm:py-6"
    >
      <div className="mx-auto max-w-6xl space-y-4 px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          {/* District */}
          <div className="space-y-1.5 lg:col-span-3">
            <label
              htmlFor="district-select"
              className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
            >
              <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {t(UI_COPY.districtLabel)}
            </label>
            <Select value={filters.district} onValueChange={handleDistrictChange}>
              <SelectTrigger id="district-select" className="h-11 rounded-xl bg-card text-sm font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t(UI_COPY.all)}</SelectItem>
                {NATIONAL_DISTRICTS.map((district) => (
                  <SelectItem key={district.id} value={district.id}>
                    {t(district.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Dynamic Municipality */}
          <div className="space-y-1.5 lg:col-span-3">
            <label
              htmlFor="municipality-select"
              className="block text-xs font-semibold tracking-wide text-muted-foreground uppercase"
            >
              {t(UI_COPY.municipalityLabel)}
            </label>
            <Select
              value={filters.municipality}
              onValueChange={(municipality) => onChange({ ...filters, municipality })}
            >
              <SelectTrigger
                id="municipality-select"
                className="h-11 rounded-xl bg-card text-sm font-medium"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t(UI_COPY.allMunicipalities)}</SelectItem>
                {municipalities.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Type: All | Free | Paid */}
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-6">
            <span className="block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {t(UI_COPY.typeLabel)}
            </span>
            <div
              role="group"
              aria-label={t(UI_COPY.typeLabel)}
              className="grid h-11 grid-cols-3 rounded-xl border border-input bg-card p-1"
            >
              {(
                [
                  { id: "all", label: UI_COPY.all, activeClass: "bg-primary text-primary-foreground" },
                  { id: "free", label: UI_COPY.typeFree, activeClass: "bg-free text-free-foreground" },
                  { id: "paid", label: UI_COPY.typePaid, activeClass: "bg-paid text-paid-foreground" },
                ] as const
              ).map((option) => {
                const active = filters.type === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleTypeChange(option.id)}
                    className={`rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                      active
                        ? `${option.activeClass} shadow-xs`
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t(option.label)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Categories + Happening Today / Weekend quick filter */}
        <div className="flex flex-col gap-3 pt-1 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <button
              type="button"
              aria-pressed={filters.category === "all"}
              onClick={() => handleCategoryChange("all")}
              className={`h-9 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                filters.category === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/50"
              }`}
            >
              {t(UI_COPY.all)}
            </button>
            {EXPLORER_CATEGORIES.map((category) => {
              const active = filters.category === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleCategoryChange(category.id)}
                  className={`h-9 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/50"
                  }`}
                >
                  {t(category.label)}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={filters.happeningSoonOnly}
              onClick={() =>
                onChange({ ...filters, happeningSoonOnly: !filters.happeningSoonOnly })
              }
              className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer sm:text-sm ${
                filters.happeningSoonOnly
                  ? "border-free bg-free text-free-foreground shadow-xs"
                  : "border-free/40 bg-free-soft text-free hover:bg-free/15"
              }`}
            >
              <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(UI_COPY.happeningSoon)}</span>
            </button>

            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange(DEFAULT_FILTERS)}
                className="h-10 rounded-full text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {t(UI_COPY.clearFilters)}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}