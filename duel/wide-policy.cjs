'use strict';
const frontier=require('./frontier-policy.cjs');
const moth=require('./moth-policy.cjs'),virus=require('./virus-policy.cjs');
const fox=require('./ritual-policy.cjs');
const plans={mot01:moth,vir01:virus,fox01:fox};
const plan=(g,s)=>plans[g.cardsIn(s,null,c=>c.type==='leader'&&['plot','field'].includes(c.zone))[0]?.printedId]??frontier;
function pick(input){
 const {game:g,seat:s,label,options}=input;
 if(label==='gate-recover-spell'&&plan(g,s)===virus){
  const virusCard=options.find(id=>g.card(id).printedId.startsWith('vir')&&g.isAttachmentSpell(id));
  if(virusCard)return [virusCard];
 }
 if(label==='kitchen-search-zone'&&plan(g,s)===fox){
  return options.includes('deck')?['deck']:options.slice(0,1);
 }
 if(label==='kitchen-search-follower'&&plan(g,s)===fox){
  const target=['fox10','fox14','fox11','fox08','fox06'].map(id=>options.find(o=>g.card(o).printedId===id)).find(Boolean);
  if(target)return [target];
 }
 return plan(g,s).pick(input);
}
function selectAction(g,s,legal,played){
 const p=plan(g,s),base=p.selectAction(g,s,legal,played);
 if(base.kind==='end'&&base.ritual)return base;
 const by=(id)=>legal.find(a=>a.kind==='play'&&a.id.endsWith(':'+id));
 const board=g.cardsIn(s,'field');
 if(p===moth&&board.some(c=>c.printedId==='mot04')&&
    !board.some(c=>c.type==='location'&&c.locationType==='橋')&&by('cen17'))return by('cen17');
 if(p===virus&&by('dor09')&&g.cardsIn(s,'discard',c=>c.printedId.startsWith('vir')&&g.isAttachmentSpell(c.id)).length)
  return by('dor09');
 if(p===fox&&by('kit10')&&g.symbols(s,'凋零')>=2)return by('kit10');
 return base;
}
module.exports={...frontier,policyId:'public-wide-faction-v1',pick,selectAction,openingMulligan:(g,s)=>plan(g,s).openingMulligan(g,s)};
