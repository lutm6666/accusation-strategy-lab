'use strict';
const base=require('./policy.cjs');

// Use the same policy on both seats. Only the Crow-led deck invokes this
// opening/ritual plan. All inputs come from its own hand or public state.
function selectAction(g,seat,legal,played){
 const baseChoice=base.selectAction(g,seat,legal,played);
 const leader=g.cardsIn(seat,null,c=>c.type==='leader'&&['plot','field'].includes(c.zone))[0];
 if(leader?.printedId!=='cro01')return baseChoice;
 const field=g.cardsIn(seat,'field');
 const rituals=field.filter(c=>c.type==='ritual');
 const sites=field.filter(c=>c.type==='location').length;
 const night=field.filter(c=>c.type==='follower'&&c.symbols.includes('夜幕')).length;
 const completed=g.cardsIn(seat,'score').length;
 const ready=legal.filter(a=>a.kind==='end'&&a.ritual).sort((a,b)=>g.calamity(b.ritual)-g.calamity(a.ritual)||a.ritual.localeCompare(b.ritual));
 if(ready.length&&(completed===1||g.actions===0))return ready[0];
 // An active chant/spell can attempt to remove an opponent's one-ritual
 // threat. The effect still has to select a legal target and survive accusation.
 const acts=legal.filter(a=>a.kind==='play');
 const rivalThreat=g.cardsIn(1-seat,'score').length===1&&g.cardsIn(1-seat,'field',c=>c.type==='ritual').some(c=>g.ritualReady(c.id));
 if(rivalThreat&&!ready.length){
  const control=acts.find(a=>a.id.endsWith(':cro10'))??acts.find(a=>a.id.endsWith(':cro21'));
  if(control)return control;
 }
 if(!rituals.length){
  const priority=sites>=2?['cro03','cro04','cro02']:night>=3?['cro04','cro03','cro02']:['cro03','cro04','cro02'];
  const setup=priority.map(id=>acts.find(a=>a.id.endsWith(':'+id))).find(Boolean);
  if(setup)return setup;
 }
 if(!ready.length&&['play','end'].includes(baseChoice.kind)){
  const options=acts.filter(a=>{
   const card=g.card(a.id);
   return rituals.some(r=>
    r.printedId==='cro03'&&sites===2&&card.type==='location'||
    r.printedId==='cro04'&&night===3&&card.type==='follower'&&card.symbols.includes('夜幕'));
  });
  if(options.length)return base.selectAction(g,seat,options,played);
 }
 return baseChoice;
}
function pick(input){
 // Both removal effects allow the relevant ritual if it is in the supplied
 // legal options. Don't rummage through unknown cards to choose a target.
 if(input.label.startsWith('迷路的亡魂')||input.label==='crow-destroy'){
  const {game:g,seat,options}=input;
  const target=options.find(id=>id.includes(':')&&g.card(id).type==='ritual'&&g.card(id).owner!==seat&&g.ritualReady(id));
  if(target)return [target];
 }
 return base.pick(input);
}
module.exports={...base,policyId:'public-crow-ritual-priority-v1',selectAction,pick};
