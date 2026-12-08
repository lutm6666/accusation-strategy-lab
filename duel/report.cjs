'use strict';
// Rebuild machine-readable pilot artifacts from executable rules, not a manually edited result table.
const fs=require('node:fs');
const path=require('node:path');
const {batch,replay,coverage}=require('./match.cjs');
const batches=[[10,1],[100,6],[1000,56],[1000,556],[1000,1056]];
const into=process.argv[2];
if(!into)throw Error('Usage: node duel/report.cjs OUTPUT_DIRECTORY');
fs.mkdirSync(into,{recursive:true});
function write(name,value){
 fs.writeFileSync(path.join(into,name),JSON.stringify(value,null,2)+'\n');
}
const probes=[];let firstComplete=null;
search:for(let seed=1;seed<=80;seed++)for(const customFirst of [false,true]){
 const {hooksUsed,...attempt}=replay(seed,customFirst);probes.push(attempt);
 if(attempt.outcome!=='unresolved'){
   firstComplete=replay(seed,customFirst,{withTrace:true});
   break search;
 }
}
if(!firstComplete)throw Error('No model-validated terminal in first 80 seeds; no batch was run');
write('first-complete.json',firstComplete);
write('card-coverage.json',coverage());
const actual=batches.map(([n,seed])=>batch(n,seed));
const example=actual.flatMap(s=>s.games).find(g=>g.outcome==='unresolved');
if(example)write('example-stop.json',replay(example.seed,example.customFirst,{withTrace:true}));
else fs.rmSync(path.join(into,'example-stop.json'),{force:true});
const tally={};
const columns=['seed','customFirst','outcome','reasonIndex','turn','traceSha256','stopCardId'];
for(const s of actual){
 const reasonFor=g=>typeof g.reason==='string'?g.reason:g.reason.message;
 const reasons=[...new Set(s.games.map(reasonFor))];
 const rows=s.games.map(g=>[g.seed,g.customFirst,g.outcome,reasons.indexOf(reasonFor(g)),g.turn,g.traceSha256,
   g.reason?.context?.origin?.printedId??g.reason?.context?.id?.split(':').at(-1)??null]);
 const top={policy:s.policy,reasons,columns};
 fs.writeFileSync(path.join(into,'attempts-'+s.seedFirst+'.json'),
   JSON.stringify(top,null,2).slice(0,-2)+',\n  "rows": [\n'+rows.map(r=>'    '+JSON.stringify(r)).join(',\n')+'\n  ]\n}\n');
 for(const g of s.games)for(const [card,counts] of Object.entries(g.hooksUsed??{}))for(const [hook,n] of Object.entries(counts)){
   const row=(tally[card]??={});row[hook]=(row[hook]??0)+n;
 }
}
write('hook-observations.json',tally);
const {seed,customFirst,outcome,turn,actions,events}=firstComplete;
write('summary.json',{scope:'白狐神社官方預組 vs 白狐神社＋鴉教團（穩穩蓋場）',node:process.version,policy:actual[0].policy,
 probes,firstComplete:{seed,customFirst,outcome,turn,actions,events},stages:actual.map(({games,...rest})=>rest)});
