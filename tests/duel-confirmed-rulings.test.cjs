'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {Game}=require('../duel/state.cjs'), handlers=require('../duel/handlers.cjs');
const {catalogs,build}=require('../duel/decks.cjs');
const move=(g,z,...ids)=>ids.forEach(id=>g.move(id,z));
function game(a,b,pick={},first=0){
 const g=new Game({decks:[a,b].map(x=>catalogs[x]??x),handlers,shuffle:x=>x,random:()=>0,first,
  choose:q=>pick[q.label]?.(q)??q.options.slice(0,q.min)});
 g.mulligan(first);g.mulligan(1-first);
 move(g,'deck',...g.cardsIn(null,'hand',c=>c.type!=='ritual').map(c=>c.id));
 return g;
}
const emptyExcept=(g,seat,zone,keep)=>move(g,'discard',...g.cardsIn(seat,zone,c=>!keep.includes(c.id)).map(c=>c.id));

test('Appetizer stardust discards all remaining hand cards up to two, never switches to draw',()=>{
 for(const keep of [[],['1:fox06']]){
  const g=game('kit','fox',{'kitchen-appetizer-mode':()=>['discard']});
  move(g,'field','0:kit05','0:kit06','0:kit07','0:kit08');
  move(g,'hand','0:kit22',...keep);emptyExcept(g,1,'hand',keep);
  const deck=g.cardsIn(1,'deck').length;
  g.play('0:kit22');
  assert.equal(g.cardsIn(1,'hand').length,0);
  assert.equal(g.cardsIn(1,'deck').length,deck);
  for(const id of keep)assert.equal(g.card(id).zone,'discard');
  assert.equal(g.result,null);g.invariant();
 }
});

test('Chef three-symbol quick effect draws the last one or two cards for either recipient',()=>{
 const mix=build('kit','cen',catalogs.kit.slice(4,16).map(c=>c.id),
  ['cen05','cen06','cen07','cen08','cen14','cen15','cen16','cen17']);
 for(const [id,n] of [['cen14',1],['cen15',2],['cen16',2]])for(const who of ['self','enemy']){
  const g=game(mix,'fox',{'kitchen-draw-player':()=>[who]}),seat=Number(who==='enemy');
  move(g,'field','0:kit01','0:'+id);
  const remaining=g.cardsIn(seat,'deck').slice(0,n).map(c=>c.id);
  emptyExcept(g,seat,'deck',remaining);g.quick('0:kit01');
  assert.equal(g.card('0:'+id).zone,'discard');
  assert.equal(g.cardsIn(seat,'deck').length,0);
  assert.ok(remaining.every(c=>g.card(c).zone==='hand'));
  const e=g.trace.findLast(e=>e.name==='draw-shortfall');
  assert.deepEqual([e.seat,e.requested,e.drawn],[seat,3,n]);assert.equal(g.result,null);g.invariant();
 }
});

test('Snake Lady cannot choose exile or lose one offering when the two-card cost is unpaid',()=>{
 for(const count of [0,1]){
  const forbid=()=>assert.fail('An unpayable replacement must not be shown.');
  const g=game('cen','fox',{'cinnabar-snake-raid-mode':forbid,'cinnabar-snake-cost':forbid});
  move(g,'field','0:cen16','0:cen02','1:fox17');move(g,'hand','0:cen06');
  if(count)g.sacrifice('0:cen06','0:cen02');
  g.attack(0,['0:cen16'],'1:fox17');
  assert.equal(g.card('1:fox17').zone,'discard');
  assert.equal(g.card('0:cen06').zone,count?'sacrifice':'hand');
  assert.equal(g.card('0:cen16').sin,false);g.invariant();
 }
});

test('Sleeping Pills lets the caster order their triggers first, then the other player orders theirs',()=>{
 const deck=build('asy','dor',['asy05','asy06','asy07','asy08','asy09','asy10','asy11','asy12','asy13','asy21','exi06','asy15'],
  ['dor05','dor06','dor07','dor08','dor09','dor10','dor11','dor12']);
 for(const first of [0,1]){
  const g=game(deck,deck,{'asylum-sleep-sin-order':({seat,options})=>{
   assert.deepEqual(options,[seat+':asy09',seat+':exi06',seat+':dor12']);
   return [options[2],options[1],options[0]];
  }},first);
  for(const i of [0,1])move(g,'field',...[ 'asy09','asy10','exi06','dor12','dor05'].map(id=>i+':'+id));
  move(g,'hand',first+':asy21');g.play(first+':asy21');
  assert.deepEqual(g.trace.filter(e=>e.label==='asylum-sleep-sin-order').map(e=>e.seat),[first,1-first]);
  const trace=g.trace.filter(e=>e.name==='sin'||e.name==='exile');
  assert.deepEqual(trace.map(e=>e.name+':'+e.id),[first,1-first].flatMap(i=>[
   'sin:'+i+':dor12','sin:'+i+':exi06','exile:'+i+':exi06','sin:'+i+':asy09','exile:'+i+':asy09','sin:'+i+':dor05']));
  for(const i of [0,1])assert.equal(g.card(i+':asy10').sin,false);
  g.invariant();
 }
});

test('Nest Monastery repeats a chant after Black-Blood Doctor turns itself sinful',()=>{
 const g=game('cro','fox',{'烏血醫生：選擇一名場上信徒轉為罪惡':({options,game:g})=>[
  g.card('0:cro08').sin?options.find(id=>id==='1:fox06'):'0:cro08']});
 move(g,'field','0:cro18','0:cro04','0:cro06','0:cro14','1:fox06');move(g,'hand','0:cro08');
 g.play('0:cro08');
 assert.equal(g.card('0:cro08').sin,true);
 assert.equal(g.card('1:fox06').sin,true);
 assert.equal(g.trace.filter(e=>e.name==='monastery-repeat').length,1);
 assert.equal(g.trace.filter(e=>e.name==='counter-window'&&e.id==='0:cro08').length,1);
 assert.equal(g.triggerChant('0:cro08'),false);g.invariant();
});

test('Nest Monastery repeats the original chant after the source moves to the plot, without re-entry',()=>{
 const mix=build('cro','mot',catalogs.cro.slice(4,15).map(c=>c.id).concat('cro18'),
  ['mot05','mot06','mot07','mot08','mot09','mot10','mot18','mot19']);
 const g=game(mix,'fox',{'moth-to-plot':({game:g})=>[g.card('0:mot07').zone==='field'?'0:mot07':'1:fox06']});
 move(g,'field','0:cro18','0:cro04','0:cro06','0:cro14','0:mot05','0:mot18','1:fox06');move(g,'hand','0:mot07');
 g.play('0:mot07');
 assert.equal(g.card('0:mot07').zone,'plot');
 assert.equal(g.card('1:fox06').zone,'plot');
 assert.equal(g.trace.filter(e=>e.name==='enter'&&e.id==='0:mot07').length,1);
 assert.equal(g.trace.filter(e=>e.name==='monastery-repeat').length,1);g.invariant();
});

test('Night Deer filters out the slower Ascension follower before ranking legal candidates',()=>{
 const mixed=build('cen','dor',catalogs.cen.slice(4,15).map(c=>c.id).concat('cen19'),
  ['dor05','dor06','dor07','dor08','dor09','dor10','dor11','dor12']);
 const g=game('mot',mixed,{'moth-deer-minimum':({seat,options})=>{
  assert.equal(seat,1);assert.deepEqual(options,['1:dor12']);return options;
 }});
 move(g,'hand','0:mot06','1:cen13','1:dor12');
 g.play('0:mot06');
 assert.equal(g.card('1:cen13').zone,'hand');
 assert.equal(g.card('1:dor12').zone,'field');
 assert.equal(g.card('1:dor12').sin,true);
 g.invariant();
});
