'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {format}=require('../play/card-effects.js'),saves=require('../play/match-save.js'),{session}=require('../play/session.cjs');
const groups=['fox','cro','dor','asy','mot','kit','vir','cen','exi'];
const all=groups.flatMap(k=>require('../data/card-rules/'+k+'.json'));
test('all 213 card faces retain all effect branches and top-level ordered steps',()=>{
 assert.equal(all.length,213);let stars=0;
 for(const card of all){
  const sections=format(card).sections;
  assert.equal(sections.length,card.effects.length,card.id);
  for(const [i,e] of card.effects.entries()){
   assert.equal(sections[i].steps.length,e.operations.length,e.id);
   if(e.kind==='stardust'){stars++;assert.ok(sections[i].meta.some(m=>m.includes(String(e.activation.amount))),e.id);}
  }
 }
 assert.equal(stars,42);
 const wolf=format(all.find(c=>c.id==='fox09'));
 assert.match(wolf.sections[0].steps[0].text,/守護 \+2/);
 assert.match(wolf.sections[1].steps[0].text,/襲擊聲量/);
 const rat=format(all.find(c=>c.id==='vir24'));
 assert.match(rat.note,/印刷聲量/);
 assert.match(rat.sections[1].meta.join(' '),/嚴格大於/);
});
test('one local slot keeps game configuration, pending choice and draft across reload',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const config={seed:13,first:1,player:'fox',opponent:'cro',level:'basic'};
 const commands=[];
 let r=session(config,commands);
 const next=answer=>{commands.push({key:r.prompt.key,answer});r=session(config,commands);};
 const play=id=>next(r.prompt.options.findIndex(a=>a.kind==='play'&&a.id===id));
 next([]);play('0:fox17');play('0:fox09');
 assert.equal(r.prompt.label,'guard');
 const draft={key:r.prompt.key,ids:['0:fox17']};
 assert.equal(saves.write(storage,config,commands,'paused',draft),true);
 const {data}=saves.read(storage);
 assert.deepEqual(data.draft,draft);
 assert.deepEqual(session(data.config,data.commands).prompt,r.prompt);
 assert.equal(session(data.config,[...data.commands,{key:data.draft.key,answer:data.draft.ids}]).game.guard('0:fox17'),5);
 assert.equal(saves.read({getItem(){throw Error('private storage');}}).status,'unavailable');
});
const {fieldBadges,playFrames}=require('../play/table-demo.js');
const names={follower:'信徒',location:'地點',spell:'魔法'};
test('board badges use live identity, guard, sin, and retain symbols with multiplicity',()=>{
 const g={guard:()=>7};
 const c={type:'follower',volume:3,sin:true,zone:'field',symbols:['醫藥','醫藥','灰燼']};
 assert.deepEqual(fieldBadges(g,c,names),{
  identity:'信徒',status:'罪惡',stat:'聲 3',
  symbols:[{name:'醫藥',n:2},{name:'灰燼',n:1}]
 });
 assert.deepEqual(fieldBadges(g,{...c,type:'location',locationType:'荒野',sin:false},names),{
  identity:'荒野',status:null,stat:'守 7',symbols:[{name:'醫藥',n:2},{name:'灰燼',n:1}]
 });
 assert.equal(fieldBadges(g,{...c,type:'spell',attachedTo:'host'},names).identity,'附著');
 assert.equal(fieldBadges(g,{...c,sin:false,guardTarget:'place'},names).status,'駐守');
});
test('animation uses only new public plays and field arrivals, not draws or static snapshots',()=>{
 const cfg={seed:13,first:1,player:'fox',opponent:'cro',level:'basic'};
 const commands=[];
 let r=session(cfg,commands);
 const next=answer=>{commands.push({key:r.prompt.key,answer});r=session(cfg,commands);};
 const play=id=>next(r.prompt.options.findIndex(a=>a.kind==='play'&&a.id===id));
 next([]);
 assert.ok(playFrames(r.game,0).some(x=>x.seat===1));
 const start=r.game.trace.length;play('0:fox17');
 assert.deepEqual(playFrames(r.game,start),[{id:'0:fox17',seat:0,type:'location',lands:true}]);
 const before=r.game.trace.length;play('0:fox09');
 assert.equal(r.prompt.label,'guard');
 assert.deepEqual(playFrames(r.game,before),[{id:'0:fox09',seat:0,type:'follower',lands:true}]);
 assert.deepEqual(playFrames(r.game,r.game.trace.length),[]);
});
test('both plot zones expose public cards but only legal player actions mark a card playable',()=>{
 const {plotEntries}=require('../play/table-demo.js');
 const g=session({seed:13,first:1,player:'fox',opponent:'cro',level:'basic'},[]).game;
 const own=plotEntries(g,0,[]),opp=plotEntries(g,1,[]);
 assert.equal(own.length,1);assert.equal(opp.length,1);
 assert.equal(own[0].card.type,'leader');assert.equal(own[0].locked,true);
 assert.equal(opp[0].card.type,'leader');assert.equal(opp[0].locked,true);
 assert.equal(own[0].playable,false);assert.equal(opp[0].playable,false);
 // Construct an unlocked UI fixture without changing the real session.
 const fixture={cardsIn:(...a)=>g.cardsIn(...a),unlocked:()=>true};
 const actions=[...own,...opp].map(({card})=>({id:card.id,kind:'play'}));
 assert.equal(plotEntries(fixture,0,actions)[0].playable,true);
 assert.equal(plotEntries(fixture,1,actions)[0].playable,false);
});
