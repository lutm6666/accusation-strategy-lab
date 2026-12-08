'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {replay}=require('./match.cjs'),{variants,catalogs}=require('./decks.cjs');
const {recipes}=require('./gate-cinnabar-swaps.cjs');
const pilots=[require('./policy.cjs'),require('./replication-policy.cjs')];
const original='grid-dor-cen',prebuilt='gate',opponents=['white-fox','asylum'];
const minAsylumDelta=-5;
function panel(dir,start,count,candidates){
 assert.ok(Number.isInteger(start)&&start>=0&&Number.isInteger(count)&&count>0);
 assert.ok(candidates.length&&candidates.every(n=>Object.hasOwn(recipes,n))&&new Set(candidates).size===candidates.length);
 const hash=createHash('sha256'),cells={};
 if(dir)fs.mkdirSync(dir,{recursive:true});
 for(const pilot of pilots)for(const opponent of opponents){
  const decks=[original,prebuilt,...candidates],rows={},control={};
  for(const challenger of decks){
   const row=rows[challenger]={wins:0,valid:0,first:[0,0],second:[0,0],stops:[],deltas:{},replay:null};
   for(let seed=start;seed<start+count;seed++)for(const first of [false,true]){
    const r=replay(seed,first,{pilot,challenger,opponent,withTrace:true}),key=[seed,+first].join('-');
    const file=[pilot.policyId,challenger,opponent,key].join('-')+'.json';
    hash.update(JSON.stringify([file,r.outcome,r.traceSha256])+'\n');
    if(dir)fs.writeFileSync(path.join(dir,file),JSON.stringify(r)+'\n');
    if(challenger===original)control[key]=r.outcome;
    if(r.outcome==='unresolved')row.stops.push({file,seed,first,reason:r.reason,traceSha256:r.traceSha256});
    else {
     const win=Number(r.outcome==='custom_win'),score=row[first?'first':'second'];
     score[0]+=win;score[1]++;row.wins+=win;row.valid++;
     if(win)row.replay??={file,seed,first,traceSha256:r.traceSha256};
    }
    if(r.outcome!=='unresolved'&&control[key]!=='unresolved')
     row.deltas[key]=Number(r.outcome==='custom_win')-Number(control[key]==='custom_win');
   }
   const deltas=Object.values(row.deltas);
   row.pairedValid=deltas.length;
   row.deltaPoints=deltas.length===2*count?50*deltas.reduce((a,b)=>a+b,0)/count:null;
   // Retain the per-seed, per-side paired win difference, with null for stopped pairs.
   row.deltas=Array.from({length:count},(_,i)=>[row.deltas[[start+i,0].join('-')]??null,row.deltas[[start+i,1].join('-')]??null]);
  }
  cells[[pilot.policyId,opponent].join('/')]=rows;
 }
 return {start,count,attempted:2*count*pilots.length*opponents.length*(candidates.length+2),candidates,cells,ledgerSha256:hash.digest('hex')};
}
function ranking(phase){
 return phase.candidates.map(name=>{
  const pairs=opponents.map(op=>pilots.map(p=>phase.cells[p.policyId+'/'+op][name].deltaPoints));
  const [fox,asylum]=pairs;
  const complete=pairs.flat().every(Number.isFinite);
  const retained=complete&&asylum.every(d=>d>=minAsylumDelta);
  return {name,fox,asylum,complete,retained,improved:retained&&fox.every(d=>d>0)};
 }).sort((a,b)=>Number(b.complete)-Number(a.complete)||Number(b.retained)-Number(a.retained)||
  Math.min(...b.fox)-Math.min(...a.fox)||b.fox[0]+b.fox[1]-a.fox[0]-a.fox[1]||
  Math.min(...b.asylum)-Math.min(...a.asylum)||a.name.localeCompare(b.name));
}
function run(dir,screenCount=20,holdoutCount=40){
 const candidates=Object.keys(recipes);
 const screening=panel(dir&&path.join(dir,'screen'),7000,screenCount,candidates);
 const screenRanking=ranking(screening);
 const finalists=screenRanking.filter(r=>r.complete).slice(0,2).map(r=>r.name);
 const holdout=finalists.length?panel(dir&&path.join(dir,'holdout'),7100,holdoutCount,finalists):null;
 return {baseline:original,original:prebuilt,minAsylumDelta,opponents,pilots:pilots.map(p=>p.policyId),recipes,
  decks:Object.fromEntries([original,prebuilt,...candidates].map(name=>[name,(variants[name]??catalogs.dor).map(c=>c.id)])),
  screening,screenRanking,holdout,holdoutRanking:holdout?ranking(holdout):[]};
}
if(require.main===module)process.stdout.write(JSON.stringify(run(process.argv[2],Number(process.argv[3]??20),Number(process.argv[4]??40)))+'\n');
module.exports={panel,ranking,run};
