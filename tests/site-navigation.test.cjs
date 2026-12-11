'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
const navFiles=['index.html','learn.html','factions.html','cards.html','deck.html','research.html','battle.html','battle-demo.html'];
const routes=['learn.html','factions.html','cards.html','deck.html','research.html','battle-demo.html'];
test('primary navigation links to separate pages and identifies the current page',()=>{
 for (const file of navFiles){
  const html=read(file), header=html.match(/<header class="top">[\s\S]*?<\/header>/)[0];
  for (const route of routes) assert.match(header,new RegExp('href="'+route.replace('.','\\.')+'"'));
  assert.equal([...header.matchAll(/aria-current="page"/g)].length,file==='battle.html'?0:1,file);
  if (file!=='battle.html') assert.ok(header.includes('href="'+file+'"'+(file==='index.html'?' class="brand"':'')+' aria-current="page"'),file);
  assert.ok(!header.includes('href="#'),file);
  for(const m of html.matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"/g))assert.ok(fs.existsSync(m[1]),m[1]);
 }
});
test('guide pages each contain only their own primary content',()=>{
 const sections=['learn','factions','cards','deck'];
 for (const file of ['index.html',...sections.map(id=>id+'.html')]){
  const html=read(file);
  for (const id of sections) assert.equal(html.includes('<section id="'+id+'"'),file===id+'.html',file+' / '+id);
 }
});
test('previous hash and preset links still open the correct page with search intact',()=>{
 const script=read('legacy-links.js');
 for(const [hash,search,want] of [['#learn','','learn.html'],['#factions','','factions.html'],['#cards','?q=fox01','cards.html?q=fox01'],['#deck','?deck=demo','deck.html?deck=demo'],['','?deck=demo','deck.html?deck=demo'],['#sources','',undefined],['#home','',undefined]]){
  let got;
  vm.runInNewContext(script,{URLSearchParams,location:{hash,search,replace:href=>got=href},addEventListener:()=>{}});
  assert.equal(got,want);
 }
});
test('research presets and battle deck shortcuts use the new deck page',()=>{
 assert.ok(read('research.js').includes("'deck.html?deck='"));
 for(const file of ['research.html','battle.html','battle-demo.html']) assert.doesNotMatch(read(file),/index\.html#(deck|learn)/);
});

test('old battle URLs preserve query and custom-deck hash when redirecting',()=>{
 const script=read('legacy-links.js');
 for(const [search,hash,want] of [
  ['','','battle-demo.html'],
  ['?seed=42','#deck=%7B%22test%22%3A1%7D','battle-demo.html?seed=42#deck=%7B%22test%22%3A1%7D'],
  ['?view=list','#deck=fixture',undefined],
 ]){
  let got;
  vm.runInNewContext(script,{URLSearchParams,location:{pathname:'/accusation-strategy-lab/battle.html',hash,search,replace:href=>got=href}});
  assert.equal(got,want);
 }
});
test('custom decks and home buttons open the card-based battle UI',()=>{
 assert.ok(read('app.js').includes("'battle-demo.html#deck='"));
 assert.ok(read('index.html').includes('href="battle-demo.html">跟電腦打一局'));
 assert.ok(read('battle-demo.html').includes('class="table-demo"'));
 assert.match(read('battle.html'),/src="legacy-links\.js/);
});
