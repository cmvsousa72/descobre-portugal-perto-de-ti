import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceKm, rankWithinRadius, mergeNearbyByProximity, sortByProximity, NEARBY_RADIUS_KM } from '../src/lib/proximity.ts';
// Synthetic origin, not a visitor's current location. Construct north-south offsets in km.
const origin = {lat: 37, lng: -8};
const item = (id, km) => ({id, lat: origin.lat + km / 6371 * 180 / Math.PI, lng: origin.lng});
const listed = item('passadico',1.3);
const candidates = [item('miradouro',11),item('catedral',11.5),item('barranco',27.1),item('mercado',3.8),item('picota',26.9),item('castelo',16.1),item('vale-do-olival',0.2),item('senhora-da-rocha',1.7),item('praia-grande',3),item('cova-redonda',2.1),item('salgados',3.9),item('sete-vales',4.2),listed];
test('nearby alternatives use the displayed GPS distance and exclude those outside 25 km',()=>{
 const near=rankWithinRadius(candidates,origin,new Set([listed.id]));
 assert.equal(near[0].place.id,'vale-do-olival');
 assert.ok(near.every(({km,place}) => km<=NEARBY_RADIUS_KM && km===distanceKm(origin,place)));
 assert.equal(near.some(x=>['barranco','picota','passadico'].includes(x.place.id)),false);
 assert.ok(near.every((v,i)=>i===0||v.km>=near[i-1].km));
});
test('GPS orders the selected parish result and suggestions in one combined list',()=>{
 const near=rankWithinRadius(candidates,origin,new Set([listed.id]));
 const merged=mergeNearbyByProximity([listed],near,origin);
 assert.deepEqual(merged.slice(0,4).map(x=>x.id),['vale-do-olival','passadico','senhora-da-rocha','cova-redonda']);
 assert.equal(new Set(merged.map(x=>x.id)).size,merged.length);
});
test('GPS origin is not the selected municipal centre; changing origin changes nearest records',()=>{
 const city=item('centre',11);
 const byCity=rankWithinRadius(candidates,city,new Set());
 const byGps=rankWithinRadius(candidates,origin,new Set());
 assert.equal(byCity[0].place.id,'miradouro'); assert.equal(byGps[0].place.id,'vale-do-olival');
});
test('the radius is checked again after data hydration; primary selection remains available',()=>{
 const inaccurate={place:item('outside',27.1),km:15};
 const chosenFar=item('explicit-selection',40);
 const duplicates=[{place:item('vale-do-olival',0.2),km:0.2},{place:listed,km:1.3},inaccurate];
 const merged=mergeNearbyByProximity([listed,chosenFar],duplicates,origin);
 assert.deepEqual(merged.map(x=>x.id),['vale-do-olival','passadico','explicit-selection']);
});
test('ordering does not mutate an existing list or rotate partner places when GPS is on',()=>{
 const original=[item('far',20),item('near',0.5),item('middle',5)];
 assert.deepEqual(sortByProximity(original,origin).map(x=>x.id),['near','middle','far']);
 assert.deepEqual(original.map(x=>x.id),['far','near','middle']);
});
