'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {session}=require('../play/session.cjs');
const {progress}=require('../play/ritual-progress.js');
const groups=['cro','fox','dor','asy','mot','kit','vir','cen'];
function prepare(faction){
 const r=session({seed:28,first:0,player:faction,opponent:'cro',level:'basic'},[]);
 const g=r.game;g.mulligan(0,[]);g.mulligan(1,[]);
 return g;
}
const conditions=c=>c.effects.find(e=>e.kind==='ritual').conditions;
test('view-only conditions agree with the engine for all 24 rituals in changing boards',()=>{
 let n=0;
 for(const faction of groups){
  const g=prepare(faction);
  const rituals=require('../data/card-rules/'+faction+'.json').filter(c=>c.type==='儀式');
  for(const c of rituals)g.move('0:'+c.id,'field');
  const inspect=()=>{
   const acts={kind:'action',options:g.legalActions(0)};
   const oldLength=g.trace.length;
   for(const r of rituals){
    const id='0:'+r.id, card=g.card(id), p=progress(g,card,conditions(r),acts);
    assert.equal(p.fit,g.ritualReady(id),r.name);
    assert.equal(p.canEnd,p.fit,r.name);
    n++;
   }
   assert.equal(g.trace.length,oldLength);
  };
  inspect();
  for(const c of g.cardsIn(0,null,x=>['hand','deck'].includes(x.zone)&&['follower','location'].includes(x.type))){
   g.move(c.id,'field');
   inspect();
  }
 }
 assert.ok(n>=24*10);
});
test('progress distinguishes discounts, resolved requirements, exceeded cap, and a ritual lock',()=>{
 const g=prepare('fox'),id='0:fox03';
 const ritual=require('../data/card-rules/fox.json').find(c=>c.id==='fox03');
 const rows=conditions(ritual);
 assert.equal(progress(g,g.card(id),rows,null),null);
 g.move(id,'field');g.move('0:fox18','field');g.move('0:fox17','field');
 let p=progress(g,g.card(id),rows,null);
 assert.equal(p.rows[0].current,4);
 assert.equal(p.remaining,1);
 const before=g.cardsIn(0,'deck')[0];g.sacrifice(before.id,id);
 p=progress(g,g.card(id),rows,{kind:'action',options:g.legalActions(0)});
 assert.equal(p.remaining,0);assert.equal(p.discount,1);assert.equal(p.canEnd,true);
 g.turnLocks.set('0:ritual',g.turnNumber);
 assert.match(progress(g,g.card(id),rows,{kind:'action',options:g.legalActions(0)}).status,/禁止/);
 const m=prepare('mot'),mid='0:mot03';
 const other=require('../data/card-rules/mot.json').find(c=>c.id==='mot03');m.move(mid,'field');
 for(const c of m.cardsIn(1,null,x=>x.type==='follower').slice(0,5))m.move(c.id,'field');
 p=progress(m,m.card(mid),conditions(other),null);
 assert.equal(p.rows[0].operator,'lte');assert.equal(p.rows[0].gap,2);
});
