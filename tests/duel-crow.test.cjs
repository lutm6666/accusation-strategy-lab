'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const crow = require('../duel/crow.cjs');

const c = (id, owner, zone, type = 'follower', props = {}) => ({id, owner, zone, type, volume: 2, sin: false, ...props});
function fixture(cards, selections = []) {
  const m = new Map(cards.map(x => [x.id, x]));
  const log = [];
  const g = {
    log,
    teams: [0, 1],
    card: id => m.get(id),
    cardsIn: (owner, zone, pred = () => true) => [...m.values()].filter(x => (owner === null || x.owner === owner) && x.zone === zone && pred(x)),
    choose(seat, label, ids, {min, max}) {
      log.push(['choose', seat, ids, min, max]);
      const selection = selections.length ? selections.shift() : ids.slice(0, min);
      assert.ok(selection.length >= min && selection.length <= max && selection.every(x => ids.includes(x)));
      return selection;
    },
    voice: id => m.get(id).volume,
    move(id, zone) {
      m.get(id).zone = zone;
      log.push(['move', id, zone]);
      return true;
    },
    draw(seat, count) {
      log.push(['draw', seat, count]);
      return true;
    },
    triggerChant(id) {
      const x = m.get(id);
      log.push(['direct-chant', id, x.zone]);
      return crow[x.printedId ?? x.id]?.chant?.(this, id, x.owner);
    },
    place(id, {chant}) {
      assert.equal(m.get(id).zone, 'hand');
      log.push(['place', id, chant]);
      this.move(id, 'field');
      if (chant) this.triggerChant(id);
      return true;
    },
    sin(id, value) {
      m.get(id).sin = value;
      log.push(['set-sin', id, value]);
      return true;
    },
    destroy(id) {
      log.push(['destroy', id]);
      return this.move(id, 'discard');
    },
    suppressAccusations(seat, scope) {
      log.push(['suppress', seat, scope]);
      return true;
    },
  };
  return g;
}

test('CRO-05 draws exactly 1 for the chanting player', () => {
  const g = fixture([]);
  crow.cro05.chant(g, 'owner-1-crow', 1);
  assert.deepEqual(g.log, [['draw', 1, 1]]);
});
test('CRO-06 filter, optional placement, nested direct chant and no support deployment', () => {
  const g = fixture([
    c('rival', 1, 'hand'), c('discard', 0, 'discard'), c('location', 0, 'hand', 'location'),
    c('locked', 0, 'hand', 'follower', {printedId: 'cen14'}),
    c('cr', 0, 'hand', 'follower', {printedId: 'cro05', printedGuardKeyword: 3}),
  ], [['cr']]);
  crow.cro06.chant(g, 'priest', 0);
  assert.deepEqual(g.log, [['choose', 0, ['cr'], 0, 1], ['place', 'cr', true],
    ['move', 'cr', 'field'], ['direct-chant', 'cr', 'field'], ['draw', 0, 1]]);
  assert.equal(g.card('cr').guarding, undefined);
  const declined = fixture([c('cr', 0, 'hand')], [[]]);
  assert.equal(crow.cro06.chant(declined, 'priest', 0), true);
  assert.equal(declined.card('cr').zone, 'hand');
});
test('CRO-06 supports a nested second priest, but only as direct chants', () => {
  const g = fixture([
    c('second-priest', 0, 'hand', 'follower', {printedId: 'cro06'}),
    c('cr', 0, 'hand', 'follower', {printedId: 'cro05'}),
  ], [['second-priest'], ['cr']]);
  crow.cro06.chant(g, 'first-priest', 0);
  assert.deepEqual(g.log.filter(e => e[0] === 'direct-chant'),
    [['direct-chant', 'second-priest', 'field'], ['direct-chant', 'cr', 'field']]);
  assert.ok(!g.log.some(e => e[0] === 'counter-window'));
});
test('CRO-08 may target a follower on either side, never a location/hand card', () => {
  const g = fixture([c('ally', 0, 'field'), c('foe', 1, 'field'), c('site', 1, 'field', 'location'), c('hid', 0, 'hand')], [['foe']]);
  crow.cro08.chant(g, 'medic', 0);
  assert.deepEqual(g.log, [['choose', 0, ['ally', 'foe'], 1, 1], ['set-sin', 'foe', true]]);
});
test('CRO-09 checks at most voice 3; only own field graveyard enables recovered card chant in hand', () => {
  const cards = () => [
    c('cr', 0, 'discard', 'follower', {volume: 3, printedId: 'cro05'}),
    c('too-loud', 0, 'discard', 'follower', {volume: 4}),
    c('rival', 1, 'discard'),
    c('foe-yard', 1, 'field', 'location', {locationType: '墓園'}),
    c('yard', 0, 'discard', 'location', {locationType: '墓園'}),
  ];
  const noYard = fixture(cards());
  crow.cro09.chant(noYard, 'digger', 0);
  assert.deepEqual(noYard.log, [['choose', 0, ['cr'], 1, 1], ['move', 'cr', 'hand']]);
  const yesYard = fixture(cards());
  yesYard.card('yard').zone = 'field';
  crow.cro09.chant(yesYard, 'digger', 0);
  assert.deepEqual(yesYard.log, [['choose', 0, ['cr'], 1, 1], ['move', 'cr', 'hand'],
    ['direct-chant', 'cr', 'hand'], ['draw', 0, 1]]);
  assert.equal(yesYard.card('cr').zone, 'hand');
});
test('CRO-10 destroys one field ritual of an enemy, never a friendly or scored ritual', () => {
  const g = fixture([c('ally', 0, 'field', 'ritual'), c('enemy', 1, 'field', 'ritual'), c('team', 2, 'field', 'ritual'),
    c('scored', 1, 'score', 'ritual'), c('enemy-site', 1, 'field', 'location')]);
  g.teams = [0, 1, 0, 1];
  crow.cro10.chant(g, 'lost', 0);
  assert.deepEqual(g.log, [['choose', 0, ['enemy'], 1, 1], ['destroy', 'enemy'], ['move', 'enemy', 'discard']]);
});
test('CRO-12 counter effect recovers only one own discarded location, not a follower', () => {
  const g = fixture([c('site', 0, 'discard', 'location'), c('enemy-site', 1, 'discard', 'location'), c('discarded', 0, 'discard')]);
  crow.cro12.accused(g, 'guard', 0);
  assert.deepEqual(g.log, [['choose', 0, ['site'], 1, 1], ['move', 'site', 'hand']]);
});
test('CRO-22 Stardust target is independent, optional and may equal the cleared follower', () => {
  const g = fixture([c('ally', 0, 'field'), c('foe', 1, 'field', 'follower', {sin: true})], [['foe'], ['foe']]);
  crow.cro22.spell(g, 'treatment', 0);
  assert.equal(g.card('foe').sin, false);
  crow.cro22.starExtra(g, 'treatment', 0);
  assert.equal(g.card('foe').sin, true);
  assert.deepEqual(g.log, [['choose', 0, ['foe'], 1, 1], ['set-sin', 'foe', false],
    ['choose', 0, ['ally', 'foe'], 0, 1], ['set-sin', 'foe', true]]);
  const noSin = fixture([c('foe', 1, 'field')], [['foe']]);
  assert.equal(crow.cro22.spell(noSin, 'treatment', 0), false);
  crow.cro22.starExtra(noSin, 'treatment', 0);
  assert.equal(noSin.card('foe').sin, true);
  const decline = fixture([c('foe', 1, 'field')], [[]]);
  crow.cro22.starExtra(decline, 'treatment', 0);
  assert.equal(decline.card('foe').sin, false);
});
test('CRO-23 normal branch protects chants; Stardust branch replaces with all effect kinds', () => {
  const g = fixture([]);
  crow.cro23.spell(g, 'curse', 1);
  crow.cro23.starReplace(g, 'curse', 0);
  assert.deepEqual(g.log, [['suppress', 1, 'chant'], ['suppress', 0, 'all']]);
});
