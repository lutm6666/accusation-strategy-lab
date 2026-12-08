'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {session,customDeck,raidFrom}=require('../play/session.cjs'),{replay}=require('../duel/match.cjs');
const pilot=require('../duel/policy.cjs');
const standard={seed:1,player:'fox',opponent:'cro',level:'basic',first:0};
test('interactive pauses reproduce the reference AI trace through a complete match',()=>{
 const model=session(standard,[],{humanPilot:pilot});
 const commands=[],calls=new Set();
 let status=session(standard,commands);
 while(status.prompt&&commands.length<200){
  const {game:g,prompt:p}=status;let answer;
  calls.add(p.label);
  if(p.kind==='mulligan')answer=pilot.openingMulligan(g,0);
  else if(p.kind==='choice')answer=pilot.pick({...p,game:g});
  else {
   const already=new Map();for(const e of g.trace)if(e.turn===g.turnNumber&&e.name==='action'&&e.action.id){
    already.set(e.action.id,1+(already.get(e.action.id)??0));
   }
   answer=p.options.indexOf(pilot.selectAction(g,0,g.legalActions(0).map(a=>p.options.find(b=>JSON.stringify(a)===JSON.stringify(b))),already));
   assert.notEqual(answer,-1);
  }
  commands.push({key:p.key,answer});status=session(standard,commands);
 }
 assert.ok(calls.has('accuse'));
 assert.equal(status.stopped,null);assert.ok(status.game.result);
 assert.deepEqual(status.game.trace,model.game.trace);
 const reference=replay(1,true,{challenger:'white-fox',opponent:'crow',withTrace:true});
 assert.deepEqual(status.game.trace,reference.trace);
});
test('opponent can go first; illegal or stale decisions never enter the engine',()=>{
 const config={...standard,first:1}, req=session(config).prompt;
 assert.equal(req.kind,'mulligan');
 assert.throws(()=>session(config,[{key:req.key,answer:['1:cro01']}]),/不合法/);
 assert.throws(()=>session(config,[{key:'old',answer:[]}]),/失效/);
 const next=session(config,[{key:req.key,answer:[]}]);
 assert.ok(next.game.trace.some(e=>e.name==='action'&&e.seat===1));
 assert.equal(next.prompt.seat,0);
 assert.equal(session(standard,[],{humanPilot:pilot,moveLimit:0}).stopped.kind,'limit');
});
test('browser bundle and server use the same opening, choices and terminal result',()=>{
 const sandbox=vm.createContext({});
 vm.runInContext(fs.readFileSync(require.resolve('../play/engine.bundle.js'),'utf8'),sandbox);
 const browser=sandbox.ACC_BATTLE;
 for(const args of [standard,{...standard,first:1,player:'cen',opponent:'kit'}]){
  const a=browser.session(args),b=session(args);
  assert.equal(JSON.stringify(a.prompt),JSON.stringify(b.prompt));
  assert.equal(JSON.stringify(a.game.trace),JSON.stringify(b.game.trace));
 }
 assert.throws(()=>customDeck({main:'fox',sub:'fox',mainIds:[],subIds:[]}),/格式/);
 assert.throws(()=>customDeck({main:'fox',sub:'cro',mainIds:['fox01'],subIds:[]}),/Illegal/);
});
test('human raids can include surplus voice but must obey solo and voice limits',()=>{
 const target='1:fox17',plan=[{target,holyWar:false,required:3,attackers:[{id:'a',voice:3},{id:'b',voice:1},{id:'c',voice:6,solo:true}]}];
 assert.deepEqual(raidFrom({target,holyWar:false,ids:['a','b']},plan).ids,['a','b']);
 assert.equal(raidFrom({target,holyWar:false,ids:['c','b']},plan),null);
 assert.equal(raidFrom({target,holyWar:false,ids:['b']},plan),null);
 assert.equal(raidFrom({target,holyWar:true,ids:['a']},plan),null);
});
test('White Robe Warrior asks for a site after normal play and applies exactly +2 only to the chosen site',()=>{
 const config={...standard,seed:13,first:1};
 const history=[];
 let current=session(config,history);
 const send=answer=>{history.push({key:current.prompt.key,answer});current=session(config,history);};
 const play=id=>{const i=current.prompt.options.findIndex(x=>x.kind==='play'&&x.id===id);assert.ok(i>=0);send(i);};
 const site='0:fox17',follower='0:fox09';
 send([]);play(site);play(follower);
 assert.equal(current.prompt.label,'guard');assert.deepEqual(current.prompt.options,[site]);
 assert.equal(current.game.guard(site),3);
 const skip=session(config,[...history,{key:current.prompt.key,answer:[]}]);
 assert.equal(skip.game.guard(site),3);assert.equal(skip.game.card(follower).guardTarget,null);
 send([site]);
 assert.equal(current.game.guard(site),5);assert.equal(current.game.card(follower).guardTarget,site);
 assert.ok(current.game.trace.some(e=>e.name==='guard'&&e.id===follower&&e.target===site&&e.n===2));
});
