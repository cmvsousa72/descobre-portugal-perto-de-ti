import { useEffect,useState } from "react";
import { QrCode,MapPin,Mail,Phone,Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { areaByKey,areaKey,DISCOVERY_AREAS,type DiscoveryArea } from "@/lib/discovery-context";
import { qrPartnerUrl,qrListingActive,validQrPhoto,readQrDirectory,publicQrContacts,type QrPartner,type QrDirectoryFilters } from "@/lib/qr-partners";
import { useLanguage } from "@/lib/i18n";
import { NATIONAL_DISTRICTS } from "@/data/distritos";
import { BUSINESS_CATEGORIES,businessCategoryFromText,businessCategoryLabel,type BusinessCategory } from "@/lib/business-categories";
import { getParishesForArea } from "@/lib/home-feed.functions";

function QrPartnerImage({row}:{row:QrPartner}){
  const [qr,setQr]=useState("");const [broken,setBroken]=useState(false);
  useEffect(()=>{let alive=true;setQr("");setBroken(false);
    void import("qrcode").then(({toDataURL})=>toDataURL(qrPartnerUrl(row),{width:192,margin:2,errorCorrectionLevel:"M"})).then(value=>{if(alive)setQr(value);}).catch(()=>{});
    return()=>{alive=false;};
  },[row.id,row.nome,row.area,row.categoria,row.afiliado_ref,row.imagem_url]);
  return row.imagem_url&&validQrPhoto(row.imagem_url)&&!broken
    ? <img src={row.imagem_url} alt={row.nome} loading="lazy" decoding="async" className="h-24 w-24 rounded-lg object-cover" onError={()=>setBroken(true)}/>
    : qr?<img src={qr} alt={"QR Portugal365 — "+row.nome} width={96} height={96} loading="lazy" className="h-24 w-24 rounded-lg bg-white object-contain"/>:<QrCode className="h-12 w-12 text-primary"/>;
}


interface Props {
  compact?:boolean;
  territory?:DiscoveryArea|null;
  districtFilter?:string;
  parishFilter?:string;
  categoryFilter?:BusinessCategory|"all";
  queryFilter?:string;
}
export function QrPartnerDirectory({compact=false,territory=null,districtFilter="",parishFilter="",categoryFilter="all",queryFilter=""}:Props){
  const {lang,t}=useLanguage();const pt=lang==="pt";
  const [rows,setRows]=useState<QrPartner[]>([]),[loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[v2,setV2]=useState(false);
  const [district,setDistrict]=useState(""),[area,setArea]=useState(""),[category,setCategory]=useState<BusinessCategory|"">("");
  const [queryInput,setQueryInput]=useState(""),[query,setQuery]=useState(""),[parishInput,setParishInput]=useState(""),[parish,setParish]=useState("");
  const [parishes,setParishes]=useState<string[]>([]),[page,setPage]=useState(0),[more,setMore]=useState(false);
  const [clock,setClock]=useState(0);
  const pageSize=compact?4:12;
  const wantedDistrict=compact?(territory?.district??(districtFilter==="all"?"":districtFilter)):district;
  const wantedArea=compact?(territory?areaKey(territory):""):area;
  const wantedParish=compact?(parishFilter==="all"?"":parishFilter):parish;
  const wantedCategory=compact?(categoryFilter==="all"?"":categoryFilter):category;
  const wantedQuery=compact?queryFilter:query;
  useEffect(()=>{
    let alive=true;
    setLoading(true);setFailed(false);
    const filters:QrDirectoryFilters={district:wantedDistrict,area:wantedArea,parish:wantedParish,category:wantedCategory,query:wantedQuery};
    void readQrDirectory(filters,page,pageSize).then(result=>{
      if(!alive)return;
      setRows(result.rows);setMore(result.more);setV2(result.v2);
    }).catch(()=>{if(alive){setRows([]);setMore(false);setFailed(true);}}).finally(()=>{if(alive)setLoading(false);});
    return()=>{alive=false;};
  },[wantedDistrict,wantedArea,wantedParish,wantedCategory,wantedQuery,page,pageSize]);
  useEffect(()=>{
    if(compact)return;
    let active=true;setParishes([]);
    const selected=areaByKey(area);
    void getParishesForArea({data:{district:district||selected?.district||"all",municipality:selected?.municipality??"all"}}).then(list=>{if(active)setParishes(list);}).catch(()=>{});
    return()=>{active=false;};
  },[compact,district,area]);
  useEffect(()=>{
    const update=()=>setClock(Date.now());
    update(); const ticker=window.setInterval(update,15000);
    const next=rows.map(row=>Date.parse(row.expira_em)).filter(ts=>ts>Date.now()).sort((a,b)=>a-b)[0];
    const expiry=next&&next-Date.now()<2147483647?window.setTimeout(update,Math.max(0,next-Date.now()+10)):undefined;
    return()=>{window.clearInterval(ticker);if(expiry)window.clearTimeout(expiry);};
  },[rows]);
  if(compact&&(loading||failed||!rows.length))return null;
  const districts=NATIONAL_DISTRICTS;
  const municipalities=DISCOVERY_AREAS.filter(item=>!district||item.district===district);
  const parishChoices=[...new Set([...parishes,...rows.map(row=>row.freguesia??"").filter(Boolean)])].sort((a,b)=>a.localeCompare(b,"pt"));
  return <section id={compact?undefined:"parceiros-qr"} className="mt-7 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-display text-xl font-bold text-primary">{pt?"Parceiros Plano 0 · QR Grátis":"Plan 0 partners · Free QR"}</h2><p className="text-xs text-muted-foreground">{v2?(pt?"Fichas comerciais não verificadas. Os contactos autorizados ficam disponíveis durante 30 dias; depois permanece a ficha e o QR.":"Unverified listings. Authorised contacts are available for 30 days; the listing and QR remain afterwards."):(pt?"Estabelecimentos que aderiram ao QR Grátis. Pré-adesões não verificadas.":"Businesses using the free QR kit. Unverified trial listings.")}</p></div><a href={compact?"/empresas#parceiros-qr":"/kit-qr"} className="text-sm font-bold text-primary underline">{compact?(pt?"Ver todos":"View all"):(pt?"Criar ficha grátis":"Create free listing")}</a></div>
    {!compact&&<form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={event=>{event.preventDefault();setQuery(queryInput.trim());setParish(parishInput.trim());setPage(0);}}>
      <label className="text-xs font-medium">{pt?"Distrito / região":"District / region"}<select className="mt-1 h-10 w-full rounded-md border bg-background px-2" value={district} onChange={event=>{setDistrict(event.target.value);setArea("");setParish("");setParishInput("");setPage(0);}}><option value="">{pt?"Todos":"All"}</option>{districts.map(d=><option key={d.id} value={d.id}>{t(d.label)}</option>)}</select></label>
      <label className="text-xs font-medium">{pt?"Concelho":"Municipality"}<select className="mt-1 h-10 w-full rounded-md border bg-background px-2" value={area} onChange={event=>{setArea(event.target.value);setParish("");setParishInput("");setPage(0);}}><option value="">{pt?"Todos":"All"}</option>{municipalities.map(item=><option key={areaKey(item)} value={areaKey(item)}>{item.municipality}{!district?" · "+(districts.find(d=>d.id===item.district)?.label.pt??item.district):""}</option>)}</select></label>
      <label className="text-xs font-medium">{pt?"Categoria":"Category"}<select className="mt-1 h-10 w-full rounded-md border bg-background px-2" value={category} onChange={event=>{setCategory(event.target.value as BusinessCategory|"");setPage(0);}}><option value="">{pt?"Todas":"All"}</option>{BUSINESS_CATEGORIES.map(item=><option key={item.id} value={item.id}>{t(item.label)}</option>)}</select></label>
      <label className="text-xs font-medium">{pt?"Freguesia":"Parish"}<Input className="mt-1" list="qr-directory-parishes" value={parishInput} onChange={event=>setParishInput(event.target.value)} maxLength={120} placeholder={pt?"Todas as freguesias":"All parishes"}/><datalist id="qr-directory-parishes">{parishChoices.map(item=><option key={item} value={item}/>)}</datalist></label>
      <label className="text-xs font-medium">{pt?"Nome, localidade ou categoria":"Name, town or category"}<Input className="mt-1" value={queryInput} onChange={event=>setQueryInput(event.target.value)} maxLength={120} placeholder={pt?"Pesquisar parceiro":"Search partner"}/></label>
      <div className="flex items-end gap-2"><Button type="submit" className="flex-1">{pt?"Pesquisar":"Search"}</Button><Button type="button" variant="outline" onClick={()=>{setDistrict("");setArea("");setCategory("");setParish("");setParishInput("");setQuery("");setQueryInput("");setPage(0);}}>{pt?"Limpar":"Clear"}</Button></div>
    </form>}
    {loading?<p className="text-sm text-muted-foreground">{pt?"A carregar…":"Loading…"}</p>:failed?<p role="status" className="text-sm text-muted-foreground">{pt?"Parceiros temporariamente indisponíveis.":"Partners temporarily unavailable."}</p>:!rows.length?<p className="text-sm text-muted-foreground">{pt?"Não existem parceiros neste filtro.":"No partners for these filters."}</p>:<div className={compact?"grid gap-3 sm:grid-cols-2 lg:grid-cols-4":"grid gap-3 sm:grid-cols-2 lg:grid-cols-3"}>{rows.map(row=>{
      const active=qrListingActive(row,clock||Date.now());
      const contacts=publicQrContacts(row,clock||Date.now());
      return <article key={row.id} className="flex min-w-0 flex-col gap-3 rounded-xl border bg-background p-3">
        <div className="flex min-w-0 items-center gap-3"><div className="flex h-24 w-24 shrink-0 items-center justify-center"><QrPartnerImage row={row}/></div>
        <div className="min-w-0"><span className="text-[10px] font-bold text-primary">{!v2?(pt?"PRÉ-ADESÃO":"TRIAL LISTING"):active?(pt?"PLANO 0":"PLAN 0"):(pt?"PLANO 0 · SEM CONTACTOS":"PLAN 0 · NO CONTACTS")}</span><h3 className="break-words font-display font-bold leading-tight">{row.nome}</h3><p className="mt-1 break-words text-xs text-muted-foreground">{businessCategoryLabel(row.categoria_fixa??businessCategoryFromText(row.categoria),pt?"pt":"en")}</p><p className="mt-1 flex gap-1 text-xs"><MapPin className="h-3 w-3 shrink-0"/>{[areaByKey(row.area)?.municipality??row.area,row.freguesia].filter(Boolean).join(" · ")}</p><a className="mt-2 inline-block text-xs font-semibold text-primary underline" href={qrPartnerUrl(row)}>{pt?"Explorar com o QR":"Explore with QR"}</a></div></div>
        {(contacts.email||contacts.phone||contacts.website)&&<div className="flex flex-wrap gap-2 border-t pt-2 text-xs">
          {contacts.phone&&<a className="inline-flex items-center gap-1 font-semibold text-primary underline" href={"tel:"+contacts.phone}><Phone className="h-3 w-3"/>{pt?"Telefone":"Phone"}</a>}
          {contacts.email&&<a className="inline-flex items-center gap-1 font-semibold text-primary underline" href={"mailto:"+contacts.email}><Mail className="h-3 w-3"/>Email</a>}
          {contacts.website&&<a className="inline-flex items-center gap-1 font-semibold text-primary underline" href={contacts.website} target="_blank" rel="noopener noreferrer"><Globe className="h-3 w-3"/>Website</a>}
        </div>}
      </article>;
    })}</div>}
    {!compact&&<div className="flex justify-between"><Button size="sm" variant="outline" disabled={!page||loading} onClick={()=>setPage(p=>p-1)}>{pt?"Anterior":"Previous"}</Button><Button size="sm" variant="outline" disabled={!more||loading} onClick={()=>setPage(p=>p+1)}>{pt?"Seguinte":"Next"}</Button></div>}
  </section>;
}
