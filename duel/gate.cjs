'use strict';
// Primary card text and QA provenance: data/card-rules/dor.json.
// Shared sacrifice/ritual sequencing: rules/COMPLETE_RULEBOOK.md R05/R11.
const field=(g,seat,type,test=()=>true)=>g.cardsIn(seat,'field',c=>(!type||c.type===type)&&test(c));
const rituals=(g,seat)=>field(g,seat,'ritual');
const inZone=(g,seat,zone,type)=>g.cardsIn(seat,zone,c=>!type||c.type===type);
const one=(g,seat,label,pool,opt=false)=>pool.length
  ?g.choose(seat,label,pool.map(c=>c.id),{min:opt?0:1,max:1})[0]:undefined;
function chooseSacrifice(g,seat,ids,target){
  if(!ids.length)return true;
  const ritual=target??one(g,seat,'gate-sacrifice-ritual',rituals(g,seat));
  if(!ritual)return false;
  for(const id of ids)g.sacrifice(id,ritual);
  return true;
}
function repeat(n,fn){for(let i=0;i<n;i++)if(fn()===false)return false;return true;}
function recoverSpell(g,seat){
 const id=one(g,seat,'gate-recover-spell',inZone(g,seat,'discard','spell'));if(!id)return false;
 g.move(id,'hand');return true;
}
function remove(g,seat,targets,mode){
 const id=one(g,seat,'gate-'+mode,targets);return id?g[mode](id):false;
}
const typeTarget=(g)=>field(g,null,null,c=>['follower','location'].includes(c.type));
function ruinRitual(g,seat,star){
 const id=one(g,seat,'gate-destroy-ritual',rituals(g,1-seat));
 if(!id)return false;
 return star&&g.symbols(seat,'禁忌')>(g.card(id).calamity??0)?g.exile(id):g.destroy(id);
}
module.exports={
 dor01:{
  passive(g,id,{stat,target,seat}){return stat==='calamity'&&target?.type==='spell'&&g.card(id).owner===seat?1:0;},
  canQuick(g,_id,seat){return rituals(g,seat).length>0&&inZone(g,seat,'discard','spell').length>0;},
  quick(g,_id,seat){const id=one(g,seat,'gate-sacrifice-discard',inZone(g,seat,'discard','spell'));return id?chooseSacrifice(g,seat,[id]):false;}
 },
 dor02:{symbolNeeds:{知識:6}},
 dor03:{symbolNeeds:{煉金:6}},
 dor04:{symbolNeeds:{煉金:5,知識:5},ritualReady(g,_id,seat){return field(g,seat,'location',c=>c.locationType==='圖書館').length>0;}},
 dor05:{deconstructValue:1},
 dor06:{deconstructValue(g,_id,seat){return g.symbols(seat,'知識')>=3?2:1;},liveDeconstruction:true},
 dor07:{chant(g,_id,seat){
  const target=one(g,seat,'gate-sacrifice-ritual',rituals(g,seat));
  if(!target)return false;
  const deck=g.cardsIn(seat,'deck');
  if(!deck.length)return false;
  // Project ruling: if only one card is left, sacrifice that last card.
  // The ritual is selected before any identities of top-deck cards are available to the chooser.
  return chooseSacrifice(g,seat,deck.slice(0,2).map(c=>c.id),target);
 }},
 dor08:{deconstructValue:1,immuneSin:true,mayAccuseWhileImmune:true},
 dor09:{chant(g,_id,seat){return recoverSpell(g,seat);},deconstructValue:1},
 dor10:{chant(g,_id,seat){
  return repeat(field(g,seat,'location',c=>c.locationType==='圖書館').length,()=>{
   const id=one(g,seat,'gate-reactivate-deconstruct',field(g,seat,'follower',c=>!c.sin&&g.spec(c.id).deconstructValue));
   if(!id)return false;
   g.deconstruct(id);return true;
  });
 }},
 dor11:{chant(g,_id,seat){for(const c of inZone(g,seat,'discard','ritual'))g.place(c.id);return true;}},
 dor12:{becameSinful(g,_id,seat){
  const id=one(g,seat,'gate-discard-ritual',inZone(g,seat,'hand','ritual'),true);
  return id?g.discard(id):remove(g,seat,rituals(g,seat),'destroy');
 }},
 dor13:{
  soloRaid:true,
  passive(g,id,{stat,target,mode,seat}){
   return stat==='voice'&&target?.id===id&&mode==='attack'?2*field(g,seat,'follower',c=>!!c.deconstructTarget).length:0;
  }
 },
 dor14:{passive(g,id,{stat,seat}){
  const owner=g.card(id).owner;return stat==='preventStardust'&&owner!==seat&&g.symbols(owner,'禁忌')>=4?1:0;
 }},
 dor15:{passive(g,id,{stat,seat}){
  return stat==='ritualReduction'&&g.card(id).owner===seat&&g.symbols(seat,'知識')>=4?1:0;
 }},
 dor16:{location(g,_id,seat){
  return repeat(Math.floor(g.symbols(seat,'凋零')/2),()=>{
   if(!rituals(g,seat).length)return false;
   const id=one(g,seat,'gate-sacrifice-discard',inZone(g,seat,'discard'));
   return id?chooseSacrifice(g,seat,[id]):false;
  });
 }},
 dor17:{location(g,_id,seat){
  return repeat(Math.floor(g.symbols(seat,'煉金')/2),()=>{
   const id=one(g,seat,'gate-return-deck',g.cardsIn(seat,null,c=>c.type==='follower'&&['field','discard'].includes(c.zone)));
   if(!id)return false;g.move(id,'deck');g.shuffleZone(seat);return true;
  });
 }},
 dor18:{passive(g,id,{stat,seat}){
  return stat==='freeFirstSpell'&&g.card(id).owner===seat&&g.symbols(seat,'凋零')>=4?1:0;
 }},
 dor19:{
  spell(g,_id,seat){return remove(g,seat,typeTarget(g),'destroy');},
  starReplace(g,_id,seat){return remove(g,seat,typeTarget(g),'exile');}
 },
 dor20:{
  spell(g,_id,seat){g.lockNextTurn(1-seat,'location');return true;},
  starExtra(g,_id,seat){g.lockNextTurn(1-seat,'ritual');return true;}
 },
 dor21:{spell(g,_id,seat){return ruinRitual(g,seat,false);},starReplace(g,_id,seat){return ruinRitual(g,seat,true);}},
 dor22:{
  spell(g,_id,seat){
   if(!rituals(g,seat).length)return false;
   const ids=g.choose(seat,'gate-sacrifice-followers',field(g,seat,'follower').map(c=>c.id),{min:0,max:field(g,seat,'follower').length});
   return chooseSacrifice(g,seat,ids);
  },
  starExtra(g,_id,seat){
   const boost=Math.floor(inZone(g,seat,'sacrifice').length/3);
   if(boost)g.mod(seat,'ritualCalamity',boost);
   return true;
  }
 },
 dor23:{
  spell(g,_id,seat){
   const hand=inZone(g,seat,'hand');
   const ids=g.choose(seat,'gate-cycle-hand',hand.map(c=>c.id),{min:0,max:hand.length});
   for(const id of ids)g.discard(id);
   // 整理資料：換抽並非星塵回收的代價，牌庫不足時抽至用盡。
   return g.draw(seat,ids.length,{upTo:true});
  },
  starExtra(g,id,seat){
    const target=one(g,seat,'gate-recover',inZone(g,seat,'discard').filter(c=>c.id!==id));if(!target)return false;
    g.move(target,'hand');return true;
  }
 },
 dor24:{
  spell(g,id,seat){return chooseSacrifice(g,seat,[id]);},
  starExtra(g,_id,seat){return repeat(Math.floor(g.symbols(seat,'煉金')/2),()=>g.draw(seat,1));}
 }
};
