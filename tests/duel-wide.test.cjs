'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {Game}=require('../duel/state.cjs');
const {catalogs,variants,build}=require('../duel/decks.cjs');
const {groups,wideWitnesses}=require('../duel/probe-wide.cjs');
const handlers=Object.assign({},...['crow','crow-prebuilt','kitchen','gate','virus','moth','cinnabar','fox-fixed','fox-followers','fox-sites-spells'].map(n=>require('../duel/'+n+'.cjs')));
const put=(g,z,...ids)=>{for(const id of ids)g.move(id,z);};
const selected=id=>({options})=>options.includes(id)?[id]:[];
function setup(deck,picks={}){
 const g=new Game({decks:[variants[deck],catalogs.cro],handlers,random:()=>0,shuffle:x=>x,choose:x=>picks[x.label]?picks[x.label](x):x.options.slice(0,x.min)});
 g.mulligan(0);g.mulligan(1);
 for(const q of g.cardsIn(null,'hand',x=>x.type!=='ritual'))g.move(q.id,'deck');
 return g;
}
const witness=(g,id)=>assert.ok(Object.hasOwn(wideWitnesses({trace:g.trace,seats:['custom','original']}),id));
test('three wide study lists use legal and distinct 4+12+8 slots',()=>{
 for(const [key,[name]] of Object.entries(groups)){
  const ids=variants[name].map(c=>c.id);
  assert.deepEqual(build(...key.split(':'),ids.slice(4,16),ids.slice(16)).map(c=>c.id),ids);
  assert.equal(new Set(ids).size,24);
 }
});
test('Moth/Cinnabar Bridge alone supplies the type required by Last Light',()=>{
 const g=setup('moth-cinnabar');
 put(g,'field','0:mot04','0:mot19','0:mot20','0:cen18','0:cen19');
 assert.equal(g.ritualReady('0:mot04'),false); // four non-bridges
 g.move('0:cen19','hand');g.move('0:cen17','field');
 assert.equal(g.ritualReady('0:mot04'),true);
 g.end('0:mot04');
 assert.equal(g.card('0:mot04').zone,'score');
 witness(g,'last_light_only_cinnabar_bridge');
});
test('Virus/Gate Occultist returns a Virus attachment for a fresh play, not direct attachment',()=>{
 const spell='0:vir19',host='1:cro05';
 const g=setup('virus-gate',{'gate-recover-spell':selected(spell),'virus-attach-vir19':selected(host)});
 put(g,'field','0:dor09',host);put(g,'discard',spell);
 g.triggerChant('0:dor09');
 assert.equal(g.card(spell).zone,'hand');assert.equal(g.card(spell).attachedTo,null);
 witness(g,'occultist_recovers_virus_attachment');
 g.play(spell);
 assert.equal(g.card(spell).attachedTo,host);
 assert.ok(g.trace.some(e=>e.name==='counter-window'&&e.id===spell));
});
test('Fox/Kitchen Apprentice places Lantern Parade without its normal guard or own chant',()=>{
 const g=setup('fox-kitchen',{'kitchen-search-zone':()=>['deck'],'kitchen-search-follower':selected('0:fox11'),guard:selected('0:fox18')});
 put(g,'field','0:kit10','0:kit06','0:fox18');
 g.triggerChant('0:kit10');
 assert.equal(g.card('0:fox11').zone,'field');assert.equal(g.card('0:fox11').guardTarget,null);
 assert.ok(!g.trace.some(e=>e.name==='execute'&&e.kind==='chant'&&e.id==='0:fox11'));
 witness(g,'apprentice_places_fox');
});
