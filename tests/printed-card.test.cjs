'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const paper=require('../play/printed-card.js');
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.textContent='';this.dataset={};this.handlers={};}
 append(...children){children.forEach(x=>{x.parent=this;});this.children.push(...children);}
 prepend(child){child.parent=this;this.children.unshift(child);}
 remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}
 addEventListener(name,fn){this.handlers[name]=fn;}
 setAttribute(k,v){this[k]=v;}
 replaceChildren(...children){this.children=children;}
}
const flat=n=>[n,...n.children.flatMap(flat)];
test('printed card retains all clauses with only layout and symbol typography changed',async()=>{
 const calls=[];
 globalThis.document={createElement:tag=>new Element(tag),createTextNode:s=>Object.assign(new Element('text'),{textContent:s})};
 globalThis.fetch=async (...args)=>{calls.push(args);return {ok:true,json:async()=>[
  {id:'fox22',name:'魂燈',type:'魔法',stardust:3,calamity:4,symbols:[],effect:'先做甲，否則做乙。星塵效果：若有(2*自然)，執行丙。'},
  {id:'fox17',name:'神隱之森',type:'地點',effect:'(沒有任何效果)',guard:3,calamity:0,symbols:['自然','野性']}
 ]}};
 globalThis.ACC_EFFECTS={fox22:'待替換的摘要',fox17:'摘要'};
 const h=new Element('article'),k=new Element('article'),missing=new Element('article');
 await Promise.all([paper.append(h,{printedId:'fox22',name:'魂燈'},{facts:true,art:'detail'}),paper.append(k,{printedId:'fox17',name:'神隱之森'},{facts:true,art:'reveal'}),paper.append(missing,{printedId:'fox22',name:'不吻合'},{art:'detail'})]);
 a.equal(calls.length,1);
 const art=flat(h).find(n=>n.tag==='figure'),image=art.children[0];
 a.equal(art.dataset.mode,'detail');a.equal(art.hidden,true);
 a.equal(image.src,'https://accusation-card-tool.pages.dev/images/fox22-w640.webp');
 a.equal(image.referrerPolicy,'no-referrer');a.equal(image.crossOrigin,'anonymous');
 image.handlers.load();a.equal(art.hidden,false);
 a.match(art.children[1].textContent,/愚人古堡工作室.*查卡工具/);
 const cue=flat(k).find(n=>n.tag==='figure');a.equal(cue.dataset.mode,'reveal');
 cue.children[0].handlers.error();a.ok(!flat(k).some(n=>n.tag==='img'));
 a.ok(!flat(missing).some(n=>n.tag==='img'));
 a.equal(calls[0][0],'https://accusation-card-tool.pages.dev/cards.json');
 a.equal(calls[0][1].credentials,'omit');
 const output=flat(h).map(n=>n.textContent).join(' ');
 a.match(output,/魔法 · 災厄 4 · 星塵 3/);
 a.match(output,/先做甲，否則做乙。.*星塵效果：.*若有.*自然 ×2.*，執行丙。/);
 a.doesNotMatch(output,/摘要/);
 a.match(flat(k).map(n=>n.textContent).join(' '),/守護 3 · 災厄 0.*自然.*野性.*沒有任何效果/);
 a.match(flat(missing).map(n=>n.textContent).join(' '),/未能載入完整卡文 · 摘要/);
 a.throws(()=>paper.index([{id:'fox22',name:'x',effect:'a'},{id:'fox22',name:'y',effect:'b'}]),/Duplicate/);
});

test('table thumbnails appear without an open action; shared source and unobstructed fallback',async()=>{
 delete require.cache[require.resolve('../play/printed-card.js')];
 const paper=require('../play/printed-card.js');
 globalThis.document={createElement:tag=>new Element(tag)};
 globalThis.fetch=async()=>({ok:true,json:async()=>[{id:'fox17',name:'神隱之森',effect:'沒有任何效果'}]});
 const host=new Element('button'), label=new Element('span');label.textContent='神隱之森';host.append(label);
 a.equal(await paper.thumbnail(host,{printedId:'fox17',name:'神隱之森'}),true);
 const [slot]=host.children,[img]=slot.children;
 a.equal(img.src,'https://accusation-card-tool.pages.dev/images/fox17-w640.webp');
 a.equal(img.loading,'lazy');a.equal(img.crossOrigin,'anonymous');a.equal(img.referrerPolicy,'no-referrer');
 img.handlers.load();a.equal(slot.dataset.loaded,'true');
 img.handlers.error();a.deepEqual(host.children,[label]);
 a.equal(await paper.thumbnail(host,{printedId:'fox17',name:'不符卡名'}),false);a.deepEqual(host.children,[label]);
 a.equal(await paper.thumbnail(host,{name:'覆面牌',printedId:null}),false);a.deepEqual(host.children,[label]);
});
