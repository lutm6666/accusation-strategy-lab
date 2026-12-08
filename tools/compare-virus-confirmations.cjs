'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {marks}=require('./audit-duel-interactions.cjs');
function compare(oldDir,newDir){
 const oldFiles=fs.readdirSync(oldDir).filter(n=>n.endsWith('.json')).sort();
 const newFiles=fs.readdirSync(newDir).filter(n=>n.endsWith('.json')).sort();
 assert.deepEqual(oldFiles,newFiles);
 const tally={previous:{valid:0,stopped:0},current:{valid:0,stopped:0},sameTrace:0,outcomeChanged:0,changed:[],observed:{}};
 for(const name of newFiles){
  const old=JSON.parse(fs.readFileSync(path.join(oldDir,name),'utf8'));
  const cur=JSON.parse(fs.readFileSync(path.join(newDir,name),'utf8'));
  assert.deepEqual([old.seed,old.customFirst],[cur.seed,cur.customFirst],name);
  for(const [key,r] of [['previous',old],['current',cur]])tally[key][r.outcome==='unresolved'?'stopped':'valid']++;
  tally.sameTrace+=Number(old.traceSha256===cur.traceSha256);
  tally.outcomeChanged+=Number(old.outcome!==cur.outcome);
  if(old.traceSha256!==cur.traceSha256){
   const index=cur.trace.findIndex((e,i)=>JSON.stringify(e)!==JSON.stringify(old.trace[i]));
   tally.changed.push({name,seed:cur.seed,first:cur.customFirst,before:old.outcome,after:cur.outcome,
    beforeSha256:old.traceSha256,afterSha256:cur.traceSha256,firstTraceDifference:index<0?null:index});
  }
  if(cur.outcome==='unresolved')continue;
  const observed=marks(cur);
  for(const id of ['infected-saint-one-woodland','parasite-removed-alone','rescue-guard']){
   if(!observed.has(id))continue;
   const row=tally.observed[id]??={games:0,example:{name,seed:cur.seed,first:cur.customFirst,traceSha256:cur.traceSha256}};
   row.games++;
  }
 }
 return tally;
}
if(require.main===module){
 const [oldSweep,newSweep,oldVirus,newVirus]=process.argv.slice(2);
 if(!newVirus)throw Error('Usage: node tools/compare-virus-confirmations.cjs OLD_SWEEP NEW_SWEEP OLD_VIRUS NEW_VIRUS');
 console.log(JSON.stringify({sweep:compare(oldSweep,newSweep),virus:compare(oldVirus,newVirus)},null,2));
}
module.exports={compare};
