import { Lightbulb } from "lucide-react";
import { useState } from "react";
import { SuggestPlaceForm } from "@/components/SuggestPlaceForm";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useLanguage } from "@/lib/i18n";

/** "Conheces um passeio grátis ou parque para crianças aqui? Sugere em 30s". */
export function SuggestPlaceDialog({ municipality = "" }: { municipality?: string }) {
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-dashed border-primary/40 bg-card px-4 py-2 text-left text-xs font-semibold text-primary transition-colors hover:bg-accent sm:text-sm"
        >
          <Lightbulb className="h-4 w-4 shrink-0" aria-hidden="true" />
          {pt
            ? "Conheces um passeio grátis ou parque para crianças aqui? Sugere em 30s"
            : "Know a free walk or a place for children here? Suggest it in 30s"}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{pt ? "Sugerir um local" : "Suggest a place"}</DialogTitle>
          <DialogDescription>
            {pt
              ? "A equipa confirma a informação antes de a publicar."
              : "Our team checks the information before publishing it."}
          </DialogDescription>
        </DialogHeader>

        {open ? <SuggestPlaceForm key={municipality} municipality={municipality} idPrefix="sugerir-aqui" /> : null}
      </DialogContent>
    </Dialog>
  );
}
