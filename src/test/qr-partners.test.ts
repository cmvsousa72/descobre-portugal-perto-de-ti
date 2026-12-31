import { describe,expect,it } from "vitest";
import { resolveDiscoveryArea } from "@/lib/discovery-context";
import { cleanQrText,normalizeReferral,qrListingActive,qrPartnerInputError,qrPartnerUrl,qrUpgradeUrl,validQrId,validQrPhoto,validQrText } from "@/lib/qr-partners";
const row={id:"e9200d7b-01c9-4ad3-baa9-b20c620913ab",nome:"Casa & Serra",categoria:"Alojamento",area:"faro|Silves",afiliado_ref:"origem-123"};
describe("QR pré-adesões",()=>{
  it("requires commercial data and verified municipality",()=>{
    expect(qrPartnerInputError("Casa da Serra","Alojamento",resolveDiscoveryArea("Silves"))).toBe("");
    expect(qrPartnerInputError("Casa","Alojamento",null)).not.toBe("");
    expect(qrPartnerInputError("email@exemplo.pt","Alojamento",resolveDiscoveryArea("Silves"))).not.toBe("");
    expect(cleanQrText("  Casa   da Serra  ")).toBe("Casa da Serra");
  });
  it("rejects phone-like data in public commercial fields",()=>{
    for(const text of ["Taxi 912345678","+351 912 345 678","Taxi (912) 345-678","912.345.678","NIF 123456789"])expect(validQrText(text)).toBe(false);
    expect(validQrText("Táxi 24 horas")).toBe(true);
    expect(qrPartnerInputError("Táxi Azul","Táxi 912 345 678",resolveDiscoveryArea("Silves"))).not.toBe("");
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
