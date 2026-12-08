'use strict';
const gate=require('./gate-policy.cjs');
const virus=require('./virus-policy.cjs');
const attachments=['vir19','vir20','vir23'];
const recastable=(g,s)=>g.cardsIn(s,'discard',c=>attachments.includes(c.printedId));
function pick(input){
 const {game:g,seat:s,label,options}=input;
 if(label==='virus-cast'){
  return options.filter(id=>g.card(id).zone==='discard'&&attachments.includes(g.card(id).printedId))
   .sort((a,b)=>attachments.indexOf(g.card(a).printedId)-attachments.indexOf(g.card(b).printedId)).slice(0,1);
 }
 if(label.startsWith('virus-attach-')||label==='virus-search-spell'||label==='virus-seize')return virus.pick(input);
 return gate.pick(input);
}
function selectAction(g,s,legal,played){
 const fallback=gate.selectAction(g,s,legal,played);
 if(!g.cardsIn(s,null,c=>c.printedId==='dor01').length||fallback.kind==='end'&&fallback.ritual)return fallback;
 const by=(kind,p)=>legal.find(a=>a.kind===kind&&a.id?.endsWith(':'+p));
 const haveTargets=g.cardsIn(null,'field',c=>c.type==='follower').length;
 const factory=by('location','vir14');
 if(factory&&haveTargets&&g.symbols(s,'醫藥')>=2&&recastable(g,s).length&&!played.has(factory.id))return factory;
 const library=by('location','vir13');
 if(library&&g.cardsIn(1-s,'field',c=>c.type==='follower'&&g.voice(c.id)<Math.floor(g.symbols(s,'知識')/2)).length&&!played.has(library.id))
  return library;
 return fallback;
}
module.exports={...gate,policyId:'public-gate-virus-reuse-v1',pick,selectAction};
