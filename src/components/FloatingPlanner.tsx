import { useState } from "react";
import { Sparkles, X } from "lucide-react";
import { PlanGenerator } from "@/components/PlanGenerator";

export function FloatingPlanner() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir Planeador Portugal365"
          className="fixed right-4 bottom-4 z-50 inline-flex h-12 cursor-pointer items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg transition-transform hover:scale-105 hover:bg-primary/95 sm:right-6 sm:bottom-6"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>Criar Plano do Dia</span>
        </button>
      ) : (
        <div
          role="dialog"
          aria-label="Planeador Portugal365"
          className="fixed inset-x-3 bottom-3 z-50 flex max-h-[85vh] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[420px]"
        >
          <div className="flex items-center justify-between border-b border-border bg-sand px-4 py-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="font-display text-sm font-bold text-foreground">
                Planeador Inteligente Portugal365
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar planeador"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-border/50 hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="overflow-y-auto p-3">
            <PlanGenerator onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
