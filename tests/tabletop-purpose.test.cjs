'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const policy=require('../duel/tabletop-purpose-policy.cjs');
const old=require('../duel/tabletop-policy.cjs');
const {session}=require('../play/session.cjs');
const save=require('../play/match-save.js');

test('filters Crow and Fox effects only when public conditions cannot produce the effect',()=>{
 const site={id:'0:fox20',printedId:'fox20',owner:0,type:'location'};
 const self={id:'0:fox03',printedId:'fox03',owner:0,type:'ritual'};
 const curse={id:'0:cro24',printedId:'cro24',owner:0,type:'spell'};
 const crowSite={id:'0:cro16',printedId:'cro16',owner:0,type:'location'};
 const victim={id:'1:cro06',printedId:'cro06',owner:1,type:'follower',sin:false};
 const cards=[site,self,victim], ids=[...cards,curse,crowSite];
 let guard=9,symbols=1;
 const g={card:id=>ids.find(c=>c.id===id),guard:()=>guard,symbols:()=>symbols,
  cardsIn(seat,zone,f=()=>true){a.equal(zone,'field');return cards.filter(c=>(seat===null||c.owner===seat)&&f(c));}};
 const loc={kind:'location',id:site.id}, play={kind:'play',id:curse.id}, cro={kind:'location',id:crowSite.id};
 a.equal(policy.isPublicNoOp(g,0,loc),true);
 a.equal(policy.isPublicNoOp(g,0,play),true);
 a.equal(policy.isPublicNoOp(g,0,cro),true);
 victim.sin=true;guard=10;symbols=2;
 a.equal(policy.isPublicNoOp(g,0,loc),false);
 a.equal(policy.isPublicNoOp(g,0,play),false);
 a.equal(policy.isPublicNoOp(g,0,cro),false);
 cards.push({owner:0,printedId:'asy10',type:'follower'});
 guard=9;a.equal(policy.isPublicNoOp(g,0,loc),false);
 a.equal(policy.isPublicNoOp(g,0,{kind:'play',id:site.id}),false);
});
test('same-seed old and new policies run with unchanged legality, and both save versions load',()=>{
 const cfg={seed:3099533447,first:0,player:'fox',opponent:'cro'};
 const pilot=require('../duel/policy.cjs');
 for(const level of ['tabletop','tabletop2']){
  const config={...cfg,level};
  const {game,stopped}=session(config,[],{humanPilot:pilot});
  a.ok(game.result);a.equal(stopped,null);
  let stored;const disk={setItem(_k,v){stored=v;},getItem(){return stored;}};
  a.equal(save.write(disk,config,[],game.result),true);
  a.equal(save.read(disk).data.config.level,level);
 }
 a.notEqual(policy.policyId,old.policyId);
});
