'use strict';
const base=require('./policy.cjs');
const board=(g,s,t)=>g.cardsIn(s,'field',c=>!t||c.type===t);
const score=c=>c.symbols.length*1.8+(c.volume??0)*.8+(c.guard??0)*.7+(c.sin?-1:1);
const sorted=(g,ids,f)=>[...ids].sort((a,b)=>f(g.card(b))-f(g.card(a))||a.localeCompare(b));
function pick(input){
 const {game:g,seat:s,label,options,min,max}=input;
 if(!options.length)return [];
 if(label==='cinnabar-reveal-yellow-stone')return g.cardsIn(s,'hand').length>4?options.slice(0,1):[];
 if(label==='cinnabar-sacrifice-zone')return [options.includes('discard')?'discard':options.includes('hand')?'hand':'deck'];
 if(label==='cinnabar-sacrifice-ritual')return sorted(g,options,c=>-g.ritualDeficit(c.id)).slice(0,1);
 if(label==='cinnabar-optional-discard-sacrifice')return sorted(g,options,c=>-score(c)).slice(0,1);
 if(label==='cinnabar-clear-sin'||label==='cinnabar-recover'||label==='cinnabar-reshuffle')return sorted(g,options,score).slice(0,min);
 if(label==='cinnabar-reincarnate')return [g.symbols(s,'煉金')>=2?'alchemy':'base'];
 if(label==='cinnabar-snake-raid-mode')return [g.cardsIn(s,'sacrifice').length>=2?'exile':'normal'];
 if(label==='cinnabar-exile-sinful'||label==='cinnabar-destroy-up-to-two')
  return sorted(g,options.filter(id=>g.card(id).owner!==s),score).slice(0,max);
 if(label==='cinnabar-exile-hand'){
  if(board(g,s,'follower').length===2)return g.cardsIn(s,'hand').length?sorted(g,options,c=>-score(c)).slice(0,1):[];
  return sorted(g,options,c=>-score(c)).slice(0,max);
 }
 if(label==='cinnabar-exile-target')
  return sorted(g,options,c=>c.owner===s?-score(c):score(c)+12).slice(0,min);
 if(label==='cinnabar-direct-spell')
  return sorted(g,options,c=>c.printedId==='cen23'&&board(g,1-s,'follower').some(x=>x.sin)?12:g.isAttachmentSpell(c.id)?10:score(c)).slice(0,min);
 if(label==='cinnabar-cast'){
  return sorted(g,options,c=>c.printedId==='cen24'&&g.stardust(s)>=g.stardustCost(c.id)&&g.symbols(s,'野性')>board(g,1-s,'follower').length?100:g.isAttachmentSpell(c.id)?10:score(c)).slice(0,max);
 }
 if(['cinnabar-exile-own-medicine','cinnabar-discard','cinnabar-discard-sacrifice','cinnabar-exile-discard','cinnabar-destroy-two','cinnabar-sacrifice-card','cinnabar-snake-cost'].includes(label))
  return sorted(g,options,c=>-score(c)).slice(0,min);
 return base.pick(input);
}
function selectAction(g,s,legal,played){
 if(!g.cardsIn(s,null,c=>c.printedId==='cen01'&&['plot','field'].includes(c.zone)).length)return base.selectAction(g,s,legal,played);
 const by=(kind,p)=>legal.find(a=>a.kind===kind&&a.id?.endsWith(':'+p));
 const end=legal.find(a=>a.kind==='end'&&a.ritual);
 if(end&&(g.actions===0||g.cardsIn(s,'score').length===1))return end;
 const ancestor=by('play','cen24');
 if(ancestor&&g.stardust(s)>=g.stardustCost(ancestor.id)&&g.symbols(s,'野性')>board(g,1-s,'follower').length)return ancestor;
 const toad=by('quick','cen01');if(toad)return toad;
 const r=board(g,s,'ritual');
 if(!r.length){
  const rank={cen02:g.ritualDeficit(s+':cen02')+Math.max(0,3-board(g,s,'follower').filter(c=>g.voice(c.id)>=5).length),
   cen03:Math.max(0,6-g.cardsIn(s,'exile').length),cen04:g.ritualDeficit(s+':cen04')};
  const action=legal.filter(a=>a.kind==='play'&&g.card(a.id).type==='ritual').sort((a,b)=>rank[g.card(a.id).printedId]-rank[g.card(b.id).printedId])[0];
  if(action)return action;
 }
 const removal=by('location','cen19');
 if(removal&&board(g,1-s,'follower').some(c=>g.voice(c.id)<g.symbols(s,'野性')))return removal;
 const active=r.map(x=>x.printedId);
 const plans=legal.filter(a=>a.payments&&(a.payments.length||active.includes('cen02'))).sort((a,b)=>a.payments.reduce((n,x)=>n+score(g.card(x.id)),0)-b.payments.reduce((n,x)=>n+score(g.card(x.id)),0));
 if(plans.length&&(active.includes('cen03')||active.includes('cen02')))return plans[0];
 if(active.includes('cen04')){
  const gain=legal.filter(a=>a.kind==='play'&&g.card(a.id).type!=='ritual'&&!a.payments?.length)
   .map(a=>[a,g.card(a.id).symbols.filter(x=>['醫藥','知識'].includes(x)&&g.symbols(s,x)<4).length]).sort((a,b)=>b[1]-a[1])[0];
  if(gain?.[1])return gain[0];
 }
 return base.selectAction(g,s,legal,played);
}
module.exports={...base,pick,selectAction,policyId:'public-cinnabar-ritual-v1'};
