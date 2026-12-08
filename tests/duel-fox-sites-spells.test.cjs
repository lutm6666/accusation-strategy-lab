'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fox = require('../duel/fox-sites-spells.cjs');

function mock(cards = [], selections = {}) {
  const items = new Map(cards.map(c => [c.id, {owner: 0, zone: 'field', symbols: [], ...c}]));
  const calls = [];
  const g = {
    teams: [0, 1],
    calls, handlers: {}, mayGuard: () => true,
    card: id => items.get(id),
    cardsIn: (owner, zone, predicate = () => true) => [...items.values()].filter(
      c => (owner === null || c.owner === owner) && c.zone === zone && predicate(c)),
    choose(seat, label, ids, { min, max }) {
      calls.push({ called: 'choose', seat, label, ids, min, max });
      if (label in selections) {
        const chosen = typeof selections[label] === 'function' ? selections[label](ids) : selections[label];
        assert.ok(chosen.every(id => ids.includes(id)));
        assert.ok(chosen.length >= min && chosen.length <= max);
        return chosen;
      }
      return ids.slice(0, min);
    },
    symbols(seat, symbol) {
      return g.cardsIn(seat, 'field').flatMap(c => c.symbols).filter(s => s === symbol).length;
    },
    sin(id, value) { calls.push({called: 'sin', id, value}); g.card(id).sin = value; },
    guardTo(id, target, value) { calls.push({called: 'guardTo', id, target, value}); g.card(id).guarding = {target, value}; },
    guard: id => (g.card(id).guard ?? 0) + g.cardsIn(0, 'field').reduce((acc, c) =>
      acc + (c.guarding?.target === id ? c.guarding.value : 0), 0),
    find(seat, id, {to}) { calls.push({ called: 'find', seat, id, to, reveal: g.card(id).zone === 'deck' }); g.move(id, to); },
    shuffleZone(seat) { calls.push({called: 'shuffleZone', seat}); },
    move(id, zone) { calls.push({called: 'move', id, zone}); g.card(id).zone = zone; },
    complete(id) { calls.push({called: 'complete', id}); g.card(id).zone = 'score'; },
    ritualReady() { assert.fail('fox20 does not test original ritual conditions'); },
    destroy(id) { calls.push({called: 'destroy', id}); g.card(id).zone = 'discard'; },
    voice: (id, mode) => {
      assert.equal(mode, 'normal');
      return g.card(id).currentVoice ?? g.card(id).volume;
    },
    discard(id) { calls.push({called: 'discard', id}); g.card(id).zone = 'discard'; },
    randomPick(ids, seat) { calls.push({called: 'randomPick', ids, seat}); return ids.at(-1); },
    draw(seat, count) { calls.push({called: 'draw', seat, count}); return true; },
    addRaidBonus(seat, count) { calls.push({called: 'addRaidBonus', seat, count}); },
    attack(seat, ids, target, options) { calls.push({called: 'attack', seat, ids, target, ...options}); },
    raidPlans(seat, options) { calls.push({called: 'raidPlans', seat, ...options}); return []; }
  };
  return g;
}
const location = (id, fields) => ({type: 'location', id, ...fields});
const follower = (id, fields) => ({type: 'follower', id, ...fields});
const ritual = (id, fields) => ({type: 'ritual', id, ...fields});
const spell = (id, fields) => ({type: 'spell', id, ...fields});
const called = (g, method) => g.calls.filter(x => x.called === method);

test('fox15 clears only own sinful followers and explicitly reactivates printed guard', () => {
  const g = mock([
    location('library', {symbols: ['知識', '知識', '知識', '知識']}),
    follower('one',{printedId:'fox08',sin:true}),
    follower('two',{sin:true}),
    follower('not-sinful',{sin:false}),
    follower('enemy-sinful',{owner:1,sin:true})
  ]);
  g.handlers.fox08 = {guardValue: () => 3};
  fox.fox15.location(g, 'library', 0);
  assert.deepEqual(called(g, 'sin').map(c => [c.id, c.value]), [['one',false],['two',false]]);
  assert.deepEqual(called(g, 'guardTo'), [{called:'guardTo',id:'one',target:'library',value:3}]);
  assert.equal(g.card('enemy-sinful').sin, true);
});

test('fox16 modifies only its controller ritual calamity by whole wild groups', () => {
  const g = mock([location('bridge',{symbols:Array(7).fill('野性')}),ritual('own'),ritual('other',{owner:1}),spell('spell')]);
  const query = target => ({stat:'calamity', target, seat:0, mode:'ritual_execution'});
  assert.equal(fox.fox16.passive(g,'bridge',query('own')),2);
  assert.equal(fox.fox16.passive(g,'bridge',query(g.card('own'))),2);
  assert.equal(fox.fox16.passive(g,'bridge',query('other')),0);
  assert.equal(fox.fox16.passive(g,'bridge',query('spell')),0);
  assert.equal(fox.fox16.passive(g,'bridge',{...query('own'),stat:'guard'}),0);
});

test('fox17 and fox18 are supported no-effect locations, not unknown cards', () => {
  assert.deepEqual(Object.keys(fox),Array.from({length:10},(_,i)=>'fox'+(i+15)));
  assert.deepEqual(fox.fox17,{});
  assert.deepEqual(fox.fox18,{});
});

test('fox19 selects at most one ritual from own discard or deck, reveals deck via find', () => {
  const cards = [
    ritual('discarded',{zone:'discard'}),ritual('buried',{zone:'deck'}),
    ritual('enemy-deck',{zone:'deck',owner:1}), follower('other',{zone:'deck'}),ritual('in-hand',{zone:'hand'})
  ];
  const g = mock(cards,{'fox19-search-zone':['deck'],'fox19-search-deck':['buried']});
  assert.equal(fox.fox19.location(g, 'fox19', 0),true);
  assert.deepEqual(called(g,'choose').map(c=>c.ids),[['discard','deck'],['buried']]);
  assert.deepEqual(called(g,'find'),[{called:'find',seat:0,id:'buried',to:'field',reveal:true}]);
  const discard = mock(cards, {'fox19-search-zone':['discard'],'fox19-search-discard':['discarded']});
  fox.fox19.location(discard,'fox19',0);
  assert.equal(called(discard,'find')[0].reveal,false);
  const decline = mock(cards);
  fox.fox19.location(decline,'fox19',0);
  assert.equal(called(decline,'find').length,0);
  assert.equal(called(decline,'shuffleZone').length,0);
  const miss = mock(cards.filter(c => c.id !== 'buried'), {'fox19-search-zone':['deck']});
  assert.equal(fox.fox19.location(miss,'fox19',0),true);
  assert.equal(called(miss,'find').length,0);
  assert.deepEqual(called(miss,'choose').map(c=>c.ids),[['discard','deck']]);
  assert.deepEqual(called(miss,'shuffleZone'),[{called:'shuffleZone',seat:0}]);
});

test('fox20 guard 9 does nothing while 10 directly completes an ineligible ritual before self-destruction', () => {
  const cards = [location('shrine',{guard:5}),ritual('ready-or-not'),ritual('other',{owner:1})];
  const low = mock([...cards, follower('guard',{guarding:{target:'shrine',value:4}})]);
  assert.equal(fox.fox20.location(low,'shrine',0),false);
  assert.equal(low.calls.length,0);
  const valid = mock([...cards, follower('guard',{guarding:{target:'shrine',value:5}})]);
  assert.equal(fox.fox20.location(valid,'shrine',0),true);
  assert.deepEqual(valid.calls.map(c=>c.called),['choose','complete','destroy']);
  assert.deepEqual(called(valid,'choose')[0].ids,['ready-or-not']);
  assert.equal(valid.card('shrine').zone,'discard');
});

test('fox20 stops later self-destruction on an immediate ritual-count victory', () => {
  const g=mock([location('shrine',{guard:10}),ritual('winning')]);
  const complete=g.complete;
  g.complete=id=>{complete(id);g.result={team:0,reason:'ritual-count'};};
  fox.fox20.location(g,'shrine',0);
  assert.equal(g.card('winning').zone,'score');
  assert.equal(g.card('shrine').zone,'field');
});

test('fox21 base is required from either field, star destruction is optional at the tighter threshold', () => {
  const cards = [
    follower('boosted',{volume:1,currentVoice:4}),
    follower('exact-three',{owner:1,volume:3}),
    follower('exact-two',{volume:2}),
    follower('off-field',{volume:1,zone:'discard'})
  ];
  const g=mock(cards,{'fox21-stardust':['exact-two']});
  fox.fox21.spell(g,'fox21',0);
  fox.fox21.starExtra(g,'fox21',0);
  assert.deepEqual(called(g,'choose').map(c=>[c.ids,c.min]),[[['exact-three','exact-two'],1],[['exact-two'],0]]);
  assert.deepEqual(called(g,'destroy').map(c=>c.id),['exact-three','exact-two']);
  const decline=mock(cards);
  fox.fox21.starExtra(decline,'fox21',0);
  assert.equal(called(decline,'destroy').length,0);
});

test('fox22 follower offer is the enemy player’s private decision; declining uses seeded random hand choice', () => {
  const cards = [follower('enemy-discards',{owner:1,zone:'hand'}),spell('also-enemy-hand',{owner:1,zone:'hand'}),
    follower('my-recover',{zone:'discard'}),follower('my-hand',{zone:'hand'})];
  const consent = mock(cards,{'fox22-offer':['enemy-discards']});
  fox.fox22.spell(consent,'fox22',0);
  assert.equal(called(consent,'choose')[0].seat,1);
  assert.equal(called(consent,'discard')[0].id,'enemy-discards');
  assert.equal(called(consent,'randomPick').length,0);
  const decline = mock(cards);
  fox.fox22.spell(decline,'fox22',0);
  fox.fox22.starExtra(decline,'fox22',0);
  assert.deepEqual(called(decline,'randomPick')[0].ids,['enemy-discards','also-enemy-hand']);
  assert.equal(called(decline,'discard')[0].id,'also-enemy-hand');
  assert.equal(decline.card('my-recover').zone,'hand');
});

test('fox22 with an empty rival hand has no base effect; eligible star recovery is independently callable', () => {
  const g = mock([follower('recovered',{zone:'discard'})]);
  assert.equal(fox.fox22.spell(g,'fox22',0),false);
  assert.equal(fox.fox22.starExtra(g,'fox22',0),true);
  assert.equal(g.card('recovered').zone,'hand');
  assert.equal(called(g,'randomPick').length,0);
});

test('fox23 draw locks floor(own locations/2), then star consumes own wilds and equal enemy followers', () => {
  const g=mock([location('a',{locationType:'荒野'}),location('b',{locationType:'荒野'}),
    location('other'),location('other2'),location('other3'),location('rival-wild',{owner:1,locationType:'荒野'}),
    follower('local'),follower('rival1',{owner:1}),follower('rival2',{owner:1}),follower('rival3',{owner:1})]);
  fox.fox23.spell(g,'fox23',0);
  assert.deepEqual(called(g,'draw'),[{called:'draw',seat:0,count:1},{called:'draw',seat:0,count:1}]);
  assert.equal(fox.fox23.starExtra(g,'fox23',0),true);
  assert.deepEqual(called(g,'destroy').map(c=>c.id),['a','b','rival1','rival2']);
  assert.equal(g.card('rival-wild').zone,'field');
  assert.equal(g.card('local').zone,'field');
});

test('fox24 grants +2 per own active guard and includes virtual volume and no cost in the immediate star attack', () => {
  const g=mock([follower('guarding1',{guarding:{target:'a'}}),follower('guarding2',{guardTarget:'b'}),
    follower('guarding-but-sinful',{guarding:{target:'a'},sin:true}),
    follower('enemy-guarding',{owner:1,guarding:{target:'enemy-a'}})],{'fox24-attack-plan':['p1']});
  g.raidPlans=(seat,opts)=>{
    assert.equal(seat,0);
    assert.deepEqual(opts,{free:true,extraVoice:2});
    return [
      {ids:['guarding1'],target:'rival-target'},
      {ids:[],target:'rival-target'}
    ];
  };
  fox.fox24.spell(g,'fox24',0);
  assert.deepEqual(called(g,'addRaidBonus'),[{called:'addRaidBonus',seat:0,count:4}]);
  fox.fox24.starExtra(g,'fox24',0);
  assert.deepEqual(called(g,'attack'),[{called:'attack',seat:0,ids:['guarding1'],target:'rival-target',free:true,extraVoice:2}]);
});

test('fox24 unsupported targets are not converted to attacks or ignored when no verified alternative exists', () => {
  const g=mock();
  assert.equal(fox.fox24.starExtra(g,'fox24',0),false);
  g.raidPlans=()=>[{ids:[],target:'unknown',uncertain:true}];
  assert.throws(()=>fox.fox24.starExtra(g,'fox24',0),{name:'Error',message:/selected Stardust raid has an unresolved ruling/});
  assert.equal(called(g,'attack').length,0);
});

test('fox23 still destroys the only rival follower when two own wilds were destroyed', () => {
  const g=mock([location('a',{locationType:'荒野'}),location('b',{locationType:'荒野'}),follower('only-rival',{owner:1}),follower('ally')]);
  assert.equal(fox.fox23.starExtra(g,'fox23',0),true);
  assert.equal(g.card('only-rival').zone,'discard');
  assert.equal(g.card('ally').zone,'field');
  assert.deepEqual(called(g,'destroy').map(c=>c.id),['a','b','only-rival']);
  assert.deepEqual(called(g,'choose')[0],{called:'choose',seat:0,label:'fox23-destroy',ids:['only-rival'],min:1,max:1});
});

test('fox23 counts actual wild destruction rather than the number attempted', () => {
  const g=mock([location('protected',{locationType:'荒野'}),location('a',{locationType:'荒野'}),
    follower('rival1',{owner:1}),follower('rival2',{owner:1})]);
  const destroy=g.destroy;
  g.destroy=id=>id==='protected'?false:destroy(id);
  assert.equal(fox.fox23.starExtra(g,'fox23',0),true);
  assert.equal(g.card('protected').zone,'field');
  assert.equal(g.card('rival1').zone,'discard');
  assert.equal(g.card('rival2').zone,'field');
  assert.equal(called(g,'choose')[0].max,1);
});
