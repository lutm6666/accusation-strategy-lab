'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {frames,revealMs}=require('../play/table-cues.js');
const {session}=require('../play/session.cjs');
test('resolution cues preserve public event order and never name an offering or draw',()=>{
 const trace=[
  {name:'draw',id:'hidden-draw'},
  {name:'play',id:'a',type:'follower',seat:0},
  {name:'guard',id:'a',target:'loc',n:2},
  {name:'deconstruct',id:'b',target:'rit',n:1},
  {name:'sacrifice',id:'hidden-offering',ritual:'rit',faceDown:true},
  {name:'attack',ids:['a','b'],target:'loc',total:7,guard:6,holyWar:true},
  {name:'destroy-prevented',id:'p'},
  {name:'destroy',id:'loc'},
 ];
 const all=frames({trace},0);
 assert.deepEqual(all.map(x=>x.kind),['face','guard','deconstruct','sacrifice','attack','destroy']);
 assert.equal(all[0].ms,revealMs);assert.equal(revealMs,2400);
 assert.equal(all[4].label,'聖戰襲擊');
 assert.deepEqual(all[4].sources,['a','b']);
 assert.equal(all[3].target,'rit');assert.deepEqual(all[3].sources,[]);
 assert.doesNotMatch(JSON.stringify(all),/hidden-draw|hidden-offering/);
 assert.deepEqual(frames({trace},trace.length),[]);
});
test('never previews an ascension before its play event and keeps its actual material count',()=>{
 const trace=[{name:'ascend-reduction',id:'unplayed',symbols:['自然']},{name:'exile',id:'m'},{name:'ascend-payment',id:'unplayed',material:'m'}];
 assert.deepEqual(frames({trace},0).map(x=>x.kind),['exile']);
 assert.doesNotMatch(JSON.stringify(frames({trace},0)),/unplayed/);
 const from=trace.length;
 trace.push({name:'play',id:'unplayed',type:'follower',seat:1});
 assert.deepEqual(frames({trace},from),[{kind:'face',id:'unplayed',type:'follower',seat:1,ms:2400,ascend:true,n:1,reduction:1}]);
});
test('a real paid follower play shows its face before the guard prompt, then guard only after confirmation',()=>{
 const config={seed:13,first:1,player:'fox',opponent:'cro',level:'basic'},commands=[];
 let r=session(config,commands);
 function step(answer){const from=r.game.trace.length;commands.push({key:r.prompt.key,answer});r=session(config,commands);return frames(r.game,from);}
 function play(id){return step(r.prompt.options.findIndex(a=>a.kind==='play'&&a.id===id));}
 step([]);play('0:fox17');
 assert.deepEqual(play('0:fox09').map(x=>[x.kind,x.id]),[['face','0:fox09']]);
 assert.equal(r.prompt.label,'guard');
 assert.deepEqual(step(['0:fox17']).map(x=>[x.kind,x.sources,x.target]),[['guard',['0:fox09'],'0:fox17']]);
});
