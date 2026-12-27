import { describe, expect, it } from "vitest";
import {
  buildAffiliateLinks,
  buildAffiliateRecord,
  extractAffiliateCode,
  getAffiliateEmailSource,
} from "@/lib/afiliados";

describe("afiliados", () => {
  it("constrói links completos com o código em ref", () => {
    const { partnerLink, qrLink } = buildAffiliateLinks("maria-482", "Maria Santos", "Coimbra");
    expect(partnerLink).toBe("https://portugal365.pt/empresas?ref=maria-482");
    expect(partnerLink).not.toContain("{");

    const qr = new URL(qrLink);
    expect(qr.origin).toBe("https://portugal365.pt");
    expect(qr.pathname).toBe("/kit-qr");
    expect(qr.searchParams.get("anfitriao")).toBe("Maria Santos");
    expect(qr.searchParams.get("ref")).toBe("maria-482");
    expect(qr.searchParams.get("local")).toBe("Coimbra");
  });

  it("extrai códigos sem confundir um prefixo com o código completo", () => {
    expect(extractAffiliateCode("Afiliado Portugal365 (ref: maria-482)")).toBe("maria-482");
    expect(extractAffiliateCode("Adesão Afiliado (ref: Maria-482)")).toBe("maria-482");
    expect(extractAffiliateCode("Sem código")).toBeNull();
  });

  it("grava apenas campos existentes e não guarda o email em texto legível", () => {
    const record = buildAffiliateRecord({
      nome: " Maria Santos ",
      code: "maria-482",
      localidade: " Coimbra ",
      distrito: "coimbra",
      emailSource: "afiliado-email-sha256:abc123",
    });
    expect(record).toMatchObject({
      slug: "afiliado-maria-482",
      nome: "Maria Santos",
      tipo: "afiliado_parceiro",
      distrito: "coimbra",
      concelho: "Coimbra",
      fonte: "afiliado-email-sha256:abc123",
      estado: "ativo",
    });
    expect(record.descricao_pt).toBe("Afiliado Portugal365 (ref: maria-482)");
    expect(record).not.toHaveProperty("email_contacto");
    expect(record.descricao_pt).not.toContain("@");
  });

  it("usa o mesmo identificador para emails equivalentes", async () => {
    const first = await getAffiliateEmailSource(" Maria@Exemplo.pt ");
    const second = await getAffiliateEmailSource("maria@exemplo.pt");
    const other = await getAffiliateEmailSource("outro@exemplo.pt");
    expect(first).toBe(second);
    expect(first).toMatch(/^afiliado-email-sha256:[a-f0-9]{64}$/);
    expect(first).not.toBe(other);
    expect(first).not.toContain("maria@");
  });
});
