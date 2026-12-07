'use strict';

// White Fox fixed cards: https://accusation-card-tool.pages.dev/card/fox01/–fox04/.
// Rules on searching/deck shuffle and ritual resolution: https://accusation-card-tool.pages.dev/rules.pdf.
const wilderness = (c) => c.type === 'location' && c.locationType === '荒野';
const shrineAnchor = (c) => c.printedId === 'fox01' || c.printedId === 'fox10';
const optionalOne = Object.freeze({ min: 0, max: 1 });

module.exports = {
  fox01: {
    passive(g, id, query) {
      const leader = g.card(id);
      return leader.zone === 'field' &&
        query.stat === 'calamity' &&
        query.mode === 'ritual_execution' &&
        query.seat === leader.owner &&
        query.target?.owner === leader.owner &&
        query.target?.type === 'ritual' ? 1 : 0;
    },
    quick(g, _id, seat) {
      const discard = g.cardsIn(seat, 'discard', wilderness);
      const zones = [];
      if (discard.length) zones.push('discard');
      // Only check that a deck exists. Eligible hidden cards are inspected after
      // deciding to search that zone, not when selecting between discard/deck.
      if (g.cardsIn(seat, 'deck').length) zones.push('deck');
      if (!zones.length) return;
      const [source] = g.choose(seat, 'fox01-search-zone', zones, optionalOne);
      if (!source) return;
      const candidates = source === 'discard' ? discard : g.cardsIn(seat, 'deck', wilderness);
      const [chosen] = candidates.length
        ? g.choose(seat, 'fox01-search-' + source, candidates.map((c) => c.id), optionalOne)
        : [];
      if (chosen) g.find(seat, chosen, { to: 'field' });
      else if (source === 'deck') g.shuffleZone(seat);
    },
  },
  fox02: {
    symbolNeeds: Object.freeze({ 野性: 5 }),
    ritualReady(g, _id, seat) {
      return g.cardsIn(seat, 'field', shrineAnchor).length > 0;
    },
  },
  fox03: {
    symbolNeeds: Object.freeze({ 自然: 5 }),
    ritualReady() {
      return true; // The engine checks printed symbol requirements and reductions.
    },
  },
  fox04: {
    ritualReady(g, _id, seat) {
      return g.cardsIn(seat, 'field', (c) => c.type === 'location')
        .reduce((sum, location) => sum + g.guard(location.id), 0) >= 18;
    },
  },
};
