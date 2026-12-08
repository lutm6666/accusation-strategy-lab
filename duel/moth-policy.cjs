'use strict';
const base=require('./asylum-policy.cjs');
const ownMoth=(g,seat)=>g.cardsIn(seat,null,c=>c.printedId==='mot01'&&['field','plot'].includes(c.zone)).length>0;
const score=c=>(c.volume??0)+(c.guard??0)+c.symbols.length*2+(c.sin?-2:0);
function pick(input){
 const {game:g,seat,label,options,min,max}=input;
 if(!options.length)return [];
 if(['moth-to-plot','moth-destroy','moth-sin','moth-after-raid'].includes(label)){
  const p=[...options].sort((a,b)=>target(g.card(b))-target(g.card(a))||a.localeCompare(b));
  return p.slice(0,Math.max(min,p[0]&&target(g.card(p[0]))>0?Math.min(max,1):0));
 }
 if(label==='moth-destroy-own')return [...options].sort((a,b)=>score(g.card(a))-score(g.card(b))).slice(0,min);
 if(label==='moth-raid-sacrifice')return [...options].filter(id=>g.card(id).type!=='ritual').sort((a,b)=>score(g.card(a))-score(g.card(b))).slice(0,max);
 if(label==='moth-search-follower')return [...options].sort((a,b)=>worth(g.card(b))-worth(g.card(a))||a.localeCompare(b)).slice(0,max);
 if(label==='moth-deer-minimum')return [...options].sort((a,b)=>worth(g.card(a))-worth(g.card(b))||a.localeCompare(b)).slice(0,min);
 return base.pick(input);
 function target(c){return (c.owner===seat?-1:1)*score(c);}
 function worth(c){return score(c)+(g.spec(c.id).guardValue||g.spec(c.id).deconstructValue?2:0);}
}
function openingMulligan(g,seat){
 const initial=base.openingMulligan(g,seat);
 if(!ownMoth(g,seat))return initial;
 const returnToPrimordial=g.cardsIn(seat,'hand',c=>c.printedId==='mot03')[0];
 // Only commit to the decision after the opening timing is an explicit rule.
 return returnToPrimordial&&g.spec(returnToPrimordial.id).openingTiming==='afterMulligan'?[returnToPrimordial.id,...initial]:initial;
}
function selectAction(g,seat,legal,played){
 const chosen=base.selectAction(g,seat,legal,played);
 if(!ownMoth(g,seat))return chosen;
 const own=g.cardsIn(seat,'field'), enemy=g.cardsIn(1-seat,'field');
 const rituals=own.filter(c=>c.type==='ritual'), sites=own.filter(c=>c.type==='location');
 const scoreCount=g.cardsIn(seat,'score').length;
 const enemyFollowers=enemy.filter(c=>c.type==='follower').length;
 const ready=legal.find(a=>a.kind==='end'&&a.ritual);
 if(ready&&(scoreCount===1||g.actions===0))return ready;
 const attacks=legal.filter(a=>a.kind==='attack');
 if(g.raidCost(seat)===0&&attacks.length)return base.selectAction(g,seat,attacks,played);
 if(!ready&&rituals.some(c=>c.printedId==='mot03')&&enemyFollowers===4){
  const holy=attacks.filter(a=>a.holyWar);if(holy.length)return base.selectAction(g,seat,holy,played);
 }
 if(!rituals.length){
  const priorities=enemyFollowers<=3?['mot03','mot02','mot04']:sites.length>=2?['mot04','mot02','mot03']:['mot02','mot04','mot03'];
  const setup=priorities.map(id=>legal.find(a=>a.kind==='play'&&a.id.endsWith(':'+id))).find(Boolean);
  if(setup)return setup;
 }
 const add=legal.find(a=>{
  if(a.kind!=='play')return false;
  const c=g.card(a.id);
  return rituals.some(r=>r.printedId==='mot04'&&c.type==='location'&&
    (sites.length===3||c.locationType==='橋'&&!sites.some(x=>x.locationType==='橋')));
 });
 if(!ready&&add&&chosen.kind==='play')return add;
 return chosen;
}
module.exports={...base,pick,openingMulligan,selectAction,policyId:'public-moth-ash-raid-v1'};
