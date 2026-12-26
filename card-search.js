'use strict';
// 查卡頁：多條件篩選、卡片詳情與關聯卡。索引由 tools/build-card-index.cjs 從規則資料產生。
const cardSearch=(()=>{
 const INDEX=globalThis.ACC_CARD_INDEX??{}, info=c=>INDEX[c.id]??{tags:[],needs:[],places:[],rulings:0};
 const norm=v=>v.normalize('NFKC').toLowerCase().trim();
 const haystack=c=>norm([c.name,c.id,c.faction,c.type,...c.symbols,c.locationType??'',...info(c).tags,effects[c.id]??''].join(' '));
 // 所有條件都要符合；沒填的條件不限制。
 function matches(c,s){
  const q=norm(s.q??'');
  return (!s.faction||c.faction===s.faction)&&(!s.type||c.type===s.type)&&(!s.place||c.locationType===s.place)
   &&(!s.vol||(c.volume??-1)>=Number(s.vol))&&(!s.cal||(c.calamity??-1)>=Number(s.cal))
   &&(s.sym??[]).every(x=>c.symbols.includes(x))&&(s.tag??[]).every(x=>info(c).tags.includes(x))
   &&(!q||haystack(c).includes(q));
 }
 // 關聯只依同教團的符號、地點條件，以及攻略是否同時提到；不是強度推薦。
 function related(card){
  const mates=cards.filter(c=>c.faction===card.faction&&c.id!==card.id), mine=info(card);
  const neutral=card.faction==='放逐者';
  const feeds=(giver,user)=>{
   const {needs,places,from}=info(user);
   return (!from||from.includes(giver.type))&&giver.symbols.some(s=>needs.includes(s))||places.includes(giver.locationType);
  };
  const together=new Set();
  for(const page of Object.values(globalThis.ACC_FACTION_PAGES??{}))for(const {text} of [...page.opening,...page.mid,...page.pit]){
   const named=[...text.matchAll(/「([^」]+)」/g)].map(m=>m[1]);
   if(named.includes(card.name))named.forEach(n=>together.add(n));
  }
  return {
   guide:mates.filter(c=>together.has(c.name)),
   helpers:neutral?[]:mates.filter(c=>feeds(c,card)),
   helps:neutral?[]:mates.filter(c=>feeds(card,c)),
   needs:[...mine.needs,...mine.places],
  };
 }
 return {matches,related,info};
})();
if($('#card-list'))(()=>{
 const list=$('#card-list'), more=$('#card-more'), dialog=$('#card-dialog'), PAGE=24;
 const fields={q:$('#search'),faction:$('#faction-filter'),type:$('#type-filter'),place:$('#place-filter'),vol:$('#volume-filter'),cal:$('#calamity-filter')};
 const symbols=[...new Set(cards.flatMap(c=>c.symbols))], tags=globalThis.ACC_CARD_TAGS??[];
 const picked={sym:new Set(),tag:new Set()}, groups={sym:$('#symbol-chips'),tag:$('#tag-chips')};
 let limit=PAGE, results=[];
 opts(fields.faction,[...names,'放逐者'],true);
 opts(fields.place,[...new Set(cards.map(c=>c.locationType).filter(Boolean))],true);
 for(const f of [fields.vol,fields.cal])for(let n=1;n<=(f===fields.vol?8:6);n++)f.add(new Option(n+' 以上',String(n)));
 for(const [key,words] of [['sym',symbols],['tag',tags]])groups[key].append(...words.map(word=>{
  const b=element('button',undefined,'filter-chip');b.type='button';b.dataset.word=word;
  b.append(element('span',word),element('small'));
  b.addEventListener('click',()=>{if(!picked[key].delete(word))picked[key].add(word);update();});
  return b;
 }));
 const state=()=>({...Object.fromEntries(Object.entries(fields).map(([k,n])=>[k,n.value])),sym:[...picked.sym],tag:[...picked.tag]});
 function readUrl(){
  const query=new URLSearchParams(location.search);
  for(const [k,n] of Object.entries(fields)){
   const v=query.get(k)??'';
   if(n.tagName!=='SELECT'||[...n.options].some(o=>o.value===v))n.value=v;
  }
  for(const [k,words] of [['sym',symbols],['tag',tags]])for(const w of (query.get(k)??'').split(','))if(words.includes(w))picked[k].add(w);
 }
 function writeUrl(s){
  const query=new URLSearchParams();
  for(const [k,v] of Object.entries(s)){const text=Array.isArray(v)?v.join(','):v;if(text)query.set(k,text);}
  const text=query.toString();
  try{history.replaceState(history.state,'',location.pathname+(text?'?'+text:''));}catch{}
 }
 function entry(c){
  const item=element('button',undefined,'mini card-index-entry');item.type='button';
  const stats=[c.type,c.locationType,...c.symbols,...[['聲量','volume'],['守護','guard'],['災厄','calamity'],['星塵','stardust']].filter(([,k])=>c[k]!=null).map(([w,k])=>w+' '+c[k])];
  append(item,element('strong',c.name,'card-name'),element('span',stats.filter(Boolean).join(' · '),'card-stats'),element('span',effects[c.id]??'此卡暫無效果摘要。','effect-summary'));
  globalThis.ACC_PRINTED_CARD?.thumbnail(item,{printedId:c.id,name:c.name},{sizes:'(max-width: 630px) 43vw, 208px'});
  item.addEventListener('click',()=>show(c));
  return item;
 }
 function draw(from=0){
  if(!from)list.replaceChildren();
  list.append(...results.slice(from,limit).map(entry));
  more.hidden=results.length<=limit;more.textContent='再顯示 '+Math.min(PAGE,results.length-limit)+' 張（還有 '+(results.length-limit)+' 張）';
 }
 function update(){
  const s=state();
  results=cards.filter(c=>cardSearch.matches(c,s));limit=PAGE;
  $('#card-count').textContent=results.length?'找到 '+results.length+' 張':'找不到符合條件的卡，試著少選一個條件。';
  for(const [key,box] of Object.entries(groups))for(const b of box.children){
   const word=b.dataset.word,on=picked[key].has(word);
   const count=on?results.length:cards.filter(c=>cardSearch.matches(c,{...s,[key]:[...s[key],word]})).length;
   b.setAttribute('aria-pressed',String(on));b.disabled=!on&&!count;b.lastChild.textContent=count;
  }
  const extra=picked.sym.size+picked.tag.size+[s.place,s.vol,s.cal].filter(Boolean).length;
  $('#filter-count').textContent=extra?'已選 '+extra+' 項':'符號、能力、聲量、災厄';
  $('#filter-clear').hidden=!(extra||s.q||s.faction||s.type);
  writeUrl(s);draw();
 }
 function show(c){
  const body=dialog.querySelector('.faction-card-body'), data=cardSearch.info(c), rel=cardSearch.related(c);
  dialog.querySelector('h2').textContent=c.name;
  const face=element('div');
  if(globalThis.ACC_PRINTED_CARD)ACC_PRINTED_CARD.append(face,{printedId:c.id,name:c.name},{facts:true,art:'detail'});
  else face.append(element('p',effects[c.id]??'此卡暫無效果摘要。'));
  const group=(title,mates)=>mates.length?[element('h3',title),append(element('div',undefined,'related-cards'),...mates.map(m=>{
   const b=element('button');b.type='button';append(b,element('span',m.name),element('small',[m.type,...m.symbols].join(' · ')));
   b.addEventListener('click',()=>show(m));return b;}))]:[];
  const link=(text,href,out)=>{const a=Object.assign(element('a',text,'ghost'),{href});if(out){a.target='_blank';a.rel='noopener noreferrer';}return a;};
  const parts=[...group('攻略裡一起提到',rel.guide),
   ...group(rel.needs.length?'能提供它用到的'+rel.needs.join('、'):'',rel.helpers),...group('用得到它的符號或地點',rel.helps)];
  body.replaceChildren(face,element('p',c.faction+' · '+c.id.toUpperCase()+(data.tags.length?' · '+data.tags.join('、'):''),'muted'),
   ...(parts.length?[...parts,element('p','同教團裡依符號、地點條件自動列出，不代表強度推薦。','muted related-note')]
    :[element('p',c.faction==='放逐者'?'放逐者可以搭任何教團，請用符號或能力篩選找搭配。':'規則資料中沒有直接關聯的卡。','muted related-note')]),
   append(element('div',undefined,'actions'),link('原卡全文','https://accusation-card-tool.pages.dev/card/'+encodeURIComponent(c.id)+'/',true),
    link(data.rulings?'規則資料與 '+data.rulings+' 條裁定':'規則資料','research.html?card='+encodeURIComponent(c.id))));
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
 }
 more.addEventListener('click',()=>{const from=limit;limit+=PAGE;draw(from);list.children[from]?.focus();});
 for(const [k,n] of Object.entries(fields))n.addEventListener(k==='q'?'input':'change',update);
 $('#filter-clear').addEventListener('click',()=>{for(const n of Object.values(fields))n.value='';picked.sym.clear();picked.tag.clear();update();fields.q.focus();});
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 const opened=byId.get(new URLSearchParams(location.search).get('card'));
 readUrl();
 if(picked.sym.size||picked.tag.size||fields.place.value||fields.vol.value||fields.cal.value)$('#more-filters').open=true;
 update();
 if(opened)show(opened);
})();
