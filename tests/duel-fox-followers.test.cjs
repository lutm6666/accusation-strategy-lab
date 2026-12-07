'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fox = require('../duel/fox-followers.cjs');

function mock(cards, opts = {}) {
  const state = new Map(cards.map((x) => [x.id,
    { owner: 0, zone: 'field', sin: false, symbols: [], ...x }]));
  const steps = [];
  const g = {
    result: null, steps, teams: opts.teams ?? [0, 1],
    card: (id) => state.get(id),
    cardsIn(owner, zone, predicate = () => true) {
      return Array.from(state.values()).filter((c) =>
        (owner === null || c.owner === owner) && c.zone === zone && predicate(c));
    },
    choose(seat, label, ids, { min = 1, max = 1 } = {}) {
      const selected = opts.select?.(label, ids, min) ?? ids.slice(0, min);
      assert.ok(selected.length >= min && selected.length <= max && selected.every((id) => ids.includes(id)), label);
      steps.push({ action: 'choose', seat, label, ids, selected });
      return selected;
    },
    symbols(seat, symbol) {
      return g.cardsIn(seat, 'field').flatMap((c) => c.symbols).filter((s) => s === symbol).length;
    },
    move(id, zone, seat) {
      const c = state.get(id); c.zone = zone; if (seat !== undefined) c.owner = seat;
      steps.push({ action: 'move', id, zone });
    },
    destroy(id) {
      steps.push({ action: 'destroy', id });
      if (opts.protected?.includes(id)) return false;
      state.get(id).zone = 'discard'; return true;
    },
    complete(id) {
      steps.push({ action: 'complete', id });
      state.get(id).zone = 'score';
      if (opts.win) g.result = { winner: state.get(id).owner };
    },
    guard: (id) => (opts.modifiedGuard?.[id] ?? state.get(id).guard),
    unsupported(reason) { throw new Error(reason); },
    voice: (id, mode) => {
      assert.equal(mode, 'normal');
      return state.get(id).volume;
    },
    lockAttack(seat) { steps.push({ action: 'lockAttack', seat }); },
  };
  return g;
}
const follower = (id, extra) => ({ id, type: 'follower', ...extra });
const site = (id, locationType, extra) => ({ id, type: 'location', locationType, ...extra });
const passive = (g, print, stat, target, mode) => fox[print].passive(g, print, {stat, target, mode});

test('white fox handler coverage is exactly the ten non-ritual followers', () =>
  assert.deepEqual(Object.keys(fox), Array.from({length: 10}, (_, i) => 'fox' + String(i + 5).padStart(2, '0'))));

test('FOX-05 recovers one location per complete pair of 夜幕, choosing from refreshed own discard', () => {
  const g = mock([
    follower('night', {symbols: Array(5).fill('夜幕')}),
    site('a', '橋', {zone: 'discard'}), site('b', '庭院', {zone: 'discard'}),
    site('c', '墓地', {zone: 'discard'}), site('enemy', '橋', {zone: 'discard', owner: 1}),
    follower('d', {zone: 'discard'}),
  ], { select: (_label, ids) => ids.slice(-1) });
  assert.equal(fox.fox05.chant(g, 'fox05', 0), true);
  assert.deepEqual(g.steps.filter((x) => x.action === 'choose').map((x) => x.ids), [['a','b','c'],['a','b']]);
  assert.deepEqual(g.cardsIn(0, 'hand').map((x) => x.id), ['b','c']);
  assert.deepEqual(g.cardsIn(1, 'discard').map((x) => x.id), ['enemy']);
});

test('FOX-05 stops if later repeat has no legal target; zero pairs causes no target choice', () => {
  const symbols = follower('night', {symbols: Array(4).fill('夜幕')});
  const g = mock([symbols, site('a', '橋', {zone: 'discard'})]);
  assert.equal(fox.fox05.chant(g, 'fox05', 0), false);
  assert.equal(g.card('a').zone, 'hand');
  assert.equal(g.steps.length, 2);
  const h = mock([]);
  assert.equal(fox.fox05.chant(h, 'fox05', 0), true);
  assert.deepEqual(h.steps, []);
});

test('FOX-06 directly scores its chosen ritual without printed condition checks, then destroys a friendly 聖地', () => {
  const g = mock([
    { id: 'own-ritual', type: 'ritual', symbolNeeds: {自然: 100}},
    { id: 'enemy-ritual', type: 'ritual', owner: 1},
    site('a','聖地'), site('b','聖地'), site('wrong','荒野'), site('enemy','聖地',{ owner: 1 }),
  ]);
  assert.equal(fox.fox06.chant(g, 'fox06', 0), true);
  assert.deepEqual(g.steps.map((x) => [x.action, x.id ?? x.ids]), [
    ['choose',['own-ritual']], ['complete','own-ritual'], ['choose',['a','b']], ['destroy','a'],
  ]);
});
test('FOX-06 does nothing with one friendly 聖地, and does not destroy after immediate game win', () => {
  const c = [{ id: 'r', type: 'ritual' }, site('a','聖地')];
  const g = mock([...c, site('b','聖地',{ owner: 1 })]);
  assert.equal(fox.fox06.chant(g, 'fox06', 0), false);
  assert.deepEqual(g.steps, []);
  const h = mock([...c, site('b','聖地')], {win: true});
  assert.equal(fox.fox06.chant(h, 'fox06', 0), true);
  assert.equal(h.result.winner, 0);
  assert.equal(h.card('a').zone, 'field');
  assert.equal(h.card('b').zone, 'field');
});

test('FOX-07 destroys its own 荒野 first, then filters only hostile follower pairs by summed voice and unchanged guard', () => {
  const g = mock([
    site('mine','荒野',{ guard: 5 }), site('theirs','荒野',{ guard: 9, owner: 1 }),
    follower('a',{owner: 1, volume: 2}), follower('b',{owner: 1, volume: 3, sin: true}),
    follower('expensive',{owner: 1, volume: 6}), follower('friendly',{ volume: 2 }),
  ], { select: (_label, ids) => ids.slice(0, 1) });
  assert.equal(fox.fox07.chant(g, 'fox07', 0), true);
  assert.deepEqual(g.steps.map((x) => [x.action, x.id ?? x.ids]), [
    ['choose',['mine']], ['destroy','mine'], ['choose',['a','b']], ['choose',['b']],
    ['destroy','a'], ['destroy','b'],
  ]);
  assert.equal(g.card('expensive').zone, 'field');
  assert.equal(g.card('theirs').zone, 'field');
});
test('FOX-07 targets up to two; fails to advance when the chosen 荒野 was not destroyed', () => {
  const cards = [site('mine','荒野',{guard:3}), follower('enemy',{owner:1,volume:1})];
  const g = mock(cards);
  assert.equal(fox.fox07.chant(g, 'fox07', 0), true);
  assert.equal(g.card('mine').zone, 'discard');
  assert.equal(g.card('enemy').zone, 'field');
  const h = mock(cards, {protected: ['mine']});
  assert.equal(fox.fox07.chant(h, 'fox07', 0), false);
  assert.deepEqual(h.steps.map((x) => x.action), ['choose','destroy']);
});

test('FOX-07 blocks modified-guard timing before destroying when enemy followers exist', () => {
  const land = site('mine','荒野',{guard:3});
  const g = mock([land, follower('enemy',{owner:1,volume:4})], {modifiedGuard:{mine:5}});
  assert.throws(() => fox.fox07.chant(g, 'fox07', 0), /fox07:.*guard timing/);
  assert.equal(g.card('mine').zone, 'field');
  assert.equal(g.card('enemy').zone, 'field');
  assert.deepEqual(g.steps.map((x) => x.action), ['choose']);
  const h = mock([land], {modifiedGuard:{mine:5}});
  assert.equal(fox.fox07.chant(h, 'fox07', 0), true);
  assert.equal(h.card('mine').zone, 'discard');
});

test('FOX-08 guard 3; protects only its owner’s active 荒野 from assault, and loses that trait when sinful', () => {
  const g = mock([follower('fox08'),site('mine','荒野'),site('other','荒野',{owner:1}),site('grove','庭院')]);
  assert.equal(fox.fox08.guardValue, 3);
  assert.equal(passive(g, 'fox08', 'preventAttackTarget', g.card('mine')), 1);
  assert.equal(passive(g, 'fox08', 'preventAttackTarget','other'), 0);
  assert.equal(passive(g, 'fox08', 'preventAttackTarget','grove'), 0);
  assert.equal(passive(g, 'fox08', 'preventDestroy','mine'), 0);
  g.card('fox08').sin = true;
  assert.equal(passive(g, 'fox08', 'preventAttackTarget','mine'), 0);
});

test('FOX-09 guard 2; boosts own attack voice with every 夜幕 symbol only', () => {
  const g = mock([
    follower('fox09',{symbols:['夜幕']}), follower('helper',{sin:true,symbols:['夜幕','夜幕']}),
    follower('opp',{owner:1,symbols:['夜幕']}),
  ]);
  assert.equal(fox.fox09.guardValue, 2);
  assert.equal(passive(g, 'fox09', 'voice','fox09','attack'), 3);
  assert.equal(passive(g, 'fox09', 'voice','fox09','normal'), 0);
  assert.equal(passive(g, 'fox09', 'voice','fox09','accuse'), 0);
  assert.equal(passive(g, 'fox09', 'voice','helper','attack'), 0);
  g.card('fox09').sin = true;
  assert.equal(passive(g, 'fox09', 'voice','fox09','attack'), 0);
});

test('FOX-10 guard 2; prevents only destroy/exile of its owner’s field rituals at three 自然', () => {
  const flora = follower('flora',{symbols:['自然','自然','自然']});
  const g = mock([follower('fox10'), flora, {id:'rit',type:'ritual'}, {id:'other',owner:1,type:'ritual'},
    {id:'held',type:'ritual',zone:'hand'}, site('hill','荒野')]);
  assert.equal(fox.fox10.guardValue, 2);
  assert.equal(passive(g, 'fox10', 'preventDestroy','rit'), 1);
  assert.equal(passive(g, 'fox10', 'preventExile','rit'), 1);
  assert.equal(passive(g, 'fox10', 'preventDestroy','other'), 0);
  assert.equal(passive(g, 'fox10', 'preventDestroy','held'), 0);
  assert.equal(passive(g, 'fox10', 'preventDestroy','hill'), 0);
  assert.equal(passive(g, 'fox10', 'preventAttackTarget','rit'), 0);
  g.card('flora').symbols.pop();
  assert.equal(passive(g, 'fox10', 'preventDestroy','rit'), 0);
});

test('FOX-11 guard 2; assigns next-turn prohibition to selected enemy seat, not newest card', () => {
  const g = mock([], {teams:[0,1,0,1], select: (_label, ids) => ids.slice(-1)});
  assert.equal(fox.fox11.guardValue, 2);
  assert.equal(fox.fox11.chant(g, 'fox11', 0), true);
  assert.deepEqual(g.steps, [
    { action:'choose', seat:0, label:'fox11-enemy', ids:[1,3], selected:[3] },
    { action:'lockAttack', seat:3 },
  ]);
});

test('FOX-12 guard 2; hand accusation bonus counts own currently guarding followers only', () => {
  const g = mock([
    follower('fox12',{zone:'hand'}), follower('mine1',{guarding:{target:'site',x:1}}),
    follower('mine2',{guardTarget:'site'}), follower('enemy',{owner:1,guarding:{target:'other',x:1}}),
    follower('sin',{sin:true,guarding:{target:'site',x:1}}),
  ]);
  assert.equal(fox.fox12.guardValue, 2);
  assert.equal(passive(g,'fox12','voice','fox12','accuse'),4);
  assert.equal(passive(g,'fox12','voice','fox12','attack'),0);
  assert.equal(passive(g,'fox12','voice','mine1','accuse'),0);
  g.card('fox12').zone = 'field';
  assert.equal(passive(g,'fox12','voice','fox12','accuse'),0);
});

test('FOX-13 hand accusation bonus counts bridges on either board, not destroyed bridges', () => {
  const g = mock([follower('fox13',{zone:'hand'}),site('a','橋'),site('b','橋',{owner:1}),
    site('c','橋',{zone:'discard'}),site('d','庭院',{owner:1})]);
  assert.equal(passive(g,'fox13','voice','fox13','accuse'),4);
  assert.equal(passive(g,'fox13','voice','fox13','normal'),0);
  g.card('b').zone = 'discard';
  assert.equal(passive(g,'fox13','voice','fox13','accuse'),2);
});

test('FOX-14 declares guard 1 and immunity to becoming sinful; attack-payment ruling remains core scope', () => {
  assert.equal(fox.fox14.guardValue, 1);
  assert.equal(fox.fox14.immuneSin, true);
  assert.equal(fox.fox14.chant, undefined);
});
