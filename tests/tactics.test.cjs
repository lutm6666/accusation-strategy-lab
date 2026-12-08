'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {suggest}=require('../play/tactics.js');
const {session}=require('../play/session.cjs');
const cfg={seed:13,first:1,player:'fox',opponent:'cro',level:'basic'};
const finishMulligan=()=>{
 const r=session(cfg,[]);
 return session(cfg,[{key:r.prompt.key,answer:[]}]);
};
const preventHidden=(g,announced)=>{
 const checks=[];
 const read=(seat,zone)=>{
  checks.push([seat,zone]);
  assert.ok(seat===0&&['hand','field','plot','discard','score','deck'].includes(zone)||seat===1&&['field','score'].includes(zone),seat+':'+zone);
  if(zone==='deck')return {length:g.cardsIn(seat,zone).length}; // No identity retrieval allowed.
  return g.cardsIn(seat,zone);
 };
 const visible={get trace(){throw Error('Hints must not access the hidden trace');},turn:g.turn,actions:g.actions,stopped:g.stopped,result:g.result,cardsIn:read,
  registry:{get(id){assert.equal(id,announced);return g.registry.get(id);}}};
 return {visible,checks};
};
test('action hints use existing legal indexes and present different paths without hidden reads',()=>{
 const {game,prompt}=finishMulligan();
 assert.equal(prompt.kind,'action');
 const {visible,checks}=preventHidden(game);
 const r=suggest(visible,prompt);
 assert.ok(r.paths.length>=2);
 assert.ok(new Set(r.paths.map(x=>x.path)).size>=2);
 assert.ok(r.paths.every(p=>prompt.options[p.answer]&&p.why));
 assert.ok(checks.some(([s,z])=>s===0&&z==='hand'));
 assert.equal(checks.some(([s,z])=>s===1&&['hand','deck'].includes(z)),false);
 const enemyHidden=game.cardsIn(1,'deck')[0];
 enemyHidden.name='TEST OPponent hidden name';
 enemyHidden.symbols=['非法讀取'];
 assert.deepEqual(suggest(visible,prompt),r);
});
test('hints explain an in-hand symbol contribution while still recommending only legal choices',()=>{
 const {game}=finishMulligan(),id='0:fox03',play='0:fox17';
 game.move(id,'field');game.move(play,'hand');
 const prompt={kind:'action',options:game.legalActions(0)};
 const conditionsLoader=(id)=>require('../data/card-rules/fox.json').find(c=>c.id===id)?.effects.find(e=>e.kind==='ritual')?.conditions;
 const {paths}=suggest(preventHidden(game).visible,prompt,{getConditions:conditionsLoader});
 const playHint=paths.find(x=>x.path==='推進儀式');
 assert.equal(prompt.options[playHint.answer].id,play);
 assert.match(playHint.why,/稻魂祭.*自然/);
});
test('optional accusation distinguishes a publicly announced threat from deciding to pass',()=>{
 const {game}=finishMulligan();
 const announced='1:cro03';game.move('1:cro02','field');game.complete('1:cro02');game.move(announced,'field');
 const legal=game.cardsIn(0,'hand').find(c=>c.type==='follower').id;
 const p={kind:'choice',label:'accuse',seat:0,source:announced,min:0,options:[legal],
  window:{id:announced,kind:'ritual',doom:1}};
 const r=suggest(preventHidden(game,announced).visible,p);
 assert.deepEqual(r.paths.map(x=>x.answer),[[legal],[]]);
 assert.match(r.paths[0].path,/第二/);
 assert.match(r.reminders[0],/群鴉風暴/);
 assert.deepEqual(suggest(preventHidden(game,announced).visible,{...p,source:'1:cro24'}),{paths:[],reminders:[]});
});
test('empty-deck advice does not recommend a known losing pass and ignores other prompts',()=>{
 const {game}=finishMulligan();for(const x of game.cardsIn(0,'deck'))game.move(x.id,'discard');
 const prompt={kind:'action',options:[{kind:'end'}]};
 const r=suggest(preventHidden(game).visible,prompt);
 assert.equal(r.paths.length,0);
 assert.match(r.reminders[0],/牌庫已空/);
 assert.deepEqual(suggest(preventHidden(game).visible,{kind:'choice',label:'guard',options:[]}),{paths:[],reminders:[]});
});
