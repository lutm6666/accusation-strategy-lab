'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {sweep,build,variants}=require('../duel/decks.cjs');
const {makeBatch}=require('../duel/probe-sweep.cjs');
test('direction sweep supplies one legally constructed representative for each of 56 ordered directions',()=>{
 const factions=new Set(Object.keys(sweep).flatMap(k=>k.split(':')));
 assert.equal(factions.size,8);
 for(const main of factions)for(const sub of factions){
  const r=sweep[main+':'+sub];
  if(main===sub){assert.equal(r,undefined);continue;}
  assert.ok(r);
  const ids=r.cards.map(c=>c.id);
  assert.equal(new Set(ids).size,24);
  assert.deepEqual(build(main,sub,ids.slice(4,16),ids.slice(16)).map(c=>c.id),ids);
  assert.deepEqual(variants[r.name],r.cards);
  if(r.origin==='hypothesis_seeded')assert.ok(r.suggested.length>=3);
 }
 assert.equal(Object.values(sweep).filter(r=>!r.previouslySampled).length,37);
});
test('direction sweep shares the original baseline and alternates seats at an identical seed',()=>{
 const r=makeBatch('fox',1);
 assert.equal(r.runs.length,48); // 3 opponents × 2 seats × (7 mixes + 1 native baseline)
 assert.equal(new Set(r.runs.map(x=>JSON.stringify(x.slice(0,4)))).size,48);
 for(const cells of Object.values(r.results))for(const [opponent,cell] of Object.entries(cells)){
  assert.equal(cell.attempted,2);assert.equal(cell.valid+cell.stopped.length,2);
  assert.equal(cell.firstValid[0]+cell.firstValid[1],cell.valid);
  assert.equal(r.baselines[opponent].valid+r.baselines[opponent].stopped.length,2);
  if(cell.bothValid!==2)assert.equal(cell.completePanelNetWins,null);
 }
});
test('Fox Incense Priest cannot destroy the second target again after Rock Salt moves it first',()=>{
 const {replay}=require('../duel/match.cjs');
 const r=replay(6313,true,{challenger:'grid-vir-kit',opponent:'white-fox',withTrace:true});
 assert.notEqual(r.outcome,'unresolved');
 const mark=r.trace.find(e=>e.name==='fox07-target-left');
 assert.deepEqual([mark.id,mark.first,mark.zone],['0:vir06','0:kit07','plot']);
 const start=r.trace.findLast(e=>e.seq<mark.seq&&e.label==='fox07-destroy-first').seq;
 const destroys=r.trace.filter(e=>e.seq>start&&e.seq<mark.seq+2&&e.name==='destroy').map(e=>e.id);
 assert.deepEqual(destroys,['0:kit07','0:vir06']);
 assert.equal(r.trace[mark.seq-2].to,'plot');
});
