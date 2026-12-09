'use strict';
// A new policy ID keeps in-progress saves pinned to their original opponent.
const resource=require('./replication-policy.cjs'), kitchen=require('./kitchen-policy.cjs'), virus=require('./virus-policy.cjs');
function plan(g,seat){
 // Read only the player's own public leader, not the opponent's deck/hand.
 const leader=g.cardsIn(seat,'plot',c=>c.type==='leader')[0]??g.cardsIn(seat,'field',c=>c.type==='leader')[0]
  ??g.cardsIn(seat,'discard',c=>c.type==='leader')[0]??g.cardsIn(seat,'exile',c=>c.type==='leader')[0];
 return leader?.printedId==='kit01'?kitchen:leader?.printedId==='vir01'?virus:resource;
}
function virusPreparation(g,seat,legal,planned){
 const board=g.cardsIn(seat,'field');
 const available=legal.filter(a=>a.kind==='play');
 const by=id=>available.find(a=>g.card(a.id).printedId===id);
 // The original Virus deck only supplies four distinct printed symbol types.
 // Prefer a path the known hand or public board can support, not a small raw gap.
 if(!board.some(c=>c.type==='ritual')&&['vir02','vir03','vir04'].some(id=>by(id)===planned)){
  const diverse=new Set(board.flatMap(c=>c.symbols));
  const exileCount=g.cardsIn(seat,'exile',c=>c.type==='follower').length;
  if(diverse.size>=6&&by('vir04'))return by('vir04');
  if(exileCount>=3&&by('vir02'))return by('vir02');
  return by('vir03')??planned;
 }
 if(!board.some(c=>c.printedId==='vir03')||!['end','play','attack'].includes(planned.kind))return planned;
 // Never suppress a special-win attempt or the specialist's effects to spread attachments.
 const selected=planned.kind==='play'?g.card(planned.id):null;
 if(selected?.type==='spell'||selected?.type==='leader')return planned;
 if(g.ritualDeficit(seat+':vir03')===0)return planned;
 return available.filter(a=>['location','follower'].includes(g.card(a.id).type)&&g.card(a.id).symbols.includes('自然'))
  .sort((a,b)=>g.card(b.id).symbols.length-g.card(a.id).symbols.length||a.id.localeCompare(b.id))[0]??planned;
}
function selectAction(g,seat,legal,played){
 const ready=legal.filter(a=>a.kind==='end'&&a.ritual);
 // Honor the engine's list. An attempt can still be accused; it is not a score.
 // Bank the current opportunity rather than spend another action that could remove it.
 if(ready.length)return ready.sort((a,b)=>g.calamity(b.ritual)-g.calamity(a.ritual)||a.ritual.localeCompare(b.ritual))[0];
 const p=plan(g,seat), chosen=p.selectAction(g,seat,legal,played);
 return p===virus?virusPreparation(g,seat,legal,chosen):chosen;
}
module.exports={policyId:'tabletop-faction-v1',selectAction,
 pick(input){return plan(input.game,input.seat).pick(input);},
 openingMulligan(g,seat){return plan(g,seat).openingMulligan(g,seat);}};
