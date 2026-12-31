import { useEffect,useMemo,useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CrmPlaceRecord } from "@/lib/crm-curadoria";
import { isPhotoProductionHost,validPhotoAddress } from "@/lib/crm-photos";
import { supabase } from "@/lib/supabase";
type Status="pendente"|"aprovado"|"rejeitado"|"publicado"|"erro";
type Post={id?:string;tabela_origem:string;local_slug:string;local_nome:string;distrito:string|null;concelho:string|null;imagem_url:string;legendas:Record<string,string>;hashtags:string;plataformas:string[];estado:Status;agendado_para:string|null;publicado_em:string|null;link_destino:string};
const LANGS=["pt","en","fr","es","de"] as const;
const CHANNELS=["instagram","facebook"] as const;
const blank=(place:CrmPlaceRecord):Post=>({tabela_origem:place.tabela,local_slug:place.slug,local_nome:place.nome,distrito:place.distrito,concelho:place.concelho,imagem_url:place.imagem_url,legendas:{pt:`${place.nome} · ${place.concelho}\n\n${place.descricao||""}\n\nDescobre Portugal perto de ti, no Portugal365.`},hashtags:"#Portugal365 #DescobrePortugal #Portugal",plataformas:["instagram","facebook"],estado:"pendente",agendado_para:null,publicado_em:null,link_destino:`https://portugal365.pt/local/${encodeURIComponent(place.slug)}`});
const statuses:Record<Status,string>={pendente:"Rascunho",aprovado:"Aprovado",rejeitado:"Rejeitado",publicado:"Publicado manualmente",erro:"Erro"};
export function CrmMarketingStudio({places}:{places:CrmPlaceRecord[]}){
  const [rows,setRows]=useState<Post[]>([]);const [draft,setDraft]=useState<Post|null>(null);const [query,setQuery]=useState("");const [lang,setLang]=useState<string>("pt");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);const [ready,setReady]=useState(false);
  const test=typeof window==="undefined"||!isPhotoProductionHost(window.location.hostname);
  async function load(){if(!supabase){setMessage("Supabase indisponível.");return;}setBusy(true);setReady(false);try{
    const [posts,admin]=await Promise.all([supabase.from("marketing_posts").select("id,tabela_origem,local_slug,local_nome,distrito,concelho,imagem_url,legendas,hashtags,plataformas,estado,agendado_para,publicado_em,link_destino").order("created_at",{ascending:false}).limit(250),supabase.rpc("pt365_is_admin")]);
    if(posts.error){setMessage("Não foi possível consultar os posts: "+posts.error.message);return;}
    setRows((posts.data??[]).map(row=>({...row,legendas:row.legendas??{},hashtags:row.hashtags??"",link_destino:row.link_destino??""}) as Post));
    setReady(!admin.error && admin.data===true);
    if(!test&&(admin.error||admin.data!==true))setMessage("Não foi possível confirmar a autorização de escrita de administrador.");
  }catch(error){setMessage(error instanceof Error?error.message:"Não foi possível carregar o calendário editorial.");}finally{setBusy(false);}}
  useEffect(()=>{void load();},[]);
  const candidates=useMemo(()=>places.filter(p=>p.estado_funcionamento==="ativo"&&p.slug&&validPhotoAddress(p.imagem_url)&&[p.nome,p.concelho,p.distrito].join(" ").toLowerCase().includes(query.toLowerCase())).slice(0,30),[places,query]);
  const patch=(p:Partial<Post>)=>setDraft(old=>old?{...old,...p}:old);
  async function save(status:Status){
    if(!draft||!draft.legendas["pt"]?.trim()||!validPhotoAddress(draft.imagem_url)||!draft.plataformas.length){setMessage("Escolhe uma ficha real, uma legenda PT, uma imagem válida e pelo menos uma plataforma.");return;}
    if(status==="publicado"&&!window.confirm("Confirmas que já publicaste manualmente nas redes escolhidas? Nenhuma publicação é enviada por esta ferramenta."))return;
    const updated={...draft,estado:status,publicado_em:status==="publicado"?new Date().toISOString():null};
    if(test){const id=draft.id??crypto.randomUUID();setRows(old=>[{...updated,id},...old.filter(r=>r.id!==id)]);setDraft({...updated,id});setMessage("Simulação guardada nesta sessão.");return;}
    if(!ready||!supabase)return;setBusy(true);
    try{const {id,...payload}=updated;const result=id?await supabase.from("marketing_posts").update(payload).eq("id",id).select("id"):await supabase.from("marketing_posts").insert(payload).select("id");
      if(result.error||result.data?.length!==1)throw new Error(result.error?.message??"Alteração não confirmada.");
      setDraft({...updated,id:String(result.data[0]?.id)});setMessage("Post guardado no calendário editorial.");await load();
    }catch(e){setMessage(e instanceof Error?e.message:"Erro.");}finally{setBusy(false);}
  }
  async function copy(){if(!draft)return;try{await navigator.clipboard.writeText([draft.legendas[lang]??draft.legendas["pt"],draft.hashtags,draft.link_destino].filter(Boolean).join("\n\n"));setMessage("Legenda copiada. Cola-a na rede social e publica manualmente.");}catch{setMessage("Não foi possível copiar. Seleciona o texto da legenda manualmente.");}}
  return <section className="space-y-4"><h2 className="font-display text-2xl font-bold">Marketing e calendário editorial</h2><p className="text-sm text-muted-foreground">Usa fotografias e descrições reais do guia, prepara legendas e aprova conteúdos. A publicação nas redes continua manual; não requer IA nem uma subscrição. {test?"Versão de teste: alterações locais.":!ready?"A escrita fica bloqueada quando não é possível confirmar o acesso de administrador.":""}</p>
    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]"><div className="space-y-3"><h3 className="font-semibold">Criar a partir de uma ficha</h3><Input placeholder="Pesquisar lugar ou concelho" value={query} onChange={e=>setQuery(e.target.value)}/><div className="max-h-60 space-y-1 overflow-y-auto">{candidates.map(p=><button className="block w-full rounded-lg border p-2 text-left text-sm hover:bg-muted" key={p.id} onClick={()=>{setDraft(blank(p));setLang("pt");}}>{p.nome} · {p.concelho}</button>)}</div>
    <h3 className="font-semibold">Fila editorial</h3>{rows.map((post,i)=><button type="button" className="block w-full rounded-xl border bg-card p-3 text-left" key={post.id??i} onClick={()=>{setDraft(post);setLang("pt");}}><strong>{post.local_nome}</strong><p className="text-xs text-muted-foreground">{statuses[post.estado]??post.estado} · {post.agendado_para?new Date(post.agendado_para).toLocaleString("pt-PT"):"Sem data"}</p></button>)}</div>
    <div className="space-y-3 rounded-xl border bg-card p-4">{draft?<><h3 className="font-display text-lg font-bold">{draft.local_nome}</h3>{validPhotoAddress(draft.imagem_url)&&<img loading="lazy" src={draft.imagem_url} alt={draft.local_nome} className="aspect-video w-full rounded-xl object-cover"/>}
      <label className="block text-sm">Idioma da legenda<select className="block h-10 w-full rounded-md border" value={lang} onChange={e=>setLang(e.target.value)}>{LANGS.map(l=><option key={l}>{l}</option>)}</select></label>
      <label className="block text-sm">Legenda<Textarea rows={7} maxLength={2200} value={draft.legendas[lang]??""} onChange={e=>patch({legendas:{...draft.legendas,[lang]:e.target.value}})}/></label>
      <label className="block text-sm">Hashtags<Input value={draft.hashtags} onChange={e=>patch({hashtags:e.target.value})}/></label>
      <label className="block text-sm">Data prevista (não publica automaticamente)<Input type="datetime-local" value={draft.agendado_para?new Date(new Date(draft.agendado_para).getTime()-new Date(draft.agendado_para).getTimezoneOffset()*60000).toISOString().slice(0,16):""} onChange={e=>patch({agendado_para:e.target.value?new Date(e.target.value).toISOString():null})}/></label>
      <div className="flex flex-wrap gap-3">{CHANNELS.map(channel=><label key={channel} className="flex gap-2 text-sm"><input type="checkbox" checked={draft.plataformas.includes(channel)} onChange={e=>patch({plataformas:e.target.checked?[...draft.plataformas,channel]:draft.plataformas.filter(c=>c!==channel)})}/>{channel}</label>)}</div>
      <p className="text-xs text-muted-foreground">Confirma os direitos da fotografia e a informação antes de publicar fora do Portugal365.</p>
      <div className="flex flex-wrap gap-2"><Button variant="outline" type="button" disabled={busy||(!test&&!ready)} onClick={()=>void save("pendente")}>Gravar</Button><Button disabled={busy||(!test&&!ready)} onClick={()=>void save("aprovado")}>Aprovar</Button><Button variant="outline" onClick={()=>void copy()}>Copiar legenda</Button><Button variant="outline" disabled={busy||(!test&&!ready)} onClick={()=>void save("publicado")}>Marcar publicado</Button><Button variant="ghost" onClick={()=>setDraft(null)}>Descartar</Button></div></>:<p className="text-sm text-muted-foreground">Seleciona uma ficha com fotografia ou um post existente.</p>}{message&&<p role="status" className="rounded-lg bg-muted p-3 text-sm">{message}</p>}</div></div>
  </section>;
}
