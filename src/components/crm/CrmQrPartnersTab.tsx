import { useEffect,useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { QR_PARTNER_COLUMNS,qrListingActive,qrPartnerUrl,validQrPhoto,qrUpgradeUrl,plan0Available,type QrPartner,type QrAction } from "@/lib/qr-partners";
import { areaByKey,normalizeArea } from "@/lib/discovery-context";
import { lisbonDate } from "@/lib/municipal-agenda";
import { type CrmEmpresaRecord } from "@/lib/crm-curadoria";
import { CrmPhotoLibrary } from "@/components/crm/CrmPhotoLibrary";

const EVENTS:QrAction[]=["qr_download","qr_open","qr_print","qr_share"];
const LABELS:Record<QrAction,string>={qr_download:"Downloads",qr_open:"Aberturas",qr_print:"Impressão",qr_share:"Partilhas"};
const PAGE=20,PAID=["comercio_local","operador_turistico","multi_experiencia","profissional","destaque"];
type Metric={parceiro_id:string;evento:QrAction;total:number};
type Conversion={parceiro_id:string;empresa_id:string|null;confirmado_em:string};
type AdminContact={parceiro_id:string;categoria_fixa:string;freguesia:string;email:string;telefone:string;website:string;contactos_autorizados:boolean;contactos_expiram_em:string};
export function CrmQrPartnersTab({empresas,production}:{empresas:CrmEmpresaRecord[];production:boolean}){
  const [rows,setRows]=useState<QrPartner[]>([]),[metrics,setMetrics]=useState<Metric[]>([]),[conversions,setConversions]=useState<Conversion[]>([]);
  const [page,setPage]=useState(0),[search,setSearch]=useState(""),[query,setQuery]=useState(""),[more,setMore]=useState(false),[count,setCount]=useState(0);
  const [contacts,setContacts]=useState<AdminContact[]>([]),[v2,setV2]=useState(false);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[period,setPeriod]=useState(30);
  const [editing,setEditing]=useState<QrPartner|null>(null),[photo,setPhoto]=useState(""),[library,setLibrary]=useState(false),[empresa,setEmpresa]=useState("");
  async function load(){
    if(!supabase)return;setBusy(true);setMessage("");setMetrics([]);setConversions([]);setContacts([]);
    try{
      let req=supabase.from("pt365_qr_parceiros").select(QR_PARTNER_COLUMNS,{count:"exact"}).order("ativado_em",{ascending:false}).order("id").range(page*PAGE,page*PAGE+PAGE);
      if(query)req=req.ilike("nome","%"+query.replace(/[%_]/g,"")+"%");
      const {data,error,count:total}=await req;
      if(error)throw error;
      const all=(data??[]) as QrPartner[];const shown=all.slice(0,PAGE);setRows(shown);setMore(all.length>PAGE);setCount(total??0);
      const ready=await plan0Available();setV2(ready);
      if(!shown.length)return;
      const ids=shown.map(x=>x.id);
      if(ready){const contactResult=await supabase.from("pt365_qr_contactos").select("parceiro_id,categoria_fixa,freguesia,email,telefone,website,contactos_autorizados,contactos_expiram_em").in("parceiro_id",ids);if(contactResult.error)throw contactResult.error;setContacts((contactResult.data??[]) as AdminContact[]); }
      const start=new Date();start.setDate(start.getDate()-period+1);
      const [c]=await Promise.all([supabase.from("pt365_qr_conversoes").select("parceiro_id,empresa_id,confirmado_em").in("parceiro_id",ids)]);
      if(c.error)throw c.error;setConversions((c.data??[]) as Conversion[]);
      const collected:Metric[]=[];
      for(let offset=0;;offset+=500){
        const {data:m,error:e}=await supabase.from("pt365_qr_metricas").select("parceiro_id,evento,total").in("parceiro_id",ids).gte("dia",lisbonDate(start)).order("parceiro_id").order("dia").order("evento").range(offset,offset+499);
        if(e)throw e;collected.push(...((m??[]) as Metric[]));if((m?.length??0)<500)break;
      }
      setMetrics(collected);
    }catch{setMessage("Não foi possível carregar todos os registos. Confirma a base de dados e as permissões.");}
    finally{setBusy(false);}
  }
  useEffect(()=>{void load();},[page,query,period]);
  async function setHidden(row:QrPartner){
    if(!supabase||!production)return;
    const {error}=await supabase.from("pt365_qr_parceiros").update({oculto:!row.oculto}).eq("id",row.id).select("id").single();
    if(error){setMessage("Não foi possível alterar a visibilidade.");return;}await load();
  }
  async function savePhoto(){
    if(!production||!supabase||!editing||!validQrPhoto(photo)){setMessage("Escolhe uma fotografia da biblioteca oficial ou deixa vazio para mostrar o QR.");return;}
    const {error}=await supabase.from("pt365_qr_parceiros").update({imagem_url:photo}).eq("id",editing.id).select("id").single();
    if(error){setMessage("Não foi possível guardar a fotografia.");return;}setEditing(null);await load();
  }
  async function confirmConversion(){
    if(!production||!supabase||!editing||!empresa)return;
    const {error}=await supabase.rpc("pt365_confirmar_qr_conversao",{p_parceiro:editing.id,p_empresa:empresa});
    if(error){setMessage("Não foi possível confirmar a ligação. Verifica primeiro a adesão ativa.");return;}
    setEditing(null);await load();
  }
  const eligible=empresas.filter(e=>e.estado==="ativo"&&PAID.includes(e.plano));
  const candidates=editing?eligible.filter(e=>normalizeArea(e.nome)===normalizeArea(editing.nome)&&normalizeArea(e.concelho)===normalizeArea(areaByKey(editing.area)?.municipality??"")):[];
  return <section className="space-y-4">
    <div><h2 className="font-display text-2xl font-bold">Plano 0 & QR</h2><p className="text-sm text-muted-foreground">{v2?"As fichas não verificadas permanecem no diretório; a visibilidade dos contactos termina após 30 dias. Os contactos arquivados são exclusivos da Curadoria.":"Pré-adesões não verificadas, válidas por 30 dias. A separação dos contactos aguarda a nova integração."} Conserva o afiliado original; a conversão comercial é manual, após validação do pagamento.</p></div>
    {!production&&<p className="text-xs text-muted-foreground">Pré-visualização: edição de registos reais bloqueada.</p>}
    <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();setQuery(search.trim());setPage(0);}}><Input className="max-w-xs" placeholder="Pesquisar estabelecimento" value={search} onChange={e=>setSearch(e.target.value)}/><Button type="submit" variant="outline">Pesquisar</Button><select aria-label="Período dos indicadores" className="h-10 rounded-md border bg-background px-2" value={period} onChange={e=>setPeriod(Number(e.target.value))}><option value={1}>Hoje</option><option value={30}>Últimos 30 dias</option><option value={365}>Último ano</option></select><Button type="button" variant="outline" onClick={()=>void load()}>Atualizar</Button></form>
    <p className="text-sm text-muted-foreground">{busy?"A consultar…":count+" pré-adesões registadas neste filtro"}</p>{message&&<p role="status" className="text-sm">{message}</p>}
    {rows.map(row=>{const converted=conversions.find(c=>c.parceiro_id===row.id);const contact=contacts.find(item=>item.parceiro_id===row.id);const status=converted?"Conversão confirmada":row.oculto?"Oculta":qrListingActive(row)?"Visível":v2?"Sem contactos públicos":"Expirada";
      return <article key={row.id} className="space-y-3 rounded-xl border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-display text-lg font-bold">{row.nome}</h3><p className="text-xs text-muted-foreground">{row.categoria} · {areaByKey(row.area)?.municipality}{contact?.freguesia?" · "+contact.freguesia:""} · {status}</p><p className="text-xs">{v2?"Visibilidade dos contactos até: ":"Validade: "} {new Date(row.expira_em).toLocaleDateString("pt-PT")} · Afiliado original: <strong>{row.afiliado_ref||"Sem afiliado"}</strong></p>{converted&&<p className="text-xs">Empresa associada: {empresas.find(e=>e.id===converted.empresa_id)?.nome??"Registo não disponível"}</p>}</div><div className="flex flex-wrap gap-2"><Button asChild size="sm" variant="outline"><a href={qrPartnerUrl(row)}>Abrir QR</a></Button><Button asChild size="sm" variant="outline"><a href={qrUpgradeUrl(row)}>Ligação comercial</a></Button><Button size="sm" variant="outline" disabled={!production||!!converted||(!v2&&!row.oculto&&!qrListingActive(row))} onClick={()=>void setHidden(row)}>{row.oculto?"Restaurar":"Ocultar"}</Button><Button size="sm" disabled={!production} onClick={()=>{setEditing(row);setPhoto(row.imagem_url);setEmpresa(converted?.empresa_id??"");setLibrary(false);}}>Gerir ficha</Button></div></div>
      {contact&&<div className="rounded-lg bg-muted p-3 text-xs"><strong>Contactos fornecidos · consulta interna</strong><p>{[contact.email,contact.telefone,contact.website].filter(Boolean).join(" · ")||"Sem contactos"}</p><p>{!row.oculto&&contact.contactos_autorizados&&Date.parse(contact.contactos_expiram_em)>Date.now()?"Autorizados dentro do prazo":"Não públicos"}</p></div>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{EVENTS.map(e=><div key={e} className="rounded-lg bg-muted p-2"><p className="text-xs text-muted-foreground">{LABELS[e]}</p><strong>{busy||message.startsWith("Não foi possível carregar")?"—":metrics.filter(m=>m.parceiro_id===row.id&&m.evento===e).reduce((n,m)=>n+m.total,0)}</strong></div>)}</div></article>;
    })}
    {editing&&<div className="space-y-4 rounded-xl border border-primary/40 bg-card p-4"><div className="flex justify-between"><h3 className="font-semibold">Gerir {editing.nome}</h3><Button size="sm" variant="outline" onClick={()=>setEditing(null)}>Fechar</Button></div><label className="block text-sm">Fotografia própria validada (opcional)<Input value={photo} onChange={e=>setPhoto(e.target.value)} placeholder="Vazio = mostrar QR"/></label><div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>setLibrary(v=>!v)}>Biblioteca</Button><Button size="sm" disabled={!production||!validQrPhoto(photo)} onClick={()=>void savePhoto()}>Guardar imagem</Button></div>{library&&<CrmPhotoLibrary onSelect={url=>{setPhoto(url);setLibrary(false);}}/>}
      <label className="block text-sm">Associar uma adesão comercial já validada<select className="mt-1 block h-10 w-full rounded-md border bg-background px-2" value={empresa} onChange={e=>setEmpresa(e.target.value)}><option value="">Selecionar empresa ativa</option>{candidates.length>0&&<optgroup label="Possíveis correspondências">{candidates.map(e=><option key={e.id} value={e.id}>{e.nome} · {e.concelho}</option>)}</optgroup>}<optgroup label="Restantes empresas ativas">{eligible.filter(e=>!candidates.some(c=>c.id===e.id)).map(e=><option key={e.id} value={e.id}>{e.nome} · {e.concelho}</option>)}</optgroup></select></label><p className="text-xs text-muted-foreground">Confirma apenas depois de verificares a identidade e o pagamento. A ficha temporária fica oculta e a origem do afiliado preservada.</p><Button disabled={!production||!empresa} onClick={()=>void confirmConversion()}>Confirmar conversão</Button></div>}
    <div className="flex justify-between"><Button size="sm" variant="outline" disabled={!page||busy} onClick={()=>setPage(p=>p-1)}>Anterior</Button><Button size="sm" variant="outline" disabled={!more||busy} onClick={()=>setPage(p=>p+1)}>Seguinte</Button></div>
  </section>;
}
