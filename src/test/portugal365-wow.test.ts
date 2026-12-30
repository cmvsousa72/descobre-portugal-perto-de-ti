import { describe,expect,it } from "vitest";
import { areaKey,areaByKey,resolveDiscoveryArea,readDiscoveryContext,setDiscoveryParams,municipalityPagePath,DISCOVERY_AREAS } from "@/lib/discovery-context";
import { fallbackDistrictConcelhos } from "@/lib/areas";
import { NATIONAL_DISTRICTS } from "@/data/distritos";
import { agendaSchema } from "@/lib/municipal-agenda";
import { passportBackup,parsePassportBackup,mergeSavedPlaces,passportMilestones } from "@/lib/passport-backup";
import { generatePlan,type PlanRequest,fitsCompany } from "@/lib/plan-generator";
import { mapRecursoTuristicoToPlace,normalizeRecursoRow } from "@/lib/recursos-turisticos";
import { shouldRecordMetrics } from "@/lib/pt365-metrics";

describe("QR discovery context",()=>{
  it("supports accents and verified old QR labels",()=>{
    expect(resolveDiscoveryArea("Evora")?.municipality).toBe("Évora");
    expect(readDiscoveryContext(new URLSearchParams("local=Sintra&anfitriao=Casa")).area?.municipality).toBe("Sintra");
  });
  it("uses the canonical route for every municipality in the national list",()=>{
    const expected=new Map(NATIONAL_DISTRICTS.flatMap(d=>fallbackDistrictConcelhos(d.id).map(a=>[d.id+"|"+a.name,"/concelho/"+a.slug] as const)));
    expect(DISCOVERY_AREAS.length).toBe(308);
    const paths=DISCOVERY_AREAS.map(area=>{
      const path=municipalityPagePath(area);
      expect(path).toBe(expected.get(areaKey(area)));
      return path;
    });
    expect(new Set(paths).size).toBe(308);
    expect(municipalityPagePath(resolveDiscoveryArea("Vila Nova de Gaia")!)).toBe("/concelho/vila-nova-de-gaia");
    expect(municipalityPagePath(resolveDiscoveryArea("Lagoa","acores")!)).toBe("/concelho/lagoa-acores");
    expect(municipalityPagePath(resolveDiscoveryArea("Lagoa","faro")!)).toBe("/concelho/lagoa-faro");
  });
  it("does not guess between homonymous municipalities",()=>{
    expect(resolveDiscoveryArea("Lagoa")).toBeNull();
    expect(resolveDiscoveryArea("Lagoa","faro")?.municipality).toBe("Lagoa");
    expect(resolveDiscoveryArea("lagoa","acores")?.municipality).toBe("Lagoa (Açores)");
  });
  it("encodes the verified territory and excludes unrelated names",()=>{
    const area=resolveDiscoveryArea("Silves")!;
    expect(areaByKey(areaKey(area))).toEqual(area);
    expect(readDiscoveryContext(setDiscoveryParams(new URLSearchParams("qr=1"),area))).toEqual({area,fromQr:true});
    expect(resolveDiscoveryArea("uma aldeia inventada")).toBeNull();
  });
  it("does not send live metrics from preview domains",()=>{
    expect(shouldRecordMetrics("portugal365.pt")).toBe(true);
    expect(shouldRecordMetrics("portugal365-test.vercel.app")).toBe(false);
  });
});
describe("passport backup",()=>{
  const a={id:"recurso:1",name:"Jardim",municipality:"Silves",lat:37,lng:-8,district:"faro"};
  const b={...a,id:"recurso:2",name:"Castelo"};
  it("round trips valid local progress and merges without overwriting",()=>{
    const parsed=parsePassportBackup(passportBackup([a,b],[a]));
    expect(parsed.visited.map(x=>x.id)).toEqual([a.id,b.id]);
    expect(mergeSavedPlaces([a],[{...a,name:"Alterado"},b])).toEqual([a,b]);
    expect(passportMilestones([a,b])).toEqual({places:2,municipalities:1,districts:1});
  });
  it("rejects malformed or oversized backups",()=>{
    expect(()=>parsePassportBackup("not json")).toThrow();
    expect(()=>parsePassportBackup(JSON.stringify({version:1,visited:[{...a,lat:123}],itinerary:[]}))).toThrow();
    expect(()=>parsePassportBackup("a".repeat(1_000_001))).toThrow();
  });
});
describe("municipal agenda",()=>{
  const draft={area:"faro|Silves",titulo:"Visita",descricao:"",inicio:"2026-12-30",fim:"2026-12-30",hora:"10:00",fonte_url:"https://example.com",entrada_livre:true,publicado:false};
  it("validates real dates and areas",()=>{
    expect(agendaSchema.safeParse(draft).success).toBe(true);
    expect(agendaSchema.safeParse({...draft,area:"unknown"}).success).toBe(false);
    expect(agendaSchema.safeParse({...draft,fim:"2026-12-29"}).success).toBe(false);
    expect(agendaSchema.safeParse({...draft,inicio:"2026-02-31"}).success).toBe(false);
    expect(agendaSchema.safeParse({...draft,fonte_url:"javascript:alert(1)"}).success).toBe(false);
  });
});
describe("quick itinerary",()=>{
  function place(id:string,extra:Record<string,unknown>={}){
    const row=normalizeRecursoRow({id,slug:id,nome:id,categoria:"jardins",distrito:"faro",concelho:"Silves",latitude:37.18,longitude:-8.44,duracao_estimada:60,preco_entrada:"0",horarios:"Aberto 24h",estado_funcionamento:"ativo",verificado:true,...extra})!;
    return mapRecursoTuristicoToPlace(row);
  }
  const request:PlanRequest={origin:{lat:37.18,lng:-8.44},label:"Silves",company:"adults",budget:"free",weather:"sun",seed:2,durationMinutes:120,startAt:"2026-12-30T10:00:00Z"};
  it("respects the time budget and avoids known closed venues",()=>{
    const plan=generatePlan([place("a"),place("b"),place("closed",{horarios:"14:00-17:00"}),place("long",{duracao_estimada:300})],request);
    expect(plan.stops.length).toBeGreaterThan(0);
    expect(plan.stops.every(stop=>stop.kind==="visit" && stop.end!<="12:00")).toBe(true);
    expect(plan.stops.some(stop=>["closed","long"].includes(stop.place?.inventory?.slug??""))).toBe(false);
  });
  it("does not infer reduced mobility access from a type of place",()=>{
    expect(fitsCompany(place("unknown"),"reduced")).toBe(false);
    expect(fitsCompany(place("accessible",{acessibilidade:"Acessível a cadeira de rodas"}),"reduced")).toBe(true);
  });
});
