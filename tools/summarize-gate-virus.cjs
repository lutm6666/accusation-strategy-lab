'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {marks}=require('./audit-duel-interactions.cjs'),{variants}=require('../duel/decks.cjs');
const [ledgers,traces]=process.argv.slice(2);
if(!ledgers||!traces)throw Error('Usage: node tools/summarize-gate-virus.cjs LEDGER_DIR TRACE_DIR');
const policies=['public-board-heuristic-v1','public-gate-resource-v1','public-gate-virus-reuse-v1'];
const names=['gate-virus','gate-virus-library'];
const read=k=>fs.readFileSync(path.join(ledgers,k.join('--')+'.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
const batches={},interactions={};
for(const policy of policies)for(const rival of ['white-fox','crow','virus']){
 const [a,b]=names.map(n=>read([policy,n,rival]));assert.equal(a.length,b.length);
 const row={gamesPerList:a.length,factoryWins:0,libraryWins:0,factoryOnlyWins:0,libraryOnlyWins:0,stoppedPairs:0};
 for(const [i,[seed,first,outcome]] of a.entries()){
  const [seed2,first2,outcome2]=b[i];assert.deepEqual([seed,first],[seed2,first2]);
  if([outcome,outcome2].includes('unresolved')){row.stoppedPairs++;continue;}
  row.factoryWins+=outcome==='custom_win';row.libraryWins+=outcome2==='custom_win';
  row.factoryOnlyWins+=outcome==='custom_win'&&outcome2!=='custom_win';
  row.libraryOnlyWins+=outcome2==='custom_win'&&outcome!=='custom_win';
 }
 batches[[policy,rival].join('/')]=row;
}
for(const file of fs.readdirSync(traces).filter(f=>f.endsWith('.json')).sort()){
 const policy=policies.find(p=>file.startsWith(p+'-'));assert.ok(policy,file);
 const r=JSON.parse(fs.readFileSync(path.join(traces,file),'utf8'));
 const name=file.includes('gate-virus-library-')?'gate-virus-library':'gate-virus';
 const stat=(interactions[policy]??={})[name]??={validGames:0,stoppedGames:0,factoryRecastGames:0,example:null};
 if(r.outcome==='unresolved'){stat.stoppedGames++;continue;}
 stat.validGames++;
 if(marks(r).has('factory-recast-discard')){
  stat.factoryRecastGames++;
  stat.example??={file,seed:r.seed,first:r.customFirst,traceSha256:r.traceSha256};
 }
}
const lists=Object.fromEntries(names.map(k=>[k,variants[k].map(c=>c.id)]));
console.log(JSON.stringify({seedStart:5400,seedEnd:5449,swapSeats:true,lists,batches,interactions},null,2));
