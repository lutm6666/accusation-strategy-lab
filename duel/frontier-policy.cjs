'use strict';
const generic=require('./policy.cjs');
const plans={cro01:require('./crow-aware-policy.cjs'),asy01:require('./asylum-policy.cjs'),cen01:require('./cinnabar-policy.cjs')};
const native=(g,s)=>plans[g.cardsIn(s,null,c=>c.type==='leader'&&['plot','field'].includes(c.zone))[0]?.printedId]??generic;
function pick(input){
 const {game:g,seat:s,label,options}=input;
 const haveFuneral=g.cardsIn(s,'field',c=>c.printedId==='cro02').length;
 if(label==='kitchen-search-zone'&&haveFuneral&&options.includes('deck'))return ['deck'];
 if(label==='kitchen-search-follower'&&haveFuneral){
  const ranks=options.filter(id=>g.card(id).printedId.startsWith('cro')).sort((a,b)=>
    Number(g.card(b).symbols.includes('凋零'))-Number(g.card(a).symbols.includes('凋零'))||a.localeCompare(b));
  if(ranks.length)return ranks.slice(0,1);
 }
 return native(g,s).pick(input);
}
function selectAction(g,s,legal,played){
 const own=g.cardsIn(s,'field'),plan=native(g,s),base=plan.selectAction(g,s,legal,played);
 if(base.kind==='end'&&base.ritual)return base;
 const by=(kind,id)=>legal.find(a=>a.kind===kind&&a.id?.endsWith(':'+id));
 if(plan===plans.cro01&&own.some(c=>c.printedId==='cro02')){
  const apprentice=by('play','kit10');
  if(apprentice&&g.symbols(s,'凋零')>=2)return apprentice;
 }
 if(plan===plans.asy01){
  const active=own.filter(c=>c.type==='follower'&&!c.sin).length;
  const preparing=own.some(c=>c.printedId==='asy03')&&active<=5;
  if(!preparing){
   const raid=legal.find(a=>a.kind==='attack'&&a.holyWar&&a.ids.length===1&&g.card(a.target).type==='follower'&&g.card(a.target).sin);
   if(raid)return raid;
  }
 }
 if(plan===plans.cen01&&own.some(c=>c.printedId==='cen04')){
  const prayer=by('play','fox10');
  if(prayer&&g.symbols(s,'自然')>=3&&!own.some(c=>c.printedId==='fox10'))return prayer;
 }
 return base;
}
module.exports={...generic,policyId:'public-frontier-ritual-v1',pick,selectAction};
