'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const paper=require('../play/paper-board.js');
test('both views mirror rulebook pile positions; deck only exposes a card count',()=>{
 class Node {
  constructor(tag){this.tag=tag;this.dataset={};this.children=[];this.events={};this.attrs={};}
  append(...nodes){this.children.push(...nodes);}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,v){this.events[k]=v;}
 }
 globalThis.document={createElement:tag=>new Node(tag)};
 const make=opponent=>{
  const field=new Node('span'),open=[];
  const board=paper.make({opponent,field,count:key=>key==='deck'?12:1,onOpen:key=>open.push(key)});
  const [left,center,right]=board.children;assert.equal(center.children[1],field);
  const zones=[left,right].map(r=>r.children.map(n=>n.dataset.paperZone));
  const all=[...left.children,...right.children],deck=all.find(n=>n.dataset.paperZone==='deck');
  assert.equal(deck.tag,'div');assert.equal(deck.events.click,undefined);assert.match(deck.attrs['aria-label'],/牌庫 12 張.*不公開/);
  const plot=all.find(n=>n.dataset.paperZone==='plot');assert.equal(plot.tag,'button');plot.events.click();assert.deepEqual(open,['plot']);
  return zones;
 };
 assert.deepEqual(make(true),[['deck','discard'],['exile','plot','score']]);
 assert.deepEqual(make(false),[['score','plot','exile'],['discard','deck']]);
});
