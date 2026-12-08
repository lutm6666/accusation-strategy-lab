'use strict';
// Printed Exile cards, paper timing, and the Exiles FAQ (Q1–Q7).
const field=(g,s,t,ok=()=>true)=>g.cardsIn(s,'field',c=>(!t||c.type===t)&&ok(c));
const zone=(g,s,z,t)=>g.cardsIn(s,z,c=>!t||c.type===t);
const fol=(g,s)=>field(g,s,'follower');
const one=(g,s,label,list,opt=false)=>list.length?g.choose(s,label,list.map(c=>c.id),{min:opt?0:1,max:1})[0]:undefined;
const wood=c=>c.type==='location'&&c.locationType==='荒野';
function discard(g,s){
 const id=one(g,s,'exile-discard',zone(g,s,'hand'));return id?g.discard(id):false;
}
function sacrifice(g,s,id){
 const r=one(g,s,'exile-sacrifice-ritual',field(g,s,'ritual'));return r?g.sacrifice(id,r):false;
}
const ownerStat=(g,id,stat,query)=>query.stat===stat&&query.seat===g.card(id).owner;
module.exports={
 exi01:{chant(g,_id,s){return g.draw(s,1)&&discard(g,s);}},
 exi02:{accused(g,_id,s){
  const id=one(g,s,'exile-destroy-own',fol(g,s));return id?g.destroy(id):false;
 }},
 exi03:{passive(_g,_id,{stat}){return stat==='ritualCalamity'?-1:0;}},
 exi04:{guardValue:3,noWoodlandGuard:true},
 exi05:{chant(g,_id,s){
  if(!field(g,s,'ritual').length)return false;
  const id=one(g,s,'exile-optional-sacrifice',g.cardsIn(s,null,c=>c.type==='ritual'&&['hand','discard'].includes(c.zone)),true);
  return id?sacrifice(g,s,id):false;
 }},
 exi06:{
  accused(g,id){return g.exileDuringAccusation(id);},
  becameSinful(g,id){return g.exile(id);}
 },
 exi07:{triggers:{spellPlayed(g,id,s,e){
  if((g.card(e.id).raw.calamity??0)>2)return false; // Printed doom, not the boosted counter threshold.
  const x=one(g,s,'exile-clear-sin',fol(g,s).filter(c=>c.sin));
  if(!x||!g.sin(x,false)||g.result)return false;
  if(g.card(id).zone==='field')g.move(id,'hand');return true;
 }}},
 exi08:{chant(g,_id,s){
  const id=one(g,s,'exile-follower',field(g,null,'follower',c=>c.sin&&g.voice(c.id)>=3));
  return id?g.exile(id):false;
 }},
 exi09:{chant(g,_id,s){
  const selected=g.choose(s,'exile-up-to-two-own-spells',zone(g,s,'discard','spell').map(c=>c.id),{min:0,max:2});
  for(const id of selected)g.exileOutOfField(id);
  const other=zone(g,1-s,'discard'),n=Math.min(other.length,selected.length);
  if(n)for(const id of g.choose(s,'exile-enemy-discard',other.map(c=>c.id),{min:n,max:n}))g.exileOutOfField(id);
  return selected.length>0;
 }},
 exi10:{passive(g,id,q){return ownerStat(g,id,'spellCalamity',q)?zone(g,q.seat,'discard','ritual').length:0;}},
 exi11:{accusationEffectScreen:true},
 exi12:{passive(g,id,q){
  return ownerStat(g,id,'ritualCalamity',q)&&field(g,q.seat,'location',c=>c.locationType==='庭院').length>=2&&zone(g,q.seat,'score','ritual').length>0?1:0;
 }},
 exi13:{location(g,_id,s){
  if(!discard(g,s))return false;
  const n=Math.floor(zone(g,s,'discard').length/7);if(n)g.mod(s,'ritualCalamity',n);return true;
 }},
 exi14:{location(g,id,s){
  const n=zone(g,s,'discard').filter(wood).length;
  if(!n)return false;
  for(let i=0;i<n&&!g.result;i++){
   const target=one(g,s,'exile-cemetery-destroy',field(g,1-s,null,c=>['follower','location'].includes(c.type)));
   if(!target||!g.destroy(target))return false;
  }
  if(g.result)return true;
  for(const w of zone(g,s,'discard').filter(wood))g.exileOutOfField(w.id);
  if(g.card(id).zone==='field'&&!g.result)g.destroy(id);
  return true;
 }},
 exi15:{
  spell(g,_id,s){const id=one(g,s,'exile-clear-sin',field(g,null,'follower',c=>c.sin));return id?g.sin(id,false):false;},
  starExtra(g,_id,s){
   if(!field(g,s,'ritual').length)return false;
   const id=one(g,s,'exile-potion-sacrifice',fol(g,s).filter(c=>!c.sin));
   if(!id||!sacrifice(g,s,id)||g.result)return false;
   g.mod(s,'ritualCalamity',1);return true;
  }
 },
 exi16:{
  spell(g,_id,s){
   const id=one(g,s,'exile-search',zone(g,s,'deck'),true);
   if(id)return g.find(s,id,{to:'hand'});
   if(zone(g,s,'deck').length)g.shuffleZone(s);return false;
  },
  starExtra(g,_id,s){const id=one(g,s,'exile-place-location',zone(g,s,'hand','location'),true);return id?g.place(id):false;}
 },
 exi17:{
  spell(g,_id,s){
   const id=one(g,s,'exile-own-ritual',zone(g,s,'discard','ritual'));if(!id)return false;
   g.exileOutOfField(id);g.mod(s,'ritualCalamity',2);return true;
  },
  starCalamity(g,_id,s){return field(g,s,'location',c=>c.locationType==='圖書館').length;}
 },
 exi18:{
  muteLeader:true,attachmentSpell:true,
  spell(g,id,s){const target=one(g,s,'exile-mute-leader',field(g,1-s,'leader'));return target?g.attach(id,target):false;},
  starCalamity(g,_id,s){return fol(g,s).filter(c=>c.printedId.startsWith('exi')).length;}
 },
 exi31:{offering:true,destroyed(g,id,s){
  g.move(id,'plot');
  const target=one(g,s,'exile-sin',fol(g,s).filter(c=>!c.sin));
  return target?g.sin(target):false;
 }},
 exi32:{
  accused(g,id,s){g.event('hand-reveal',{id,owner:s,ids:zone(g,s,'hand').map(c=>c.id)});return true;},
  destroyed(g,id,s){if(g.turn!==s)return false;g.event('hand-reveal',{id,owner:1-s,ids:zone(g,1-s,'hand').map(c=>c.id)});return true;}
 },
 exi33:{holyWar:true,soloRaid:true,
  raidExileReplacement(){return true;},
  afterOwnRaid(g,id,_s,{targetRemoved,exileInstead}){
   return targetRemoved&&exileInstead&&g.card(id).zone==='field'?g.exile(id):false;
  }
 }
};
