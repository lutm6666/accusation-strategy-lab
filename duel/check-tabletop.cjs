'use strict';
// Deterministic CPU diagnostic: compare the same seat, matchup and seeds.
// These fixed seeds are a regression panel, not an estimate of human win rate.
const {session,factions}=require('../play/session.cjs');
const baseline=require('./policy.cjs'), old=require('./replication-policy.cjs'), next=require('./tabletop-policy.cjs');
const presets={basic:baseline,resource:old,tabletop:next};
const independent=process.argv.includes('--holdout');
const opponents=independent?['asy','mot','cen']:['fox','cro','dor'];
const start=independent?12100:12000;
const out={seeds:[start,start+5],opponents,runs:{}};
for(const [name,policy] of Object.entries(presets)){
 const stats={runs:0,finished:0,stopped:0,withAttempt:0,withCompletion:0,readyMissedAtEnd:0,readyDeferred:0,deckLoss:0,byFaction:{}};
 for(const side of Object.keys(factions)){
  const label=stats.byFaction[side]={runs:0,attempt:0,complete:0};
  for(const opponent of opponents.filter(x=>x!==side))
  for(let seed=start;seed<=start+5;seed++)for(const first of [0,1]){
   const probe={...policy,selectAction(g,s,legal,played){
    const result=policy.selectAction(g,s,legal,played);
    if(legal.some(a=>a.kind==='end'&&a.ritual)&&!result.ritual){
     if(result.kind==='end')stats.readyMissedAtEnd++;
     else stats.readyDeferred++;
    }
    return result;
   }};
   const r=session({player:side,opponent,seed,first,level:'basic'},[],{humanPilot:probe});
   stats.runs++;label.runs++;
   if(r.stopped||!r.game.result){stats.stopped++;continue;}
   stats.finished++;
   if(r.game.trace.some(e=>e.name==='execute'&&e.kind==='ritual'&&e.id.startsWith('0:'))){stats.withAttempt++;label.attempt++;}
   if(r.game.trace.some(e=>e.name==='ritual-complete'&&e.owner===0)){stats.withCompletion++;label.complete++;}
   if(r.game.result.winner===1&&r.game.result.reason==='empty-deck-ritual-not-executed')stats.deckLoss++;
  }
 }
 out.runs[name]=stats;
}
console.log(JSON.stringify(out,null,2));
