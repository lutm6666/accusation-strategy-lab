'use strict';
const base=require('./tabletop-combo-policy.cjs');

// Counterfactuals are static estimates over visible cards. Never run an
// effect, draw an unknown card, or query the opponent's hand/deck contents.
const supported=new Set(['fox01','cro01','asy01','kit01']);
const types={'信徒':'follower','地點':'location','魔法':'spell'};
const compare=(a,b)=>a<b?-1:a>b?1:0;
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
function model(g){
 const field=[g.cardsIn(0,'field'),g.cardsIn(1,'field')];
 const guard=new Map(field.flat().filter(c=>c.type==='location').map(c=>[c.id,g.guard(c.id)]));
 const voice=new Map(field.flat().filter(c=>c.type==='follower').map(c=>[c.id,g.voice(c.id,'normal')]));
 const saved=new Map(),zones=new Map();
 const cards=(seat,zone)=>{const key=seat+':'+zone;if(!zones.has(key))zones.set(key,g.cardsIn(seat,zone));return zones.get(key);};
 function gap(r,change={}){
  const conditions=r.raw?.effects?.find(c=>c.kind==='ritual')?.conditions;
  if(!conditions?.length)return Infinity;
  const visible=(seat,zone)=>{
   if(zone!=='field')return cards(seat,zone);
   const list=field[seat].filter(x=>x.id!==change.remove&&x.attachedTo!==change.remove);
   return change.add?.owner===seat?[...list,change.add]:list;
  };
  // For the active ritual the official non-projected deficit supplies current
  // symbol reductions. This avoids reapplying reductions to count conditions.
  if(!saved.has(r.id)){
   const rawGap=sum(conditions.filter(c=>c.metric==='symbol_count'&&c.owner==='self'),c=>Math.max(0,c.amount-g.symbols(r.owner,c.symbol)));
   saved.set(r.id,r.zone==='field'&&rawGap?Math.max(0,rawGap-g.ritualDeficit(r.id)):0);
  }
  let structural=0,symbolic=0;
  for(const c of conditions){
   const s=r.owner,zone=c.zone;
   if(zone==='deck'){
    const n=cards(c.owner==='chosen_enemy'?1-s:s,'deck').length;
    structural+=Math.min(8,Math.abs(n-c.amount));continue;
   }
   const list=c.owner==='all_players'?[...visible(s,zone),...visible(1-s,zone)]:
    visible(c.owner==='chosen_enemy'?1-s:s,zone);
   let count=0,divisor=1;
   if(c.metric==='symbol_count')count=sum(list,x=>x.symbols.filter(y=>y===c.symbol).length);
   else if(c.metric==='distinct_symbol_count')count=new Set(list.flatMap(x=>x.symbols)).size;
   else if(c.metric==='any_card_present'){structural+=list.some(x=>c.cardIds.includes(x.printedId))?0:2;continue;}
   else if(c.metric==='total_guard'){
    const removed=change.remove?field[s].find(x=>x.id===change.remove):null;
    count=sum(list.filter(x=>x.type==='location'),x=>(guard.get(x.id)??x.guard??0)-(removed?.guardTarget===x.id&&!removed.sin?removed.guardAmount:0));
    divisor=4;
   }else if(c.metric==='card_count') count=list.filter(x=>(!c.cardType||x.type===types[c.cardType])&&
    (!c.locationType||x.locationType===c.locationType)&&(!c.symbol||x.symbols.includes(c.symbol))&&
    (c.state!=='attached'||x.attachedTo)&&(c.state!=='sinful'||x.sin)&&(c.state!=='non_sinful'||!x.sin)&&
    (!c.voice||(voice.get(x.id)??x.volume??0)>=c.voice.amount)).length;
   else return Infinity;
   const delta=(c.operator==='lte'?Math.max(0,count-c.amount):Math.max(0,c.amount-count))/divisor;
   if(c.metric==='symbol_count')symbolic+=delta;else structural+=delta;
  }
  const removed=change.remove&&field[r.owner].find(x=>x.id===change.remove&&x.deconstructTarget===r.id&&!x.sin);
  return structural+Math.max(0,symbolic-Math.max(0,saved.get(r.id)-(removed?.deconstructAmount??0)));
 }
 return {field,gap};
}
function selectAction(g,seat,legal,played){
 const usual=base.selectAction(g,seat,legal,played);
 if(usual.ritual||!g.actions||usual.kind==='quick'||usual.kind==='rebuild')return usual;
 const leader=['plot','field','discard','exile'].flatMap(z=>g.cardsIn(seat,z,c=>c.type==='leader'&&c.originalOwner===seat))[0];
 // Keep existing plans for factions that did not improve in the comparison panel.
 if(!supported.has(leader?.printedId))return usual;
 const chosen=usual.kind==='play'?g.card(usual.id):null;
 // Keep specialists' special-win attempts and utility effects.
 if(['cen24','vir24','fox06','kit23','kit14','dor10','cro10','cro21'].includes(chosen?.printedId))return usual;
 const enemy=1-seat,{field,gap}=model(g);
 const ready=field[enemy].filter(c=>c.type==='ritual'&&g.ritualReady(c.id));
 if(ready.length){
  const lastPoint=g.cardsIn(enemy,'score').length===1;
  // A raid only disrupts the ritual if *all* currently ready routes are hit.
  const raids=legal.filter(a=>a.kind==='attack'&&!a.uncertain&&(lastPoint||a.ids.length===1)&&ready.every(r=>gap(r,{remove:a.target})>0&&Number.isFinite(gap(r,{remove:a.target}))));
  if(raids.length)return [...raids].sort((a,b)=>a.ids.length-b.ids.length||compare(a.target,b.target))[0];
 }
 if(!['play','end','attack'].includes(usual.kind)||chosen?.type==='spell'||chosen?.type==='leader')return usual;
 const plays=legal.filter(a=>a.kind==='play'&&!a.payments?.length).map(a=>[a,g.card(a.id)]);
 const own=field[seat].filter(c=>c.type==='ritual');
 const support=plays.filter(([,c])=>['location','follower'].includes(c.type));
 const inHand=plays.filter(([,c])=>c.type==='ritual');
 // Look one printed contribution ahead (not a prediction of triggers).
 // Preserve the native action unless there is a concrete, reachable payoff.
 if(inHand.length){
  const plans=inHand.map(([a,r])=>[a,Math.min(gap(r),...(g.actions>=2?support.map(([,c])=>gap(r,{add:c})):[]))])
   .filter(([,v])=>v===0);
  if(plans.length){
   const preferred=plans.find(([a])=>a===usual);
   if(preferred)return usual;
   return base.selectAction(g,seat,plans.map(([a])=>a),played);
  }
 }
 if(!own.length&&chosen?.type==='ritual'&&inHand.length>1){
  const effort=r=>Math.min(gap(r),...support.map(([,c])=>gap(r,{add:c})+.35));
  const ranked=inHand.map(([a,r])=>[a,effort(r)]).sort((x,y)=>x[1]-y[1]||compare(x[0].id,y[0].id));
  if(ranked[0][1]+1<effort(chosen))return ranked[0][0];
 }
 if(own.length&&support.length){
  const current=Math.min(...own.map(r=>gap(r)));
  if(current>0){
   const openings=support.filter(([,c])=>own.some(r=>gap(r,{add:c})===0));
   if(openings.length)return openings.some(([a])=>a===usual)?usual:base.selectAction(g,seat,openings.map(([a])=>a),played);
   if(chosen&&(!g.spec(chosen.id).chant&& !g.spec(chosen.id).triggers)){
    const gain=c=>current-Math.min(...own.map(r=>gap(r,{add:c})));
    const ordinary=support.filter(([,c])=>gain(c)>=Math.max(1,gain(chosen)+1.75));
    if(ordinary.length)return base.selectAction(g,seat,ordinary.map(([a])=>a),played);
   }
  }
 }
 return usual;
}
module.exports={...base,policyId:'tabletop-faction-v4',selectAction,model};
