'use strict';
const {studyBatch,witnesses}=require('./probe-frontier.cjs');
const base=require('./policy.cjs'),frontier=require('./frontier-policy.cjs'),wide=require('./wide-policy.cjs');
const groups={'mot:cen':['moth-cinnabar','moth'],'vir:dor':['virus-gate','virus'],'fox:kit':['fox-kitchen','white-fox']};
const repeat={'asy:mot':['asylum-moth','asylum']};
const is=(id,name)=>id?.endsWith(':'+name);
function wideWitnesses(r){
 const found={},seat=r.seats.indexOf('custom'),own=id=>id?.startsWith(seat+':');
 const field=new Set(),decks=require('./decks.cjs').catalogs;
 const bridgeIds=new Set(Object.values(decks).flat().filter(c=>c.locationType==='橋').map(c=>c.id));
 const siteIds=new Set(Object.values(decks).flat().filter(c=>c.type==='地點').map(c=>c.id));
 const dynamic=new Set();
 for(const [i,e] of r.trace.entries()){
  const next=r.trace[i+1], third=r.trace[i+2];
  if(e.name==='transform-woodland')dynamic.add(e.id);
  if(e.name==='zone'){
   if(e.from==='field'&&e.fromOwner===seat)field.delete(e.id);
   if(e.to==='field'&&e.owner===seat)field.add(e.id);
   if(e.to!=='field')dynamic.delete(e.id);
  }
  if(e.name==='ritual-complete'&&e.owner===seat&&is(e.id,'mot04')&&[...field].some(id=>is(id,'cen17'))){
   const bridges=[...field].filter(id=>bridgeIds.has(id.slice(2))&&!dynamic.has(id));
   if(bridges.length===1&&is(bridges[0],'cen17')&&[...field].filter(id=>siteIds.has(id.slice(2))||dynamic.has(id)).length>=4)
    found.last_light_only_cinnabar_bridge??=i;
  }
  if(e.name==='choice'&&e.seat===seat&&e.label==='gate-recover-spell'){
   const id=e.selected[0];
   if(own(id)&&/vir(19|20|21|22|23)$/.test(id)&&next?.name==='zone'&&next.id===id&&next.from==='discard'&&next.to==='hand')
    found.occultist_recovers_virus_attachment??=i;
  }
  if(e.name==='choice'&&e.seat===seat&&e.label==='kitchen-search-follower'){
   const id=e.selected[0];
   if(own(id)&&id.includes(':fox')&&next?.name==='search-reveal'&&next.id===id&&next.to==='field'&&
      third?.name==='zone'&&third.id===id&&third.to==='field')found.apprentice_places_fox??=i;
  }
 }
 return found;
}
function run(dir,count){
 const opponents=['gate','virus'];
 const newPairs=studyBatch(dir,count,opponents,{seedStart:6000,groups,pilots:[base,wide],mark:wideWitnesses});
 const followup=studyBatch(dir,count,opponents,{seedStart:6000,groups:repeat,pilots:[base,frontier],mark:witnesses});
 return {newPairs,followup};
}
if(require.main===module)process.stdout.write(JSON.stringify(run(process.argv[2],Number(process.argv[3]??50)),null,2)+'\n');
module.exports={run,wideWitnesses,groups};
