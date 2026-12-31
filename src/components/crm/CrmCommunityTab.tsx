import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { isCommunityPhoto } from "@/lib/community-photo";

type Suggestion={id:string;nome_local:string;distrito:string;concelho:string;descricao:string|null;categoria_sugerida:string|null;gratuito:boolean|null;link_google_maps:string|null;estado:string;foto_sha256:string|null;foto_declaracao:boolean;contribuicao_slug:string|null};
export function CrmCommunityTab({onRefresh}:{onRefresh:()=>Promise<void>}) {
  const [rows,setRows]=useState<Suggestion[]>([]);
  const [filter,setFilter]=useState("pendente");
  const [selected,setSelected]=useState<string|null>(null);
  const [photo,setPhoto]=useState<string|null>(null);
  const [duplicates,setDuplicates]=useState(0);
  const [busy,setBusy]=useState(false);
  const [msg,setMsg]=useState("");
  const [confirmed,setConfirmed]=useState(false);
  async function load() {
    if(!supabase)return;
    const {data,error}=await supabase.from("sugestoes_comunidade").select("id,nome_local,distrito,concelho,descricao,categoria_sugerida,gratuito,link_google_maps,estado,foto_sha256,foto_declaracao,contribuicao_slug").eq("estado",filter).order("created_at",{ascending:false}).limit(100);
    if(error){setMsg("Não foi possível carregar sugestões: "+error.message);return;}
    setRows((data??[]) as Suggestion[]);
  }
  useEffect(()=>{setSelected(null);setPhoto(null);setConfirmed(false);void load();},[filter]);
  async function inspect(row:Suggestion){
    if(!supabase)return;
    setSelected(row.id);setPhoto(null);setConfirmed(false);setDuplicates(0);setBusy(true);setMsg("");
    try {
      if(row.foto_sha256){
        const {data,error}=await supabase.from("sugestoes_comunidade").select("foto_original").eq("id",row.id).single();
        if(error||!data?.foto_original||!isCommunityPhoto(data.foto_original)){setMsg("O ficheiro não pôde ser validado.");return;}
        setPhoto(data.foto_original);
        const {count,error:duplicateError}=await supabase.from("sugestoes_comunidade").select("id",{count:"exact",head:true}).eq("foto_sha256",row.foto_sha256);
        if(duplicateError)setMsg("Não foi possível verificar duplicados.");
        else setDuplicates(Math.max(0,(count??1)-1));
      }
    }finally{setBusy(false);}
  }
  async function review(row:Suggestion,approve:boolean){
    if(!supabase|| (approve&&(!confirmed||(row.foto_sha256&&!photo))))return;
    if(!window.confirm(approve?"Aprovar a contribuição? A fotografia não será publicada automaticamente.":"Rejeitar esta sugestão?"))return;
    setBusy(true);setMsg("");
    try{
      const {data,error}=await supabase.rpc("pt365_rever_sugestao_comunidade",{p_id:row.id,p_aprovar:approve});
      if(error||data!==true){setMsg(error?.message||"Revisão não confirmada.");return;}
      setSelected(null);setPhoto(null);setConfirmed(false);await load();await onRefresh();
      setMsg(approve?"Sugestão aprovada. Podes usar os dados no editor de fichas; a fotografia continua privada.":"Sugestão rejeitada.");
    }finally{setBusy(false);}
  }
  const item=rows.find(row=>row.id===selected);
  return <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
    <div><h2 className="font-display text-xl font-bold text-primary">Sugestões da comunidade</h2><p className="mt-1 text-sm text-muted-foreground">Locais e fotografias enviados por visitantes e embaixadores. Verifica direitos de utilização, localização e conteúdo antes de aprovar. A aprovação não publica automaticamente.</p></div>
    <div className="flex flex-wrap gap-2">{["pendente","aprovado","rejeitado"].map(state=><Button key={state} size="sm" variant={filter===state?"default":"outline"} onClick={()=>setFilter(state)} disabled={busy}>{state}</Button>)}</div>
    {msg&&<p role="status" className="rounded-lg bg-muted p-3 text-sm">{msg}</p>}
    <div className="grid gap-3 lg:grid-cols-2"><div className="space-y-2">{rows.length===0&&<p className="text-sm text-muted-foreground">Sem sugestões neste estado.</p>}{rows.map(row=><button type="button" disabled={busy} key={row.id} onClick={()=>void inspect(row)} className={"block w-full rounded-lg border p-3 text-left hover:border-primary "+(selected===row.id?"border-primary bg-sand":"")}><strong>{row.nome_local}</strong><p className="text-sm text-muted-foreground">{row.concelho} · {row.distrito} · {row.foto_sha256?"Com fotografia":"Sem fotografia"}{row.contribuicao_slug?" · Embaixador":""}</p></button>)}</div>
    {item&&<div className="space-y-3 rounded-lg border p-3"><h3 className="font-bold">{item.nome_local}</h3><p className="text-sm">{item.descricao||"Sem descrição."}</p><p className="text-sm">{item.categoria_sugerida||"Categoria a confirmar"} · {item.gratuito?"Acesso livre indicado":"Confirmar acesso"}</p>{item.link_google_maps&&/^https?:\/\//i.test(item.link_google_maps)&&<a className="text-sm underline" href={item.link_google_maps} target="_blank" rel="noreferrer">Ver localização indicada</a>}
    {photo&&<><figure className="space-y-1"><img src={photo} alt={"Fotografia enviada para "+item.nome_local} className="max-h-80 w-full rounded-lg object-contain bg-muted"/><figcaption className="text-sm"><strong>{item.nome_local}</strong><span className="block text-xs text-muted-foreground">{item.concelho} · Nome indicado pelo autor da sugestão</span></figcaption></figure><a href={photo} download={"sugestao-"+item.id+"."+ (photo.startsWith("data:image/png")?"png":photo.startsWith("data:image/webp")?"webp":"jpg")} className="block text-sm text-primary underline">Descarregar ficheiro original</a><p className="text-sm">{item.foto_declaracao?"O autor declarou ter tirado a fotografia e autorizado a utilização.":"Sem declaração."} {duplicates>0?"Atenção: "+duplicates+" outro(s) ficheiro(s) idêntico(s).":"Não foram detetados ficheiros idênticos na consulta."} Isto não comprova autoria. Podes verificar através de pesquisa inversa e informação do ficheiro.</p></>}
    {item.estado==="pendente"&&<><label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Confirmei a informação e, quando aplicável, os direitos e a autenticidade da foto.</label><div className="flex gap-2"><Button disabled={busy||!confirmed||Boolean(item.foto_sha256&&!photo)} onClick={()=>void review(item,true)}>Aprovar</Button><Button disabled={busy} variant="outline" onClick={()=>void review(item,false)}>Rejeitar</Button></div></>}</div>}</div>
  </section>;
}
