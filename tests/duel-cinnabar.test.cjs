'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Game}=require('../duel/state.cjs'),{catalogs,variants}=require('../duel/decks.cjs'),{replay}=require('../duel/match.cjs');
const handlers=Object.assign({},...['cinnabar','virus','kitchen','moth','asylum','gate','fox-fixed','fox-followers','fox-sites-spells','crow','crow-prebuilt'].map(s=>require('../duel/'+s+'.cjs')));
const c=n=>'0:cen'+n,f=n=>'1:fox'+n;
const field=(g,...ids)=>ids.forEach(id=>g.move(id,'field'));
const hand=(g,...ids)=>ids.forEach(id=>g.move(id,'hand'));
const bin=(g,...ids)=>ids.forEach(id=>g.move(id,'discard'));
const ev=(g,n,id)=>g.trace.findLast(e=>e.name===n&&(!id||e.id===id));
const picked=id=>({options})=>options.includes(id)?[id]:[];
const one=({options})=>options.slice(0,1);
function setup(picks={},left=catalogs.cen,right=catalogs.fox){
 const g=new Game({decks:[left,right],handlers,shuffle:x=>x,random:()=>0,choose:x=>picks[x.label]?picks[x.label](x):x.options.slice(0,x.min)});
 g.mulligan(0);g.mulligan(1);for(const q of g.cardsIn(null,'hand',q=>q.type!=='ritual'))g.move(q.id,'deck');return g;
}
test('cen01 eligible printed 4+ and reduced star cost, direct basic no accusation or star; ordinary spell exiled',()=>{
 const g=setup({},variants['cinnabar-gate']);
 field(g,c('01'),c('07'),c('06'),c('18'),c('08'),c('12'),c('11'));
 bin(g,c('22'),c('05'));
 assert.equal(g.stardustCost(c('22')),4);assert.equal(g.actions,1);
 g.quick(c('01'));assert.equal(g.card(c('22')).zone,'exile');assert.equal(g.card(c('05')).zone,'deck');
 assert.equal(ev(g,'counter-window',c('22')),undefined);assert.equal(ev(g,'stardust-extra',c('22')),undefined);
 assert.throws(()=>g.quick(c('01')),/unavailable/);
});
test('cen01 official FAQ: a directly triggered attachment stays with its host and is not exiled',()=>{
 const g=setup({'cinnabar-direct-spell':picked('0:vir19'),'virus-attach-vir19':picked(f('05'))},variants['cinnabar-virus']);
 field(g,c('01'),c('06'),f('05'));bin(g,'0:vir19');
 g.quick(c('01'));assert.equal(g.card('0:vir19').zone,'field');assert.equal(g.card('0:vir19').attachedTo,f('05'));
 assert.equal(g.voice(f('05')),g.card(f('05')).volume-2);assert.equal(ev(g,'counter-window','0:vir19'),undefined);
});
test('cen02 four wild and three followers at current voice at least five',()=>{
 const g=setup();field(g,c('01'),c('02'),c('12'),c('13'),c('14'));
 assert.equal(g.ritualReady(c('02')),true);g.mod(c('13'),'voice',-2);assert.equal(g.ritualReady(c('02')),false);
});
test('cen03 counts all own exiled card types including a spell, not opponent exile',()=>{
 const g=setup();field(g,c('03'));for(const n of ['05','07','17','19','22']){bin(g,c(n));g.exileOutOfField(c(n));}
 bin(g,f('05'));g.exileOutOfField(f('05'));assert.equal(g.ritualReady(c('03')),false);
 bin(g,c('21'));g.exileOutOfField(c('21'));assert.equal(g.ritualReady(c('03')),true);
});
test('cen04 only requires four knowledge and four medicine',()=>{
 const g=setup();field(g,...['01','04','05','06','07','10','11','18','20'].map(c));
 assert.equal(g.ritualReady(c('04')),true);g.destroy(c('06'));g.destroy(c('07'));assert.equal(g.ritualReady(c('04')),false);
});
test('cen05 clears own sin for each full two medicine without recreating support',()=>{
 const g=setup();field(g,...['05','11','14','20','07','08'].map(c),f('05'));
 g.sin(c('07'));g.sin(c('08'));g.sin(f('05'));g.triggerChant(c('05'));
 assert.equal(g.card(c('07')).sin,false);assert.equal(g.card(c('08')).sin,false);assert.equal(g.card(f('05')).sin,true);
});
test('cen06 gets discard-spell accusation voice and optionally sacrifices itself before spell resolves',()=>{
 const g=setup({'cinnabar-reveal-yellow-stone':one});field(g,c('03'));hand(g,c('06'),c('23'));bin(g,c('22'),c('18'));
 assert.equal(g.voice(c('06'),'accuse'),4);assert.equal(g.voice(c('06')),3);
 g.play(c('23'));assert.equal(g.card(c('06')).sacrificedTo,c('03'));assert.ok(ev(g,'reveal',c('06')).seq<ev(g,'execute',c('23')).seq);
});
test('cen07 reduces dust by one per three knowledge, not for an opponent',()=>{
 const g=setup();field(g,c('07'),c('06'),c('10'));
 assert.equal(g.stardustCost(c('24')),7);assert.equal(g.stardustCost(f('22')),g.card(f('22')).stardust);
});
test('cen08 sacrifices from discard for own turn entry at original voice five or more',()=>{
 const g=setup({'cinnabar-optional-discard-sacrifice':picked(c('07'))});field(g,c('08'),c('03'));bin(g,c('07'),c('12'));
 g.mod(c('12'),'voice',-4);g.place(c('12'));
 assert.equal(g.card(c('07')).zone,'sacrifice');assert.equal(g.card(c('07')).sacrificedTo,c('03'));
});
test('cen09 discards one own offering before each exile for every two alchemy',()=>{
 const g=setup({'cinnabar-exile-target':picked(f('05'))});field(g,c('09'),c('08'),c('02'),f('05'));hand(g,c('05'));
 g.sacrifice(c('05'),c('02'));g.triggerChant(c('09'));assert.equal(g.card(c('05')).zone,'discard');
 assert.equal(g.card(c('05')).sacrificedTo,null);assert.equal(g.card(f('05')).zone,'exile');
});
test('cen10 exiles a non-leader medicine and triggers only a discarded spell’s basic effect',()=>{
 const g=setup({'cinnabar-exile-own-medicine':picked(c('05')),'cinnabar-direct-spell':picked(c('21'))});
 field(g,c('01'),c('05'),c('10'));bin(g,c('21'));g.triggerChant(c('10'));
 assert.equal(g.card(c('05')).zone,'exile');assert.equal(g.card(c('21')).zone,'discard');
 assert.equal(ev(g,'spell-direct',c('21')).source,'discard');assert.equal(ev(g,'counter-window',c('21')),undefined);
 assert.equal(g.passive('ascensionReduction',g.card(c('13')),0,'play'),1);
});
test('cen11 provides one wildcard material and is immune to becoming sinful',()=>{
 const g=setup();field(g,c('11'),c('20'));hand(g,c('15'));assert.equal(g.sin(c('11')),false);
 const plan=g.legalActions(0).filter(a=>a.id===c('15'));assert.equal(plan.length,1);
 assert.deepEqual(plan[0].payments,[{id:c('11'),symbol:'知識'},{id:c('20'),symbol:'醫藥'}]);
});
test('cen11 can accuse from hand if voice suffices, enters without sin, and still has its wildcard',()=>{
 const g=setup({accuse:picked(c('11'))});field(g,f('05'));hand(g,c('11'));g.turn=1;
 const denied=g.resolveCountered('chant',f('05'),()=>true,3);
 assert.equal(denied.cancelled,false);assert.equal(g.card(c('11')).zone,'hand');
 const result=g.resolveCountered('chant',f('05'),()=>assert.fail('should not resolve'),2);
 assert.equal(result.by,c('11'));assert.equal(result.cancelled,true);assert.equal(g.card(c('11')).zone,'field');
 assert.equal(g.card(c('11')).sin,false);assert.equal(g.condition(c('11'),'wildAscensionMaterial'),true);
 assert.ok(ev(g,'sin-prevented',c('11')));
});
test('cen11 may raid twice if actions and voice suffice, while ordinary co-raiders become sinful',()=>{
 const g=setup();field(g,c('11'),c('05'),f('16'),f('17'));
 g.mod(c('11'),'voice',9);g.actions=2;
 g.attack(0,[c('11'),c('05')],f('16'));assert.equal(g.card(c('05')).sin,true);
 assert.equal(g.card(c('11')).sin,false);assert.equal(g.card(f('16')).zone,'discard');
 assert.ok(g.eligibleAttackers(0).includes(c('11')));
 g.attack(0,[c('11')],f('17'));assert.equal(g.card(c('11')).sin,false);
 assert.equal(g.card(f('17')).zone,'discard');assert.equal(g.actions,0);
});
test('cen12 cannot accuse; chant may exile hand or else destroy two own followers',()=>{
 const g=setup({'cinnabar-exile-hand':picked(c('05'))});field(g,c('12'));hand(g,c('05'));g.triggerChant(c('12'));assert.equal(g.card(c('05')).zone,'exile');
 const h=setup();field(h,c('12'),c('06'),c('08'),f('05'));h.triggerChant(c('12'));
 assert.equal(h.cardsIn(0,'discard',x=>x.type==='follower').length,2);assert.equal(h.card(f('05')).zone,'field');
 const last=setup();field(last,c('12'));last.triggerChant(c('12'));
 assert.equal(last.card(c('12')).zone,'discard');
 const r=setup({accuse:one});field(r,f('05'));hand(r,c('12'));r.turn=1;r.resolveCountered('chant',f('05'),()=>true,0);
 assert.ok(!r.trace.findLast(e=>e.label==='accuse').options.includes(c('12')));
});
test('cen13 pays one knowledge; unaccused chant raises doom and casts from hand without an extra action',()=>{
 const g=setup({'cinnabar-cast':picked(c('23'))});field(g,c('06'));hand(g,c('13'),c('23'));
 g.act({kind:'play',id:c('13'),payments:[{id:c('06'),symbol:'知識'}]});
 assert.equal(g.card(c('06')).zone,'exile');assert.equal(g.actions,0);assert.equal(ev(g,'execute',c('23')).doom,2);
});
test('cen14 uses distinct alchemy and medicine, can destroy chosen followers on either side',()=>{
 const g=setup({'cinnabar-destroy-up-to-two':()=>[c('06'),f('05')]});field(g,c('08'),c('05'),c('06'),f('05'));hand(g,c('14'));
 g.act({kind:'play',id:c('14'),payments:[{id:c('08'),symbol:'煉金'},{id:c('05'),symbol:'醫藥'}]});
 assert.equal(g.card(c('06')).zone,'discard');assert.equal(g.card(f('05')).zone,'discard');
});
test('cen15 reduces stardust by two per own courtyard',()=>{
 const g=setup();field(g,c('15'),c('19'),c('20'),c('17'));assert.equal(g.stardustCost(c('24')),4);
});
test('cen16 spends exactly two offerings to replace attack destruction with exile; stays non-sinful',()=>{
 const g=setup({'cinnabar-snake-raid-mode':()=>['exile']});field(g,c('16'),c('02'),f('17'));hand(g,c('06'),c('07'));
 g.sacrifice(c('06'),c('02'));g.sacrifice(c('07'),c('02'));g.attack(0,[c('16')],f('17'));
 assert.equal(g.card(c('16')).sin,false);assert.equal(g.card(f('17')).zone,'exile');assert.equal(g.card(c('06')).zone,'discard');
 assert.equal(g.card(c('07')).zone,'discard');assert.ok(!ev(g,'destroy',f('17')));
});
test('cen17 recovers per unlinked follower paid while it stays in play',()=>{
 const g=setup();field(g,c('17'),c('06'));bin(g,c('05'));hand(g,c('13'));
 g.play(c('13'),[{id:c('06'),symbol:'知識'}]);assert.equal(g.card(c('05')).zone,'hand');
 assert.ok(ev(g,'zone',c('05')).seq<ev(g,'enter',c('13')).seq);
 const m=setup();field(m,c('17'),c('06'),c('05'));bin(m,c('07'),c('10'));hand(m,c('15'));
 m.play(c('15'),[{id:c('06'),symbol:'知識'},{id:c('05'),symbol:'醫藥'}]);
 assert.equal(m.card(c('07')).zone,'hand');assert.equal(m.card(c('10')).zone,'hand');
 assert.ok(ev(m,'zone',c('10')).seq<ev(m,'enter',c('15')).seq);
});
test('cen17 paid with Spider Monk: both legal orders are offered, and only follower-first recovers',()=>{
 for(const bridgeFirst of [false,true]){
  const g=setup();field(g,c('17'),c('15'));bin(g,c('07'));hand(g,c('14'));
  const plans=g.legalActions(0).filter(a=>a.id===c('14')&&a.payments?.length);
  assert.deepEqual(plans.map(a=>a.payments.map(p=>p.id)),[[c('15'),c('17')],[c('17'),c('15')]]);
  g.play(c('14'),plans[Number(bridgeFirst)].payments);
  assert.equal(g.card(c('07')).zone,bridgeFirst?'discard':'hand');
  assert.deepEqual(g.trace.filter(e=>e.name==='exile').map(e=>e.id),plans[Number(bridgeFirst)].payments.map(p=>p.id));
  if(!bridgeFirst)assert.ok(ev(g,'exile',c('15')).seq<ev(g,'zone',c('07')).seq&&ev(g,'zone',c('07')).seq<ev(g,'exile',c('17')).seq);
  assert.ok(ev(g,'exile',c('17')).seq<ev(g,'enter',c('14')).seq);
 }
});
test('cen17 pays between two followers, recovers only for the follower paid before it',()=>{
 const g=setup();field(g,c('17'),c('06'),c('14'));bin(g,c('05'),c('07'));hand(g,c('16'));
 g.play(c('16'),[{id:c('14'),symbol:'野性'},{id:c('17'),symbol:'煉金'},{id:c('06'),symbol:'知識'}]);
 const picked=g.trace.filter(e=>e.label==='cinnabar-recover');
 assert.equal(picked.length,1);assert.equal(picked[0].selected.length,1);
 assert.equal(g.cardsIn(0,'discard').length,1);
 assert.ok(ev(g,'exile',c('14')).seq<picked[0].seq&&picked[0].seq<ev(g,'exile',c('17')).seq);
});
test('cen17 with empty discard and unlinked materials can be paid in either order without recovery',()=>{
 for(const bridgeFirst of [false,true]){
  const g=setup();field(g,c('17'),c('05'));hand(g,c('14'));
  const payments=[{id:c('17'),symbol:'煉金'},{id:c('05'),symbol:'醫藥'}];
  g.play(c('14'),bridgeFirst?payments:payments.reverse());
  assert.equal(g.card(c('17')).zone,'exile');assert.equal(g.card(c('05')).zone,'exile');
  assert.equal(g.card(c('14')).zone,'field');assert.equal(g.cardsIn(0,'discard').length,0);
  assert.ok(!g.trace.some(e=>e.label==='cinnabar-recover'));
 }
});
test('cen17 can immediately recover an attachment discarded by its paid host',()=>{
 for(const bridgeFirst of [false,true]){
  const g=setup({},[...catalogs.cen.filter(x=>x.id!=='cen24'),catalogs.vir.find(x=>x.id==='vir19')]);
  field(g,c('17'),c('05'),'0:vir19');hand(g,c('14'));g.attach('0:vir19',c('05'));
  assert.equal(g.cardsIn(0,'discard').length,0);
  const plans=g.legalActions(0).filter(a=>a.id===c('14'));
  assert.deepEqual(plans.map(a=>a.payments.map(p=>p.id)),[[c('05'),c('17')],[c('17'),c('05')]]);
  g.play(c('14'),plans[Number(bridgeFirst)].payments);
  assert.equal(g.card('0:vir19').zone,bridgeFirst?'discard':'hand');
  assert.equal(g.card('0:vir19').attachedTo,null);
  const drop=g.trace.find(e=>e.name==='zone'&&e.id==='0:vir19'&&e.to==='discard');
  assert.ok(drop.seq<ev(g,'exile',c('05')).seq);
  if(!bridgeFirst)assert.ok(ev(g,'zone','0:vir19').seq<ev(g,'exile',c('17')).seq);
 }
});
test('an attached enemy spell returns to its controller and cannot feed your Bridge',()=>{
 const g=setup({},catalogs.cen,catalogs.vir);const att='1:vir19';
 field(g,c('17'),c('05'),att);hand(g,c('14'));g.attach(att,c('05'));
 g.play(c('14'),[{id:c('05'),symbol:'醫藥'},{id:c('17'),symbol:'煉金'}]);
 assert.equal(g.card(att).owner,1);assert.equal(g.card(att).zone,'discard');assert.equal(g.card(att).attachedTo,null);
 assert.ok(!g.trace.some(e=>e.label==='cinnabar-recover'));
});
test('a paid ritual drops its sacrifices and releases deconstruction before the next paid follower',()=>{
 const g=setup();field(g,c('17'),c('03'),c('05'),c('06'));hand(g,c('07'),c('15'));
 g.sacrifice(c('07'),c('03'));g.deconstructTo(c('06'),c('03'),1);
 g.play(c('15'),[{id:c('03'),symbol:'知識'},{id:c('05'),symbol:'醫藥'}]);
 assert.equal(g.card(c('06')).zone,'field');assert.equal(g.card(c('06')).deconstructTarget,null);
 assert.equal(g.card(c('07')).zone,'hand');assert.equal(g.card(c('07')).sacrificedTo,null);
 assert.ok(g.trace.find(e=>e.name==='zone'&&e.id===c('07')&&e.from==='sacrifice'&&e.to==='discard').seq<ev(g,'exile',c('05')).seq);
});
test('paying a deconstructing follower clears its link without removing the ritual',()=>{
 const g=setup();field(g,c('06'),c('05'),c('04'));g.deconstructTo(c('06'),c('04'),1);hand(g,c('15'));
 g.play(c('15'),[{id:c('06'),symbol:'知識'},{id:c('05'),symbol:'醫藥'}]);
 assert.equal(g.card(c('04')).zone,'field');assert.equal(g.card(c('06')).zone,'exile');
 assert.equal(g.card(c('06')).deconstructTarget,null);assert.equal(g.card(c('06')).deconstructAmount,0);
});
test('a known after-leaving ritual trigger resolves under the same paid-material sequence',()=>{
 const g=setup({},[...catalogs.cen.filter(x=>x.id!=='cen24'),catalogs.kit.find(x=>x.id==='kit16')]);
 field(g,c('03'),c('05'),'0:kit16');hand(g,c('15'),f('05'));
 g.play(c('15'),[{id:c('03'),symbol:'知識'},{id:c('05'),symbol:'醫藥'}]);
 assert.equal(g.cardsIn(1,'discard').length,1);
 const discard=g.trace.find(e=>e.name==='zone'&&e.owner===1&&e.to==='discard');
 assert.ok(discard.seq<ev(g,'exile',c('05')).seq);
});
test('cen18 applies all three modifiers only after successful discard-pile exile',()=>{
 const g=setup();field(g,c('18'),c('06'));bin(g,c('05'));g.locationAction(c('18'));
 assert.equal(g.card(c('05')).zone,'exile');assert.equal(g.stardustCost(c('24')),6);assert.equal(g.calamity(c('24')),6);
 assert.equal(g.passive('ascensionReduction',g.card(c('13')),0,'play'),1);g.end();assert.equal(g.stardustCost(c('24')),8);
});
test('cen19 excludes followers equal to own wild threshold',()=>{
 const g=setup();field(g,c('19'),c('12'),f('05'),f('06'));g.mod(f('05'),'voice',3-g.voice(f('05')));g.mod(f('06'),'voice',2-g.voice(f('06')));
 g.locationAction(c('19'));assert.equal(g.card(f('05')).zone,'field');assert.equal(g.card(f('06')).zone,'exile');
});
test('cen20 can reduce a single slot to zero and its medicine count uses complete sets',()=>{
 const g=setup();field(g,c('20'),c('05'),c('11'),c('06'));hand(g,c('13'));
 assert.equal(g.passive('ascensionReduction',g.card(c('13')),0,'play'),1);
 assert.deepEqual(g.legalActions(0).find(a=>a.id===c('13')).payments,[]);
 g.play(c('13'));assert.equal(g.actions,0);assert.equal(g.cardsIn(0,'exile').length,0);
});
test('cen20 reduction is locked before paying when Quicksilver Lake is itself the material',()=>{
 const g=setup();field(g,c('20'),c('05'),c('11'));hand(g,c('15'));
 g.play(c('15'),[{id:c('20'),symbol:'醫藥'}]);
 assert.deepEqual(ev(g,'ascend-reduction',c('15')).symbols,['知識']);
 assert.equal(g.card(c('20')).zone,'exile');assert.equal(g.card(c('15')).zone,'field');assert.equal(g.actions,0);
});
test('cen21 locks star and may sacrifice at most four mixed-source cards, choosing ritual before deck top is moved',()=>{
 const g=setup({'cinnabar-sacrifice-zone':one});
 field(g,...['02','05','06','07','08','10'].map(c));hand(g,c('21'));g.play(c('21'));
 assert.equal(g.cardsIn(0,'sacrifice').length,4);
 const first=g.trace.find(e=>e.label==='cinnabar-sacrifice-ritual');assert.ok(first.seq<g.trace.find(e=>e.name==='sacrifice').seq);
});
test('cen22 normal recycles a follower; starred alchemy can recycle other card types',()=>{
 const g=setup();hand(g,c('22'));bin(g,c('05'),c('20'));g.play(c('22'));assert.equal(g.card(c('05')).zone,'deck');assert.equal(g.card(c('20')).zone,'discard');
 const h=setup({'cinnabar-reincarnate':()=>['alchemy']});field(h,...['05','06','07','08','09','10'].map(c));
 hand(h,c('22'));bin(h,c('18'),c('20'));h.play(c('22'));assert.equal(h.card(c('18')).zone,'deck');assert.equal(h.card(c('20')).zone,'deck');
});
test('cen23 star adds own knowledge to calamity and permits arbitrary sinful targets on both sides',()=>{
 const g=setup({'cinnabar-exile-sinful':()=>[c('12'),f('05')]});
 field(g,...['05','06','07','08','09','10','12'].map(c),f('05'));g.sin(c('12'));g.sin(f('05'));hand(g,c('23'));
 g.play(c('23'));assert.equal(ev(g,'execute',c('23')).doom,4);
 assert.equal(g.card(c('12')).zone,'exile');assert.equal(g.card(f('05')).zone,'exile');
});
test('cen24 locks high dust; strict wild versus enemy count checked after draw and two discards',()=>{
 const g=setup();field(g,c('01'),c('19'),...['05','06','07','08','09','10','12'].map(c),f('05'));hand(g,c('24'),c('18'),c('21'));
 g.play(c('24'));assert.equal(g.result.reason,'gu-ancestor');
 const check=ev(g,'gu-ancestor-check',c('24'));assert.equal(check.wild,4);assert.equal(check.enemy,1);
 assert.ok(ev(g,'discard').seq<check.seq);
 const h=setup();field(h,c('19'),f('05'));assert.equal(h.run(c('24'),'starExtra'),false);assert.equal(h.result,null);
});
test('cen24 discards the only available card and still resolves the separate Stardust check',()=>{
 const g=setup();field(g,c('01'),c('19'),...['05','06','07','08','09','10','12'].map(c),f('05'));hand(g,c('24'));
 for(const remaining of g.cardsIn(0,'hand',c=>c.printedId!=='cen24'))g.move(remaining.id,'deck');
 assert.equal(g.cardsIn(0,'hand').length,1);g.play(c('24'));
 const check=ev(g,'gu-ancestor-check',c('24'));
 assert.equal(g.cardsIn(0,'hand').length,0);
 assert.equal(g.trace.filter(e=>e.name==='discard').length,1);
 assert.ok(ev(g,'discard').seq<check.seq);assert.equal(g.result.reason,'gu-ancestor');
});
test('cen24 when its first draw fails the following discard is not reached',()=>{
 const g=setup();hand(g,c('24'),c('18'));for(const q of g.cardsIn(0,'deck'))g.move(q.id,'discard');
 g.play(c('24'));assert.ok(ev(g,'draw-empty'));assert.equal(g.card(c('18')).zone,'hand');assert.ok(!ev(g,'discard'));
});
test('Cinnabar alternate decks contain 24 legal cards and seed replay is repeatable in either seat',()=>{
 for(const key of ['cinnabar-gate','cinnabar-gate-ascension','cinnabar-virus'])assert.equal(new Set(variants[key].map(c=>c.id)).size,24);
 for(const first of [true,false]){
  const options={challenger:'cinnabar-gate',opponent:'white-fox',withTrace:true};
  assert.deepEqual(replay(4800,first,options),replay(4800,first,options));
 }
});
