'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {Game,UnsupportedRule}=require('../duel/state.cjs');
const {replay}=require('../duel/match.cjs');
const decks=['cro','fox'].map(s=>require('../data/card-rules/'+s+'.json'));
const handlers=Object.fromEntries(['crow','crow-prebuilt','fox-fixed','fox-followers','fox-sites-spells'].flatMap(s=>Object.entries(require('../duel/'+s+'.cjs'))));
const c=id=>'0:cro'+id, f=id=>'1:fox'+id;
function fixture(picks={}){
 const g=new Game({decks,handlers,shuffle:x=>x,choose:({label,options,min})=>picks[label]?picks[label](options):options.slice(0,min)});
 g.mulligan(0);g.mulligan(1);
 for(const x of g.cardsIn(null,'hand',x=>x.type!=='ritual'))g.move(x.id,'deck');
 return g;
}
function to(g,zone,...ids){for(const id of ids)if(g.card(id).zone!==zone)g.move(id,zone);}
test('cro01 draw on an uncanceled but conditionless chant, not on canceled chant; quick once and no recovery of new discards',()=>{
 const g=fixture({accuse:o=>o.slice(0,1)});
 to(g,'field',c('01'));to(g,'hand',c('10'),c('08'));to(g,'discard',c('12'));
 to(g,'hand',f('06'));
 g.play(c('10'));assert.equal(g.trace.filter(e=>e.name==='draw'&&e.seq>g.trace.find(e=>e.name==='play').seq).length,0);
 g.actions=2;g.play(c('08'));
 assert.equal(g.trace.filter(e=>e.name==='draw'&&e.seq>g.trace.find(e=>e.name==='play').seq).length,1);
 to(g,'hand',c('11'),c('13'));g.quick(c('01'));
 assert.equal(g.card(c('12')).zone,'hand');assert.throws(()=>g.quick(c('01')),/Quick action/);
});
test('cro02 requires both four decay and four discarded followers',()=>{
 const g=fixture();to(g,'field',c('02'),c('09'),c('19'),c('20'));to(g,'discard',c('05'),c('06'),c('07'));
 assert.equal(g.ritualReady(c('02')),false);to(g,'discard',c('08'));assert.equal(g.ritualReady(c('02')),true);
 to(g,'hand',c('20'));assert.equal(g.ritualReady(c('02')),false);
});
test('cro03 counts three own locations and carries one calamity',()=>{
 const g=fixture();to(g,'field',c('03'),c('16'),c('17'),f('16'));assert.equal(g.ritualReady(c('03')),false);
 to(g,'field',c('18'));assert.equal(g.ritualReady(c('03')),true);assert.equal(g.calamity(c('03')),1);
});
test('cro04 counts four distinct night followers, including sinful, not night location or ritual',()=>{
 const g=fixture();to(g,'field',c('04'),c('05'),c('06'),c('07'),c('16'),c('03'));assert.equal(g.ritualReady(c('04')),false);
 to(g,'field',c('10'));g.sin(c('10'));assert.equal(g.ritualReady(c('04')),true);
});
test('cro07 draws then forces both discards, but a failed draw prevents both',()=>{
 const g=fixture();to(g,'hand',c('07'),f('05'));
 const offset=g.trace.length;g.play(c('07'));assert.deepEqual(g.trace.slice(offset).filter(e=>['draw','discard'].includes(e.name)).map(e=>e.name),['draw','discard','discard']);
 const h=fixture();to(h,'hand',c('07'),f('05'));to(h,'discard',...h.cardsIn(0,'deck').map(c=>c.id));
 h.play(c('07'));assert.equal(h.card(f('05')).zone,'hand');
});
test('cro11 cannot accuse and only augments own spells by full groups of three night',()=>{
 const g=fixture();to(g,'field',c('11'),c('05'),c('06'),c('07'));assert.equal(g.condition(c('11'),'cannotAccuse'),true);
 assert.equal(g.calamity(c('21')),2);assert.equal(g.calamity(c('07')),3);assert.equal(g.calamity(f('21')),3);
});
test('cro13 destroys another follower before accusation entry, never itself',()=>{
 const g=fixture({accuse:o=>o.slice(0,1)});to(g,'hand',c('13'),f('21'));to(g,'field',c('05'));g.turn=1;g.play(f('21'));
 assert.equal(g.card(c('05')).zone,'discard');assert.equal(g.card(c('13')).zone,'field');assert.equal(g.card(c('13')).sin,true);
 assert.ok(g.trace.find(e=>e.name==='destroy').seq<g.trace.find(e=>e.name==='enter'&&e.id===c('13')).seq);
 const h=fixture({accuse:o=>o.slice(0,1)});to(h,'hand',c('13'),f('21'));h.turn=1;h.play(f('21'));assert.equal(h.card(c('13')).zone,'field');
});
test('cro14 recovers a different discard and prevents becoming sinful',()=>{
 const g=fixture();to(g,'hand',c('14'),c('06'),c('07'));to(g,'discard',c('08'));g.play(c('14'));
 assert.equal(g.card(c('08')).zone,'hand');assert.equal(g.card(c('14')).zone,'field');assert.equal(g.sin(c('14')),false);
});
test('cro14 may accuse, cancels the chant and enters without sin; Bell Tower still destroys it',()=>{
 for(const tower of [false,true]){
  const h=fixture({accuse:o=>o.slice(0,1)});to(h,'hand',c('14'),f('11'));h.turn=1;
  if(tower)to(h,'field',c('17'));
  const result=h.play(f('11'));
  assert.equal(result.cancelled,true);
  assert.equal(h.card(c('14')).zone,tower?'discard':'field');assert.equal(h.card(c('14')).sin,false);
  const e=h.trace.filter(e=>['effect-nullified','sin-prevented'].includes(e.name));
  assert.deepEqual(e.map(e=>e.name),['effect-nullified','sin-prevented']);
  assert.ok(h.trace.find(e=>e.name==='enter'&&e.id===c('14')).seq<e[1].seq);
 }
});
test('cro14 can raid twice without sin; other attackers and action payment remain normal',()=>{
 const g=fixture();to(g,'field',c('14'),c('05'),f('18'),f('17'));g.actions=2;
 assert.ok(g.raidPlans(0).some(plan=>plan.target===f('18')&&plan.ids.includes(c('14'))&&!plan.uncertain));
 g.attack(0,[c('14')],f('18'));
 g.attack(0,[c('14'),c('05')],f('17'));
 assert.equal(g.card(c('14')).sin,false);assert.equal(g.card(c('05')).sin,true);
 assert.equal(g.actions,0);assert.equal(g.card(f('18')).zone,'discard');assert.equal(g.card(f('17')).zone,'discard');
});
test('fox14 may accuse at voice 1, enters without sin, but does not get a normal-entry guard',()=>{
 const g=fixture({accuse:o=>o.slice(0,1)});to(g,'hand',c('21'),f('14'));to(g,'field',f('17'));
 assert.equal(g.voice(f('14'),'accuse'),1);assert.equal(g.play(c('21')).cancelled,true);
 assert.equal(g.card(f('14')).zone,'field');assert.equal(g.card(f('14')).sin,false);
 assert.equal(g.card(f('14')).guardTarget,null);assert.equal(g.card(f('17')).zone,'field');
 assert.ok(g.trace.some(e=>e.name==='sin-prevented'&&e.id===f('14')));
});
test('fox14 still cannot accuse above its voice and the immunity exception is not generic',()=>{
 const g=fixture({accuse:o=>o.slice(0,1)});to(g,'hand',c('21'),f('14'));to(g,'field',c('05'),c('06'),c('07'));
 assert.equal(g.play(c('21')).cancelled,false);assert.equal(g.card(f('14')).zone,'hand');
 const h=fixture({accuse:o=>o.slice(0,1)});to(h,'hand',c('21'),f('14'));
 h.handlers={...handlers,fox14:{...handlers.fox14,mayAccuseWhileImmune:false}};
 assert.throws(()=>h.play(c('21')),/Countering with a follower that cannot become sinful/);
 assert.equal(h.card(f('14')).zone,'hand');
});
test('Crow match formerly blocked by fox14 accusation replays to a terminal result',()=>{
 const opts={opponent:'crow',challenger:'white-fox',withTrace:true};
 const g=replay(2758,false,opts);assert.notEqual(g.outcome,'unresolved');
 const e=g.trace.find(e=>e.name==='counter-reveal'&&e.id.endsWith(':fox14'));
 assert.ok(e);assert.ok(g.trace.some(ev=>ev.seq>e.seq&&ev.name==='sin-prevented'&&ev.id===e.id));
});
test('cro15 rounds down decay count and enemy chooses their own discard',()=>{
 const g=fixture({ 'crow-discard':o=>o.slice(-1)});to(g,'field',c('09'),c('19'));to(g,'hand',c('15'),f('05'),f('06'));g.play(c('15'));
 assert.equal(g.card(f('05')).zone,'hand');assert.equal(g.card(f('06')).zone,'discard');
});
test('cro16 uses controller to destroy either player follower, once per two taboo',()=>{
 const g=fixture({'crow-destroy':o=>o.filter(x=>x.startsWith('1:')).slice(0,1)});to(g,'field',c('16'),c('08'),c('11'),f('05'),f('06'));g.locationAction(c('16'));
 assert.equal(g.card(f('05')).zone,'discard');assert.equal(g.card(f('06')).zone,'field');
 assert.equal(g.trace.find(e=>e.name==='choice'&&e.label==='crow-destroy').seat,0);
});
test('cro17 destroys the accuser only after entry and sin; canceled effect does not return',()=>{
 const g=fixture({accuse:o=>o.slice(0,1)});to(g,'field',c('17'));to(g,'hand',f('06'),c('05'));g.play(c('05'));
 assert.equal(g.card(f('06')).zone,'discard');
 assert.ok(g.trace.find(e=>e.name==='sin'&&e.id===f('06')).seq<g.trace.find(e=>e.name==='destroy'&&e.id===f('06')).seq);
 assert.equal(g.trace.some(e=>e.name==='trigger'&&e.id===c('05')),false);
});
test('cro18 reproduces official nested Priest → fledgling → Priest, gaining the fourth knowledge mid-chain',()=>{
 const g=fixture({'鴉司祭：選擇至多一名進場的手牌信徒':o=>o.includes(c('14'))?[c('14')]:[]});
 to(g,'field',c('18'),c('04'));to(g,'hand',c('06'),c('14'),c('05'),c('07'));to(g,'discard',c('08'));
 g.play(c('06'));
 assert.deepEqual(g.trace.filter(e=>e.name==='chant-direct').map(e=>e.id),[c('14'),c('06')]);
 assert.deepEqual(g.trace.filter(e=>e.name==='counter-window').map(e=>e.id),[c('06')]);
});
test('cro19 snapshots decay, recovers followers and destroys itself only after completing sequence',()=>{
 const g=fixture();to(g,'field',c('19'),c('02'));to(g,'discard',c('05'),c('06'));g.locationAction(c('19'));
 assert.equal(g.card(c('05')).zone,'hand');assert.equal(g.card(c('06')).zone,'hand');assert.equal(g.card(c('19')).zone,'discard');
 const h=fixture();to(h,'field',c('19'),c('02'));to(h,'discard',c('05'));h.locationAction(c('19'));
 assert.equal(h.card(c('05')).zone,'hand');assert.equal(h.card(c('19')).zone,'field');
});
test('cro20 recovers one spell per two discarded followers then destroys itself',()=>{
 const g=fixture();to(g,'field',c('20'));to(g,'discard',c('05'),c('06'),c('07'),c('21'),c('24'));g.locationAction(c('20'));
 assert.equal(g.cardsIn(0,'hand',c=>c.type==='spell').length,1);assert.equal(g.card(c('20')).zone,'discard');
});
test('cro21 locks +2 calamity before accusation and cannot choose leader',()=>{
 const g=fixture();to(g,'field',c('05'),c('06'),c('07'),f('01'),f('05'));to(g,'hand',c('21'));g.play(c('21'));
 const e=g.trace.find(e=>e.name==='counter-window'&&e.id===c('21'));
 assert.equal(e.doom,3);assert.ok(!g.trace.find(e=>e.label==='crow-destroy').options.includes(f('01')));
});
test('cro24 optional stardust chooses exile instead of destroy at resolution, never targets non-sinful',()=>{
 for(const mode of ['destroy','exile']){
  const g=fixture({'crow-stardust-mode':()=>[mode],[mode==='destroy'?'crow-destroy':'crow-exile']:o=>o.slice(0,2)});
  to(g,'field',c('05'),c('06'),c('07'),f('05'),f('06'),f('07'));to(g,'hand',c('24'));g.sin(f('05'));g.sin(f('06'));g.play(c('24'));
  assert.equal(g.card(f('05')).zone,mode==='destroy'?'discard':'exile');assert.equal(g.card(f('06')).zone,g.card(f('05')).zone);
  assert.equal(g.card(f('07')).zone,'field');
 }
});
test('full Crow prebuilt deterministically completes formerly blocked accusation and raid seeds',()=>{
 const swaps=[['fox05','fox13'],['fox11','fox09']];
 for(const [seed,first] of [[2756,false],[2756,true],[2760,false]]){
  const opts={opponent:'crow',swaps,withTrace:true};
  const valid=replay(seed,first,opts);
  assert.notEqual(valid.outcome,'unresolved');assert.equal(valid.trace.at(-1).name,'win');
  assert.equal(replay(seed,first,opts).traceSha256,valid.traceSha256);
 }
});
test('Crow-aware pilot prioritizes the three-location ritual using public state',()=>{
 const g=fixture();
 const base=require('../duel/policy.cjs'), tuned=require('../duel/crow-aware-policy.cjs');
 assert.equal(base.selectAction(g,0,g.legalActions(0)).id,c('02'));
 assert.equal(tuned.selectAction(g,0,g.legalActions(0)).id,c('03'));
 to(g,'field',c('03'),c('16'),c('17'));to(g,'hand',c('18'),c('05'));
 assert.equal(tuned.selectAction(g,0,g.legalActions(0)).id,c('18'));
});
test('formerly stopped Shigure replay destroys two own wilds and the available enemy follower',()=>{
 const pilot=require('../duel/crow-aware-policy.cjs');
 const g=replay(3315,false,{opponent:'crow',challenger:'white-fox',pilot,withTrace:true});
 assert.notEqual(g.outcome,'unresolved');
 const match=g.trace.find(e=>e.name==='choice'&&e.label==='fox23-destroy'&&e.turn===10);
 assert.equal(match.options.length,1);
 assert.equal(match.selected.length,1);
 const shigure=g.trace.find(e=>e.name==='stardust-extra'&&e.id==='1:fox23'&&e.turn===10);
 assert.deepEqual(g.trace.filter(e=>e.name==='destroy'&&e.seq>shigure.seq&&e.seq<match.seq).map(e=>e.id),['1:fox17','1:fox18']);
 assert.ok(g.trace.some(e=>e.name==='destroy'&&e.seq>match.seq&&e.id===match.selected[0]));
});
