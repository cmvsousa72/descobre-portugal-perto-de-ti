import { describe,expect,it } from "vitest";
import { resolveDiscoveryArea } from "@/lib/discovery-context";
import { cleanQrText,normalizeReferral,qrListingActive,qrPartnerInputError,qrPartnerUrl,qrUpgradeUrl,validQrId,validQrPhoto, safeQrDisplayText, publicQrContacts, qrContactError } from "@/lib/qr-partners";
const row={id:"e9200d7b-01c9-4ad3-baa9-b20c620913ab",nome:"Casa & Serra",categoria:"Alojamento",area:"faro|Silves",afiliado_ref:"origem-123"};
describe("QR pré-adesões",()=>{
  it("requires commercial data and verified municipality",()=>{
    expect(qrPartnerInputError("Casa da Serra","Alojamento",resolveDiscoveryArea("Silves"))).toBe("");
    expect(qrPartnerInputError("Casa","Alojamento",null)).not.toBe("");
    expect(qrPartnerInputError("email@exemplo.pt","Alojamento",resolveDiscoveryArea("Silves"))).not.toBe("");
    expect(cleanQrText("  Casa   da Serra  ")).toBe("Casa da Serra");
  });
  it("retains the specific QR id, validated territory and original affiliate in links",()=>{
    const url=new URL(qrPartnerUrl(row));
    expect(url.searchParams.get("parceiro_qr")).toBe(row.id);
    expect(url.searchParams.get("concelho")).toBe("Silves");
    expect(url.searchParams.get("ref")).toBe(row.afiliado_ref);
    expect(url.searchParams.get("anfitriao")).toBe(row.nome);
    const upgrade=new URL(qrUpgradeUrl(row),"https://portugal365.pt");
    expect(upgrade.searchParams.get("ref")).toBe(row.afiliado_ref);
    expect(upgrade.searchParams.get("pre_qr")).toBe(row.id);
  });
  it("expires exactly at the stored expiry and respects hiding",()=>{
    const expira_em="2027-01-29T12:00:00Z",now=Date.parse(expira_em);
    expect(qrListingActive({expira_em,oculto:false},now-1)).toBe(true);
    expect(qrListingActive({expira_em,oculto:false},now)).toBe(false);
    expect(qrListingActive({expira_em,oculto:true},now-1)).toBe(false);
  });
  it("never exposes contacts after expiry, including from a stale row",()=>{
    const now=Date.now();
    const publicRow={expira_em:new Date(now+1000).toISOString(),oculto:false,email:"qa@example.test",telefone:"+351912345678",website:"https://example.test"};
    expect(publicQrContacts(publicRow,now)).toEqual({email:"qa@example.test",phone:"+351912345678",website:"https://example.test"});
    expect(publicQrContacts(publicRow,now+1000)).toEqual({email:"",phone:"",website:""});
    expect(publicQrContacts({...publicRow,oculto:true},now)).toEqual({email:"",phone:"",website:""});
    expect(safeQrDisplayText("Empresa 912 345 678")).toBe("Empresa");
    expect(qrPartnerInputError("Empresa 912345678","Alojamento",resolveDiscoveryArea("Silves"))).not.toBe("");
    expect(new URL(qrPartnerUrl({...row,nome:"Empresa 912345678"})).searchParams.get("anfitriao")).toBe("Empresa");
  });
  it("requires specific consent for public contacts",()=>{
    const details={parish:"Algoz",email:"qa@example.test",phone:"+351 912 345 678",website:"https://example.test",consent:false};
    expect(qrContactError(details)).not.toBe("");
    expect(qrContactError({...details,consent:true})).toBe("");
    expect(qrContactError({...details,consent:true,website:"javascript:alert(1)"})).not.toBe("");
  });
  it("rejects arbitrary referral codes, identifiers and photos",()=>{
    expect(normalizeReferral("ORIGEM-123")).toBe("origem-123");
    expect(normalizeReferral("a?b")).toBe("");
    expect(validQrId(row.id)).toBe(true);
    expect(validQrId("fake")).toBe(false);
    expect(validQrPhoto("https://example.com/image.jpg")).toBe(false);
    expect(validQrPhoto("")).toBe(true);
    expect(validQrPhoto("https://iqzrbkqbueheumabtbuk.supabase.co/storage/v1/object/public/fotos-oficiais/curadoria/parceiro.jpg")).toBe(true);
  });
});
