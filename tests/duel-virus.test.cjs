'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Game}=require('../duel/state.cjs');
const {catalogs,variants,build}=require('../duel/decks.cjs');
const {replay}=require('../duel/match.cjs');
const handlers=Object.assign({},...['virus','kitchen','moth','asylum','gate','fox-fixed','fox-followers','fox-sites-spells','crow','crow-prebuilt'].map(s=>require('../duel/'+s+'.cjs')));
const v=n=>'0:vir'+n,f=n=>'1:fox'+n;
const field=(g,...ids)=>ids.forEach(id=>g.move(id,'field'));
const hand=(g,...ids)=>ids.forEach(id=>g.move(id,'hand'));
const bin=(g,...ids)=>ids.forEach(id=>g.move(id,'discard'));
const event=(g,name,id)=>g.trace.findLast(e=>e.name===name&&(!id||e.id===id));
const one=({options})=>options.slice(0,1);
const picked=id=>({options})=>options.includes(id)?[id]:[];
function setup(picks={},left=catalogs.vir,right=catalogs.fox){
 const g=new Game({decks:[left,right],handlers,shuffle:x=>x,random:()=>0,choose:x=>picks[x.label]?picks[x.label](x):x.options.slice(0,x.min)});
 g.mulligan(0);g.mulligan(1);for(const c of g.cardsIn(null,'hand',q=>q.type!=='ritual'))g.move(c.id,'deck');return g;
}
function bind(g,id,host){g.move(id,'limbo');g.attach(id,host);}
test('vir01 lowers only attached opposing field followers and seizes at zero or less once per turn',()=>{
 const g=setup();
 field(g,v('01'),f('05'),f('09'),v('11'));bind(g,v('19'),f('05'));bind(g,v('20'),v('11'));
 assert.equal(g.voice(f('05')),g.card(f('05')).volume-3);assert.equal(g.voice(f('09')),g.card(f('09')).volume);
 assert.equal(g.voice(v('11')),0);if(g.voice(f('05'))>0)g.mod(f('05'),'voice',-1);
 assert.ok(g.legalActions(0).some(x=>x.kind==='quick'&&x.id===v('01')));g.quick(v('01'));
 assert.equal(g.card(f('05')).owner,0);assert.equal(g.voice(f('05')),g.card(f('05')).volume-2-(g.modifiers.length?1:0));
 assert.throws(()=>g.quick(v('01')),/unavailable/);
});
test('vir01 detaches a seized guard before transfer, but its attached spell stays with the host',()=>{
 const g=setup({'virus-seize':picked(f('14'))});field(g,v('01'),f('14'),f('17'));
 g.guardTo(f('14'),f('17'),1);bind(g,v('19'),f('14'));
 assert.equal(g.guard(f('17')),g.card(f('17')).guard+1);
 g.quick(v('01'));assert.equal(g.card(f('14')).owner,0);assert.equal(g.card(f('14')).guardTarget,null);
 assert.equal(g.guard(f('17')),g.card(f('17')).guard);assert.equal(g.card(v('19')).attachedTo,f('14'));
 assert.ok(event(g,'unguard',f('14')).seq<event(g,'zone',f('14')).seq);g.invariant();
});
test('vir01 clears a seized deconstructor before transfer, restoring only the former owner’s ritual requirements',()=>{
 const target='1:dor05',ritual='1:dor04';
 const g=setup({'virus-seize':picked(target)},catalogs.vir,catalogs.dor);field(g,v('01'),target,ritual);
 g.deconstructTo(target,ritual,1);g.mod(target,'voice',-g.card(target).volume);const before=g.ritualDeficit(ritual,{凋零:2});
 g.quick(v('01'));assert.equal(g.card(target).owner,0);assert.equal(g.card(target).deconstructTarget,null);
 assert.equal(g.ritualDeficit(ritual,{凋零:2}),before+1);assert.ok(event(g,'unlink-deconstruction',target).seq<event(g,'zone',target).seq);g.invariant();
});
test('vir02 needs four own exiled followers, at seven gains one ritual calamity',()=>{
 const g=setup();field(g,v('02'),...['05','06','07','08','09','10','11','16'].map(v));
 for(const id of ['05','06','07','16'])g.exile(v(id));
 assert.equal(g.ritualReady(v('02')),false);g.exile(v('08'));assert.equal(g.ritualReady(v('02')),true);assert.equal(g.calamity(v('02')),2);
 for(const id of ['09','10','11'])g.exile(v(id));assert.equal(g.calamity(v('02')),3);
});
test('vir03 requires four nature and three live attachments across both sides',()=>{
 const g=setup();field(g,v('03'),v('07'),v('10'),v('17'),f('05'));
 for(const id of ['19','20','22'])bind(g,v(id),f('05'));
 assert.equal(g.ritualReady(v('03')),true);g.destroy(f('05'));assert.equal(g.ritualReady(v('03')),false);
});
test('vir04 counts distinct field symbols, not reductions or anything in sacrifice',()=>{
 const g=setup({},variants['virus-moth']);field(g,v('04'),v('16'),v('17'),'0:mot09');
 assert.equal(g.ritualReady(v('04')),true);
 g.destroy('0:mot09');g.sacrifice(v('08'),v('04'));assert.equal(g.ritualReady(v('04')),false);
});
test('vir05 adds one field voice penalty per full four taboo, not to hand voice',()=>{
 const g=setup();field(g,v('05'),v('02'),v('12'),v('15'),v('16'),f('06'));hand(g,f('09'));
 assert.equal(g.voice(f('06')),g.card(f('06')).volume-1);assert.equal(g.voice(f('09'),'accuse'),g.card(f('09')).volume);
 g.sin(v('05'));assert.equal(g.voice(f('06')),g.card(f('06')).volume); // A second location already disabled Quarantine reduction.
});
test('vir06 seizes an accused follower below holy-site count; accusation still nullifies original chant',()=>{
 const g=setup({accuse:picked(v('06'))});g.turn=1;
 field(g,v('14'),v('15'));hand(g,v('06'),f('06'));g.mod(f('06'),'voice',1-g.card(f('06')).volume);
 g.mod(v('06'),'voice',5);assert.equal(g.play(f('06')).cancelled,true);assert.equal(g.card(f('06')).owner,0);
 assert.equal(g.card(v('06')).sin,true);
 const h=setup();field(h,v('14'),f('05'));h.mod(f('05'),'voice',1-h.card(f('05')).volume);
 assert.equal(h.run(v('06'),'accused',{against:f('05')}),false);
});
test('Lantern Procession taken by Compassion did not enter via the new controller’s action',()=>{
 for(const originalSite of [false,true]){
  const g=setup({accuse:picked(v('06')),guard:one});
  g.turn=1;field(g,v('14'),v('15'));if(originalSite)field(g,f('17'));
  hand(g,v('06'),f('11'));g.mod(f('11'),'voice',1-g.voice(f('11')));g.mod(v('06'),'voice',6);
  const res=g.act({kind:'play',id:f('11')});
  assert.equal(res.cancelled,true);assert.equal(g.card(f('11')).owner,0);assert.equal(g.card(f('11')).guardTarget,null);
  assert.ok(event(g,'entry-guard-unavailable',f('11')));
  assert.ok(!g.trace.some(e=>e.label==='guard'));
  assert.equal(g.guarded(f('11')),true); // A separate effect that explicitly activates guard still works.
 }
});
test('a taken Concept Occultist cannot use entry deconstruction but can activate it later',()=>{
 const occultist='1:dor09';
 for(const originalRitual of [false,true]){
  const g=setup({accuse:picked(v('06')),deconstruct:one},catalogs.vir,catalogs.dor);
  g.turn=1;field(g,v('14'),v('15'),v('04'));if(originalRitual)field(g,'1:dor02');
  hand(g,v('06'),occultist);g.mod(occultist,'voice',1-g.voice(occultist));g.mod(v('06'),'voice',6);
  assert.equal(g.act({kind:'play',id:occultist}).cancelled,true);
  assert.equal(g.card(occultist).owner,0);assert.equal(g.card(occultist).deconstructTarget,null);
  assert.equal(event(g,'entry-deconstruct-unavailable',occultist).by,v('06'));
  assert.ok(!g.trace.some(e=>e.label==='deconstruct'));
  assert.equal(g.deconstruct(occultist),true);assert.equal(g.card(occultist).deconstructTarget,v('04'));
  assert.equal(g.card(occultist).deconstructAmount,1);
 }
});
test('vir07 places up to two available woodlands independently for each selected exile',()=>{
 for(const available of [0,1,2]){
  const a=v('05'),b=v('06'),lands=[v('16'),v('17')].slice(0,available);
  const g=setup({'virus-exile-up-to-two':()=>[a,b]});field(g,v('07'),a,b);bin(g,...lands);
  g.triggerChant(v('07'));
  assert.equal(g.card(a).zone,'exile');assert.equal(g.card(b).zone,'exile');
  assert.ok(lands.every(id=>g.card(id).zone==='field'));
  const moves=g.trace.filter(e=>e.name==='zone'&&lands.includes(e.id)&&e.to==='field');
  assert.equal(moves.length,available);
  assert.ok(moves.every(e=>event(g,'exile',a).seq<e.seq&&e.seq<event(g,'exile',b).seq));
  if(available===1)assert.equal(g.trace.find(e=>e.label==='virus-place-woodlands').selected.length,1);
  assert.equal(g.result,null);g.invariant();
 }
});
test('vir08 sees the exact cast doom before accusation and recovers only from discard',()=>{
 const g=setup({'virus-exile-own':picked(v('05'))});field(g,v('08'),v('05'));bin(g,v('17'));hand(g,v('19'));
 g.play(v('19'));assert.equal(g.card(v('05')).zone,'exile');assert.equal(g.card(v('17')).zone,'hand');
 assert.ok(event(g,'exile',v('05')).seq<event(g,'counter-window',v('19')).seq);
 const h=setup();field(h,v('08'),v('05'));hand(h,v('20'));h.play(v('20'));
 assert.equal(h.card(v('05')).zone,'field');
});
test('vir09 searches one spell and adds only friendly spell calamity until the turn changes',()=>{
 const g=setup({'virus-search-spell':picked(v('20'))});field(g,v('09'));
 g.triggerChant(v('09'));assert.equal(g.card(v('20')).zone,'hand');assert.equal(g.calamity(v('20')),2);
 assert.equal(g.calamity(v('12')),4);g.end();assert.equal(g.calamity(v('20')),1);
});
test('vir10 casts by effect with its own counter window and does not spend a normal action',()=>{
 const g=setup({'virus-cast':picked(v('20')),accuse:one});field(g,v('10'),v('16'));hand(g,v('20'),f('09'));
 g.triggerChant(v('10'));assert.equal(g.actions,1);assert.ok(event(g,'effect-play',v('20')));
 assert.ok(event(g,'effect-nullified',v('20')));assert.equal(g.card(v('20')).zone,'discard');
});
test('vir11 hand accusation voice counts enemy sinful followers; field bonus needs a scored ritual',()=>{
 const g=setup();field(g,f('05'),f('06'));g.sin(f('05'));g.sin(f('06'));hand(g,v('11'));
 assert.equal(g.voice(v('11'),'accuse'),2);assert.equal(g.voice(v('11')),0);
 field(g,v('11'));assert.equal(g.calamity(v('20')),1);field(g,v('02'));g.complete(v('02'));assert.equal(g.calamity(v('20')),2);
});
test('vir12 chant destroys own woodland and draws; later own-turn destruction adds doom again',()=>{
 const g=setup();field(g,v('12'),v('16'),v('17'));
 g.triggerChant(v('12'));assert.equal(g.card(v('16')).zone,'discard');assert.equal(g.calamity(v('20')),2);
 assert.equal(event(g,'draw').n,1);g.destroy(v('17'));assert.equal(g.calamity(v('20')),3);
});
test('vir13 rounds knowledge down and uses strictly below threshold',()=>{
 const g=setup();field(g,v('13'),v('04'),v('16'),v('06'),v('11'),f('05'),f('06'));
 g.mod(f('05'),'voice',1-g.card(f('05')).volume);g.mod(f('06'),'voice',2-g.card(f('06')).volume);
 g.locationAction(v('13'));assert.equal(g.card(f('05')).owner,0);assert.equal(g.card(f('06')).owner,1);
});
test('vir13 releases an existing guard before seizure and leaves the attachment on the host',()=>{
 const target=f('14'),old=f('17');
 const g=setup({'virus-seize':picked(target)});field(g,v('13'),v('04'),v('16'),v('06'),target,old);
 g.guardTo(target,old,1);bind(g,v('19'),target);g.mod(target,'voice',1-g.voice(target));
 g.locationAction(v('13'));assert.equal(g.card(target).owner,0);assert.equal(g.card(target).guardTarget,null);
 assert.equal(g.guard(old),g.card(old).guard);assert.ok(event(g,'unguard',target).seq<event(g,'zone',target).seq);
 assert.equal(g.card(v('19')).attachedTo,target);g.invariant();
});
test('vir13 immediately releases an existing deconstruction, not independent support windows',()=>{
 const target='1:dor05',ritual='1:dor04';
 const g=setup({'virus-seize':picked(target)},catalogs.vir,catalogs.dor);
 field(g,v('13'),v('04'),v('16'),v('06'),target,ritual);g.deconstructTo(target,ritual,1);
 g.mod(target,'voice',1-g.voice(target));const before=g.ritualDeficit(ritual,{凋零:2});
 g.locationAction(v('13'));assert.equal(g.card(target).owner,0);assert.equal(g.card(target).deconstructTarget,null);
 assert.equal(g.ritualDeficit(ritual,{凋零:2}),before+1);
 assert.ok(event(g,'unlink-deconstruction',target).seq<event(g,'zone',target).seq);g.invariant();
});
test('vir14 Lab accepts an attachment in discard, but not another type of spell',()=>{
 const g=setup({'virus-cast':picked(v('19'))});field(g,v('14'),v('17'),v('11'));bin(g,v('19'),v('18'));
 g.locationAction(v('14'));assert.equal(event(g,'effect-play',v('19')).from,'discard');assert.equal(g.card(v('19')).zone,'field');
 assert.equal(g.actions,0);assert.ok(!g.trace.find(e=>e.label==='virus-cast').options.includes(v('18')));
});
test('vir15 affects only field voice, ends its reduction with second site, and prohibits threshold raids',()=>{
 const g=setup();field(g,v('15'),v('12'),f('05'));hand(g,v('11'));
 assert.equal(g.voice(v('12')),0);assert.equal(g.voice(f('05')),g.card(f('05')).volume-1);assert.equal(g.voice(v('11'),'accuse'),0);
 field(g,v('17'));assert.equal(g.voice(v('12')),1);assert.ok(!g.eligibleAttackers(0).includes(v('12')));
 g.mod(v('12'),'voice',1);assert.ok(g.eligibleAttackers(0).includes(v('12')));
});
for(const [id,guard,symbols] of [['16',2,['知識','自然','禁忌']],['17',3,['自然','醫藥']]]){
 test('vir'+id+' blank woodland retains guard and symbols, without a location action',()=>{
  const g=setup();field(g,v(id));assert.equal(g.guard(v(id)),guard);assert.equal(g.card(v(id)).locationType,'荒野');
  assert.deepEqual(g.card(v(id)).symbols,symbols);assert.ok(!g.legalActions(0).some(a=>a.kind==='location'&&a.id===v(id)));
 });
}
test('vir18 recovers a spell, then optional starred destruction moves itself to plot',()=>{
 const g=setup({'virus-search-zone':()=>['discard'],'virus-search-spell':picked(v('20')),'virus-destroy-wood':one});
 field(g,v('11'),v('05'),v('16'));bin(g,v('20'));hand(g,v('18'));g.play(v('18'));
 assert.equal(g.card(v('18')).zone,'plot');assert.equal(g.card(v('16')).zone,'discard');assert.equal(g.card(v('20')).zone,'hand');
});
test('vir19 attaches -2 and adds a turn-limited nature penalty on the same host',()=>{
 const g=setup({'virus-attach-vir19':picked(f('05'))});field(g,v('07'),v('12'),v('17'),f('05'));hand(g,v('19'));
 g.play(v('19'));assert.equal(g.voice(f('05')),g.card(f('05')).volume-5);
 g.end();assert.equal(g.voice(f('05')),g.card(f('05')).volume-2);g.destroy(f('05'));
 assert.equal(g.card(v('19')).zone,'discard');
});
test('vir20 increases doom by medicine when starred, prevents new sin, and its host still raids normally',()=>{
 const g=setup({'virus-attach-vir20':picked(v('05'))});field(g,v('05'),v('08'),v('17'),f('17'));hand(g,v('20'));
 g.play(v('20'));assert.equal(event(g,'execute',v('20')).doom,3);assert.equal(g.sin(v('05')),false);
 g.mod(v('05'),'voice',5);g.actions=1;assert.equal(g.attack(0,[v('05')],f('17')),true);
 assert.equal(g.card(f('17')).zone,'discard');assert.equal(g.card(v('05')).sin,false);assert.equal(g.card(v('20')).attachedTo,v('05'));
});
test('vir21 checks current voice but uses printed guard and restores printed identity after leaving',()=>{
 const g=setup({'virus-attach-vir21':picked(f('05'))});field(g,v('05'),v('11'),f('05'));g.sin(f('05'));
 g.mod(f('05'),'voice',2-g.card(f('05')).volume);hand(g,v('21'));g.play(v('21'));
 assert.equal(g.card(f('05')).type,'location');assert.equal(g.card(f('05')).locationType,'荒野');assert.equal(g.guard(f('05')),g.card(f('05')).volume);
 assert.equal(g.card(f('05')).owner,0);g.invariant();g.exile(f('05'));
 assert.equal(g.card(f('05')).type,'follower');assert.equal(g.card(f('05')).zone,'exile');assert.equal(g.card(v('21')).zone,'discard');
});
test('vir22 attached penalty and separate graduated sin effect; stars still resolve without an attachment',()=>{
 const g=setup({'virus-attach-vir22':picked(f('05')),'virus-sin':picked(f('06'))});
 field(g,v('05'),v('12'),v('16'),f('05'),f('06'));hand(g,v('22'));g.play(v('22'));
 assert.equal(g.voice(f('05')),g.card(f('05')).volume-2);assert.equal(g.card(f('06')).sin,true);
 // Two controlled Anatomists empty the board after the dust check, before the spell.
 const h=setup({},catalogs.vir,catalogs.vir);
 h.move('1:vir08','field',0);field(h,v('08'));hand(h,v('22'));
 h.mod(0,'spellCalamity',1);h.play(v('22'));
 assert.equal(event(h,'stardust-lock',v('22')).met,true);
 assert.equal(event(h,'stardust-extra',v('22')).baseSucceeded,false);
 assert.equal(h.card(v('22')).zone,'discard');
});
test('vir23 compares against already-reduced host voice, strict inequality, and leaves unequal controller pointers',()=>{
 const g=setup({'virus-attach-vir23':picked(v('07')),'virus-seize':picked(f('05'))});
 field(g,v('07'),v('05'),v('11'),f('05'),f('06'));g.mod(f('05'),'voice',1-g.card(f('05')).volume);g.mod(f('06'),'voice',2-g.card(f('06')).volume);
 hand(g,v('23'));g.play(v('23'));assert.equal(g.voice(v('07')),2);assert.equal(g.card(f('05')).owner,0);assert.equal(g.card(f('06')).owner,1);
 const h=setup();field(h,f('05'));bind(h,v('19'),f('05'));h.seize(f('05'),0);assert.equal(h.card(v('19')).owner,0);h.destroy(f('05'));assert.equal(h.card(v('19')).zone,'discard');
});
test('vir23 removes the seized follower’s existing deconstruction before transfer, keeping attached spells',()=>{
 const rival='1:dor06',ritual='1:dor02',attachment='1:vir19';
 const g=setup({'virus-attach-vir23':picked(v('07')),'virus-seize':picked(rival)},catalogs.vir,[...catalogs.dor.filter(x=>x.id!=='dor24'),catalogs.vir.find(x=>x.id==='vir19')]);
 field(g,rival,ritual,v('07'),v('05'),v('11'));g.deconstructTo(rival,ritual,1);bind(g,attachment,rival);
 hand(g,v('23'));g.play(v('23'));
 assert.equal(g.card(rival).owner,0);assert.equal(g.card(rival).deconstructTarget,null);assert.equal(g.card(rival).deconstructAmount,0);
 assert.equal(g.card(ritual).owner,1);assert.equal(g.card(ritual).zone,'field');
 assert.equal(g.card(attachment).attachedTo,rival);assert.equal(g.card(attachment).owner,1);
 assert.ok(event(g,'unlink-deconstruction',rival).seq<event(g,'zone',rival).seq);g.invariant();
});
test('vir24 matches printed voice on both fields and checks strict victory after the base',()=>{
 const g=setup({'virus-rat-first':picked(v('05')),'virus-rat-exile-order':({options})=>options.reverse()});
 field(g,...['05','06','07','08','09','10','11','12'].map(v),f('05'),f('08'));
 for(const id of ['07','09','11'])g.exile(v(id));
 // Effective voice diverges from print for the first follower and one real match;
 // f05 has the same effective voice but does not have printed 2.
 g.mod(v('05'),'voice',3);g.mod(f('08'),'voice',-1);g.mod(f('05'),'voice',4);
 const start=g.trace.length;
 hand(g,v('24'));g.play(v('24'));assert.equal(g.result.reason,'rat-king');
 assert.equal(g.card(f('05')).zone,'field');assert.equal(g.card(f('08')).zone,'exile');assert.equal(g.card(v('08')).zone,'exile');
 const order=g.trace.find(e=>e.label==='virus-rat-exile-order');
 assert.deepEqual(new Set(order.options),new Set([v('08'),f('08')]));
 assert.deepEqual(order.selected,[...order.options].reverse());
 assert.deepEqual(g.trace.slice(start).filter(e=>e.name==='exile').map(e=>e.id),[v('05'),...order.selected]);
 const h=setup();field(h,v('05'),f('05'));h.exile(v('05'));
 assert.equal(h.run(v('24'),'starExtra'),false);assert.equal(h.result,null);
});
test('an unconfirmed generic seizure of an already guarding follower still fails closed',()=>{
 const g=setup();field(g,v('12'),v('16'),f('05'),f('17'));
 g.guardTo(f('05'),f('17'),1);assert.throws(()=>g.seize(f('05'),0),/supported follower/);
});
test('destroying vir21 alone restores its still-present sinful host with no entry or new sin trigger',()=>{
 const host='1:cro10',guardian='0:fox14',other=v('19'),removed=v('21');
 const left=build('vir','fox',
  ['vir05','vir06','vir07','vir08','vir09','vir10','vir11','vir13','vir14','vir17','vir19','vir21'],
  ['fox05','fox06','fox08','fox10','fox11','fox14','fox17','fox18']);
 const g=setup({'virus-attach-vir21':picked(host),'crow-destroy':picked(removed)},left,catalogs.cro);
 field(g,host,v('05'),v('06'),guardian);g.sin(host);bind(g,other,host);hand(g,removed);
 g.play(removed);assert.equal(g.card(host).type,'location');assert.equal(g.card(host).owner,0);
 g.guardTo(guardian,host,1);
 g.end();hand(g,'1:cro21');
 const before=g.trace.length;g.play('1:cro21');
 assert.equal(g.card(removed).zone,'discard');assert.equal(g.card(removed).owner,0);
 assert.equal(g.card(host).type,'follower');assert.equal(g.card(host).sin,true);
 assert.equal(g.card(host).zone,'field');assert.equal(g.card(host).owner,0);
 assert.equal(g.card(host).guard,undefined);
 assert.equal(g.card(guardian).guardTarget,null);
 assert.equal(g.card(other).attachedTo,host);
 assert.ok(event(g,'restore-parasite-host',host));
 assert.ok(!g.trace.slice(before).some(e=>['enter','sin','zone','chant-direct'].includes(e.name)&&e.id===host));
 g.invariant();
});
test('Gate/Virus factory recasts an attachment from discard, with star lock and an independent accusation window',()=>{
 for(const accused of [false,true]){
  const spell='0:vir19',factory='0:vir14',host='1:cro05';
  const g=setup({'virus-cast':picked(spell),'virus-attach-vir19':picked(host),
   accuse:({game,options})=>accused&&game.trace.findLast(e=>e.name==='counter-window').id===spell?options.slice(0,1):[]},
   variants['gate-virus'],catalogs.cro);
  field(g,factory,'0:vir17','0:dor05','0:dor06','0:dor07','0:dor08',host);
  bin(g,spell);hand(g,'1:cro13');
  g.locationAction(factory);
  assert.equal(event(g,'effect-play',spell).from,'discard');
  assert.equal(event(g,'effect-play',spell).source,factory);
  assert.equal(event(g,'stardust-lock',spell).met,true);
  assert.ok(event(g,'counter-window',spell));
  assert.equal(g.card(spell).attachedTo,accused?null:host);
  assert.equal(g.card(spell).zone,accused?'discard':'field');
  assert.equal(Boolean(event(g,'stardust-extra',spell)),!accused);
  assert.equal(g.trace.filter(e=>e.name==='spend').length,1);g.invariant();
 }
});
test('vir23 star seizure releases existing guard without replacing attached spells or making the follower sinful',()=>{
 const victim=f('11'),old=f('17'),other=v('19');
 const g=setup({'virus-attach-vir23':picked(v('07')),'virus-seize':picked(victim)});
 field(g,v('07'),v('05'),v('11'),victim,old);g.guardTo(victim,old,1);bind(g,other,victim);
 hand(g,v('23'));g.play(v('23'));
 assert.equal(g.card(victim).owner,0);assert.equal(g.card(victim).guardTarget,null);
 assert.equal(g.card(victim).sin,false);assert.equal(g.card(old).owner,1);
 assert.equal(g.card(other).attachedTo,victim);assert.equal(g.card(other).owner,0);
 assert.equal(g.guard(old),g.card(old).guard);
 assert.ok(event(g,'unguard',victim).seq<event(g,'zone',victim).seq);g.invariant();
});
test('Virus paired deck replay is deterministic and conserves 24 unique cards per deck',()=>{
 for(const k of ['virus-moth','virus-asylum','virus-asylum-draw'])assert.equal(new Set(variants[k].map(c=>c.id)).size,24);
 for(const first of [false,true]){
  const opts={challenger:'virus',opponent:'white-fox',withTrace:true};
  const a=replay(4517,first,opts);assert.deepEqual(a,replay(4517,first,opts));
 }
});
