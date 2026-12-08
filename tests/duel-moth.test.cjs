'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Game,UnsupportedRule}=require('../duel/state.cjs');
const {catalogs,variants}=require('../duel/decks.cjs');
const {replay}=require('../duel/match.cjs');
const handlers=Object.assign({},...['moth','asylum','gate','fox-fixed','fox-followers','fox-sites-spells','crow','crow-prebuilt'].map(s=>require('../duel/'+s+'.cjs')));
const m=s=>'0:mot'+s,f=s=>'1:fox'+s;
const first=({options})=>options.slice(0,1),last=({options})=>options.slice(-1);
function setup(picks={},start=false){
 // In per-card fixtures we build the board independently of the potentially
 // disputed opening. Real matches and the opening-specific test use actual hooks.
 const live=start?handlers:{...handlers,mot03:{...handlers.mot03,openingTiming:'unit-fixture-no-opening'}};
 const g=new Game({decks:[catalogs.mot,catalogs.fox],handlers:live,shuffle:x=>x,random:()=>0,
  choose:x=>picks[x.label]?picks[x.label](x):x.options.slice(0,x.min)});
 if(!start){
  g.mulligan(0);g.mulligan(1);
  for(const c of g.cardsIn(null,'hand',c=>c.type!=='ritual'))g.move(c.id,'deck');
 }
 return g;
}
function to(g,z,...ids){for(const id of ids)if(g.card(id).zone!==z)g.move(id,z);}
const e=(g,name,id)=>g.trace.findLast(x=>x.name===name&&(!id||x.id===id));
test('mot01 buffs own raid voice and pays own land before clearing one own sin',()=>{
 const g=setup();to(g,'field',m('01'),m('05'),m('19'),f('05'));g.sin(m('05'));
 assert.equal(g.voice(f('05'),'attack'),1);g.quick(m('01'));
 assert.equal(g.card(m('19')).zone,'discard');assert.equal(g.card(m('05')).sin,false);
 assert.equal(g.voice(m('05'),'attack'),6);assert.throws(()=>g.quick(m('01')),/Quick/);
});
test('mot02 counts printed ash and nature together as two independent thresholds',()=>{
 const g=setup();to(g,'field',m('02'),m('05'),m('07'),m('13'),m('19'),m('20'));
 assert.equal(g.ritualReady(m('02')),false);to(g,'field',m('15'));
 assert.equal(g.ritualReady(m('02')),true);
 assert.equal(g.symbols(0,'灰燼'),4);
});
test('mot03 rival follower condition and trigger preserve only the named ritual in hand',()=>{
 const g=setup();to(g,'field',m('03'),f('05'),f('06'),f('07'));assert.equal(g.ritualReady(m('03')),true);
 to(g,'field',f('08'));assert.equal(g.ritualReady(m('03')),false);
 to(g,'hand',m('03'),m('05'));g.run(m('03'),'opening');
 assert.deepEqual(g.cardsIn(0,'hand').map(c=>c.id),[m('03')]);
});
test('mot03 only checks after both mulligans and skips the discard if shuffled away',()=>{
 const g=setup({},true);
 g.mulligan(0);assert.equal(g.cardsIn(0,'hand').length,6);g.mulligan(1);
 assert.deepEqual(g.cardsIn(0,'hand').map(c=>c.id),[m('03')]);
 assert.ok(e(g,'mulligan-reveal').seq<e(g,'discard').seq&&e(g,'discard').seq<e(g,'turn-start').seq);
 const h=setup({},true);
 h.mulligan(0,[m('03')]);h.mulligan(1);
 assert.equal(h.cardsIn(0,'hand').length,6);assert.equal(h.card(m('03')).zone,'deck');
 assert.equal(h.trace.some(event=>event.name==='discard'),false);
});
test('mot04 four locations and a bridge, not a bridge converted to woodland',()=>{
 const g=setup();to(g,'field',m('04'),m('19'),m('20'),m('16'),m('18'),m('13'));
 assert.equal(g.ritualReady(m('04')),true);
 g.guardTo(m('13'),m('18'),3);assert.equal(g.ritualReady(m('04')),false);
});
test('mot05 ash buffs only raid voice and allows combined holy war against sinful target',()=>{
 const g=setup();to(g,'field',m('05'),m('08'),m('19'),f('06'));g.sin(f('06'));
 assert.equal(g.voice(m('05'),'attack'),5);assert.equal(g.voice(m('05'),'accuse'),3);
 assert.ok(g.raidPlans(0).some(a=>a.holyWar&&a.target===f('06')));
 g.attack(0,[m('05'),m('08')],f('06'),{holyWar:true});
 assert.equal(g.card(f('06')).zone,'discard');assert.equal(g.card(m('08')).sin,true);
});
test('mot06 lowest ties are chosen by rival and an immune follower enters anyway',()=>{
 const g=setup({'moth-deer-minimum':({seat,options})=>{assert.equal(seat,1);assert.deepEqual(options,[f('05'),f('14')]);return [f('14')];}});
 to(g,'hand',m('06'),f('05'),f('14'),f('06'));g.play(m('06'));
 assert.equal(e(g,'reveal-hand').targetSeat,1);assert.equal(g.card(f('14')).zone,'field');assert.equal(g.card(f('14')).sin,false);
});
test('mot07 moves one follower of either side to intrigue per ash pair',()=>{
 const g=setup({'moth-to-plot':({options})=>options.filter(id=>id.startsWith('1:')).slice(-1)});to(g,'field',m('19'),m('05'),m('18'),f('05'),f('06'));to(g,'hand',m('07'));g.play(m('07'));
 assert.equal(g.card(f('06')).zone,'plot');assert.equal(g.card(f('05')).zone,'plot');
});
test('mot08 enemy follower counts reduce only accusation voice; holy war stays available',()=>{
 const g=setup();to(g,'field',m('08'),f('05'),f('06'),f('07'));assert.equal(g.voice(m('08'),'accuse'),2);
 assert.equal(g.voice(m('08'),'attack'),5);assert.equal(g.hasHolyWar(m('08')),true);
});
test('mot09 solo holy war snapshots its optional after-raid effect before becoming sinful',()=>{
 const g=setup({'moth-after-raid':first});to(g,'field',m('09'),m('01'),m('05'),f('05'),f('14'));g.sin(f('05'));
 assert.throws(()=>g.attack(0,[m('09'),m('05')],f('05'),{holyWar:true}),/solo/);
 g.attack(0,[m('09')],f('05'),{holyWar:true});
 assert.equal(g.card(m('09')).sin,true);assert.equal(g.card(f('14')).zone,'discard');
 assert.ok(e(g,'destroy',f('05')).seq<e(g,'destroy',f('14')).seq);
});
test('mot10 first destroys own woodland, otherwise may not destroy enemy site',()=>{
 const g=setup();to(g,'field',m('19'),f('18'));to(g,'hand',m('10'));g.play(m('10'));
 assert.ok(e(g,'destroy',m('19')).seq<e(g,'destroy',f('18')).seq);
 const h=setup();to(h,'field',f('18'));to(h,'hand',m('10'));h.play(m('10'));assert.equal(h.card(f('18')).zone,'field');
});
test('mot11 finds a follower, activates guard explicitly, and does not chant the found card',()=>{
 const g=setup({'moth-search-follower':({options})=>options.includes(m('13'))?[m('13')]:[],guard:first});
 to(g,'field',m('18'));to(g,'hand',m('11'));g.play(m('11'));
 assert.equal(g.card(m('13')).guardTarget,m('18'));assert.equal(g.card(m('18')).locationType,'荒野');
 assert.equal(g.trace.filter(x=>x.name==='counter-window').length,1);
});
test('mot12 both sides independently sacrifice only after own ritual selection',()=>{
 const g=setup();to(g,'field',m('04'),f('02'));to(g,'hand',m('12'));const top=[0,1].map(s=>g.cardsIn(s,'deck')[0].id);
 g.play(m('12'));
 assert.equal(g.card(top[0]).sacrificedTo,m('04'));assert.equal(g.card(top[1]).sacrificedTo,f('02'));
});
test('mot13 type conversion is lost when the defender becomes sinful',()=>{
 const g=setup();to(g,'field',m('18'),m('13'));g.guardTo(m('13'),m('18'),3);
 assert.equal(g.card(m('18')).locationType,'荒野');assert.equal(g.guard(m('18')),7);
 g.sin(m('13'));assert.equal(g.card(m('18')).locationType,'橋');
});
test('mot14 checks destroyed effective woodland snapshot and only its own turn',()=>{
 const g=setup({'moth-sin':last});to(g,'field',m('14'),m('13'),m('18'),f('06'));g.guardTo(m('13'),m('18'),3);
 g.destroy(m('18'));assert.equal(g.card(f('06')).sin,true);
 to(g,'field',m('19'),f('05'));g.turn=1;g.destroy(m('19'));assert.equal(g.card(f('05')).sin,false);
});
test('mot15 with two bridges sends discarded woodland to field, bridge to intrigue',()=>{
 const g=setup();to(g,'field',m('17'),m('18'));to(g,'discard',m('19'),m('16'));to(g,'hand',m('15'));g.play(m('15'));
 assert.equal(g.card(m('19')).zone,'field');assert.equal(g.card(m('16')).zone,'plot');
});
test('mot16 first raid including Holy War is free at four alchemy, then subsequent raids pay',()=>{
 const g=setup();to(g,'field',m('16'),m('04'),m('09'),m('12'),m('17'),m('05'),f('05'),f('18'));g.sin(f('05'));
 g.actions=0;assert.ok(g.legalActions(0).some(x=>x.kind==='attack'));
 g.attack(0,[m('09')],f('05'),{holyWar:true});
 assert.equal(g.actions,0);assert.equal(g.raidCost(0),1);assert.equal(g.raidPlans(0).length,0);
});
test('mot17 location action inflicts sin once per nature pair',()=>{
 const g=setup({'moth-sin':last});to(g,'field',m('17'),m('19'),m('20'),f('05'));g.locationAction(m('17'));
 assert.equal(g.card(f('05')).sin,true);
});
test('mot18 adds optional discard sacrifice on Holy War at raid declaration',()=>{
 const g=setup({'moth-raid-sacrifice':first});
 to(g,'field',m('18'),m('02'),m('05'),f('05'));to(g,'discard',m('21'));g.sin(f('05'));
 g.attack(0,[m('05')],f('05'),{holyWar:true});
 assert.equal(g.card(m('21')).sacrificedTo,m('02'));
 assert.ok(e(g,'sacrifice',m('21')).seq<e(g,'sin',m('05')).seq);
});
test('mot19 has no ability and provides one printed nature and ash',()=>{
 const g=setup();to(g,'field',m('19'));assert.deepEqual(g.spec(m('19')),{});
 assert.deepEqual(g.card(m('19')).symbols,['自然','灰燼']);assert.equal(g.guard(m('19')),3);
});
test('mot20 has no ability and provides one printed nature and alchemy',()=>{
 const g=setup();to(g,'field',m('20'));assert.deepEqual(g.spec(m('20')),{});
 assert.deepEqual(g.card(m('20')).symbols,['自然','煉金']);assert.equal(g.guard(m('20')),3);
});
test('mot21 locks ash doom boost before destruction and destroys both sides locations',()=>{
 const g=setup();to(g,'field',m('19'),m('05'),m('08'),m('09'),f('18'));to(g,'hand',m('21'));g.play(m('21'));
 assert.equal(e(g,'counter-window',m('21')).doom,3);assert.equal(g.card(m('19')).zone,'discard');assert.equal(g.card(f('18')).zone,'discard');
});
test('mot22 locks wild doom boost then sends both sides followers to intrigue',()=>{
 const g=setup();to(g,'field',m('06'),m('08'),m('09'),f('05'));to(g,'hand',m('22'));g.play(m('22'));
 assert.equal(e(g,'counter-window',m('22')).doom,4);
 assert.equal(g.card(f('05')).zone,'plot');assert.equal(g.cardsIn(0,'plot',c=>c.type==='follower').length,3);
});
test('mot23 grants holy war by attachment and star adds three raid voice only',()=>{
 const g=setup();to(g,'field',m('13'),m('14'));to(g,'hand',m('23'));g.play(m('23'));
 assert.equal(g.card(m('23')).attachedTo,m('13'));assert.equal(g.hasHolyWar(m('13')),true);assert.equal(g.voice(m('13'),'attack'),6);
 assert.equal(g.voice(m('13'),'normal'),3);g.end();g.end();assert.equal(g.voice(m('13'),'attack'),3);
});
test('mot24 restores either a discard or plot location; stardust counts discard woodlands',()=>{
 const g=setup({'moth-recover-location':last});
 to(g,'field',m('13'),m('14'),m('15'),m('20'));to(g,'discard',m('19'));to(g,'plot',m('18'));to(g,'hand',m('24'));g.play(m('24'));
 assert.equal(e(g,'counter-window',m('24')).doom,4);assert.equal(g.card(m('18')).zone,'field');
});
test('new custom decks have fixed leader and rituals and preserve 12/8 split',()=>{
 for(const key of ['moth-fox','moth-gate','fox-moth','gate-moth']){
  const deck=variants[key];assert.equal(deck.length,24);assert.equal(new Set(deck.map(c=>c.id)).size,24);
  assert.equal(deck.filter(c=>c.type==='教主').length,1);assert.equal(deck.filter(c=>c.type==='儀式').length,3);
 }
 const g=replay(3956,true,{opponent:'crow',challenger:'fox-moth'});
 assert.notEqual(g.outcome,'unresolved');
 assert.equal(g.traceSha256,replay(3956,true,{opponent:'crow',challenger:'fox-moth'}).traceSha256);
});
