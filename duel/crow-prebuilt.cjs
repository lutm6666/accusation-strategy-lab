'use strict';
// Exact source IDs and the Crow / Gate rulings are recorded in data/card-rules/cro.json.
const cards=(g,seat,zone,type)=>g.cardsIn(seat,zone,c=>!type||c.type===type);
const choose=(g,seat,label,pool,min=1,max=min)=>pool.length>=min&&pool.length
 ? g.choose(seat,label,pool.map(c=>c.id),{min,max:Math.min(max,pool.length)}) : [];
const nDiscard=(g,seat,n)=> {
  const selected=choose(g,seat,'crow-discard',cards(g,seat,'hand'),n);
  selected.forEach(id=>g.discard(id));return selected;
};
const recover=(g,seat,type,excluded=[])=>{
  const [id]=choose(g,seat,'crow-recover',cards(g,seat,'discard',type).filter(c=>!excluded.includes(c.id)));
  if(id===undefined)return false;g.move(id,'hand');return true;
};
const exchange=(g,seat)=>{
  const discarded=nDiscard(g,seat,2);
  return discarded.length===2 && recover(g,seat,null,discarded);
};
const destroyOne=(g,seat,pool)=>{
  const [id]=choose(g,seat,'crow-destroy',pool);
  return id===undefined?false:g.destroy(id);
};
function cemetery(g,id,seat,count,type){
  for(let i=0;i<count;i++)if(!recover(g,seat,type))return false;
  return g.destroy(id);
}
const calamityForSpells=(g,id,{stat,target,seat})=>stat==='calamity'&&target?.type==='spell'&&g.card(id).owner===seat?
 Math.floor(g.symbols(seat,'夜幕')/3):0;
function twoSinful(g,seat,asExile){
  const targets=choose(g,seat,asExile?'crow-exile':'crow-destroy',
    g.cardsIn(null,'field',c=>c.type==='follower'&&c.sin),0,2);
  for(const id of targets){
    if(g.card(id).zone!=='field') continue;
    if(asExile)g.exile(id);else g.destroy(id);
  }
  return true;
}
module.exports={
  cro01:{
    chantDraw(g,_id,seat){return g.draw(seat,1);},
    canQuick(g,_id,seat){return cards(g,seat,'hand').length>=2;},
    quick(g,_id,seat){return exchange(g,seat);}
  },
  cro02:{symbolNeeds:{凋零:4},ritualReady(g,_id,seat){return cards(g,seat,'discard','follower').length>=4;}},
  cro03:{ritualReady(g,_id,seat){return cards(g,seat,'field','location').length>=3;}},
  cro04:{ritualReady(g,_id,seat){return cards(g,seat,'field','follower').filter(c=>c.symbols.includes('夜幕')).length>=4;}},
  cro07:{chant(g,_id,seat){
    if(!g.draw(seat,1))return false;
    // Both choose before either discard is visible; active player's change resolves first.
    const order=[g.turn,1-g.turn], selections=order.map(s=>choose(g,s,'crow-discard',cards(g,s,'hand'))[0]);
    selections.filter(x=>x!==undefined).forEach(id=>g.discard(id));return true;
  }},
  cro11:{cannotAccuse:true,passive:calamityForSpells},
  cro13:{accused(g,_id,seat){return destroyOne(g,seat,cards(g,seat,'field','follower'));}},
  // This is the separate owner confirmation for Fledgling, not a universal immunity rule.
  cro14:{chant(g,_id,seat){return exchange(g,seat);},immuneSin:true,mayRaidWhileImmune:true,mayAccuseWhileImmune:true},
  cro15:{chant(g,_id,seat){
    const n=Math.floor(g.symbols(seat,'凋零')/3);
    for(let i=0;i<n;i++)nDiscard(g,1-seat,1);
    return true;
  }},
  cro16:{location(g,_id,seat){
    const n=Math.floor(g.symbols(seat,'禁忌')/2);
    for(let i=0;i<n;i++)destroyOne(g,seat,cards(g,null,'field','follower'));
    return true;
  }},
  cro17:{triggers:{afterAccusation(g,_id,_seat,{response}){
    if(g.card(response).zone==='field')g.destroy(response);
  }}},
  cro18:{monastery(g,_id,seat){return g.symbols(seat,'知識')>=4;}},
  cro19:{location(g,id,seat){return cemetery(g,id,seat,g.symbols(seat,'凋零'),'follower');}},
  cro20:{location(g,id,seat){return cemetery(g,id,seat,Math.floor(cards(g,seat,'discard','follower').length/2),'spell');}},
  cro21:{spell(g,_id,seat){return destroyOne(g,seat,g.cardsIn(null,'field',c=>c.type!=='leader'));},starCalamity(){return 2;}},
  cro24:{
    spell(g,_id,seat){return twoSinful(g,seat,false);},
    starReplace(g,_id,seat){
      const [mode]=g.choose(seat,'crow-stardust-mode',['destroy','exile'],{min:1,max:1});
      return twoSinful(g,seat,mode==='exile');
    }
  }
};
