'use strict';
// Reproduce the staged, matched-seed 2×2 experiment. No archived result is counted twice.
const {createHash}=require('node:crypto');
const {variants,build}=require('./decks.cjs'),{replay}=require('./match.cjs');
const policies=[require('./policy.cjs'),require('./replication-policy.cjs')];
const base=variants['grid-dor-cen'].map(c=>c.id);
const arms={base:{},snow:{cen22:'cen05'},lake:{cen18:'cen20'},both:{cen22:'cen05',cen18:'cen20'}};
for(const [arm,edits] of Object.entries(arms)){
 const sub=base.slice(16);
 for(const id of Object.keys(edits))if(!sub.includes(id))throw Error('Baseline slot missing: '+id);
 variants['factorial-'+arm]=build('dor','cen',base.slice(4,16),sub.map(id=>edits[id]??id));
}
function hadCleanse(r){
 const seat=r.seats.indexOf('custom');
 return r.trace.some((e,i)=>e.name==='choice'&&e.seat===seat&&e.label==='cinnabar-clear-sin'&&
  e.selected?.length&&r.trace[i+1]?.name==='clear-sin'&&r.trace[i+1].id===e.selected[0]);
}
function run(){
 const digest=createHash('sha256'),cells=[];
 for(const [phase,low,high,opponents] of [['screen',9000,9019,['white-fox','asylum']],['holdout',9100,9139,['white-fox','asylum','gate']]])
  for(const pilot of policies)for(const opponent of opponents)for(const id of Object.keys(arms)){
   const cell={phase,policy:pilot.policyId,opponent,arm:id,win:0,loss:0,stopped:0,snowPlayed:0,cleanse:0};
   for(let seed=low;seed<=high;seed++)for(const first of [true,false]){
    const r=replay(seed,first,{pilot,challenger:'factorial-'+id,opponent,withTrace:true});
    cell[r.outcome==='unresolved'?'stopped':r.outcome==='custom_win'?'win':'loss']++;
    if(r.outcome!=='unresolved'){
     const seat=r.seats.indexOf('custom');
     if(r.trace.some(e=>e.name==='play'&&e.seat===seat&&e.id===seat+':cen05'))cell.snowPlayed++;
     if(hadCleanse(r))cell.cleanse++;
    }
    digest.update(JSON.stringify([phase,pilot.policyId,opponent,id,r.seed,r.customFirst,r.outcome,r.traceSha256])+'\n');
   }
   cells.push(cell);
  }
 return {decks:Object.keys(arms).map(a=>[a,variants['factorial-'+a].map(c=>c.id)]),cells,ledgerSha256:digest.digest('hex')};
}
if(require.main===module)console.log(JSON.stringify(run(),null,2));
module.exports={hadCleanse,run};
