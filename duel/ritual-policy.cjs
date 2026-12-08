'use strict';
const base = require('./policy.cjs');

// Same private-hand/public-board boundary as v1. Both seats use this policy.
function selectAction(g, seat, legal, played) {
  const baseChoice = base.selectAction(g, seat, legal, played);
  const ready = legal.filter(a=>a.kind==='end' && a.ritual);
  const score = g.cardsIn(seat,'score').length;
  const enemyScore = g.cardsIn(1-seat,'score').length;
  const strongest = ready.sort((a,b)=>g.calamity(b.ritual)-g.calamity(a.ritual)||a.ritual.localeCompare(b.ritual))[0];
  if (strongest && (score===1 || g.actions===0)) return strongest;
  const chooseThreat = legal.filter(a=>a.kind==='attack' && g.card(a.target).type==='ritual' && g.ritualReady(a.target));
  if (!strongest && enemyScore===1 && chooseThreat.length) return base.selectAction(g,seat,chooseThreat,played);
  // Ritual support: if lacking a ready ritual, favor persistent sources that
  // actually close a present requirement's gap over other routine development.
  const own = g.cardsIn(seat,'field');
  const rituals = own.filter(c=>c.type==='ritual');
  const anchor = own.some(c=>['fox01','fox10'].includes(c.printedId));
  const guard = own.filter(c=>c.type==='location').reduce((n,c)=>n+g.guard(c.id),0);
  const wild = g.symbols(seat,'野性'), nature=g.symbols(seat,'自然');
  if (!strongest && rituals.length && ['play','end','attack'].includes(baseChoice.kind)) {
    const supporting = legal.filter(a=>a.kind==='play').map(a=>{
      const c=g.card(a.id), sy=k=>c.symbols.filter(x=>x===k).length;
      if (c.type==='ritual'||c.type==='spell') return [a,0];
      const opens = rituals.some(r=>
        r.printedId==='fox02' && (anchor||['fox01','fox10'].includes(c.printedId)) && wild+sy('野性')>=5 ||
        r.printedId==='fox03' && nature+sy('自然')>=5 ||
        r.printedId==='fox04' && c.type==='location' && guard+(c.guard||0)>=18);
      return [a, opens ? 1 : 0];
    }).filter(([,opens])=>opens).map(([a])=>a);
    if (supporting.length) return base.selectAction(g,seat,supporting,played);
  }
  return baseChoice;
}
module.exports = {...base, policyId:'public-ritual-priority-v1', selectAction};
