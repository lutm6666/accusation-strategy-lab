'use strict';
// One symmetric policy, applied to both seats. No challenger flag or opponent hand.
const wide=require('./wide-policy.cjs');
const gate=require('./gate-policy.cjs');
const virus=require('./virus-policy.cjs');
const plans={dor01:gate,vir01:virus};
function plan(g,s){
 const leader=g.cardsIn(s,null,c=>c.type==='leader'&&['plot','field'].includes(c.zone))[0];
 return plans[leader?.printedId]??wide;
}
module.exports={
 policyId:'public-faction-resource-v1',
 pick(input){return plan(input.game,input.seat).pick(input);},
 openingMulligan(g,s){return plan(g,s).openingMulligan(g,s);},
 selectAction(g,s,legal,played){return plan(g,s).selectAction(g,s,legal,played);}
};
