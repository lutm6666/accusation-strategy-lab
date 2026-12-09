'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {discardEntries}=require('../play/table-demo.js');

test('public pile views keep each seat and zone separate and never read a hidden zone',()=>{
 const discard0={id:'d0'}, exile1={id:'e1'};
 const piles=[[discard0],[],[],[exile1]];
 const calls=[];
 const g={cardsIn(seat,zone){
  assert.ok(['discard','exile'].includes(zone));
  calls.push([zone,seat]);
  return piles[(zone==='discard'?0:2)+seat];
 }};
 assert.deepEqual(discardEntries(g),[
  {label:'棄牌區',sides:[[discard0],[]]},
  {label:'除外區',sides:[[],[exile1]]}
 ]);
 assert.deepEqual(calls,[['discard',0],['discard',1],['exile',0],['exile',1]]);
});
