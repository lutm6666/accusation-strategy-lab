'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {run,witnesses}=require('../duel/probe-replication.cjs');
test('replication panel uses identical seeds and both seats with independent control runs',()=>{
 const result=run(undefined,1);
 assert.deepEqual(run(undefined,1),result);
 assert.equal(Object.keys(result.batches).length,12);
 for(const [key,row] of Object.entries(result.batches)){
  assert.equal(row.custom.valid+row.custom.stopped,2);
  assert.equal(row.prebuilt.valid+row.prebuilt.stopped,2);
  assert.ok(row.customOnlyWins+row.prebuiltOnlyWins<=row.bothValid);
  for(const side of Object.values(result.seats[key+'/custom']))
   assert.equal(side.valid+side.stopped,1);
 }
});
test('replication witnesses require the correct owner and matching resolved event',()=>{
 const trace=[
  {name:'choice',label:'cinnabar-direct-spell',seat:1,selected:['1:dor20']},
  {name:'spell-direct',id:'1:dor20'},
  {name:'choice',label:'cinnabar-direct-spell',seat:1,selected:['1:dor21']},
  {name:'spell-direct',id:'0:dor21'},
  {name:'guard',id:'0:mot13',target:'0:vir13'},
  {name:'guard',id:'1:mot13',target:'1:vir13'},
  {name:'choice',label:'moth-raid-sacrifice',seat:1,selected:['1:mot09']},
  {name:'sacrifice',ritual:'1:vir03',id:'1:mot09'}
 ];
 assert.deepEqual(witnesses({seats:['original','custom'],trace}),{
  toad_directly_triggers_gate_spell:0,moth_follower_guards_virus_location:5,moth_raid_offers_card_to_virus_ritual:6
 });
});
