import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Place } from "@/data/place-types";
import type { SavedPlace } from "@/lib/roteiro";
import { mergeSavedPlaces } from "@/lib/passport-backup";
import type { SealId } from "@/lib/visitor-level";

export type { SavedPlace } from "@/lib/roteiro";

interface VisitorState {
  visited: SavedPlace[];
  itinerary: SavedPlace[];
  /** Places this visitor recommended, with the seal chosen (or null). */
  recommended: Record<string, SealId | null>;
}

interface VisitorContextValue extends VisitorState {
  ready: boolean;
  /** Recommendations made in this session, not yet in the counts loaded with the page. */
  sessionRecommended: ReadonlySet<string>;
  hasVisited: (id: string) => boolean;
  toggleVisited: (place: Place) => void;
  inItinerary: (id: string) => boolean;
  toggleItinerary: (place: Place) => void;
  moveItinerary: (id: string, direction: -1 | 1) => void;
  removeFromItinerary: (id: string) => void;
  clearItinerary: () => void;
  /** Replaces the day list, e.g. with the stops of a generated plan. */
  setItinerary: (places: readonly Place[]) => void;
  /** Saves the itinerary as arranged on its page: order and day of each stop. */
  replaceItinerary: (stops: readonly SavedPlace[]) => void;
  markRecommended: (id: string, seal: SealId | null) => void;
  importBackup: (visited: readonly SavedPlace[], itinerary: readonly SavedPlace[]) => void;
  panel: "passport" | null;
  setPanel: (panel: "passport" | null) => void;
}

const STORAGE_KEY = "portugal365-visitor-v1";
const EMPTY: VisitorState = { visited: [], itinerary: [], recommended: {} };
const VisitorContext = createContext<VisitorContextValue | null>(null);

function snapshot(place: Place): SavedPlace {
  return {
    id: place.id,
    name: place.name.pt,
    municipality: place.municipality,
    lat: place.lat,
    lng: place.lng,
    district: place.district,
    category: place.category,
  };
}

function readStored(): VisitorState {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<VisitorState> | null;
    if (!parsed) return EMPTY;
    return {
      visited: Array.isArray(parsed.visited) ? parsed.visited : [],
      itinerary: Array.isArray(parsed.itinerary) ? parsed.itinerary : [],
      recommended: parsed.recommended && typeof parsed.recommended === "object" ? parsed.recommended : {},
    };
  } catch {
    return EMPTY;
  }
}

export function VisitorProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<VisitorState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [sessionRecommended, setSessionRecommended] = useState<ReadonlySet<string>>(new Set());
  const [panel, setPanel] = useState<"passport" | null>(null);

  // Storage is read after hydration so the server and first client render agree.
  useEffect(() => {
    setState(readStored());
    setReady(true);
  }, []);

  const update = useCallback((change: (prev: VisitorState) => VisitorState) => {
    setState((prev) => {
      const next = change(prev);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Private browsing: the passport lasts for this visit only.
      }
      return next;
    });
  }, []);

  const value = useMemo<VisitorContextValue>(
    () => ({
      ...state,
      ready,
      sessionRecommended,
      panel,
      setPanel,
      importBackup:(visited,itinerary)=>update(prev=>({...prev,visited:mergeSavedPlaces(prev.visited,visited),itinerary:mergeSavedPlaces(prev.itinerary,itinerary)})),
      hasVisited: (id) => state.visited.some((item) => item.id === id),
      toggleVisited: (place) =>
        update((prev) => ({
          ...prev,
          visited: prev.visited.some((item) => item.id === place.id)
            ? prev.visited.filter((item) => item.id !== place.id)
            : [...prev.visited, snapshot(place)],
        })),
      inItinerary: (id) => state.itinerary.some((item) => item.id === id),
      toggleItinerary: (place) =>
        update((prev) => ({
          ...prev,
          itinerary: prev.itinerary.some((item) => item.id === place.id)
            ? prev.itinerary.filter((item) => item.id !== place.id)
            : [...prev.itinerary, snapshot(place)],
        })),
      moveItinerary: (id, direction) =>
        update((prev) => {
          const index = prev.itinerary.findIndex((item) => item.id === id);
          const target = index + direction;
          const current = prev.itinerary[index];
          const other = prev.itinerary[target];
          if (!current || !other) return prev;
          const itinerary = [...prev.itinerary];
          itinerary[index] = other;
          itinerary[target] = current;
          return { ...prev, itinerary };
        }),
      removeFromItinerary: (id) =>
        update((prev) => ({ ...prev, itinerary: prev.itinerary.filter((item) => item.id !== id) })),
      clearItinerary: () => update((prev) => ({ ...prev, itinerary: [] })),
      setItinerary: (places) => update((prev) => ({ ...prev, itinerary: places.map(snapshot) })),
      replaceItinerary: (stops) => update((prev) => ({ ...prev, itinerary: [...stops] })),
      markRecommended: (id, seal) => {
        update((prev) => ({ ...prev, recommended: { ...prev.recommended, [id]: seal } }));
        setSessionRecommended((prev) => new Set(prev).add(id));
      },
    }),
    [state, ready, sessionRecommended, panel, update],
  );

  return <VisitorContext.Provider value={value}>{children}</VisitorContext.Provider>;
}

export function useVisitor(): VisitorContextValue {
  const ctx = useContext(VisitorContext);
  if (!ctx) throw new Error("useVisitor must be used within VisitorProvider");
  return ctx;
}

/** The current time, only after hydration (null on the server and on the first render). */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
