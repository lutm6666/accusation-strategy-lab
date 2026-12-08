'use strict';
const A=require('node:assert/strict');
const test=require('node:test');
const {Game}=require('../duel/state.cjs');
const fox=require('../data/card-rules/fox.json');
const crow=require('../data/card-rules/cro.json');
const {decks}=require('../data/pairings.json');
const mixed=decks.find(d=>d.key==='fox:cro');
const cards=new Map([...fox,...crow].map(c=>[c.id,c]));
const selected=[...mixed.fixedIds,...mixed.mainIds,...mixed.subIds].map(id=>cards.get(id));
const handlers={...require('../duel/fox-fixed.cjs'),...require('../duel/fox-followers.cjs'),...require('../duel/fox-sites-spells.cjs'),...require('../duel/crow.cjs')};
const windows=Object.entries(handlers).filter(([,spec])=>['chant','spell','location'].some(k=>spec[k]));
for(const [printedId,spec] of windows)test(printedId+' opens one real accusation window and does not run the accused effect',()=>{
 // Real printed cards; arrange zones to isolate this window. No supporting location
 // is present when FOX11 opens its window (the alternate guard question is separately tested).
 const invoked=[];
 const observing={...handlers,[printedId]:{...spec}};
 for(const k of ['chant','spell','starExtra','starReplace','location']){
   if(spec[k])observing[printedId][k]=(...args)=>{invoked.push(k);return spec[k](...args);};
 }
 const g=new Game({decks:[printedId.startsWith('fox')?fox:selected,selected],handlers:observing,
   shuffle:a=>a,random:()=>0,
   choose:({label,options,min})=>label==='accuse'?options.filter(i=>i==='1:cro05'):options.slice(0,min)});
 g.mulligan(0,[]);g.mulligan(1,[]);
 const id='0:'+printedId;const response='1:cro05';
 if(g.card(response).zone!=='hand')g.move(response,'hand');
 if(g.card(id).zone!==(spec.location?'field':'hand'))g.move(id,spec.location?'field':'hand');
 g.act({kind:spec.location?'location':'play',id});
 A.deepEqual(invoked,[]);
 A.equal(g.card(id).zone,spec.spell?'discard':'field');
 A.equal(g.card(response).zone,'field');
 A.equal(g.card(response).sin,true);
 A.deepEqual(g.trace.filter(e=>e.name==='counter-window').map(e=>e.id),[id]);
 A.deepEqual(g.trace.filter(e=>e.name==='effect-nullified').map(e=>e.id),[id]);
 A.equal(g.actions,0);
});
test('fox07 uses real pre-destruction total guard after the guarding follower detaches',()=>{
 const planned={
  'fox07-destroy-woodland':'0:fox17',
  'fox07-destroy-first':'1:cro05',
  'fox07-destroy-second':'1:cro10',
 };
 const g=new Game({decks:[fox,selected],handlers,shuffle:a=>a,random:()=>0,
   choose:({label,options,min})=>planned[label]?[planned[label]]:options.slice(0,min)});
 g.mulligan(0,[]);g.mulligan(1,[]);
 for(const id of ['0:fox17','0:fox08','1:cro05','1:cro10'])g.move(id,'field');
 if(g.card('0:fox07').zone!=='hand')g.move('0:fox07','hand');
 g.guardTo('0:fox08','0:fox17',3);
 A.equal(g.guard('0:fox17'),6);
 g.act({kind:'play',id:'0:fox07'});
 for(const id of ['0:fox17','1:cro05','1:cro10'])A.equal(g.card(id).zone,'discard');
 A.equal(g.card('0:fox08').zone,'field');
 A.equal(g.card('0:fox08').guardTarget,null);
});
