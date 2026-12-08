'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Game,UnsupportedRule,IllegalMove}=require('../duel/state.cjs');
const make=()=>{
 const lead={id:'leader',type:'教主',symbols:['知識']};
 const rituals=[0,1,2].map(i=>({id:'r'+i,type:'儀式',calamity:2,symbols:['自然']}));
 const followers=[0,1,2,3,4,5,6,7,8,9,10,11].map(i=>({id:'f'+i,type:'信徒',volume:2,symbols:['自然']}));
 const locations=[0,1,2,3].map(i=>({id:'l'+i,type:'地點',guard:4,symbols:['夜幕']}));
 const spells=[0,1,2,3].map(i=>({id:'m'+i,type:'魔法',calamity:2,stardust:1,symbols:[]}));
 return [lead,...rituals,...followers,...locations,...spells];
};
const cards=make(), id=(s,p)=>s+':'+p;
const neutral=({min,options})=>options.slice(0,min);
const game=(over={})=>new Game({
 decks:[cards,cards],
 handlers:Object.fromEntries(cards.map(c=>[c.id,c.type==='儀式'?{ritualReady:()=>true}:c.type==='魔法'?{spell:()=>true}:{}])),
 shuffle:cards=>cards, random:()=>0.999, choose:neutral,
 ...over,
});
const seated=(g)=>{g.mulligan(g.first);g.mulligan(1-g.first);return g;};
const field=(g,s,p)=>g.move(id(s,p),'field');
const hand=(g,s,p)=>g.move(id(s,p),'hand');
const search=(g,n)=>g.trace.filter(e=>e.name===n);
const empty=(g,s)=>g.cardsIn(s,'deck').forEach(c=>g.move(c.id,'discard'));

test('seat-prefixed 48-card conservation, 3 fixed rituals + 3 random, known first budget',()=>{
 const g=game({first:1});
 assert.equal(g.registry.size,48);
 assert.equal(g.cardsIn(1,'hand').length,6);
 assert.equal(g.cardsIn(1,'deck').length,17);
 assert.equal(g.card('1:leader').zone,'plot');
 assert.equal(g.turn,1);assert.equal(g.actions,1);
 assert.throws(()=>g.mulligan(0,[]),IllegalMove);
 g.mulligan(1,['1:r0','1:f0']);g.mulligan(0,[]);
 assert.equal(g.card('1:r0').zone,'deck');
 assert.equal(g.card('1:f0').zone,'deck');
 const reveal=g.trace.find(e=>e.name==='mulligan-reveal'&&e.ids.length===2);
 const draw=g.trace.find(e=>e.seq>reveal.seq&&e.name==='draw');
 assert.deepEqual(draw.ids,['1:f3','1:f4']);
 assert.ok(g.invariant());
});
test('separate nonempty end without ritual, required ritual when empty with eligible options',()=>{
 const g=seated(game());field(g,0,'r0');
 assert.ok(g.legalActions(0).some(a=>a.kind==='end'&&!a.ritual));
 assert.ok(g.legalActions(0).some(a=>a.kind==='end'&&a.ritual==='0:r0'));
 empty(g,0);
 assert.ok(g.legalActions(0).some(a=>a.kind==='end'&&a.ritual==='0:r0'));
 assert.ok(!g.legalActions(0).some(a=>a.kind==='end'&&!a.ritual));
});
test('counter chooser sees only eligible opposing hand cards before selecting effect targets',()=>{
 const decisions=[];
 const g=seated(game({choose:q=>{decisions.push([q.label,q.seat,[...q.options],q.game.counterSource]);if(q.label==='accuse')return ['1:f1'];return neutral(q);}}));
 const events=[];
 g.handlers.f0={chant:()=>events.push('must not trigger')};
 g.handlers.f1={accused:(s,id)=>{
  assert.equal(s.card(id).zone,'hand');events.push('accused');
 }};
 g.card('0:f0').calamity=2;
 g.card('1:f0').volume=1;
 g.act({kind:'play',id:'0:f0'});
 assert.deepEqual(decisions,[['accuse',1,['1:f1','1:f2'],'0:f0']]);
 assert.deepEqual(events,['accused']);
 assert.equal(g.card('0:f0').zone,'field');
 assert.equal(g.card('1:f1').sin,true);
 assert.ok(search(g,'effect-nullified')[0].seq<search(g,'enter').at(-1).seq);
 assert.equal(g.counterSource,null);
});
test('stardust snapshot survives losing its provider; ordinary failed base still allows extra',()=>{
 const g=seated(game());
 field(g,0,'f9');hand(g,0,'m0');
 g.handlers.m0={spell:s=>{s.destroy('0:f9');return false;},starExtra:s=>s.event('fixture-extra-executed')};
 g.act({kind:'play',id:'0:m0'});
 assert.equal(g.stardust(0),0);
 assert.equal(search(g,'stardust-lock')[0].met,true);
 assert.equal(search(g,'fixture-extra-executed').length,1);
 assert.equal(g.card('0:m0').zone,'discard');
});
test('raid consumes bonus, ungards an attacker, then destroys location and preserves defender',()=>{
 const g=seated(game());
 field(g,0,'l0');field(g,1,'l0');field(g,0,'f0');field(g,1,'f0');
 g.guardTo('0:f0','0:l0',1);g.guardTo('1:f0','1:l0',1);
 g.addRaidBonus(0,3);
 g.act({kind:'attack',ids:['0:f0'],target:'1:l0'});
 assert.equal(g.card('0:f0').sin,true);
 for(const s of [0,1])assert.equal(g.card(id(s,'f0')).guardTarget,null);
 assert.equal(g.card('1:f0').zone,'field');
 assert.equal(g.card('1:l0').zone,'discard');
 assert.equal(g.raidBonus(0),0);
 assert.ok(search(g,'sin').at(-1).seq<search(g,'destroy').at(-1).seq);
});
test('immune raid is unresolved before action cost, not prevented or a win',()=>{
 const g=seated(game());
 g.handlers.f0={immuneSin:true};
 field(g,0,'f0');field(g,1,'l0');g.card('1:l0').guard=2;
 const plan=g.raidPlans(0).find(a=>a.target==='1:l0');
 assert.deepEqual(plan,{ids:['0:f0'],target:'1:l0',uncertain:true});
 assert.throws(()=>g.act({kind:'attack',...plan}),err=>err instanceof UnsupportedRule&&err.context.origin.action.kind==='attack');
 assert.equal(g.actions,1);assert.equal(g.card('1:l0').zone,'field');assert.equal(g.result,null);
 assert.equal(search(g,'unsupported').length,1);
 assert.throws(()=>g.legalActions(0),UnsupportedRule);
});
test('hands can contribute their own dynamic passive only during accusation',()=>{
 const g=seated(game());
 g.handlers.f0={passive:(g,x,q)=>q.stat==='voice'&&q.mode==='accuse'&&q.target.id===x&&g.card(x).zone==='hand'?4:0};
 assert.equal(g.voice('1:f0','normal'),2);
 assert.equal(g.voice('1:f0','accuse'),6);
 assert.equal(g.voice('1:f1','accuse'),2);
 field(g,1,'f0');
 assert.equal(g.voice('1:f0','accuse'),2);
});
test('next-attack lock survives source destruction through opposing turn only',()=>{
 const g=seated(game());field(g,0,'f0');field(g,1,'f0');field(g,0,'l0');field(g,1,'l0');g.card('0:l0').guard=2;
 g.lockAttack(1);g.destroy('0:f0');
 assert.equal(g.attackLocked(1),false);
 g.act({kind:'end'});assert.equal(g.attackLocked(1),true);assert.deepEqual(g.raidPlans(1),[]);
 g.act({kind:'end'});g.act({kind:'end'});assert.equal(g.attackLocked(1),false);
 assert.ok(g.raidPlans(1).length);
});
test('successful second ritual immediately wins and stops end-of-turn draw',()=>{
 const g=seated(game());field(g,0,'r0');field(g,0,'r1');g.complete('0:r0');
 const before=g.cardsIn(0,'deck').length;
 g.act({kind:'end',ritual:'0:r1'});
 assert.deepEqual(g.result,{winner:0,reason:'ritual-count'});
 assert.equal(g.cardsIn(0,'deck').length,before);
 assert.equal(g.turnNumber,1);
});
test('seed-controlled random and search before reshuffle expose their trace',()=>{
 const g=seated(game());
 assert.equal(g.randomPick(['0:f0','0:f1'],0),'0:f1');
 assert.equal(search(g,'random-choice').length,1);
 const before=g.trace.length;
 g.find(0,'0:l2',{to:'field'});
 assert.equal(g.card('0:l2').zone,'field');
 assert.deepEqual(g.trace.slice(before).map(e=>e.name),['search-reveal','zone','enter','shuffle']);
});
test('missing real handler is terminal unresolved with null result',()=>{
 const g=seated(game());
 delete g.handlers.f0;
 assert.throws(()=>g.act({kind:'play',id:'0:f0'}),err=>err instanceof UnsupportedRule&&err.context.printedId==='f0');
 assert.equal(g.result,null);assert.equal(g.card('0:f0').zone,'hand');
});
test('round-end draw takes the remaining card, and only checks empty deck at the next ritual opportunity',()=>{
 const q=seated(game());
 const [lastCard,...remove]=q.cardsIn(0,'deck');
 remove.forEach(c=>q.move(c.id,'discard'));
 q.act({kind:'end'});
 assert.equal(q.result,null);
 assert.equal(q.card(lastCard.id).zone,'hand');assert.equal(q.cardsIn(0,'deck').length,0);
 assert.equal(q.turn,1);
 assert.equal(search(q,'draw-shortfall').at(-1).requested,2);
 assert.equal(search(q,'draw-shortfall').at(-1).drawn,1);
 q.act({kind:'end'});assert.equal(q.turn,0);assert.equal(q.result,null);
 q.act({kind:'end'});assert.deepEqual(q.result,{winner:1,reason:'empty-deck-ritual-not-executed'});
});

test('guard target selected only after passing accusation; chooser may put guard first',()=>{
 const decisions=[];
 const g=seated(game({choose:q=>{
  decisions.push(q.label);
  if(q.label==='chant-or-guard')return ['guard'];
  if(q.label==='guard')return ['0:l0'];
  return neutral(q);
 }}));
 field(g,0,'l0');
 g.handlers.f0={guardValue:2,chant:(s,x)=>{assert.equal(s.card(x).guardTarget,'0:l0');}};
 g.card('0:f0').calamity=2;
 g.act({kind:'play',id:'0:f0'});
 assert.deepEqual(decisions,['accuse','chant-or-guard','guard']);
 assert.equal(g.guard('0:l0'),6);
 assert.ok(search(g,'guard').at(-1).seq<search(g,'trigger').at(-1).seq);
});
for(const kind of ['guard','deconstruct'])test('accused chant does not cancel normal-entry '+kind,()=>{
 const decisions=[],target=kind==='guard'?'0:l0':'0:r0';
 const g=seated(game({choose:q=>{
   decisions.push(q.label);
   if(q.label==='accuse')return ['1:f0'];
   if(q.label===kind)return [target];
   return neutral(q);
 }}));
 g.move(target,'field');
 g.handlers.f0={ [kind+'Value']:2, chant:()=>assert.fail('must not trigger') };
 g.card('0:f0').calamity=2;
 g.act({kind:'play',id:'0:f0'});
 assert.deepEqual(decisions,['accuse',kind]);
 assert.equal(g.card('0:f0')[kind+'Target'],target);
 assert.equal(g.card('1:f0').sin,true);
 assert.ok(search(g,'effect-nullified')[0].seq<search(g,kind)[0].seq);
 assert.equal(g.result,null);
});
test('conservation errors are engine bugs, not unresolved rules',()=>{
 const g=seated(game());
 g.actions=2;
 assert.throws(()=>g.invariant(),err=>err.name==='InvariantError'&&!(err instanceof UnsupportedRule));
});
