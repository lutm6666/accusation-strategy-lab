'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {replay}=require('./match.cjs'),{variants}=require('./decks.cjs');
const policies=[require('./policy.cjs'),require('./frontier-policy.cjs')];
const study={'cro:kit':['crow-kitchen','crow'],'asy:mot':['asylum-moth','asylum'],'cen:fox':['cinnabar-fox','cinnabar']};
const is=(id,name)=>id?.endsWith(':'+name);
function witnesses(r){
 const seat=r.seats.indexOf('custom'), own=id=>id?.startsWith(seat+':');
 const found={},deer=new Set();let sakuraRaid=null,raidSakura=false;
 const mark=(name,i)=>{found[name]??=i;};
 for(const [i,e] of r.trace.entries()){
  if(e.name==='choice'&&e.label==='kitchen-search-follower'&&e.seat===seat){
   const id=e.selected[0],move=r.trace[i+1],field=r.trace[i+2];
   if(own(id)&&id.includes(':cro')&&move?.name==='search-reveal'&&move.id===id&&move.to==='field'
     &&field?.name==='zone'&&field.id===id&&field.to==='field')mark('apprentice_places_crow',i);
  }
  if(e.name==='choice'&&e.label==='moth-deer-minimum'&&e.seat===1-seat){
   const id=e.selected[0],seq=r.trace.slice(i+1,i+4);
   if(seq[0]?.name==='zone'&&seq[0].id===id&&seq[0].from==='hand'&&seq[0].to==='field'&&
      seq[2]?.name==='sin'&&seq[2].id===id)deer.add(id);
  }
  if(e.name==='clear-sin'||e.name==='zone'&&e.from==='field'&&(e.to!=='field'||e.owner!==e.fromOwner)){
   deer.delete(e.id);
   if(own(e.id)&&is(e.id,'fox14'))sakuraRaid=null;
  }
  if(e.name==='attack'){
   if(e.seat===seat&&e.holyWar&&deer.has(e.target)&&e.ids.some(id=>own(id)&&['mot05','mot09','mot11'].some(n=>is(id,n))))
    mark('deer_target_holy_war',i);
   raidSakura=e.seat===seat&&e.ids.some(id=>own(id)&&is(id,'fox14'));
   if(raidSakura&&sakuraRaid!==null)mark('sakura_raids_again_without_sin',i);
  }
  if(raidSakura&&e.name==='sin-prevented'&&own(e.id)&&is(e.id,'fox14'))sakuraRaid=i;
 }
 return found;
}
function studyBatch(dir,count=50,opponents=['white-fox','crow'],config={}){
 const {seedStart=5700,groups=study,pilots=policies,mark=witnesses,onRun}=config;
 assert.ok(Number.isInteger(count)&&count>0&&count<=50);
 if(dir)fs.mkdirSync(dir,{recursive:true});
 const result={seedStart,seedCount:count,opponents,swapSeats:true,lists:Object.fromEntries(Object.values(groups).map(([n])=>[n,variants[n].map(c=>c.id)])),batches:{}};
 for(const [pair,[variant,native]] of Object.entries(groups))for(const policy of pilots)for(const opponent of opponents){
  const row={custom:{wins:0,valid:0,stopped:0},prebuilt:{wins:0,valid:0,stopped:0},bothValid:0,customOnlyWins:0,prebuiltOnlyWins:0,examples:{},witnessGames:{},stops:[]};
  for(let seed=seedStart;seed<seedStart+count;seed++)for(const first of [false,true]){
   const got={};
   for(const [role,challenger] of [['custom',variant],['prebuilt',native]]){
    const r=replay(seed,first,{pilot:policy,opponent,challenger,withTrace:true});got[role]=r.outcome;
    const file=[policy.policyId,challenger,opponent,seed,+first].join('-')+'.json';
    if(dir)fs.writeFileSync(path.join(dir,file),JSON.stringify(r)+'\n');
    onRun?.({pair,policy:policy.policyId,opponent,role,challenger,file,result:r});
    if(r.outcome==='unresolved'){row[role].stopped++;row.stops.push({role,seed,first,reason:r.reason,traceSha256:r.traceSha256});continue;}
    row[role].valid++;if(r.outcome==='custom_win')row[role].wins++;
    if(role==='custom')for(const [id,seq] of Object.entries(mark(r))){
     row.witnessGames[id]=(row.witnessGames[id]??0)+1;
     row.examples[id]??={file,seed,first,seq,traceSha256:r.traceSha256};
    }
   }
   if(got.custom!=='unresolved'&&got.prebuilt!=='unresolved'){
    row.bothValid++;
    if(got.custom==='custom_win'&&got.prebuilt==='original_win')row.customOnlyWins++;
    if(got.custom==='original_win'&&got.prebuilt==='custom_win')row.prebuiltOnlyWins++;
   }
  }
  result.batches[[pair,policy.policyId,opponent].join('/')]=row;
 }
 return result;
}
if(require.main===module)process.stdout.write(JSON.stringify(studyBatch(process.argv[2],Number(process.argv[3]??50)),null,2)+'\n');
module.exports={studyBatch,witnesses,study};
