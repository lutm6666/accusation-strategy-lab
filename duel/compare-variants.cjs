'use strict';
const assert=require('node:assert/strict');
const {replay}=require('./match.cjs');
const v1=require('./policy.cjs');
const ritual=require('./ritual-policy.cjs');

// Trade low printed-volume development slots for more guard/accusation support.
// A shared [seed, seat] member is the unit of comparison; do not compare runs
// with differently oriented games, and keep all stopped outcomes separate.
const candidates={
  guard:[['fox05','fox15'],['fox11','fox09']],
  bridge:[['fox05','fox13'],['fox11','fox09']],
  combined:[['fox05','fox15'],['fox11','fox09'],['fox17','fox13']]
};
function run(pilot,swaps,start,seedCount){
  const games=new Map();
  for(let seed=start;seed<start+seedCount;seed++)for(const customFirst of [false,true]){
    const g=replay(seed,customFirst,{pilot,swaps});
    games.set(seed+':'+Number(customFirst),g);
  }
  return games;
}
function summarize(baseline,games){
  assert.equal(games.size,baseline.size);
  const result={attempts:games.size,pairedValid:0,baselineWins:0,variantWins:0,
    gain:0,loss:0,baselineStops:[],variantStops:[],bySeat:{first:{valid:0,baselineWins:0,variantWins:0},second:{valid:0,baselineWins:0,variantWins:0}}};
  for(const [key,g] of games){
    const b=baseline.get(key);
    assert.ok(b&&b.seed===g.seed&&b.customFirst===g.customFirst);
    for(const [side,row] of [['baseline',b],['variant',g]])if(row.outcome==='unresolved')
      result[side+'Stops'].push({seed:row.seed,customFirst:row.customFirst,reason:row.reason});
    if(g.outcome==='unresolved'||b.outcome==='unresolved')continue;
    result.pairedValid++;
    const seat=result.bySeat[g.customFirst?'first':'second']; seat.valid++;
    const before=b.outcome==='custom_win',after=g.outcome==='custom_win';
    if(before){result.baselineWins++;seat.baselineWins++;}
    if(after){result.variantWins++;seat.variantWins++;}
    if(after&&!before) result.gain++;
    if(before&&!after) result.loss++;
  }
  return result;
}
function compare(){
  const tuning={seedFirst:1556,seedCount:200,policy:v1.policyId,results:{}};
  const baseline=run(v1,[],tuning.seedFirst,tuning.seedCount);
  for (const [key,swaps] of Object.entries(candidates)) {
    tuning.results[key]=summarize(baseline,run(v1,swaps,tuning.seedFirst,tuning.seedCount));
  }
  // Ignore incomplete candidates; a stopped game is not a loss or a draw.
  const qualified=Object.keys(candidates).filter(k=>tuning.results[k].pairedValid===tuning.results[k].attempts);
  const selected=qualified.sort((a,b)=>tuning.results[b].variantWins-tuning.results[a].variantWins||a.localeCompare(b))[0]??null;
  const validation={seedFirst:1756,seedCount:500,results:{}};
  if(selected)for(const pilot of [v1,ritual]){
    const base=run(pilot,[],validation.seedFirst,validation.seedCount);
    validation.results[pilot.policyId]=summarize(base,run(pilot,candidates[selected],validation.seedFirst,validation.seedCount));
  }
  return {candidates,tuning,selected,validation};
}
if(require.main===module)process.stdout.write(JSON.stringify(compare(),null,2)+'\n');
module.exports={compare,summarize};
