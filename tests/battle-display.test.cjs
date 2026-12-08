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
