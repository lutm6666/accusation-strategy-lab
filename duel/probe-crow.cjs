'use strict';
const assert=require('node:assert/strict');
const {replay}=require('./match.cjs');
const basePolicy=require('./policy.cjs');
const cases={
 whiteFox:{challenger:'white-fox'},
 custom:{},
 bridge:{swaps:[['fox05','fox13'],['fox11','fox09']]}
};
function sample(seedFirst=2756,seedCount=100,pilot=basePolicy){
 const results={policyId:pilot.policyId,seedFirst,seedCount,results:{}};
 for(const [k,options] of Object.entries(cases)){
   const data={complete:0,unresolved:0,stops:{},examples:{},rows:[]};
   for(let seed=seedFirst;seed<seedFirst+seedCount;seed++)for(const first of [false,true]){
     const g=replay(seed,first,{opponent:'crow',...options,pilot});
     const unresolved=g.outcome==='unresolved';
     const stop=unresolved?g.reason.message:null;
     const key=stop??'complete';
     data.rows.push([seed,first,unresolved?null:g.outcome,unresolved?stop:g.reason,g.traceSha256]);
     if(data.examples[key]===undefined)data.examples[key]={seed,challengerFirst:first,turn:g.turn,reason:g.reason};
     if(unresolved){data.unresolved++;data.stops[stop]=(data.stops[stop]||0)+1;}else data.complete++;
   }
   assert.equal(data.complete+data.unresolved,seedCount*2);
   results.results[k]=data;
 }
 return results;
}
function writeLedgers(dir, report=sample()){
 const fs=require('node:fs'), path=require('node:path');
 const codes=new Map([[null,0]]);
 for(const r of Object.values(report.results))for(const row of r.rows)
   if(!codes.has(row[3]))codes.set(row[3],codes.size);
 fs.mkdirSync(dir,{recursive:true});
 for(const [key,r] of Object.entries(report.results)){
   const header={columns:['seed','challengerFirst','outcome','reasonIndex','traceSha256'],reasons:[...codes.keys()]};
   const serialized=JSON.stringify(header).slice(0,-1)+',"rows":[\n'+
     r.rows.map(([a,b,c,d,e])=>JSON.stringify([a,b,c,codes.get(d),e])).join(',\n')+'\n]}\n';
   fs.writeFileSync(path.join(dir,'ledger-'+key+'.json'),serialized);
 }
}
if(require.main===module){
 const [deck,seed,first,policyName]=process.argv.slice(2);
 if(deck==='--ledgers'){
   assert.ok(seed,'Choose a directory for ledger output');
   writeLedgers(seed);
   process.exit(0);
 }
 if(deck)assert.ok(Object.hasOwn(cases,deck)&&/^(true|false)$/.test(first),'Use: node duel/probe-crow.cjs whiteFox|custom|bridge SEED true|false');
 assert.ok(!policyName||policyName==='crow-aware','Unknown policy');
 const pilot=policyName==='crow-aware'?require('./crow-aware-policy.cjs'):basePolicy;
 const out=deck?JSON.stringify(replay(Number(seed),first==='true',{opponent:'crow',...cases[deck],withTrace:true,pilot}),null,2):
   JSON.stringify(sample(),(key,v)=>key==='rows'?undefined:v,2);
 process.stdout.write(out+'\n');
}
module.exports={sample,writeLedgers};
