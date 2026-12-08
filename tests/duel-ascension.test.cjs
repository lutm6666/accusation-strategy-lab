'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Game,IllegalMove,UnsupportedRule}=require('../duel/state.cjs');
const {catalogs}=require('../duel/decks.cjs');
const table=Object.fromEntries([...catalogs.vir,...catalogs.fox].map(c=>[c.id,{}]));
const fly='0:vir07',wild='0:vir08',med='0:vir17',know='0:vir16',dual='0:vir09',enemy='1:fox05';
function setup(extra={},chooser){
 const own=catalogs.vir.map(c=>c.id==='vir09'?{...c,symbols:['知識','醫藥']}:c);
 const handlers={...table,vir07:{ascension:true,ascensionNeeds:{知識:1,醫藥:1},chant(g,id){g.event('test-chant',{id});}},...extra};
 const g=new Game({decks:[own,catalogs.fox],handlers,shuffle:x=>x,choose:chooser??(x=>x.options.slice(0,x.min))});
 g.mulligan(0);g.mulligan(1);g.move(fly,'hand');
 return g;
}
function field(g,...ids){for(const id of ids)g.move(id,'field');}
const pay=(id,symbol)=>({id,symbol});
test('ascension spends one normal action and exiles both materials before a normal chant counter window',()=>{
 const g=setup();field(g,know,med);g.act({kind:'play',id:fly,payments:[pay(know,'知識'),pay(med,'醫藥')]});
 assert.equal(g.actions,0);assert.equal(g.card(fly).zone,'field');assert.equal(g.card(know).zone,'exile');assert.equal(g.card(med).zone,'exile');
 const events=g.trace.filter(e=>e.id===fly).map(e=>e.name);
 assert.ok(events.lastIndexOf('ascend-payment')<events.indexOf('play'));
 assert.ok(events.indexOf('play')<events.indexOf('counter-window'));assert.ok(events.includes('test-chant'));
});
test('one double-symbol card cannot pay twice; a leader or a card in hand cannot fund a slot',()=>{
 const g=setup();field(g,dual,'0:vir01');g.move(med,'hand');
 for(const payments of [[pay(dual,'知識'),pay(dual,'醫藥')],[pay(dual,'知識'),pay('0:vir01','醫藥')],[pay(dual,'知識'),pay(med,'醫藥')]]){
  assert.throws(()=>g.play(fly,payments),IllegalMove);assert.equal(g.actions,1);assert.equal(g.card(dual).zone,'field');
 }
 assert.ok(!g.legalActions(0).some(a=>a.id===fly));
});
test('normal-play generator uses distinct cards and lists optional alternative material sets',()=>{
 const g=setup();field(g,know,med,dual);const choices=g.legalActions(0).filter(a=>a.id===fly);
 assert.equal(choices.length,3);assert.ok(choices.every(a=>new Set(a.payments.map(p=>p.id)).size===2));
});
test('a wild-material follower pays exactly one slot, not ascension itself, and cannot replace symbols while sinful',()=>{
 const g=setup({vir08:{wildAscensionMaterial:true}});field(g,wild,med);g.sin(wild);
 assert.ok(!g.legalActions(0).some(a=>a.id===fly));g.sin(wild,false);
 const plan=g.legalActions(0).find(a=>a.id===fly);assert.deepEqual(plan.payments,[pay(wild,'知識'),pay(med,'醫藥')]);
});
test('ascension-only follower does not enter by effect and cannot accuse',()=>{
 const g=setup();assert.throws(()=>g.place(fly),UnsupportedRule);
 const h=setup({},({options,min})=>options.slice(0,min));h.turn=1;field(h,enemy);
 h.resolveCountered('chant',enemy,()=>true,0);
 assert.ok(!h.trace.findLast(e=>e.label==='accuse').options.includes(fly));assert.equal(h.card(fly).zone,'hand');
});
test('a paid guard immediately releases the protected location; it remains possible with a reduction',()=>{
 for(const reduced of [false,true]){
  const h=setup({vir08:{wildAscensionMaterial:true}});field(h,wild,med,know);h.guardTo(wild,know,1);
  if(reduced)h.mod(0,'ascensionReduction',1);
  h.play(fly,reduced?[pay(wild,'醫藥')]:[pay(wild,'知識'),pay(med,'醫藥')]);
  const unlink=h.trace.find(e=>e.name==='unguard'&&e.id===wild),entry=h.trace.find(e=>e.name==='enter'&&e.id===fly);
  assert.equal(h.actions,0);assert.equal(h.card(wild).zone,'exile');assert.equal(h.card(know).zone,'field');
  assert.equal(h.card(wild).guardTarget,null);assert.ok(unlink.seq<entry.seq);
  if(!reduced)assert.ok(unlink.seq<h.trace.find(e=>e.name==='exile'&&e.id===med).seq);
 }
});
test('paying a guarded location removes the link but not the guard, and chosen order is available',()=>{
 const h=setup({vir08:{wildAscensionMaterial:true}});field(h,wild,med,know);h.guardTo(wild,know,1);
 const plans=h.legalActions(0).filter(a=>a.id===fly&&a.payments.some(p=>p.id===know)&&a.payments.some(p=>p.id===med));
 assert.equal(plans.length,2);
 h.play(fly,[pay(know,'知識'),pay(med,'醫藥')]);
 assert.equal(h.card(wild).zone,'field');assert.equal(h.card(wild).guardTarget,null);
 assert.equal(h.card(know).zone,'exile');assert.equal(h.card(med).zone,'exile');
});
test('one reduction can remove either symbol; the remaining symbol still needs a compatible card',()=>{
 for(const chosen of [pay(know,'知識'),pay(med,'醫藥')]){
  const g=setup();field(g,know,med);g.mod(0,'ascensionReduction',1);
  assert.deepEqual(g.legalActions(0).filter(a=>a.id===fly).map(a=>a.payments),[[pay(know,'知識')],[pay(med,'醫藥')]]);
  assert.throws(()=>g.play(fly,[pay(know,'自然')]),IllegalMove);
  assert.throws(()=>g.play(fly,[pay(know,'醫藥')]),IllegalMove);
  assert.throws(()=>g.play(fly,[]),IllegalMove);
  assert.equal(g.actions,1);
  g.act({kind:'play',id:fly,payments:[chosen]});
  assert.equal(g.actions,0);assert.equal(g.card(chosen.id).zone,'exile');assert.equal(g.card(fly).zone,'field');
  assert.deepEqual(g.trace.find(e=>e.name==='ascend-reduction').symbols,[chosen.id===know?'醫藥':'知識']);
 }
});
test('reductions stack but stop at zero; fully reduced Ascension still uses an action',()=>{
 const g=setup();g.mod(0,'ascensionReduction',1);g.mod(0,'ascensionReduction',2);
 const plan=g.legalActions(0).find(a=>a.id===fly);
 assert.deepEqual(plan.payments,[]);g.act(plan);
 assert.equal(g.actions,0);assert.equal(g.cardsIn(0,'exile').length,0);assert.equal(g.card(fly).zone,'field');
 assert.deepEqual(g.trace.find(e=>e.name==='ascend-reduction').symbols,['知識','醫藥']);
});
test('wildcard after a reduction may pay either remaining printed symbol, not an unprinted symbol',()=>{
 const g=setup({vir08:{wildAscensionMaterial:true}});field(g,wild);g.mod(0,'ascensionReduction',1);
 const choices=g.legalActions(0).filter(a=>a.id===fly);
 assert.deepEqual(choices.map(x=>x.payments),[[pay(wild,'知識')],[pay(wild,'醫藥')]]);
 assert.throws(()=>g.play(fly,[pay(wild,'夜幕')]),IllegalMove);
});
test('unverified leave trigger during payment stops before spending or mutating material',()=>{
 const g=setup({vir11:{triggers:{fieldLeft(game){game.event('should-not-run');}}}});
 field(g,know,med,'0:vir11');
 const plan=g.legalActions(0).find(a=>a.id===fly);
 assert.throws(()=>g.act(plan),/pending leave\/exile trigger/);
 assert.equal(g.actions,1);assert.equal(g.card(know).zone,'field');assert.equal(g.card(med).zone,'field');assert.equal(g.card(fly).zone,'hand');
});
