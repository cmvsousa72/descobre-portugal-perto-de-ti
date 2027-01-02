import {useEffect,useRef,useState} from "react";
import type {Map as LeafletMap,LayerGroup} from "leaflet";
import type {AffiliateContact} from "@/lib/affiliate-cabinet";
import {contactLabel} from "@/lib/affiliate-cabinet";
type Props={contacts:AffiliateContact[];draft:AffiliateContact|null;onPick:(lat:number,lng:number)=>void;onSelect:(contact:AffiliateContact)=>void};
export function AffiliateContactsMap({contacts,draft,onPick,onSelect}:Props){
 const container=useRef<HTMLDivElement>(null),map=useRef<LeafletMap|null>(null),layer=useRef<LayerGroup|null>(null);
 const [ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 const callbacks=useRef({draft,onPick,onSelect});callbacks.current={draft,onPick,onSelect};
 useEffect(()=>{let active=true;void import("leaflet").then(L=>{
  if(!active||!container.current)return;
  const m=L.map(container.current,{center:[39.4,-8.2],zoom:6,scrollWheelZoom:false});
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap contributors",maxZoom:19}).addTo(m);
  map.current=m;layer.current=L.layerGroup().addTo(m);
  m.on("click",event=>{if(callbacks.current.draft)callbacks.current.onPick(Number(event.latlng.lat.toFixed(6)),Number(event.latlng.lng.toFixed(6)));});
  setReady(true);
 }).catch(()=>{if(active)setFailed(true);});return()=>{active=false;map.current?.remove();map.current=null;layer.current=null;};},[]);
 useEffect(()=>{if(!ready)return;let active=true;void import("leaflet").then(L=>{
  if(!active||!layer.current||!map.current)return;
  layer.current.clearLayers();
  for(const c of contacts){if(c.local_lat===null||c.local_lng===null)continue;const marker=L.circleMarker([c.local_lat,c.local_lng],{radius:8,color:"#fff",weight:2,fillColor:c.estado==="ganho"?"#217347":c.estado==="perdido"?"#777":"#174d3c",fillOpacity:1});const label=document.createElement("span");label.textContent=c.entidade+" · "+contactLabel(c.estado);marker.bindTooltip(label);marker.on("click",()=>callbacks.current.onSelect(c));marker.addTo(layer.current);}
  if(draft?.local_lat!=null&&draft.local_lng!=null)L.circleMarker([draft.local_lat,draft.local_lng],{radius:11,color:"#dd9b29",fillOpacity:.4}).addTo(layer.current);
 });return()=>{active=false;};},[ready,contacts,draft?.local_lat,draft?.local_lng]);
 useEffect(()=>{if(!ready)return;const points=contacts.filter(c=>c.local_lat!=null&&c.local_lng!=null).map(c=>[c.local_lat!,c.local_lng!] as [number,number]);if(points.length)map.current?.fitBounds(points,{padding:[28,28],maxZoom:13});},[ready,contacts]);
 return <div className="space-y-2"><div ref={container} className="h-72 rounded-xl border bg-muted relative z-0" aria-label="Mapa privado de contactos comerciais"/>{failed?<p className="text-sm text-destructive">Mapa indisponível. Continua a usar a lista e as coordenadas.</p>:<p className="text-xs text-muted-foreground">{draft?"Clica no mapa para marcar a localização comercial (ou indica as coordenadas abaixo).":"Os contactos com coordenadas aparecem no mapa. Seleciona um marcador para editar."}</p>}</div>;
}

