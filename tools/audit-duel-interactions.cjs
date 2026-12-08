'use strict';
// Summarizes only the supplied 1v1 replay bundles; absence is not evidence of illegality.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {variants}=require('../duel/decks.cjs');
const {pairs}=require('../data/pairings.json');
const ids={gate:'dor',virus:'vir',cinnabar:'cen',kitchen:'kit',moth:'mot',asylum:'asy',crow:'cro','white-fox':'fox'};
const caseList=[
 ['rescue-deconstruction','resolved','duel-virus.test.cjs'],
 ['accusation-entry-deconstruction','resolved','duel-virus.test.cjs'],
 ['accusation-entry-guard','resolved','duel-virus.test.cjs'],
 ['factory-recast-discard','resolved','duel-virus.test.cjs'],
 ['parasite-host-leaves','resolved','duel-virus.test.cjs'],
 ['rat-king-win','resolved','duel-virus.test.cjs'],
 ['gu-ancestor-win','resolved','duel-cinnabar.test.cjs'],
 ['oven-nested-destruction-shortfall','resolved','duel-kitchen.test.cjs'],
 ['organize-shortfall-with-stardust','resolved','duel-gate.test.cjs'],
 ['infected-saint-one-woodland','resolved','duel-virus.test.cjs'],
 ['parasite-removed-alone','resolved','duel-virus.test.cjs'],
 ['rescue-guard','resolved','duel-virus.test.cjs'],
 ['team-two-versus-two-full-game','not_tested',null]
];
const card=(key,id)=>id?.endsWith(':'+key);
const win=(r,e)=>r.outcome!=='unresolved'&&e.name==='win';
function marks(r){
 const result=new Set(), converted=new Map(), candidates=new Set();
 const tr=r.trace;
 for(let i=0;i<tr.length;i++){
  const e=tr[i], next=tr[i+1], prior=tr[i-1];
  if(e.name==='entry-deconstruct-unavailable'&&card('vir06',e.by))result.add('accusation-entry-deconstruction');
  if(e.name==='entry-guard-unavailable'&&card('vir06',e.by))result.add('accusation-entry-guard');
  if(e.name==='effect-play'&&card('vir14',e.source)&&e.from==='discard')candidates.add(e.id);
  if((e.name==='attach'||e.name==='exile')&&candidates.has(e.id)){
   // In the studied bundles this only credits recasts that successfully attached,
   // not cases where the nested accusation voided the attachment.
   if(e.name==='attach')result.add('factory-recast-discard');
   candidates.delete(e.id);
  }
  if(e.name==='zone'&&e.from==='limbo'&&e.to==='discard')candidates.delete(e.id);
  if(e.name==='transform-woodland')converted.set(e.id,e.attachment);
  if(e.name==='zone'&&e.from==='field'&&e.to!=='field'&&converted.has(e.id)){
   if(tr.slice(i+1,i+4).some(x=>x.name==='zone'&&x.id===converted.get(e.id)&&x.to==='discard'))
    result.add('parasite-host-leaves');
   converted.delete(e.id);
  }
  if(e.name==='stardust-extra'&&card('dor23',e.id)&&!e.baseSucceeded&&['draw-empty','draw-shortfall'].includes(prior?.name)
   &&next?.name==='choice'&&next.label==='gate-recover'&&tr[i+2]?.name==='zone'&&tr[i+2].to==='hand'&&tr[i+2].id===next.selected[0])
   result.add('organize-shortfall-with-stardust');
  if(e.name==='stardust-extra'&&card('vir23',e.id)&&next?.name==='choice'&&next.label==='virus-seize'){
   const id=next.selected[0], unlink=tr[i+2], transfer=tr[i+3];
   if(id&&unlink?.name==='unlink-deconstruction'&&unlink.id===id&&transfer?.name==='zone'&&transfer.id===id
    &&transfer.from==='field'&&transfer.to==='field'&&transfer.fromOwner!==transfer.owner)result.add('rescue-deconstruction');
  }
  if(e.name==='choice'&&e.label==='virus-place-woodlands'&&e.options.length===1&&e.selected[0]&&
   next?.name==='zone'&&next.id===e.selected[0]&&next.from==='discard'&&next.to==='field')
   result.add('infected-saint-one-woodland');
  if(e.name==='restore-parasite-host'&&card('vir21',e.attachment)&&e.sin)result.add('parasite-removed-alone');
  if(e.name==='stardust-extra'&&card('vir23',e.id)&&next?.name==='choice'&&next.label==='virus-seize'){
   const id=next.selected[0],unlink=tr[i+2],transfer=tr[i+3];
   if(id&&unlink?.name==='unguard'&&unlink.id===id&&transfer?.name==='zone'&&transfer.id===id
    &&transfer.from==='field'&&transfer.to==='field'&&transfer.fromOwner!==transfer.owner)result.add('rescue-guard');
  }
  if(e.name==='oven-incomplete')result.add('oven-nested-destruction-shortfall');
  if(win(r,e)&&e.reason==='rat-king')result.add('rat-king-win');
  if(win(r,e)&&e.reason==='gu-ancestor')result.add('gu-ancestor-win');
 }
 const why=r.reason?.message??'';
 if(r.outcome==='unresolved'&&why.startsWith('Infected Saint exact two'))result.add('infected-saint-one-woodland');
 if(r.outcome==='unresolved'&&why.startsWith('Removing Parasite separately'))result.add('parasite-removed-alone');
 if(r.outcome==='unresolved'&&why.startsWith('Control transfer of a supported follower')&&
    r.reason.context?.origin?.printedId==='vir23')result.add('rescue-guard');
 return result;
}
function audit(directories){
 assert.ok(directories.length,'Supply at least one replay directory');
 const variantsToPair=Object.fromEntries(Object.entries(variants).map(([name,cards])=>{
  const main=cards[0].id.slice(0,3), sub=new Set(cards.slice(16).map(c=>c.id.slice(0,3)).filter(x=>x!=='exi'));
  assert.equal(sub.size,1,name);return [name,[main,...sub].join(':')];
 }));
 const directions=Object.fromEntries(pairs.map(x=>[x.key,{lists:[],validGames:0,stoppedGames:0}]));
 const rows=Object.fromEntries(caseList.map(([id,directedTest,testFile])=>[id,{directedTest,testFile,validGames:0,stoppedGames:0,examples:{}}]));
 const matchers=Object.keys({...ids,...variants}).flatMap(challenger=>Object.keys(ids).map(opponent=>({
  challenger,opponent,pattern:new RegExp('-'+challenger+'-'+opponent+'-(\\d+)-([01])\\.json$')
 }))).sort((a,b)=>b.challenger.length-a.challenger.length);
 const seen=new Set(), bundles={};let validGames=0,stoppedGames=0;
 for(const input of directories){
  const bundle=path.basename(input);assert.ok(!Object.hasOwn(bundles,bundle),'Repeated bundle '+bundle);
  bundles[bundle]={validGames:0,stoppedGames:0};
  for(const file of fs.readdirSync(input).filter(f=>f.endsWith('.json')).sort()){
   let found;
   for(const {challenger,opponent,pattern} of matchers){
    const m=pattern.exec(file);
    if(m){found={challenger,opponent,seed:Number(m[1]),first:m[2]==='1',policy:file.slice(0,m.index)};break;}
   }
   assert.ok(found,file);
   const {challenger,opponent,seed,first,policy}=found;
   assert.ok(!seen.has(file),'Duplicate replay identity '+file);seen.add(file);
   const r=JSON.parse(fs.readFileSync(path.join(input,file),'utf8'));
   assert.equal(r.seed,seed,file);assert.equal(r.customFirst,first,file);
   assert.equal(r.traceSha256,crypto.createHash('sha256').update(JSON.stringify({decisions:r.decisions,trace:r.trace})).digest('hex'),file);
   const stopped=r.outcome==='unresolved', key=stopped?'stoppedGames':'validGames';
   assert.equal(r.trace.filter(e=>e.name==='win').length,stopped?0:1,file);
   bundles[bundle][key]++;if(stopped)stoppedGames++;else validGames++;
   if(variantsToPair[challenger]){
    const d=directions[variantsToPair[challenger]];
    assert.ok(d,challenger);if(!d.lists.includes(challenger))d.lists.push(challenger);d[key]++;
   }
   for(const id of marks(r)){
    const row=rows[id];row[key]++;
    row.examples[key]??={bundle,file,seed,first,challenger,opponent,policy,traceSha256:r.traceSha256};
   }
  }
 }
 for(const d of Object.values(directions))d.lists.sort();
 return {schemaVersion:1,validGames,stoppedGames,bundles:bundles,cases:rows,directions};
}
if(require.main===module)process.stdout.write(JSON.stringify(audit(process.argv.slice(2)),null,2)+'\n');
module.exports={audit,marks};
