'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {Game,UnsupportedRule}=require('../duel/state.cjs');
const {catalogs,build,variants}=require('../duel/decks.cjs');
const {replay}=require('../duel/match.cjs');
const {coverage}=require('../duel/probe-gate.cjs');
const policy=require('../duel/gate-policy.cjs');
const handlers=Object.assign({},...['gate','fox-fixed','fox-followers','fox-sites-spells','crow','crow-prebuilt'].map(s=>require('../duel/'+s+'.cjs')));
const d=s=>'0:dor'+s,f=s=>'1:fox'+s,c=s=>'1:cro'+s;
function g(picks={},enemy='fox'){
 const game=new Game({decks:[catalogs.dor,catalogs[enemy]],handlers,shuffle:x=>x,random:()=>0,
  choose:x=>picks[x.label]?picks[x.label](x):x.options.slice(0,x.min)});
 game.mulligan(0);game.mulligan(1);
 for(const x of game.cardsIn(null,'hand',x=>x.type!=='ritual'))game.move(x.id,'deck');
 return game;
}
function to(g,zone,...ids){for(const id of ids)if(g.card(id).zone!==zone)g.move(id,zone);}
function at(g,kind,id){return g.trace.findLast(e=>e.name===kind&&(!id||e.id===id));}

test('dor01 increases only its own spell calamity and sacrifices a discard once per turn',()=>{
 const x=g();to(x,'field',d('01'),d('02'));to(x,'discard',d('19'));
 assert.equal(x.calamity(d('19')),2);assert.equal(x.calamity(d('07')),3);assert.equal(x.calamity(f('21')),3);
 x.quick(d('01'));assert.equal(x.card(d('19')).sacrificedTo,d('02'));assert.equal(x.actions,1);
 assert.throws(()=>x.quick(d('01')),/Quick action/);x.invariant();
});
test('dor02 six knowledge, and exact reductions from sacrifice and deconstruction',()=>{
 const x=g();to(x,'field',d('02'),d('05'),d('10'),d('14'),d('15'));to(x,'discard',d('19'));
 x.sacrifice(d('19'),d('02'));assert.equal(x.ritualReady(d('02')),true);
 x.destroy(d('02'));assert.equal(x.card(d('19')).zone,'discard');assert.equal(x.card(d('19')).sacrificedTo,null);
});
test('dor03 six alchemy; knowledge is not interchangeable without relief',()=>{
 const x=g();to(x,'field',d('03'),d('01'),d('07'),d('09'),d('17'),d('05'));assert.equal(x.ritualDeficit(d('03')),1);
 x.deconstructTo(d('05'),d('03'),1);assert.equal(x.ritualReady(d('03')),true);
});
test('dor04 both symbol requirements and library are independently required',()=>{
 const x=g();to(x,'field',d('04'),d('07'),d('09'),d('17'));
 for(const id of [d('19'),d('20'),d('21'),d('22'),d('23'),d('24'),d('08')])x.sacrifice(id,d('04'));
 assert.equal(x.ritualDeficit(d('04')),0);assert.equal(x.ritualReady(d('04')),false);
 to(x,'field',d('15'));assert.equal(x.ritualReady(d('04')),true);
});
test('dor05 normally starts deconstruction, leaves symbols, unlinks when sinful',()=>{
 const x=g({deconstruct:({options})=>options.slice(0,1)});to(x,'field',d('02'));to(x,'hand',d('05'));x.play(d('05'));
 assert.equal(x.card(d('05')).deconstructTarget,d('02'));assert.equal(x.symbols(0,'知識'),2);
 x.sin(d('05'));assert.equal(x.card(d('05')).deconstructTarget,null);assert.equal(x.symbols(0,'知識'),2);
});
test('dor06 deconstruction value shifts at third knowledge while linked',()=>{
 const x=g();to(x,'field',d('02'),d('06'),d('05'));
 x.deconstructTo(d('06'),d('02'),1);assert.equal(x.ritualDeficit(d('02')),3);
 to(x,'field',d('14'));assert.equal(x.ritualDeficit(d('02')),1);
 x.destroy(d('14'));assert.equal(x.ritualDeficit(d('02')),3);
});
test('dor07 choose ritual, then sacrifice exactly the two hidden top cards',()=>{
 const x=g({'gate-sacrifice-ritual':({options})=>{assert.deepEqual(options,[d('02')]);return options;}});
 to(x,'field',d('02'));to(x,'hand',d('07'));const top=x.cardsIn(0,'deck').slice(0,2).map(c=>c.id);
 x.play(d('07'));assert.deepEqual(x.cardsIn(0,'sacrifice').map(c=>c.id),top);
 assert.ok(at(x,'choice').seq<at(x,'sacrifice').seq);
});
test('dor07 sacrifices the last card, no ritual does nothing and exhaustion is not an immediate loss',()=>{
 const x=g();to(x,'field',d('02'));to(x,'hand',d('07'));to(x,'discard',...x.cardsIn(0,'deck').slice(1).map(c=>c.id));
 const top=x.cardsIn(0,'deck')[0].id;x.play(d('07'));
 assert.equal(x.card(top).sacrificedTo,d('02'));assert.equal(x.cardsIn(0,'deck').length,0);assert.equal(x.result,null);
 const y=g();to(y,'hand',d('07'));const size=y.cardsIn(0,'deck').length;
 y.play(d('07'));assert.equal(y.cardsIn(0,'deck').length,size);
});
test('dor08 can raid twice or accuse and enter without sin; normal support is not auto-activated on accusation',()=>{
 const x=g();to(x,'field',d('08'),d('05'),f('18'),f('17'));x.actions=2;
 assert.equal(x.sin(d('08')),false);x.attack(0,[d('08')],f('18'));x.attack(0,[d('08'),d('05')],f('17'));
 assert.equal(x.card(d('08')).sin,false);assert.equal(x.card(d('05')).sin,true);assert.equal(x.actions,0);
 const y=g({accuse:({options})=>options.slice(0,1)},'cro');
 to(y,'hand',d('08'),c('21'));to(y,'field',d('02'));y.turn=1;y.play(c('21'));
 assert.equal(y.card(c('21')).zone,'discard');assert.equal(y.card(d('08')).zone,'field');
 assert.equal(y.card(d('08')).sin,false);assert.equal(y.card(d('08')).deconstructTarget,null);
});
test('dor09 recovers a spell; an accusation does not suppress its own separate deconstruction',()=>{
 for(const cancel of [false,true]){
  const x=g({deconstruct:({options})=>options.slice(0,1),accuse:({options})=>options.slice(0,1)});
  to(x,'field',d('02'));to(x,'hand',d('09'));to(x,'discard',d('19'));
  if(cancel)to(x,'hand',f('06'));
  x.play(d('09'));
  assert.equal(x.card(d('19')).zone,cancel?'discard':'hand');assert.equal(x.card(d('09')).deconstructTarget,d('02'));
 }
});
test('dor10 only reactivates non-sinful compatible followers, once per library',()=>{
 const x=g({deconstruct:({options})=>options.slice(0,1),
 'gate-reactivate-deconstruct':({options})=>{assert.deepEqual(options,[d('05')]);return options;}});
 to(x,'field',d('02'),d('05'),d('06'),d('15'),d('16'));x.sin(d('06'));to(x,'hand',d('10'));x.play(d('10'));
 assert.equal(x.trace.filter(e=>e.name==='deconstruct').length,2);
});
test('dor11 restores every discarded ritual without spending actions for each',()=>{
 const x=g();to(x,'discard',d('02'),d('03'));to(x,'hand',d('11'));x.play(d('11'));
 assert.deepEqual(x.cardsIn(0,'field',c=>c.type==='ritual').map(c=>c.id),[d('02'),d('03')]);assert.equal(x.actions,0);
});
test('dor12 can discard a hand ritual, otherwise destroys one on field before Bell Tower',()=>{
 const a=g({'gate-discard-ritual':({options})=>options.slice(0,1)});to(a,'field',d('12'),d('02'));
 a.sin(d('12'));assert.equal(a.card(d('03')).zone,'discard');assert.equal(a.card(d('02')).zone,'field');
 const x=g({accuse:({options})=>options.slice(0,1)},'cro');
 to(x,'field',d('02'),c('17'));to(x,'hand',d('12'),c('21'));x.turn=1;x.play(c('21'));
 assert.equal(x.card(d('02')).zone,'discard');assert.equal(x.card(d('12')).zone,'discard');
 assert.ok(at(x,'destroy',d('02')).seq<at(x,'destroy',d('12')).seq);
});
test('dor13 attacks alone, never combines with free virtual strength, uses only attack bonus',()=>{
 const x=g();to(x,'field',d('05'),d('02'),d('13'),f('15'));
 x.deconstructTo(d('05'),d('02'),1);
 assert.equal(x.voice(d('13'),'attack'),5);assert.equal(x.voice(d('13'),'normal'),3);
 assert.ok(!x.raidPlans(0,{free:true,extraVoice:2}).some(p=>p.ids.includes(d('13'))));
 assert.throws(()=>x.attack(0,[d('13'),d('05')],f('15')),/solo/);
 x.attack(0,[d('13')],f('15'));assert.equal(x.card(f('15')).zone,'discard');
});
test('dor14 prevents enemy spell stardust at four taboo, not own and not the base',()=>{
 const x=g();to(x,'field',d('14'),d('01'),d('04'),d('06'),d('13'),f('05'),f('06'),f('07'));
 to(x,'hand',f('22'));x.turn=1;x.play(f('22'));
 assert.equal(at(x,'stardust-lock').met,false);assert.ok(at(x,'trigger',f('22')));
 assert.equal(x.passive('preventStardust',x.card(d('19')),0,'play'),0);
});
test('dor15 only reduces symbol costs at four knowledge',()=>{
 const x=g();to(x,'field',d('02'),d('15'),d('05'),d('10'));
 assert.equal(x.ritualDeficit(d('02')),1);x.destroy(d('10'));assert.equal(x.ritualDeficit(d('02')),3);
});
test('dor16 repeats discard sacrifice per two decay, then exact link invariant',()=>{
 const x=g();to(x,'field',d('02'),d('16'),d('08'),d('12'),d('13'));to(x,'discard',d('19'),d('20'),d('21'));
 x.locationAction(d('16'));assert.equal(x.cardsIn(0,'sacrifice').length,2);x.invariant();
});
test('dor17 moves own follower back and shuffles once per pair of alchemy symbols',()=>{
 const x=g();to(x,'field',d('17'),d('01'));to(x,'discard',d('08'));const n=x.trace.length;
 x.locationAction(d('17'));assert.equal(x.card(d('08')).zone,'deck');
 assert.equal(x.trace.slice(n).filter(e=>e.name==='shuffle').length,1);
});
test('dor18 first spell is free at four decay, second pays; next turn resets',()=>{
 const x=g({'gate-destroy':({options})=>options.slice(-1)});to(x,'field',d('18'),d('08'),d('12'),d('16'),f('18'));to(x,'hand',d('19'),d('20'));x.actions=0;
 assert.ok(x.legalActions(0).some(a=>a.id===d('19')));
 x.play(d('19'));assert.equal(x.actions,0);assert.ok(!x.legalActions(0).some(a=>a.id===d('20')));
 x.end();x.end();assert.equal(x.playCost(d('20')),0);
});
test('dor19 base destroys, stardust instead exiles eligible target',()=>{
 for(const star of [false,true]){
  const x=g({'gate-destroy':({options})=>options.slice(-1),'gate-exile':({options})=>options.slice(-1)});
  if(star)to(x,'field',d('05'),d('06'),d('07'));
  to(x,'field',f('18'));to(x,'hand',d('19'));x.play(d('19'));
  assert.equal(x.card(f('18')).zone,star?'exile':'discard');
 }
});
test('dor20 locks the opponents location and star locks rituals only for their next turn',()=>{
 const x=g();to(x,'field',d('05'),d('06'),d('07'),d('08'),d('09'),f('15'));to(x,'hand',d('20'));
 x.play(d('20'));assert.equal(x.locked(1,'ritual'),false);x.end();
 assert.equal(x.locked(1,'location'),true);assert.equal(x.locked(1,'ritual'),true);
 assert.throws(()=>x.locationAction(f('15')),/Invalid location/);
 x.end();x.end();assert.equal(x.locked(1,'location'),false);
});
test('dor21 removes an enemy ritual; exile needs taboo strictly above its calamity',()=>{
 for(const [more,zone] of [[true,'exile'],[false,'discard']]){
  const x=g();to(x,'field',d('06'),d('13'),d('05'),d('07'),d('04'),f('02'));
  if(more)to(x,'field',d('01'));to(x,'hand',d('21'));x.play(d('21'));assert.equal(x.card(f('02')).zone,zone);
 }
});
test('dor22 sacrificed field followers stop providing symbols; boost affects only ritual calamity',()=>{
 const x=g({'gate-sacrifice-followers':({options})=>options.slice(0,3)});
 to(x,'field',d('02'),d('05'),d('06'),d('07'),d('08'));to(x,'hand',d('22'));x.play(d('22'));
 assert.equal(x.cardsIn(0,'sacrifice').length,3);assert.equal(x.symbols(0,'知識'),1);
 assert.equal(x.calamity(d('02')),4);assert.equal(x.calamity(d('19')),1);
});
test('dor23 cycles chosen hand cards; star recovery cannot include source in limbo',()=>{
 const x=g({'gate-cycle-hand':({options})=>[options.find(v=>v===d('09'))],
 'gate-recover':({options})=>{assert.ok(!options.includes(d('23')));return [d('09')];}});
 to(x,'field',d('05'),d('06'),d('07'),d('08'));to(x,'hand',d('23'),d('09'));
 x.play(d('23'));assert.equal(x.card(d('23')).zone,'discard');assert.equal(x.card(d('09')).zone,'hand');
});
test('dor23 independently recovers with stardust after drawing as many cards as remain',()=>{
 for(const remaining of [0,1]){
  for(const star of [false,true]){
   const x=g({'gate-cycle-hand':()=>[d('09'),d('10')],
    'gate-recover':({options})=>{assert.ok(!options.includes(d('23')));return [d('09')];}});
   to(x,'field',d('05'),d('06'),d('07'),...(star?[d('08')]:[]));
   to(x,'hand',d('23'),d('09'),d('10'));
   for(const q of x.cardsIn(0,'deck'))if(!remaining||q.id!==d('11'))x.move(q.id,'discard');
   assert.equal(x.cardsIn(0,'deck').length,remaining);
   x.play(d('23'));
   assert.equal(x.cardsIn(0,'deck').length,0);
   assert.equal(x.card(d('11')).zone,remaining?'hand':'discard');
   assert.equal(x.card(d('09')).zone,star?'hand':'discard');
   assert.equal(x.card(d('10')).zone,'discard');assert.equal(x.card(d('23')).zone,'discard');
   const short=at(x,remaining?'draw-shortfall':'draw-empty');
   assert.ok(short);
   const extra=at(x,'stardust-extra',d('23'));
   if(star){assert.equal(extra.baseSucceeded,false);assert.ok(short.seq<extra.seq);}
   else assert.equal(extra,undefined);
   x.invariant();
  }
 }
});
test('dor24 may sacrifice itself from limbo, then counts alchemy and draws after placement',()=>{
 const x=g();to(x,'field',d('03'),d('07'),d('09'));to(x,'hand',d('24'));x.play(d('24'));
 assert.equal(x.card(d('24')).sacrificedTo,d('03'));assert.ok(at(x,'sacrifice',d('24')).seq<at(x,'draw').seq);x.invariant();
});
test('new Gate mixes are legal 12+8 and full seeded prebuilt and custom matches audit',()=>{
 for(const [key,deck] of Object.entries(variants).filter(([name])=>['gate-crow','gate-fox'].includes(name))){
  assert.equal(new Set(deck.map(c=>c.id)).size,24);
  assert.equal(deck.slice(4,16).every(c=>c.id.startsWith('dor')),true);
  assert.equal(deck.slice(16).every(c=>c.id.startsWith(key==='gate-fox'?'fox':'cro')),true);
 }
 assert.throws(()=>build('dor','fox',Array(12).fill('dor05'),[]));
 assert.equal(coverage().filter(c=>c.hooks.length).length,24);
 for(const challenger of ['gate','gate-fox','gate-crow']){
  const opts={challenger,opponent:'white-fox',pilot:policy};
  const a=replay(3856,true,opts);assert.notEqual(a.outcome,'unresolved');
  assert.equal(a.traceSha256,replay(3856,true,opts).traceSha256);
 }
});
