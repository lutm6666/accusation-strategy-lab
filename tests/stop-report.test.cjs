'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {summary}=require('../play/stop-report.js');
const config={seed:18201,first:0,level:'tabletop'},labels=['門教團','紫靈山'];
test('safety stop reports Chinese timing, revealed cards and reproducible setup, without hidden choices',()=>{
 const registry=new Map([
  ['1:kit22',{name:'開胃菜',printedId:'kit22',owner:1,zone:'limbo'}],
  ['1:fox08',{name:'不應顯示的手牌',printedId:'fox08',owner:1,zone:'hand'}],
  ['0:dor06',{name:'不應顯示的供品',printedId:'dor06',owner:0,zone:'sacrifice'}]
 ]);
 const trace=[{name:'action',turn:14,action:{kind:'play',id:'1:kit22'}},{name:'play',id:'1:kit22'}];
 const game={registry,trace,turn:1,turnNumber:14};
 const context={turn:14,seat:0,id:'1:fox08',against:'0:dor06',origin:{id:'1:kit22',handler:'starExtra'}};
 const s=summary({game,stopped:{kind:'rule',context,message:'Partial multi-draw requires a case-specific ruling'},config,labels,commandCount:28});
 assert.match(s.report,/開胃菜（kit22）/);
 assert.match(s.report,/第 14 回合 · 電腦回合 · 出牌 → 星塵強化/);
 assert.match(s.report,/種子碼：18201/);
 assert.match(s.report,/玩家操作數：28/);
 assert.doesNotMatch(s.report,/fox08|dor06|不應顯示/);
 const other=summary({game,stopped:{kind:'rule',context,message:'unknown boundary 1:fox08 0:dor06'},config});
 assert.match(other.report,/unknown boundary 未公開卡牌 未公開卡牌/);
 assert.doesNotMatch(other.report,/fox08|dor06/);
});
test('a generic safety limit is reported without inventing a card or ruling',()=>{
 const s=summary({game:{registry:new Map(),trace:[],turn:0,turnNumber:8},stopped:{kind:'limit',message:'安全上限'},config,labels});
 assert.match(s.report,/原因：安全上限/);
 assert.match(s.report,/引擎未提供單一卡牌/);
});
test('seed 10 passes the former Night Deer stop in Node and in the browser bundle',()=>{
 const {session}=require('../play/session.cjs');
 const vm=require('node:vm'),fs=require('node:fs');
 const browser=vm.createContext({});
 vm.runInContext(fs.readFileSync(require.resolve('../play/engine.bundle.js'),'utf8'),browser);
 const config={seed:10,first:0,player:'mot',opponent:'cen',level:'tabletop'};
 const rows=[['mulligan',1,12,'mulligan',null,[]],['action',1,27,'action',null,1],
  ['action',1,32,'action',null,0],['action',3,62,'action',null,0],
  ['choice',4,83,'accuse','1:cen10',['0:mot10']],['choice',4,96,'accuse','1:cen23',['0:mot11']],
  ['action',5,109,'action',null,0],['action',7,139,'action',null,3]];
 const commands=rows.map(row=>({key:JSON.stringify(row.slice(0,5)),answer:row[5]}));
 for(const play of [session,browser.ACC_BATTLE.session]){
  const {game,stopped,prompt}=play(config,commands);
  assert.equal(stopped,null);
  assert.equal(game.result,null);
  assert.equal(game.card('1:cen14').zone,'hand');
  assert.ok(game.trace.some(e=>e.name==='reveal-hand'&&e.turn===7&&e.ids.includes('1:cen14')));
  assert.equal(prompt.kind,'action');
  assert.equal(prompt.key,'["action",7,149,"action",null]');
  game.invariant();
 }
});
