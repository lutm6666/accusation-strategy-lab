'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../data/catalog.js');
require('../strategy.js');
const {factions}=require('../data/factions.json');
test('eight faction introductions publish the same distinct plan as the data file',()=>{
 const guides=globalThis.ACC_GUIDES;
 assert.equal(guides.length,8);
 assert.equal(factions.length,8);
 assert.equal(new Set(factions.map(f=>f.game_plan)).size,8);
 for(const [i,f] of factions.entries()){
  const [name,box,theme,opening,mid,pit,key,pace,plan]=guides[i];
  assert.deepEqual([name,box,theme,opening,mid,pit,key,pace,plan],
   [f.name,f.box,f.theme,f.opening,f.mid,f.pit,f.key_cards,f.pace,f.game_plan]);
  const rituals=globalThis.ACC_CARDS.filter(c=>c.faction===name&&c.type==='儀式'&&plan.includes('「'+c.name+'」'));
  assert.ok(rituals.length>=2,name+' plan should name at least two actual ritual routes');
 }
});
