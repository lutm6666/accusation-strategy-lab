'use strict';
globalThis.ACC_TABLE_DEMO=(()=>{
 const glyphs={follower:'信',location:'地',spell:'咒',ritual:'儀',leader:'主'};
 const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
 function appendSummary(host,c){
  const summary=Object.hasOwn(globalThis.ACC_EFFECTS??{},c.printedId)?globalThis.ACC_EFFECTS[c.printedId]:null;
  if(summary)host.append(el('p',summary,'table-card-effect'));
 }
 function fieldBadges(g,c,types){
  const identity=c.type==='location'?(c.locationType||types.location):c.attachedTo?'附著':types[c.type];
  const status=c.type==='follower'?(c.sin?'罪惡':c.guardTarget?'駐守':c.deconstructTarget?'解構':'非罪惡'):null;
  const stat=c.type==='follower'?'聲 '+c.volume:c.type==='location'?'守 '+g.guard(c.id):null;
  const count=new Map();for(const symbol of c.symbols)count.set(symbol,(count.get(symbol)??0)+1);
  return {identity,status,stat,symbols:[...count].map(([name,n])=>({name,n}))};
 }
 function currentFieldStat(g,c){
  if(c.zone!=='field')return null;
  if(c.type==='follower'){
   const current=g.voice(c.id,'normal');
   if(current!==(c.printedVolume??c.volume))return '目前聲量 '+current;
  }
  if(c.type==='location'){
   const current=g.guard(c.id);
   if(current!==(c.guard??0))return '目前守護 '+current;
  }
  return null;
 }
 function playFrames(g,from){
  const frames=[],position=new Map();
  for(const e of g.trace.slice(from)){
   if(e.name==='play'){
    position.set(e.id,frames.length);frames.push({id:e.id,seat:e.seat,type:e.type,lands:false});
   }else if(e.name==='zone'&&e.to==='field'&&e.from!=='field'){
    const previous=frames[position.get(e.id)];
    if(previous&&!previous.lands){previous.lands=true;previous.seat=e.owner;}
    else if(g.registry.get(e.id)?.zone==='field'){
     position.set(e.id,frames.length);frames.push({id:e.id,seat:e.owner,type:g.registry.get(e.id).type,lands:true});
    }
   }
  }
  return frames;
 }
 function plotEntries(g,seat,actions){
  return g.cardsIn(seat,'plot').map(card=>({
   card,locked:card.type==='leader'&&!g.unlocked(),
   playable:seat===0&&actions.some(a=>a.kind==='play'&&a.id===card.id)
  }));
 }
 const discardZones=[['discard','棄牌區'],['exile','除外區']];
 function discardEntries(g){
  return discardZones.map(([zone,label])=>({label,sides:[0,1].map(seat=>g.cardsIn(seat,zone))}));
 }
 const publicZones=new Set(['field','plot','score','discard','exile']);
 const highlightedEvents=new Set(['sacrifice','play','attack','counter-reveal','ritual-complete','destroy','exile','attach','clear-sin','guard','deconstruct','turn-start','quick','rebuild','execute']);
 const changingEvents=new Set(['play','attack','counter-reveal','ritual-complete','destroy','exile','attach','clear-sin','guard','deconstruct','quick','rebuild']);
 function renderer({types,named,describe,commit,symbols,inspect,showActions,openZone}){
  let prompt=null;
  let events=[],recent=new Set(),actions=[],source=null,lastShown=0,guardTargets=[],hasRendered=false,motion=[],cues=[];
  function begin(g,p){
   prompt=p;
   if(g.trace.length<lastShown){lastShown=0;hasRendered=false;}
   motion=hasRendered?playFrames(g,lastShown):[];
   cues=hasRendered?globalThis.ACC_TABLE_CUES?.frames(g,lastShown)??[]:[];
   hasRendered=true;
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
  function reset(){lastShown=0;hasRendered=false;motion=[];cues=[];offsets.fill(0);}
  function card(g,c,{details=false}={}){
   const x=el('article',null,'table-card');x.dataset.type=c.type;x.dataset.tableId=c.id;x.dataset.tableZone=c.zone;
   if(c.sin)x.dataset.sin='true';
   if(recent.has(c.id)||source===c.id)x.dataset.recent='true';
   const head=el('div',null,'table-card-top');
   head.append(el('span',glyphs[c.type]??'卡','table-glyph table-printed-duplicate'),el('strong',c.name));
   x.append(head);
   const states=[types[c.type],c.locationType];
   if(c.type==='follower')states.push('聲量 '+(c.printedVolume??c.volume));
   if(c.type==='location')states.push('守護 '+(c.guard??0));
   if(Number.isInteger(c.calamity))states.push('災厄 '+c.calamity);
   if(Number.isInteger(c.stardust))states.push('星塵門檻 '+c.stardust);
   x.append(el('div',states.filter(Boolean).join(' · '),'table-card-stats table-printed-duplicate'));
   if(c.zone==='plot'&&c.type==='leader'&&!g.unlocked())
    x.append(el('p','教主尚未解鎖：任一方完成第一張儀式後才能打出。','table-link'));
   if(c.symbols.length){
    const row=el('div',null,'table-symbols table-printed-duplicate');
    c.symbols.forEach(s=>row.append(el('span',s)));
    x.append(row);
   }
   if(c.type==='ritual'&&c.zone==='field'){
    const tool=globalThis.ACC_RITUAL_PROGRESS;
    const state=tool?.progress(g,c,globalThis.ACC_RITUAL_CONDITIONS?.(c.printedId),prompt);
    if(state){
     const progressBox=el('details',null,'table-ritual-details');
     progressBox.append(el('summary',state.canEnd?'儀式可執行 · 查看條件':'查看儀式進度'));
     tool.append(progressBox,state);x.append(progressBox);
    }
   }
   if(details&&globalThis.ACC_PRINTED_CARD)globalThis.ACC_PRINTED_CARD.append(x,c,{art:'detail'});
   else appendSummary(x,c);
   for(const [target,desc] of [[c.guardTarget,'駐守'],[c.deconstructTarget,'解構'],[c.attachedTo,'附著']])
    if(target)x.append(el('div',desc+'：'+named(g,target)+(desc==='駐守'?'（守護 +'+c.guardAmount+'）':''),'table-link'));
   if(c.zone==='field'){
    if(c.type==='follower')x.append(el('p',c.sin?'罪惡':'非罪惡','table-link'));
    const live=currentFieldStat(g,c);if(live)x.append(el('p',live,'table-link'));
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
     else showActions();
    });x.append(button);
   }
   if(guardTargets.includes(c.id)){
    x.dataset.recent='true';
    const b=el('button','駐守此處','table-card-act');b.type='button';
    b.setAttribute('aria-label','駐守此處：'+c.name);
    b.addEventListener('click',()=>commit([c.id]));x.append(b);
   }
   if(!details){
    globalThis.ACC_PRINTED_CARD?.thumbnail(x,c);
    const view=el('button','放大卡面','table-card-act');view.type='button';
    view.setAttribute('aria-label','放大卡面：'+c.name);
    view.addEventListener('click',()=>inspect(c.id));x.append(view);
   }
   if(details&&c.sourceUrl?.startsWith('https://accusation-card-tool.pages.dev/')){
    const a=el('a','查看完整卡文與裁定');a.href=c.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';x.append(a);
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
   const cards=get('field');
   const field=cards.length?row(g,cards):el('p','目前沒有牌','table-zone-empty');
   const board=globalThis.ACC_PAPER_BOARD.make({opponent:seat===1,field,count:z=>get(z).length,onOpen:z=>openZone(seat,z)});
   host.replaceChildren(top,totals,board);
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
    appendSummary(preview,pending);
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
    globalThis.ACC_PRINTED_CARD?.thumbnail(b,c);
    b.dataset.tableId=c.id;b.dataset.tableZone=c.zone;
    b.append(el('strong',c.name));
    if(c.zone==='field'){
     const f=fieldBadges(g,c,types), info=el('span',null,'table-tile-info');
     info.append(el('span',f.identity,'table-tile-role'+(c.attachedTo?'':' table-printed-duplicate')));
     if(f.status)info.append(el('span',f.status,'table-tile-status'));
     const canRitual=c.type==='ritual'&&actions.some(a=>a.kind==='end'&&a.ritual===c.id);
     if(canRitual)info.append(el('span','可執行','table-tile-status'));
     b.append(info);
     const data=el('span',null,'table-tile-data table-printed-duplicate');
     if(f.stat)data.append(el('span',f.stat,'table-tile-stat'));
     for(const {name,n} of f.symbols){
      const icon=el('span',name+(n>1?'×'+n:''),'table-tile-symbol');icon.dataset.symbol=name;icon.title=name;icon.setAttribute('aria-hidden','true');data.append(icon);
     }
     if(data.childElementCount)b.append(data);
     const live=currentFieldStat(g,c);if(live)b.append(el('small',live,'table-tile-stat'));
     b.setAttribute('aria-label',[c.name,f.identity,f.status,canRitual?'可執行':null,f.stat,...f.symbols.map(({name,n})=>name+(n>1?' '+n+' 個':''))].filter(Boolean).join('，'));
    }else{
     const token=c.type==='location'?'守護 '+(c.zone==='field'?g.guard(c.id):c.guard??0):c.type==='follower'?(c.sin?'罪惡':'聲量 '+c.volume):types[c.type];
     b.append(el('small',token,c.sin?'':'table-printed-duplicate'));
    }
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
    if(idx===2)host.replaceChildren(head,list);
    else host.replaceChildren(head,globalThis.ACC_PAPER_BOARD.make({opponent:seat===1,field:list,
     count:z=>g.cardsIn(seat,z).length,onOpen:z=>openZone(seat,z)}));
    const arrival=idx===2?null:motion.findLast(x=>x.lands&&x.seat===seat&&cards.some(c=>c.id===x.id));
    if(arrival)offsets[idx]=Math.floor(cards.findIndex(c=>c.id===arrival.id)/4);
    tiles(g,cards,list,idx);
   }
  }
  function reveal(g,frame){
   const c=g.card(frame.id),x=el('article',null,'table-card table-cue-face');
   x.dataset.type=frame.type;
   const head=el('div',null,'table-card-top');
   head.append(el('span',glyphs[frame.type]??'卡','table-glyph table-printed-duplicate'),el('strong',c.name));
   x.append(head);
   const phrases=[types[frame.type],c.locationType,
    Number.isInteger(c.volume)&&frame.type==='follower'?'聲量 '+c.volume:null,
    Number.isInteger(c.guard)&&frame.type==='location'?'守護 '+c.guard:null,
    Number.isInteger(c.calamity)?'災厄 '+c.calamity:null,...c.symbols];
   x.append(el('p',phrases.filter(Boolean).join(' · '),'table-card-stats table-printed-duplicate'));
   if(globalThis.ACC_PRINTED_CARD)globalThis.ACC_PRINTED_CARD.append(x,c,{art:'reveal'});
   else appendSummary(x,c);
   return x;
  }
  function plot(g,labels,host,button){
   const sections=[];let total=0;
   for(const seat of [0,1]){
    const entries=plotEntries(g,seat,actions);total+=entries.length;
    const section=el('section',null,'table-plot-side');
    section.append(el('h4',(seat?'電腦':'你')+' · '+labels[seat]+'（'+entries.length+' 張）'));
    if(!entries.length)section.append(el('p','沒有牌','muted'));
    for(const {card:c,locked,playable} of entries){
     const b=el('button',null,'table-plot-entry');b.type='button';
     globalThis.ACC_PRINTED_CARD?.thumbnail(b,c);
     b.append(el('strong',c.name),el('span',types[c.type],'table-printed-duplicate'));
     if(locked||playable)b.append(el('span',locked?'尚未解鎖':'可打出'));
     b.addEventListener('click',()=>inspect(c.id));section.append(b);
    }
    sections.push(section);
   }
   host.replaceChildren(...sections);
   button.textContent='陰謀區 '+total;
   button.setAttribute('aria-label','陰謀區，共 '+total+' 張');
  }
  function discards(g,labels,host,button){
   const groups=discardEntries(g);
   host.replaceChildren(...groups.map(({label,sides})=>{
    const group=el('section',null,'table-plot-side');
    group.append(el('h3',label));
    for(const [seat,cards] of sides.entries()){
     group.append(el('h4',(seat?'電腦':'你')+' · '+labels[seat]+'（'+cards.length+' 張）'));
     if(!cards.length)group.append(el('p','沒有牌','muted'));
     for(const c of cards){
      const b=el('button',null,'table-plot-entry');b.type='button';
      b.append(el('strong',c.name),el('span',types[c.type]));
      b.addEventListener('click',()=>inspect(c.id));group.append(b);
     }
    }
    return group;
   }));
   const [discard,exile]=groups.map(({sides})=>sides[0].length+sides[1].length);
   button.textContent='棄 '+discard+'／除 '+exile;
   button.setAttribute('aria-label','棄牌區 '+discard+' 張，除外區 '+exile+' 張');
  }
  function recentLine(){
   return [...events].reverse().find(x=>x.event.name!=='turn-start')?.text??'尚未出牌';
  }
  return {begin,reset,card,row,side,center,mobile,plot,discards,recentLine,reveal,cues:()=>cues};
 }
 return {renderer,fieldBadges,currentFieldStat,playFrames,plotEntries,discardEntries};
})();

if(typeof module!=='undefined')module.exports=globalThis.ACC_TABLE_DEMO;
