import { useEffect,useState } from "react";
import { QrCode,MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { areaByKey,areaKey,DISCOVERY_AREAS,type DiscoveryArea } from "@/lib/discovery-context";
import { QR_PARTNER_COLUMNS,qrPartnerUrl,qrListingActive,validQrText,validQrPhoto,type QrPartner } from "@/lib/qr-partners";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";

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

export function QrPartnerDirectory({compact=false,territory=null}:{compact?:boolean;territory?:DiscoveryArea|null}){
  const {lang}=useLanguage();const pt=lang==="pt";
  const [rows,setRows]=useState<QrPartner[]>([]);const [loading,setLoading]=useState(true);const [failed,setFailed]=useState(false);
  const [area,setArea]=useState("");const [page,setPage]=useState(0);const [more,setMore]=useState(false);
  const wanted=compact&&territory?areaKey(territory):area;const pageSize=compact?4:12;
  useEffect(()=>{let alive=true;setLoading(true);setFailed(false);
    if(!supabase){setLoading(false);setFailed(true);return;}
    let query=supabase.from("pt365_qr_parceiros").select(QR_PARTNER_COLUMNS).eq("oculto",false).gt("expira_em",new Date().toISOString()).order("ativado_em",{ascending:false}).order("id").range(page*pageSize,page*pageSize+pageSize);
    if(wanted)query=query.eq("area",wanted);
    void query.then(({data,error})=>{if(!alive)return;setLoading(false);setFailed(!!error);const active=((data??[]) as QrPartner[]).filter(row=>qrListingActive(row)&&validQrText(row.nome)&&validQrText(row.categoria));setMore(active.length>pageSize);setRows(active.slice(0,pageSize));});
    return()=>{alive=false;};
  },[wanted,page,pageSize]);
  if(compact&&(loading||failed||!rows.length))return null;
  return <section id={compact?undefined:"parceiros-qr"} className="mt-7 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-display text-xl font-bold text-primary">{pt?"Parceiros QR · Pré-adesões":"QR partners · Trial listings"}</h2><p className="text-xs text-muted-foreground">{pt?"Estabelecimentos que aderiram ao QR Grátis. Dados comerciais fornecidos pelo próprio, ainda não verificados.":"Businesses using the free QR kit. Self-submitted, unverified information."}</p></div><a href={compact?"/empresas#parceiros-qr":"/kit-qr"} className="text-sm font-bold text-primary underline">{compact?(pt?"Ver todos":"View all"):(pt?"Criar ficha grátis":"Create free listing")}</a></div>
    {!compact&&<label className="block text-xs font-medium">{pt?"Concelho":"Municipality"}<select aria-label={pt?"Filtrar pré-adesões por concelho":"Filter trial listings"} className="ml-2 h-9 max-w-full rounded-md border bg-background px-2" value={area} onChange={e=>{setArea(e.target.value);setPage(0);}}><option value="">{pt?"Todos":"All"}</option>{DISCOVERY_AREAS.map(a=><option key={areaKey(a)} value={areaKey(a)}>{a.municipality} · {a.district.replaceAll("_"," ")}</option>)}</select></label>}
    {loading?<p className="text-sm text-muted-foreground">{pt?"A carregar…":"Loading…"}</p>:failed?<p className="text-sm text-muted-foreground">{pt?"Pré-adesões temporariamente indisponíveis.":"Trial listings temporarily unavailable."}</p>:!rows.length?<p className="text-sm text-muted-foreground">{pt?"Ainda não existem pré-adesões neste filtro.":"No trial listings for these filters yet."}</p>:<div className={compact?"grid gap-3 sm:grid-cols-2 lg:grid-cols-4":"grid gap-3 sm:grid-cols-2 lg:grid-cols-3"}>{rows.map(row=><article key={row.id} className="flex min-w-0 items-center gap-3 rounded-xl border bg-background p-3"><div className="flex h-24 w-24 shrink-0 items-center justify-center"><QrPartnerImage row={row}/></div><div className="min-w-0"><span className="text-[10px] font-bold text-primary">{pt?"PRÉ-ADESÃO":"TRIAL LISTING"}</span><h3 className="break-words font-display font-bold leading-tight">{row.nome}</h3><p className="mt-1 break-words text-xs text-muted-foreground">{row.categoria}</p><p className="mt-1 flex gap-1 text-xs"><MapPin className="h-3 w-3 shrink-0"/>{areaByKey(row.area)?.municipality??row.area}</p><a className="mt-2 inline-block text-xs font-semibold text-primary underline" href={qrPartnerUrl(row)}>{pt?"Explorar com o QR":"Explore with QR"}</a></div></article>)}</div>}
    {!compact&&<div className="flex justify-between"><Button size="sm" variant="outline" disabled={!page||loading} onClick={()=>setPage(p=>p-1)}>{pt?"Anterior":"Previous"}</Button><Button size="sm" variant="outline" disabled={!more||loading} onClick={()=>setPage(p=>p+1)}>{pt?"Seguinte":"Next"}</Button></div>}
  </section>;
}
