export interface WikiPhotoCandidate {
  title: string;
  description: string;
  author: string;
  license: string;
  sourceUrl: string;
  thumbUrl: string;
  fullUrl: string;
}

type CommonsPage = {
  title?: string;
  index?: number;
  imageinfo?: Array<{
    url?: string;
    thumburl?: string;
    descriptionurl?: string;
    extmetadata?: Record<string, { value?: string }>;
  }>;
};

const plain = (value: unknown) => typeof value === "string" ? value
  .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
  .replace(/<[^>]*>/g, " ")
  .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/g, entity => ({ "&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'","&nbsp;":" ","&#39;":"'" }[entity] ?? entity))
  .replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (original, number:string) => {
    const n=number[0]?.toLowerCase()==="x"?parseInt(number.slice(1),16):Number(number);
    return n>=0&&n<=0x10ffff?String.fromCodePoint(n):original;
  }).replace(/\s+/g," ").trim() : "";

function safeSource(value: string | undefined, host:string): string {
  try {const url=new URL(value??"");return url.protocol==="https:"&&url.hostname===host&&!url.username&&!url.password?url.href:"";}catch{return "";}
}

/** Captions come from the source, not a guess based on the place being reviewed. */
export function commonsCandidates(pages: CommonsPage[]): WikiPhotoCandidate[] {
  const seen=new Set<string>();
  const result:WikiPhotoCandidate[]=[];
  for(const page of [...pages].sort((a,b)=>(a.index??999)-(b.index??999))){
    const raw=page.title??"";
    if(!/^File:.+\.(jpe?g|png|webp)$/i.test(raw)||/\b(mapa|map|logo|bandeira|flag|brasão|coat of arms)\b/i.test(raw.replaceAll("_"," ")))continue;
    const info=page.imageinfo?.[0];
    const fullUrl=safeSource(info?.url,"upload.wikimedia.org");
    const thumbUrl=safeSource(info?.thumburl,"upload.wikimedia.org");
    if(!fullUrl||!thumbUrl||seen.has(fullUrl))continue;
    const meta=info?.extmetadata;
    const title=plain(raw.replace(/^File:/i,"").replace(/\.[^.]+$/,"").replaceAll("_"," "));
    const sourceUrl=safeSource(info?.descriptionurl,"commons.wikimedia.org")||"https://commons.wikimedia.org/wiki/"+encodeURIComponent(raw.replaceAll(" ","_"));
    seen.add(fullUrl);
    result.push({title:title||"Ficheiro sem título",description:plain(meta?.["ImageDescription"]?.value).slice(0,600),author:plain(meta?.["Artist"]?.value).slice(0,180),license:plain(meta?.["LicenseShortName"]?.value).slice(0,80),sourceUrl,thumbUrl,fullUrl});
  }
  return result.slice(0,12);
}

export async function searchWikimediaForPlace(nome:string,concelho:string,_latitude?:string,_longitude?:string,customTerm?:string,signal?:AbortSignal):Promise<WikiPhotoCandidate[]>{
  const term=(customTerm?.trim()||[nome,concelho].filter(Boolean).join(" ")).slice(0,180);
  if(!term)return [];
  const params=new URLSearchParams({action:"query",generator:"search",gsrsearch:term,gsrnamespace:"6",gsrlimit:"12",prop:"imageinfo",iiprop:"url|extmetadata",iiurlwidth:"800",iiextmetadatalanguage:"pt",iiextmetadatafilter:"ImageDescription|Artist|LicenseShortName",format:"json",formatversion:"2",origin:"*"});
  const response=await fetch("https://commons.wikimedia.org/w/api.php?"+params,{...(signal?{signal}:{})});
  if(!response.ok)throw new Error("Não foi possível consultar o Commons.");
  const json=await response.json() as {error?:unknown;query?:{pages?:CommonsPage[]}};
  if(json.error)throw new Error("Não foi possível consultar o Commons.");
  return commonsCandidates(Array.isArray(json.query?.pages)?json.query.pages:[]);
}

export function suggestionCredit(photo:WikiPhotoCandidate){
  return [photo.title,photo.author&&"Autor: "+photo.author,photo.license&&"Licença: "+photo.license,"Fonte: "+photo.sourceUrl].filter(Boolean).join(" · ").slice(0,1000);
}
