'use strict';
// The same heuristic piloting policy is used by both decks; it is not a human skill model.
const policyId='public-board-heuristic-v1';
const stable=(a,b)=>a<b?-1:a>b?1:0;
const front=(g,seat)=>g.cardsIn(seat,'field');
const worth=c=> {
  if(c.type==='ritual')return 10;
  if(c.type==='leader')return 11;
  if(c.type==='location')return (c.locationType==='聖地'?5:3)+(c.guard||0)*.3+c.symbols.length*.55;
  if(c.type==='follower')return (c.volume||0)*.7+c.symbols.length*.6+(c.sin?0:1)+(['fox06','cro06','fox11'].includes(c.printedId)?2:0);
  return ['fox24','fox23','cro22'].includes(c.printedId)?4:2;
};
function byWorth(g,ids,score){
  return [...ids].sort((x,y)=>score(g.card(y))-score(g.card(x))||stable(x,y));
}
function pick({seat,label,options,min,max,game:g}){
  if(!options.length)return [];
  const l=label.toLowerCase();
  const own=c=>c.owner===seat;
  if(l.endsWith('search-zone'))return options.includes('discard')?['discard']:options.slice(0,Math.max(min,Math.min(1,max)));
  if(l.includes('attack-plan')||options.some(id=>!String(id).includes(':')))return options.slice(0,Math.max(min,Math.min(1,max)));
  if(l.includes('offer'))return byWorth(g,options,c=>-worth(c)).slice(0,Math.max(min,Math.min(1,max)));
  if(l==='accuse'||l.includes('accusation-response')){
    const incoming=g.window?.source??g.pending?.source??g.counterSource;
    const source=(incoming&&typeof incoming==='string')?g.card(incoming):incoming;
    const sorted=byWorth(g,options,c=>(c.symbols.length*.5)+(['fox14','cro12'].includes(c.printedId)?2:0)-worth(c)*.3);
    // Treat a ritual window or a printed challenger as worth countering. Otherwise the
    // candidate still adds symbols and removes an enemy effect: use it unless especially valuable.
    return sorted.length&&(source?.type==='ritual'||worth(g.card(sorted[0]))<8)?sorted.slice(0,1):[];
  }
  if(l.includes('discard')&&!l.includes('search')&&!l.includes('from-')&&!l.includes('recover')){
    return byWorth(g,options,c=>-worth(c)).slice(0,min);
  }
  if(/destroy|exile|破壞|除外/.test(l)){
    const ranked=byWorth(g,options,c=>own(c)?-worth(c):worth(c));
    return ranked.slice(0,Math.max(min,ranked.filter(id=>!own(g.card(id))).length>0?Math.min(max,ranked.filter(id=>!own(g.card(id))).length):min));
  }
  if((/sin|clear|轉為罪惡|解除.*罪惡/.test(l))&&!l.includes('choose-order')){
    const clear=/clear|remove|unsin|解除/.test(l);
    return byWorth(g,options,c=>worth(c)+(own(c)===clear?6:-4)).slice(0,Math.max(min,Math.min(1,max)));
  }
  if(/complet|ritual|完成/.test(l)){
    return byWorth(g,options,c=>(c.type==='ritual'?10:0)+(c.calamity||0)).slice(0,Math.max(min,Math.min(1,max)));
  }
  // The options list comes from the rule or card, never from inspecting an opponent's hand.
  return byWorth(g,options,worth).slice(0,Math.max(min,Math.min(1,max)));
}
function openingMulligan(g,seat){
  const h=g.cardsIn(seat,'hand');
  const keeper=h.filter(c=>c.type==='location'||c.type==='follower').length;
  return keeper>=2?[]:h.filter(c=>c.type==='spell').map(c=>c.id).slice(0,2);
}
const counts=(g,seat)=>{const f=front(g,seat);return {
  followers:f.filter(c=>c.type==='follower'),locations:f.filter(c=>c.type==='location'),sites:f.filter(c=>c.locationType==='聖地').length,
  rituals:f.filter(c=>c.type==='ritual'),score:g.cardsIn(seat,'score').length
};};
function actionScore(g,seat,a,played){
  const f=counts(g,seat),op=counts(g,1-seat);
  const {kind,id,target}=a;
  if(kind==='end'){
    if(a.ritual)return g.actions===0?180:30;
    return -15;
  }
  if(kind==='rebuild')return f.rituals.length===0?16:2;
  if(kind==='quick')return 10;
  if(kind==='attack'){
    const c=g.card(target);const n=(a.ids??a.attackers??[]).length;
    return 2+worth(c)*1.2-n*1.8-(a.uncertain?3:0);
  }
  const c=g.card(id),p=c.printedId;
  if(kind==='location'){
    const repeated=played.get(id)||0;
    if(p==='fox20')return g.guard(id)>=10&&f.rituals.length?50:-22;
    if(p==='fox19')return f.locations.length<3?12-repeated*6:6-repeated*6;
    if(p==='fox15')return f.followers.length&&f.locations.length>1?4-repeated*8:-18;
    return -8;
  }
  if(kind!=='play')throw Error('Unexpected legal action '+kind);
  const hand=g.cardsIn(seat,'hand');
  if(c.type==='ritual')return f.rituals.length===0?20:6-f.rituals.length*4;
  if(c.type==='leader')return 21;
  if(c.type==='location')return 14+(c.locationType==='聖地'?5:0)+(f.locations.length===0?7:0);
  if(c.type==='follower'){
    if(p==='fox06')return f.rituals.length&&f.sites>=2?46:6;
    if(p==='cro06')return hand.some(x=>x.type==='follower'&&x.id!==c.id)?28:8;
    if(p==='cro09')return g.cardsIn(seat,'discard',x=>x.type==='follower').length?23:6;
    if(p==='cro05')return op.locations.length?19:13;
    if(p==='fox11')return op.followers.some(c=>!c.sin)?21:17;
    if(p==='fox07')return f.locations.some(c=>c.locationType==='荒野')?18:9;
    return 12+worth(c)*.65;
  }
  if(p==='fox21')return f.rituals.length?5:1;
  if(p==='fox22')return op.followers.length?12:5;
  if(p==='fox23')return f.sites&&op.followers.length?18:3;
  if(p==='fox24')return op.locations.length?13:2;
  if(p==='cro22')return f.followers.some(c=>c.sin)?18:3;
  if(p==='cro23')return f.rituals.length?12:7;
  return 4;
}
function selectAction(g,seat,legal,played=new Map()){
  if(!Array.isArray(legal)||!legal.length)throw Error('No legal action or end turn');
  let top=null,best=-Infinity,key='';
  for(const a of legal){
    const value=actionScore(g,seat,a,played);
    const label=JSON.stringify(a);
    if(value>best||(value===best&&(top===null||stable(label,key)<0))){top=a;best=value;key=label;}
  }
  return top;
}
module.exports={policyId,pick,openingMulligan,selectAction};
