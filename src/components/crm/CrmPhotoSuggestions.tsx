import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchWikimediaForPlace, type WikiPhotoCandidate } from "@/lib/crm-photo-suggestions";

export function CrmPhotoSuggestions({nome,concelho,onChoose,disabled=false}:{nome:string;concelho:string;onChoose:(photo:WikiPhotoCandidate)=>void;disabled?:boolean}){
  const [query,setQuery]=useState([nome,concelho].filter(Boolean).join(" "));
  const [photos,setPhotos]=useState<WikiPhotoCandidate[]>([]);
  const [status,setStatus]=useState<"idle"|"loading"|"ready"|"error">("idle");
  const [failed,setFailed]=useState<Set<string>>(new Set());
  const request=useRef<AbortController|null>(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  async function search(){
    if(!query.trim()||disabled)return;
    request.current?.abort();
    const controller=new AbortController();request.current=controller;
    setStatus("loading");setPhotos([]);setFailed(new Set());
    try{
      const data=await searchWikimediaForPlace(nome,concelho,undefined,undefined,query,controller.signal);
      if(!controller.signal.aborted){setPhotos(data);setStatus("ready");}
    }catch{if(!controller.signal.aborted)setStatus("error");}
  }
  return <section className="space-y-3 rounded-xl border p-3 sm:p-4">
    <h4 className="font-semibold">Fotografias sugeridas</h4>
    <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();void search();}}>
      <label className="min-w-[10rem] flex-1 space-y-1 text-sm font-medium">Pesquisar no Wikimedia Commons<Input value={query} onChange={e=>setQuery(e.target.value)} maxLength={180}/></label>
      <Button type="submit" variant="outline" disabled={!query.trim()||disabled||status==="loading"}><Search className="h-4 w-4"/> Pesquisar</Button>
    </form>
    <p className="text-xs text-muted-foreground">Os títulos e descrições são fornecidos pela origem. Confirma o local e os direitos; nenhuma sugestão é publicada automaticamente.</p>
    {status==="loading"&&<p role="status" className="text-sm">A procurar fotografias…</p>}
    {status==="error"&&<p role="alert" className="text-sm text-destructive">Não foi possível pesquisar. Tenta novamente ou abre o Commons.</p>}
    {status==="ready"&&!photos.length&&<p role="status" className="text-sm">Sem resultados. Experimenta outro nome ou concelho.</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {photos.map(photo=><article key={photo.fullUrl} className="flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card">
        <a href={photo.sourceUrl} target="_blank" rel="noreferrer" className="block">
          {failed.has(photo.fullUrl)?<div className="flex aspect-[4/3] items-center justify-center bg-muted text-sm">Imagem indisponível</div>:<img src={photo.thumbUrl} alt={photo.title} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="aspect-[4/3] w-full bg-muted object-contain" onError={()=>setFailed(prev=>new Set(prev).add(photo.fullUrl))}/>}
        </a>
        <div className="flex flex-1 flex-col gap-2 p-3">
          <h5 className="break-words text-sm font-semibold">{photo.title}</h5>
          <p className="break-words text-xs text-muted-foreground">{photo.description||"Sem descrição na fonte."}</p>
          <p className="break-words text-xs text-muted-foreground">Autor: {photo.author||"Não indicado"}<br/>Licença: {photo.license||"A confirmar"}</p>
          <a className="text-xs text-primary underline" href={photo.sourceUrl} target="_blank" rel="noreferrer">Ver fonte e direitos</a>
          <Button type="button" className="mt-auto w-full" size="sm" variant="outline" disabled={disabled||failed.has(photo.fullUrl)} onClick={()=>onChoose(photo)}>Selecionar para rever</Button>
        </div>
      </article>)}
    </div>
  </section>;
}
