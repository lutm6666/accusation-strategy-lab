'use strict';
const A=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const {coverage,replay,batch,seeded}=require('../duel/match.cjs');

test('project-confirmed rule separates normal-entry support from the accused Calamity effect',()=>{
 const x=require('../rules/rules.json').accusation.separateEntrySupportAfterSuccessfulAccusation;
 A.equal(x.evidence,'project_user_confirmed');
 A.deepEqual(x.canStillActivate,['guard','deconstruct']);
});
test('both 24-card lists have registered hooks for all 32 unique cards; two explicitly empty sites are not missing handlers',()=>{
 const cards=coverage();
 A.equal(cards.length,32);
 for(const side of ['original','custom'])A.equal(cards.filter(x=>x[side]).length,24);
 A.deepEqual(cards.filter(x=>!x.registered),[]);
 A.deepEqual(cards.filter(x=>!x.hooks.length).map(x=>x.id),['fox17','fox18']);
});
test('PRNG is stable by seed; changing the deck salt changes its stream',()=>{
 const run=salt=>{const gen=seeded(12,salt);return Array.from({length:5},()=>gen());};
 A.deepEqual(run(30),run(30));A.notDeepEqual(run(30),run(31));
});
test('reproducible replay emits same decisions, state events, terminal or unmet stop',()=>{
 for(const first of [false,true]){
   const a=replay(12,first,{withTrace:true}),b=replay(12,first,{withTrace:true});
   A.deepEqual(a,b);A.ok(a.actions>0);A.ok(a.events>0);A.equal(a.customFirst,first);
   A.equal(a.outcome==='unresolved',typeof a.reason==='object');
 }
});
test('paired stage uses each seed twice and isolates unresolved from any win rate',()=>{
 const s=batch(10,20);
 A.equal(s.games.length,10);
 A.equal(s.valid,s.custom_win+s.original_win);
 A.equal(s.count,s.valid+s.unresolved);
 A.equal(s.customWinRate,s.unresolved?null:s.custom_win/s.count);
 A.deepEqual(s.games.map(x=>x.seed),[20,20,21,21,22,22,23,23,24,24]);
 A.deepEqual(s.games.map(x=>x.customFirst),Array.from({length:10},(_,i)=>Boolean(i%2)));
});
test('published completed replay, stopped replay and stage ledger agree with the executable pilot',()=>{
 const good=require('../review/white-fox-pilot/first-complete.json');
 const stopPath=path.join(__dirname,'../review/white-fox-pilot/example-stop.json');
 const summary=require('../review/white-fox-pilot/summary.json');
 const asJson=x=>JSON.parse(JSON.stringify(x));
 A.deepEqual(asJson(replay(good.seed,good.customFirst,{withTrace:true})),good);
 A.notEqual(good.outcome,'unresolved');
 if(summary.stages.some(s=>s.unresolved>0)){
   const stopped=JSON.parse(fs.readFileSync(stopPath,'utf8'));
   A.deepEqual(asJson(replay(stopped.seed,stopped.customFirst,{withTrace:true})),stopped);
   A.equal(stopped.outcome,'unresolved');
   A.equal(stopped.trace.some(e=>e.name==='win'),false);
 }else A.equal(fs.existsSync(stopPath),false);
 for(const s of summary.stages){
   const ledger=require('../review/white-fox-pilot/attempts-'+s.seedFirst+'.json');
   const rows=ledger.rows;
   A.equal(rows.length,s.count);
   for(const k of ['custom_win','original_win','unresolved'])A.equal(rows.filter(r=>r[2]===k).length,s[k]);
   A.equal(s.valid,s.custom_win+s.original_win);
   A.equal(s.customWinRate,s.unresolved?null:s.custom_win/s.count);
   const observed={};for(const r of rows.filter(r=>r[2]==='unresolved')){
     const reason=ledger.reasons[r[3]];
     observed[reason]=(observed[reason]??0)+1;
   }
   A.deepEqual(observed,s.unresolvedReasons);
   A.equal(new Set(rows.map(r=>r[0]+':'+r[1])).size,s.count);
 }
});
