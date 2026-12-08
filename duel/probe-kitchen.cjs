'use strict';
const {replay}=require('./match.cjs');
const {matrix,unpack}=require('./probe-gate.cjs');
const {catalogs}=require('./decks.cjs');
const pilot=require('./kitchen-policy.cjs');
const base=require('./policy.cjs');
const h=require('./kitchen.cjs');
const profile={pilots:[base,pilot],challengers:['kitchen','kitchen-moth','kitchen-crow','moth-kitchen'],
 coverage:catalogs.kit.map(c=>({id:c.id,source:c.sourceUrl,hooks:Object.keys(h[c.id]??{}),tests:'tests/duel-kitchen.test.cjs'}))};
if(require.main===module){
 const [seed,first,challenger,opponent,kind]=process.argv.slice(2);
 const out=seed==='--archives'?unpack(matrix(4006,50,challenger,profile),first):seed?
  replay(Number(seed),first==='true',{challenger,opponent,pilot:kind==='base'?base:pilot,withTrace:true}):
  unpack(matrix(4006,50,undefined,profile));
 process.stdout.write(JSON.stringify(out,null,2)+'\n');
}
