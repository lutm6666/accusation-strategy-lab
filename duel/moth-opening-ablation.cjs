'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=require('./policy.cjs');
const {replay}=require('./match.cjs');
const {openingMulligan}=require('./moth-policy.cjs');
// Isolation: only the mulligan changes, every subsequent decision uses v1.
const pilot={...base,openingMulligan,policyId:'moth-opening-only-v1'};
function study(){
 const result={policy:pilot.policyId,batches:{}};
 for(const challenger of ['moth','moth-fox','moth-gate'])for(const opponent of ['white-fox','crow']){
  const name=[base.policyId,challenger,opponent].join('--');
  const rows=fs.readFileSync(path.join(__dirname,'../review/moth-pilot/ledgers',name+'.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
  const stats={bothComplete:0,baselineWins:0,alternativeWins:0,turnOneHand1:0,turnOneHand6:0,gain:0,loss:0,unresolved:[],rows:[]};
  for(const [seed,first,before] of rows){
   const g=replay(seed,first,{challenger,opponent,pilot,withTrace:true});
   stats.rows.push([seed,first,g.outcome,g.traceSha256]);
   if(before==='unresolved'||g.outcome==='unresolved'){
    stats.unresolved.push({seed,first,before,after:g.outcome,reason:g.reason});continue;
   }
   const own=Number(!first);const open=g.trace.find(e=>e.name==='turn-start').seq;
   const hand=new Set();
   for(const e of g.trace.slice(0,open)){
    if(e.name==='zone'&&e.from==='hand'&&e.fromOwner===own)hand.delete(e.id);
    if(e.name==='zone'&&e.to==='hand'&&e.owner===own)hand.add(e.id);
    if(e.name==='setup'&&e.seat===own)e.rituals.forEach(id=>hand.add(id));
   }
   assert.ok(hand.size===1||hand.size===6);
   stats[hand.size===1?'turnOneHand1':'turnOneHand6']++;
   stats.bothComplete++;
   if(before==='custom_win')stats.baselineWins++;
   if(g.outcome==='custom_win')stats.alternativeWins++;
   if(before!==g.outcome)stats[before==='original_win'?'gain':'loss']++;
  }
  result.batches[[challenger,opponent].join('/')]=stats;
 }
 return result;
}
if(require.main===module){
 const dir=process.argv[2];if(dir)fs.mkdirSync(dir,{recursive:true});
 const out=study();for(const [key,stats] of Object.entries(out.batches)){
  if(dir)fs.writeFileSync(path.join(dir,key.replace('/','--')+'.jsonl'),stats.rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
  delete stats.rows;
 }
 process.stdout.write(JSON.stringify(out,null,2)+'\n');
}
