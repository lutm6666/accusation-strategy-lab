'use strict';
(() => {
 const kinds={chant:'詠頌',spell:'魔法',ritual:'儀式',location:'地點行動'};
 const who=(s)=>s===0?'你':'電腦';
 const name=(g,id)=>g.registry.get(id)?.name??'未知牌';
 const firstEvent=(ev,matcher)=>ev.find(matcher);
 const publicLine=(g,e)=>{
  const n=id=>name(g,id);
  switch(e.name){
   case 'action':{
    const a=e.action;
    if(a.kind==='end')return who(e.seat)+(a.ritual?'嘗試執行「'+n(a.ritual)+'」':'結束回合');
    if(a.kind==='attack')return who(e.seat)+'用 '+a.ids.map(n).join('、')+(a.holyWar?'聖戰襲擊':'襲擊')+'「'+n(a.target)+'」';
    return who(e.seat)+({play:'打出',quick:'使用快速效果',location:'執行地點行動',rebuild:'重構'}[a.kind]??'使用')+'「'+n(a.id)+'」';
   }
   case 'draw':case 'draw-empty':return who(e.seat)+'抽 '+(e.name==='draw'?e.n:0)+' 張'+(e.name==='draw-empty'?'（牌庫空）':'');
   case 'effect-nullified':return '「'+n(e.id)+'」的'+(kinds[e.kind]??'效果')+'遭「'+n(e.by)+'」控訴';
   case 'ritual-complete':return who(e.owner)+'完成「'+n(e.id)+'」';
   case 'guard':return '「'+n(e.id)+'」駐守「'+n(e.target)+'」，守護 +'+e.n;
   case 'deconstruct':return '「'+n(e.id)+'」解構「'+n(e.target)+'」';
   case 'attach':return '「'+n(e.id)+'」附著至「'+n(e.target)+'」';
   case 'sacrifice':return '「'+n(e.ritual)+'」收到 1 張獻祭牌';
   case 'counter-suppressed':return '「'+n(e.id)+'」的'+(kinds[e.kind]??'效果')+'不能被控訴';
   default:return null;
  }
 };
 function summarize(g,commands){
  const turns=new Map(), keys=commands.flatMap((cmd,i)=>{
   try{const [kind,turn,seq,label,source]=JSON.parse(cmd.key);return [{i,kind,turn,seq,label,source}];}
   catch{return [];}
  });
  const get=e=>{
   if(!turns.has(e.turn))turns.set(e.turn,{turn:e.turn,seat:null,budget:0,spent:0,unused:null,draw:[0,0],
    discards:[0,0],events:[],decisions:[],rituals:[],trials:[]});
   return turns.get(e.turn);
  };
  const pivots=[], accusation=[];
  for(const e of g.trace){
   if(!Number.isInteger(e.turn))continue;
   const row=get(e), line=publicLine(g,e);
   if(line)row.events.push({seq:e.seq,line});
   if(e.name==='turn-start'){row.seat=e.seat;row.budget=e.actions;}
   if(e.name==='spend')row.spent+=e.n;
   if(e.name==='turn-end')row.unused=e.remainingActions;
   if(e.name==='draw'&&row.seat!==null)row.draw[e.seat]+=e.n;
   if(e.name==='discard'&&row.seat!==null)row.discards[e.owner]++;
   if(e.name==='ritual-complete')row.rituals.push(name(g,e.id));
   if(e.name==='execute'&&e.kind==='ritual')row.trials.push(name(g,e.id));
   if(e.name==='ritual-complete'||e.name==='effect-nullified'&&e.kind==='ritual')pivots.push({turn:e.turn,line});
   if(e.name==='win'&&e.reason!=='ritual-count')pivots.push({turn:e.turn,line:who(e.winner)+'依 '+({'empty-deck-ritual-not-executed':'對手牌庫空且未執行儀式','rat-king':'鼠王特殊勝利','gu-ancestor':'蠱祖特殊勝利'}[e.reason]??e.reason)+'取勝'});
  }
  for(const k of keys){
   if(k.kind!=='action'&&k.label!=='accuse')continue;
   const t=turns.get(k.turn);if(!t)continue;
   const e=g.trace[k.seq];
   if(k.kind==='action'&&e?.name==='action'){
    t.decisions.push({...k,line:publicLine(g,e)});
   }else if(k.label==='accuse'&&e?.name==='choice'){
    const window=g.trace[k.seq-1], hit=Array.isArray(e.selected)&&e.selected.length>0;
    const ritual=window?.kind==='ritual';
    const scoreBefore=g.trace.slice(0,k.seq).filter(x=>x.name==='ritual-complete'&&x.owner===1).length;
    const threat=ritual&&scoreBefore>=1;
    const line=(hit?'控訴':'放過')+'「'+name(g,k.source)+'」'+(hit?'（'+name(g,e.selected[0])+'）':'');
    const note=threat?(hit?'擋下第二張儀式的執行，是直接阻止對方一般勝利。':'若照常完成，對手可取得第二分；值得優先比較。'):
     ritual?(hit?'阻止這次儀式完成；代價是交出一張可留到後續的控訴牌。':'保留控訴牌，但這次儀式可能完成；檢查下一回合能否追回。'):
     hit?'阻止的是這次效果；不代表把那張牌移出場。':'保留手牌並讓效果繼續；用替代重跑比較當下的差異。';
    t.decisions.push({...k,line});accusation.push({turn:k.turn,line,note});
   }
  }
  return {turns:[...turns.values()].filter(t=>t.seat!==null),pivots,accusation};
 }
 const replaceable=(p,answer)=>{
  if(p?.kind==='action')return p.options.map((_,i)=>i).filter(i=>i!==answer);
  if(p?.label==='accuse')return [[],...p.options.map(id=>[id])].filter(x=>JSON.stringify(x)!==JSON.stringify(answer));
  return [];
 };
 function compare(session,config,commands,index,answer){
  const prefix=commands.slice(0,index),before=session(config,prefix),p=before.prompt,original=commands[index];
  if(!original||p?.key!==original.key||!replaceable(p,original.answer).some(x=>JSON.stringify(x)===JSON.stringify(answer)))return null;
  const snap=(input)=>{
   const r=session(config,[...prefix,{key:p.key,answer:input}]),g=r.game;
   const seats=[0,1].map(s=>({hand:g.cardsIn(s,'hand').length,field:g.cardsIn(s,'field').length,
    score:g.cardsIn(s,'score').length,deck:g.cardsIn(s,'deck').length}));
   return {seats,turn:g.turnNumber,actions:g.actions,active:g.turn,result:g.result,stopped:r.stopped?.message??null,
    next:r.prompt?.kind??null,lines:g.trace.slice(before.game.trace.length).map(e=>publicLine(g,e)).filter(Boolean).slice(0,12)};
  };
  return {actual:snap(original.answer),variant:snap(answer)};
 }
 const api={summarize,compare,replaceable};
 if(typeof module!=='undefined')module.exports=api;else globalThis.ACC_MATCH_REVIEW=api;
})();
