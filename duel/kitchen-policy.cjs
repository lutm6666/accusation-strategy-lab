'use strict';
const base=require('./moth-policy.cjs');
const ownKitchen=(g,s)=>g.cardsIn(s,null,c=>c.printedId==='kit01'&&['plot','field'].includes(c.zone)).length>0;
const value=c=>(c.symbols.length*2)+(c.volume??0)+(c.guard??0)+(c.type==='ritual'?8:0)-(c.sin?2:0);
const sacrificeWorth=c=>value(c)+({'kit05':4,'kit06':5,'kit07':9,'kit08':10,'kit09':-10}[c.printedId]??0);
function pick(input){
 const {game:g,seat,label,options,min,max}=input;
 if(!options.length)return [];
 if(label==='kitchen-draw-player')return [g.cardsIn(1-seat,'deck').length<=2?'enemy':'self'];
 if(label==='kitchen-appetizer-mode')return [g.cardsIn(1-seat,'deck').length<=2?'draw':'discard'];
 if(label==='simultaneous-fieldLeft+ritualCompleted'&&options.some(id=>id.endsWith(':kit16')))
  return [...options].sort((a,b)=>Number(!a.endsWith(':kit16'))-Number(!b.endsWith(':kit16')));
 if(label==='kitchen-discard'||label==='kitchen-to-plot'||label==='kitchen-exile-discard')
  return [...options].sort((a,b)=>value(g.card(a))-value(g.card(b))||a.localeCompare(b)).slice(0,min);
 if(label==='kitchen-oven-three'||label==='kitchen-destroy-own')
  return [...options].sort((a,b)=>sacrificeWorth(g.card(a))-sacrificeWorth(g.card(b))||a.localeCompare(b)).slice(0,min);
 if(label==='kitchen-destroy')
  return [...options].sort((a,b)=>score(g.card(b))-score(g.card(a))||a.localeCompare(b)).slice(0,min);
 if(label==='kitchen-search-follower'){
  return [...options].sort((a,b)=>growth(g.card(b))-growth(g.card(a))||a.localeCompare(b)).slice(0,max);
 }
 if(label==='kitchen-recover'||label==='kitchen-shuffle-follower'){
  return [...options].sort((a,b)=>value(g.card(b))-value(g.card(a))||a.localeCompare(b)).slice(0,min);
 }
 if(label==='kitchen-discard-ritual'){
  const least=[...options].sort((a,b)=>value(g.card(a))-value(g.card(b)))[0];
  return g.cardsIn(seat,'field',c=>c.type==='ritual').length?[least]:[];
 }
 return base.pick(input);
 function score(c){return c.owner===seat?-sacrificeWorth(c):value(c)+5;}
 function growth(c){return value(c)+(c.symbols.includes('灰燼')?3:0)+(c.symbols.includes('凋零')?1:0);}
}
function selectAction(g,seat,legal,played){
 const choice=base.selectAction(g,seat,legal,played);
 if(!ownKitchen(g,seat))return choice;
 const board=g.cardsIn(seat,'field'),rituals=board.filter(c=>c.type==='ritual');
 const foes=g.cardsIn(1-seat,'field'), oppDeck=g.cardsIn(1-seat,'deck').length;
 const ownDisc=g.cardsIn(seat,'discard').length, ownHand=g.cardsIn(seat,'hand').length;
 const ready=legal.find(a=>a.kind==='end'&&a.ritual);
 const winner=g.cardsIn(seat,'score').length===1;
 if(ready&&(winner||g.actions===0))return ready;
 if(ready){
  const direct=legal.find(a=>a.kind==='play'&&a.id.endsWith(':kit23'));
  if(direct)return direct;
 }
 const oven=legal.find(a=>a.kind==='location'&&a.id.endsWith(':kit18'));
 if(oven&&rituals.length&&g.symbols(seat,'灰燼')>=4&&board.filter(c=>c.type==='follower').length>=3&&
    (winner||!ready))return oven;
 if(foes.some(c=>c.type==='ritual'&&g.ritualReady(c.id))&&g.cardsIn(1-seat,'score').length===1){
  const lock=legal.find(a=>a.kind==='play'&&a.id.endsWith(':kit14'));if(lock&&!ready)return lock;
 }
 if(!rituals.length){
  const rank={kit02:g.ritualDeficit(''+seat+':kit02'),kit03:Math.max(0,9-ownDisc),kit04:g.ritualDeficit(''+seat+':kit04')+Math.min(6,oppDeck)};
  const setup=legal.filter(a=>a.kind==='play'&&g.card(a.id).type==='ritual').sort((a,b)=>rank[g.card(a.id).printedId]-rank[g.card(b.id).printedId])[0];
  if(setup)return setup;
 }
 if(choice.kind==='quick'&&choice.id?.endsWith(':kit01')&&ownHand>=5&&oppDeck>2&&!winner){
  const rest=legal.filter(a=>a!==choice);if(rest.length)return base.selectAction(g,seat,rest,played);
 }
 return choice;
}
module.exports={...base,pick,selectAction,policyId:'public-kitchen-offering-v1'};
