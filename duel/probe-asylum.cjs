'use strict';
const {replay}=require('./match.cjs');
const {matrix,unpack}=require('./probe-gate.cjs');
const {catalogs}=require('./decks.cjs');
const pilot=require('./asylum-policy.cjs');
const base=require('./policy.cjs');
const h=require('./asylum.cjs');
const profile={faction:'asylum',pilots:[base,pilot],challengers:['asylum','asylum-gate','asylum-crow'],
 coverage:catalogs.asy.map(c=>({id:c.id,source:c.sourceUrl,hooks:Object.keys(h[c.id]??{}),tests:'tests/duel-asylum.test.cjs'}))};
if(require.main===module){
 const [seed,first,challenger,opponent,kind]=process.argv.slice(2);
 const out=seed==='--archives'?unpack(matrix(3906,50,challenger,profile),first):seed?
  replay(Number(seed),first==='true',{challenger,opponent,pilot:kind==='base'?base:pilot,withTrace:true}):
  unpack(matrix(3906,50,undefined,profile));
 process.stdout.write(JSON.stringify(out,null,2)+'\n');
}
