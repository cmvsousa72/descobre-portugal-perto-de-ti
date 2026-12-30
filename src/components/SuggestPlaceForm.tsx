import { useServerFn } from "@tanstack/react-start";
import { CommunityPhotoField } from "@/components/CommunityPhotoField";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getNationalDistrictForMunicipality, NATIONAL_DISTRICTS, RECURSO_CATEGORIES } from "@/data/distritos";
import { CONTACT_EMAIL } from "@/lib/contact";
import { useLanguage } from "@/lib/i18n";
import { insertCommunitySuggestion } from "@/lib/sugestoes-comunidade";
import { suggestPlace } from "@/lib/sugestoes.functions";

const SELECT_CLASS =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-50";

/** The public "Sugerir um Local" form: saves a pending row in `sugestoes_comunidade`. */
export function SuggestPlaceForm({ municipality = "", idPrefix = "sugerir" }: { municipality?: string; idPrefix?: string }) {
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const send = useServerFn(suggestPlace);
  const [name, setName] = useState("");
  const [districtId, setDistrictId] = useState<string>(() => getNationalDistrictForMunicipality(municipality) ?? "");
  const [place, setPlace] = useState(municipality);
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [free, setFree] = useState(false);
  const [mapsLink, setMapsLink] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [authorEmail, setAuthorEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [photo,setPhoto]=useState("");
  const [declared,setDeclared]=useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const district = NATIONAL_DISTRICTS.find((item) => item.id === districtId);
  const id = (field: string) => `${idPrefix}-${field}`;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!district || (photo && !declared)) return;
    setState("sending");
    const suggestion = {
      name,
      district: district.label.pt,
      municipality: place,
      category,
      description,
      free,
      mapsLink,
      authorName,
      authorEmail,
      photo,
      photoDeclared: declared,
    };
    let ok = false;
    try {
      ok = (await send({ data: { ...suggestion, website: trap } })).ok;
    } catch {
      // Some networks cannot reach the server function: save straight from the browser.
      ok = trap ? true : photo ? false : await insertCommunitySuggestion(suggestion).catch(() => false);
    }
    setState(ok ? "sent" : "failed");
    if (ok) {
      setName("");
      setDescription("");
      setMapsLink("");
      setPhoto("");setDeclared(false);
    }
  };

  if (state === "sent") {
    return (
      <div className="space-y-4">
        <p role="status" className="flex items-start gap-2 rounded-xl bg-free-soft p-4 text-sm font-medium text-foreground">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-free" aria-hidden="true" />
          {pt
            ? "Obrigado! A tua sugestão foi enviada e fica pendente até a equipa a confirmar."
            : "Thank you! Your suggestion was sent and stays pending until our team confirms it."}
        </p>
        <Button type="button" variant="outline" onClick={() => setState("idle")} className="rounded-full">
          {pt ? "Sugerir outro local" : "Suggest another place"}
        </Button>
      </div>
    );
  }

  const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `Sugestão de local: ${name} (${place})`,
  )}&body=${encodeURIComponent(`Local: ${name}\nConcelho: ${place}\n${description}`)}`;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="space-y-1.5">
        <Label htmlFor={id("nome")}>{pt ? "Nome do local *" : "Place name *"}</Label>
        <Input id={id("nome")} required minLength={2} maxLength={160} value={name} onChange={(e) => setName(e.target.value)} />
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <p className="space-y-1.5">
          <Label htmlFor={id("distrito")}>{pt ? "Distrito ou região *" : "District or region *"}</Label>
          <select
            id={id("distrito")}
            required
            value={districtId}
            onChange={(e) => {
              setDistrictId(e.target.value);
              setPlace("");
            }}
            className={SELECT_CLASS}
          >
            <option value="">{pt ? "Escolhe…" : "Choose…"}</option>
            {NATIONAL_DISTRICTS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label[lang]}
              </option>
            ))}
          </select>
        </p>
        <p className="space-y-1.5">
          <Label htmlFor={id("concelho")}>{pt ? "Concelho *" : "Municipality *"}</Label>
          <select
            id={id("concelho")}
            required
            disabled={!district}
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="">{pt ? "Escolhe…" : "Choose…"}</option>
            {(district?.municipalities ?? []).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </p>
      </div>
      <p className="space-y-1.5">
        <Label htmlFor={id("categoria")}>{pt ? "Tipo de local" : "Kind of place"}</Label>
        <select id={id("categoria")} value={category} onChange={(e) => setCategory(e.target.value)} className={SELECT_CLASS}>
          <option value="">{pt ? "Não sei / outro" : "Not sure / other"}</option>
          {RECURSO_CATEGORIES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label[lang]}
            </option>
          ))}
        </select>
      </p>
      <p className="space-y-1.5">
        <Label htmlFor={id("descricao")}>{pt ? "Porque vale a visita? (opcional)" : "Why is it worth a visit? (optional)"}</Label>
        <Textarea id={id("descricao")} rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
      </p>
      <p className="flex items-center gap-2.5">
        <input
          id={id("gratuito")}
          type="checkbox"
          checked={free}
          onChange={(e) => setFree(e.target.checked)}
          className="h-4 w-4 cursor-pointer accent-primary"
        />
        <Label htmlFor={id("gratuito")} className="cursor-pointer">
          {pt ? "A entrada é gratuita" : "Entry is free"}
        </Label>
      </p>
      <p className="space-y-1.5">
        <Label htmlFor={id("maps")}>{pt ? "Link do Google Maps (opcional)" : "Google Maps link (optional)"}</Label>
        <Input id={id("maps")} type="url" inputMode="url" maxLength={600} placeholder="https://maps.app.goo.gl/…" value={mapsLink} onChange={(e) => setMapsLink(e.target.value)} />
      </p>
      <CommunityPhotoField id={id("foto")} photo={photo} declared={declared} onChange={(value,consent)=>{setPhoto(value);setDeclared(consent);}}/>
      <div className="grid gap-4 sm:grid-cols-2">
        <p className="space-y-1.5">
          <Label htmlFor={id("autor")}>{pt ? "O teu nome (opcional)" : "Your name (optional)"}</Label>
          <Input id={id("autor")} maxLength={120} autoComplete="name" value={authorName} onChange={(e) => setAuthorName(e.target.value)} />
        </p>
        <p className="space-y-1.5">
          <Label htmlFor={id("email")}>{pt ? "O teu email (opcional)" : "Your email (optional)"}</Label>
          <Input id={id("email")} type="email" maxLength={160} autoComplete="email" value={authorEmail} onChange={(e) => setAuthorEmail(e.target.value)} />
        </p>
      </div>
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} className="hidden" />
      {state === "failed" ? (
        <p role="alert" className="text-sm text-destructive">
          {pt ? "Não foi possível enviar agora. " : "Could not send right now. "}
          <a href={mailto} className="font-semibold underline">
            {pt ? `Envia por email para ${CONTACT_EMAIL}` : `Email it to ${CONTACT_EMAIL}`}
          </a>
        </p>
      ) : null}
      <Button type="submit" disabled={state === "sending" || Boolean(photo&&!declared)} className="h-11 w-full rounded-full">
        {state === "sending" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {pt ? "Enviar sugestão" : "Send suggestion"}
      </Button>
      <p className="text-xs text-muted-foreground">
        {pt
          ? "A equipa confirma a informação antes de a publicar. O teu contacto não é mostrado no site."
          : "Our team checks the information before publishing it. Your contact is never shown on the site."}
      </p>
    </form>
  );
}
