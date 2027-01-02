import { describe, expect, it } from "vitest";
import { nameLibraryFiles, filterLibraryFiles, type LibraryFile, type LibraryRecord } from "@/lib/crm-photo-library";
import { isPhotoRecordUnpublished } from "@/lib/crm-photos";

const baseUrl = "https://example.supabase.co/storage/v1/object/public/fotos-oficiais/";
const id = "003fa663-4341-490b-99fb-13222f8ca4cb";
const file = (name: string, folder = "recursos_turisticos"): LibraryFile => ({ name, path: folder + "/" + name, size: 1024, url: baseUrl + folder + "/" + name });
const record: LibraryRecord = { table: "recursos_turisticos", id, nome: "Jardim da Lousã", slug: "jardim-da-lousa", distrito: "Coimbra", concelho: "Lousã", imagem_url: null };
describe("library labels and search", () => {
  it("uses the current photo URL rather than guessing from the filename", () => {
    const f = file(id + ".jpg");
    const other = { ...record, id: "another", nome: "Outro jardim", imagem_url: f.url + "?v=1" };
    const [named] = nameLibraryFiles([f], [record, other]);
    expect(named).toBeDefined();
    if (!named) throw new Error("Expected a named library file");
    expect(named.label).toBe("Outro jardim"); expect(named.match).toBe("associated"); expect(named.url).toBe(f.url);
  });
  it("shows a UUID or exact slug match only as a candidate, and never crosses folders", () => {
    const [uuid, slug, wrong, unknown] = nameLibraryFiles([file(id+".jpg"),file("jardim-da-lousa-"+id+".webp"),file(id+".jpg","monumentos"),file("unidentified.jpg")], [record]);
    if (!uuid || !slug || !wrong || !unknown) throw new Error("Expected four library files");
    expect(uuid.label).toBe("Possível: Jardim da Lousã"); expect(slug.match).toBe("candidate");
    expect(wrong.match).toBe("unknown"); expect(unknown.label).toBe("Fotografia por identificar");
  });
  it("does not mistake another host or identical filename for an association, and finds names without accents", () => {
    const file1=file(id+".jpg");
    const [candidate, unknown]=nameLibraryFiles([file1,file("x.jpg")],[{...record,imagem_url:file1.url.replace("example.supabase.co","other.example")}]);
    if (!candidate || !unknown) throw new Error("Expected two library files");
    expect(candidate.match).toBe("candidate"); expect(filterLibraryFiles([unknown,candidate],"lousa")).toEqual([candidate]);
    expect(filterLibraryFiles([unknown,candidate],id)).toEqual([candidate]);
    expect(filterLibraryFiles([unknown,candidate],"","recursos_turisticos:"+id)[0]).toBe(candidate);
  });
  it("identifies non-public records separately from photo review", () => {
    const {table: _table, ...rest} = record;
    const row = {...rest,table:"recursos_turisticos" as const};
    expect(isPhotoRecordUnpublished({...row,estado_funcionamento:"ativo",verificado:true})).toBe(false);
    expect(isPhotoRecordUnpublished({...row,estado_funcionamento:"Aberto",verificado:true})).toBe(true);
    expect(isPhotoRecordUnpublished({...row,estado_funcionamento:"pendente_confirmacao",verificado:false})).toBe(true);
    expect(isPhotoRecordUnpublished(row)).toBe(false);
  });
});
