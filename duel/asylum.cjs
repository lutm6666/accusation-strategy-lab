'use strict';
// Original card links and category QAs: data/card-rules/asy.json.
const field=(g,seat,type,test=()=>true)=>g.cardsIn(seat,'field',c=>(!type||c.type===type)&&test(c));
const hand=(g,seat)=>g.cardsIn(seat,'hand');
const bin=(g,seat,test=()=>true)=>g.cardsIn(seat,'discard',test);
const follows=(g,seat,test)=>field(g,seat,'follower',test);
const one=(g,seat,label,cards)=>cards.length?g.choose(seat,label,cards.map(c=>c.id),{min:1,max:1})[0]:undefined;
function repeat(n,fn){for(let i=0;i<n;i++)if(fn()===false)return false;return true;}
function recover(g,seat,pool){const id=one(g,seat,'asylum-recover',pool);if(!id)return false;g.move(id,'hand');return true;}
function destroy(g,seat,pool){const id=one(g,seat,'asylum-destroy',pool);return id?g.destroy(id):false;}
function discard(g,seat){const id=one(g,seat,'asylum-discard',hand(g,seat));return id?g.discard(id):false;}
const voiceBoost=(symbol,group)=>function(g,id,{stat,mode,target,seat}){
 const owner=g.card(id).owner;
 return stat==='voice'&&mode==='accuse'&&target?.type==='follower'&&owner===seat?
   group?Math.floor(g.symbols(seat,symbol)/group):1:0;
};
function ownRitual(g,seat){return one(g,seat,'gate-sacrifice-ritual',field(g,seat,'ritual'));}
function pickOwn(g,seat,count,label,legal){
 if(!count||!legal.length)return [];
 if(legal.length<count)g.fail('Asylum exact multi-sacrifice with too few eligible followers needs a ruling',{seat,count,available:legal.length});
 return g.choose(seat,label,legal.map(c=>c.id),{min:count,max:count});
}
function purge(g,half){
 const order=[g.turn,1-g.turn], choices=order.map(seat=>{
  const list=follows(g,seat),count=half?Math.floor(list.length/2):Math.min(1,list.length);
  return pickOwn(g,seat,count,'asylum-purge',list);
 });
 for(const id of choices.flat())g.destroy(id);
 return true;
}
function attach(g,id,seat,enemy){
 const target=one(g,seat,enemy?'asylum-mute':'asylum-bind',follows(g,enemy?1-seat:null));
 if(!target)return false;
 g.attach(id,target);
 if(enemy)g.unlinkSupport(target); // Card-specific confirmation, before any Stardust control transfer.
 return true;
}
module.exports={
 asy01:{
  passive:voiceBoost(),
  canQuick(g,_id,seat){return bin(g,seat,c=>c.type==='follower'&&g.voice(c.id)<=2).length>0;},
  quick(g,_id,seat){return recover(g,seat,bin(g,seat,c=>c.type==='follower'&&g.voice(c.id)<=2));}
 },
 asy02:{symbolNeeds:{醫藥:5}},
 asy03:{ritualReady(g,_id,seat){return follows(g,seat,c=>!c.sin).length>=5;}},
 asy04:{symbolNeeds:{夜幕:4},ritualReady(g,_id,seat){return follows(g,seat,c=>c.sin).length>=5;}},
 asy05:{accused(g,_id,seat){return g.symbols(seat,'凋零')>=3?discard(g,1-seat):false;}},
 asy06:{deconstructValue:1,accused(g,_id,seat){return g.symbols(seat,'煉金')>g.symbols(seat,'醫藥')?recover(g,seat,bin(g,seat)):false;}},
 asy07:{accused(g,_id,_seat,{against}){return g.card(against).type==='ritual'?false:g.exileDuringAccusation(against);}},
 asy08:{accused(g,_id,seat){
  const n=field(g,null,'location',c=>c.locationType==='聖地').length;
  return destroy(g,seat,follows(g,null,c=>g.voice(c.id)<=n));
 }},
 asy09:{accused(g,id){return g.exileDuringAccusation(id);},becameSinful(g,id){return g.exile(id);}},
 asy10:{cannotAttack:true,immuneSin:true,mayAccuseWhileImmune:true,triggers:{locationTriggered(g,id){g.move(id,'hand');}}},
 asy11:{
  deconstructValue:1,
  passive(g,id,{stat,mode,target,seat}){
   return stat==='voice'&&mode==='accuse'&&target?.id===id?([0,2,3,5,8][follows(g,seat,c=>c.sin).length]??0):0;
  }
 },
 asy12:{triggers:{spellPlayed(g,_id,seat,{doom}){
  if(doom<4)return false;
  const id=one(g,seat,'asylum-return-own',follows(g,seat));if(!id)return false;
  g.move(id,'hand');return true;
 }}},
 asy13:{chant(g,_id,seat){
  return repeat(Math.floor(g.symbols(seat,'凋零')/2),()=>{
   if(!destroy(g,seat,follows(g,seat,c=>c.sin)))return false;
   return destroy(g,seat,follows(g,1-seat));
  });
 }},
 asy14:{deconstructValue:1,chant(g,_id,seat){return recover(g,seat,bin(g,seat,c=>c.type==='follower'));}},
 asy15:{passive:voiceBoost('醫藥',3)},
 asy16:{passive(g,id,{stat,seat}){return stat==='preventAccuseSin'&&g.card(id).owner===seat&&g.symbols(seat,'醫藥')>=4?1:0;}},
 asy17:{location(g,_id,seat){
  return repeat(Math.floor(g.symbols(seat,'夜幕')/2),()=>{
   const r=ownRitual(g,1-seat);if(!r)return false;
   const id=one(g,1-seat,'asylum-offer',follows(g,1-seat));return id?g.sacrifice(id,r):false;
  });
 }},
 asy18:{location(g,_id,seat){
  return repeat(Math.floor(g.symbols(seat,'凋零')/2),()=>{
   const id=one(g,seat,'asylum-return-own',follows(g,seat));if(!id)return false;g.move(id,'hand');return true;
  });
 }},
 asy19:{passive:voiceBoost('煉金',3)},
 asy20:{spell(g){return purge(g,false);},starReplace(g,_id,seat){
  const [mode]=g.choose(seat,'asylum-purge-mode',['one','half'],{min:1,max:1});return purge(g,mode==='half');
 }},
 asy21:{spell(g,_id,seat){
  const sides=[seat,1-seat].map(owner=>({owner,list:follows(g,owner,c=>!c.sin)}));
  for(const {owner,list} of sides){
   if(g.result)break;
   // Choose the triggered effects' order without reordering unrelated followers.
   const triggers=new Set(list.filter(c=>g.spec(c.id).becameSinful&&
    !g.condition(c.id,'immuneSin')&&!g.attachmentEffect(c.id,'preventHostSin')).map(c=>c.id));
   const order=g.orderTargets(owner,'asylum-sleep-sin-order',[...triggers]);
   for(const entry of list){
    if(g.result)break;
    const c=triggers.has(entry.id)?g.card(order.shift()):entry;
    if(c.zone==='field'&&c.type==='follower'&&!c.sin)g.sin(c.id);
   }
  }
  return true;
 },starCalamity(g,_id,seat){return g.symbols(seat,'醫藥');}},
 asy22:{cannotRaidHost:true,cannotClearHostSin:true,
  spell(g,id,seat){return attach(g,id,seat,false);},
  starExtra(g,id){const host=g.card(id).attachedTo;return host?g.sin(host):false;}
 },
 asy23:{muteHost:true,
  spell(g,id,seat){return attach(g,id,seat,true);},
  starExtra(g,id,seat){const host=g.card(id).attachedTo;return host?g.seize(host,seat):false;}
 },
 asy24:{spell(g){
  const plans=[g.turn,1-g.turn].map(s=>{
   const r=ownRitual(g,s),eligible=follows(g,s,c=>!c.sin);
   // Special Therapy is individually confirmed to sacrifice the sole eligible follower.
   return r?[r,pickOwn(g,s,Math.min(2,eligible.length),'asylum-offer',eligible)]:null;
  });
  for(const item of plans)if(item)for(const id of item[1])g.sacrifice(id,item[0]);
  return true;
 },starExtra(g,_id,seat){
  const ids=field(g,1-seat,'ritual',c=>g.cardsIn(1-seat,'sacrifice',x=>x.sacrificedTo===c.id).length>=3).map(c=>c.id);
  for(const id of g.orderTargets(seat,'asylum-therapy-destroy-order',ids))
   if(!g.result&&g.card(id).zone==='field')g.destroy(id);
  return true;
 }}
};
