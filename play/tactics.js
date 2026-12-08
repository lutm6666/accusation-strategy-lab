'use strict';
(() => {
 const empty=()=>({paths:[],reminders:[]});
 // Copy only information already visible in the tabletop, and only already-generated
 // legal choices. No forecasting or access to opponent hand/deck identities.
 function snapshot(g,p,getConditions){
  if(!g||g.result||g.stopped||!p||!Array.isArray(p.options))return null;
  if(p.kind!=='action'&&!(p.kind==='choice'&&p.label==='accuse'&&p.seat===0))return null;
  if(p.kind==='action'&&g.turn!==0)return null;
  const copy=c=>({id:c.id,name:c.name,type:c.type,printedId:c.printedId,zone:c.zone,volume:c.volume??0,sin:!!c.sin,symbols:[...(c.symbols??[])]});
  const ownHand=g.cardsIn(0,'hand').map(copy);
  const ownField=g.cardsIn(0,'field').map(copy), enemyField=g.cardsIn(1,'field').map(copy);
  const visible=[...ownHand,...ownField,...enemyField,...g.cardsIn(0,'plot').map(copy),...g.cardsIn(0,'discard').map(copy)];
  const known=new Map(visible.map(c=>[c.id,c]));
  const ownScore=g.cardsIn(0,'score').length, enemyScore=g.cardsIn(1,'score').length;
  if(p.kind==='choice'){
   const window=p.window;
   if(!window||p.source!==window.id||!['spell','location','chant','ritual'].includes(window.kind)||!Number.isFinite(window.doom))return null;
   // The pending effect was publicly announced, even when its spell is in limbo.
   const target=g.registry.get(window.id);
   if(!target||target.owner!==1)return null;
   const opts=p.options.map(id=>known.get(id)).filter(c=>c?.zone==='hand'&&c.type==='follower');
   return {mode:'accuse',target:target.name,kind:window.kind,doom:window.doom,opts,canPass:p.min===0,enemyScore};
  }
  const plans=ownField.filter(c=>c.type==='ritual').map(c=>{
   const conditions=getConditions?.(c.printedId)??[];
   const requirements=conditions.filter(x=>x.metric==='symbol_count'&&x.operator==='gte'&&x.owner==='self').map(x=>({
    symbol:x.symbol,missing:Math.max(0,x.amount-ownField.flatMap(x=>x.symbols).filter(y=>y===x.symbol).length)
   }));
   return {card:c,requirements};
  });
  const legal=p.options.flatMap((a,i)=>{
   const row={kind:a.kind,answer:i};
   if(a.kind==='end')return a.ritual?(known.get(a.ritual)?.type==='ritual'?[{...row,card:known.get(a.ritual)}]:[]):[{...row}];
   if(a.kind==='attack'){
    const target=known.get(a.target),ids=a.ids??[],attackers=ids.map(id=>ownField.find(c=>c.id===id));
    return target&&enemyField.some(c=>c.id===target.id)&&attackers.every(Boolean)
     ?[{...row,target,attackers,holyWar:!!a.holyWar}]:[];
   }
   if(!['play','rebuild','location','quick'].includes(a.kind))return [];
   const card=known.get(a.id);
   if(!card||enemyField.some(c=>c.id===card.id))return [];
   const paidIds=(a.payments??[]).map(x=>x.id);
   if(paidIds.some(id=>!ownField.some(c=>c.id===id)))return [];
   return [{...row,card,paidIds}];
  });
  return {mode:'action',ownHand,ownField,enemyField,plans,ownScore,enemyScore,legal,actions:g.actions,deckLeft:g.cardsIn(0,'deck').length};
 }
 const name=c=>'「'+c.name+'」';
 const synonyms={spell:'魔法',location:'地點行動',chant:'詠頌',ritual:'儀式'};
 function accusation(s){
  const end=s.kind==='ritual'&&s.enemyScore>0;
  const paths=s.opts.slice().sort((a,b)=>a.volume-b.volume).slice(0,1).map(c=>({
   path:end?'擋下第二個儀式':'現在控訴',title:'用'+name(c)+'控訴',
   why:(end?'對手已完成 1 張儀式；這次值得優先回應。':'這張是目前可合法用於控訴的選項之一。')+
     '控訴的目標是災厄 '+s.doom+' 的'+synonyms[s.kind]+'效果，不等於移除原牌。',answer:[c.id]
  }));
  if(s.canPass)paths.push({path:'保留控訴資源',title:'不控訴',why:end?
   '對手已有 1 張完成的儀式；若其效果成功，這可能直接結束對局。':
   '讓這次效果繼續結算，保留手中的信徒給之後的控訴；先確認能否承受這次效果。',answer:[]});
  return {paths,reminders:['目前處理「'+s.target+'」的'+synonyms[s.kind]+'；不預判未公開的手牌或後續選擇。']};
 }
 function actionPaths(s){
  const candidates=[];
  const add=(a,path,title,why,priority)=>candidates.push({path,title,why,priority,answer:a.answer});
  for(const a of s.legal){
   const c=a.card;
   if(a.kind==='end'){
    if(c)add(a,'執行儀式','結束回合並執行'+name(c),(s.ownScore>0?'這可能是第二個儀式；':'條件已達成；')+'執行仍有機會被控訴。',s.ownScore>0?120:90);
    else if(s.deckLeft>0)add(a,'保留手牌','不執行儀式，結束回合','不必花完行動。可留手牌下回合使用或回應控訴；回合結束可能要先棄到手牌上限。',s.actions===0?57:12);
   }else if(a.kind==='attack'){
    const t=a.target, lead=a.holyWar?'聖戰':'襲擊', symbols=t.symbols.join('、');
    add(a,'干擾對手',lead+name(t),'此目標與隊伍均合法：'+a.attackers.map(x=>x.name).join('、')+'。'+(symbols?'若移除成功，對手會失去該牌提供的 '+symbols+'；':'')+'參與的非免罪信徒通常會變成罪惡。',44+Math.min(t.symbols.length,4)*3);
   }else if(a.kind==='rebuild'){
    add(a,'恢復儀式','重構'+name(c),'把棄牌區的儀式送回場上，會用掉 2 個一般行動；重構不是完成。',38);
   }else if(a.kind==='quick'||a.kind==='location'){
    const quick=a.kind==='quick';
    add(a,'使用場上能力',(quick?'使用快速效果：':'執行地點行動：')+name(c),quick?'此快速效果目前合法。通常不耗一般行動，先核對卡面的目標與代價。':'此地點行動目前合法。核對目標與災厄；不要把可能被控訴的效果當成已結算。',quick?57:36);
   }else{
    const permitsSymbols=c.type!=='spell';
    const paid=s.ownField.filter(x=>a.paidIds.includes(x.id));
    const delta=k=>c.symbols.filter(x=>x===k).length-paid.flatMap(x=>x.symbols).filter(x=>x===k).length;
    const fit=permitsSymbols?s.plans.filter(x=>!a.paidIds.includes(x.card.id)).map(x=>({
     ...x,useful:x.requirements.filter(z=>z.missing>0&&delta(z.symbol)>0),score:x.requirements.reduce((n,z)=>n+Math.min(z.missing,Math.max(0,delta(z.symbol))),0)
    })).sort((a,b)=>b.score-a.score).find(x=>x.score):null;
    const linked=c.printedId==='cro06'&&s.ownHand.some(x=>x.printedId==='cro05')?'手牌有鴉仕女；若鴉司祭詠頌成功，可接她補牌。':
      c.printedId==='fox09'&&s.ownField.some(x=>x.type==='location')?'場上有己方地點；若出現駐守選項，可用白衣武士替地點加守護。':'';
    const payment=paid.length?'此選項會用掉 '+paid.map(x=>x.name).join('、')+' 當飛升素材。':'';
    const caveat=c.type==='follower'&&c.volume>=4?'打出後不能把這張手牌留作控訴。':'';
    if(fit)add(a,'推進儀式','打出'+name(c),'若此牌留場，可補'+name(fit.card)+'原始需求的 '+fit.useful.map(z=>z.symbol).join('、')+'。'+payment+linked+caveat,65+fit.score*3);
    else if(c.type==='ritual')add(a,'推進儀式','先擺下'+name(c),'先建立儀式目標，之後再補條件。打出儀式不等於執行或完成。',48);
    else if(linked)add(a,'卡牌連動','打出'+name(c),linked+payment+caveat,69);
    else add(a,c.type==='spell'?'使用魔法':'建立場面','打出'+name(c),(c.type==='spell'?'可現在打出，但要看效果是否成功結算，並保留回應對手的資源。':'若成功留場，可提供'+(c.symbols.length?' '+c.symbols.join('、')+' 等符號':'場上的卡牌資源')+'。')+payment+caveat,c.type==='location'?43:34);
   }
  }
  candidates.sort((a,b)=>b.priority-a.priority||a.answer-b.answer);
  const chosen=[],seen=new Set();
  for(const a of candidates)if(!seen.has(a.path)){chosen.push(a);seen.add(a.path);if(chosen.length===3)break;}
  // If several legal plays share a strategic label, still give a real alternative.
  if(chosen.length===1){
   const alt=candidates.find(a=>a.answer!==chosen[0].answer&&a.title!==chosen[0].title);
   if(alt)chosen.push({...alt,path:'同一路線的備選'});
  }
  const e=s.enemyField.filter(c=>c.type==='ritual').map(name);
  const reminders=[];
  if(!s.deckLeft)reminders.push('自己的牌庫已空；回合結束若未執行儀式將落敗，提示不會推薦直接結束。');
  if(e.length)reminders.push('對手場上有'+e.join('、')+'。'+(s.enemyScore>=1?'對手已有 1 個已完成儀式，注意下一次公開的控訴窗口。':'可以打開卡面檢查它的公開條件。'));
  return {paths:chosen.map(({priority,...a})=>a),reminders};
 }
 function suggest(game,prompt,{getConditions}={}){
  const s=snapshot(game,prompt,getConditions);
  return !s?empty():s.mode==='accuse'?accusation(s):actionPaths(s);
 }
 const api={suggest};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else globalThis.ACC_TACTICS=api;
})();
