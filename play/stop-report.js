'use strict';
(() => {
 const publicZones=new Set(['field','plot','score','discard','exile']);
 const timing={play:'出牌',attack:'襲擊',quick:'快速效果',location:'地點行動',rebuild:'重構儀式',end:'結束回合',
  spell:'魔法效果',castSpell:'施放魔法',directDiscardSpell:'直接觸發棄牌區魔法',starExtra:'星塵強化',
  starReplace:'星塵替代效果',chant:'詠頌',accused:'控訴後效果',ritualReady:'檢查儀式條件',
  raidExileReplacement:'襲擊替代效果',becameSinful:'變成罪惡時的觸發'};
 const knownReasons={
  'Partial multi-draw requires a case-specific ruling':'這次效果要求的抽牌張數超過牌庫剩餘張數；這個組合尚未確認是否抽到空為止。',
  'Control transfer of a supported follower needs a ruling':'將改變仍在駐守或解構的信徒的控制權；這張牌的連結處理尚未確認。',
  'Control transfer of a guarded woodland needs a ruling':'將移轉有信徒駐守的荒野，尚未確認如何處理駐守。'
 };
 function summary({game:g,stopped,config,labels=[],commandCount=0}){
  const ctx=stopped.context??{}, origin=ctx.origin??{};
  const action=origin.action??g.trace?.findLast(e=>e.name==='action'&&e.turn===(ctx.turn??g.turnNumber))?.action;
  const visible=id=>{
   const c=g.registry?.get(id);
   if(!c)return null;
   if(publicZones.has(c.zone)||(c.zone==='hand'&&c.owner===0)||
    c.zone==='limbo'&&g.trace?.some(e=>(e.name==='play'||e.name==='counter-reveal')&&e.id===id))return c;
   return null;
  };
  const ids=[origin.id,ctx.id,action?.id,action?.ritual,ctx.against,action?.target].filter(Boolean);
  const cards=[...new Set(ids)].map(visible).filter(Boolean).map(c=>c.name+'（'+c.printedId+'）');
  const stage=(g.phase==='mulligan'?'開局調度':[
   action?.ritual?'執行儀式':timing[action?.kind],timing[origin.handler]
  ].filter((x,i,a)=>x&&a.indexOf(x)===i).join(' → '))||'效果結算或合法行動檢查';
  const raw=String(stopped.message??'未提供細節');
  const explanation=knownReasons[raw];
  const reason=(explanation??raw.replace(/\b[01]:[a-z]{3}\d{2}\b/gi,id=>visible(id)?.name??'未公開卡牌'))
   +(raw==='Partial multi-draw requires a case-specific ruling'&&Number.isInteger(ctx.n)&&Number.isInteger(ctx.remaining)
    ?'（需要抽 '+ctx.n+' 張，剩 '+ctx.remaining+' 張。）':'');
  const turn=ctx.turn??g.turnNumber;
  // Draw/discard effects can override ctx.seat with the recipient; name the active player separately.
  const active=origin.seat??g.turn;
  const records=[
   ['原因',reason],['涉及卡牌',cards.join('、')||(ids.length?'沒有可公開的相關卡牌':'引擎未提供單一卡牌')],
   ['時機','第 '+turn+' 回合 · '+(active===0?'你的回合':active===1?'電腦回合':'開局')+' · '+stage],
   ['種子碼',String(config.seed)],['對戰設定',labels.filter(Boolean).join(' vs ')+' · '+(config.first===0?'你先手':'電腦先手')+' · '+({basic:'通用練習',resource:'舊版教團策略',tabletop:'教團戰術',tabletop2:'教團戰術（第 2 版）',tabletop3:'教團戰術（第 3 版）',tabletop4:'進階教團戰術（儀式與攻防）'}[config.level]??'未指定策略')],
   ['玩家操作數',String(commandCount)]
  ];
  return {kind:stopped.kind,records,report:['《控訴》1v1 停局回報',...records.map(([k,v])=>k+'：'+v),'種子碼可重現牌序；重現停局也需要相同的玩家操作。'].join('\n')};
 }
 const api={summary};
 if(typeof module!=='undefined')module.exports=api;else globalThis.ACC_STOP_REPORT=api;
})();
