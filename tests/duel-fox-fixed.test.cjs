'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fox = require('../duel/fox-fixed.cjs');

function fixtures(cards = [], choices = []) {
  const calls = [];
  const choose = choices.slice();
  const state = {
    card(id) {
      const found = cards.find((c) => c.id === id);
      assert.ok(found, 'Unknown fixture card ' + id);
      return found;
    },
    cardsIn(owner, zone, predicate = () => true) {
      calls.push(['cards-in', owner, zone, arguments.length === 3]);
      return cards.filter((c) => c.owner === owner && c.zone === zone && predicate(c));
    },
    choose(seat, label, options, limits) {
      calls.push(['choose', seat, label, options, limits]);
      const pick = choose.shift() ?? [];
      assert.ok(pick.every((id) => options.includes(id)));
      return pick;
    },
    find(seat, id, options) {
      calls.push(['find', seat, id, options]);
    },
    shuffleZone(seat) {
      calls.push(['shuffle', seat]);
    },
    guard(id) {
      const c = this.card(id);
      return c.guard + (c.supportGuard ?? 0);
    },
  };
  return { state, calls };
}

const location = (id, zone, fields = {}) => ({
  id, owner: 0, zone, type: 'location', locationType: '荒野', guard: 0, ...fields,
});

test('FOX01 +1 applies only to its controller’s executing ritual while the leader is on field', () => {
  const leader = { id: '0:fox01', owner: 0, zone: 'field', type: 'leader' };
  const { state } = fixtures([leader]);
  const query = { stat: 'calamity', mode: 'ritual_execution', seat: 0, target: { owner: 0, type: 'ritual' } };
  assert.equal(fox.fox01.passive(state, leader.id, query), 1);
  assert.equal(fox.fox01.passive(state, leader.id, { ...query, stat: 'voice' }), 0);
  assert.equal(fox.fox01.passive(state, leader.id, { ...query, mode: 'location' }), 0);
  assert.equal(fox.fox01.passive(state, leader.id, { ...query, target: { owner: 0, type: 'spell' } }), 0);
  assert.equal(fox.fox01.passive(state, leader.id, { ...query, seat: 1, target: { owner: 1, type: 'ritual' } }), 0);
  leader.zone = 'plot';
  assert.equal(fox.fox01.passive(state, leader.id, query), 0);
});

test('FOX01 discard search places an eligible own Wilderness without inspecting hidden deck selections', () => {
  const { state, calls } = fixtures([
    location('own-wilderness', 'discard'),
    location('wrong-type', 'discard', { locationType: '聖地' }),
    location('other-wilderness', 'discard', { owner: 1 }),
    location('deck-wilderness', 'deck'),
  ], [['discard'], ['own-wilderness']]);
  fox.fox01.quick(state, '0:fox01', 0);
  assert.deepEqual(calls.filter((x) => x[0] === 'choose'), [
    ['choose', 0, 'fox01-search-zone', ['discard', 'deck'], { min: 0, max: 1 }],
    ['choose', 0, 'fox01-search-discard', ['own-wilderness'], { min: 0, max: 1 }],
  ]);
  assert.equal(calls.some((x) => x[0] === 'cards-in' && x[2] === 'deck' && x[3]), false);
  assert.deepEqual(calls.at(-1), ['find', 0, 'own-wilderness', { to: 'field' }]);
});

test('FOX01 opens the eligible deck options only after choosing to search the deck', () => {
  const { state, calls } = fixtures([
    location('own-wilderness', 'deck'),
    location('other', 'deck', { locationType: '橋' }),
  ], [['deck'], ['own-wilderness']]);
  fox.fox01.quick(state, '0:fox01', 0);
  assert.deepEqual(calls.filter((x) => x[0] === 'choose'), [
    ['choose', 0, 'fox01-search-zone', ['deck'], { min: 0, max: 1 }],
    ['choose', 0, 'fox01-search-deck', ['own-wilderness'], { min: 0, max: 1 }],
  ]);
  assert.deepEqual(calls.at(-1), ['find', 0, 'own-wilderness', { to: 'field' }]);
});

test('FOX01 may decline the whole search, but a deck search finding nothing still shuffles', () => {
  const cards = [location('other', 'deck', { locationType: '橋' })];
  const skip = fixtures(cards, [[]]);
  fox.fox01.quick(skip.state, '0:fox01', 0);
  assert.equal(skip.calls.some((x) => x[0] === 'shuffle' || x[0] === 'find'), false);
  const miss = fixtures(cards, [['deck']]);
  fox.fox01.quick(miss.state, '0:fox01', 0);
  assert.deepEqual(miss.calls.at(-1), ['shuffle', 0]);
});

test('FOX02 requires five printed Wild plus either own in-play anchor; FOX03 uses five printed Nature', () => {
  assert.deepEqual(fox.fox02.symbolNeeds, { 野性: 5 });
  assert.deepEqual(fox.fox03.symbolNeeds, { 自然: 5 });
  assert.equal(fox.fox03.ritualReady(), true); // No second condition beyond printed symbols.
  const leader = { id: '0:fox01', printedId: 'fox01', zone: 'plot', owner: 0 };
  const helper = { id: '1:fox10', printedId: 'fox10', zone: 'field', owner: 1, sin: true };
  const { state } = fixtures([leader, helper]);
  assert.equal(fox.fox02.ritualReady(state, '0:fox02', 0), false);
  leader.zone = 'field';
  assert.equal(fox.fox02.ritualReady(state, '0:fox02', 0), true);
  leader.zone = 'plot';
  helper.owner = 0;
  assert.equal(fox.fox02.ritualReady(state, '0:fox02', 0), true); // Anchor remains present when sinful.
});

test('FOX04 checks own field guards at the inclusive boundary and includes stationed guard', () => {
  const last = location('own-2', 'field', { guard: 5, supportGuard: 3 });
  const { state } = fixtures([
    location('own-1', 'field', { guard: 5, supportGuard: 4 }), last,
    location('enemy', 'field', { owner: 1, guard: 99 }),
    location('unused', 'discard', { guard: 99 }),
  ]);
  assert.equal(fox.fox04.ritualReady(state, '0:fox04', 0), false);
  last.supportGuard++;
  assert.equal(fox.fox04.ritualReady(state, '0:fox04', 0), true);
});
