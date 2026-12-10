'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('research card views show faces, notes and citations without machine-readable effect blocks',async()=>{
 const row=id=>JSON.parse(fs.readFileSync('data/card-rules/'+id.slice(0,3)+'.json','utf8')).find(c=>c.id===id);
 const leader=row('cro01'),ritual=row('fox02'),drawn=[];
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.value='';this.listeners={};}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  add(child){this.append(child);}
  addEventListener(key,fn){this.listeners[key]=fn;}
  setAttribute(key,value){this[key]=value;}
  querySelectorAll(tag){return this.children.filter(c=>c.tag===tag);}
 }
 const els={};
 const doc={getElementById:id=>els[id]??=new El('div'),createElement:tag=>new El(tag)};
 const flatten=e=>[e,...e.children.flatMap(flatten)];
 const ctx={document:doc,Option:function(){},URLSearchParams,location:{search:'?card=cro01'},ACC_CARDS:[leader,ritual],
  ACC_EFFECTS:{cro01:'教主摘要',fox02:'儀式摘要'},
  ACC_PRINTED_CARD:{thumbnail:(_el,c)=>drawn.push(c.printedId)},
  fetch:async url=>({ok:true,json:async()=>url.endsWith('pairings.json')?{pairs:[],decks:[]}:url.endsWith('cro.json')?[leader]:[ritual]})};
 vm.runInNewContext(fs.readFileSync('research.js','utf8'),ctx);
 await new Promise(setImmediate);
 const check=(card,summary)=>{
  const nodes=flatten(els['rule-detail']);
  assert.equal(nodes.find(e=>e.tag==='h3').textContent,card.name);
  assert.equal(nodes.find(e=>e.className==='rule-card-fallback').textContent,summary);
  assert.equal(nodes.find(e=>e.textContent==='原站卡文').href,card.sourceUrl);
  assert.ok(!nodes.some(e=>e.tag==='pre'||e.tag==='summary'||e.textContent==='分組 JSON'));
  for(const n of card.notes)assert.ok(nodes.some(e=>e.textContent===n));
 };
 check(leader,'教主摘要');
 await vm.runInNewContext('showRule("fox02")',ctx);
 check(ritual,'儀式摘要');
 assert.deepEqual(drawn,['cro01','fox02']);
});
