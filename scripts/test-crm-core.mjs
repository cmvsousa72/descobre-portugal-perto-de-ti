import test from "node:test";
import assert from "node:assert/strict";
import { canValidatePhoto, editorialState, latestPhotoReviews, normalizePhotoSearch } from "../src/lib/crm-photo-review.ts";
import { buildRecordPatch,toDraftValue } from "../src/lib/crm-record.ts";

const record={id:"a",tabela:"monumentos",local_id:"b",imagem_url:"https://photo.pt/original.jpg",anterior_url:null,estado:"validada",acao:"validar",nota:"Licença verificada",criado_em:"2026-12-30T00:00:00Z"};
test("A technical load is not an editorial validation",()=>{
  assert.equal(canValidatePhoto(true,false,true),false);
  assert.equal(canValidatePhoto(false,true,true),false);
  assert.equal(canValidatePhoto(true,true,false),false);
  assert.equal(canValidatePhoto(true,true,true),true);
});
test("A replaced URL or missing decision returns to review",()=>{
  assert.equal(editorialState(record.imagem_url,record),"validada");
  assert.equal(editorialState("https://photo.pt/new.jpg",record),"por_rever");
  assert.equal(editorialState(null),"por_rever");
});
test("History isolates source tables and picks the latest decision",()=>{
  const newer={...record,id:"c",estado:"incorreta",criado_em:"2026-12-31T00:00:00Z"};
  const other={...record,tabela:"miradouros",estado:"por_rever"};
  const map=latestPhotoReviews([newer,other,record]);
  assert.equal(map.size,2);
  assert.equal(map.get("monumentos:b").estado,"incorreta");
  assert.equal(map.get("miradouros:b").estado,"por_rever");
});
test("Search is accent and case insensitive",()=>assert.equal(normalizePhotoSearch("  São Brás  "),"sao bras"));
test("Only changed record columns are written and empty numeric fields accept decimal comma",()=>{
  const original={id:"a",nome:"Local",latitude:null,longitude:null,imagem_url:"https://photo.pt/a",updated_at:"old"};
  const draft=Object.fromEntries(Object.entries(original).map(([k,v])=>[k,toDraftValue(v)]));
  assert.deepEqual(buildRecordPatch(original,draft), {ok:true,patch:{}});
  assert.deepEqual(buildRecordPatch(original,{...draft,id:"b",longitude:"-8,5",nome:"Novo"}),{ok:true,patch:{nome:"Novo",longitude:-8.5}});
  assert.equal(buildRecordPatch(original,{...draft,latitude:"100"}).ok,false);
  assert.equal(buildRecordPatch(original,{...draft,longitude:"oeste"}).ok,false);
});
