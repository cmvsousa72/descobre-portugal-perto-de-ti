import {describe,expect,it} from "vitest";
import {renderAffiliateWelcome} from "@/lib/affiliate-welcome";

describe("affiliate welcome",()=>{
  it("provides next steps, personal referral, QR, permanent recovery and support",()=>{
    const html=renderAffiliateWelcome("Maria Santos","maria-482","Coimbra");
    expect(html).toContain("Começa em três passos");
    expect(html).toContain("https://portugal365.pt/empresas?ref=maria-482");
    expect(html).toContain("ref=maria-482");
    expect(html).toContain("Já tenho acesso");
    expect(html).toContain("adesões pagas");
    expect(html).toContain("geral@portugal365.pt");
  });
  it("escapes untrusted text and does not embed a token",()=>{
    const html=renderAffiliateWelcome('<img src=x onerror="x">',"maria-482","Coimbra");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
    expect(html).not.toContain("#acesso=");
  });
});
