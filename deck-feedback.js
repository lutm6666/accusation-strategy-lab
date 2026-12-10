'use strict';
(() => {
 const kinds=['信徒','地點','魔法','儀式','教主'];
 function summarize({must,m,s,valid},openingProbability){
  const draw=[...m,...s],total=must.length+draw.length;
  const types=kinds.map(type=>{
   const fixed=must.filter(c=>c.type===type).length;
   const shuffled=draw.filter(c=>c.type===type).length;
   const chance=valid&&!fixed&&draw.length===20&&kinds.indexOf(type)<3?
    openingProbability(draw.length,shuffled,3,1)?.hits??null:null;
   return {type,fixed,shuffled,total:fixed+shuffled,chance};
  });
  const seat=(cards,limit)=>({exiles:cards.filter(c=>c.faction==='放逐者').length,remaining:Math.max(0,limit-cards.length)});
  return {types,total,drawSize:draw.length,main:seat(m,12),sub:seat(s,8)};
 }
 const api={summarize};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else globalThis.ACC_DECK_FEEDBACK=api;
})();
