import {test} from 'node:test';
import assert from 'node:assert/strict';
import {usesRecursoDetails,usesLegacyMiradouroType} from '../src/lib/inventory-origin.ts';
test('resource monuments and viewpoints retain full resource metadata independent of category',()=>{
 for(const categoria of ['monumentos','miradouros','jardins']) {
  assert.equal(usesRecursoDetails({origem_tabela:'recurso',categoria}),true);
  assert.equal(usesLegacyMiradouroType({origem_tabela:'recurso',categoria}),false);
 }
});
test('legacy monuments and viewpoints never take resource detail from a colliding slug',()=>{
 assert.equal(usesRecursoDetails({origem_tabela:'monumento',categoria:'castelos'},'monumentos'),false);
 assert.equal(usesRecursoDetails({origem_tabela:'miradouro',categoria:'miradouros'}),false);
 assert.equal(usesLegacyMiradouroType({origem_tabela:'miradouro',categoria:'miradouros'}),true);
});
test('older rows without origin preserve previous category fallback',()=>{
 assert.equal(usesRecursoDetails({categoria:'jardins'}),true);
 assert.equal(usesRecursoDetails({categoria:'monumentos'}),false);
 assert.equal(usesRecursoDetails({categoria:'castelos'},'monumentos'),false);
 assert.equal(usesLegacyMiradouroType({categoria:'miradouros'}),true);
});
