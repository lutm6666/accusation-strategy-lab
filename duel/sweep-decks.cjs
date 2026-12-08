'use strict';
const assert=require('node:assert/strict');
const {pairs,decks}=require('../data/pairings.json');
const prior=require('../review/wide-pairs/coverage.json').directions;
const anchors={
 cro:['cro06','cro09','cro10','cro13','cro16','cro19','cro21','cro23'],
 fox:['fox05','fox06','fox07','fox08','fox11','fox14','fox17','fox18'],
 dor:['dor05','dor06','dor07','dor09','dor11','dor15','dor19','dor24'],
 asy:['asy07','asy09','asy12','asy13','asy14','asy15','asy16','asy23'],
 mot:['mot05','mot06','mot09','mot11','mot13','mot17','mot19','mot20'],
 kit:['kit06','kit08','kit09','kit10','kit13','kit17','kit18','kit23'],
 vir:['vir06','vir09','vir10','vir11','vir13','vir17','vir19','vir23'],
 cen:['cen05','cen06','cen07','cen08','cen11','cen12','cen19','cen24']
};
const weights={
 cro:{夜幕:2,凋零:2.4},fox:{野性:1.6,自然:2,夜幕:1.6,知識:.7},
 dor:{知識:2.2,煉金:2.2,凋零:.6},asy:{醫藥:2.5,夜幕:1.6,煉金:.6},
 mot:{自然:2,灰燼:2,煉金:.7},kit:{凋零:2,灰燼:2,禁忌:1.6,自然:1.3},
 vir:{自然:1.6,醫藥:1.15,知識:1.1},cen:{知識:2,醫藥:2,野性:1.8,煉金:.7}
};
function compositions(catalogs,build,variants){
 const lookup=new Map(Object.values(catalogs).flat().map(c=>[c.id,c]));
 const result={};
 for(const pair of pairs){
  const [main,sub]=pair.key.split(':'),w=weights[main],name='grid-'+main+'-'+sub;
  const curated=prior[pair.key].lists.filter(n=>variants[n]).sort((a,b)=>
   variants[a].filter(c=>c.id.startsWith('exi')).length-variants[b].filter(c=>c.id.startsWith('exi')).length||a.localeCompare(b))[0];
  const source=decks.find(d=>d.key===pair.key);
  let selected,origin;
  if(curated){selected=variants[curated];origin='prior:'+curated;}
  else if(source){selected=build(main,sub,source.mainIds,source.subIds);origin='published:'+source.key;}
  else{
   const ordinary=f=>catalogs[f].filter(c=>!['儀式','教主'].includes(c.type));
   const slots=[new Set(anchors[main]),new Set(pair.supportIds)];
   assert.ok([...slots[1]].every(id=>ordinary(sub).some(c=>id===c.id)),pair.key);
   for(const [i,f,n] of [[0,main,12],[1,sub,8]]){
    const chosen=slots[i];
    while(chosen.size<n){
     const cards=[...slots[0],...slots[1]].map(id=>lookup.get(id));
     const tally=type=>cards.filter(c=>c.type===type).length;
     const symbols=s=>cards.reduce((n,c)=>n+c.symbols.filter(x=>x===s).length,0);
     const priority=c=>{
      const follower=c.type==='信徒',site=c.type==='地點',spell=c.type==='魔法';
      const symbol=c.symbols.reduce((n,s)=>n+(w[s]??.2)*(1-Math.min(symbols(s),8)/14),0);
      const curve=follower?(tally('信徒')<9?3:0)+(c.volume??0)*.28:
       site?(tally('地點')<5?3:0):spell&&tally('魔法')<3?4:0;
      const special=(main==='mot'&&c.locationType==='橋'?2:0)+(main==='fox'&&c.locationType==='聖地'?2:0)+
       (main==='dor'&&c.locationType==='圖書館'?1.4:0)+(main==='vir'&&c.locationType==='荒野'?1:0)-
       (c.effects?.some(e=>e.kind==='ascension')?1.6:0);
      return symbol+curve+special;
     };
     const card=ordinary(f).filter(c=>!chosen.has(c.id)).sort((a,b)=>priority(b)-priority(a)||a.id.localeCompare(b.id))[0];
     assert.ok(card,pair.key);chosen.add(card.id);
    }
   }
   selected=build(main,sub,[...slots[0]],[...slots[1]]);origin='hypothesis_seeded';
  }
  assert.deepEqual(build(main,sub,selected.slice(4,16).map(c=>c.id),selected.slice(16).map(c=>c.id)).map(c=>c.id),selected.map(c=>c.id));
  result[pair.key]={name,origin,hypothesis:pair.hypothesis,tradeoff:pair.tradeoff,
   suggested:pair.supportIds.filter(id=>selected.some(c=>c.id===id)),previouslySampled:prior[pair.key].validGames>0,cards:selected};
 }
 assert.equal(Object.keys(result).length,56);
 return result;
}
module.exports={compositions};
