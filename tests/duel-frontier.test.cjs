'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {Game}=require('../duel/state.cjs');
const {catalogs,variants,build}=require('../duel/decks.cjs');
const {study,witnesses}=require('../duel/probe-frontier.cjs');
const handlers=Object.assign({},...['crow','crow-prebuilt','kitchen','asylum','moth','cinnabar','fox-fixed','fox-followers','fox-sites-spells'].map(n=>require('../duel/'+n+'.cjs')));
const put=(g,z,...ids)=>{for(const id of ids)g.move(id,z);};
function setup(deck,rival,picks={}){
 const g=new Game({decks:[deck,rival],handlers,random:()=>0,shuffle:x=>x,choose:x=>picks[x.label]?picks[x.label](x):x.options.slice(0,x.min)});
 g.mulligan(0);g.mulligan(1);
 for(const q of g.cardsIn(null,'hand',x=>x.type!=='ritual'))g.move(q.id,'deck');
 return g;
}
test('each frontier list obeys fixed leader and rituals plus legal 12/8 slots',()=>{
 for(const [key,[name]] of Object.entries(study)){
  const ids=variants[name].map(c=>c.id);
  assert.deepEqual(build(...key.split(':'),ids.slice(4,16),ids.slice(16)).map(c=>c.id),ids);
  assert.equal(new Set(ids).size,24);
 }
});
test('Crow/Kitchen Apprentice can place a Crow follower without consuming Black Funeral discard stock',()=>{
 const g=setup(variants['crow-kitchen'],catalogs.fox,{'kitchen-search-zone':()=>['deck'],'kitchen-search-follower':({options})=>options.includes('0:cro09')?['0:cro09']:[]});
 put(g,'field','0:cro02','0:kit06','0:kit10');
 put(g,'discard','0:cro05','0:cro07','0:cro10','0:kit08');
 g.triggerChant('0:kit10');
 assert.equal(g.card('0:cro09').zone,'field');
 assert.equal(g.cardsIn(0,'discard',c=>c.type==='follower').length,4);
 assert.equal(g.ritualReady('0:cro02'),true);
 assert.ok(Object.hasOwn(witnesses({trace:g.trace,seats:['custom','original']}),'apprentice_places_crow'));
});
test('Asylum/Moth Night Deer enables a later legal Holy War against its exact victim',()=>{
 const g=setup(variants['asylum-moth'],catalogs.fox);
 put(g,'field','0:mot06','0:mot09');put(g,'hand','1:fox05');
 g.triggerChant('0:mot06');assert.equal(g.card('1:fox05').sin,true);
 assert.equal(g.attackTargetAllowed(0,'1:fox05',false),false);
 assert.equal(g.attackTargetAllowed(0,'1:fox05',true),true);
 g.attack(0,['0:mot09'],'1:fox05',{holyWar:true});
 assert.equal(g.card('1:fox05').zone,'discard');
 assert.ok(Object.hasOwn(witnesses({trace:g.trace,seats:['custom','original']}),'deer_target_holy_war'));
});
test('Cinnabar/Fox three Nature protect a Cinnabar ritual until the threshold is lost',()=>{
 const g=setup(variants['cinnabar-fox'],catalogs.cro);
 put(g,'field','0:cen04','0:fox10','0:fox18','0:fox08');
 assert.equal(g.symbols(0,'自然'),3);
 assert.equal(g.destroy('0:cen04'),false);
 assert.equal(g.exile('0:cen04'),false);
 g.exile('0:fox08');
 assert.equal(g.symbols(0,'自然'),2);
 assert.equal(g.destroy('0:cen04'),true);assert.equal(g.card('0:cen04').zone,'discard');
});
