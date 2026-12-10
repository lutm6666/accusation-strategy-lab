'use strict';
(() => {
 const $=id=>document.getElementById('battle-'+id);
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;};
 const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;};
 const api=globalThis.ACC_BATTLE;
 if(!api){$('setup-note').textContent='規則引擎未載入。請重新載入頁面，或更新至包含電腦對戰的完整版本。';return;}
 const {session,factions,curated,symbols,customDeck,raidFrom}=api;
 const types={leader:'教主',ritual:'儀式',location:'地點',follower:'信徒',spell:'魔法'};
 const players=['你','電腦'];
 const winReasons={'ritual-count':'率先完成兩張儀式','empty-deck-ritual-not-executed':'對手牌庫已空，結束回合未執行儀式','gu-ancestor':'蠱祖降臨的特殊勝利','rat-king':'鼠王的特殊勝利'};
 const choices={
  mulligan:'選擇要換掉的起手牌',accuse:'要控訴嗎？',guard:'選擇要駐守的地點',deconstruct:'選擇要解構的儀式',
  'ending-discard':'結束回合：將多出的牌棄掉','chant-and-leader-order':'選擇先結算詠頌或教主效果',
  'asylum-sleep-sin-order':'安眠藥：安排己方轉為罪惡的觸發順序',
  'chant-or-guard':'先詠頌還是先安排駐守？','chant-or-deconstruct':'先詠頌還是先安排解構？',
  'fox07-destroy-woodland':'選擇要破壞的己方荒野','fox07-destroy-first':'選擇第一名要破壞的信徒','fox07-destroy-second':'選擇第二名要破壞的信徒',
  'fox21-stardust':'選擇星塵效果要破壞的目標','fox22-offer':'選擇要交出的牌','fox24-attack':'選擇免費襲擊的目標','fox24-attack-plan':'選擇襲擊的信徒組合',
  'cinnabar-direct-spell':'選擇要直接觸發的棄牌區魔法','cinnabar-clear-sin':'選擇要解除罪惡的信徒','cinnabar-snake-raid-mode':'選擇如何處理襲擊目標',
  'virus-rat-first':'鼠王：選擇首先除外的信徒','kitchen-oven-cost':'選擇要破壞的信徒作為代價',
  'kitchen-draw-player':'選擇要抽牌的玩家','cinnabar-reshuffle':'選擇要洗回牌庫的牌',
  'cinnabar-reveal-yellow-stone':'是否公開黃石並獻祭？','cinnabar-reincarnate':'選擇轉生術的效果版本',
  'gate-cycle-hand':'選擇要調換的手牌','accusation-effect-screen':'選擇用來阻擋控訴附帶效果的牌'
 };
 const optionLabels={deck:'牌庫',hand:'手牌',discard:'棄牌區',field:'場上',plot:'陰謀區',exile:'除外區',score:'計分區',
  chant:'詠頌',guard:'駐守',deconstruct:'解構',leader:'教主效果',normal:'正常破壞',base:'基本效果',alchemy:'依煉金結算'};
 function choiceTitle(label){
  if(choices[label])return choices[label];
  if(label.includes('order'))return '安排結算順序';
  if(/-attach-/.test(label))return '選擇魔法附著的目標';
  const rules=[[/sacrifice.*ritual/,'選擇接收供品的儀式'],[/sacrifice.*zone/,'選擇供品來自哪一區'],[/search.*zone/,'選擇要搜尋的區域'],[/complete/,'選擇要完成的儀式'],[/search/,'選擇要搜尋的牌'],[/discard/,'選擇棄牌或棄牌區目標'],[/sacrifice/,'選擇要獻祭的牌'],[/destroy/,'選擇要破壞的目標'],[/exile/,'選擇要除外的目標'],[/recover|return/,'選擇要取回或送回的牌'],[/clear/,'選擇要解除罪惡的信徒'],[/sin/,'選擇要轉為罪惡的信徒'],[/place/,'選擇要放置的牌'],[/seize/,'選擇要奪取的目標'],[/cast/,'選擇要執行的魔法']];
  return rules.find(([pattern])=>pattern.test(label))?.[1]??'選擇效果的對象或方式';
 }
 let renderEpoch=0;
 let last,config=null,commands=[],custom=null,selected=[],active=false,ready=false;
 const persistence=globalThis.ACC_MATCH_SAVE;
 let local=null;try{local=window.localStorage;}catch{}
 const readSave=()=>persistence&&local?persistence.read(local):{status:'unavailable',data:null};
 function showSave(){
  const {data,status}=readSave(), resume=$('resume'), note=$('save-note');
  resume.hidden=!data;resume.disabled=!ready;
  resume.textContent=data?.result==='finished'?'查看上一局結果':'繼續上一局';
  note.textContent=data?'存檔只保存在這個瀏覽器。開新局才會覆蓋。':
    status==='unavailable'?'此瀏覽器無法儲存對戰。':status==='invalid'?'找不到可讀取的舊存檔。':'';
  return {data,status};
 }
 function save(){
  const draft=last?.prompt&&selected.length?{key:last.prompt.key,ids:[...selected]}:null;
  const saved=persistence&&local&&persistence.write(local,config,commands,last.game.result||last.stopped?'finished':'paused',draft);
  $('save-state').textContent=saved?'已自動存檔':'目前無法自動存檔';
 }
 const url=new URL(location.href);
 const draft=new URLSearchParams(url.hash.slice(1)).get('deck');
 if(draft){
  try{const data=JSON.parse(draft);customDeck(data);custom=data;}
  catch{$('setup-note').textContent='此自訂牌表不完整或不合法。請回組牌區修正，或用原裝開局。';}
 }
 const named=(g,id)=>g.registry.get(id)?.name??String(id);
 const table=globalThis.ACC_TABLE_DEMO?.renderer({types,named,describe,commit,symbols,inspect,showActions,openZone:openPaperZone});
 const cueSetting=$('cues-enabled'), cueKey='accusation.table-cues.enabled';
 if(cueSetting){
  try{cueSetting.checked=localStorage.getItem(cueKey)!=='false';}catch{}
  cueSetting.addEventListener('change',()=>{try{localStorage.setItem(cueKey,String(cueSetting.checked));}catch{}});
 }
 const cues=table&&globalThis.ACC_TABLE_CUES?.controller({
  dialog:$('cue-dialog'),content:$('cue-content'),read:$('cue-read'),next:$('cue-next'),
  skip:$('cue-skip'),step:$('cue-step'),named,face:table.reveal,
  enabled:()=>Boolean(cueSetting?.checked&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
 });
 const mobileView=()=>window.matchMedia('(max-width:740px), (max-height:540px) and (pointer:coarse)').matches;
 function closeDialog(name){const modal=$(name);if(modal?.open)modal.close();}
 function openPaperZone(seat,zone){
  const dialog=$('paper-zone-dialog'),g=last?.game, label=globalThis.ACC_PAPER_BOARD?.labels[zone];
  if(!dialog||!g||!label||zone==='deck')return;
  const cards=g.cardsIn(seat,zone);
  $('paper-zone-title').textContent=(seat?'電腦':'你')+' · '+label+' '+cards.length+' 張';
  $('paper-zone-slot').replaceChildren(cards.length?(table?table.row(g,cards):cardList(g,cards)):el('p','這區目前沒有牌','muted'));
  if(!dialog.open)dialog.showModal();
 }
 $('paper-zone-close').addEventListener('click',()=>closeDialog('paper-zone-dialog'));
 function inspect(id){
  const g=last?.game;if(!table||!g?.registry.has(id))return;
  $('card-slot').replaceChildren(table.card(g,g.card(id),{details:true}));
  if(!$('card-dialog').open)$('card-dialog').showModal();
 }
 function showActions(){
  closeDialog('card-dialog');closeDialog('plot-dialog');closeDialog('discards-dialog');closeDialog('paper-zone-dialog');openDecision();
 }
 function openDecision(){
  if(!table)return;
  const decision=$('decision'),modal=$('choice-dialog');
  $('dialog-slot').append(decision);
  if(!modal.open)modal.showModal();
 }
 if(table){
  $('close-choice').addEventListener('click',()=>closeDialog('choice-dialog'));
  $('open-choice').addEventListener('click',openDecision);
  $('mobile-choose').addEventListener('click',openDecision);
  $('mobile-plot').addEventListener('click',()=>{
   if(last&&!$('plot-dialog').open)$('plot-dialog').showModal();
  });
  $('close-plot').addEventListener('click',()=>closeDialog('plot-dialog'));
  $('mobile-discards').addEventListener('click',()=>{
   if(last&&!$('discards-dialog').open)$('discards-dialog').showModal();
  });
  $('close-discards').addEventListener('click',()=>closeDialog('discards-dialog'));
  $('close-review')?.addEventListener('click',()=>closeDialog('review-dialog'));
  $('close-card').addEventListener('click',()=>closeDialog('card-dialog'));
  $('mobile-end').addEventListener('click',()=>{
   const p=last?.prompt;const i=p?.kind==='action'?p.options.findIndex(a=>a.kind==='end'&&!a.ritual):-1;
   if(i>=0&&last.game.cardsIn(0,'deck').length)commit(i);
  });
 }
 const optionText=(g,id,label)=>{
  const c=g.registry.get(id);
  if(c){
   const vals=label==='accuse'?['控訴聲量 '+g.voice(c.id,'accuse')]:[types[c.type],c.zone==='field'&&c.type==='follower'?(c.sin?'罪惡':'非罪惡'):null,...c.symbols];
   return c.name+'｜'+vals.filter(Boolean).join(' · ');
  }
  if(id==='exile'&&label==='cinnabar-snake-raid-mode')return '改為除外';
  if(id===0||id===1||id==='0'||id==='1')return players[Number(id)];
  if(typeof id==='string'&&id.includes('+')&&id.split('+').every(x=>g.registry.has(x)))return id.split('+').map(x=>named(g,x)).join('、');
  return optionLabels[id]??String(id);
 };
 const fill=(input,includeCustom)=>{
  const org=el('optgroup');org.label='八大教團原裝';
  for(const [key,name] of Object.entries(factions))org.append(new Option(name,key));
  input.append(org);
  const lab=el('optgroup');lab.label='研究牌組';
  for(const [key,name] of Object.entries(curated))lab.append(new Option(name,key));
  input.append(lab);
  if(includeCustom&&custom)input.append(new Option(factions[custom.main]+'＋'+factions[custom.sub]+'（你的牌組）','custom'));
 };
 fill($('player'),true);fill($('opponent'),false);$('player').value=custom?'custom':'fox';$('opponent').value='cro';
 showSave();
 if(custom)$('setup-note').textContent='已載入並驗證你的 24 張自訂牌組。';
 else if(!draft)$('setup-note').textContent='不確定選誰？第一局可以用白狐神社對鴉教團。';
 const enable=ok=>{
  ready=true;$('start').disabled=false;showSave();
  if(ok===false)$('setup-note').textContent='完整效果資料未載入，本次只顯示摘要。可重新整理再試。';
 };
 if(globalThis.ACC_CARD_EFFECTS?.ready)globalThis.ACC_CARD_EFFECTS.ready.then(enable);
 else enable();
 function card(g,c){
  const item=el('article',null,'battle-card');item.dataset.type=c.type;if(c.sin)item.dataset.sin='true';
  const heading=el('div',c.name,'battle-card-name');
  const stats=[types[c.type],c.locationType,...c.symbols];
  if(c.type==='follower')stats.push('聲量 '+c.volume,c.zone==='field'?(c.sin?'罪惡':'非罪惡'):null);
  if(c.type==='location')stats.push('守護 '+(c.zone==='field'?g.guard(c.id):c.guard??0));
  if(Number.isInteger(c.calamity))stats.push('災厄 '+c.calamity);
  if(Number.isInteger(c.stardust))stats.push('星塵門檻 '+c.stardust);
  heading.append(el('small',stats.filter(Boolean).join(' · ')));
  item.append(heading);
  globalThis.ACC_PRINTED_CARD?.thumbnail(item,c);
  const linked=[c.guardTarget&&'駐守：'+named(g,c.guardTarget),c.deconstructTarget&&'解構：'+named(g,c.deconstructTarget),
     c.attachedTo&&'附著：'+named(g,c.attachedTo)].filter(Boolean);
  if(linked.length)item.append(el('p',linked.join('；')));
  if(c.sourceUrl&&c.sourceUrl.startsWith('https://accusation-card-tool.pages.dev/')){
   const a=el('a','原圖與裁定');a.href=c.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';item.append(a);
  }
  const rules=el('details');rules.append(el('summary','完整卡文'));
  rules.addEventListener('toggle',()=>{
   if(!rules.open||rules.querySelector('.printed-card-text'))return;
   globalThis.ACC_PRINTED_CARD?.append(rules,c);
  });item.append(rules);
  return item;
 }
 function cardList(g,entries){const area=el('div',null,'battle-cards');area.append(...entries.map(c=>card(g,c)));return area;}
 function side(g,seat,label){
  const host=$(seat?'enemy':'self'), get=z=>g.cardsIn(seat,z), field=get('field');
  const summary=el('div',null,'battle-stats');
  ['手牌 '+get('hand').length,'牌庫 '+get('deck').length,'儀式 '+get('score').length+'／2','星塵 '+g.stardust(seat),'供品 '+get('sacrifice').length].forEach(x=>summary.append(el('span',x)));
  const sig=symbols.map(s=>[s,g.symbols(seat,s)]).filter(([,n])=>n).map(([s,n])=>s+' '+n).join(' · ');
  host.replaceChildren(el('h3',players[seat]+'｜'+label),summary,el('p',sig||'目前沒有場上符號','muted'));
  const cards=field.length?cardList(g,field):el('p','場上還沒有牌。','muted');
  host.append(globalThis.ACC_PAPER_BOARD.make({opponent:seat===1,field:cards,count:z=>get(z).length,onOpen:z=>openPaperZone(seat,z)}));
 }
 function describe(g,e){
  const p=players[e.seat], n=id=>named(g,id);
  switch(e.name){
   case 'mulligan-reveal':return players[e.seat]+'調度 '+(e.ids.length?e.ids.map(n).join('、'):'0 張')+'。';
   case 'play':return p+'打出「'+n(e.id)+'」。';
   case 'attack':return p+'以 '+(e.ids.map(n).join('、')||'卡牌效果')+(e.holyWar?'聖戰襲擊':'襲擊')+'「'+n(e.target)+'」。';
   case 'counter-reveal':return p+'以「'+n(e.id)+'」控訴「'+n(e.against)+'」。';
   case 'ritual-complete':return players[e.owner]+'完成「'+n(e.id)+'」。';
   case 'destroy':return '「'+n(e.id)+'」遭到破壞。';
   case 'exile':return '「'+n(e.id)+'」被除外。';
   case 'clear-sin':return '「'+n(e.id)+'」解除罪惡。';
   case 'guard':return '「'+n(e.id)+'」駐守「'+n(e.target)+'」，守護 +'+e.n+'。';
   case 'deconstruct':return '「'+n(e.id)+'」解構「'+n(e.target)+'」。';
   case 'quick':return p+'使用「'+n(e.id)+'」的快速效果。';
   case 'rebuild':return p+'重構「'+n(e.id)+'」。';
   case 'execute':return p+'執行「'+n(e.id)+'」。';
   case 'attach':return '「'+n(e.id)+'」附著於「'+n(e.target)+'」。';
   case 'sacrifice':return '「'+n(e.ritual)+'」獲得 1 張供品。';
   case 'turn-start':return '第 '+e.turn+' 回合，'+(e.seat===0?'輪到你':'電腦行動')+'。';
   default:return null;
  }
 }
 function actionText(g,a){
  const n=id=>named(g,id);
  if(a.kind==='end')return a.ritual?'執行「'+n(a.ritual)+'」並結束回合':g.cardsIn(0,'deck').length?'直接結束回合':'結束且不執行儀式（牌庫空，將落敗）';
  if(a.kind==='attack')return (a.holyWar?'聖戰':'襲擊')+'「'+n(a.target)+'」｜'+a.ids.map(n).join('、');
  const why={play:'打出',quick:'快速效果',location:'地點行動',rebuild:'重構儀式'}[a.kind];
  return why+'「'+n(a.id)+'」'+(a.payments?'｜'+(a.payments.length?a.payments.map(x=>n(x.id)+'（'+x.symbol+'）').join(' → '):'飛升無需素材'):'');
 }
 function customRaid(g,p){
  const d=el('details');d.append(el('summary','自行編排襲擊隊伍'));
  const area=el('div',null,'battle-actions'), select=el('select'), slots=el('div',null,'battle-actions');
  select.setAttribute('aria-label','選擇自訂襲擊目標');
  select.append(new Option('選擇目標與方式',''));
  p.raids.forEach((plan,i)=>select.append(new Option((plan.holyWar?'聖戰：':'襲擊：')+named(g,plan.target),String(i))));
  select.addEventListener('change',()=>{
   slots.replaceChildren();
   if(select.value==='')return;
   const plan=p.raids[Number(select.value)], ids=[];
   const message=el('p',null,'muted');message.setAttribute('aria-live','polite');
   const make=()=>({kind:'attack',ids:[...ids],target:plan.target,holyWar:plan.holyWar});
   const send=button('宣告'+(plan.holyWar?'聖戰':'襲擊'),()=>commit(make()),'primary');
   const buttons=plan.attackers.map(a=>button(named(g,a.id)+'｜聲量 '+a.voice+(a.solo?' · 需單獨襲擊':''),()=>{
    const i=ids.indexOf(a.id);if(i>=0)ids.splice(i,1);else ids.push(a.id);update();
   }));
   function update(){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(ids.includes(plan.attackers[i].id))));
    message.textContent='所選聲量 '+plan.attackers.filter(x=>ids.includes(x.id)).reduce((n,x)=>n+x.voice,0)+'／需要 '+Math.max(0,plan.required)+'（已計入場上加成）';
    send.disabled=!raidFrom(make(),p.raids);
   }
   slots.append(...buttons,message,send);update();
  });
  area.append(select,slots);d.append(area);return d;
 }
 function actOptions(g,p,host){
  const groups=[['play','打出手牌或陰謀區'],['attack','襲擊或聖戰'],['location','地點行動'],['quick','快速效果'],['rebuild','重構儀式'],['end','結束回合']];
  for(const [kind,title] of groups){
   const indexed=p.options.map((a,i)=>[a,i]).filter(([a])=>a.kind===kind);
   if(!indexed.length)continue;
   const area=el('div',null,'battle-actions');
   const add=(to,list)=>to.replaceChildren(...list.map(([a,i])=>button(actionText(g,a),()=>{
     if(a.kind==='end'&&!a.ritual&&!g.cardsIn(0,'deck').length&&!confirm('牌庫已空，不執行儀式就結束會直接落敗。確定嗎？'))return;
     commit(i);
   },kind==='end'&&a.ritual?'primary':null)));
   if(indexed.length>10&&(kind==='attack'||kind==='play')){
    const filter=el('select');filter.setAttribute('aria-label',kind==='attack'?'篩選襲擊目標':'篩選要打出的牌');
    const ids=[...new Set(indexed.map(([a])=>a.target??a.id))];
    filter.append(new Option(kind==='attack'?'選擇襲擊目標':'選擇要打出的牌',''));
    ids.forEach(id=>filter.append(new Option(named(g,id),id)));
    const matches=el('div',null,'battle-actions');area.append(filter,matches);
    filter.addEventListener('change',()=>add(matches,indexed.filter(([a])=>(a.target??a.id)===filter.value)));
   }else add(area,indexed);
   if(kind==='end'){if(p.raids.length)host.append(customRaid(g,p));host.append(area);}
   else{
    const group=el('details');group.open=kind==='play';group.append(el('summary',title+' · '+indexed.length),area);host.append(group);
   }
  }
 }
 function chooseOptions(g,p,host){
  const wrap=el('div',null,'battle-actions battle-choices');
  const order=p.label.includes('order')&&p.max>1;
  const opening=p.kind==='mulligan';
  const picks=opening?el('div',null,'battle-mulligan-card-grid'):wrap;
  if(opening)wrap.append(picks);
  const configText=el('p',null,'muted');configText.setAttribute('aria-live','polite');
  const all=p.options.map(id=>button('',()=>{
   const i=selected.indexOf(id);
   if(i>=0)selected.splice(i,1);
   else if(p.max===1)selected=[id];
   else if(selected.length<p.max)selected.push(id);
   update();save();
  }));
  const send=button('確認選擇',()=>commit([...selected]),'primary');
  function update(){
   all.forEach((b,i)=>{
    const n=selected.indexOf(p.options[i]);
    b.querySelector('.battle-option-label').textContent=(order&&n>=0?(n+1)+'. ':'')+(opening?named(g,p.options[i]):optionText(g,p.options[i],p.label));
    b.setAttribute('aria-pressed',String(n>=0));
   });
   configText.textContent=(order?'按點選順序結算。':'')+'已選 '+selected.length+'，需選 '+(p.min===p.max?p.min:p.min+'–'+p.max)+' 項。';
   send.disabled=selected.length<p.min||selected.length>p.max||(p.min===0&&!selected.length);
  }
  for(const [i,option] of p.options.entries()){
   const choice=all[i];choice.append(el('span',null,'battle-option-label'));
   const c=g.registry.get(option);
   if(c&&(opening||table)){
    if(opening&&c.owner!==0) { picks.append(choice); continue; }
    if(opening||c.owner===0&&c.zone!=='deck'||['field','plot','discard','exile','score'].includes(c.zone))globalThis.ACC_PRINTED_CARD?.thumbnail(choice,c);
    if(opening){
     choice.setAttribute('aria-label','換掉 '+c.name);picks.append(choice);
     continue;
    }
    choice.classList.add('battle-choice-with-art');
    const line=el('div',null,'battle-choice-line');
    const view=button('放大',()=>inspect(option));view.setAttribute('aria-label','放大卡面：'+named(g,option));
    line.append(choice,view);picks.append(line);
   }else picks.append(choice);
  }
  wrap.append(configText,send);
  if(order)wrap.append(button('重新排序',()=>{selected=[];update();save();}));
  if(p.min===0)wrap.append(button(p.label==='accuse'?'不控訴':p.label==='guard'?'不駐守':p.kind==='mulligan'?'保留整手，不調度':'略過這個選擇',()=>commit([])));
  update();host.append(wrap);
 }
 const hintKey='accusation.tactics.enabled';
 let hintsOn=false;try{hintsOn=local?.getItem(hintKey)==='yes';}catch{}
 function hints(g,p,host){
  const engine=globalThis.ACC_TACTICS;if(!engine)return;
  const box=el('aside',null,'table-hints'),toggle=el('input');toggle.type='checkbox';toggle.checked=hintsOn;
  const label=el('label');label.append(toggle,document.createTextNode('顯示戰術提示'));box.append(label);
  const results=el('div');box.append(results);host.append(box);
  function update(){
   results.replaceChildren();if(!hintsOn)return;
   const result=engine.suggest(g,p,{getConditions:globalThis.ACC_CARD_EFFECTS?.ritualConditions});
   for(const x of result.paths){
    const entry=el('div',null,'table-hint-path');entry.append(el('strong',x.title),el('p',x.why));results.append(entry);
   }
   for(const note of result.reminders)results.append(el('p',note,'muted'));
   if(!result.paths.length)results.append(el('p','目前沒有可比較的提示。','muted'));
  }
  toggle.addEventListener('change',()=>{hintsOn=toggle.checked;try{local?.setItem(hintKey,hintsOn?'yes':'no');}catch{}update();});
  update();
 }
 function openReview(){
  const api=globalThis.ACC_MATCH_REVIEW,dialog=$('review-dialog'),slot=$('review-slot');
  if(!api||!last||!dialog)return;
  const g=last.game, report=api.summarize(g,commands);
  slot.replaceChildren(el('h3',g.result?(g.result.winner===0?'你獲勝':'電腦獲勝'):'停止，未計勝負'));
  slot.append(el('p',g.result?winReasons[g.result.reason]??g.result.reason:(last.stopped?.message??'本局未正常結束。')));
  function panel(title,items,open=false){
   const d=el('details');d.open=open;d.append(el('summary',title));
   if(items.length){const ul=el('ul');for(const msg of items)ul.append(el('li',msg));d.append(ul);}
   slot.append(d);return d;
  }
  const pivots=report.pivots.map(x=>'第 '+x.turn+' 回合｜'+x.line);
  panel('關鍵轉折及儀式進度',pivots.length?pivots:['沒有記錄到完成、遭控訴的儀式或其他決勝事件。'],true);
  panel('控訴觀察',report.accusation.length?report.accusation.map(x=>'第 '+x.turn+' 回合｜'+x.line+'。'+x.note):['沒有停下來讓你選擇是否控訴的時機。']);
  const rounds=panel('逐回合紀錄',[]);
  const checkpoint=el('div',null,'table-review-checkpoint');
  const counts=seat=>g.cardsIn(seat,'score').length;
  panel('操作還是構築？',[
   '終局儀式 '+counts(0)+'：'+counts(1)+'。一局只能指出卡在哪裡，不能證明牌組本身有問題。',
   '先在「逐回合紀錄」選一個決策，比較同一手牌下是否有不同做法。如果換不同種子和對手仍常卡在同一條件，再檢查符號或對應牌的配置。'
  ]);
  slot.append(checkpoint);
  if(!report.turns.length)rounds.append(el('p','還沒有完整回合資料。'));
  for(const t of report.turns){
   const d=el('details');d.append(el('summary','第 '+t.turn+' 回合 · '+players[t.seat]+' · 一般行動 '+t.spent+'／'+t.budget));
   const usage='抽牌 '+t.draw.join('／')+'，棄牌 '+t.discards.join('／')+'（你／電腦）';
   d.append(el('p',usage+(t.unused===null?'。':t.unused?'。剩 '+t.unused+' 個一般行動；留資源未必是失誤。':'。行動用完不等於效率高。')));
   if(t.events.length){const list=el('ul');for(const e of t.events)list.append(el('li',e.line));d.append(list);}
   const buttons=el('div',null,'battle-actions');
   for(const k of t.decisions)buttons.append(button('檢查：'+k.line,()=>reviewStep(k,checkpoint)));
   if(buttons.childElementCount)d.append(buttons);
   rounds.append(d);
  }
  if(!dialog.open)dialog.showModal();
 }
 function reviewStep(k,slot){
  const api=globalThis.ACC_MATCH_REVIEW;
  slot.replaceChildren(el('h4','重看第 '+k.turn+' 回合'));
  const hint=el('p','用同一個種子和已發生的操作重建當時局面。');slot.append(hint);
  try{
   const {game:g,prompt:p}=session(config,commands.slice(0,k.i)),saved=commands[k.i];
   if(!p||p.key!==saved.key)throw Error('無法重建這個決策。');
   const variants=api.replaceable(p,saved.answer);
   if(p.kind==='action'){
    const powers=p.options.filter((a,i)=>i!==saved.answer&&['quick','location','rebuild'].includes(a.kind));
    if(powers.length)slot.append(el('p','當時也能用：'+powers.map(a=>actionText(g,a)).join('、')+'。有選項不表示應該使用。'));
   }
   if(!variants.length){slot.append(el('p','這個決策點沒有其他合法選項。'));slot.scrollIntoView({block:'nearest'});return;}
   const select=el('select');select.setAttribute('aria-label','合法替代行動');
   select.append(new Option('選一個當時的合法替代行動',''));
   variants.forEach((action,i)=>select.append(new Option(p.kind==='action'?actionText(g,p.options[action]):action.length?'用「'+named(g,action[0])+'」控訴':'不控訴',String(i))));
   const result=el('div',null,'table-review-compare');result.setAttribute('aria-live','polite');
   const launch=button('重跑比較',()=>{
    if(select.value==='')return;
    try{
     const pair=api.compare(session,config,commands,k.i,variants[Number(select.value)]);
     if(!pair)throw Error('沒有可比較的合法分支。');
     const reportBranch=(title,x)=>{
      const col=el('section');col.append(el('h5',title));
      if(x.stopped)col.append(el('p','分支停止，不作勝負推論：'+x.stopped));
      else if(x.result)col.append(el('p',(x.result.winner===0?'你獲勝：':'電腦獲勝：')+(winReasons[x.result.reason]??x.result.reason)));
      else col.append(el('p','第 '+x.turn+' 回合 · '+players[x.active]+'剩 '+x.actions+' 行動'));
      col.append(el('p',x.seats.map((s,i)=>players[i]+'：手牌 '+s.hand+'／場上 '+s.field+'／儀式 '+s.score+'／牌庫 '+s.deck).join('；')));
      if(x.lines.length){const list=el('ul');for(const line of x.lines)list.append(el('li',line));col.append(list);}
      return col;
     };
     result.replaceChildren(reportBranch('原本行動',pair.actual),reportBranch('替代行動',pair.variant));
    }catch(e){result.replaceChildren(el('p','重跑停止：'+e.message));}
   });
   slot.append(el('p','兩邊只結算到下一次玩家選擇或終局；這不是勝率，也不是對整局的預測。'),select,launch,result);
  }catch(e){hint.textContent=e.message;}
  slot.scrollIntoView({block:'nearest'});
 }
 function showStop(g,stopped,labels,host){
  const api=globalThis.ACC_STOP_REPORT;
  if(!api){host.append(el('p',stopped.message));return;}
  const data=api.summary({game:g,stopped,config,labels,commandCount:commands.length});
  const box=el('section',undefined,'battle-stop-report');
  const list=el('dl');
  for(const [k,v] of data.records)list.append(el('dt',k),el('dd',v));
  const copy=el('details');
  copy.append(el('summary','查看／複製停局回報'));
  const input=el('textarea');input.readOnly=true;input.rows=6;input.value=data.report;
  input.setAttribute('aria-label','停局回報文字');
  copy.append(input,button('選取回報文字',()=>{input.focus();input.select();}));
  box.append(list,el('p','相同種子只重現牌序；若要重現停局，也要做相同的操作。','muted'),copy);
  host.append(box);
 }
 function render(focus=true){
  const epoch=++renderEpoch;
  const {game:g,prompt:p,stopped,labels}=last, decision=$('decision');
  $('round').textContent=(g.phase==='mulligan'?'開局調度':'第 '+g.turnNumber+' 回合')+' · '+(g.first===0?'你先手':'電腦先手');
  $('turn').textContent=g.result?(g.result.winner===0?'你贏了':'電腦獲勝'):stopped?'對局已停止':p?.kind==='mulligan'?'選擇開局手牌':g.turn===0?'你的回合':'電腦的回合';
  $('meta').textContent='洗牌種子 '+config.seed+(g.phase==='main'&&!stopped?' · 當前玩家剩 '+g.actions+' 個一般行動':'');
  if(table){
   table.begin(g,p);table.side(g,1,labels[1],$('enemy'));table.side(g,0,labels[0],$('self'));
   table.center(g,p,$('center'));$('hand').replaceChildren(table.row(g,g.cardsIn(0,'hand'),{hand:true}));
  }else{
   side(g,1,labels[1]);side(g,0,labels[0]);$('hand').replaceChildren(...g.cardsIn(0,'hand').map(c=>card(g,c)));
  }
  $('log').replaceChildren(...g.trace.map(e=>describe(g,e)).filter(Boolean).slice(-22).reverse().map(x=>el('li',x)));
  const autoPopup=Boolean(table&&(p?.kind==='choice'||(p?.kind==='mulligan'||stopped)&&mobileView()));
  if(table){
   if(autoPopup)$('dialog-slot').append(decision);
   else {closeDialog('choice-dialog');$('journal').before(decision);}
   table.mobile(g,labels,[$('mobile-opp'),$('mobile-self'),$('mobile-hand')]);
   $('mobile-event').textContent=table.recentLine();
   table.plot(g,labels,$('plot-slot'),$('mobile-plot'));
   table.discards(g,labels,$('discards-slot'),$('mobile-discards'));
   const mobileAction=$('mobile-choose');
   mobileAction.textContent=stopped||g.result?'查看結果':p?.kind==='mulligan'?'選擇調度':p?.kind==='choice'?'回到選擇':'可用行動';
   $('mobile-end').hidden=!(p?.kind==='action'&&g.cardsIn(0,'deck').length>0&&!p.options.some(a=>a.kind==='end'&&a.ritual));
  }
  const host=$('options');host.replaceChildren();const title=$('decision-title'),sub=$('decision-text');
  if(stopped||g.result){
   title.textContent=stopped?'本局不計勝負':'對局結束';
   sub.textContent=stopped?(stopped.kind==='rule'?'規則引擎安全停局：可能是待確認裁定或超出已驗證範圍，這局不判勝負。':'已到模擬安全上限。這局不判勝負。'):winReasons[g.result.reason]??g.result.reason;
   if(stopped)showStop(g,stopped,labels,host);
   if($('review-dialog')&&globalThis.ACC_MATCH_REVIEW)host.append(button('查看對局復盤',openReview,'primary'));
   host.append(button('再打一局',reset));
  }else if(p.kind==='action'){
   title.textContent='選擇行動';sub.textContent='可以查手牌及場面再決定。不用把行動全花完才結束回合。';hints(g,p,host);actOptions(g,p,host);
  }else{
   title.textContent=choiceTitle(p.label);
   if(p.label==='accuse'){
    const kind={chant:'詠頌',spell:'魔法',ritual:'儀式',location:'地點行動'}[p.window?.kind]??'效果';
    sub.textContent='「'+named(g,p.source)+'」正在執行'+kind+'（災厄 '+p.window?.doom+'）。可用 1 名聲量達標的手牌信徒控訴。';
   }else if(p.label==='guard'){
    sub.textContent=(p.source?'「'+named(g,p.source)+'」現在可以駐守。':'現在可以駐守。')+' 選一個己方地點再確認；也可以不駐守。';
   }else if(p.label==='chant-or-guard')sub.textContent='這張牌同時能詠頌和駐守。先選要處理哪個，這不是二選一。';
   else if(p.kind==='mulligan')sub.textContent='選中要換掉的牌，會抽同數量，再把換下的牌洗回牌庫。';
   else sub.textContent=(p.source?'「'+named(g,p.source)+'」需要你的決定。':'請依目前效果選擇。')+' 若要求多個目標，會按點選順序處理。';
   if(p.label==='accuse')hints(g,p,host);
   chooseOptions(g,p,host);
  }
  const finish=()=>{
   if(epoch!==renderEpoch||!active)return;
   if(autoPopup&&!$('choice-dialog').open)$('choice-dialog').showModal();
   if(focus&&(!table||!mobileView()||autoPopup))title.focus({preventScroll:true});
  };
  const frames=table?.cues()??[];
  if(cues?.willPlay(frames))closeDialog('choice-dialog');
  const motion=cues?.show(g,frames);
  if(motion)motion.then(finish);else finish();
 }
 function run(focus=true,draft=null){
  try{
   const next=session(config,commands);
   if(draft&&next.prompt&&draft.key===next.prompt.key&&next.prompt.kind!=='action'){
    const proposed=[...new Set(draft.ids)];
    selected=proposed.length<=next.prompt.max&&proposed.every(x=>next.prompt.options.includes(x))?proposed:[];
   }else selected=[];
   last=next;render(focus);save();
  }
  catch(e){
   $('decision-title').textContent='對局無法繼續';
   $('decision-text').textContent='程式無法完成此操作，本局不計勝負。'+e.message;
   $('options').replaceChildren(button('返回開局設定',reset,'primary'));
   $('decision-title').focus();
  }
 }
 function commit(answer){
  if(!active||!last?.prompt||last?.stopped||$('cue-dialog')?.open)return;
  closeDialog('card-dialog');closeDialog('plot-dialog');closeDialog('discards-dialog');closeDialog('paper-zone-dialog');
  commands.push({key:last.prompt.key,answer});
  run();
 }
 function reset(){
  closeDialog('choice-dialog');closeDialog('card-dialog');closeDialog('plot-dialog');closeDialog('discards-dialog');closeDialog('paper-zone-dialog');closeDialog('review-dialog');
  renderEpoch++;active=false;cues?.stop();config=null;last=null;commands=[];table?.reset();
  $('live').hidden=true;$('setup').hidden=false;showSave();$('start').focus();
 }
 $('restart').addEventListener('click',()=>{
  if(readSave().data||last?.game.result||last?.stopped||confirm('目前無法保存對局。確定要返回開局設定嗎？'))reset();
 });
 function rnd(){return crypto.getRandomValues(new Uint32Array(1))[0];}
 $('resume').addEventListener('click',()=>{
  const {data}=readSave();if(!data||active||!ready){showSave();return;}
  config=data.config;active=true;commands=data.commands;
  $('live').hidden=false;$('setup').hidden=true;run(true,data.draft);$('live').scrollIntoView({block:'start'});
 });
 $('setup').addEventListener('submit',e=>{
  e.preventDefault();if(active||!ready)return;
  if(readSave().data?.result==='paused'&&!confirm('開始新局會覆蓋這個瀏覽器的上一局。確定嗎？'))return;
  const first=$('first').value;
  config={seed:$('seed').value===''?rnd():$('seed').valueAsNumber,first:first==='random'?rnd()%2:Number(first),
   player:$('player').value,opponent:$('opponent').value,level:$('level').value,custom};
  active=true;commands=[];$('live').hidden=false;$('setup').hidden=true;
  run();$('live').scrollIntoView({block:'start'});
 });
})();
