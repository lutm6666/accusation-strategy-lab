'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {replay}=require('./match.cjs'),{sweep}=require('./decks.cjs'),pilot=require('./policy.cjs');
const prebuilt={fox:'white-fox',cro:'crow',dor:'gate',asy:'asylum',mot:'moth',kit:'kitchen',vir:'virus',cen:'cinnabar'};
const opponents=['white-fox','crow','virus'];
const seedStart=6300;
function makeBatch(main,count=30,dir){
 assert.ok(prebuilt[main]&&Number.isInteger(count)&&count>0&&count<=100);
 if(dir)fs.mkdirSync(dir,{recursive:true});
 const runs=[],baselines={},results={};
 function take(opponent,challenger,seed,first){
  const r=replay(seed,first,{pilot,opponent,challenger,withTrace:true});
  const file=[pilot.policyId,challenger,opponent,seed,+first].join('-')+'.json';
  if(dir)fs.writeFileSync(path.join(dir,file),JSON.stringify(r)+'\n');
  runs.push([challenger,opponent,seed,first,r.outcome,r.traceSha256]);
  return {...r,file};
 }
 function sample(run){return {seed:run.seed,first:run.customFirst,file:run.file,traceSha256:run.traceSha256};}
 function stopInfo(r){return {...sample(r),reason:r.reason};}
 function cardUses(r,ids){
  const custom=r.seats.indexOf('custom');const use=new Set();
  for(const e of r.trace)if(typeof e.id==='string'&&e.id.startsWith(custom+':')&&ids.includes(e.id.slice(2))&&
    (e.name==='play'&&e.seat===custom||e.name==='zone'&&e.to==='field'&&e.owner===custom))use.add(e.id.slice(2));
  return use;
 }
 for(const opponent of opponents){
  const control=[];
  const base=baselines[opponent]={valid:0,wins:0,stopped:[]};
  for(let seed=seedStart;seed<seedStart+count;seed++)for(const first of [false,true]){
   const r=take(opponent,prebuilt[main],seed,first);
   control.push(r.outcome);
   if(r.outcome==='unresolved')base.stopped.push(stopInfo(r));
   else {base.valid++;base.wins+=Number(r.outcome==='custom_win');}
  }
  for(const [key,deck] of Object.entries(sweep).filter(([key])=>key.startsWith(main+':'))){
   const row=(results[key]??={})[opponent]={attempted:count*2,valid:0,wins:0,firstWins:[0,0],firstValid:[0,0],
    stopped:[],bothValid:0,candidateOnlyWins:0,baselineOnlyWins:0,completePanelNetWins:null,
    suggestedCardUseGames:Object.fromEntries(deck.suggested.map(id=>[id,0])),example:null};
   let i=0;
   for(let seed=seedStart;seed<seedStart+count;seed++)for(const first of [false,true]){
    const r=take(opponent,deck.name,seed,first),paired=control[i++];
    if(r.outcome==='unresolved'){row.stopped.push(stopInfo(r));continue;}
    row.valid++;row.wins+=Number(r.outcome==='custom_win');row.firstValid[Number(first)]++;
    row.firstWins[Number(first)]+=Number(r.outcome==='custom_win');
    row.example??=sample(r);
    for(const id of cardUses(r,deck.suggested))row.suggestedCardUseGames[id]++;
    if(paired==='unresolved')continue;
    row.bothValid++;
    if(r.outcome==='custom_win'&&paired==='original_win')row.candidateOnlyWins++;
    if(r.outcome==='original_win'&&paired==='custom_win')row.baselineOnlyWins++;
   }
   if(row.bothValid===row.attempted)row.completePanelNetWins=row.candidateOnlyWins-row.baselineOnlyWins;
  }
 }
 assert.equal(runs.length,opponents.length*count*2*8);
 return {main,policy:pilot.policyId,seedStart,count,opponents,baselines,results,runs};
}
if(require.main===module){
 const [main,count,dir,ledger]=process.argv.slice(2);
 const {runs,...summary}=makeBatch(main,Number(count??30),dir);
 if(ledger)fs.writeFileSync(ledger,runs.map(r=>JSON.stringify(r)).join('\n')+'\n');
 console.log(JSON.stringify(summary,null,2));
}
module.exports={makeBatch,opponents,prebuilt,seedStart};
