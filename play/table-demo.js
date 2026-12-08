'use strict';
globalThis.ACC_TABLE_DEMO=(()=>{
 const glyphs={follower:'信',location:'地',spell:'咒',ritual:'儀',leader:'主'};
 const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
 const publicZones=new Set(['field','plot','score','discard','exile']);
 const highlightedEvents=new Set(['play','attack','counter-reveal','ritual-complete','destroy','exile','attach','clear-sin','guard','deconstruct','turn-start','quick','rebuild','execute']);
 const changingEvents=new Set(['play','attack','counter-reveal','ritual-complete','destroy','exile','attach','clear-sin','guard','deconstruct','quick','rebuild']);
 function renderer({types,named,describe,commit,symbols,inspect}){
  let events=[],recent=new Set(),actions=[],source=null,lastShown=0,guardTargets=[];
  function begin(g,p){
   if(g.trace.length<lastShown)lastShown=0;
   const interval=g.trace.slice(lastShown).filter(e=>changingEvents.has(e.name));
   const final=interval.at(-1)??g.trace.findLast(e=>changingEvents.has(e.name));
   recent=new Set((interval.length?interval:final?[final]:[]).flatMap(e=>[e.id,e.target,...(e.name==='attack'?e.ids:[])].filter(Boolean)));
   events=g.trace.filter(e=>highlightedEvents.has(e.name)).map(e=>({event:e,text:describe(g,e)})).filter(e=>e.text);
   actions=p?.kind==='action'?p.options:[];
   guardTargets=p?.label==='guard'?p.options:[];
   source=p?.source??null;
   lastShown=g.trace.length;
  }
  const offsets=[0,0,0];
  function reset(){lastShown=0;offsets.fill(0);}
  function card(g,c){
   const x=el('article',null,'table-card');x.dataset.type=c.type;
   if(c.sin)x.dataset.sin='true';
   if(recent.has(c.id)||source===c.id)x.dataset.recent='true';
   const head=el('div',null,'table-card-top');
   head.append(el('span',glyphs[c.type]??'卡','table-glyph'),el('strong',c.name));
   x.append(head);
   const states=[types[c.type],c.locationType];
   if(c.type==='follower')states.push('聲量 '+c.volume,c.zone==='field'?(c.sin?'罪惡':'非罪惡'):null);
   if(c.type==='location')states.push('守護 '+(c.zone==='field'?g.guard(c.id):(c.guard??0)));
   if(Number.isInteger(c.calamity))states.push('災厄 '+c.calamity);
   if(Number.isInteger(c.stardust))states.push('星塵門檻 '+c.stardust);
   x.append(el('div',states.filter(Boolean).join(' · '),'table-card-stats'));
   if(c.symbols.length){
    const row=el('div',null,'table-symbols');
    c.symbols.forEach(s=>row.append(el('span',s)));
    x.append(row);
   }
   const summary=globalThis.ACC_EFFECTS?.[c.printedId];
   if(globalThis.ACC_CARD_EFFECTS)globalThis.ACC_CARD_EFFECTS.append(x,c.printedId,summary);
   else x.append(el('p',summary??'完整效果請見原卡面。','table-card-effect'));
   for(const [target,desc] of [[c.guardTarget,'駐守'],[c.deconstructTarget,'解構'],[c.attachedTo,'附著']])
    if(target)x.append(el('div',desc+'：'+named(g,target)+(desc==='駐守'?'（守護 +'+c.guardAmount+'）':''),'table-link'));
   if(c.zone==='field'){
    if(c.type==='location'){
     for(const f of g.cardsIn(c.owner,'field',a=>a.guardTarget===c.id&&!a.sin))
      x.append(el('div','駐守者：'+f.name+'（+'+f.guardAmount+'）','table-link'));
    }
    for(const bit of g.cardsIn(null,'field',a=>a.attachedTo===c.id))
     x.append(el('div','被附著：'+bit.name,'table-link'));
    if(c.type==='ritual'){
     const offerings=g.cardsIn(c.owner,'sacrifice',a=>a.sacrificedTo===c.id).length;
     if(offerings)x.append(el('div','供品 '+offerings+' 張','table-link'));
    }
   }
   const direct=actions.map((a,i)=>({a,i})).filter(({a})=>
    a.kind==='play'&&a.id===c.id&&(c.zone==='hand'||c.zone==='plot')||
    a.kind==='end'&&a.ritual===c.id);
   if(direct.length){
    const a=direct[0].a,button=el('button',a.kind==='end'?'執行並結束回合':direct.length===1&&!a.payments?'打出':'查看飛升選項','table-card-act');
    button.type='button';
    button.addEventListener('click',()=>{
     if(direct.length===1&&!a.payments)commit(direct[0].i);
     else document.getElementById('battle-decision').scrollIntoView({block:'start',behavior:'smooth'});
    });x.append(button);
   }
   if(guardTargets.includes(c.id)){
    x.dataset.recent='true';
    const b=el('button','駐守此處','table-card-act');b.type='button';
    b.setAttribute('aria-label','駐守此處：'+c.name);
    b.addEventListener('click',()=>commit([c.id]));x.append(b);
   }
   if(c.sourceUrl?.startsWith('https://accusation-card-tool.pages.dev/')){
    const a=el('a','原卡面');a.href=c.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';x.append(a);
   }
   return x;
  }
  function row(g,cards,{hand=false}={}){
   const x=el('div',null,hand?'table-rail table-rail-hand':'table-rail');
   x.append(...cards.map(c=>card(g,c)));return x;
  }
  function score(g,seat){
   const won=g.cardsIn(seat,'score'), node=el('div',null,'table-score');
   node.setAttribute('aria-label','儀式進度 '+won.length+'／2');
   for(let i=0;i<2;i++){
    const tile=el('span',won[i]?'完成 · '+won[i].name:'未完成');
    if(won[i])tile.classList.add('filled');node.append(tile);
   }return node;
  }
  function side(g,seat,label,host){
   const get=z=>g.cardsIn(seat,z), isActive=g.phase==='main'&&g.turn===seat&&!g.result&&!g.stopped;
   host.dataset.active=String(isActive);
   const top=el('div',null,'table-side-head'), title=el('div',null);
   title.append(el('span',seat?'上半桌 · 電腦':'下半桌 · 你','table-kicker'),
    el('h3',label),el('p',isActive?'目前行動方':'', 'table-side-turn'));
   top.append(title,score(g,seat));
   const totals=el('div',null,'table-totals');
   const n=get('hand').length;
   totals.append(el('span','手牌 '+n+' 張'),el('span','牌庫 '+get('deck').length),el('span','星塵 '+g.stardust(seat)));
   for(const key of symbols){
    const count=g.symbols(seat,key);if(count)totals.append(el('span',key+' '+count,'table-total-symbol'));
   }
   const field=get('field'),groups=el('div',null,'table-court');
   for(const [name,pred] of [['信徒',c=>c.type==='follower'],['地點',c=>c.type==='location'],['儀式、教主與附著',c=>!['follower','location'].includes(c.type)]]){
    const group=el('div',null,'table-zone'), cards=field.filter(pred);
    group.append(el('h4',name+' · '+cards.length));
    if(cards.length)group.append(row(g,cards));
    else group.append(el('p','空位','table-zone-empty'));
    groups.append(group);
   }
   host.replaceChildren(top,totals,groups);
   const other=el('div',null,'table-other-zones');
   for(const [zone,name] of [['plot','陰謀區'],['discard','棄牌區'],['exile','除外區']]){
    const cards=get(zone);if(!cards.length)continue;
    const wrapper=el('details');wrapper.append(el('summary',name+' '+cards.length),row(g,cards));other.append(wrapper);
   }
   host.append(other);
  }
  function center(g,p,host){
   const phase=g.stopped?'已停局':g.result?'終局':p?.kind==='mulligan'?'開局調度':p?.label==='accuse'?'等你回應控訴':p?.label==='guard'?'等你選擇駐守地點':p?.kind==='choice'?'效果結算中':'行動階段';
   const head=el('div',null,'table-center-head');head.append(el('h3','戰場動態'),el('span',phase));
   const pending=source&&g.registry.has(source)?g.card(source):null;
   const list=el('ol',null,'table-timeline'), live=el('p',null,'table-event-now');live.setAttribute('role','status');
   const recentEvents=events.slice(-4).reverse();
   const latest=recentEvents.find(x=>x.event.name!=='turn-start')??recentEvents[0];
   live.textContent=latest?.text??'還未出牌。選好起手牌後就會開始。';
   for(const {event,text} of recentEvents)list.append(el('li','第 '+event.turn+' 回合 · '+text));
   host.replaceChildren(head,live);
   if(pending&&(pending.owner===0||publicZones.has(pending.zone)||p?.label==='accuse')){
    const preview=el('div',null,'table-pending');
    preview.append(el('h4','正在處理：'+pending.name));
    if(globalThis.ACC_CARD_EFFECTS)globalThis.ACC_CARD_EFFECTS.append(preview,pending.printedId,globalThis.ACC_EFFECTS?.[pending.printedId]);
    host.append(preview);
   }
   if(recentEvents.length){
    const log=el('details');log.append(el('summary','展開最近出牌與結算'),list);host.append(log);
   }
  }
  function tiles(g,cards,host,index){
   const cap=4, last=Math.max(0,Math.ceil(cards.length/cap)-1);
   offsets[index]=Math.min(offsets[index],last);
   const bar=el('div',null,'table-mobile-pager'), row=el('div',null,'table-mobile-tiles');
   if(last){
    for(const [delta,name] of [[-1,'上一組'],[1,'下一組']]){
     const b=el('button',delta<0?'‹':'›');b.type='button';b.setAttribute('aria-label',name);
     b.disabled=offsets[index]+delta<0||offsets[index]+delta>last;
     b.addEventListener('click',()=>{offsets[index]+=delta;tiles(g,cards,host,index);});
     bar.append(b);
    }
    bar.insertBefore(el('span',(offsets[index]+1)+'／'+(last+1)),bar.lastChild);
   }
   for(const c of cards.slice(offsets[index]*cap,(offsets[index]+1)*cap)){
    const b=el('button',null,'table-mobile-card');b.type='button';b.dataset.kind=c.type;
    b.append(el('strong',c.name));const token=c.type==='location'?'守護 '+(c.zone==='field'?g.guard(c.id):c.guard??0):c.type==='follower'?(c.sin?'罪惡':'聲量 '+c.volume):types[c.type];
    b.append(el('small',token));
    if(c.sin)b.dataset.sin='true';
    if(recent.has(c.id))b.dataset.recent='true';
    if(guardTargets.includes(c.id))b.append(el('small','可駐守'));
    b.addEventListener('click',()=>inspect(c.id));row.append(b);
   }
   if(!cards.length)row.append(el('p','空','table-mobile-empty'));
   host.replaceChildren(row,bar);
  }
  function mobile(g,labels,hosts){
   for(const [idx,zone,seat,title] of [[0,'field',1,'電腦'],[1,'field',0,'你'],[2,'hand',0,'手牌']]){
    const host=hosts[idx], cards=g.cardsIn(seat,zone), head=el('div',null,'table-mobile-head'), list=el('div',null,'table-mobile-list');
    host.dataset.active=String(idx!==2&&g.phase==='main'&&g.turn===seat&&!g.result&&!g.stopped);
    head.append(el('strong',idx===2?title:title+' · '+labels[seat]));
    if(idx===2)head.append(el('span',cards.length+' 張 · 點牌看效果'));
    else{
     const complete=g.cardsIn(seat,'score').length;
     const state=el('span','儀式 '+complete+'／2 · 牌庫 '+g.cardsIn(seat,'deck').length+' · 星塵 '+g.stardust(seat));
     head.append(state);
    }
    host.replaceChildren(head,list);
    tiles(g,cards,list,idx);
   }
  }
  function recentLine(){
   return [...events].reverse().find(x=>x.event.name!=='turn-start')?.text??'尚未出牌';
  }
  return {begin,reset,card,row,side,center,mobile,recentLine};
 }
 return {renderer};
})();
