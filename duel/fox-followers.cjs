'use strict';

// Card text: https://accusation-card-tool.pages.dev/card/{printedId}/
// FOX-06: https://accusation-card-tool.pages.dev/#/qa/白狐神社
const field = (g, owner, predicate) => g.cardsIn(owner, 'field', predicate);
const discard = (g, owner, predicate) => g.cardsIn(owner, 'discard', predicate);
const type = (t) => (c) => c.type === t;
const location = (subtype) => (c) => c.type === 'location' && c.locationType === subtype;
const choose = (g, seat, label, cards, range) =>
  g.choose(seat, label, cards.map((c) => c.id), range)[0];
const targetOf = (g, target) => (target && typeof target === 'object' ? target :
  typeof target === 'string' ? g.card(target) : undefined);
const sourceActive = (source) => source.zone === 'field' && !source.sin;
const hostileSeats = (g, seat) => typeof g.opponents === 'function' ? g.opponents(seat) :
  g.teams.map((_, i) => i).filter((i) => g.teams[seat] !== g.teams[i]);
const modifiesVoice = (query, id, modes) =>
  (query.target?.id ?? query.target) === id &&
  (query.stat === 'voice' || query.stat === 'volume') && modes.includes(query.mode);
const accuseModes = ['accuse', 'accusation'];

module.exports = {
  fox05: {
    chant(g, id, seat) {
      // Each complete pair gives one pick; determine the number before moving any picks.
      const attempts = Math.floor(g.symbols(seat, '夜幕') / 2);
      for (let i = 0; i < attempts; i++) {
        const available = discard(g, seat, type('location'));
        if (!available.length) return false;
        const target = choose(g, seat, 'fox05-discard', available);
        g.move(target, 'hand', seat);
      }
      return true;
    },
  },
  fox06: {
    chant(g, id, seat) {
      if (field(g, seat, location('聖地')).length < 2) return false;
      const rituals = field(g, seat, type('ritual'));
      if (!rituals.length) return false;
      const target = choose(g, seat, 'fox06-complete', rituals);
      // Completion is direct, not a second execution or accusation window.
      g.complete(target);
      if (g.result) return true;
      const temples = field(g, seat, location('聖地'));
      if (!temples.length) return false;
      const temple = choose(g, seat, 'fox06-destroy', temples);
      return g.destroy(temple) !== false;
    },
  },
  fox07: {
    chant(g, id, seat) {
      const lands = field(g, seat, location('荒野'));
      if (!lands.length) return false;
      const land = choose(g, seat, 'fox07-destroy-woodland', lands);
      const foes = new Set(hostileSeats(g, seat));
      const hostileFollower = (c) => c.type === 'follower' && foes.has(c.owner);
      const budget = g.guard(land);
      const modified = budget !== g.card(land).guard;
      // The source gives no ordering ruling for losing guarding bonuses when
      // the wilderness leaves. Do not silently choose one of the two budgets.
      if (modified && field(g, null, hostileFollower).length) {
        return g.unsupported('fox07: destroyed wilderness guard timing is unverified when guard differs from printed');
      }
      if (g.destroy(land) === false || g.card(land).zone === 'field') return false;
      if (g.result) return true;
      const followers = field(g, null, hostileFollower);
      if (modified && followers.length) {
        return g.unsupported('fox07: follower appeared during wilderness removal and guard timing is unverified');
      }
      const volume = (c) => g.voice(c.id, 'normal');
      // Pick both targets before applying either destruction. A first target that
      // needs a second target to satisfy the shared bound cannot be chosen alone.
      const starter = followers.filter((c) => volume(c) <= budget ||
        followers.some((other) => other.id !== c.id && volume(c) + volume(other) <= budget));
      if (!starter.length) return true;
      const first = choose(g, seat, 'fox07-destroy-first', starter, { min: 0, max: 1 });
      if (first === undefined) return true;
      const firstVolume = volume(g.card(first));
      const remaining = followers.filter((c) => c.id !== first && firstVolume + volume(c) <= budget);
      const second = remaining.length ? choose(g, seat, 'fox07-destroy-second', remaining,
        { min: firstVolume > budget ? 1 : 0, max: 1 }) : undefined;
      g.destroy(first);
      if (second !== undefined && !g.result) g.destroy(second);
      return true;
    },
  },
  fox08: {
    guardValue: 3,
    passive(g, id, query) {
      const source = g.card(id);
      if (query.stat !== 'preventAttackTarget' || !sourceActive(source)) return 0;
      const target = targetOf(g, query.target);
      return Number(target?.zone === 'field' && target.owner === source.owner && location('荒野')(target));
    },
  },
  fox09: {
    guardValue: 2,
    passive(g, id, query) {
      const source = g.card(id);
      return sourceActive(source) && modifiesVoice(query, id, ['attack'])
        ? g.symbols(source.owner, '夜幕') : 0;
    },
  },
  fox10: {
    guardValue: 2,
    passive(g, id, query) {
      const source = g.card(id);
      if (!['preventDestroy', 'preventExile'].includes(query.stat) || !sourceActive(source)) return 0;
      const target = targetOf(g, query.target);
      return Number(target?.zone === 'field' && target.owner === source.owner &&
        target.type === 'ritual' && g.symbols(source.owner, '自然') >= 3);
    },
  },
  fox11: {
    guardValue: 2,
    chant(g, id, seat) {
      const choices = hostileSeats(g, seat);
      if (!choices.length) return false;
      const [target] = g.choose(seat, 'fox11-enemy', choices);
      g.lockAttack(target);
      return true;
    },
  },
  fox12: {
    guardValue: 2,
    passive(g, id, query) {
      const source = g.card(id);
      if (source.zone !== 'hand' || source.sin || !modifiesVoice(query, id, accuseModes)) return 0;
      return 2 * field(g, source.owner, (c) => c.type === 'follower' && !c.sin && Boolean(c.guarding || c.guardTarget)).length;
    },
  },
  fox13: {
    passive(g, id, query) {
      const source = g.card(id);
      if (source.zone !== 'hand' || source.sin || !modifiesVoice(query, id, accuseModes)) return 0;
      return 2 * field(g, null, location('橋')).length;
    },
  },
  fox14: {
    guardValue: 1,
    immuneSin: true,
  },
};
