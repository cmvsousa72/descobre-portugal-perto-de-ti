import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Loader2, LocateFixed, Mail, MessageCircle, RefreshCw, Save, Share2, Trash2, Wand2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PlaceDetailLink } from "@/components/PlaceCard";
import { SuggestPlaceDialog } from "@/components/SuggestPlaceDialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NATIONAL_DISTRICTS } from "@/data/distritos";
import type { NationalDistrictId, Place } from "@/data/place-types";
import { PLACES } from "@/data/places";
import { getMunicipalityCoords } from "@/lib/concelhos";
import { getParishesForArea } from "@/lib/home-feed.functions";
import { useLanguage } from "@/lib/i18n";
import { getHomeInventory } from "@/lib/inventory.functions";
import { getPriceBadge, mergeDuplicatePlaces, type Coordinates } from "@/lib/place-meta";
import {
  BUDGETS,
  PLAN_DURATIONS,
  type PlanDuration,
  COMPANIES,
  FREE_LUNCH_LABEL,
  STOP_LABELS,
  WEATHERS,
  buildPlanShareText,
  buildRouteUrl,
  formatStopTime,
  generatePlan,
  matchesParish,
  swapStop,
  type Budget,
  type Company,
  type DayPlan,
  type PlanRequest,
  type Weather,
} from "@/lib/plan-generator";
import { resolveDiscoveryArea, type DiscoveryArea } from "@/lib/discovery-context";
import { recordMetric } from "@/lib/pt365-metrics";
import { useVisitor } from "@/lib/visitor";

const ALL_PARISHES_VALUE = "__all_parishes__";
const PLAN_STATE_STORAGE_KEY = "pt365_active_day_plan_v1";

interface PersistedPlanState {
  district: NationalDistrictId | "";
  municipality: string;
  parish: string;
  nearMe: Coordinates | null;
  company: Company;
  budget: Budget;
  weather: Weather;
  duration?: PlanDuration;
  request: PlanRequest | null;
  plan: DayPlan | null;
}
function Choice<T extends string>({
  legend,
  options,
  value,
  onChange,
  lang,
}: {
  legend: string;
  options: ReadonlyArray<{ id: T; label: { pt: string; en: string } }>;
  value: T;
  onChange: (value: T) => void;
  lang: "pt" | "en";
}) {
  return (
    <div role="group" aria-label={legend} className="space-y-1.5">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{legend}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
            className={`min-h-9 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              value === option.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:border-primary/50"
            }`}
          >
            {option.label[lang]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** "Gerar Plano à Medida": a realistic day from the real places around a municipality/parish. */
export function PlanGenerator({
  onNavigate,
  defaultOpen = false,
  initialArea,
}: {
  onNavigate: () => void;
  defaultOpen?: boolean;
  initialArea?: DiscoveryArea | null;
}) {
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const safeLang = pt ? "pt" : "en";
  const visitor = useVisitor();
  const loadInventory = useServerFn(getHomeInventory);
  const fetchParishes = useServerFn(getParishesForArea);
  const [open, setOpen] = useState(defaultOpen);
  const [hydrated, setHydrated] = useState(false);
  const [district, setDistrict] = useState<NationalDistrictId | "">("");
  const [municipality, setMunicipality] = useState("");
  const [parish, setParish] = useState("");
  const [parishes, setParishes] = useState<string[]>([]);
  const [nearMe, setNearMe] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [company, setCompany] = useState<Company>("adults");
  const [budget, setBudget] = useState<Budget>("free");
  const [duration,setDuration]=useState<PlanDuration>("240");
  const [weather, setWeather] = useState<Weather>("sun");
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [request, setRequest] = useState<PlanRequest | null>(null);
  const [plan, setPlan] = useState<DayPlan | null>(null);
  const districtEntry = NATIONAL_DISTRICTS.find((item) => item.id === district);
  const municipalities = districtEntry?.municipalities ?? [];
  const ready = nearMe !== null || municipality !== "";
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PLAN_STATE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedPlanState>;
        if (parsed.district) setDistrict(parsed.district);
        if (parsed.municipality) setMunicipality(parsed.municipality);
        if (parsed.parish) setParish(parsed.parish);
        if (parsed.nearMe) setNearMe(parsed.nearMe);
        if (parsed.company) setCompany(parsed.company);
        if (parsed.budget) setBudget(parsed.budget);
        if (parsed.weather) setWeather(parsed.weather);
        if (parsed.duration) setDuration(parsed.duration);
        if (parsed.request) setRequest(parsed.request);
        if (parsed.plan) {
          setPlan(parsed.plan);
          setOpen(true);
        }
      }
    } catch {
      // Ignore invalid persisted state
    } finally {
      setHydrated(true);
    }
  }, []);
  useEffect(()=>{
    if(!hydrated||!initialArea)return;
    setDistrict(initialArea.district);setMunicipality(initialArea.municipality);setParish("");setNearMe(null);setRequest(null);setPlan(null);
  },[hydrated,initialArea]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const state: PersistedPlanState = {
        district,
        municipality,
        parish,
        nearMe,
        company,
        budget,
        weather,
        duration,
        request,
        plan,
      };
      window.localStorage.setItem(PLAN_STATE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [hydrated, district, municipality, parish, nearMe, company, budget, weather, duration, request, plan]);

  useEffect(() => {
    let active = true;
    if (!districtEntry || !municipality) {
      setParishes([]);
      return;
    }
    fetchParishes({ data: { district: districtEntry.label.pt, municipality } })
      .then((list) => {
        if (active) setParishes(list ?? []);
      })
      .catch(() => {
        if (active) setParishes([]);
      });
    return () => {
      active = false;
    };
  }, [districtEntry, municipality, fetchParishes]);
  const ensureInventory = async (): Promise<Place[]> => {
    if (places) return places;
    const inventory = await loadInventory().catch(() => null);
    const merged = mergeDuplicatePlaces([
      ...(inventory?.empresas ?? []),
      ...PLACES,
      ...(inventory?.recursos ?? []),
      ...(inventory?.comercio ?? []),
    ]);
    setPlaces(merged);
    return merged;
  };

  const handleNearMe = () => {
    if (nearMe) {
      setNearMe(null);
      return;
    }
    if (!("geolocation" in navigator)) {
      toast.error(pt ? "O teu navegador não permite obter a localização." : "Your browser cannot share its location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setNearMe({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => {
        setLocating(false);
        toast.error(pt ? "Não foi possível obter a tua localização." : "Could not get your location.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const all = await ensureInventory();
      const parishMatch =
        !nearMe && parish
          ? all.find(
              (item) =>
                item.municipality === municipality &&
                matchesParish(item, parish) &&
                Number.isFinite(item.lat) &&
                Number.isFinite(item.lng),
            )
          : undefined;
      const origin = nearMe ?? (parishMatch ? { lat: parishMatch.lat, lng: parishMatch.lng } : getMunicipalityCoords(municipality, all));
      if (!origin) {
        toast.error(pt ? "Ainda não temos locais para esse concelho." : "We have no places for that municipality yet.");
        return;
      }
      const areaLabel = parish ? `${parish}, ${municipality}` : municipality;
      const next: PlanRequest = {
        origin,
        label: nearMe ? (pt ? "Perto de mim" : "Near me") : areaLabel,
        ...(nearMe ? {} : { municipality, ...(parish ? { parish } : {}) }),
        company,
        budget,
        weather,
        ...(duration === "day" ? {} : {durationMinutes:duration==="120"?120 as const:240 as const,startAt:new Date().toISOString()}),
        seed: Math.floor(Math.random() * 1_000_000) + 1,
      };
      setRequest(next);
      const generated=generatePlan(all,next);
      setPlan(generated);
      if(generated.stops.length) recordMetric("plan_generated",nearMe?null:resolveDiscoveryArea(municipality,district));
    } finally {
      setLoading(false);
    }
  };
  const handleSwap = async (index: number) => {
    if (!plan || !request) return;
    const all = await ensureInventory();
    const next = swapStop(all, request, plan, index);
    if (next === plan) {
      toast.message(pt ? "Não há outra opção elegível para esta paragem." : "No other eligible option for this stop.");
      return;
    }
    setPlan(next);
  };

  const handleClearPlan = () => {
    setPlan(null);
    setRequest(null);
    try {
      window.localStorage.removeItem(PLAN_STATE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const shareText = plan && request ? buildPlanShareText(plan, request.label, lang) : "";
  const routeUrl = plan ? buildRouteUrl(plan) : null;
  const whatsappUrl = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47) + ["wa", "me/?text="].join(".") + encodeURIComponent(shareText);

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Portugal365", text: shareText });
        return;
      }
      await navigator.clipboard.writeText(shareText);
      toast.success(pt ? "Plano copiado. Cola-o numa mensagem." : "Plan copied. Paste it into a message.");
    } catch {
      // The visitor closed the share sheet.
    }
  };

  const handleSave = () => {
    if (!plan) return;
    visitor.setItinerary(plan.stops.flatMap((item) => (item.place ? [item.place] : [])));
    toast.success(pt ? "Plano guardado n'O Meu Roteiro." : "Plan saved to My Itinerary.");
  };

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)} className="h-12 gap-2 rounded-xl">
        <Wand2 className="h-4 w-4" aria-hidden="true" />
        {pt ? "Gerar Plano à Medida" : "Build a Tailored Plan"}
      </Button>
    );
  }
  return (
    <section aria-label={pt ? "Gerar Plano à Medida" : "Build a Tailored Plan"} className="space-y-4 rounded-2xl border border-border bg-sand/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
          <Wand2 className="h-4 w-4 text-primary" aria-hidden="true" />
          {pt ? "Monta o Meu Plano" : "Build My Plan"}
        </h3>
        {plan ? (
          <button
            type="button"
            onClick={handleClearPlan}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="h-3 w-3" />
            {pt ? "Limpar" : "Clear"}
          </button>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{pt ? "Onde" : "Where"}</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Select
            value={district}
            onValueChange={(value) => {
              setDistrict(value as NationalDistrictId);
              setMunicipality("");
              setParish("");
              setNearMe(null);
            }}
          >
            <SelectTrigger aria-label={pt ? "Distrito do plano" : "Plan district"} className="h-10 bg-card text-sm">
              <SelectValue placeholder={pt ? "Distrito ou região" : "District or region"} />
            </SelectTrigger>
            <SelectContent>
              {NATIONAL_DISTRICTS.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label[lang]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={municipality}
            disabled={district === ""}
            onValueChange={(value) => {
              setMunicipality(value);
              setParish("");
              setNearMe(null);
            }}
          >
            <SelectTrigger aria-label={pt ? "Concelho do plano" : "Plan municipality"} className="h-10 bg-card text-sm">
              <SelectValue placeholder={pt ? "Concelho" : "Municipality"} />
            </SelectTrigger>
            <SelectContent>
              {municipalities.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={parish || ALL_PARISHES_VALUE}
            disabled={municipality === "" || parishes.length === 0}
            onValueChange={(value) => {
              setParish(value === ALL_PARISHES_VALUE ? "" : value);
              setNearMe(null);
            }}
          >
            <SelectTrigger aria-label={pt ? "Freguesia do plano" : "Plan parish"} className="h-10 bg-card text-sm">
              <SelectValue placeholder={pt ? "Freguesia (todas)" : "Parish (all)"} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_PARISHES_VALUE}>
                {pt ? "Freguesia: todas" : "Parish: all"}
              </SelectItem>
              {parishes.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <button
          type="button"
          aria-pressed={nearMe !== null}
          onClick={handleNearMe}
          disabled={locating}
          className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
            nearMe ? "border-free bg-free text-free-foreground" : "border-free/40 bg-free-soft text-free hover:bg-free/15"
          }`}
        >
          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
          {locating ? (pt ? "A localizar..." : "Locating...") : nearMe ? (pt ? "Perto de mim ✓" : "Near me ✓") : pt ? "Ou perto de mim" : "Or near me"}
        </button>
      </div>

      <Choice legend={pt ? "Tempo disponível" : "Time available"} options={PLAN_DURATIONS} value={duration} onChange={setDuration} lang={safeLang} />
      <Choice legend={pt ? "Companhia" : "Company"} options={COMPANIES} value={company} onChange={setCompany} lang={safeLang} />
      <Choice legend={pt ? "Orçamento" : "Budget"} options={BUDGETS} value={budget} onChange={setBudget} lang={safeLang} />
      <Choice legend={pt ? "Clima" : "Weather"} options={WEATHERS} value={weather} onChange={setWeather} lang={safeLang} />

      <Button type="button" onClick={handleGenerate} disabled={!ready || loading} className="h-11 w-full gap-2 rounded-xl">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
        {plan ? (pt ? "Gerar outro plano" : "Build another plan") : pt ? "Gerar plano" : "Build plan"}
      </Button>

      {plan && request ? (
        plan.stops.length === 0 ? (
          <div className="space-y-3 rounded-xl border border-dashed border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">
              {pt
                ? "Não encontrámos locais reais a 50 km com estas escolhas. Experimenta outro orçamento, clima ou concelho."
                : "We found no real places within 50 km for these choices. Try another budget, weather or municipality."}
            </p>
            <SuggestPlaceDialog municipality={nearMe ? "" : municipality} />
          </div>
        ) : (
          <div className="space-y-3" data-testid="generated-plan">
            <p className="text-xs text-muted-foreground">
              {pt
                ? `Locais reais até ${plan.radiusKm} km de ${request.label}, em rotação justa. Tempos e deslocações estimados; confirma horários, acessibilidade e condições antes de sair.`
                : `Real places within ${plan.radiusKm} km of ${request.label}, in fair rotation. Estimated visit and travel times; check opening hours and accessibility before you go.`}
            </p>
            <ol className="space-y-2">
              {plan.stops.map((item, index) => (
                <li key={`${item.kind}-${item.place?.id ?? "livre"}`} className="rounded-xl border border-border bg-card p-3">
                  <p className="text-[11px] font-bold tracking-wide text-primary uppercase tabular-nums">
                    {formatStopTime(item)} · {STOP_LABELS[item.kind][safeLang]}
                  </p>
                  {item.place ? (
                    <>
                      <PlaceDetailLink place={item.place} className="mt-0.5 block text-sm font-semibold text-foreground hover:text-primary hover:underline">
                        <span onClick={onNavigate} className="block">{item.place.name[safeLang]}</span>
                      </PlaceDetailLink>
                      <p className="text-xs text-muted-foreground">
                        {item.place.municipality} · {getPriceBadge(item.place, lang).text}
                      </p>
                    </>
                  ) : (
                    <p className="mt-0.5 text-sm font-semibold text-foreground">{FREE_LUNCH_LABEL[safeLang]}</p>
                  )}
                  {!request.durationMinutes && (item.place || item.kind === "lunch") ? (
                    <button
                      type="button"
                      onClick={() => void handleSwap(index)}
                      className="mt-1.5 inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-border px-2.5 text-[11px] font-semibold text-foreground hover:border-primary/50"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      {pt ? "Trocar esta paragem" : "Swap this stop"}
                    </button>
                  ) : null}
                </li>
              ))}
            </ol>

            {routeUrl ? (
              <Button asChild variant="free" className="h-11 w-full gap-2 rounded-xl">
                <a href={routeUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  {pt ? "Abrir Rota Completa no Google Maps" : "Open Full Route in Google Maps"}
                </a>
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={handleShare} className="h-11 w-full gap-2 rounded-xl">
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {pt ? "Partilhar Plano" : "Share Plan"}
            </Button>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold">
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {pt ? "Enviar por WhatsApp" : "Send by WhatsApp"}
              </a>
              <a href={`mailto:?subject=${encodeURIComponent(pt ? "O meu plano Portugal365" : "My Portugal365 plan")}&body=${encodeURIComponent(shareText)}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {pt ? "Enviar por email" : "Send by email"}
              </a>
              <button type="button" onClick={handleSave} className="inline-flex cursor-pointer items-center gap-1 text-primary hover:underline">
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {pt ? "Guardar n'O Meu Roteiro" : "Save to My Itinerary"}
              </button>
            </div>
          </div>
        )
      ) : null}
    </section>
  );
}
