import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Lightbulb, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CONTACT_EMAIL } from "@/lib/contact";
import { useLanguage } from "@/lib/i18n";
import { suggestPlace } from "@/lib/sugestoes.functions";

type Kind = "passeio_gratis" | "parque_criancas" | "outro";

const KINDS: ReadonlyArray<{ id: Kind; label: { pt: string; en: string } }> = [
  { id: "passeio_gratis", label: { pt: "Passeio grátis", en: "Free walk" } },
  { id: "parque_criancas", label: { pt: "Parque para crianças", en: "Place for children" } },
  { id: "outro", label: { pt: "Outro", en: "Other" } },
];

/** "Conheces um passeio grátis ou parque para crianças aqui? Sugere em 30s". */
export function SuggestPlaceDialog({ municipality = "" }: { municipality?: string }) {
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const send = useServerFn(suggestPlace);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [place, setPlace] = useState(municipality);
  const [kind, setKind] = useState<Kind>("passeio_gratis");
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const handleOpen = (next: boolean) => {
    setOpen(next);
    if (next) {
      setPlace(municipality);
      setState("idle");
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setState("sending");
    try {
      const result = await send({ data: { name, municipality: place, kind, note, email, website: trap } });
      if (result.ok) {
        setState("sent");
        setName("");
        setNote("");
      } else {
        setState("failed");
      }
    } catch {
      setState("failed");
    }
  };

  const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `Sugestão de local: ${name} (${place})`,
  )}&body=${encodeURIComponent(`Local: ${name}\nConcelho: ${place}\n${note}`)}`;

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{pt ? "Sugerir um local" : "Suggest a place"}</DialogTitle>
          <DialogDescription>
            {pt
              ? "A equipa confirma a informação antes de a publicar."
              : "Our team checks the information before publishing it."}
          </DialogDescription>
        </DialogHeader>

        {state === "sent" ? (
          <p className="flex items-start gap-2 rounded-xl bg-free-soft p-4 text-sm font-medium text-foreground">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-free" aria-hidden="true" />
            {pt ? "Obrigado! A tua sugestão foi enviada." : "Thank you! Your suggestion was sent."}
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="space-y-1.5">
              <Label htmlFor="suggest-name">{pt ? "Nome do local *" : "Place name *"}</Label>
              <Input id="suggest-name" required minLength={2} maxLength={160} value={name} onChange={(e) => setName(e.target.value)} />
            </p>
            <p className="space-y-1.5">
              <Label htmlFor="suggest-municipality">{pt ? "Concelho *" : "Municipality *"}</Label>
              <Input id="suggest-municipality" required maxLength={80} value={place} onChange={(e) => setPlace(e.target.value)} />
            </p>
            <div role="group" aria-label={pt ? "Tipo de local" : "Kind of place"} className="flex flex-wrap gap-2">
              {KINDS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={kind === item.id}
                  onClick={() => setKind(item.id)}
                  className={`h-9 cursor-pointer rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                    kind === item.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/50"
                  }`}
                >
                  {item.label[lang]}
                </button>
              ))}
            </div>
            <p className="space-y-1.5">
              <Label htmlFor="suggest-note">{pt ? "Nota (opcional)" : "Note (optional)"}</Label>
              <Textarea id="suggest-note" rows={2} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} />
            </p>
            <p className="space-y-1.5">
              <Label htmlFor="suggest-email">{pt ? "O teu email (opcional)" : "Your email (optional)"}</Label>
              <Input id="suggest-email" type="email" maxLength={160} value={email} onChange={(e) => setEmail(e.target.value)} />
            </p>
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={trap}
              onChange={(e) => setTrap(e.target.value)}
              className="hidden"
            />
            {state === "failed" ? (
              <p role="alert" className="text-sm text-destructive">
                {pt ? "Não foi possível enviar agora. " : "Could not send right now. "}
                <a href={mailto} className="font-semibold underline">
                  {pt ? `Envia por email para ${CONTACT_EMAIL}` : `Email it to ${CONTACT_EMAIL}`}
                </a>
              </p>
            ) : null}
            <Button type="submit" disabled={state === "sending"} className="h-11 w-full rounded-full">
              {state === "sending" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {pt ? "Enviar sugestão" : "Send suggestion"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
