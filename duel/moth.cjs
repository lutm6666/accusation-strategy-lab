'use strict';
// Card references and localized rulings: data/card-rules/mot.json; Holy War: R11/P13.
const field=(g,seat,type,test=()=>true)=>g.cardsIn(seat,'field',c=>(!type||c.type===type)&&test(c));
const fol=(g,seat,test)=>field(g,seat,'follower',test);
const lie=(g,seat,test)=>field(g,seat,'location',test);
const wild=c=>c.locationType==='荒野';
const bridge=c=>c.locationType==='橋';
const one=(g,seat,label,pool,opt=false)=>pool.length?g.choose(seat,label,pool.map(c=>c.id),{min:opt?0:1,max:1})[0]:undefined;
function destroy(g,seat,pool,label='moth-destroy',opt=false){
 const id=one(g,seat,label,pool,opt);
 return id?g.destroy(id):false;
}
function sin(g,seat,pool,want=true){
 const id=one(g,seat,want?'moth-sin':'moth-clear',pool);
 return id?g.sin(id,want):false;
}
function repeat(n,fn){for(let i=0;i<n;i++)if(fn()===false)return false;return true;}
function ownRitual(g,seat){return one(g,seat,'gate-sacrifice-ritual',field(g,seat,'ritual'));}
function ownOrder(g,seat,items,label){
 const ids=items.map(c=>c.id);
 return ids.length>1?g.choose(seat,label,ids,{min:ids.length,max:ids.length}):ids;
}
function moveIfStill(g,id,zone,move){const c=g.card(id);if(!g.result&&c.zone===zone)move(c);}
module.exports={
 mot01:{
  passive(g,id,{stat,mode,target,seat}){return stat==='voice'&&mode==='attack'&&target?.type==='follower'&&g.card(id).owner===seat?1:0;},
  canQuick(g,_id,seat){return lie(g,seat).length>0;},
  quick(g,_id,seat){return destroy(g,seat,lie(g,seat),'moth-destroy-own')&&sin(g,seat,fol(g,seat,c=>c.sin),false);}
 },
 mot02:{symbolNeeds:{自然:4,灰燼:4}},
 mot03:{
  ritualReady(g,_id,seat){return fol(g,1-seat).length<=3;},
  openingTiming:'afterMulligan', // Project ruling: both players finish mulligan first.
  opening(g,id,seat){
   for(const c of g.cardsIn(seat,'hand',c=>c.id!==id))g.discard(c.id);
   return true;
  }
 },
 mot04:{ritualReady(g,_id,seat){const loc=lie(g,seat);return loc.length>=4&&loc.some(bridge);}},
 mot05:{
  holyWar:true,
  passive(g,id,{stat,mode,target,seat}){return stat==='voice'&&mode==='attack'&&target?.id===id?g.symbols(seat,'灰燼'):0;}
 },
 mot06:{chant(g,_id,seat){
  const hand=g.cardsIn(1-seat,'hand'),followers=hand.filter(c=>c.type==='follower'&&!g.condition(c.id,'ascension'));
  g.event('reveal-hand',{targetSeat:1-seat,viewingSeat:seat,ids:hand.map(c=>c.id)});
  if(!followers.length)return false;
  const min=Math.min(...followers.map(c=>g.voice(c.id)));
  const id=one(g,1-seat,'moth-deer-minimum',followers.filter(c=>g.voice(c.id)===min));
  g.place(id);return g.sin(id);
 }},
 mot07:{chant(g,_id,seat){
  return repeat(Math.floor(g.symbols(seat,'灰燼')/2),()=>{
   const id=one(g,seat,'moth-to-plot',fol(g,null));
   if(!id)return false;
   g.move(id,'plot');return true;
  });
 }},
 mot08:{
  holyWar:true,
  passive(g,id,{stat,mode,target,seat}){return stat==='voice'&&mode==='accuse'&&target?.id===id?-fol(g,1-seat).length:0;}
 },
 mot09:{
  holyWar:true,soloRaid:true,
  afterOwnRaid(g,_id,seat){
   return destroy(g,seat,fol(g,1-seat,c=>g.voice(c.id)<g.symbols(seat,'野性')),'moth-after-raid',true);
  }
 },
 mot10:{chant(g,_id,seat){
  return destroy(g,seat,lie(g,seat,wild),'moth-destroy-own')&&destroy(g,seat,lie(g,1-seat));
 }},
 mot11:{holyWar:true,chant(g,_id,seat){
  const ids=g.cardsIn(seat,'deck',c=>c.type==='follower'&&!g.condition(c.id,'ascension'));
  const chosen=one(g,seat,'moth-search-follower',ids,true);
  if(!chosen){g.shuffleZone(seat);return true;}
  g.find(seat,chosen,{to:'field'});
  const s=g.spec(chosen), modes=[...(s.guardValue?['guard']:[]),...(s.deconstructValue?['deconstruct']:[])];
  if(modes.length===2){
   const [mode]=g.choose(seat,'moth-support-choice',modes,{min:1,max:1});
   return mode==='guard'?g.guarded(chosen):g.deconstruct(chosen);
  }
  if(modes[0])return modes[0]==='guard'?g.guarded(chosen):g.deconstruct(chosen);
  return true;
 }},
 mot12:{chant(g,_id,seat){
  const attempts=Math.floor(g.symbols(seat,'煉金')/2);
  for(let i=0;i<attempts;i++){
   const order=[g.turn,1-g.turn], plans=[];
   for(const owner of order){
    const r=ownRitual(g,owner);if(!r)continue;
    const id=g.cardsIn(owner,'deck')[0]?.id;if(id)plans.push([id,r]);
   }
   if(!plans.length)break;
   for(const [id,r] of plans)g.sacrifice(id,r);
  }
  return true;
 }},
 mot13:{guardValue:3,makesGuardedWoodland:true},
 mot14:{guardValue:2,triggers:{destroyed(g,_id,seat,e){
  if(g.turn===seat&&e.owner===seat&&e.locationType==='荒野')return sin(g,seat,fol(g,null));
  return false;
 }}},
 mot15:{chant(g,_id,seat){
  return repeat(lie(g,seat,bridge).length,()=>{
   const id=one(g,seat,'moth-recover-location',g.cardsIn(seat,'discard',c=>c.type==='location'));
   if(!id)return false;
   if(wild(g.card(id)))g.place(id);else g.move(id,'plot');return true;
  });
 }},
 mot16:{passive(g,id,{stat,seat}){return stat==='freeFirstRaid'&&g.card(id).owner===seat&&g.symbols(seat,'煉金')>=4?1:0;}},
 mot17:{location(g,_id,seat){return repeat(Math.floor(g.symbols(seat,'自然')/2),()=>sin(g,seat,fol(g,null)));}},
 mot18:{triggers:{raidDeclared(g,_id,seat){
  if(!field(g,seat,'ritual').length)return false;
  const id=one(g,seat,'moth-raid-sacrifice',g.cardsIn(seat,'discard'),true);
  if(!id)return false;
  const target=ownRitual(g,seat);return target?g.sacrifice(id,target):false;
 }}},
 mot19:{},
 mot20:{},
 mot21:{
  spell(g,_id,seat){
   const targets=[seat,1-seat].flatMap(owner=>ownOrder(g,owner,lie(g,owner),'moth-fire-order'));
   for(const id of targets)moveIfStill(g,id,'field',c=>g.destroy(c.id));
   return true;
  },
  starCalamity(g,_id,seat){return g.symbols(seat,'灰燼');}
 },
 mot22:{
  spell(g,_id,seat){
   const targets=[seat,1-seat].flatMap(owner=>ownOrder(g,owner,fol(g,owner),'moth-plot-order'));
   for(const id of targets)moveIfStill(g,id,'field',c=>g.move(c.id,'plot'));
   return true;
  },
  starCalamity(g,_id,seat){return g.symbols(seat,'野性');}
 },
 mot23:{
  grantsHolyWar:true,
  spell(g,id,seat){
   const target=one(g,seat,'moth-give-holy-war',fol(g,seat));
   if(!target)return false;
   g.attach(id,target);return true;
  },
  starExtra(g,id){const target=g.card(id).attachedTo;if(!target)return false;g.mod(target,'attackVoice',3);return true;}
 },
 mot24:{
  spell(g,_id,seat){
   return repeat(Math.floor(g.symbols(seat,'自然')/2),()=>{
    const id=one(g,seat,'moth-recover-location',g.cardsIn(seat,null,c=>c.type==='location'&&['discard','plot'].includes(c.zone)));
    return id?g.place(id):false;
   });
  },
  starCalamity(g,_id,seat){return g.cardsIn(seat,'discard',c=>c.type==='location'&&wild(c)).length;}
 }
};
