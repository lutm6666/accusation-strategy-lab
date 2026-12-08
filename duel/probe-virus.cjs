'use strict';
const {replay}=require('./match.cjs'),{matrix,unpack}=require('./probe-gate.cjs'),{catalogs}=require('./decks.cjs');
const pilot=require('./virus-policy.cjs'),base=require('./policy.cjs'),h=require('./virus.cjs');
const profile={pilots:[base,pilot],challengers:['virus','virus-moth','virus-asylum','virus-asylum-draw'],
 opponents:['white-fox','crow','kitchen'],
 coverage:catalogs.vir.map(c=>({id:c.id,source:c.sourceUrl,hooks:Object.keys(h[c.id]),tests:'tests/duel-virus.test.cjs'}))};
if(require.main===module){
 const [seed,first,challenger,opponent,kind]=process.argv.slice(2);
 const out=seed==='--archives'?unpack(matrix(4500,50,challenger,profile),first):seed?
  replay(Number(seed),first==='true',{challenger,opponent,pilot:kind==='base'?base:pilot,withTrace:true}):
  unpack(matrix(4500,50,undefined,profile));
 process.stdout.write(JSON.stringify(out,null,2)+'\n');
}
