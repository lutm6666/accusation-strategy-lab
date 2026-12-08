'use strict';
const base=require('./policy.cjs');
const zone=(g,s,z,t)=>g.cardsIn(s,z,c=>!t||c.type===t);
const worth=c=>2*c.symbols.length+(c.volume??0)+(c.guard??0)*.65+(c.sin?-2:0)+(c.type==='ritual'?6:0);
const rank=(g,ids,f)=>[...ids].sort((a,b)=>f(g.card(b))-f(g.card(a))||a.localeCompare(b));
function pick(input){
 const {game:g,seat:s,label,options,min,max}=input;if(!options.length)return [];
 if(label==='exile-search'){
  const ready=zone(g,s,'field','ritual').some(c=>g.ritualReady(c.id));
  const attach=zone(g,1-s,'field','leader').some(c=>!g.muted(c.id));
  return rank(g,options,c=>worth(c)+(attach&&c.printedId==='exi18'?12:0)+(ready&&c.printedId==='exi13'?8:0)).slice(0,max);
 }
 if(label==='exile-place-location')return rank(g,options,worth).slice(0,max);
 if(label==='exile-optional-sacrifice'){
  const low=options.filter(id=>g.card(id).zone==='discard'||zone(g,s,'field','ritual').length>=2);
  return rank(g,low,c=>-worth(c)).slice(0,max);
 }
 if(label==='exile-sacrifice-ritual')return rank(g,options,c=>-g.ritualDeficit(c.id)).slice(0,min);
 if(label==='exile-potion-sacrifice'||label==='exile-destroy-own'||label==='exile-discard'||label==='exile-sin')
  return rank(g,options,c=>-worth(c)).slice(0,min);
 if(label==='exile-clear-sin')return rank(g,options,c=>worth(c)+(c.owner===s?12:-12)).slice(0,min);
 if(label==='exile-up-to-two-own-spells'){
  const count=Math.min(max,zone(g,1-s,'discard').length);
  return rank(g,options,c=>-worth(c)).slice(0,count);
 }
 if(label==='exile-enemy-discard'||label==='exile-cemetery-destroy'||label==='exile-follower')
  return rank(g,options,c=>worth(c)+(c.owner===s?-12:12)).slice(0,min);
 if(label==='accuse'&&options.some(id=>id.endsWith(':exi06'))){
  const origin=g.counterSource&&g.card(g.counterSource);
  if(origin?.type==='ritual'&&zone(g,1-s,'score').length===1&&!zone(g,s,'field','location').some(c=>c.printedId==='exi11'))
   return options.filter(id=>id.endsWith(':exi06')).slice(0,1);
 }
 return base.pick(input);
}
function selectAction(g,s,legal,played){
 if(!g.cardsIn(s,null,c=>c.printedId.startsWith('exi')).length)return base.selectAction(g,s,legal,played);
 const by=(k,p)=>legal.find(a=>a.kind===k&&a.id?.endsWith(':'+p));
 const end=legal.find(a=>a.kind==='end'&&a.ritual);
 if(end&&(g.actions===0||zone(g,s,'score').length===1))return end;
 const disarm=by('play','exi18');
 if(disarm&&zone(g,1-s,'field','leader').some(c=>!g.muted(c.id)))return disarm;
 const cemetery=by('location','exi14');
 if(cemetery&&zone(g,s,'discard','location').some(c=>c.locationType==='荒野')&&
  zone(g,1-s,'field').some(c=>['location','follower'].includes(c.type)))return cemetery;
 const rail=by('location','exi13');
 if(rail&&end&&zone(g,s,'discard').length>=6&&zone(g,s,'hand').length&&g.calamity(end.ritual)<=4)return rail;
 const mart=legal.find(a=>a.kind==='attack'&&a.holyWar&&a.ids?.some(id=>id.endsWith(':exi33'))&&worth(g.card(a.target))>=4);
 if(mart)return mart;
 const map=by('play','exi16');
 if(map&&g.stardust(s)>=g.stardustCost(map.id)&&zone(g,s,'deck').length&&
  (zone(g,s,'field','location').length===0||zone(g,s,'hand').length>=5))return map;
 return base.selectAction(g,s,legal,played);
}
module.exports={...base,pick,selectAction,policyId:'public-exiles-rules-v1'};
