'use strict';
// Cinnabar Mountain cards: printed text, paper glossary/timing, and official Black Toad FAQ.
const field=(g,s,type,f=()=>true)=>g.cardsIn(s,'field',c=>(!type||c.type===type)&&f(c));
const fol=(g,s)=>field(g,s,'follower');
const ritual=(g,s)=>field(g,s,'ritual');
const zone=(g,s,z,type)=>g.cardsIn(s,z,c=>!type||c.type===type);
const select=(g,s,label,pool,opt=false)=>pool.length?g.choose(s,label,pool.map(c=>c.id),{min:opt?0:1,max:1})[0]:undefined;
const pickMany=(g,s,label,pool,max)=>g.choose(s,label,pool.map(c=>c.id),{min:0,max});
function sacrifice(g,s,id,chosen){
 const r=chosen??select(g,s,'cinnabar-sacrifice-ritual',ritual(g,s));
 if(!r||!id)return false;
 return g.sacrifice(id,r);
}
function recover(g,s,pool){
 const id=select(g,s,'cinnabar-recover',pool);if(!id)return false;
 g.move(id,'hand');return true;
}
function repeat(n,fn){for(let i=0;i<n;i++)if(fn()===false)return false;return n>0;}
function discardHand(g,s,n,source){
 const list=zone(g,s,'hand');
 if(!list.length)return false;
 if(list.length<n)g.fail('Cinnabar exact discard shortage requires a ruling',{id:source,amount:n,available:list.length});
 for(const id of g.choose(s,'cinnabar-discard',list.map(c=>c.id),{min:n,max:n}))g.discard(id);
 return true;
}
function starredOnly(g,s){
 const dust=g.stardust(s);
 return zone(g,s,'discard','spell').filter(c=>c.calamity>=4&&dust>=g.stardustCost(c.id)&&g.passive('preventStardust',c,s,'play')<=0);
}
function reshuffle(g,s,pool){
 const chosen=select(g,s,'cinnabar-reshuffle',pool);
 if(!chosen)return false;g.move(chosen,'deck');g.shuffleZone(s);return true;
}
function requiredTwo(g,s,pool,label,id){
 if(!pool.length)return [];
 if(pool.length===1)g.fail('Cinnabar exact two targets with one available needs a ruling',{id,label});
 return g.choose(s,label,pool.map(c=>c.id),{min:2,max:2});
}
const starReduce=(g,id,{stat,seat})=>stat==='stardustReduction'&&seat===g.card(id).owner;
module.exports={
 cen01:{
  passive(g,id,ctx){return Number(starReduce(g,id,ctx));},
  canQuick(g,_id,s){return starredOnly(g,s).length>0;},
  quick(g,_id,s){
   const target=select(g,s,'cinnabar-direct-spell',starredOnly(g,s));if(!target)return false;
   g.directDiscardSpell(target);
   if(!g.result&&g.card(target).zone==='discard')g.exileOutOfField(target);
   return true;
  }
 },
 cen02:{symbolNeeds:{野性:4},ritualReady(g,_id,s){return fol(g,s).filter(c=>g.voice(c.id)>=5).length>=3;}},
 cen03:{ritualReady(g,_id,s){return zone(g,s,'exile').length>=6;}},
 cen04:{symbolNeeds:{知識:4,醫藥:4}},
 cen05:{chant(g,_id,s){
  return repeat(Math.floor(g.symbols(s,'醫藥')/2),()=>{
   const id=select(g,s,'cinnabar-clear-sin',fol(g,s).filter(c=>c.sin));return id?g.sin(id,false):false;
  });
 }},
 cen06:{
  passive(g,id,{stat,target,seat,mode}){return stat==='voice'&&target?.id===id&&mode==='accuse'?zone(g,seat,'discard','spell').length:0;},
  castFromHand(g,id,s){
   if(g.card(id).zone!=='hand'||!ritual(g,s).length)return false;
   const [show]=g.choose(s,'cinnabar-reveal-yellow-stone',[id],{min:0,max:1});
   if(!show)return false;
   g.event('reveal',{id,owner:s,kind:'sacrifice'});return sacrifice(g,s,id);
  }
 },
 cen07:{passive(g,id,ctx){return starReduce(g,id,ctx)?Math.floor(g.symbols(ctx.seat,'知識')/3):0;}},
 cen08:{triggers:{entered(g,_id,s,e){
  if(g.turn!==s||e.owner!==s||e.type!=='follower'||e.printedVoice<5||!ritual(g,s).length)return false;
  const c=select(g,s,'cinnabar-optional-discard-sacrifice',zone(g,s,'discard'),true);
  return c?sacrifice(g,s,c):false;
 }}},
 cen09:{chant(g,_id,s){
  return repeat(Math.floor(g.symbols(s,'煉金')/2),()=>{
   const a=select(g,s,'cinnabar-discard-sacrifice',zone(g,s,'sacrifice'));if(!a||!g.discardSacrifice(a))return false;
   const b=select(g,s,'cinnabar-exile-target',fol(g,null));return b?g.exile(b):false;
  });
 }},
 cen10:{chant(g,_id,s){
  const medicine=select(g,s,'cinnabar-exile-own-medicine',field(g,s,null,c=>c.type!=='leader'&&c.symbols.includes('醫藥')));
  if(!medicine||!g.exile(medicine)||g.result)return false;
  const id=select(g,s,'cinnabar-direct-spell',zone(g,s,'discard','spell'));return id?g.directDiscardSpell(id):false;
 }},
 cen11:{wildAscensionMaterial:true,immuneSin:true,mayAccuseWhileImmune:true},
 cen12:{cannotAccuse:true,chant(g,id,s){
  const hand=select(g,s,'cinnabar-exile-hand',zone(g,s,'hand'),true);
  if(hand){g.exileFromOwnHand(s,hand);return true;}
  // Paper general rules 1 and 6: resolve as far as possible and process
  // each destruction target separately. With one eligible follower, destroy that one.
  const pool=fol(g,s),n=Math.min(2,pool.length);
  for(const target of g.choose(s,'cinnabar-destroy-two',pool.map(c=>c.id),{min:n,max:n}))
   if(!g.result&&g.card(target).zone==='field')g.destroy(target);
  return true;
 }},
 cen13:{ascension:true,ascensionNeeds:{知識:1},chant(g,id,s){
  g.mod(s,'spellCalamity',1);
  const spellId=select(g,s,'cinnabar-cast',zone(g,s,'hand','spell'),true);
  return spellId?g.playEffectSpell(spellId,id,['hand']):true;
 }},
 cen14:{ascension:true,ascensionNeeds:{煉金:1,醫藥:1},chant(g,_id,s){
  for(const target of pickMany(g,s,'cinnabar-destroy-up-to-two',fol(g,null),2))if(!g.result&&g.card(target).zone==='field')g.destroy(target);
  return true;
 }},
 cen15:{ascension:true,ascensionNeeds:{知識:1,醫藥:1},passive(g,id,ctx){
  return starReduce(g,id,ctx)?2*field(g,ctx.seat,'location',c=>c.locationType==='庭院').length:0;
 }},
 cen16:{ascension:true,ascensionNeeds:{野性:1,知識:1,煉金:1},immuneSin:true,mayRaidWhileImmune:true,
  raidExileReplacement(g,id,s){
   const pool=zone(g,s,'sacrifice');
   if(!pool.length)return false;
   const [mode]=g.choose(s,'cinnabar-snake-raid-mode',['normal','exile'],{min:1,max:1});
   if(mode==='normal')return false;
   if(pool.length===1)g.fail('Snake Lady exact two sacrifices with one available needs a ruling',{id});
   for(const cost of requiredTwo(g,s,pool,'cinnabar-snake-cost',id))g.discardSacrifice(cost);
   return true;
  }
 },
 cen17:{triggers:{exiled(g,_id,s,e){
  return g.turn===s&&e.owner===s&&e.type==='follower'&&recover(g,s,zone(g,s,'discard'));
 }}},
 cen18:{location(g,_id,s){
  const target=select(g,s,'cinnabar-exile-discard',zone(g,s,'discard'));if(!target)return false;
  g.exileOutOfField(target);g.mod(s,'ascensionReduction',1);g.mod(s,'stardustReduction',2);g.mod(s,'spellCalamity',1);return true;
 }},
 cen19:{location(g,_id,s){
  const id=select(g,s,'cinnabar-exile-target',fol(g,null).filter(c=>g.voice(c.id)<g.symbols(s,'野性')));
  return id?g.exile(id):false;
 }},
 cen20:{passive(g,id,{stat,seat}){
  return stat==='ascensionReduction'&&seat===g.card(id).owner?Math.floor(g.symbols(seat,'醫藥')/3):0;
 }},
 cen21:{
  spell(g,_id,s){g.mod(s,'ascensionReduction',1);return true;},
  starExtra(g,_id,s){
   for(let i=0;i<4&&!g.result;i++){
    const options=['deck','hand','discard'].filter(z=>zone(g,s,z).length);
    if(!ritual(g,s).length||!options.length)return i>0;
    const [z]=g.choose(s,'cinnabar-sacrifice-zone',options,{min:0,max:1});if(!z)return i>0;
    const target=select(g,s,'cinnabar-sacrifice-ritual',ritual(g,s));
    const id=z==='deck'?zone(g,s,z)[0].id:select(g,s,'cinnabar-sacrifice-card',zone(g,s,z));
    sacrifice(g,s,id,target);
   }
   return true;
  }
 },
 cen22:{
  spell(g,_id,s){return reshuffle(g,s,zone(g,s,'discard','follower'));},
  starReplace(g,id,s){
   const [mode]=g.choose(s,'cinnabar-reincarnate',['base','alchemy'],{min:1,max:1});
   if(mode==='base')return g.run(id,'spell');
   if(g.card(id).zone==='discard')g.fail('Replacement Reincarnate from discard cannot occur outside a cast',{id});
   return repeat(g.symbols(s,'煉金'),()=>reshuffle(g,s,zone(g,s,'discard')));
  }
 },
 cen23:{
  spell(g,_id,s){
   const pool=fol(g,null).filter(c=>c.sin);
   for(const id of pickMany(g,s,'cinnabar-exile-sinful',pool,pool.length))
    if(!g.result&&g.card(id).zone==='field')g.exile(id);
   return true;
  },
  starCalamity(g,_id,s){return g.symbols(s,'知識');}
 },
 cen24:{
  spell(g,id,s){return g.draw(s,1)&&discardHand(g,s,2,id);},
  starExtra(g,id,s){
   const wild=g.symbols(s,'野性'),enemy=fol(g,1-s).length;
   g.event('gu-ancestor-check',{id,owner:s,wild,enemy});
   if(wild>enemy){g.win(s,'gu-ancestor');return true;}
   return false;
  }
 }
};
