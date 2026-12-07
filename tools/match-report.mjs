// Report verified engine outputs only. This program is not a duel engine.
import fs from 'node:fs';
const file=process.argv[2];
if(!file){
 console.log(JSON.stringify({status:'blocked_no_validated_duel_engine',attempted:0,winRate:null,unresolved:0,required:['verified turn/zone/target/trigger processing','seat-swapped paired seeds','declared pilot policy','resolved terminal outcome or explicit unsupported_rule']},null,2));process.exit(0);
}
const x=JSON.parse(fs.readFileSync(file,'utf8'));
if(!x.engineVersion||!x.policy||!x.customDeck||!x.prebuiltDeck||!Array.isArray(x.games)||!x.games.length)throw Error('需要引擎版本、決策策略、兩副固定牌表和非空逐局紀錄');
const seats=new Map(), counts={custom_win:0,prebuilt_win:0,draw:0,unresolved:0};
for(const g of x.games){
 if(g.seed==null||typeof g.customFirst!=='boolean'||!g.reason||!Object.hasOwn(counts,g.outcome))throw Error('每局需種子、先手、有效結果、判定原因');
 const key=String(g.seed);const s=seats.get(key)??new Set();
 if(s.has(g.customFirst))throw Error('同一種子、同一先後手不能重複');s.add(g.customFirst);seats.set(key,s);counts[g.outcome]++;
}
if([...seats.values()].some(s=>s.size!==2))throw Error('每個種子須交換先後手各跑一次');
const n=x.games.length, complete=!counts.unresolved;
console.log(JSON.stringify({status:complete?'engine_results_reported':'contains_unresolved_games',alwaysLabel:'model results, not real-world playtests',engineVersion:x.engineVersion,policy:x.policy,attempted:n,...counts,winRate:complete?counts.custom_win/n:null,customWinRateUnresolvedBounds:[counts.custom_win/n,(counts.custom_win+counts.unresolved)/n],note:'Bounds are unresolved-outcome bounds, not sampling confidence intervals.'},null,2));
