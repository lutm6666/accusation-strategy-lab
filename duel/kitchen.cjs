'use strict';
// Card sources: data/card-rules/kit.json; Kitchen official QA 1–6.
const field=(g,seat,type,test=()=>true)=>g.cardsIn(seat,'field',c=>(!type||c.type===type)&&test(c));
const fol=(g,seat)=>field(g,seat,'follower');
const rituals=(g,seat)=>field(g,seat,'ritual');
const grave=c=>c.locationType==='墓園';
const discardPile=(g,seat,type)=>g.cardsIn(seat,'discard',c=>!type||c.type===type);
const hand=(g,seat,type)=>g.cardsIn(seat,'hand',c=>!type||c.type===type);
const one=(g,seat,label,pool,opt=false)=>pool.length?g.choose(seat,label,pool.map(c=>c.id),{min:opt?0:1,max:1})[0]:undefined;
function destroy(g,seat,pool,opt=false){const id=one(g,seat,'kitchen-destroy',pool,opt);return id?g.destroy(id):false;}
function discard(g,seat,amount=1){
 const pool=hand(g,seat);
 if(!pool.length||amount===0)return false;
 if(pool.length<amount)g.fail('Appetizer exact two-card discard with only one target needs a ruling',{seat,amount,available:pool.length});
 const ids=g.choose(seat,'kitchen-discard',pool.map(c=>c.id),{min:amount,max:amount});
 for(const id of ids)g.discard(id);return true;
}
// The owner confirmed the exact two-draw / one-card case for Chef and Appetizer.
function drawChefOrAppetizer(g,seat,amount){return g.draw(seat,amount,{upTo:amount===2});}
function repeat(n,fn){for(let i=0;i<n;i++)if(fn()===false)return false;return true;}
function getRitual(g,seat,pool){const id=one(g,seat,'kitchen-ritual',pool);return id?g.complete(id):false;}
function ordered(g,seat,pool,label){
 const ids=pool.map(c=>c.id);return ids.length>1?g.choose(seat,label,ids,{min:ids.length,max:ids.length}):ids;
}
module.exports={
 kit01:{
  passive(g,id,{stat,seat}){return stat==='handLimitReduction'&&seat!==g.card(id).owner?1:0;},
  canQuick(g,_id,seat){return fol(g,seat).length>0;},
  quick(g,_id,seat){
   const id=one(g,seat,'kitchen-destroy-own',fol(g,seat));if(!id)return false;
   const distinct=new Set(g.card(id).symbols).size;
   if(!g.destroy(id)||g.result)return false;
   const [who]=g.choose(seat,'kitchen-draw-player',['self','enemy'],{min:1,max:1});
   return drawChefOrAppetizer(g,who==='self'?seat:1-seat,distinct);
  }
 },
 kit02:{symbolNeeds:{凋零:4,禁忌:4}},
 kit03:{ritualReady(g,_id,seat){return discardPile(g,seat).length>=9;}},
 kit04:{symbolNeeds:{自然:4},ritualReady(g,_id,seat){return g.cardsIn(1-seat,'deck').length===0;}},
 kit05:{offering:true,destroyed(g,_id,seat){return g.draw(1-seat,1);}},
 kit06:{offering:true,destroyed(g,_id,seat){return discard(g,seat);}},
 kit07:{offering:true,destroyed(g,_id,seat){return destroy(g,seat,fol(g,seat));}},
 kit08:{offering:true,destroyed(g,_id,seat){
  const id=one(g,seat,'kitchen-discard-ritual',hand(g,seat,'ritual'),true);
  return id?g.discard(id):destroy(g,seat,rituals(g,seat));
 }},
 kit09:{offering:true,destroyed(g,id,seat){
  const other=one(g,seat,'kitchen-exile-discard',discardPile(g,seat).filter(c=>c.id!==id));
  if(!other)return false;
  g.exileOutOfField(other);g.move(id,'deck');g.shuffleZone(seat);return true;
 }},
 kit10:{chant(g,_id,seat){
  return repeat(Math.floor(g.symbols(seat,'凋零')/2),()=>{
   const options=[];
   if(discardPile(g,seat,'follower').some(c=>!g.condition(c.id,'ascension')))options.push('discard');
   if(g.cardsIn(seat,'deck').length)options.push('deck');
   if(!options.length)return false;
   const [zone]=g.choose(seat,'kitchen-search-zone',options,{min:0,max:1});
   if(!zone)return false;
   const pool=g.cardsIn(seat,zone,c=>c.type==='follower'&&!g.condition(c.id,'ascension'));
   const id=one(g,seat,'kitchen-search-follower',pool,true);
   if(id)return g.find(seat,id,{to:'field'});
   if(zone==='deck')g.shuffleZone(seat);
   return true;
  });
 }},
 kit11:{chant(g,_id,seat){
  const n=Math.floor(g.symbols(seat,'禁忌')/2);
  for(let i=0;i<n;i++)for(const owner of [g.turn,1-g.turn])g.draw(owner,1);
  return true;
 }},
 kit12:{chant(g,_id,seat){
  return repeat(field(g,seat,'location',grave).length,()=>{
   const id=one(g,seat,'kitchen-shuffle-follower',discardPile(g,seat,'follower'));
   if(!id)return false;g.move(id,'deck');g.shuffleZone(seat);return true;
  });
 }},
 kit13:{chant(g,_id,seat){return destroy(g,seat,field(g,null,'follower',c=>g.voice(c.id)<=g.symbols(seat,'灰燼')));}},
 kit14:{chant(g,_id,seat){g.lockNextTurn(1-seat,'ritual');return true;}},
 kit15:{accused(g,_id,seat,{against}){
  const c=g.card(against);
  if(c.type!=='follower'||c.zone!=='field')return false;
  if(g.symbols(seat,'禁忌')>=5)return g.destroy(against);
  g.move(against,'hand');return true;
 }},
 kit16:{triggers:{fieldLeft(g,_id,seat,event){
  if(g.turn!==seat||event.owner!==seat)return false;
  if(event.type==='location'&&grave(event))return g.draw(1-seat,1);
  if(event.type==='ritual')return discard(g,1-seat);
  return false;
 }}},
 kit17:{location(g,_id,seat){
  return repeat(Math.floor(g.symbols(seat,'禁忌')/3),()=>{
   if(!destroy(g,seat,fol(g,seat)))return false;
   const id=one(g,seat,'kitchen-recover',discardPile(g,seat));if(!id)return false;
   g.move(id,'hand');return true;
  });
 }},
 kit18:{location(g,id,seat){
  if(g.symbols(seat,'灰燼')<4)return false;
  const pool=fol(g,seat);
  if(!pool.length)return false;
  if(pool.length<3)g.fail('Demon Oven exact three destructions with too few followers needs a ruling',{id,available:pool.length});
  const targets=g.choose(seat,'kitchen-oven-three',pool.map(c=>c.id),{min:3,max:3});
  let directlyDestroyed=0;
  for(const target of targets){
   if(g.result)return false;
   // A nested "when destroyed" effect may remove another selected target.
   // Its destruction is a separate effect and does not count toward the Oven.
   if(g.card(target).zone==='field'&&g.destroy(target))directlyDestroyed++;
  }
  if(directlyDestroyed<3){
   g.event('oven-incomplete',{id,selected:targets,directlyDestroyed});
   return false;
  }
  if(!g.result&&!getRitual(g,seat,rituals(g,seat)))return false;
  if(!g.result&&g.card(id).zone==='field')g.destroy(id);
  return true;
 }},
 kit19:{triggers:{
  ritualExecuting(g,_id,seat){
   const chosen=one(g,seat,'kitchen-to-plot',discardPile(g,seat));if(!chosen)return false;
   g.move(chosen,'plot');return true;
  },
  ritualCompleted(g,id,seat,event){
   return event.owner===seat&&g.card(id).zone==='field'?g.destroy(id):false;
  }
 }},
 kit20:{passive(g,id,{stat,seat}){
  return stat==='redirectDestroyedFollower'&&g.card(id).owner===seat?1:0;
 }},
 kit21:{
  spell(g,_id,seat){return g.draw(1-seat,1)&&discard(g,1-seat);},
  starExtra(g,_id,seat){
   if(!getRitual(g,seat,rituals(g,1-seat)))return false;
   for(let i=0,n=Math.floor(g.symbols(seat,'自然')/2);i<n&&!g.result;i++){
    const top=g.cardsIn(1-seat,'deck')[0];if(!top)break;g.exileOutOfField(top.id);
   }
   return true;
  }
 },
 kit22:{
  spell(g,_id,seat){return drawChefOrAppetizer(g,1-seat,2);},
  starReplace(g,_id,seat){
   const [mode]=g.choose(seat,'kitchen-appetizer-mode',['draw','discard'],{min:1,max:1});
   return mode==='discard'?discard(g,1-seat,2):drawChefOrAppetizer(g,1-seat,2);
  }
 },
 kit23:{
  spell(g,_id,seat){return getRitual(g,seat,rituals(g,seat).filter(c=>g.ritualReady(c.id)));},
  starCalamity(g,_id,seat){return g.symbols(seat,'灰燼');}
 },
 kit24:{
  spell(g,_id,seat){
   const targets=[seat,1-seat].flatMap(owner=>ordered(g,owner,rituals(g,owner),'kitchen-ritual-destroy-order'));
   let count=0;
   for(const id of targets)if(!g.result&&g.card(id).zone==='field'&&g.destroy(id))count++;
   return count;
  },
  starExtra(g,_id,seat,{baseResult}){return repeat(baseResult||0,()=>discard(g,1-seat));}
 }
};
