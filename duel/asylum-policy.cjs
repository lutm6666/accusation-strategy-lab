'use strict';
const base=require('./gate-policy.cjs');
const ownAsylum=(g,seat)=>g.cardsIn(seat,null,c=>c.printedId==='asy01'&&['field','plot'].includes(c.zone)).length>0;
const importance=c=>c.type==='ritual'?12:(c.symbols?.length||0)*.8+(c.volume??0)*.5+(c.sin?-2:0)+
 (['asy15','asy12','asy16','asy19'].includes(c.printedId)?2:0);
function pick(input){
 const {game:g,seat,label,options,min,max}=input;
 if(!options.length)return [];
 if(label==='asylum-purge-mode'){
  const own=g.cardsIn(seat,'field',c=>c.type==='follower').length,op=g.cardsIn(1-seat,'field',c=>c.type==='follower').length;
  return [Math.floor(op/2)-Math.floor(own/2)>(Math.min(op,1)-Math.min(own,1))?'half':'one'];
 }
 if(['asylum-offer','asylum-purge','asylum-discard','asylum-return-own'].includes(label))
  return [...options].sort((a,b)=>importance(g.card(a))-importance(g.card(b))||a.localeCompare(b)).slice(0,min);
 if(['asylum-bind','asylum-mute','asylum-destroy'].includes(label))
  return [...options].sort((a,b)=>score(g.card(b))-score(g.card(a))||a.localeCompare(b)).slice(0,Math.max(min,Math.min(max,1)));
 if(label==='asylum-recover')
  return [...options].sort((a,b)=>importance(g.card(b))-importance(g.card(a))||a.localeCompare(b)).slice(0,min);
 return base.pick(input);
 function score(c){return c.owner===seat?-importance(c)-8:importance(c);}
}
function selectAction(g,seat,legal,played){
 const choice=base.selectAction(g,seat,legal,played);
 if(!ownAsylum(g,seat))return choice;
 const own=g.cardsIn(seat,'field'),follow=own.filter(c=>c.type==='follower');
 const active=follow.filter(c=>!c.sin).length,sin=follow.length-active,med=g.symbols(seat,'醫藥'),night=g.symbols(seat,'夜幕');
 const acts=legal.filter(a=>a.kind==='play');
 const ready=legal.find(a=>a.kind==='end'&&a.ritual);
 const score=g.cardsIn(seat,'score').length;
 if(ready&&(g.actions===0||score===1))return ready;
 if(!own.some(c=>c.type==='ritual')){
  const targets=[['asy02',Math.max(0,5-med)],['asy03',Math.max(0,5-active)],['asy04',Math.max(0,4-night)+Math.max(0,5-sin)]]
   .sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]));
  const setup=targets.map(([id])=>acts.find(a=>a.id.endsWith(':'+id))).find(Boolean);if(setup)return setup;
 }
 if(!ready&&choice.kind==='play'){
  const add=acts.find(a=>{
   const c=g.card(a.id);
   return own.some(r=>r.printedId==='asy02'&&med===4&&c.symbols.includes('醫藥')||
    r.printedId==='asy03'&&active===4&&c.type==='follower'||
    r.printedId==='asy04'&&sin>=5&&night===3&&c.symbols.includes('夜幕'));
  });
  if(add)return add;
 }
 return choice;
}
module.exports={...base,pick,selectAction,policyId:'public-asylum-board-v1'};
