'use strict';
const E=(t,txt,cls)=>{const el=document.createElement(t);if(txt!==null&&txt!==undefined)el.textContent=txt;if(cls)el.className=cls;return el;};
const add=(el,...others)=>{el.append(...others);return el;};
const get=s=>document.getElementById(s);
const cardId=new Map(ACC_CARDS.map(c=>[c.id,c]));
const pendingGroups=new Map();
const read=async url=>{const r=await fetch(url);if(!r.ok)throw Error('資料載入失敗 '+r.status);return r.json();};
const link=(name,href)=>Object.assign(E('a',name),{href});
const lang={ritual:'執行儀式',triggered:'觸發',modifier:'持續修正',activated:'啟動',chant:'詠頌',stardust:'星塵強化',spell_base:'魔法基礎效果',spell:'魔法',location_action:'地點行動',keyword:'關鍵字',continuous:'持續',guard:'駐守',deconstruct:'解構'};
let chosen=null;
let selectionToken=0;
async function showRule(id){
 if(!cardId.has(id))return;
 const seq=++selectionToken,box=get('rule-detail');chosen=id;
 for(const b of get('rule-list').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.cardId===id));
 const c=cardId.get(id), group=id.slice(0,3);
 box.replaceChildren(E('h3',c.name),E('p','載入規則資料…'));
 if(!pendingGroups.has(group))pendingGroups.set(group,read('data/card-rules/'+group+'.json').catch(e=>{pendingGroups.delete(group);throw e;}));
 try{
  const record=(await pendingGroups.get(group)).find(x=>x.id===id);
  if(seq!==selectionToken)return;
  if(!record)throw Error('找不到卡片資料');
  const tags=[record.faction,record.type,...record.symbols];
  for(const [label,k] of [['聲量','volume'],['守護','guard'],['災厄','calamity'],['星塵','stardust'],['地點','locationType']])if(record[k]!=null)tags.push(label+' '+record[k]);
  const nodes=[E('h3',record.name),E('p',id.toUpperCase()+' · '+tags.join(' · '),'muted'),E('p',ACC_EFFECTS[id])];
  if(!record.effects.length)nodes.push(E('p','來源明列沒有額外效果。'));
  for(const e of record.effects){
   const section=E('details');section.open=record.type==='儀式';
   const amount=e.activation?.amount;
   nodes.push(add(section,E('summary',e.id.toUpperCase()+' · '+(lang[e.kind]??e.kind)+(amount===undefined?'':'（星塵 '+amount+'）')),E('pre',JSON.stringify(e,null,2),'rule-json')));
  }
  for(const n of record.notes)nodes.push(E('p',n,'feedback'));
  const direct=E('div',undefined,'actions');
  direct.append(link('原站卡文',record.sourceUrl),link('分組 JSON','data/card-rules/'+group+'.json'));
  for(const n of record.rulings)direct.append(link(n.category+' QA'+(n.questionIndexes.length?' #'+n.questionIndexes.join(', '):''),n.source));
  nodes.push(direct);box.replaceChildren(...nodes);
 }catch(e){if(seq===selectionToken)box.replaceChildren(E('h3',c.name),E('p','規則資料未載入。'),link('直接看原站卡文','https://accusation-card-tool.pages.dev/card/'+id+'/'));}
}
function renderRules(){
 const q=get('rule-search').value.trim().normalize('NFKC').toLowerCase(),typ=get('rule-type').value;
 const results=ACC_CARDS.filter(c=>(!typ||c.type===typ)&&(!q||(c.id+' '+c.name).normalize('NFKC').toLowerCase().includes(q))).sort((a,b)=>Number(['儀式','教主'].includes(b.type))-Number(['儀式','教主'].includes(a.type)));
 get('rule-count').textContent='共 '+results.length+' 張'+(results.length>32?'（先列 32 張，可用搜尋縮小範圍）':'');
 const items=results.slice(0,32).map(c=>{
  const button=E('button',c.id.toUpperCase()+' · '+c.name+' · '+c.type);button.dataset.cardId=c.id;button.setAttribute('aria-pressed',String(c.id===chosen));
  button.addEventListener('click',()=>showRule(c.id));return button;
 });
 get('rule-list').replaceChildren(...items);
}
get('rule-type').addEventListener('change',renderRules);get('rule-search').addEventListener('input',renderRules);
const initial=new URLSearchParams(location.search).get('card')?.toLowerCase();
if(cardId.has(initial)){get('rule-search').value=initial;renderRules();showRule(initial);}else renderRules();

const percent=r=>(r*100).toFixed(1)+'%';
read('data/pairings.json').then(data=>{
 const main=get('study-main'),sub=get('study-sub'), names=[...new Set(data.pairs.map(p=>p.main))];
 for(const el of [main,sub]){el.add(new Option('不限',''));for(const n of names)el.add(new Option(n,n));}
 const renderPairs=()=>{
  const rows=data.pairs.filter(p=>(!main.value||main.value===p.main)&&(!sub.value||sub.value===p.sub));
  get('pair-count').textContent=rows.length?'共 '+rows.length+' 組':'無結果；主、副教團必須不同。';
  get('study-pairs').replaceChildren(...rows.map(p=>{
   const support=E('div',undefined,'actions');
   p.supportIds.forEach(id=>support.append(link(cardId.get(id).name,'research.html?card='+id)));
   const recipe=p.deckIds.length?link('載入牌組：'+p.deckIds.join('、'),'index.html?deck='+encodeURIComponent(p.deckIds[0])+'#deck'):E('p','這組有方向假說，未列完整樣本牌表。','muted');
   return add(E('article',undefined,'faction'),E('h3',p.main+' × '+p.sub),E('p',p.hypothesis),E('p','取捨：'+p.tradeoff,'muted'),support,recipe);
  }));
 };
 const renderBench=()=>{
  const goal=get('bench-goal').value;
  get('bench-body').replaceChildren(...data.decks.map(d=>add(E('tr'),add(E('th'),link(d.main+' × '+d.sub+'｜'+d.title,'index.html?deck='+encodeURIComponent(d.title)+'#deck')),E('td',percent(d.opening.original[goal].amongInitial3)),E('td',percent(d.opening.custom[goal].amongInitial3)))));
 };
 main.addEventListener('change',renderPairs);sub.addEventListener('change',renderPairs);get('bench-goal').addEventListener('change',renderBench);
 renderPairs();renderBench();
}).catch(()=>{get('pair-count').textContent='搭配資料無法載入，請使用下方 JSON 連結。';get('bench-body').replaceChildren(add(E('tr'),Object.assign(E('td','開局比較資料無法載入。'),{colSpan:3})));});
