'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {variants}=require('../duel/decks.cjs'),{recipes}=require('../duel/gate-cinnabar-swaps.cjs');
const {panel,ranking}=require('../duel/probe-gate-cinnabar-swaps.cjs');
test('Gate/Cinnabar ablations preserve every slot except one ordinary secondary card',()=>{
 const base=variants['grid-dor-cen'].map(c=>c.id);
 assert.equal(Object.keys(recipes).length,6);
 for(const [name,[out,inc]] of Object.entries(recipes)){
  const deck=variants[name].map(c=>c.id);
  assert.deepEqual(deck,base.map(id=>id===out?inc:id));
  assert.ok(base.indexOf(out)>=16&&inc.startsWith('cen')&&new Set(deck).size===24);
 }
});
test('Gate/Cinnabar panel pairs both sides and never promotes a stopped cell on the ranking',()=>{
 const name='gate-cen-gnaw',phase=panel(undefined,7000,1,[name]);
 assert.equal(phase.attempted,24);
 for(const rows of Object.values(phase.cells)){
  for(const row of Object.values(rows)){
   assert.equal(row.valid+row.stops.length,2);
   assert.equal(row.first[1]+row.second[1],row.valid);
  }
  assert.deepEqual(rows['grid-dor-cen'].deltas,[[0,0]]);
 }
 const first=Object.values(phase.cells)[0][name];
 first.deltaPoints=null;
 assert.deepEqual(ranking(phase).map(r=>[r.complete,r.retained,r.improved]),[[false,false,false]]);
});
