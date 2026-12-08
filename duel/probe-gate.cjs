'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {replay}=require('./match.cjs');
const policy=require('./gate-policy.cjs');
const {catalogs,variants}=require('./decks.cjs');
const base=require('./policy.cjs');
const gate=require('./gate.cjs');
const controls=[base,policy];
function coverage(){
 return catalogs.dor.map(c=>({id:c.id,source:c.sourceUrl,hooks:Object.keys(gate[c.id]??{}),
  tests:'tests/duel-gate.test.cjs',
  boundaries:c.id==='dor23'?['partially_available_multi_draw']:[]}));
}
function matrix(start=3856,count=50,logDir,profile={}){
 const faction=profile.faction??'gate', pilots=profile.pilots??controls;
 if(logDir)fs.mkdirSync(logDir,{recursive:true});
 const result={start,seedCount:count,coverage:profile.coverage??coverage(),variants:Object.fromEntries(Object.entries(variants).filter(([key])=>key.startsWith(faction+'-')).map(([k,v])=>[k,v.map(c=>c.id)])),batches:{}};
 for(const pilot of pilots)for(const challenger of (profile.challengers??['gate','gate-fox','gate-crow']))for(const opponent of (profile.opponents??['white-fox','crow'])){
  const tally={valid:0,unresolved:0,challengerWins:0,opponentWins:0,winRate:null,issues:{},example:null,ledger:[]};
  for(let seed=start;seed<start+count;seed++)for(const first of [false,true]){
   const g=replay(seed,first,{challenger,opponent,pilot,withTrace:!!logDir});
   if(logDir)fs.writeFileSync(path.join(logDir,[pilot.policyId,challenger,opponent,seed,Number(first)].join('-')+'.json'),JSON.stringify(g)+'\n');
   const stop=g.outcome==='unresolved';
   if(stop){tally.unresolved++;const issue=(g.reason.context?.id??g.reason.context?.ids?.find(i=>i.endsWith(':dor08')||i.endsWith(':asy10'))??g.reason.context?.origin?.id??'no-card')+' '+g.reason.message;tally.issues[issue]??={count:0,seed,first,turn:g.turn,reason:g.reason};tally.issues[issue].count++;}
   else {tally.valid++;if(g.outcome==='custom_win')tally.challengerWins++;else tally.opponentWins++;tally.example??={seed,first,turn:g.turn,reason:g.reason};}
   tally.ledger.push([seed,first,g.outcome,g.traceSha256]);
  }
  if(!tally.unresolved)tally.winRate=tally.challengerWins/tally.valid;
  assert.equal(tally.valid+tally.unresolved,count*2);
  result.batches[[pilot.policyId,challenger,opponent].join('/')]=tally;
 }
 return result;
}
function unpack(report,dir){
 const summary={...report,batches:{}};
 if(dir)fs.mkdirSync(dir,{recursive:true});
 for(const [key,batch] of Object.entries(report.batches)){
  const {ledger,...brief}=batch;summary.batches[key]=brief;
  if(dir)fs.writeFileSync(path.join(dir,key.replaceAll('/','--')+'.jsonl'),ledger.map(r=>JSON.stringify(r)).join('\n')+'\n');
 }
 return summary;
}
if(require.main===module){
 const [seed,first,challenger,opponent,kind]=process.argv.slice(2);
 let out;
 if(seed==='--archives')out=unpack(matrix(3856,50,challenger),first);
 else if(seed)out=replay(Number(seed),first==='true',{challenger,opponent,pilot:kind==='base'?base:policy,withTrace:true});
 else out=unpack(matrix());
 process.stdout.write(JSON.stringify(out,null,2)+'\n');
}
module.exports={matrix,coverage,unpack};
