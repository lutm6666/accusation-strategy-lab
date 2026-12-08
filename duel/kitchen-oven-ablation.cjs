'use strict';
const fs=require('node:fs');
const path=require('node:path');
const baseline=require('./kitchen-policy.cjs');
const {replay}=require('./match.cjs');
function saltLast(input){
 const picks=baseline.pick(input);
 return input.label==='kitchen-oven-three'?
  [...picks].sort((a,b)=>Number(a.endsWith(':kit07'))-Number(b.endsWith(':kit07'))):picks;
}
const pilot={...baseline,policyId:'public-kitchen-oven-salt-last-v1',pick:saltLast};
function study(logDir){
 if(logDir)fs.mkdirSync(logDir,{recursive:true});
 const result={policy:pilot.policyId,batches:{}};
 for(const challenger of ['kitchen','kitchen-moth','kitchen-crow','moth-kitchen'])for(const opponent of ['white-fox','crow']){
  const name=[baseline.policyId,challenger,opponent].join('--');
  const source=path.join(__dirname,'../review/kitchen-pilot/oven/ledgers',name+'.jsonl');
  const rows=fs.readFileSync(source,'utf8').trim().split('\n').map(JSON.parse);
  const s={pairedValid:0,baselineWins:0,saltLastWins:0,lossToWin:0,winToLoss:0,unresolved:[],ovenIncomplete:0,traceChanged:0};
  for(const [seed,first,before,hash] of rows){
   const g=replay(seed,first,{challenger,opponent,pilot,withTrace:true});
   if(logDir)fs.writeFileSync(path.join(logDir,[challenger,opponent,seed,Number(first)].join('-')+'.json'),JSON.stringify(g)+'\n');
   if(before==='unresolved'||g.outcome==='unresolved'){
    s.unresolved.push({seed,first,before,after:g.outcome,reason:g.reason});continue;
   }
   s.pairedValid++;
   s.ovenIncomplete+=g.trace.filter(e=>e.name==='oven-incomplete').length;
   s.traceChanged+=Number(hash!==g.traceSha256);
   if(before==='custom_win')s.baselineWins++;
   if(g.outcome==='custom_win')s.saltLastWins++;
   if(before!==g.outcome)s[before==='original_win'?'lossToWin':'winToLoss']++;
  }
  result.batches[[challenger,opponent].join('/')]=s;
 }
 return result;
}
if(require.main===module)process.stdout.write(JSON.stringify(study(process.argv[2]),null,2)+'\n');
module.exports={saltLast,study};
