'use strict';
const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ai=require('../duel/tabletop-tactics-policy.cjs'),old=require('../duel/tabletop-combo-policy.cjs');
const {session}=require('../play/session.cjs');
const {Game}=require('../duel/state.cjs'),handlers=require('../duel/handlers.cjs'),{catalogs}=require('../duel/decks.cjs');
function fixture(left='fox',right='cro'){
 const g=new Game({decks:[catalogs[left],catalogs[right]],handlers,first:0,shuffle:x=>x,random:()=>.5,choose:req=>req.options.slice(0,req.min)});
 g.mulligan(0);g.mulligan(1);g.actions=2;
 return g;
}
test('uses a printed source to meet a real ritual threshold without executing any projected effects',()=>{
 const g=fixture();
 for(const id of ['fox03','fox08','fox14','fox17'])g.move('0:'+id,'field');
 g.move('0:fox18','hand'); g.move('0:fox19','hand');
 const visible=Object.create(g);
 visible.cardsIn=(seat,zone,predicate)=>{
  if(zone==='hand'||zone==='plot')a.equal(seat,0,'no opposing hidden cards');
  return g.cardsIn(seat,zone,predicate);
 };
 const options=g.legalActions(0).filter(x=>x.kind==='play'&&['0:fox18','0:fox19'].includes(x.id));
 a.equal(options.length,2);a.equal(g.ritualReady('0:fox03'),false);
 const before=g.trace.length;
 const action=ai.selectAction(visible,0,options,new Map());
 a.equal(action.id,'0:fox18');a.equal(g.trace.length,before);
 g.act(action);
 a.equal(g.ritualReady('0:fox03'),true);
 a.equal(ai.selectAction(g,0,g.legalActions(0),new Map()).ritual,'0:fox03');
});
test('prioritizes removing a location supporting a ready enemy ritual on match point',()=>{
 const g=fixture();
 g.move('1:cro02','score');
 for(const id of ['cro03','cro16','cro17','cro18'])g.move('1:'+id,'field');
 for(const id of ['fox12','fox13'])g.move('0:'+id,'field');
 g.move('0:fox17','hand');a.equal(g.ritualReady('1:cro03'),true);
 const legal=g.legalActions(0);
 const target=ai.selectAction(g,0,legal,new Map());
 a.ok(legal.some(x=>x===target));
 a.equal(target.kind,'attack');
 g.act(target);
 a.equal(g.ritualReady('1:cro03'),false);
});
test('advanced frontend and native games share the full trace; prior policy retains its original trace',()=>{
 const sandbox=vm.createContext({});
 vm.runInContext(fs.readFileSync(require.resolve('../play/engine.bundle.js'),'utf8'),sandbox);
 for(const [level,player,opponent,seed] of [['tabletop4','cro','fox',92657],['tabletop4','fox','cro',92654],['tabletop3','fox','cro',92654]]){
  const config={level,player,opponent,seed,first:0};
  const x=session(config,[],{humanPilot:old}),y=sandbox.ACC_BATTLE.session(config,[],{humanPilot:old});
  a.equal(x.stopped,null);a.ok(x.game.result);
  a.equal(JSON.stringify(x.game.trace),JSON.stringify(y.game.trace));
 }
});
test('V4 retains the unmodified faction plans exactly',()=>{
 for(const opponent of ['dor','mot','vir','cen']){
  const config={seed:92660,first:1,player:'fox',opponent};
  const run=level=>session({...config,level},[],{humanPilot:old});
  a.deepEqual(run('tabletop4').game.trace,run('tabletop3').game.trace);
 }
});
