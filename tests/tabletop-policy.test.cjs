'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const ai=require('../duel/tabletop-policy.cjs');
const kitchen=require('../duel/kitchen-policy.cjs');
const {session}=require('../play/session.cjs');
const basic=require('../duel/policy.cjs');
test('tabletop takes a currently legal ritual without peeking or adding illegal moves',()=>{
 const a={kind:'end',ritual:'1:fox02'},b={kind:'end',ritual:'1:fox03'};
 const g={calamity:id=>id===b.ritual?5:4,cardsIn(){throw Error('card zone not needed');}};
 assert.equal(ai.selectAction(g,1,[{kind:'end'},a,b,{kind:'play',id:'1:fox07'}]),b);
});
test('tabletop delegates Kitchen choices to its dedicated pilot using its public leader',()=>{
 const leader={printedId:'kit01',type:'leader',zone:'plot'};
 const g={cardsIn(seat,zone,filter){
  assert.equal(seat,1);assert.equal(zone,'plot');return [leader].filter(filter);
 }};
 const sentinel=()=>['fixture'];
 const original=kitchen.pick;
 try{
  kitchen.pick=sentinel;
  assert.deepEqual(ai.pick({game:g,seat:1}),['fixture']);
 }finally{kitchen.pick=original;}
});
test('new tabletop mode plays deterministic complete games; legacy save configurations remain available',()=>{
 const config={seed:13,first:0,player:'cro',opponent:'fox'};
 const run=level=>session({...config,level},[],{humanPilot:basic});
 const a=run('tabletop'), b=run('tabletop');
 assert.ok(a.game.result&&!a.stopped);
 assert.deepEqual(a.game.trace,b.game.trace);
 assert.ok(a.game.trace.some(e=>e.name==='execute'&&e.kind==='ritual'&&e.id.startsWith('1:'))||a.game.trace.some(e=>e.name==='ritual-complete'&&e.owner===1));
 for(const level of ['basic','resource'])assert.ok(run(level).game.result);
});
