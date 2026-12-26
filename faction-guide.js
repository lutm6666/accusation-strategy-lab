'use strict';
// 八教團攻略頁：一個版型，網址 #dor 這類代號決定顯示哪個教團。
(()=>{
 const host=document.querySelector('#faction-list'), tabs=document.querySelector('#faction-tabs'), dialog=document.querySelector('#faction-card-dialog');
 if(!host||!tabs)return;
 const pages=globalThis.ACC_FACTION_PAGES??{}, SOURCES={rule:'📖 規則確認',sim:'🧪 模擬驗證',infer:'💡 戰術推論',player:'🎲 真人心得'};
 const list=guides.map(([name,box,theme,opening,mid,pit,key,pace,plan])=>{
  const code=cards.find(c=>c.faction===name).id.slice(0,3), infer=text=>[{src:'infer',text}];
  const base={tagline:plan,tags:[['節奏',pace],['核心',theme]],opening:infer(opening),mid:infer(mid),pit:infer(pit),
   cards:key.map(id=>({id,src:'rule',tip:effects[id]??''})),sims:[],players:[]};
  return {code,name,box,draft:!pages[code],...base,...pages[code]};
 });
 // 每組只存一列；從乙方看時把勝率和區間反過來。
 const matchupsOf=code=>(globalThis.ACC_MATCHUPS??[]).flatMap(([a,b,v4,r4,v3,r3])=>{
  if(a===code)return [[b,v4,r4,v3,r3]];
  const flip=([lo,hi])=>[100-hi,100-lo];
  return b===code?[[a,100-v4,flip(r4),100-v3,flip(r3)]]:[];
 }).sort((x,y)=>y[1]-x[1]);
 const link=(text,href,cls)=>Object.assign(element('a',text,cls),{href});
 const tag=src=>{const n=element('span',SOURCES[src],'src-tag');n.dataset.src=src;return n;};
 const section=(title,cls,...body)=>append(element('section',undefined,'guide-block '+(cls??'')),element('h2',title),...body);
 const pending=text=>append(element('p',undefined,'muted'),element('strong','待補｜'),document.createTextNode(text));
 const points=items=>append(element('ul',undefined,'guide-points'),...items.map(i=>append(element('li'),element('span',i.text),tag(i.src))));
 const fold=(title,...body)=>append(element('details',undefined,'guide-fold'),element('summary',title),...body);
 function showCard(card){
  const body=dialog.querySelector('.faction-card-body');
  dialog.querySelector('h2').textContent=card.name;
  body.replaceChildren();
  if(globalThis.ACC_PRINTED_CARD)ACC_PRINTED_CARD.append(body,{printedId:card.id,name:card.name},{facts:true,art:'detail'});
  else body.append(element('p',effects[card.id]??'此卡暫無效果摘要。'));
  const more=link('看關聯卡 →','cards.html?card='+encodeURIComponent(card.id),'ghost');
  body.append(append(element('div',undefined,'actions'),more));
  dialog.showModal();
  body.scrollTop=0;
 }
 function keyCard({id,src,tip}){
  const card=byId.get(id), item=element('button',undefined,'guide-card');
  item.type='button';item.addEventListener('click',()=>showCard(card));
  append(item,element('strong',card.name),element('span',tip),tag(src));
  globalThis.ACC_PRINTED_CARD?.thumbnail(item,{printedId:id,name:card.name},{sizes:'150px'});
  return item;
 }
 function cardTable(f){
  return append(element('div',undefined,'guide-table'),...cards.filter(c=>c.faction===f.name).map(c=>{
   const row=element('button');row.type='button';row.addEventListener('click',()=>showCard(c));
   return append(row,element('strong',c.name),element('small',[c.type,c.locationType,...c.symbols].filter(Boolean).join(' · ')),element('span',effects[c.id]??''));
  }));
 }
 function simBlock(s){
  const more=link('看完整研究',s.href);more.target='_blank';more.rel='noopener noreferrer';
  return append(element('article',undefined,'guide-sim'),element('h3',s.title),tag('sim'),element('p',s.text),
   append(element('p',undefined,'muted'),document.createTextNode('電腦模擬，不是真人勝率。'+s.scope+' '),more));
 }
 // 兩套電腦策略的 95% 區間都離開 50% 才算明顯；只有一套離開，只說「略」；方向相反是策略分歧。
 function verdict([,a,ra,b,rb]){
  const side=([lo,hi])=>lo>50?1:hi<50?-1:0, x=side(ra), y=side(rb);
  if(x&&x===y)return x>0?'佔優勢':'吃虧';
  if(!x&&!y)return '優劣未定';
  if(x===-y)return '策略分歧';
  return x+y>0?'略佔優勢':'略吃虧';
 }
 function matchupBlock(f){
  const pct=v=>v.toFixed(1)+'%';
  const rows=matchupsOf(f.code).map(m=>{
   const [code,a,ra,b]=m, bar=element('span',undefined,'match-bar'), fill=element('i');
   fill.style.width=a+'%';bar.setAttribute('aria-hidden','true');bar.append(fill);
   return append(element('li'),element('strong',list.find(g=>g.code===code).name),element('span',verdict(m),'match-verdict'),bar,
    element('small','贏 '+pct(a)+'（誤差範圍 '+ra.map(pct).join('～')+'）· 舊版策略 '+pct(b)));
  });
  const more=link('看完整對戰表','https://github.com/lutm6666/accusation-strategy-lab/blob/main/review/faction-matchups/RESULTS.md');
  more.target='_blank';more.rel='noopener noreferrer';
  return [tag('sim'),append(element('p'),element('strong','這是電腦打電腦，不是真人勝率。'),document.createTextNode('雙方都用原裝牌組，每個對手每套策略 400 場、先後手各半。')),
   append(element('ul',undefined,'match-list'),...rows),
   append(element('p','策略為進階教團戰術（V4）與上一版（V3），2026-12-26 測試。部分教團兩版共用同一套打法，數字相同不代表驗證了兩次。電腦不擅長的教團，在真人手上可能更強。','muted'),document.createTextNode(' '),more)];
 }
 // 內文出現哪個名詞就解釋哪個，不必逐頁維護清單。
 function glossary(f){
  const text=[f.tagline,...[...f.opening,...f.mid,...f.pit].map(i=>i.text),...f.cards.map(c=>c.tip)].join('');
  const terms=Object.entries(globalThis.ACC_GLOSSARY??{}).filter(([word])=>text.includes(word));
  if(!terms.length)return [];
  const box=fold('新手名詞小抄',append(element('dl',undefined,'guide-terms'),...terms.map(([word,meaning])=>append(element('div'),element('dt',word),element('dd',meaning)))));
  box.classList.add('guide-glossary');
  box.querySelector('summary').append(element('small',terms.map(([word])=>word).join('、')));
  return [box];
 }
 function render(f){
  const preset=(globalThis.ACC_PRESETS??[]).find(d=>d.main===f.name);
  const head=append(element('header',undefined,'guide-head'),element('small',f.box),element('h1',f.name),element('p',f.tagline,'guide-tagline'),
   append(element('dl',undefined,'guide-tags'),...f.tags.map(([k,v])=>append(element('div'),element('dt',k),element('dd',v)))),
   append(element('div',undefined,'actions'),link('▶ 用原裝牌組開打','battle-demo.html?faction='+f.code,'primary'),
    link(preset?'試試混搭牌組':'去組牌',preset?'deck.html?deck='+encodeURIComponent(preset.title):'deck.html','ghost')));
  if(f.draft)head.append(pending('這個教團的詳細攻略還在整理，下面先放原本的簡介。'));
  const i=list.indexOf(f), at=n=>list[(n+list.length)%list.length], prev=at(i-1), next=at(i+1);
  host.replaceChildren(head,...glossary(f),
   append(element('div',undefined,'guide-steps'),section('1. 開局留什麼','',points(f.opening)),section('2. 中期怎麼贏','',points(f.mid)),section('3. 別踩的坑','guide-pit',points(f.pit))),
   section('關鍵卡','',element('p','點卡片看大圖。','muted'),append(element('div',undefined,'guide-cards'),...f.cards.map(keyCard))),
   section('進階內容','',
    fold('完整 24 張牌表',cardTable(f)),
    fold('對上其他教團',...matchupBlock(f)),
    fold('模擬研究',...(f.sims.length?f.sims.map(simBlock):[pending('還沒有整理好的研究。')])),
    fold('真人心得',...(f.players.length?[points(f.players)]:[pending('還沒有收到真人對戰心得。')]))),
   append(element('nav',undefined,'guide-pager'),link('← '+prev.name,'#'+prev.code,'ghost'),link(next.name+' →','#'+next.code,'ghost')));
  host.querySelector('.guide-pager').setAttribute('aria-label','上一個和下一個教團');
  host.querySelector('h1').tabIndex=-1;
  document.title='控訴研究所｜'+f.name+'攻略';
  for(const a of tabs.children){
   const on=a.hash==='#'+f.code;
   if(on){a.setAttribute('aria-current','true');tabs.scrollTo({left:a.offsetLeft-(tabs.clientWidth-a.offsetWidth)/2});}
   else a.removeAttribute('aria-current');
  }
 }
 const pick=()=>list.find(f=>'#'+f.code===location.hash)??list.find(f=>!f.draft)??list[0];
 tabs.append(...list.map(f=>link(f.name,'#'+f.code)));
 addEventListener('hashchange',()=>{if(dialog?.open)dialog.close();render(pick());scrollTo(0,0);host.querySelector('h1').focus({preventScroll:true});});
 dialog?.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 render(pick());
})();
