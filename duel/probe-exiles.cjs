'use strict';
const {replay}=require('./match.cjs'),{matrix,unpack}=require('./probe-gate.cjs'),{catalogs}=require('./decks.cjs');
const {summarize}=require('./probe-cinnabar.cjs');
const pilot=require('./exiles-policy.cjs'),base=require('./policy.cjs'),h=require('./exiles.cjs');
const profile={pilots:[base,pilot],challengers:['fox-exiles','cinnabar-exiles','kitchen-exiles','kitchen-exiles-no-dog'],
 opponents:['white-fox','crow','moth','cinnabar'],
 coverage:catalogs.exi.map(c=>({id:c.id,source:c.sourceUrl,hooks:Object.keys(h[c.id]),tests:'tests/duel-exiles.test.cjs'}))};
if(require.main===module){
 const [seed,first,challenger,opponent,kind]=process.argv.slice(2);
 const out=seed==='--archives'?summarize(unpack(matrix(5100,25,challenger,profile),first)):seed?
  replay(Number(seed),first==='true',{challenger,opponent,pilot:kind==='base'?base:pilot,withTrace:true}):
  summarize(unpack(matrix(5100,25,undefined,profile)));
 process.stdout.write(JSON.stringify(out,null,2)+'\n');
}
