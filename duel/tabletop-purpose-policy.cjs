'use strict';
const tabletop=require('./tabletop-policy.cjs');

// This is a strategy filter, not a legality check. Only suppress effects with
// no target/benefit from visible information; never test by playing the action.
function isPublicNoOp(g,seat,a,{keepCastTriggers=false}={}){
 if(!['location','play'].includes(a.kind))return false;
 const c=g.card(a.id),p=c.printedId;
 const own=(type,check=()=>true)=>g.cardsIn(seat,'field',x=>x.type===type&&check(x)).length;
 const followers=(check=()=>true)=>g.cardsIn(null,'field',x=>x.type==='follower'&&check(x)).length;
 const onBoard=(id)=>g.cardsIn(null,'field',x=>x.printedId===id&&!x.sin).length;
 if(a.kind==='location'){
  // A correctly timed activation can still cause a public reaction.
  if(onBoard('asy10')||onBoard('cro17'))return false;
  if(p==='fox15')return g.symbols(seat,'知識')<2||!own('follower',x=>x.sin);
  if(p==='fox20')return g.guard(a.id)<10||!own('ritual');
  if(p==='cro16')return g.symbols(seat,'禁忌')<2||!followers();
  if(p==='cro19')return g.symbols(seat,'凋零')>0&&!g.cardsIn(seat,'discard',x=>x.type==='follower').length;
  if(p==='cro20')return g.cardsIn(seat,'discard',x=>x.type==='follower').length>=2&&
   !g.cardsIn(seat,'discard',x=>x.type==='spell').length;
  return false;
 }
 // A follower or site that stays on the board still gives symbols and presence,
 // even if its immediate effect has nothing to do.
 if(c.type!=='spell'||onBoard('cro17'))return false;
 if(keepCastTriggers&&['fox21','cro24','fox23','fox24'].includes(p)){
  // Casting can matter before accusation even if the spell text does nothing.
  // Registering a public trigger is enough to retain the option for scoring.
  if(g.cardsIn(seat,'field',x=>g.active(x)&&g.spec(x.id).triggers?.spellPlayed).length)return false;
  // Yellow Stone's optional offering needs an own ritual. Don't read the
  // opponent's hand, or invoke any hook while considering a possible action.
  if(own('ritual')&&g.cardsIn(seat,'hand',x=>x.id!==a.id&&x.printedId==='cen06').length)return false;
 }
 if(p==='fox21')return !followers(x=>g.voice(x.id,'normal')<=3);
 if(p==='cro24')return !followers(x=>x.sin);
 if(p==='fox23'||p==='fox24'){
  const cost=g.stardustCost(a.id),mayStar=cost!==null&&g.stardust(seat)>=cost;
  if(p==='fox23')return own('location')<2&&(!mayStar||!own('location',x=>x.locationType==='荒野'));
  return !mayStar&&!own('follower',x=>x.guardTarget&&!x.sin);
 }
 return false;
}
function selectAction(g,seat,legal,played,options){
 const usable=legal.filter(a=>!isPublicNoOp(g,seat,a,options));
 // An empty deck can make a plain pass a loss. Preserve legal survival
 // attempts even if they have no obvious effect (e.g. a counter-trigger).
 if(usable.every(a=>a.kind==='end'&&!a.ritual)&&!g.cardsIn(seat,'deck').length)
  return tabletop.selectAction(g,seat,legal,played);
 return tabletop.selectAction(g,seat,usable.length?usable:legal,played);
}
module.exports={...tabletop,policyId:'tabletop-faction-v2',selectAction,isPublicNoOp};
