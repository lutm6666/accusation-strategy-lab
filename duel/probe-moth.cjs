'use strict';
const {replay}=require('./match.cjs');
const {matrix,unpack}=require('./probe-gate.cjs');
const {catalogs}=require('./decks.cjs');
const pilot=require('./moth-policy.cjs');
const base=require('./policy.cjs');
const h=require('./moth.cjs');
const profile={faction:'moth',pilots:[base,pilot],challengers:['moth','moth-fox','moth-gate','fox-moth','gate-moth'],reverse:true,
 coverage:catalogs.mot.map(c=>({id:c.id,source:c.sourceUrl,hooks:Object.keys(h[c.id]??{}),tests:'tests/duel-moth.test.cjs',...(c.id==='mot03'?{openingTiming:h[c.id].openingTiming??'unresolved'}:{})}))};
if(require.main===module){
 const [seed,first,challenger,opponent,kind]=process.argv.slice(2);
 const out=seed==='--archives'?unpack(matrix(3956,50,challenger,profile),first):seed?
  replay(Number(seed),first==='true',{challenger,opponent,pilot:kind==='base'?base:pilot,withTrace:true}):
  unpack(matrix(3956,50,undefined,profile));
 process.stdout.write(JSON.stringify(out,null,2)+'\n');
}
