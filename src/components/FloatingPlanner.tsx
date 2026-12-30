import { Link } from "@tanstack/react-router";
import { Route as RouteIcon, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { DiscoveryArea } from "@/lib/discovery-context";
import { PlanGenerator } from "@/components/PlanGenerator";
import { useVisitor } from "@/lib/visitor";

const PLANNER_OPEN_KEY = "pt365_planner_open";

export function FloatingPlanner() {
  const [open, setOpen] = useState(false);
  const [area,setArea]=useState<DiscoveryArea|null>(null);
  const visitor = useVisitor();

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(PLANNER_OPEN_KEY) === "1") {
        setOpen(true);
      }
    } catch {
      // Ignore storage errors
    }
    const handleOpen = (event:Event) => {setArea((event as CustomEvent<DiscoveryArea|null>).detail??null); setOpen(true);};
    window.addEventListener("open-portugal365-planner", handleOpen);
    return () => window.removeEventListener("open-portugal365-planner", handleOpen);
  }, []);

  const setPlannerOpen = (next: boolean) => {
    setOpen(next);
    try {
      if (next) window.sessionStorage.setItem(PLANNER_OPEN_KEY, "1");
      else window.sessionStorage.removeItem(PLANNER_OPEN_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setPlannerOpen(true)}
          aria-label="Criar Plano do Dia"
          className="fixed right-4 bottom-4 z-50 inline-flex h-12 cursor-pointer items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg transition-transform hover:scale-105 hover:bg-primary/95 sm:right-6 sm:bottom-6"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>Criar Plano do Dia</span>
          {visitor.itinerary.length > 0 ? (
            <span className="ml-0.5 rounded-full bg-primary-foreground/20 px-2 py-0.5 text-xs font-bold">
              {visitor.itinerary.length}
            </span>
          ) : null}
        </button>
      ) : (
        <div
          role="dialog"
          aria-label="Planeador Portugal365"
          className="fixed inset-x-3 bottom-3 z-50 flex max-h-[85vh] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[420px]"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-border bg-sand px-3.5 py-2.5">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="font-display text-sm font-bold text-foreground">Planeador Portugal365</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Link
                to="/roteiro"
                onClick={() => setPlannerOpen(false)}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-primary hover:border-primary/50"
              >
                <RouteIcon className="h-3 w-3" aria-hidden="true" />
                <span>O Meu Roteiro ({visitor.itinerary.length})</span>
              </Link>
              <button
                type="button"
                onClick={() => setPlannerOpen(false)}
                aria-label="Fechar"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-border/50 hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="overflow-y-auto p-3">
            <PlanGenerator defaultOpen={true} initialArea={area} onNavigate={() => setPlannerOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
