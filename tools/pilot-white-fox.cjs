'use strict';
// Controlled real-deck opening replay. This is not random sampling or a duel simulator.
const A=require('node:assert/strict');
const {Engine,UnsupportedRule,buildDeck}=require('../engine/rules-core.cjs');
const fox=require('../data/card-rules/fox.json');
const crow=require('../data/card-rules/cro.json');
const {decks}=require('../data/pairings.json');
const type={教主:'leader',儀式:'ritual',信徒:'follower',地點:'location',魔法:'spell'};
const catalog=[...fox,...crow].map(c=>({
  ...c,type:type[c.type],volume:c.volume??0,guard:c.guard??0,
  // Only enable ordinary placement of cards explicitly marked as effectless locations.
  fixture:c.type==='地點'&&c.cardTextStatus==='explicit_no_effect'&&c.effects.length===0
}));
const custom=decks.find(d=>d.key==='fox:cro');
A.ok(custom);
const original=buildDeck(catalog,{main:custom.main});
const mixed=buildDeck(catalog,custom);
A.equal(original.length,24);A.equal(mixed.length,24);
A.deepEqual(mixed.filter(c=>c.type==='leader'||c.type==='ritual').map(c=>c.id).sort(),[...custom.fixedIds].sort());
const definitions={
  original:{deck:original,opening:['fox17','fox06','fox19'],attempt:'fox06'},
  custom:{deck:mixed,opening:['fox17','cro06','cro05'],attempt:'cro06'}
};
const cases=[['original','custom'],['custom','original']];
function replay(seats){
  const initialized=new Set();
  const g=new Engine({shuffle:ids=>{
    if(!ids.length)return ids;
    const seat=Number(ids[0].split(':')[0]);
    if(initialized.has(seat))return ids;
    initialized.add(seat);
    const start=definitions[seats[seat]].opening.map(id=>seat+':'+id);
    A.ok(start.every(id=>ids.includes(id)));
    return [...start,...ids.filter(id=>!start.includes(id))];
  }});
  g.setup(seats.map(s=>definitions[s].deck));
  const opening=seats.map((_,seat)=>g.list(seat,'hand').map(c=>c.printedId));
  for(let seat=0;seat<2;seat++){
    A.equal(opening[seat].length,6);A.equal(g.list(seat,'deck').length,17);
    for(const id of definitions[seats[seat]].opening)A.ok(opening[seat].includes(id));
    g.mulligan(seat,[]);
  }
  A.equal(g.turn,0);A.equal(g.actions,1);
  g.play('0:fox17');
  A.equal(g.card('0:fox17').zone,'field');A.equal(g.actions,0);
  g.startEnd();g.finishEnd();
  A.equal(g.list(0,'hand').length,7);
  A.equal(g.turn,1);A.equal(g.actions,2);
  g.play('1:fox17');
  A.equal(g.card('1:fox17').zone,'field');A.equal(g.actions,1);
  const id='1:'+definitions[seats[1]].attempt;
  let blocked;
  A.throws(()=>g.play(id),err=>{
    if(!(err instanceof UnsupportedRule))return false;
    blocked={id:g.card(id).printedId,name:g.card(id).name,reason:err.message};
    return true;
  });
  A.equal(g.actions,1);A.equal(g.card(id).zone,'hand');A.equal(g.result,null);
  A.equal(g.events.filter(e=>e.name==='play').length,2);
  return {first:seats[0],second:seats[1],opening,status:'unsupported_rule',blocked,outcome:'unresolved',events:g.events};
}
console.log(JSON.stringify({kind:'scripted_opening_replay',matchup:'白狐神社官方預組 vs 白狐神社＋鴉教團（穩穩蓋場）',
  attempted:cases.length,completed:0,winRate:null,cases:cases.map(replay)},null,2));
