'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const policy=require('../duel/tabletop-purpose-policy.cjs');
const old=require('../duel/tabletop-policy.cjs');
const combo=require('../duel/tabletop-combo-policy.cjs');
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
test('same-seed old and new policies run with unchanged legality, and all tabletop save versions load',()=>{
 const cfg={seed:3099533447,first:0,player:'fox',opponent:'cro'};
 const pilot=require('../duel/policy.cjs');
 for(const level of ['tabletop','tabletop2','tabletop3','tabletop4']){
  const config={...cfg,level};
  const {game,stopped}=session(config,[],{humanPilot:pilot});
  a.ok(game.result);a.equal(stopped,null);
  let stored;const disk={setItem(_k,v){stored=v;},getItem(){return stored;}};
  a.equal(save.write(disk,config,[],game.result),true);
  a.equal(save.read(disk).data.config.level,level);
 }
 a.notEqual(policy.policyId,old.policyId);
});

test('empty Time Rain stays a candidate when own Yellow Stone can make an offering before accusation',()=>{
 const {Game}=require('../duel/state.cjs');
 const handlers=require('../duel/handlers.cjs');
 const {catalogs,variants,build}=require('../duel/decks.cjs');
 const variant=variants['cinnabar-fox'];
 const mixed=build('cen','fox',variant.slice(4,16).map(x=>x.id),
  variant.slice(16).map(x=>x.id==='fox18'?'fox23':x.id));
 for(const [stone,ritual,enemySwap,empty] of [
  [true,true,false,false],[true,true,true,false],[false,true,false,true],[true,false,false,true]
 ]){
  const g=new Game({decks:[catalogs.cro,mixed],handlers,first:1,shuffle:x=>x,random:()=>0.5,
   choose:request=>request.seat===1?combo.pick(request):request.options.slice(0,request.min)});
  g.mulligan(1);g.mulligan(0);
  if(ritual)g.move('1:cen02','field');
  for(const id of ['1:fox23','1:fox05','1:fox06','1:fox08'])g.move(id,'hand');
  g.move('1:cen06',stone?'hand':'deck');
  if(enemySwap){
   const hand=g.cardsIn(0,'hand').find(x=>x.type==='follower');
   const deck=g.cardsIn(0,'deck').find(x=>x.type==='follower');
   g.move(hand.id,'deck');g.move(deck.id,'hand');
  }
  const play=g.legalActions(1).find(x=>x.kind==='play'&&x.id==='1:fox23');
  a.ok(play);
  const traceBefore=g.trace.length;
  const visible=Object.create(g);
  visible.cardsIn=(seat,zone,predicate)=>{
   if(['hand','deck','plot','sacrifice'].includes(zone))a.equal(seat,1);
   return g.cardsIn(seat,zone,predicate);
  };
  a.equal(policy.isPublicNoOp(g,1,play),true,'old saves keep old policy');
  a.equal(combo.isPublicNoOp(visible,1,play),empty);
  a.equal(g.trace.length,traceBefore,'scoring does not cast or reveal anything');
  g.act(play);
  const events=g.trace.slice(traceBefore);
  const offering=events.findIndex(e=>e.name==='sacrifice'&&e.id==='1:cen06');
  const accusation=events.findIndex(e=>e.name==='counter-window'&&e.id==='1:fox23');
  a.ok(accusation>=0);
  a.equal(events.some(e=>e.name==='draw'),false);
  if(empty)a.equal(offering,-1);
  else {
   a.ok(offering>=0&&offering<accusation);
   a.equal(g.card('1:cen06').sacrificedTo,'1:cen02');
  }
 }
});
