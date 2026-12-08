'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {sample,writeLedgers}=require('./probe-crow.cjs');

function summarize(data){
 const {seedFirst,seedCount,policyId}=data;
 const out={seedFirst,seedCount,policyId,results:{}};
 for(const [name,x] of Object.entries(data.results)){
  const custom=x.rows.filter(r=>r[2]==='custom_win');
  const crow=x.rows.filter(r=>r[2]==='original_win');
  assert.equal(custom.length+crow.length,x.complete);
  out.results[name]={
   complete:x.complete,unresolved:x.unresolved,stops:x.stops,
   challengerWins:custom.length,crowWins:crow.length,
   challengerFirstWins:custom.filter(r=>r[1]).length,
   challengerSecondWins:custom.filter(r=>!r[1]).length,
   challengerWinRate:x.unresolved?null:custom.length/x.complete
  };
 }
 const paired={valid:0,lossToWin:0,winToLoss:0};
 for(const [i,[s,f,v]] of data.results.custom.rows.entries()){
  const [seed,first,w]=data.results.bridge.rows[i];assert.ok(seed===s&&first===f);
  if(v===null||w===null)continue;
  paired.valid++;
  if(v!==w)paired[v==='custom_win'?'winToLoss':'lossToWin']++;
 }
 out.bridgeVersusCustom=paired;
 return out;
}

function compareOriginal(replay){
 return Object.fromEntries(Object.entries(replay.results).map(([key,result])=>{
  const file=require('../review/crow-prebuilt/ledger-'+key+'.json');
  const totals={originalCompleteUnchanged:0,originalCompleteChanged:0,originalStopsResolved:0,stillStopped:0};
  for(const [i,[seed,seat,before,_,hash]] of file.rows.entries()){
   const [newSeed,newSeat,after,,newHash]=result.rows[i];assert.ok(seed===newSeed&&seat===newSeat);
   if(before===null)totals[after===null?'stillStopped':'originalStopsResolved']++;
   else totals[newHash===hash?'originalCompleteUnchanged':'originalCompleteChanged']++;
  }
  return [key,totals];
 }));
}

function run(dir){
 const repeat=sample();
 const validation=sample(2856,500);
 if(dir){
  writeLedgers(path.join(dir,'replay'),repeat);
  writeLedgers(path.join(dir,'validation'),validation);
  fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify({replay:summarize(repeat),regression:compareOriginal(repeat),validation:summarize(validation)},null,2)+'\n');
 }
 return {replay:summarize(repeat),regression:compareOriginal(repeat),validation:summarize(validation)};
}
if(require.main===module){
 const target=process.argv[2];
 let data;
 if(target==='--crow-aware'){
  const games=sample(2856,500,require('./crow-aware-policy.cjs'));
  if(process.argv[3])writeLedgers(process.argv[3],games);
  data=summarize(games);
 }else data=run(target);
 process.stdout.write(JSON.stringify(data,null,2)+'\n');
}
module.exports={summarize,compareOriginal,run};
