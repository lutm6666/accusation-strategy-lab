'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Game,UnsupportedRule}=require('../duel/state.cjs');
const {catalogs,variants}=require('../duel/decks.cjs');
const {replay}=require('../duel/match.cjs');
const handlers=Object.assign({},...['asylum','gate','fox-fixed','fox-followers','fox-sites-spells','crow','crow-prebuilt'].map(s=>require('../duel/'+s+'.cjs')));
const a=s=>'0:asy'+s,f=s=>'1:fox'+s,c=s=>'1:cro'+s,d=s=>'1:dor'+s;
function setup(picks={},enemy='fox'){
 const g=new Game({decks:[catalogs.asy,catalogs[enemy]],handlers,shuffle:x=>x,random:()=>0,
  choose:x=>picks[x.label]?picks[x.label](x):x.options.slice(0,x.min)});
 g.mulligan(0);g.mulligan(1);
 for(const x of g.cardsIn(null,'hand',x=>x.type!=='ritual'))g.move(x.id,'deck');
 return g;
}
function to(g,zone,...ids){for(const id of ids)if(g.card(id).zone!==zone)g.move(id,zone);}
function event(g,name,id){return g.trace.findLast(e=>e.name===name&&(!id||e.id===id));}
const first=({options})=>options.slice(0,1);
const last=({options})=>options.slice(-1);
const all=({options,min})=>options.slice(0,min);

test('asy01 boost only accuse-mode voice; quick recovers printed two and is limited',()=>{
 const g=setup();to(g,'field',a('01'));to(g,'discard',a('08'));
 assert.equal(g.voice(a('08')),2);g.quick(a('01'));assert.equal(g.voice(a('08'),'accuse'),3);
 assert.equal(g.card(a('08')).zone,'hand');assert.throws(()=>g.quick(a('01')),/Quick/);
});
test('asy02 requires five medicine symbols',()=>{
 const g=setup();to(g,'field',a('02'),a('01'),a('12'),a('13'));assert.equal(g.ritualReady(a('02')),false);
 to(g,'field',a('15'));assert.equal(g.ritualReady(a('02')),true);
});
test('asy03 counts exactly eligible active followers, not leader or sinful follower',()=>{
 const g=setup();to(g,'field',a('03'),a('01'),a('05'),a('06'),a('07'),a('08'),a('09'));assert.equal(g.ritualReady(a('03')),true);
 g.sin(a('05'));assert.equal(g.ritualReady(a('03')),false);
});
test('asy04 requires four night symbols and five distinct sinful followers',()=>{
 const g=setup();to(g,'field',a('04'),a('07'),a('10'),a('17'),a('05'),a('06'),a('08'),a('11'));
 for(const id of ['05','06','07','08'])g.sin(a(id));
 assert.equal(g.ritualReady(a('04')),false);g.sin(a('11'));assert.equal(g.ritualReady(a('04')),true);
});
test('asy05 triggers target enemy discard at three decay when accusing',()=>{
 const g=setup({accuse:first, 'asylum-discard':last});to(g,'field',a('06'),a('14'),a('18'));to(g,'hand',a('05'),f('21'),f('05'));g.turn=1;g.play(f('21'));
 assert.equal(g.card(f('05')).zone,'discard');assert.equal(g.card(a('05')).sin,true);
});
test('asy06 alchemy comparison recovers a discard, accusation never starts deconstruction',()=>{
 const g=setup({accuse:first});to(g,'field',a('08'),a('03'));to(g,'discard',a('21'));
 to(g,'hand',a('06'),f('21'));g.turn=1;g.play(f('21'));
 assert.equal(g.card(a('21')).zone,'hand');assert.equal(g.card(a('06')).deconstructTarget,null);
});
test('asy07 can remove the resolving spell from limbo, not a ritual',()=>{
 const g=setup({accuse:first},'cro');to(g,'field',a('01'));to(g,'hand',a('07'),c('21'));g.turn=1;
 assert.equal(g.play(c('21')).cancelled,true);assert.equal(g.card(c('21')).zone,'exile');
 const h=setup({accuse:first},'cro');to(h,'field',a('01'),c('03'),c('16'),c('17'),c('18'));to(h,'hand',a('07'));
 h.turn=1;h.end(c('03'));assert.equal(h.card(c('03')).zone,'field');
});
test('asy08 counts sacred sites across both sides, chooses a legal voice target',()=>{
 const g=setup({accuse:first,'asylum-destroy':last},'cro');
 to(g,'field',a('16'),c('17'),c('18'),c('05'),c('10'));to(g,'hand',a('08'),c('21'));g.turn=1;g.play(c('21'));
 assert.equal(g.card(c('10')).zone,'discard');assert.equal(g.card(c('05')).zone,'field');
});
test('asy09 exiles itself at accusation before entry and when made sinful in field',()=>{
 const g=setup({accuse:first});to(g,'hand',a('09'),f('21'));g.turn=1;g.play(f('21'));
 assert.equal(g.card(a('09')).zone,'exile');assert.ok(!g.trace.some(e=>e.name==='enter'&&e.id===a('09')));
 const h=setup();to(h,'field',a('09'));h.sin(a('09'));assert.equal(h.card(a('09')).zone,'exile');
});
test('asy10 returns only on triggered location action; cannot raid or be made sinful',()=>{
 for(const counter of [false,true]){
  const g=setup({accuse:first},'cro');to(g,'field',a('10'),a('18'));
  if(counter)to(g,'hand',c('05'));
  assert.equal(g.eligibleAttackers(0).includes(a('10')),false);
  assert.equal(g.sin(a('10')),false);g.locationAction(a('18'));
  assert.equal(g.card(a('10')).zone,counter?'field':'hand');
 }
});
test('asy11 uses exact sinful-count voice steps with no boost on fifth',()=>{
 const g=setup();to(g,'hand',a('11'));
 const ids=['05','06','07','08','14'];
 assert.equal(g.voice(a('11'),'accuse'),1);
 for(const [i,id] of ids.entries()){
  to(g,'field',a(id));g.sin(a(id));assert.equal(g.voice(a('11'),'accuse'),[3,4,6,9,1][i]);
 }
 assert.equal(g.voice(a('11')),1);
});
test('asy12 Hypnotist sees star-adjusted Sleeping Pills doom before counter and after stardust lock',()=>{
 const g=setup();to(g,'field',a('12'),a('13'),a('15'),a('16'));to(g,'hand',a('21'));
 g.play(a('21'));
 assert.equal(event(g,'stardust-lock',a('21')).met,true);
 assert.equal(event(g,'counter-window',a('21')).doom,5);
 const bounce=g.trace.find(e=>e.name==='zone'&&e.id===a('12')&&e.to==='hand');
 assert.ok(event(g,'stardust-lock',a('21')).seq<bounce.seq&&bounce.seq<event(g,'counter-window',a('21')).seq);
});
test('asy13 nurse uses its caster to choose both own sinful and enemy target',()=>{
 const g=setup({'asylum-destroy':last});to(g,'field',a('06'),a('14'),f('05'),f('06'));to(g,'hand',a('13'));
 g.sin(a('06'));g.play(a('13'));assert.equal(g.card(a('06')).zone,'discard');
 assert.equal(g.card(f('06')).zone,'discard');assert.equal(g.card(f('05')).zone,'field');
});
test('asy14 recovers a follower and can normally start deconstruction',()=>{
 const g=setup({deconstruct:first});to(g,'field',a('02'));to(g,'hand',a('14'));to(g,'discard',a('15'),a('22'));
 g.play(a('14'));assert.equal(g.card(a('15')).zone,'hand');assert.equal(g.card(a('14')).deconstructTarget,a('02'));
});
test('asy15 modifies only own accusation voice per group of medicine',()=>{
 const g=setup();to(g,'field',a('15'),a('16'),a('02'));to(g,'hand',a('07'),f('05'));
 assert.equal(g.voice(a('07'),'accuse'),1);assert.equal(g.voice(a('07')),0);assert.equal(g.voice(f('05'),'accuse'),1);
});
test('asy16 allows an eligible accuser to enter non-sinful at four medicine',()=>{
 const g=setup({accuse:first});to(g,'field',a('16'),a('02'),a('12'),a('13'));
 to(g,'hand',a('06'),f('21'));g.turn=1;g.play(f('21'));
 assert.equal(g.card(a('06')).zone,'field');assert.equal(g.card(a('06')).sin,false);assert.ok(event(g,'accuse-sin-prevented',a('06')));
});
test('asy17 enemy chooses their own sacrifice; its target stays hidden under their ritual',()=>{
 const g=setup({'asylum-offer':({seat,options})=>{assert.equal(seat,1);return options.slice(-1);}});
 to(g,'field',a('17'),a('04'),f('02'),f('05'),f('06'));g.locationAction(a('17'));
 assert.equal(g.card(f('06')).sacrificedTo,f('02'));assert.equal(event(g,'sacrifice').faceDown,true);
});
test('asy18 garden returns only own follower per decay pair',()=>{
 const g=setup({'asylum-return-own':last});to(g,'field',a('18'),a('05'),f('05'));
 g.locationAction(a('18'));assert.equal(g.card(a('05')).zone,'hand');assert.equal(g.card(f('05')).zone,'field');
});
test('asy19 boosts accusation by full groups of alchemy, not static voice',()=>{
 const g=setup();to(g,'field',a('19'),a('08'),a('11'));to(g,'hand',a('07'));
 assert.equal(g.voice(a('07'),'accuse'),1);assert.equal(g.voice(a('07')),0);
});
test('asy20 each player picks own; optional star replacement remains after window',()=>{
 const g=setup({'asylum-purge-mode':()=>['half'],'asylum-purge':all});
 to(g,'field',a('05'),a('06'),a('07'),a('08'),f('05'),f('06'));to(g,'hand',a('20'));g.play(a('20'));
 const picks=g.trace.filter(e=>e.label==='asylum-purge');
 assert.deepEqual(picks.map(e=>[e.seat,e.selected.length]),[[0,2],[1,1]]);
 assert.ok(event(g,'counter-window',a('20')).seq<g.trace.find(e=>e.label==='asylum-purge-mode').seq);
});
test('asy21 Sleeping Pills locks its extra doom and makes both sides sinful',()=>{
 const g=setup();to(g,'field',a('12'),a('13'),a('15'),f('05'));to(g,'hand',a('21'));g.play(a('21'));
 assert.equal(event(g,'counter-window',a('21')).doom,4);
 assert.equal(g.card(f('05')).sin,true);assert.equal(g.card(a('13')).sin,true);
});
test('asy22 restraint attaches, forbids raid and clearing, can cause sin by stardust',()=>{
 const g=setup({'asylum-bind':last});to(g,'field',a('05'),a('06'),f('05'));to(g,'hand',a('22'));g.play(a('22'));
 assert.equal(g.card(a('22')).attachedTo,f('05'));assert.equal(g.card(f('05')).sin,true);
 assert.equal(g.sin(f('05'),false),false);assert.equal(g.eligibleAttackers(1).includes(f('05')),false);
 g.destroy(f('05'));assert.equal(g.card(a('22')).zone,'discard');
});
test('asy23 silences, controls, then sends follower to new owners corresponding zone',()=>{
 const g=setup();to(g,'field',a('05'),a('06'),a('07'),f('14'));to(g,'hand',a('23'));g.play(a('23'));
 assert.equal(g.card(f('14')).owner,0);assert.equal(g.condition(f('14'),'immuneSin'),false);
 assert.equal(g.card(a('23')).owner,0);assert.equal(g.card(a('23')).attachedTo,f('14'));
 g.destroy(f('14'));assert.equal(g.card(f('14')).owner,0);assert.equal(g.card(a('23')).zone,'discard');g.invariant();
});
test('asy24 sacrifices exactly two non-sinful on each side, then star destroys enemy qualifying ritual',()=>{
 const g=setup({'asylum-offer':all});
 to(g,'field',a('02'),f('02'),a('05'),a('06'),a('07'),f('05'),f('06'),f('07'));g.sacrifice(f('07'),f('02'));
 to(g,'hand',a('24'));g.play(a('24'));
 assert.equal(g.cardsIn(0,'sacrifice').length,2);assert.equal(g.card(f('02')).zone,'discard');
 assert.equal(g.cardsIn(1,'sacrifice').length,0);g.invariant();
});
test('asy24 player orders destruction of multiple qualifying rituals',()=>{
 const g=setup({'asylum-therapy-destroy-order':({options})=>options.reverse()});
 to(g,'field',f('02'),f('03'));
 for(const [ritual,ids] of [[f('02'),['05','06','07']],[f('03'),['08','09','10']]]){
  to(g,'hand',...ids.map(f));for(const id of ids)g.sacrifice(f(id),ritual);
 }
 g.run(a('24'),'starExtra');
 assert.deepEqual(g.trace.filter(e=>e.name==='destroy').map(e=>e.id),[f('03'),f('02')]);
 assert.equal(g.cardsIn(1,'sacrifice').length,0);
});
test('new Asylum mixes remain legal and audited probe runs are deterministic',()=>{
 for(const name of ['asylum-gate','asylum-crow'])assert.equal(new Set(variants[name].map(c=>c.id)).size,24);
 const opts={challenger:'asylum',opponent:'white-fox'};
 const r=replay(3906,true,opts);assert.notEqual(r.outcome,'unresolved');assert.equal(r.traceSha256,replay(3906,true,opts).traceSha256);
});
test('Bell Towers on both sides resolve in turn order and destroy the accuser only once',()=>{
 const g=new Game({decks:[variants['asylum-crow'],catalogs.cro],handlers,shuffle:x=>x,
  choose:({label,options,min})=>label==='accuse'?options.filter(id=>id===c('05')):options.slice(0,min)});
 g.mulligan(0);g.mulligan(1);
 to(g,'field','0:cro17',c('17'));
 to(g,'hand',a('21'),c('05'));
 assert.equal(g.play(a('21')).cancelled,true);
 assert.deepEqual(g.trace.filter(e=>e.name==='destroy').map(e=>e.id),[c('05')]);
});

test('asy10 can accuse with sufficient voice but does not become sinful or become eligible to raid',()=>{
 const g=setup({accuse:first},'cro');
 to(g,'hand',a('10'),c('21'));g.turn=1;
 assert.equal(g.play(c('21')).cancelled,true);
 assert.equal(g.card(a('10')).zone,'field');assert.equal(g.card(a('10')).sin,false);
 assert.ok(event(g,'sin-prevented',a('10')));assert.equal(g.eligibleAttackers(0).includes(a('10')),false);
 const h=setup({accuse:first});to(h,'hand',a('10'),f('21'));h.turn=1;
 assert.equal(h.play(f('21')).cancelled,false);assert.equal(h.card(a('10')).zone,'hand');
});

test('asy24 sacrifices one when that side has only one eligible follower and preserves the other sides own count',()=>{
 const g=setup();
 to(g,'field',a('02'),a('05'),a('06'),f('02'),f('05'),f('06'));
 g.sin(a('06'));to(g,'hand',a('24'));g.play(a('24'));
 assert.deepEqual(g.cardsIn(0,'sacrifice').map(c=>c.id),[a('05')]);
 assert.deepEqual(g.cardsIn(1,'sacrifice').map(c=>c.id),[f('05'),f('06')]);
 assert.equal(g.card(a('06')).zone,'field');g.invariant();
});

test('asy23 base attachment removes guard immediately without changing controller or restoring it later',()=>{
 const g=setup();
 to(g,'field',f('08'),f('18'));g.guardTo(f('08'),f('18'),3);
 to(g,'hand',a('23'));g.play(a('23'));
 assert.equal(event(g,'stardust-lock',a('23')).met,false);
 assert.equal(g.card(f('08')).owner,1);assert.equal(g.card(f('08')).guardTarget,null);
 assert.equal(g.guard(f('18')),2);
 assert.ok(event(g,'attach',a('23')).seq<event(g,'unguard',f('08')).seq);
 g.destroy(a('23'));
 assert.equal(g.card(f('08')).guardTarget,null);assert.equal(g.guard(f('18')),2);
 g.invariant();
});

test('asy23 drops deconstruction before stardust transfers control',()=>{
 const g=setup({},'dor');
 to(g,'field',d('02'),d('05'),a('05'),a('06'),a('07'));
 g.deconstructTo(d('05'),d('02'),1);assert.equal(g.ritualDeficit(d('02')),3);
 to(g,'hand',a('23'));g.play(a('23'));
 const detach=event(g,'unlink-deconstruction',d('05')), move=event(g,'zone',d('05'));
 assert.ok(detach.seq<move.seq);assert.equal(move.owner,0);
 assert.equal(g.card(d('05')).deconstructTarget,null);assert.equal(g.ritualDeficit(d('02')),5);
 assert.equal(g.card(a('23')).attachedTo,d('05'));g.invariant();
});
