'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Game}=require('../duel/state.cjs');
const {catalogs,variants}=require('../duel/decks.cjs');
const {replay}=require('../duel/match.cjs');
const handlers=Object.assign({},...['kitchen','moth','asylum','gate','fox-fixed','fox-followers','fox-sites-spells','crow','crow-prebuilt'].map(s=>require('../duel/'+s+'.cjs')));
const k=s=>'0:kit'+s,f=s=>'1:fox'+s,c=s=>'1:cro'+s,m=s=>'1:mot'+s;
const first=({options})=>options.slice(0,1), last=({options})=>options.slice(-1);
function setup(picks={},enemy='fox'){
 const g=new Game({decks:[catalogs.kit,catalogs[enemy]],handlers,shuffle:x=>x,random:()=>0,
  choose:x=>picks[x.label]?picks[x.label](x):x.options.slice(0,x.min)});
 g.mulligan(0);g.mulligan(1);
 for(const q of g.cardsIn(null,'hand',q=>q.type!=='ritual'))g.move(q.id,'deck');
 return g;
}
function to(g,zone,...ids){for(const id of ids)if(g.card(id).zone!==zone)g.move(id,zone);}
const ev=(g,n,id)=>g.trace.findLast(x=>x.name===n&&(!id||x.id===id));
test('kit01 hand limit applies only at enemy end before draw and quick counts distinct symbols',()=>{
 const g=setup();to(g,'field',k('01'),k('05'));to(g,'hand',f('05'),f('06'),f('07'),f('08'));
 g.quick(k('01'));assert.equal(g.trace.filter(e=>e.name==='draw').at(-1).n,2); // Natural twice, taboo once.
 assert.equal(g.card(k('05')).zone,'discard');
 g.turn=1;g.end();assert.equal(g.cardsIn(1,'hand').length,7);assert.equal(ev(g,'choice').selected.length,3);
});
test('kit02 requires both printed symbols and nothing else',()=>{
 const g=setup();to(g,'field',k('02'),k('06'),k('08'),k('09'));
 assert.equal(g.ritualReady(k('02')),true);g.destroy(k('09'));assert.equal(g.ritualReady(k('02')),false);
});
test('kit03 counts only own discard cards, including rituals and spells',()=>{
 const g=setup();to(g,'field',k('03'));
 to(g,'discard',k('02'),k('04'),k('05'),k('06'),k('07'),k('08'),k('19'),k('22'),f('05'));
 assert.equal(g.ritualReady(k('03')),false);to(g,'discard',k('23'));assert.equal(g.ritualReady(k('03')),true);
});
test('kit04 only becomes ready once rival has no cards in deck and four nature',()=>{
 const g=setup();to(g,'field',k('01'),k('04'),k('05'));
 assert.equal(g.ritualReady(k('04')),false);
 to(g,'discard',...g.cardsIn(1,'deck').map(q=>q.id));assert.equal(g.ritualReady(k('04')),true);
});
test('kit05 offering cannot accuse or raid, normal attacks may target it, destruction gives opponent draw',()=>{
 const g=setup({accuse:first});to(g,'field',k('05'),f('06'));to(g,'hand',k('06'),f('21'));
 g.turn=1;g.play(f('21'));assert.ok(!ev(g,'choice').options.includes(k('06')));
 assert.ok(g.raidPlans(1,{free:true,extraVoice:4}).some(a=>a.target===k('05')));
 g.attack(1,[],k('05'),{free:true,extraVoice:4});assert.equal(ev(g,'draw').seat,1);
 assert.equal(g.card(k('05')).zone,'discard');
 const h=setup();to(h,'field',k('05'),f('06'));h.sin(k('05'));h.turn=1;
 assert.ok(!h.raidPlans(1).some(a=>a.target===k('05')));
 assert.equal(h.eligibleAttackers(0).includes(k('05')),false);
});
test('kit06 loss forces only its controller to discard a hand card',()=>{
 const g=setup({'kitchen-discard':last});to(g,'field',k('06'));to(g,'hand',k('10'),f('05'));
 g.destroy(k('06'));assert.equal(g.card(k('10')).zone,'discard');assert.equal(g.card(f('05')).zone,'hand');
});
test('kit07 destruction chains into destruction of one own follower only',()=>{
 const g=setup();to(g,'field',k('07'),k('05'),f('05'));g.destroy(k('07'));
 assert.equal(g.card(k('05')).zone,'discard');assert.equal(g.card(f('05')).zone,'field');
 assert.ok(ev(g,'destroy',k('07')).seq<ev(g,'destroy',k('05')).seq);
});
test('kit08 offers a ritual discard, otherwise destroys own ritual',()=>{
 for(const [pick,zone] of [[first,'field'],[()=>[],'discard']]){
  const g=setup({'kitchen-discard-ritual':pick});to(g,'field',k('08'),k('03'));g.destroy(k('08'));
  assert.equal(g.card(k('03')).zone,zone);
 }
});
test('kit09 excludes itself from exile choices and shuffles only after exiling something else',()=>{
 const g=setup();to(g,'field',k('09'));to(g,'discard',k('11'));g.destroy(k('09'));
 assert.equal(g.card(k('09')).zone,'deck');assert.equal(g.card(k('11')).zone,'exile');
 assert.ok(ev(g,'exile',k('11')).seq<ev(g,'zone',k('09')).seq);
 const h=setup();to(h,'field',k('09'));h.destroy(k('09'));assert.equal(h.card(k('09')).zone,'discard');
});
test('kit10 can search discard, then places rather than chanting or deploying support',()=>{
 const g=setup({'kitchen-search-zone':()=>['discard'],'kitchen-search-follower':first});
 to(g,'field',k('06'));to(g,'discard',k('11'));to(g,'hand',k('10'));g.play(k('10'));
 assert.equal(g.card(k('11')).zone,'field');assert.equal(g.trace.filter(e=>e.name==='counter-window').length,1);
});
test('kit11 simultaneous draws can continue on the nonempty side',()=>{
 const g=setup();to(g,'discard',...g.cardsIn(1,'deck').map(q=>q.id));to(g,'field',k('09'));to(g,'hand',k('11'));
 const n=g.cardsIn(0,'deck').length;g.play(k('11'));
 assert.equal(g.cardsIn(0,'deck').length,n-1);assert.ok(ev(g,'draw-empty'));assert.equal(g.result,null);
});
test('kit12 returns only a follower to deck per own graveyard',()=>{
 const g=setup();to(g,'field',k('19'));to(g,'discard',k('05'),k('22'));to(g,'hand',k('12'));g.play(k('12'));
 assert.equal(g.card(k('05')).zone,'deck');assert.equal(g.card(k('22')).zone,'discard');assert.ok(ev(g,'shuffle'));
});
test('kit13 uses ash count and normal rather than attacking voice',()=>{
 const g=setup({'kitchen-destroy':({options})=>options.filter(id=>id===f('14'))});
 to(g,'field',k('07'),f('06'),f('14'));g.mod(f('14'),'attackVoice',5);to(g,'hand',k('13'));g.play(k('13'));
 assert.equal(g.card(f('14')).zone,'discard');assert.equal(g.card(f('06')).zone,'field');
});
test('kit14 locks the enemy normal ritual window for their next turn only',()=>{
 const g=setup();to(g,'hand',k('14'));g.play(k('14'));
 assert.equal(g.locked(1,'ritual'),false);g.end();assert.equal(g.locked(1,'ritual'),true);
 g.end();g.end();assert.equal(g.locked(1,'ritual'),false);
});
test('kit15 returns an accused follower, or destroys it instead at five taboo',()=>{
 for(const [boost,zone] of [[false,'hand'],[true,'discard']]){
  const g=setup({accuse:first});if(boost)to(g,'field',k('09'),k('08'),k('07'),k('05'));
  to(g,'hand',k('15'),f('07'));g.turn=1;g.play(f('07'));
  assert.equal(g.card(f('07')).zone,zone);assert.equal(g.card(k('15')).sin,true);
 }
});
test('kit16 manager processes own graveyard and ritual departures on own turn only',()=>{
 const g=setup();to(g,'field',k('16'),k('18'),k('02'));g.destroy(k('18'));
 assert.ok(ev(g,'draw').seat===1);g.destroy(k('02'));assert.ok(ev(g,'discard').owner===1);
 const h=setup();to(h,'field',k('16'),k('18'));h.turn=1;
 const i=h.trace.length;h.destroy(k('18'));assert.ok(!h.trace.slice(i).some(e=>e.name==='draw'));
});
test('kit17 finishes Meatball destruction and shuffle before it rescues from discard',()=>{
 const g=setup({'kitchen-destroy':first});
 to(g,'field',k('17'),k('09'));to(g,'discard',k('05'),k('06'));
 g.locationAction(k('17'));
 assert.equal(g.card(k('09')).zone,'deck');assert.equal(g.card(k('05')).zone,'exile');
 assert.equal(g.card(k('06')).zone,'hand');assert.ok(ev(g,'shuffle').seq<ev(g,'zone',k('06')).seq);
});
test('kit18 oven can directly complete a ritual that does not yet satisfy printed conditions',()=>{
 const g=setup();to(g,'field',k('18'),k('06'),k('16'),k('07'),k('13'),k('02'));
 // Select ordinary followers plus the already-sinful offering, avoiding its destroyed side-effect.
 g.sin(k('07'));assert.equal(g.ritualReady(k('02')),false);
 g.locationAction(k('18'));
 assert.equal(g.card(k('02')).zone,'score');assert.equal(g.card(k('18')).zone,'discard');
});
test('kit18 has no partial payment when only two followers are available despite four Ash',()=>{
 const g=setup();to(g,'field',k('18'),k('07'),k('13'),k('02'));
 assert.equal(g.symbols(0,'灰燼'),4);
 g.locationAction(k('18'));
 assert.equal(g.card(k('07')).zone,'field');assert.equal(g.card(k('13')).zone,'field');
 assert.equal(g.card(k('02')).zone,'field');assert.equal(g.card(k('18')).zone,'field');
 assert.ok(!ev(g,'destroy'));assert.ok(!ev(g,'ritual-complete'));assert.equal(g.result,null);
});
test('kit18 keeps three paid destructions when no field ritual can be completed',()=>{
 const g=setup();to(g,'field',k('18'),k('06'),k('13'),k('07'));g.sin(k('07'));
 assert.equal(g.symbols(0,'灰燼'),4);
 g.locationAction(k('18'));
 assert.deepEqual(g.trace.filter(e=>e.name==='destroy').map(e=>e.id),[k('06'),k('13'),k('07')]);
 assert.equal(g.card(k('18')).zone,'field');assert.ok(!ev(g,'ritual-complete'));assert.equal(g.result,null);
});
test('kit19 cabinet operates before the accusation window even if execution is countered',()=>{
 const g=setup({accuse:first});to(g,'field',k('19'),k('02'),k('06'),k('08'),k('09'));to(g,'discard',k('21'));to(g,'hand',f('06'));
 g.end(k('02'));assert.equal(g.card(k('21')).zone,'plot');assert.equal(g.card(k('02')).zone,'field');
 assert.ok(ev(g,'zone',k('21')).seq<ev(g,'counter-window',k('02')).seq);
});
test('kit19 completion and kit16 departure may be ordered by the acting player (FAQ 5)',()=>{
 for(const managerFirst of [true,false]){
  const g=setup({'simultaneous-fieldLeft+ritualCompleted':({options})=>[...options].sort((a,b)=>Number(a.endsWith(managerFirst?'19':'16'))-Number(b.endsWith(managerFirst?'19':'16')))});
  to(g,'field',k('16'),k('19'),k('02'));to(g,'hand',f('05'));g.complete(k('02'));
  const turnEndEffects=g.trace.slice(g.trace.findLastIndex(e=>e.name==='ritual-complete')).filter(e=>['draw','discard'].includes(e.name));
  assert.deepEqual(turnEndEffects.map(x=>x.name),managerFirst?['discard','draw']:['draw','discard']);
 }
});
test('kit20 puts ordinary destroyed followers in intrigue; Meatball can move to deck before conveyor',()=>{
 const g=setup();to(g,'field',k('20'),k('05'),k('09'));to(g,'discard',k('11'));
 g.destroy(k('09'));assert.equal(g.card(k('09')).zone,'deck');
 assert.ok(!g.trace.some(e=>e.name==='zone'&&e.id===k('09')&&['discard','plot'].includes(e.to)));
 g.destroy(k('05'));assert.equal(g.card(k('05')).zone,'plot');assert.equal(ev(g,'draw').seat,1);
});
test('kit21 stardust scores rival ritual then exiles deck top if game is still running',()=>{
 const g=setup();to(g,'field',k('05'),k('06'),k('07'),f('02'));to(g,'hand',k('21'));
 g.play(k('21'));assert.equal(g.card(f('02')).zone,'score');assert.equal(g.cardsIn(1,'exile').length,1);
 assert.ok(ev(g,'ritual-complete',f('02')).seq<ev(g,'exile').seq);
 const h=setup();to(h,'field',k('05'),k('06'),k('07'),f('02'));to(h,'score',f('03'));to(h,'hand',k('21'));
 h.play(k('21'));assert.equal(h.result.winner,1);assert.equal(h.cardsIn(1,'exile').length,0);
});
test('kit22 stardust is optional replacement chosen after accusation',()=>{
 const g=setup({'kitchen-appetizer-mode':()=>['discard']});to(g,'field',k('05'),k('06'),k('07'),k('08'));to(g,'hand',k('22'));
 const before=g.cardsIn(1,'deck').length;g.play(k('22'));
 assert.equal(g.cardsIn(1,'deck').length,before);
 assert.equal(g.trace.filter(e=>e.name==='discard'&&e.owner===1).length,2);
 assert.ok(ev(g,'counter-window',k('22')).seq<g.trace.find(e=>e.label==='kitchen-appetizer-mode').seq);
});
test('kit23 exact ready ritual only, same spell window includes ash-boosted calamity',()=>{
 const g=setup();to(g,'field',k('03'),k('06'),k('07'),k('13'),k('16'),k('20'));
 to(g,'discard',...g.cardsIn(0,'deck').filter(c=>c.id!==k('23')).slice(0,9).map(c=>c.id));
 to(g,'hand',k('23'));g.play(k('23'));assert.equal(g.card(k('03')).zone,'score');
 assert.equal(ev(g,'counter-window',k('23')).doom,5);
});
test('kit24 counts destroyed rituals from its own base result and discards that many when starred',()=>{
 const g=setup();to(g,'field',k('05'),k('06'),k('07'),k('08'),k('02'),f('02'));to(g,'hand',k('24'));
 g.play(k('24'));assert.equal(g.card(k('02')).zone,'discard');assert.equal(g.card(f('02')).zone,'discard');
 assert.equal(g.trace.filter(e=>e.name==='discard'&&e.owner===1).length,2);
});
test('new Kitchen mixes obey construction and repeatable terminal trace',()=>{
 for(const key of ['kitchen-moth','kitchen-crow','moth-kitchen']){
  assert.equal(new Set(variants[key].map(c=>c.id)).size,24);
  assert.equal(variants[key].slice(0,4).filter(c=>c.type==='儀式').length,3);
 }
 const options={opponent:'white-fox',challenger:'kitchen'};
 const g=replay(4006,true,options);
 assert.equal(g.traceSha256,replay(4006,true,options).traceSha256);
});

test('Kitchen FAQ: sinful offering cannot be raided normally but can be a Holy War target',()=>{
 const g=setup({},'mot'), attacker='1:mot05';
 to(g,'field',k('05'),attacker,'1:mot19');
 g.sin(k('05'));g.turn=1;
 assert.equal(g.attackTargetAllowed(1,k('05'),false),false);
 assert.equal(g.attackTargetAllowed(1,k('05'),true),true);
 assert.ok(g.raidPlans(1).some(a=>a.target===k('05')&&a.holyWar));
 assert.equal(g.raidPlans(1).some(a=>a.target===k('05')&&!a.holyWar),false);
 const n=g.cardsIn(1,'deck').length;
 g.attack(1,[attacker],k('05'),{holyWar:true});
 assert.equal(g.card(k('05')).zone,'discard');
 assert.equal(g.cardsIn(1,'deck').length,n); // Its own card abilities were disabled by sin.
});

test('oven does not count a selected follower destroyed by salt; unrelated selected destruction still resolves',()=>{
 const g=setup({'kitchen-oven-three':()=>[k('07'),k('06'),k('13')],
  'kitchen-destroy':({options})=>options.filter(id=>id===k('06'))});
 to(g,'field',k('18'),k('07'),k('06'),k('13'),k('16'),k('02'));
 g.locationAction(k('18'));
 assert.deepEqual(g.trace.filter(e=>e.name==='destroy').map(e=>e.id),[k('07'),k('06'),k('13')]);
 assert.equal(ev(g,'oven-incomplete').directlyDestroyed,2);
 assert.equal(g.card(k('02')).zone,'field');assert.equal(g.card(k('18')).zone,'field');
});
test('oven completes the ritual when the same selected targets put rock salt last',()=>{
 const g=setup({'kitchen-oven-three':()=>[k('06'),k('13'),k('07')],'kitchen-destroy':first});
 to(g,'field',k('18'),k('07'),k('06'),k('13'),k('16'),k('02'));
 g.locationAction(k('18'));
 assert.deepEqual(g.trace.filter(e=>e.name==='destroy').map(e=>e.id),[k('06'),k('13'),k('07'),k('16'),k('18')]);
 assert.equal(ev(g,'oven-incomplete'),undefined);
 assert.equal(g.card(k('02')).zone,'score');assert.equal(g.card(k('18')).zone,'discard');
});

test('kit01 fast draw of two takes the final card but does not end the game',()=>{
 const g=setup({'kitchen-draw-player':()=>['enemy']});
 to(g,'field',k('01'),k('06'));to(g,'discard',...g.cardsIn(1,'deck').slice(1).map(c=>c.id));
 const [last]=g.cardsIn(1,'deck');g.quick(k('01'));
 assert.equal(g.card(last.id).zone,'hand');
 assert.equal(ev(g,'draw-shortfall').requested,2);assert.equal(ev(g,'draw-shortfall').drawn,1);
 assert.equal(g.result,null);
});

test('kit22 both base and optional stardust draw take the final card; discard mode remains separate',()=>{
 for(const enhanced of [false,true]){
  const g=setup({'kitchen-appetizer-mode':()=>['draw']});
  if(enhanced)to(g,'field',k('05'),k('06'),k('07'),k('08'));
  to(g,'hand',k('22'));to(g,'discard',...g.cardsIn(1,'deck').slice(1).map(c=>c.id));
  const [last]=g.cardsIn(1,'deck');g.play(k('22'));
  assert.equal(g.card(last.id).zone,'hand');assert.equal(ev(g,'stardust-lock',k('22')).met,enhanced);
  assert.equal(ev(g,'draw-shortfall').drawn,1);assert.equal(g.result,null);
 }
});

test('salt-last pilot reorders the same selected targets without selecting replacements',()=>{
 const p=require('../duel/kitchen-oven-ablation.cjs');
 const base=require('../duel/kitchen-policy.cjs');
 const g=setup();to(g,'field',k('07'),k('06'),k('08'),k('13'));
 const q={game:g,seat:0,label:'kitchen-oven-three',options:[k('07'),k('06'),k('08'),k('13')],min:3,max:3};
 const originally=base.pick(q),ordered=p.saltLast(q);
 assert.deepEqual([...ordered].sort(),[...originally].sort());assert.equal(ordered.at(-1),k('07'));
});
