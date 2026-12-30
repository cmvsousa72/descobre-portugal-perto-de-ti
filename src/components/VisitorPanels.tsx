import { useState } from "react";
import { Button } from "@/components/ui/button";
import { passportBackup, parsePassportBackup, passportMilestones } from "@/lib/passport-backup";
import { getLocalSlug } from "@/lib/place-meta";
import { Link } from "@tanstack/react-router";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useLanguage } from "@/lib/i18n";
import { useVisitor, type SavedPlace } from "@/lib/visitor";
import { getVisitorLevel } from "@/lib/visitor-level";

export function SavedPlaceLink({ place, onNavigate }: { place: SavedPlace; onNavigate?: () => void }) {
  const className = "min-w-0 flex-1 text-left";
  const body = (
    <>
      <span className="block truncate text-sm font-semibold text-foreground">{place.name}</span>
      <span className="block truncate text-xs text-muted-foreground">{place.municipality}</span>
    </>
  );
  return place.id.startsWith("empresa:") ? (
    <Link to="/empresas/$slug" params={{ slug: place.id.replace("empresa:", "") }} onClick={onNavigate} className={className}>
      {body}
    </Link>
  ) : getLocalSlug(place.id) ? (
    <Link to="/local/$slug" params={{ slug: getLocalSlug(place.id) ?? "" }} onClick={onNavigate} className={className}>
      {body}
    </Link>
  ) : (
    <Link to="/locais/$placeId" params={{ placeId: place.id }} onClick={onNavigate} className={className}>
      {body}
    </Link>
  );
}

/** The visitor's passport drawer, mounted once for every page. "O Meu Roteiro" is the /roteiro page. */
export function VisitorPanels() {
  const { lang } = useLanguage();
  const visitor = useVisitor();
  const pt = lang === "pt";
  const close = () => visitor.setPanel(null);
  const level = getVisitorLevel(visitor.visited.length);
  const milestones=passportMilestones(visitor.visited);
  const [backupMessage,setBackupMessage]=useState("");
  function exportBackup(){
    const blob=new Blob([passportBackup(visitor.visited,visitor.itinerary)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=url;a.download="Portugal365-passaporte.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  async function importBackup(file:File){
    try{
      if(file.size>1_000_000)throw new Error("Ficheiro demasiado grande.");
      const data=parsePassportBackup(await file.text());
      if(!window.confirm(pt?"Juntar as visitas e roteiros deste ficheiro aos atuais, sem apagar os existentes?":"Merge the visits and itineraries with your existing ones?"))return;
      visitor.importBackup(data.visited,data.itinerary);
      setBackupMessage(pt?"Passaporte importado. Os registos anteriores foram preservados.":"Passport imported. Previous entries were preserved.");
    }catch{setBackupMessage(pt?"Ficheiro de passaporte inválido. Nenhuma alteração realizada.":"Invalid passport file. Nothing changed.");}
  }

  return (
    <>
      <Sheet open={visitor.panel === "passport"} onOpenChange={(open) => (open ? undefined : close())}>
        <SheetContent className="flex w-full flex-col gap-4 overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">{pt ? "O Meu Passaporte" : "My Passport"}</SheetTitle>
            <SheetDescription>
              {pt
                ? "Guardado apenas neste dispositivo. Marca “Estive Aqui” nos locais que visitaste."
                : "Saved on this device only. Tap “I've Been Here” on the places you visited."}
            </SheetDescription>
          </SheetHeader>
          <div className="rounded-xl border border-border bg-sand p-4">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{pt ? "Nível" : "Level"}</p>
            <p className="font-display text-xl font-bold text-primary">{level.label[lang]}</p>
            <p className="mt-1 text-sm text-foreground/80">
              {visitor.visited.length} {pt ? (visitor.visited.length === 1 ? "visita" : "visitas") : visitor.visited.length === 1 ? "visit" : "visits"}
              {level.nextAt !== null
                ? pt
                  ? ` • faltam ${level.nextAt - visitor.visited.length} para o próximo nível`
                  : ` • ${level.nextAt - visitor.visited.length} to the next level`
                : ""}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[{value:milestones.places,label:pt?"Locais":"Places"},{value:milestones.municipalities,label:pt?"Concelhos":"Municipalities"},{value:milestones.districts,label:pt?"Regiões registadas":"Regions recorded"}].map(item=><div key={item.label} className="rounded-lg border p-2"><p className="text-xl font-bold text-primary">{item.value}</p><p className="text-[11px] text-muted-foreground">{item.label}</p></div>)}
          </div>
          <div className="space-y-2 rounded-xl border p-3">
            <h3 className="text-sm font-bold">{pt?"Leva o teu passaporte contigo":"Take your passport with you"}</h3>
            <p className="text-xs text-muted-foreground">{pt?"Exporta as visitas e os roteiros e recupera-os noutro dispositivo. Sem criar conta.":"Export visits and itineraries and restore them on another device. No account needed."}</p>
            <div className="flex flex-wrap gap-2"><Button disabled={!visitor.ready} type="button" size="sm" variant="outline" onClick={exportBackup}>{pt?"Exportar":"Export"}</Button><label className="inline-flex cursor-pointer items-center rounded-md border px-3 text-xs font-medium">{pt?"Importar":"Import"}<input type="file" className="sr-only" accept="application/json,.json" disabled={!visitor.ready} onChange={(e)=>{const file=e.target.files?.[0];if(file)void importBackup(file);e.target.value="";}}/></label></div>
            {backupMessage&&<p role="status" className="text-xs">{backupMessage}</p>}
          </div>
          {visitor.visited.length === 0 ? (
            <p className="text-sm text-muted-foreground">{pt ? "Ainda não marcaste nenhum local." : "No places marked yet."}</p>
          ) : (
            <ul className="space-y-2">
              {visitor.visited.map((place) => (
                <li key={place.id} className="flex items-center gap-2 rounded-xl border border-border bg-card p-3">
                  <span className="text-free" aria-hidden="true">✓</span>
                  <SavedPlaceLink place={place} onNavigate={close} />
                </li>
              ))}
            </ul>
          )}
        </SheetContent>
      </Sheet>

    </>
  );
}
