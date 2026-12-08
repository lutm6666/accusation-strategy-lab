'use strict';
const {createHash}=require('node:crypto');
const {studyBatch}=require('./probe-frontier.cjs');
const baseline=require('./policy.cjs'),resource=require('./replication-policy.cjs');
const groups={'dor:cen':['grid-dor-cen','gate'],'vir:mot':['grid-vir-mot','virus']};
const opponents=['white-fox','gate','asylum'];
const seedStart=6800;
function witnesses(r){
 const seat=r.seats.indexOf('custom'),own=id=>id?.startsWith(seat+':');
 const found={};
 for(const [i,e] of r.trace.entries()){
  const n=r.trace[i+1],n2=r.trace[i+2],n3=r.trace[i+3];
  if(e.name==='reveal'&&e.kind==='sacrifice'&&e.id===seat+':cen06'&&
     n?.name==='choice'&&n.label==='cinnabar-sacrifice-ritual'&&n.seat===seat&&
     n2?.name==='zone'&&n2.id===e.id&&n2.from==='hand'&&n2.to==='sacrifice'&&
     n3?.name==='sacrifice'&&n3.id===e.id&&own(n3.ritual)&&n3.ritual.includes(':dor'))
   found.yellow_stone_offered_to_gate_ritual??=i;
  if(e.name==='choice'&&e.label==='cinnabar-direct-spell'&&e.seat===seat&&own(e.selected[0])&&
     e.selected[0].includes(':dor')&&n?.name==='spell-direct'&&n.id===e.selected[0])
   found.toad_directly_triggers_gate_spell??=i;
  if(e.name==='guard'&&e.id===seat+':mot13'&&own(e.target)&&e.target.includes(':vir'))
   found.moth_follower_guards_virus_location??=i;
  if(e.name==='choice'&&e.label==='moth-raid-sacrifice'&&e.seat===seat&&e.selected.length===1){
   const next=r.trace.slice(i+1,i+4);
   if(next.some(x=>x.name==='sacrifice'&&x.id===e.selected[0]&&own(x.ritual)&&x.ritual.includes(':vir')))
    found.moth_raid_offers_card_to_virus_ritual??=i;
  }
 }
 return found;
}
function run(dir,count=50){
 const hash=createHash('sha256'),seats={},terminal={},samples={};
 const result=studyBatch(dir,count,opponents,{seedStart,groups,pilots:[baseline,resource],mark:witnesses,
  onRun({pair,role,opponent,policy,file,result:r}){
   hash.update(JSON.stringify([file,r.outcome,r.traceSha256])+'\n');
   const key=[pair,policy,opponent,role].join('/');
   const both=seats[key]??={first:{wins:0,valid:0,stopped:0},second:{wins:0,valid:0,stopped:0}};
   const side=both[r.customFirst?'first':'second'];
   if(r.outcome==='unresolved')side.stopped++;
   else {
    side.valid++;side.wins+=Number(r.outcome==='custom_win');
    const t=terminal[key]??={};
    t[r.reason]=(t[r.reason]??0)+1;
    if(role==='custom'&&r.outcome==='custom_win')samples[key]??={file,traceSha256:r.traceSha256};
   }
  }
 });
 return {...result,groups,seats,terminal,samples,ledgerSha256:hash.digest('hex')};
}
if(require.main===module)process.stdout.write(JSON.stringify(run(process.argv[2],Number(process.argv[3]??50)),null,2)+'\n');
module.exports={run,witnesses};
