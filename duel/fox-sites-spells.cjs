'use strict';

// Card texts: https://accusation-card-tool.pages.dev/card/fox15/ through /fox24/.
// White Fox QA: https://accusation-card-tool.pages.dev/#/qa/%E7%99%BD%E7%8B%90%E7%A5%9E%E7%A4%BE
// General QA: https://accusation-card-tool.pages.dev/#/qa/%E9%80%9A%E7%94%A8%E8%A6%8F%E5%89%87

const field = (g, owner, type, predicate = () => true) =>
  g.cardsIn(owner, 'field', card => card.type === type && predicate(card));
const enemies = (g, seat, card) => typeof g.friendly === 'function'
  ? !g.friendly(seat, card.owner)
  : seat !== card.owner;
const one = (g, seat, label, cards, optional = false) =>
  cards.length ? g.choose(seat, label, cards.map(c => c.id), { min: optional ? 0 : 1, max: 1 })[0] : undefined;
const repeat = (count, fn) => {
  // Each repetition is independently resolved. A failure cannot increase the
  // snapshotted count or prevent a later independently capable repetition.
  let complete = true;
  for (let i = 0; i < count; i++) if (fn() === false) complete = false;
  return complete;
};
const ended = g => Boolean(g.result || g.winner !== undefined && g.winner !== null);
const unsupported = (g, reason) => {
  if (typeof g.fail === 'function') return g.fail(reason);
  if (typeof g.unsupported === 'function') return g.unsupported(reason);
  const { UnsupportedRule } = require('../engine/rules-core.cjs');
  throw new UnsupportedRule(reason);
};

function battle(g, seat, amount, optional) {
  const chosen = one(g, seat, optional ? 'fox21-stardust' : 'fox21-destroy',
    field(g, null, 'follower', c => g.voice(c.id, 'normal') <= amount), optional);
  if (chosen === undefined) return optional;
  g.destroy(chosen);
  return true;
}

module.exports = {
  fox15: {
    location(g, id, seat) {
      return repeat(Math.floor(g.symbols(seat, '知識') / 2), () => {
        const target = one(g, seat, 'fox15-clear', field(g, seat, 'follower', c => c.sin));
        if (target === undefined) return false;
        g.sin(target, false);
        const follower = g.card(target);
        const guard = g.handlers?.[follower.printedId ?? follower.id]?.guardValue ?? follower.guardValue;
        const value = typeof guard === 'function' ? guard(g, target, seat) : guard;
        if (!(value > 0)) return false;
        const site = one(g, seat, 'fox15-guard', field(g, seat, 'location'));
        if (site === undefined) return false;
        g.guardTo(target, site, value);
        return true;
      });
    }
  },
  fox16: {
    passive(g, id, query) {
      if (query.stat !== 'calamity' || !['ritual_execution', 'ritual'].includes(query.mode)) return 0;
      const site = g.card(id);
      if (site.zone !== 'field') return 0;
      const owner = site.owner;
      const target = typeof query.target === 'string' ? g.card(query.target) : query.target;
      if (target?.type !== 'ritual' || target.owner !== owner) return 0;
      return Math.floor(g.symbols(owner, '野性') / 3);
    }
  },
  fox17: {},
  fox18: {},
  fox19: {
    location(g, id, seat) {
      const ritual = c => c.type === 'ritual';
      const discard = g.cardsIn(seat, 'discard', ritual);
      const zones = [];
      if (discard.length) zones.push('discard');
      if (g.cardsIn(seat, 'deck').length) zones.push('deck');
      // Do not present hidden deck candidates until the player commits to searching there.
      const zone = zones.length ? g.choose(seat, 'fox19-search-zone', zones, { min: 0, max: 1 })[0] : undefined;
      if (!zone) return true;
      const choices = zone === 'discard' ? discard : g.cardsIn(seat, 'deck', ritual);
      const chosen = one(g, seat, 'fox19-search-' + zone, choices, true);
      if (chosen !== undefined) g.find(seat, chosen, { to: 'field' });
      else if (zone === 'deck') g.shuffleZone(seat);
      return true;
    }
  },
  fox20: {
    location(g, id, seat) {
      // The action itself can be played and trigger when guard < 10 (Fox QA 3).
      if (g.guard(id) < 10) return false;
      const target = one(g, seat, 'fox20-complete', field(g, seat, 'ritual'));
      if (target === undefined) return false;
      // White Fox QA 1: deliberately do not call ritualReady.
      g.complete(target);
      if (!ended(g)) g.destroy(id);
      return true;
    }
  },
  fox21: {
    spell(g, id, seat) { return battle(g, seat, 3, false); },
    starExtra(g, id, seat) { return battle(g, seat, 2, true); }
  },
  fox22: {
    spell(g, id, seat) {
      const enemySeats = typeof g.opponents === 'function' ? g.opponents(seat) :
        [...(g.teams ?? g.players).keys()].filter(other => enemies(g, seat, { owner: other }));
      // With one opponent the player selection is unambiguous. In 2v2 use an
      // explicit chooser so that only the selected enemy sees their hand.
      const target = enemySeats.length === 1 ? enemySeats[0]
        : g.choose(seat, 'fox22-enemy', enemySeats, { min: 1, max: 1 })[0];
      const hand = g.cardsIn(target, 'hand');
      if (!hand.length) return false;
      const offered = one(g, target, 'fox22-offer',
        hand.filter(c => c.type === 'follower'), true);
      g.discard(offered ?? g.randomPick(hand.map(c => c.id), target));
      return true;
    },
    starExtra(g, id, seat) {
      const target = one(g, seat, 'fox22-recover',
        g.cardsIn(seat, 'discard', c => c.type === 'follower'));
      if (target === undefined) return false;
      g.move(target, 'hand');
      return true;
    }
  },
  fox23: {
    spell(g, id, seat) {
      const draws = Math.floor(field(g, seat, 'location').length / 2);
      return repeat(draws, () => g.draw(seat, 1));
    },
    starExtra(g, id, seat) {
      const wilds = field(g, seat, 'location', c => c.locationType === '荒野');
      let destroyed = 0;
      for (const c of wilds) {
        if (ended(g)) return true;
        if (g.card(c.id).zone !== 'field') continue;
        g.destroy(c.id);
        if (g.card(c.id).zone !== 'field') destroyed++;
      }
      const opponents = field(g, null, 'follower', c => enemies(g, seat, c));
      // No target is unambiguous. A positive but insufficient set is not:
      // neither the printed card nor the FAQ settles partial selection versus failure.
      if (!destroyed || !opponents.length) return destroyed === 0;
      if (opponents.length < destroyed) return unsupported(g, 'fox23: unresolved equal-count destruction with insufficient enemy followers');
      {
        const victims = g.choose(seat, 'fox23-destroy', opponents.map(c => c.id), { min: destroyed, max: destroyed });
        for (const victim of victims) {
          if (ended(g)) return true;
          if (g.card(victim).zone === 'field') g.destroy(victim);
        }
      }
      return true;
    }
  },
  fox24: {
    spell(g, id, seat) {
      const guarding = field(g, seat, 'follower', c => (c.guarding || c.guardTarget) && !c.sin).length;
      if (guarding) g.addRaidBonus(seat, 2 * guarding);
      return true;
    },
    starExtra(g, id, seat) {
      const options = { free: true, extraVoice: 2 };
      const plans = g.raidPlans(seat, options);
      if (!plans.length) return false;
      const choices = [...new Set(plans.map(plan => plan.target))];
      const target = choices.length === 1 ? choices[0]
        : g.choose(seat, 'fox24-attack', choices, { min: 1, max: 1 })[0];
      const proposed = plans.filter(plan => plan.target === target).sort((a, b) => a.ids.length - b.ids.length);
      const labels = proposed.map((_, i) => 'p' + i);
      const label = labels.length === 1 ? labels[0] : g.choose(seat, 'fox24-attack-plan', labels, { min: 1, max: 1 })[0];
      const plan = proposed[labels.indexOf(label)];
      if (plan.uncertain) return unsupported(g, 'fox24: selected Stardust raid has an unresolved ruling');
      g.attack(seat, plan.ids, target, options);
      return true;
    }
  }
};
