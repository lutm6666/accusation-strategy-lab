'use strict';
const base=require('./crow-aware-policy.cjs');
const ownGate=(g,seat)=>g.cardsIn(seat,null,c=>c.printedId==='dor01'&&['plot','field'].includes(c.zone)).length>0;
const cheapest=(g,ids,fn)=>[...ids].sort((a,b)=>fn(g.card(a))-fn(g.card(b))||a.localeCompare(b))[0];
const worth=c=>c.type==='ritual'?9:c.symbols.length*1.3+(c.volume??0)*.45+(['dor05','dor06','dor15','dor24','fox18'].includes(c.printedId)?2:0);
function pick(input){
 const {game:g,seat,label,options,min,max}=input;
 if(!options.length)return [];
 if(['gate-sacrifice-ritual','deconstruct'].includes(label)&&ownGate(g,seat)){
  const target=cheapest(g,options,c=>g.ritualDeficit(c.id)+(c.printedId==='dor04'&&!g.cardsIn(seat,'field',x=>x.locationType==='圖書館').length?3:0));
  return [target];
 }
 if(label==='gate-reactivate-deconstruct'){
  const target=cheapest(g,options,c=>c.deconstructTarget?3:0);
  return [target];
 }
 if(label==='gate-destroy-ritual'||label==='gate-destroy'||label==='gate-exile'){
  const target=cheapest(g,options,c=>(c.owner===seat?100:-worth(c))-(c.type==='ritual'&&c.owner!==seat&&g.ritualReady(c.id)?20:0));
  return target?[target]:[];
 }
 if(label==='gate-sacrifice-followers'){
  const rituals=g.cardsIn(seat,'field',c=>c.type==='ritual');
  if(!rituals.length)return [];
  const deficit=Math.min(...rituals.map(c=>g.ritualDeficit(c.id)));
  // Do not promise two reductions when sacrificing an active symbol/link.
  return options.filter(id=>g.card(id).sin&&!g.card(id).symbols.some(s=>s==='知識'||s==='煉金')).slice(0,Math.min(max,deficit));
 }
 if(label==='gate-cycle-hand'){
  const n=Math.min(g.cardsIn(seat,'deck').length,Math.max(0,options.length-3),2);
  return [...options].sort((a,b)=>worth(g.card(a))-worth(g.card(b))).filter(id=>g.card(id).type!=='ritual').slice(0,n);
 }
 if(label==='gate-sacrifice-discard'||label==='gate-return-deck'){
  return [cheapest(g,options,c=>(c.zone==='field'?10:0)+worth(c))];
 }
 return base.pick(input);
}
function selectAction(g,seat,legal,played){
 const baseChoice=base.selectAction(g,seat,legal,played);
 if(!ownGate(g,seat))return baseChoice;
 const own=g.cardsIn(seat,'field'), enemy=g.cardsIn(1-seat,'field');
 const rituals=own.filter(c=>c.type==='ritual');
 const ready=legal.filter(a=>a.kind==='end'&&a.ritual).sort((a,b)=>g.calamity(b.ritual)-g.calamity(a.ritual));
 const score=g.cardsIn(seat,'score').length;
 if(ready.length&&(score===1||g.actions===0))return ready[0];
 const rivalThreat=g.cardsIn(1-seat,'score').length===1&&enemy.some(c=>c.type==='ritual'&&g.ritualReady(c.id));
 if(rivalThreat&&!ready.length){
  const control=legal.find(a=>a.kind==='play'&&a.id.endsWith(':dor21'));
  if(control)return control;
 }
 if(!rituals.length&&g.actions>0){
  const symbols=s=>g.symbols(seat,s);
  const order=symbols('知識')>=symbols('煉金')?['dor02','dor03','dor04']:['dor03','dor02','dor04'];
  const setup=order.map(id=>legal.find(a=>a.kind==='play'&&a.id.endsWith(':'+id))).find(Boolean);
  if(setup)return setup;
 }
 if(baseChoice.kind==='quick'||baseChoice.kind==='rebuild'||!rituals.length)return baseChoice;
 const ranked=legal.filter(a=>a.kind==='play').map(a=>{
  const c=g.card(a.id);
  if(c.type==='ritual')return [a,0];
  const gain=Math.max(0,...rituals.map(r=>{
   const req=g.spec(r.id).symbolNeeds??{};
   const symbols=c.symbols.filter(s=>req[s]>g.symbols(seat,s)).length;
   const deficit=g.ritualDeficit(r.id);
   const key=g.spec(c.id).deconstructValue;
   const support=typeof key==='number'?key:typeof key==='function'?1:0;
   const sacrifice=['dor24','dor07'].includes(c.printedId)&&g.cardsIn(seat,'deck').length>=3?1:0;
   const library=r.printedId==='dor04'&&c.locationType==='圖書館'&&!own.some(x=>x.locationType==='圖書館')?2:0;
   return Math.min(deficit,symbols+support+sacrifice)+library;
  }));
  return [a,gain];
 }).filter(([,v])=>v>=2).sort((a,b)=>b[1]-a[1]||a[0].id.localeCompare(b[0].id));
 if(ranked.length&&['play','end','attack'].includes(baseChoice.kind)&&!ready.length)return ranked[0][0];
 return baseChoice;
}
module.exports={...base,policyId:'public-gate-resource-v1',pick,selectAction};
