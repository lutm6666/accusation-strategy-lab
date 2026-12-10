'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const paper=require('../play/printed-card.js');
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.textContent='';}
 append(...children){this.children.push(...children);}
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
 await Promise.all([paper.append(h,{printedId:'fox22',name:'魂燈'},{facts:true}),paper.append(k,{printedId:'fox17',name:'神隱之森'},{facts:true}),paper.append(missing,{printedId:'fox22',name:'不吻合'})]);
 a.equal(calls.length,1);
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
