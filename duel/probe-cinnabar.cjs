'use strict';
const {replay}=require('./match.cjs'),{matrix,unpack}=require('./probe-gate.cjs'),{catalogs}=require('./decks.cjs');
const pilot=require('./cinnabar-policy.cjs'),base=require('./policy.cjs'),h=require('./cinnabar.cjs');
const profile={pilots:[base,pilot],challengers:['cinnabar','cinnabar-gate','cinnabar-gate-ascension','cinnabar-virus'],
 opponents:['white-fox','crow','virus'],
 coverage:catalogs.cen.map(c=>({id:c.id,source:c.sourceUrl,hooks:Object.keys(h[c.id]),tests:'tests/duel-cinnabar.test.cjs'}))};
function summarize(report){
 for(const batch of Object.values(report.batches)){
  const groups={};
  for(const {reason,count,seed,first,turn} of Object.values(batch.issues)){
   const k=reason.message;
   groups[k]??={count:0,seed,first,turn,source:reason.context?.origin?.printedId??null};
   groups[k].count+=count;
  }
  batch.issues=groups;
 }
 return report;
}
if(require.main===module){
 const [seed,first,challenger,opponent,kind]=process.argv.slice(2);
 const out=seed==='--archives'?summarize(unpack(matrix(4800,25,challenger,profile),first)):seed?
  replay(Number(seed),first==='true',{challenger,opponent,pilot:kind==='base'?base:pilot,withTrace:true}):
  summarize(unpack(matrix(4800,25,undefined,profile)));
 process.stdout.write(JSON.stringify(out,null,2)+'\n');
}

module.exports={summarize};
