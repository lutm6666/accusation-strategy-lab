'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {session}=require('../play/session.cjs');
const {summarize,compare,replaceable}=require('../play/match-review.js');
const config={seed:13,first:1,player:'fox',opponent:'cro',level:'basic'};
function finish(){
 const commands=[];let r=session(config,[]);
 for(let i=0;r.prompt&&i<100;i++){
  const p=r.prompt,answer=p.kind==='action'?p.options.findIndex(a=>a.kind==='end'&&!a.ritual):p.options.slice(0,p.min);
  commands.push({key:p.key,answer});r=session(config,commands);
 }
 return {commands,r};
}
test('terminal review follows a replayable legal game and does not disclose draws',()=>{
 const {commands,r}=finish();
 assert.ok(r.game.result);assert.equal(r.stopped,null);
 const report=summarize(r.game,commands);
 assert.ok(report.turns.length>1);
 assert.ok(report.turns.some(t=>t.decisions.length));
 assert.ok(report.turns.some(t=>t.unused>0));
 assert.ok(report.pivots.length);
 for(const t of report.turns)for(const {line} of t.events)if(/抽 \d 張/.test(line))assert.match(line,/^(你|電腦)抽 \d+ 張(?:（牌庫空）)?$/);
});
test('same prefix produces different immediate outcomes without changing the saved game',()=>{
 const {commands,r}=finish(), snapshot=JSON.stringify(commands), key=summarize(r.game,commands).turns.flatMap(t=>t.decisions).find(k=>k.kind==='action');
 const prefix=session(config,commands.slice(0,key.i));
 const alternative=replaceable(prefix.prompt,commands[key.i].answer).find(n=>prefix.prompt.options[n]?.kind==='play');
 const diff=compare(session,config,commands,key.i,alternative);
 assert.ok(diff);
 assert.ok(diff.variant.seats[0].hand<diff.actual.seats[0].hand);
 assert.equal(compare(session,config,commands,key.i,4000),null);
 assert.equal(snapshot,JSON.stringify(commands));
});
