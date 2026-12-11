'use strict';
const cards=typeof ACC_CARDS === "undefined" ? [] : ACC_CARDS, effects=typeof ACC_EFFECTS === "undefined" ? {} : ACC_EFFECTS, guides=typeof ACC_GUIDES === "undefined" ? [] : ACC_GUIDES, names=guides.map(g=>g[0]), byId=new Map(cards.map(c=>[c.id,c]));
const $=s=>document.querySelector(s), element=(t,s,c)=>{const n=document.createElement(t);if(s!==undefined)n.textContent=s;if(c)n.className=c;return n;};
const append=(p,...ch)=>{p.append(...ch);return p;};
const opts=(s,list,all)=>{if(all)s.add(new Option('不限',''));list.forEach(x=>s.add(new Option(x,x)));};
function go(id){document.getElementById(id)?.scrollIntoView();}
if ($('#card-list')) {
const f=$('#faction-filter'), type=$('#type-filter'), search=$('#search'), list=$('#card-list');
opts(f,[...names,'放逐者'],true);
const query=new URLSearchParams(location.search);
const faction=query.get('faction');
if ([...names,'放逐者'].includes(faction)) f.value=faction;
search.value=query.get('q') ?? '';
const norm=v=>v.normalize('NFKC').toLowerCase().trim();
function renderCards(){
 const q=norm(search.value), out=cards.filter(c=>(!f.value||c.faction===f.value)&&(!type.value||c.type===type.value)&&(!q||norm([c.name,c.id,c.faction,c.type,...c.symbols,c.locationType ?? '',effects[c.id] ?? ''].join(' ')).includes(q)));
 $('#card-count').textContent=out.length ? '找到 '+out.length+' 張' : '找不到符合條件的卡。';
 list.replaceChildren(...out.map(c=>{
  const bits=[c.type];
  if(c.locationType)bits.push('地點類型：'+c.locationType);
  bits.push(...c.symbols);
  [['聲量','volume'],['守護','guard'],['災厄','calamity'],['星塵','stardust']].forEach(([label,key])=>{if(c[key]!=null)bits.push(label+' '+c[key]);});
  const source=element('a','開啟原卡全文','card-source');
  source.href='https://accusation-card-tool.pages.dev/card/'+encodeURIComponent(c.id)+'/';
  source.target='_blank';source.rel='noopener noreferrer';
  source.setAttribute('aria-label','在原查卡工具開啟「'+c.name+'」的完整卡文（另開視窗）');
  const summary=append(element('p',undefined,'effect-summary'),element('strong','效果摘要'),document.createTextNode(effects[c.id] ?? '此卡暫無效果摘要。'));
  const card=append(element('article',undefined,'mini card-index-entry'),element('small',c.faction+' · '+c.id.toUpperCase()),element('h3',c.name),element('p',bits.join(' · '),'card-stats'),summary,source,append(element('span',' · ','muted'),Object.assign(element('a','規則資料','card-source'),{href:'research.html?card='+encodeURIComponent(c.id)})));
  globalThis.ACC_PRINTED_CARD?.thumbnail(card,{printedId:c.id,name:c.name},{sizes:'(max-width: 480px) 208px, (max-width: 630px) 43vw, 208px'});
  return card;
 }));
}
[f,type].forEach(n=>n.addEventListener('change',renderCards));search.addEventListener('input',renderCards);renderCards();
}
function cardHref(faction,id){
 const query=new URLSearchParams({faction});
 if (id) query.set('q',id);
 return 'cards.html?'+query;
}
if ($('#faction-list')) guides.forEach(([name,box,role,opening,mid,pit,key,pace,gamePlan],i)=>{
 const a=element('article',undefined,'faction');
 const linkList=element('div',undefined,'actions key-links');
 for(const id of key){const b=element('a',byId.get(id).name,'chip ghost');b.href=cardHref(name,id);linkList.append(b);}
 const all=element('a','看教團 24 張 →','ghost');all.href=cardHref(name);
 const desc=(label,str)=>append(element('p'),element('strong',label+'｜'),document.createTextNode(str));
 append(a,element('small',String(i+1).padStart(2,'0')+' / '+box),element('h3',name),element('span',pace+' · '+role,'badge'),append(element('div',undefined,'faction-plan'),element('h4','主要遊戲方向'),element('p',gamePlan)),desc('開局',opening),desc('轉線',mid),desc('陷阱',pit),linkList,all);
 $('#faction-list').append(a);
});

if ($('#deck-pool')) {
const main=$('#main-faction'), sub=$('#sub-faction'), status=$('#deck-status'), pool=$('#deck-pool'), output=$('#deck-output');
opts(main,names);opts(sub,names);main.value='白狐神社';sub.value='鴉教團';
let picked=new Map();
const draftKey='acc-strategy-deck-draft-v1';
function saveDraft(){try{sessionStorage.setItem(draftKey,JSON.stringify({main:main.value,sub:sub.value,picked:[...picked]}));return true;}catch{return false;}}
const fixed=c=>c.type==='儀式'||c.type==='教主';
const neutral=c=>c.faction==='放逐者';
const limits={main:12,sub:8};
const available=(name,keep)=>cards.filter(c=>c.faction===name&&(keep||!fixed(c)));
const neutrals=available('放逐者',false);
function state(){
 const must=available(main.value,true).filter(fixed);
 const eligible=(c,side)=>c&&!fixed(c)&&(neutral(c)||c.faction===(side==='main'?main.value:sub.value));
 const m=cards.filter(c=>picked.get(c.id)==='main'&&eligible(c,'main'));
 const s=cards.filter(c=>picked.get(c.id)==='sub'&&eligible(c,'sub'));
 const valid=main.value!==sub.value&&must.filter(c=>c.type==='教主').length===1&&must.filter(c=>c.type==='儀式').length===3&&m.length===12&&s.length===8&&picked.size===m.length+s.length;
 return {must,m,s,valid};
}
function renderDeckFeedback(current){
 const data=globalThis.ACC_DECK_FEEDBACK.summarize(current,probability);
 $('#deck-draw-info').textContent='隨機牌堆 '+data.drawSize+'／20 張。'+(current.valid?
  '「開局」是 3 抽至少抽到 1 張該類型的機率，不含調度或卡牌效果。':
  '完成合法 24 張牌組後，顯示各類型的基本開局抽取機率。');
 $('#deck-type-breakdown').replaceChildren(...data.types.map(({type,total,fixed,chance})=>{
  const bar=element('span',undefined,'deck-type-fill');
  bar.style.width=(total/24*100)+'%';
  const track=append(element('span',undefined,'deck-type-track'),bar);
  track.setAttribute('aria-hidden','true');
  const detail=fixed?'固定，不進隨機牌堆':chance!==null?'開局 '+(chance*100).toFixed(1)+'%':'';
  return append(element('li'),element('strong',type),element('span',total+' 張','deck-type-count'),
   element('small',detail),track);
 }));
 const {main:m,sub:s}=data;
 $('#deck-exile-info').textContent='放逐者：主要 '+m.exiles+' 張（剩 '+m.remaining+' 格）｜附屬 '+s.exiles+' 張（剩 '+s.remaining+' 格）。換邊先取消原本那側，同卡不重複計入。';
 for(const side of ['main','sub']){
  const summary=pool.querySelector('[data-exile-side="'+side+'"]');
  summary.textContent='放逐者（'+(side==='main'?'主要':'附屬')+'） · 已選 '+data[side].exiles+' 張';
 }
}
function update(){
 const current=state(), {must,m,s,valid}=current;
 saveDraft();
 const nm=m.filter(neutral).length,ns=s.filter(neutral).length;
 status.textContent=(valid?'✓ 構築條件通過。':'尚未完成。')+' 固定 '+must.length+'｜主要 '+m.length+'/12（放逐者 '+nm+'）｜附屬 '+s.length+'/8（放逐者 '+ns+'）｜共 '+(must.length+m.length+s.length)+'/24';
 renderDeckFeedback(current);
 status.classList.toggle('good',valid);$('#deck-copy').disabled=!valid;$('#deck-battle').disabled=!valid;output.value='';
 pool.querySelectorAll('input').forEach(x=>{
   const selected=picked.get(x.value),side=x.dataset.deckSide;
   x.checked=selected===side;
   x.disabled=!x.checked&&(Boolean(selected)||(side==='main'?m.length:s.length)>=limits[side]);
 });
}
function cardChoices(entries,side){
 const wrap=element('div',undefined,'pool-grid');
 for(const c of entries){
   const box=element('input');box.type='checkbox';box.value=c.id;box.dataset.deckSide=side;
   box.addEventListener('change',()=>{
     const selected=picked.get(c.id);
     const st=state(),used=side==='main'?st.m.length:st.s.length;
     if(box.checked){if(!selected&&used<limits[side])picked.set(c.id,side);}
     else if(selected===side)picked.delete(c.id);
     update();
   });
   wrap.append(append(element('label'),box,element('span',c.name),element('small',c.type)));
 }
 return wrap;
}
function drawPool(){
 const {must}=state();
 const parts=[element('p','固定：'+must.map(c=>c.name).join('、'),'muted')];
 [[main.value,'主教團一般牌','main'],[sub.value,'附屬教團一般牌','sub']].forEach(([name,label,side])=>{
  const field=element('fieldset');field.append(element('legend',label+' · '+name));
  const summary=element('summary');summary.dataset.exileSide=side;
  const detail=append(element('details',undefined,'neutral-pool'),summary,cardChoices(neutrals,side));
  field.append(cardChoices(available(name,false),side),detail);parts.push(field);
 });
 pool.replaceChildren(...parts);update();
}
for(const el of [main,sub])el.addEventListener('change',()=>{if(sub.value===main.value){const other=el===main?sub:main;other.value=names.find(x=>x!==el.value);}picked=new Map();drawPool();});
const allPresets=[...ACC_PRESETS,...(globalThis.ACC_RESEARCH_PRESETS??[])];
function loadPreset(p){
 main.value=p.main;sub.value=p.sub;
 picked=new Map(p.ids.map(id=>[id,byId.get(id).faction===p.main?'main':'sub']));
 drawPool();
}
for(const p of allPresets){
 const btn=element('button','載入這副牌','ghost');btn.addEventListener('click',()=>{loadPreset(p);go('main-faction');status.focus({preventScroll:true});});
 $('#presets').append(append(element('article'),element('span',p.main+' × '+p.sub,'badge'),element('h3',p.title),element('p',p.hint),btn));
}
status.tabIndex=-1;
const presetName=new URLSearchParams(location.search).get('deck');
const requestedPreset=history.state?.loadedDeck===presetName ? undefined : allPresets.find(p=>p.title===presetName);
function restoreDraft(){
 try{
  const d=JSON.parse(sessionStorage.getItem(draftKey));
  if (!d || !names.includes(d.main)||!names.includes(d.sub)||d.main===d.sub||!Array.isArray(d.picked)) return;
  const draft=new Map();
  const used={main:0,sub:0};
  for (const [id,side] of d.picked){
   if (side!=='main'&&side!=='sub') return;
   const c=byId.get(id);
   if(!c||fixed(c)||draft.has(id)||(!neutral(c)&&c.faction!==d[side])||++used[side]>limits[side]) return;
   draft.set(id,side);
  }
  main.value=d.main;sub.value=d.sub;picked=draft;
 }catch{}
}
if(requestedPreset){
 loadPreset(requestedPreset);
 if (saveDraft()) history.replaceState({...history.state,loadedDeck:presetName},'');
}else{restoreDraft();drawPool();}
$('#deck-copy').addEventListener('click',()=>{const {must,m,s,valid}=state();if(!valid)return;output.value=[main.value+' × '+sub.value+'｜24 張','【教主與儀式】',...must.map(c=>c.name),'【主要教團】',...m.map(c=>c.name+(neutral(c)?'（放逐者）':'')),'【附屬教團】',...s.map(c=>c.name+(neutral(c)?'（放逐者）':''))].join('\n');output.focus();output.select();});

// The deck contains only public card IDs; the fragment keeps it out of HTTP requests.
$('#deck-battle').addEventListener('click',()=>{
 const {must,m,s,valid}=state();if(!valid)return;
 const fixed=must.find(c=>c.type==='教主'), secondary=available(sub.value,true).find(c=>c.type==='教主');
 const deck={main:fixed.id.slice(0,3),sub:secondary.id.slice(0,3),mainIds:m.map(c=>c.id),subIds:s.map(c=>c.id)};
 location.href='battle-demo.html#deck='+encodeURIComponent(JSON.stringify(deck));
});

function choose(n,k){if(k<0||k>n)return 0;let r=1;k=Math.min(k,n-k);for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r;}
function probability(N,K,n,k){
 if (![N,K,n,k].every(Number.isInteger)||N<1||N>200||K<0||K>N||n<0||n>N||k<1||k>200)return null;
 const denom=choose(N,n);
 let hits=0;for(let i=Math.max(k,n-(N-K));i<=Math.min(n,K);i++)hits+=choose(K,i)*choose(N-K,n-i);
 return {hits:Math.min(1,hits/denom),none:choose(N-K,n)/denom};
}
function refreshProb(){
 const v=probability(...['p-size','p-copies','p-draw','p-need'].map(id=>document.getElementById(id).valueAsNumber));
 $('#prob').textContent=v?(v.hits*100).toFixed(1)+'%':'請檢查輸入';
 $('#prob-miss').textContent=v?'此條件完全沒抽到：'+(v.none*100).toFixed(1)+'%':'張數不得超過牌堆；最低抽中數須為正整數。';
}
document.querySelectorAll('.stats input').forEach(x=>x.addEventListener('input',refreshProb));refreshProb();
}
const responses={right:'可以。聲量 5 達到災厄門檻；這會擋住儀式效果，而不是把儀式牌直接移出場。',wrong:'不能合併。一次控訴只能由一名信徒達到災厄門檻。',pass:'規則允許不控訴，但這題的對手成功結算就會取得第二分。沒有其他阻擋方式時，應該用聲量 5。'};
document.querySelectorAll('[data-answer]').forEach(b=>b.addEventListener('click',()=>{$('#quiz-result').textContent=responses[b.dataset.answer];document.querySelectorAll('[data-answer]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));}));
