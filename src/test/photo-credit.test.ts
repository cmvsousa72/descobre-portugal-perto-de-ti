import { describe, expect, it } from "vitest";
import { parseCredit } from "@/lib/use-photo-credit";
import { photoCredit } from "@/lib/photo-credit";

const row = { imagem_url:"https://example.test/real.jpg", autor:"Autor", titulo:"Fotografia", fonte:"https://example.test/source", licenca:"CC BY 4.0", licenca_url:"https://creativecommons.org/licenses/by/4.0/" };
describe("créditos fotográficos editoriais", () => {
  it("mapeia uma atribuição completa", () => {
    expect(parseCredit(row)).toEqual({ author:"Autor", title:"Fotografia", source:row.fonte, license:row.licenca, licenseUrl:row.licenca_url });
  });
  it("não aceita links inseguros nem atribuição incompleta", () => {
    expect(parseCredit({...row, fonte:"javascript:alert(1)"})).toBeUndefined();
    expect(parseCredit({...row, licenca_url:"http://example.test"})).toBeUndefined();
    expect(parseCredit({...row, autor:" "})).toBeUndefined();
  });
  it("conserva os créditos existentes", () => {
    expect(photoCredit("https://upload.wikimedia.org/wikipedia/commons/1/1c/Farol_de_Le%C3%A7a.jpg")?.author).toBe("JotaCartas");
  });
});
