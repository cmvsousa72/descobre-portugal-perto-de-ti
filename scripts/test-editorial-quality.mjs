import {test} from 'node:test';
import assert from 'node:assert/strict';
import {photoSourceWarning,photoReviewPriority,buildCoverage} from '../src/lib/editorial-quality.ts';
import {NATIONAL_DISTRICTS} from '../src/data/distritos.ts';
test('only source risks are flagged; valid exact images are not automatically confirmed',()=>{
 assert.ok(photoSourceWarning('https://tse1.mm.bing.net/thumb.jpg'));
 assert.ok(photoSourceWarning('https://encrypted-tbn2.gstatic.com/img.jpg'));
 assert.ok(photoSourceWarning('https://img.freepik.com/a.jpg'));
 assert.equal(photoSourceWarning('https://upload.wikimedia.org/wikipedia/commons/a/a0/Place.jpg'),null);
});
test('photo priority sorts real problems before unreviewed content; repeats are not automatically rejected',()=>{
 const base={missing:false,invalid:false,repeated:false,suspicious:false,failed:false,wrong:false,validated:false};
 assert.equal(photoReviewPriority({...base,missing:true}),0);
 assert.equal(photoReviewPriority({...base,repeated:true}),1);
 assert.equal(photoReviewPriority(base),2);
 assert.equal(photoReviewPriority({...base,repeated:true,validated:true}),3);
});
test('coverage includes all 308 municipalities, aggregates alias rows, and separates island homonyms',()=>{
 const records=[{district:'Lisboa',municipality:'Lisboa',total:3,free:2},{district:'lisboa',municipality:'Lisboa',total:1,free:1},{district:'madeira',municipality:'Calheta',total:10,free:5},{district:'acores',municipality:'Calheta',total:3,free:1}];
 const result=buildCoverage(NATIONAL_DISTRICTS.map(d=>({id:d.id,name:d.label.pt,municipalities:d.municipalities})),records);
 assert.equal(result.length,308);
 assert.equal(result.find(r=>r.municipality==='Lisboa').total,4);
 assert.equal(result.find(r=>r.municipality==='Calheta (São Jorge)').total,3);
 assert.equal(result.find(r=>r.municipality==='Calheta').total,10);
 assert.equal(result.find(r=>r.municipality==='Carregal do Sal').total,0);
 assert.equal(result[0].total,0);
});

test('coverage joins multiword district slugs, IDs and display names',()=>{
 const result=buildCoverage(NATIONAL_DISTRICTS.map(d=>({id:d.id,name:d.label.pt,municipalities:d.municipalities})),[
  {district:'viana-do-castelo',municipality:'Ponte de Lima',total:7,free:5},
  {district:'vila-real',municipality:'Chaves',total:8,free:4},
  {district:'castelo-branco',municipality:'Fundão',total:9,free:6},
  {district:'viana_do_castelo',municipality:'Ponte de Lima',total:2,free:1}]);
 assert.equal(result.find(r=>r.municipality==='Ponte de Lima').total,9);
 assert.equal(result.find(r=>r.municipality==='Chaves').total,8);
 assert.equal(result.find(r=>r.municipality==='Fundão').total,9);
});
