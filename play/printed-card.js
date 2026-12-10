'use strict';
(() => {
 const origin='https://accusation-card-tool.pages.dev';
 const artCredit='原作：愚人古堡工作室｜圖源：《控訴》查卡工具';
 const labels=/(星塵效果|地點行動|執行儀式|詠頌|供品|聖戰)[：:]/g;
 const symbol=/\((\d+)\*([一-龥]+)\)/g;
 function make(tag,text,cl){
  const n=document.createElement(tag);if(text)n.textContent=text;if(cl)n.className=cl;return n;
 }
 function index(rows){
  if(!Array.isArray(rows))return new Map();
  const cards=new Map();
  for(const c of rows){
   if(!c||!/^([a-z]{3})\d{2}$/.test(c.id)||typeof c.name!=='string'||typeof c.effect!=='string'||!c.effect.trim())continue;
   if(cards.has(c.id))throw new Error('Duplicate printed card ID');
   cards.set(c.id,c);
  }
  return cards;
 }
 let loading;
 function load(){
  return loading??=fetch(origin+'/cards.json',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5000)})
   .then(r=>{if(!r.ok)throw Error('Card text unavailable');return r.json();}).then(index)
   .catch(()=>new Map());
 }
 function blocks(text){
  let cursor=0,head=null;const out=[];
  for(const m of text.matchAll(labels)){
   const items=text.slice(cursor,m.index).trim();if(items)out.push({head,text:items});
   head=m[1];cursor=m.index+m[0].length;
  }
  const body=text.slice(cursor).trim();if(body)out.push({head,text:body});
  return out;
 }
 function printEffects(host,effect){
  for(const b of blocks(effect)){
   const p=make('p',null,'printed-card-paragraph');
   if(b.head)p.append(make('strong',b.head+'：','printed-card-keyword'));
   let cursor=0;
   for(const m of b.text.matchAll(symbol)){
    if(m.index>cursor)p.append(document.createTextNode(b.text.slice(cursor,m.index)));
    p.append(make('span',m[2]+' ×'+m[1],'printed-card-symbol'));
    cursor=m.index+m[0].length;
   }
   if(cursor<b.text.length)p.append(document.createTextNode(b.text.slice(cursor)));
   host.append(p);
  }
 }
 function artImage(alt){
  const img=make('img');
  img.alt=alt;img.width=640;img.height=893;
  img.decoding='async';img.referrerPolicy='no-referrer';img.crossOrigin='anonymous';
  return img;
 }
 const artUrl=c=>origin+'/images/'+c.id+'-w640.webp';
 // For cards already visible to this seat. Do not call for deck backs or hidden enemy cards.
 function thumbnail(host,c){
  const slot=make('span',null,'printed-card-thumb');
  slot.setAttribute('aria-hidden','true');host.prepend(slot);
  return load().then(cards=>{
   const card=cards.get(c.printedId);
   if(!card||card.name!==c.name||slot.isConnected===false){slot.remove();return false;}
   const img=artImage('');img.loading='lazy';
   img.addEventListener('load',()=>{slot.dataset.loaded='true';},{once:true});
   img.addEventListener('error',()=>slot.remove(),{once:true});
   slot.append(img);img.src=artUrl(card);return true;
  });
 }
 function appendArt(host,card,mode){
  const figure=make('figure',null,'printed-card-art');
  figure.hidden=true;
  figure.dataset.mode=mode;
  const img=artImage('《控訴》原卡面：'+card.name);
  img.addEventListener('load',()=>{figure.hidden=false;},{once:true});
  img.addEventListener('error',()=>figure.remove(),{once:true});
  const credit=make('figcaption',artCredit);
  figure.append(img,credit);host.prepend(figure);
  img.src=artUrl(card);
 }
 function append(host,c,{facts=false,art=null}={}){
  const id=c.printedId,spellout=make('section',null,'printed-card-text');
  const fallback=(message)=>{
   const summary=Object.hasOwn(globalThis.ACC_EFFECTS??{},id)?globalThis.ACC_EFFECTS[id]:'';
   spellout.replaceChildren(make('p',message,'printed-card-note'));
   if(summary)spellout.append(make('p',summary,'printed-card-paragraph'));
  };
  fallback('正在載入卡文 · 暫顯摘要');
  host.append(spellout);
  return load().then(cards=>{
   const printed=cards.get(id);
   if(!printed||printed.name!==c.name){fallback('未能載入完整卡文 · 摘要');return false;}
   spellout.replaceChildren();
   if(facts){
    const flags=[printed.type,printed.locationType,
     ...[['volume','聲量'],['guard','守護'],['calamity','災厄'],['stardust','星塵']].flatMap(([key,word])=>Number.isInteger(printed[key])?[word+' '+printed[key]]:[])].filter(Boolean);
    if(flags.length)spellout.append(make('p',flags.join(' · '),'printed-card-facts'));
    if(Array.isArray(printed.symbols)&&printed.symbols.length){
     const row=make('div',null,'printed-card-symbols');
     for(const s of printed.symbols)if(typeof s==='string')row.append(make('span',s,'printed-card-symbol'));
     spellout.append(row);
    }
   }
   const rules=make('div',null,'printed-card-rules');
   printEffects(rules,printed.effect);spellout.append(rules);
   if(spellout.isConnected!==false&&(art==='detail'||art==='reveal'))appendArt(spellout,printed,art);
   return true;
  });
 }
 const api={append,thumbnail,load,index,blocks};
 if(typeof module!=='undefined')module.exports=api;
 else {globalThis.ACC_PRINTED_CARD=api;load();}
})();
