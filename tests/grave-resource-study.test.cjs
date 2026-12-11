'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {Game}=require('../duel/state.cjs'),{catalogs,variants}=require('../duel/decks.cjs');
const handlers=require('../duel/handlers.cjs');
function setup(name,priorities={}){
 const g=new Game({decks:[variants[name]??catalogs[name],catalogs.fox],handlers,first:0,shuffle:x=>x,random:()=>.5,choose:req=>{
  const id=priorities[req.label];return id&&req.options.includes(id)?[id]:req.options.slice(0,req.min);
 }});g.mulligan(0);g.mulligan(1);for(const c of g.cardsIn(null,'hand',x=>x.type!=='ritual'))g.move(c.id,'deck');return g;
}
function to(g,z,...ids){for(const id of ids)if(g.card(id).zone!==z)g.move(id,z);}
test('Crow/Kitchen: Gray-Eyed Child stops 4-Calamity Soul Lantern and seeds a legal recovery target',()=>{
 const g=setup('crow-kitchen',{accuse:'0:cro13'});
 to(g,'field','0:cro06');to(g,'hand','0:cro13','1:fox22');
 g.turn=1;g.actions=2;
 a.equal(g.calamity('1:fox22'),4);a.equal(g.voice('0:cro13','accuse'),5);
 const result=g.play('1:fox22');a.equal(result.cancelled,true);a.equal(g.card('0:cro06').zone,'discard');
 to(g,'hand','0:cro09');g.turn=0;g.actions=2;
 g.play('0:cro09');a.equal(g.card('0:cro06').zone,'hand');
});
test('Kitchen/Crow: taking a card out of discard drops a ready ritual below nine',()=>{
 const g=setup('grid-kit-cro');to(g,'field','0:kit03');
 const discard=g.cardsIn(0,'deck',c=>c.printedId!=='kit03').slice(0,9).map(c=>c.id);
 to(g,'discard',...discard);a.equal(g.ritualReady('0:kit03'),true);
 to(g,'hand',discard[0]);a.equal(g.ritualReady('0:kit03'),false);
});
test('Virus/Cinnabar: recovering a spell lowers Yellow Stone accusation voice',()=>{
 const g=setup('grid-vir-cen');to(g,'hand','0:cen06');to(g,'discard','0:vir19');
 const before=g.voice('0:cen06','accuse');
 to(g,'hand','0:vir19');a.equal(g.voice('0:cen06','accuse'),before-1);
});
