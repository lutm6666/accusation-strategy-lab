'use strict';
const assert=require('node:assert/strict');
const {replay}=require('./match.cjs');
const {summarize}=require('./compare-variants.cjs');
const pilots=[require('./policy.cjs'),require('./ritual-policy.cjs')];
const builds={original:[], crossing:[['fox05','fox13']], swordsman:[['fox11','fox09']],
 bridge:[['fox05','fox13'],['fox11','fox09']]};

function count(g){
 const seat=Number(!g.customFirst), own=id=>id?.startsWith(seat+':');
 const guard=''+seat+':fox09', crossing=''+seat+':fox13', dance=''+seat+':fox04';
 const stats={successfulAccusations:0,foxCrossingAccusations:0,foxCrossingWithBridgeInPlay:0, ritualDanceDeclared:0,
 ritualDanceCompleted:0, swordsmanStationed:0};
 const bridges=new Set();
 const bridgeCodes=new Set(['fox16']); // Exactly the bridge type(s) in the four currently studied lists.
 for(const e of g.trace){
   if(e.name==='zone'&&bridgeCodes.has(e.id.split(':')[1])){
     if(e.from==='field')bridges.delete(e.id);
     if(e.to==='field')bridges.add(e.id);
   }
   if(e.name==='counter-reveal' && own(e.id)){
     stats.successfulAccusations++;
     if(e.id===crossing){
       stats.foxCrossingAccusations++;
       if(bridges.size>0)stats.foxCrossingWithBridgeInPlay++;
     }
   }
   if(e.name==='execute'&&e.kind==='ritual'&&e.id===dance)stats.ritualDanceDeclared++;
   if(e.name==='ritual-complete'&&e.id===dance)stats.ritualDanceCompleted++;
   if(e.name==='guard'&&e.id===guard)stats.swordsmanStationed++;
 }
 return stats;
}
function run(seedFirst=2256, seedCount=500){
 assert.ok(Number.isInteger(seedFirst)&&Number.isInteger(seedCount)&&seedCount>0);
 const report={seedFirst,seedCount,builds,results:{}};
 for(const pilot of pilots){
   const games={}, stats={};
   for(const [key,swaps] of Object.entries(builds)){
     games[key]=new Map();
     stats[key]={};
     for(let seed=seedFirst;seed<seedFirst+seedCount;seed++) for(const customFirst of [false,true]){
       const g=replay(seed,customFirst,{swaps,pilot,withTrace:true});
       games[key].set(seed+':'+Number(customFirst),{seed,customFirst,outcome:g.outcome,reason:g.reason,metrics:g.outcome==='unresolved'?null:count(g)});
     }
   }
   // All event comparisons use the same mutually completed sample across four builds.
   const common=[...games.original.keys()].filter(key=>Object.values(games).every(gs=>gs.get(key).metrics));
   for(const key of Object.keys(builds)){
     const metrics={};
     for(const k of common)for(const [name,n] of Object.entries(games[key].get(k).metrics)) metrics[name]=(metrics[name]||0)+n;
     stats[key]={...summarize(games.original,games[key]),commonValid:common.length,metrics};
   }
   report.results[pilot.policyId]=stats;
 }
 return report;
}
if(require.main===module)process.stdout.write(JSON.stringify(run(),null,2)+'\n');
module.exports={run,count};
