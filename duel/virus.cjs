'use strict';
// Fictional card effects. Sources: data/card-rules/vir.json and official QA.
const field=(g,s,type,f=()=>true)=>g.cardsIn(s,'field',c=>c.type===type&&f(c));
const followers=(g,s)=>field(g,s,'follower');
const woods=(g,s,z='field')=>g.cardsIn(s,z,c=>c.type==='location'&&c.locationType==='荒野');
const exiled=(g,s)=>g.cardsIn(s,'exile',c=>c.type==='follower');
const attached=(g,id)=>g.cardsIn(null,'field',c=>c.type==='spell'&&c.attachedTo&&(id===undefined||c.attachedTo===id));
const threshold=(g,s,cap)=>followers(g,1-s).filter(c=>g.voice(c.id)<cap);
const one=(g,s,label,pool,opt=false)=>pool.length?g.choose(s,label,pool.map(c=>c.id),{min:opt?0:1,max:1})[0]:undefined;
const take=(g,s,cap,{unlinkConfirmed=false}={})=>{
 const target=one(g,s,'virus-seize',threshold(g,s,cap));
 if(!target)return false;
 // This option is enabled only where the player confirmed existing support is removed.
 if(unlinkConfirmed)g.unlinkSupport(target);
 return g.seize(target,s);
};
const searched=(g,s,zones)=>{
 const have=zones.filter(z=>g.cardsIn(s,z).length);
 if(!have.length)return false;
 const [z]=have.length>1?g.choose(s,'virus-search-zone',have,{min:1,max:1}):have;
 const picked=one(g,s,'virus-search-spell',g.cardsIn(s,z,c=>c.type==='spell'),true);
 if(picked)return g.find(s,picked,{to:'hand'});
 if(z==='deck')g.shuffleZone(s);
 return false;
};
const magic=(g,s,source,n,zones,attachment=false)=>{
 for(let i=0;i<n&&!g.result;i++){
  const id=one(g,s,'virus-cast',g.cardsIn(s,null,c=>zones.includes(c.zone)&&c.type==='spell'&&(!attachment||g.isAttachmentSpell(c.id))),true);
  if(!id)return i>0;
  g.playEffectSpell(id,source,zones);
 }
 return n>0;
};
const attach=(g,id,s,eligible=()=>true)=>{
 const target=one(g,s,'virus-attach-'+g.card(id).printedId,field(g,null,'follower',eligible));
 if(!target)return false;
 g.attach(id,target);return target;
};
const reduce=(g,id,{stat,target})=>stat==='voice'&&target?.type==='follower'&&g.card(id).attachedTo===target.id?-2:0;
module.exports={
 vir01:{
  passive(g,id,{stat,target,seat}){return stat==='voice'&&target?.type==='follower'&&target.zone==='field'&&seat!==g.card(id).owner&&attached(g,target.id).length? -1:0;},
  canQuick(g,_id,s){return threshold(g,s,1).length>0;},
  quick(g,_id,s){return take(g,s,1,{unlinkConfirmed:true});}
 },
 vir02:{
  ritualReady(g,_id,s){return exiled(g,s).length>=4;},
  passive(g,id,{stat,target,seat}){
   // Calamity is queried with the ritual in play; scope the bonus to this instance.
   return stat==='ritualCalamity'&&target?.id===id&&exiled(g,seat).length>=7?1:0;
  }
 },
 vir03:{symbolNeeds:{自然:4},ritualReady(g){return attached(g).length>=3;}},
 vir04:{ritualReady(g,_id,s){return new Set(g.cardsIn(s,'field').flatMap(c=>c.symbols)).size>=6;}},
 vir05:{passive(g,id,{stat,target,seat}){
  const own=g.card(id).owner;
  return stat==='voice'&&target?.type==='follower'&&target.zone==='field'&&seat!==own?-Math.floor(g.symbols(own,'禁忌')/4):0;
 }},
 vir06:{accused(g,_id,s,{against}){
  const c=g.card(against);
  return c.type==='follower'&&c.zone==='field'&&c.owner!==s&&g.voice(c.id)<field(g,s,'location',x=>x.locationType==='聖地').length?g.seize(c.id,s):false;
 }},
 vir07:{chant(g,id,s){
  const picks=g.choose(s,'virus-exile-up-to-two',followers(g,s).map(c=>c.id),{min:0,max:2});
  for(const pick of picks){
   if(g.result)return true;
   if(g.card(pick).zone!=='field'||!g.exile(pick))continue;
   const pool=woods(g,s,'discard');
   if(pool.length===1)g.fail('Infected Saint exact two woodlands with one in discard needs a ruling',{id,pick});
   if(!pool.length)return false;
   for(const w of g.choose(s,'virus-place-woodlands',pool.map(c=>c.id),{min:2,max:2}))g.place(w);
  }
  return picks.length>0;
 }},
 vir08:{triggers:{spellPlayed(g,_id,s,{doom}){
  if(doom<4)return false;
  const target=one(g,s,'virus-exile-own',followers(g,s));
  if(!target||!g.exile(target)||g.result)return false;
  const recover=one(g,s,'virus-recover',g.cardsIn(s,'discard'));
  if(!recover)return false;
  g.move(recover,'hand');return true;
 }}},
 vir09:{chant(g,_id,s){g.mod(s,'spellCalamity',1);searched(g,s,['deck']);return true;}},
 vir10:{chant(g,id,s){return magic(g,s,id,woods(g,s).length,['hand','plot']);}},
 vir11:{passive(g,id,{stat,target,seat,mode}){
  const c=g.card(id);
  if(stat==='voice'&&mode==='accuse'&&target?.id===id)return field(g,1-seat,'follower',x=>x.sin).length;
  return stat==='spellCalamity'&&c.owner===seat&&g.cardsIn(seat,'score').length>=1?1:0;
 }},
 vir12:{
  chant(g,_id,s){const target=one(g,s,'virus-destroy-wood',woods(g,s));return !!target&&g.destroy(target)&&!g.result&&g.draw(s,1);},
  triggers:{destroyed(g,_id,s,{owner,locationType}){
   if(g.turn!==s||owner!==s||locationType!=='荒野')return false;
   g.mod(s,'spellCalamity',1);return true;
  }}
 },
 vir13:{location(g,_id,s){return take(g,s,Math.floor(g.symbols(s,'知識')/2),{unlinkConfirmed:true});}},
 vir14:{location(g,id,s){return magic(g,s,id,Math.floor(g.symbols(s,'醫藥')/2),['hand','plot','discard'],true);}},
 vir15:{passive(g,id,{stat,target}){
  if(target?.type!=='follower'||target.zone!=='field')return 0;
  if(stat==='preventRaid')return Number(g.voice(target.id)<=1);
  return stat==='voice'&&field(g,g.card(id).owner,'location').length===1?-1:0;
 }},
 vir16:{},vir17:{},
 vir18:{
  spell(g,_id,s){return searched(g,s,['deck','discard']);},
  starExtra(g,id,s){
   const target=one(g,s,'virus-destroy-wood',woods(g,s),true);
   if(!target||!g.destroy(target)||g.result)return false;
   g.move(id,'plot');return true;
  }
 },
 vir19:{attachmentSpell:true,passive:reduce,spell(g,id,s){return attach(g,id,s);},
  starExtra(g,_id,s,{baseResult}){if(!baseResult)return false;g.mod(baseResult,'voice',-g.symbols(s,'自然'));return true;}
 },
 vir20:{attachmentSpell:true,preventHostSin:true,spell(g,id,s){return attach(g,id,s);},starCalamity(g,_id,s){return g.symbols(s,'醫藥');}},
 vir21:{attachmentSpell:true,
  spell(g,id,s){const host=attach(g,id,s,c=>c.sin&&g.voice(c.id)<=2);if(!host)return false;g.transformWoodland(host,id);return host;},
  starExtra(g,_id,s,{baseResult}){return baseResult&&g.card(baseResult).owner!==s?g.seizeWoodland(baseResult,s):false;}
 },
 vir22:{attachmentSpell:true,passive:reduce,spell(g,id,s){return attach(g,id,s);},
  starExtra(g,_id,s){
   const n=Math.floor(g.symbols(s,'禁忌')/2);
   for(let i=0;i<n&&!g.result;i++){
    const id=one(g,s,'virus-sin',followers(g,null).filter(c=>!c.sin));if(!id)return i>0;g.sin(id);
   }
   return n>0;
  }
 },
 vir23:{attachmentSpell:true,passive:reduce,spell(g,id,s){return attach(g,id,s);},
  starExtra(g,_id,s,{baseResult}){return baseResult?take(g,s,g.voice(baseResult)):false;}
 },
 vir24:{
  spell(g,id,s){
   const first=one(g,s,'virus-rat-first',followers(g,s));if(!first)return false;
   const voice=g.voice(first),matches=()=>followers(g,null).filter(c=>c.id!==first&&g.voice(c.id)===voice).map(c=>c.id);
   const before=matches();
   if(!g.exile(first)||g.result)return false;
   const rest=matches();
   if(before.length!==rest.length||before.some(i=>!rest.includes(i)))g.fail('Rat King matching set changes after the first exile; snapshot timing needs a ruling',{id,first,voice,before,after:rest});
   for(const target of g.orderTargets(s,'virus-rat-exile-order',rest))if(!g.result&&g.card(target).zone==='field')g.exile(target);
   return true;
  },
  starExtra(g,id,s){
   const exile=exiled(g,s).length,remaining=followers(g,null).length;
   g.event('rat-king-check',{id,owner:s,exile,remaining});
   if(exile>remaining){g.win(s,'rat-king');return true;}
   return false;
  }
 }
};
