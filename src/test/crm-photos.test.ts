import { describe, expect, it } from "vitest";
import { nextReviewKey,technicalBatchSummary } from "@/lib/crm-photo-review";
import { isPhotoProductionHost, MAX_INPUT_BYTES, photoCounts, photoDimensions, photoFileError, photoStoragePath, recordKey, validPhotoAddress, type PhotoRecord } from "@/lib/crm-photos";

const base: PhotoRecord = { table: "recursos_turisticos", id: "1", nome: "Local", slug: "local", distrito: "faro", concelho: "Silves", imagem_url: null };
describe("CRM photo review", () => {
  it("navigates only the current review queue and handles an approved entry leaving the filter",()=>{
    expect(nextReviewKey(["a","b","c"],"b")).toBe("c");
    expect(nextReviewKey(["a","b"],"b")).toBeNull();
    expect(nextReviewKey(["b","c"],"a")).toBe("b");
    expect(nextReviewKey([],null)).toBeNull();
  });
  it("counts only the cards included in the technical test",()=>{
    expect(technicalBatchSummary(["a","b","c"],{a:"loaded",b:"failed",outside:"loaded"})).toEqual({total:3,loaded:1,failed:1,pending:1});
  });
  it("counts absent, invalid and repeated URLs separately", () => {
    const valid = "https://example.com/image.jpg";
    const counts = photoCounts([base, {...base,id:"2",imagem_url:"  "},{...base,id:"3",imagem_url:"http://example.com/photo.jpg"},{...base,id:"4",imagem_url:valid},{...base,id:"5",imagem_url:valid},{...base,id:"6",imagem_url:"https://example.com/other.jpg"}]);
    expect(counts.missing).toBe(2); expect(counts.invalid).toBe(1); expect(counts.matched).toBe(2); expect(counts.repeated.size).toBe(1);
  });
  it("rejects unsafe and stock photo addresses", () => {
    for (const url of ["http://example.com/a.jpg","javascript:alert(1)","https://images.unsplash.com/photo","https://user:pass@example.com/image.jpg","https://"]) expect(validPhotoAddress(url)).toBe("");
    expect(validPhotoAddress(" https://example.com/image.jpg ")).toBe("https://example.com/image.jpg");
  });
  it("uses the source table and primary key, not the slug", () => {
    expect(recordKey(base)).not.toBe(recordKey({...base,table:"monumentos"}));
  });
  it("only creates unique path-safe names in verified tables", () => {
    expect(photoStoragePath("monumentos","../Capela da Sé","abcdefgh-1234","image/webp")).toBe("monumentos/capela-da-se-abcdefgh-1234.webp");
    expect(() => photoStoragePath("miradouros","Local","../bad","image/jpeg")).toThrow();
    expect(() => photoStoragePath("miradouros","Local","abcdefgh-1234","image/svg+xml")).toThrow();
  });
  it("preserves aspect ratio and never upscales", () => {
    expect(photoDimensions(4000,2000,1600)).toEqual({width:1600,height:800});
    expect(photoDimensions(300,400,1600)).toEqual({width:300,height:400});
    expect(photoDimensions(1000,4000,1600)).toEqual({width:400,height:1600});
  });
  it("rejects non-image and oversized files", () => {
    expect(photoFileError({type:"image/svg+xml",size:500})).not.toBeNull();
    expect(photoFileError({type:"image/jpeg",size:MAX_INPUT_BYTES+1})).not.toBeNull();
    expect(photoFileError({type:"image/webp",size:3000})).toBeNull();
  });
  it("isolates preview edits from the public website", () => {
    expect(isPhotoProductionHost("portugal365.pt")).toBe(true);
    expect(isPhotoProductionHost("www.portugal365.pt")).toBe(true);
    expect(isPhotoProductionHost("portugal365-preview.vercel.app")).toBe(false);
    expect(isPhotoProductionHost("portugal365.pt.example.com")).toBe(false);
  });
});
