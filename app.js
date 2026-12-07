'use strict';
const cards=ACC_CARDS, effects=ACC_EFFECTS, guides=ACC_GUIDES, names=guides.map(g=>g[0]), byId=new Map(cards.map(c=>[c.id,c]));
const $=s=>document.querySelector(s), element=(t,s,c)=>{const n=document.createElement(t);if(s!==undefined)n.textContent=s;if(c)n.className=c;return n;};
const append=(p,...ch)=>{p.append(...ch);return p;};
const opts=(s,list,all)=>{if(all)s.add(new Option('不限',''));list.forEach(x=>s.add(new Option(x,x)));};
function go(id){document.getElementById(id)?.scrollIntoView();}
const f=$('#faction-filter'), type=$('#type-filter'), search=$('#search'), list=$('#card-list');
opts(f,[...names,'放逐者'],true);
const norm=v=>v.normalize('NFKC').toLowerCase().trim();
function renderCards(){
 const q=norm(search.value), out=cards.filter(c=>(!f.value||c.faction===f.value)&&(!type.value||c.type===type.value)&&(!q||norm([c.name,c.id,c.faction,c.type,...c.symbols,effects[c.id] ?? ''].join(' ')).includes(q)));
 $('#card-count').textContent=out.length ? '找到 '+out.length+' 張' : '找不到符合條件的卡。';
 list.replaceChildren(...out.map(c=>{
  const bits=[c.type,...c.symbols];
  [['聲量','volume'],['守護','guard'],['災厄','calamity'],['星塵','stardust']].forEach(([label,key])=>{if(c[key]!=null)bits.push(label+' '+c[key]);});
  const source=element('a','到查卡工具搜尋原文','card-source');
  source.href='https://accusation-card-tool.pages.dev/';
  source.target='_blank';source.rel='noopener noreferrer';
  source.setAttribute('aria-label','在原查卡工具搜尋「'+c.name+'」的完整卡文（另開視窗）');
  const summary=append(element('p',undefined,'effect-summary'),element('strong','效果摘要'),document.createTextNode(effects[c.id] ?? '此卡暫無效果摘要。'));
  return append(element('article',undefined,'mini'),element('small',c.faction+' · '+c.id.toUpperCase()),element('h3',c.name),element('p',bits.join(' · '),'card-stats'),summary,source);
 }));
}
[f,type].forEach(n=>n.addEventListener('change',renderCards));search.addEventListener('input',renderCards);renderCards();
function filterCards(faction,searchTerm=''){f.value=faction;type.value='';search.value=searchTerm;renderCards();location.hash='cards';go('cards');}
guides.forEach(([name,box,role,opening,mid,pit,key,pace],i)=>{
 const a=element('article',undefined,'faction');
 const linkList=element('div',undefined,'actions key-links');
 for(const id of key){const b=element('button',byId.get(id).name,'chip');b.addEventListener('click',()=>filterCards(name,id));linkList.append(b);}
 const all=element('button','看教團 24 張 →','ghost');all.addEventListener('click',()=>filterCards(name));
 const desc=(label,str)=>append(element('p'),element('strong',label+'｜'),document.createTextNode(str));
 append(a,element('small',String(i+1).padStart(2,'0')+' / '+box),element('h3',name),element('span',pace+' · '+role,'badge'),desc('開局',opening),desc('轉線',mid),desc('陷阱',pit),linkList,all);
 $('#faction-list').append(a);
});

const main=$('#main-faction'), sub=$('#sub-faction'), status=$('#deck-status'), pool=$('#deck-pool'), output=$('#deck-output');
opts(main,names);opts(sub,names);main.value='白狐神社';sub.value='鴉教團';
let picked=new Set();
const fixed=c=>c.type==='儀式'||c.type==='教主';
const available=(name,keep)=>cards.filter(c=>c.faction===name&&(keep||!fixed(c)));
function state(){
 const must=available(main.value,true).filter(fixed);
 const m=available(main.value,false).filter(c=>picked.has(c.id));
 const s=available(sub.value,false).filter(c=>picked.has(c.id));
 const valid=main.value!==sub.value&&must.filter(c=>c.type==='教主').length===1&&must.filter(c=>c.type==='儀式').length===3&&m.length===12&&s.length===8;
 return {must,m,s,valid};
}
function update(){
 const {must,m,s,valid}=state();
 status.textContent=(valid?'✓ 基本構築條件通過。':'尚未完成。')+' 固定 '+must.length+'｜主要 '+m.length+'/12｜附屬 '+s.length+'/8｜共 '+(must.length+m.length+s.length)+'/24';
 status.classList.toggle('good',valid);$('#deck-copy').disabled=!valid;output.value='';
 pool.querySelectorAll('input').forEach(x=>{const isMain=byId.get(x.value).faction===main.value;x.disabled=!x.checked&&(isMain?m.length>=12:s.length>=8);});
}
function drawPool(){
 const {must}=state();
 const parts=[element('p','固定：'+must.map(c=>c.name).join('、'),'muted')];
 [[main.value,'主教團一般牌'],[sub.value,'附屬教團一般牌']].forEach(([name,label])=>{
  const field=element('fieldset');field.append(element('legend',label+' · '+name));
  const wrap=element('div',undefined,'pool-grid');
  for(const c of available(name,false)){
   const box=element('input');box.type='checkbox';box.value=c.id;box.checked=picked.has(c.id);
   box.addEventListener('change',()=>{if(box.checked)picked.add(c.id);else picked.delete(c.id);update();});
   wrap.append(append(element('label'),box,element('span',c.name),element('small',c.type)));
  }
  field.append(wrap);parts.push(field);
 });
 pool.replaceChildren(...parts);update();
}
for(const el of [main,sub])el.addEventListener('change',()=>{if(sub.value===main.value){const other=el===main?sub:main;other.value=names.find(x=>x!==el.value);}picked=new Set();drawPool();});
for(const p of ACC_PRESETS){
 const btn=element('button','載入這副牌','ghost');btn.addEventListener('click',()=>{main.value=p.main;sub.value=p.sub;picked=new Set(p.ids);drawPool();go('main-faction');status.focus({preventScroll:true});});
 $('#presets').append(append(element('article'),element('span',p.main+' × '+p.sub,'badge'),element('h3',p.title),element('p',p.hint),btn));
}
status.tabIndex=-1;drawPool();
$('#deck-copy').addEventListener('click',()=>{const {must,m,s,valid}=state();if(!valid)return;output.value=[main.value+' × '+sub.value+'｜24 張','【教主與儀式】',...must.map(c=>c.name),'【主要教團】',...m.map(c=>c.name),'【附屬教團】',...s.map(c=>c.name)].join('\n');output.focus();output.select();});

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
const responses={right:'可以。聲量 5 達到災厄門檻；這會擋住儀式效果，而不是把儀式牌直接移出場。',wrong:'不能合併。一次控訴只能由一名信徒達到災厄門檻。',pass:'規則允許不控訴，但這題的對手成功結算就會取得第二分。沒有其他阻擋方式時，應該用聲量 5。'};
document.querySelectorAll('[data-answer]').forEach(b=>b.addEventListener('click',()=>{$('#quiz-result').textContent=responses[b.dataset.answer];document.querySelectorAll('[data-answer]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));}));
