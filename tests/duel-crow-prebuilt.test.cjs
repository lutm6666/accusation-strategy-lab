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
test('cro14 recovers a different discard, cannot become sinful, unconfirmed accusation stops',()=>{
 const g=fixture();to(g,'hand',c('14'),c('06'),c('07'));to(g,'discard',c('08'));g.play(c('14'));
 assert.equal(g.card(c('08')).zone,'hand');assert.equal(g.card(c('14')).zone,'field');assert.equal(g.sin(c('14')),false);
 const h=fixture({accuse:o=>o.slice(0,1)});to(h,'hand',c('14'),f('11'));h.turn=1;
 assert.throws(()=>h.play(f('11')),/cannot become sinful/);assert.equal(h.card(c('14')).zone,'hand');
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
test('full Crow prebuilt reaches an audited terminal result and retains a deterministic unresolved boundary',()=>{
 const swaps=[['fox05','fox13'],['fox11','fox09']];
 const valid=replay(2756,false,{opponent:'crow',swaps,withTrace:true});
 assert.equal(valid.outcome,'original_win');assert.equal(valid.trace.at(-1).name,'win');
 const stopped=replay(2756,true,{opponent:'crow',swaps});
 assert.equal(stopped.outcome,'unresolved');assert.match(stopped.reason.context.id,/cro14$/);
});
