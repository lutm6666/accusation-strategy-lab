'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {summarize}=require('../deck-feedback.js');

const card=(id,type='信徒',faction='白狐神社')=>({id,type,faction});
const fixed=[card('lead','教主'),...Array.from({length:3},(_,i)=>card('ritual'+i,'儀式'))];

test('draft distribution updates both Exile allocations without displaying premature draw odds',()=>{
 const exile=card('exi','信徒','放逐者'),spell=card('s','魔法');
 const noOdds=()=>assert.fail('opening odds on incomplete deck');
 let d=summarize({must:fixed,m:[exile],s:[spell],valid:false},noOdds);
 assert.deepEqual(d.main,{exiles:1,remaining:11});
 assert.deepEqual(d.sub,{exiles:0,remaining:7});
 assert.equal(d.total,6);
 assert.equal(d.drawSize,2);
 assert.deepEqual(d.types.map(({total,chance})=>[total,chance]),[[1,null],[0,null],[1,null],[3,null],[1,null]]);
 d=summarize({must:fixed,m:[],s:[spell,exile],valid:false},noOdds);
 assert.deepEqual(d.main,{exiles:0,remaining:12});
 assert.deepEqual(d.sub,{exiles:1,remaining:6});
});

test('legal 24-card list passes only shufflable counts to the existing three-card opening calculator',()=>{
 const m=Array.from({length:12},(_,i)=>card('m'+i,i<7?'信徒':'地點'));
 const s=Array.from({length:8},(_,i)=>card('s'+i,i<6?'信徒':'魔法'));
 const calls=[];
 const d=summarize({must:fixed,m,s,valid:true},(...args)=>{
  calls.push(args);const [n,k]=args;
  return {hits:1-((n-k)*(n-k-1)*(n-k-2))/(n*(n-1)*(n-2))};
 });
 assert.deepEqual(calls,[[20,13,3,1],[20,5,3,1],[20,2,3,1]]);
 assert.deepEqual(d.types.map(x=>[x.type,x.total]),[['信徒',13],['地點',5],['魔法',2],['儀式',3],['教主',1]]);
 assert.equal((d.types[0].chance*100).toFixed(1),'96.9');
 assert.equal(d.types[3].chance,null);
 assert.equal(d.types[4].chance,null);
});
