/** Triage only — neither a URL, a filename nor a technical load proves a photo's identity or licence. */
export function photoSourceWarning(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const host = new URL(value).hostname.toLowerCase();
    if (host === "th.bing.com" || host.endsWith(".mm.bing.net") || host === "encrypted-tbn0.gstatic.com" || /^encrypted-tbn\d+\.gstatic\.com$/.test(host))
      return "Miniatura de motor de pesquisa — confirmar fonte original e direitos";
    if (host === "freepik.com" || host.endsWith(".freepik.com") || host.includes("unsplash.com"))
      return "Banco de imagens — confirmar se representa realmente este local e a licença";
    return null;
  } catch { return null; }
}
export function photoReviewPriority(input: {missing:boolean; invalid:boolean; repeated:boolean; suspicious:boolean; failed:boolean; wrong:boolean; validated:boolean}): number {
  if (input.wrong || input.missing || input.invalid || input.failed) return 0;
  if (!input.validated && (input.repeated || input.suspicious)) return 1;
  return input.validated ? 3 : 2;
}

export type CoverageDistrict = { id:string; name:string; municipalities:readonly string[] };
export type CoverageRecord = { district:string; municipality:string; total:number; free:number };
const key = (v:string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s*\([^)]*\)$/,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
export function buildCoverage(districts: readonly CoverageDistrict[], records: readonly CoverageRecord[]) {
  return districts.flatMap(d => d.municipalities.map(municipality => {
    const items = records.filter(r=>[key(d.id),key(d.name)].includes(key(r.district)) && key(r.municipality)===key(municipality));
    return { district:d.id, districtName:d.name, municipality,
      total:items.reduce((sum,r)=>sum+Math.max(0,Number(r.total)||0),0),
      free:items.reduce((sum,r)=>sum+Math.max(0,Number(r.free)||0),0) };
  })).sort((a,b)=>a.total-b.total||a.districtName.localeCompare(b.districtName,"pt")||a.municipality.localeCompare(b.municipality,"pt"));
}
