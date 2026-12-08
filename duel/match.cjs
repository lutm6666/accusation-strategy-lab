'use strict';
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {Game,UnsupportedRule}=require('./state.cjs');
const policy=require('./policy.cjs');
const {catalogs,variants}=require('./decks.cjs');
const datasets=[catalogs.fox,catalogs.cro];
const {decks}=require('../data/pairings.json');
const custom=decks.find(d=>d.key==='fox:cro');
assert.ok(custom);
const original=datasets[0];
const lookup=new Map(Object.values(catalogs).flat().map(c=>[c.id,c]));
const allSymbols=[...new Set(Object.values(catalogs).flat().flatMap(c=>c.symbols))];
const mixed=[...custom.fixedIds,...custom.mainIds,...custom.subIds].map(id=>lookup.get(id));
const cardSets={original,custom:mixed};
const selected=[...new Set([...original,...mixed].map(c=>c.id))].sort();
assert.equal(lookup.size,213);
assert.equal(selected.length,32);
for(const deck of Object.values(cardSets)){
 assert.equal(deck.length,24);assert.equal(new Set(deck.map(c=>c.id)).size,24);assert.ok(deck.every(Boolean));
 assert.equal(deck.filter(c=>c.type==='教主').length,1);
 assert.equal(deck.filter(c=>c.type==='儀式').length,3);
}
const handlers={
 ...require('./fox-fixed.cjs'),
 ...require('./fox-followers.cjs'),
 ...require('./fox-sites-spells.cjs'),
 ...require('./crow.cjs'),
 ...require('./crow-prebuilt.cjs'),
 ...require('./gate.cjs'),
 ...require('./asylum.cjs'),
 ...require('./moth.cjs'),
 ...require('./kitchen.cjs'),
 ...require('./virus.cjs'),
 ...require('./cinnabar.cjs'),
 ...require('./exiles.cjs')
};
const testFor=id=>id.startsWith('cro')?'duel-crow.test.cjs':
  +id.slice(3)<=4?'duel-fox-fixed.test.cjs':+id.slice(3)<=14?'duel-fox-followers.test.cjs':'duel-fox-sites-spells.test.cjs';
function coverage(){
 return selected.map(id=>({
  id,name:lookup.get(id).name,type:lookup.get(id).type,source:lookup.get(id).sourceUrl,
  original:original.some(c=>c.id===id),custom:mixed.some(c=>c.id===id),
  registered:Object.hasOwn(handlers,id),test:'tests/'+testFor(id),hooks:Object.keys(handlers[id]??{}).sort()
 }));
}
function allCoverage(){
 const files={dor:'duel-gate.test.cjs',asy:'duel-asylum.test.cjs',mot:'duel-moth.test.cjs',
  kit:'duel-kitchen.test.cjs',vir:'duel-virus.test.cjs',cen:'duel-cinnabar.test.cjs',exi:'duel-exiles.test.cjs'};
 assert.equal(Object.keys(handlers).length,lookup.size);
 return [...lookup.values()].map(c=>{
  const id=c.id,h=handlers[id];assert.ok(h&&typeof h==='object','No handler for '+id);
  return {id,name:c.name,faction:c.faction,source:c.sourceUrl,hooks:Object.keys(h).sort(),
   test:'tests/'+(id.startsWith('cro')&&+id.slice(3)<5?'duel-crow-prebuilt.test.cjs':files[id.slice(0,3)]??testFor(id))};
 });
}
function seeded(seed,salt){
 let x=(seed^salt)>>>0;
 return ()=>{x=(x+0x6D2B79F5)>>>0;let v=x;v=Math.imul(v^(v>>>15),v|1);v^=v+Math.imul(v^(v>>>7),v|61);return ((v^(v>>>14))>>>0)/4294967296;};
}
function symbolSnapshot(g){
 return [0,1].map(seat=>{
   const totals={};
   for(const c of g.cardsIn(seat,'field')){
     assert.deepEqual(c.symbols,lookup.get(c.printedId).symbols);
     for(const symbol of c.symbols)totals[symbol]=(totals[symbol]??0)+1;
   }
   for(const symbol of allSymbols)
     assert.equal(g.symbols(seat,symbol),totals[symbol]??0);
   return Object.fromEntries(Object.entries(totals).sort(([a],[b])=>a.localeCompare(b,'zh-Hant')));
 });
}
function auditTrace(trace,seats,outcome,decksForMatch){
 if(!trace.length){assert.equal(outcome,'unresolved');return;}
 const zone=new Map(), printedType=new Map(), printedSymbols=new Map(),transformed=new Set();
 seats.forEach((side,seat)=>decksForMatch[side].forEach(c=>{
    const id=seat+':'+c.id;printedType.set(id,c.type);printedSymbols.set(id,c.symbols);
    zone.set(id,{zone:c.type==='教主'?'plot':c.type==='儀式'?'hand':'deck',seat});
 }));
 let ratCheck=null,guCheck=null;const lockedDust=new Map();
 assert.equal(zone.size,48);
 let budget=null,active=null,winner=null;
 for(const [index,e] of trace.entries()){
   assert.equal(e.seq,index);
   if(e.name==='zone'){
     const before=zone.get(e.id);
     assert.deepEqual(before,{zone:e.from,seat:e.fromOwner});
     zone.set(e.id,{zone:e.to,seat:e.owner});
     if(e.to!=='field')transformed.delete(e.id);
   }
   if(e.name==='transform-woodland'){
     assert.equal(printedType.get(e.id),'信徒');assert.equal(zone.get(e.id).zone,'field');transformed.add(e.id);
   }
   if(e.name==='restore-parasite-host'){
     assert.ok(transformed.delete(e.id));assert.equal(printedType.get(e.id),'信徒');
     assert.deepEqual(zone.get(e.id),{zone:'field',seat:e.owner});
     assert.equal(zone.get(e.attachment)?.zone,'discard');assert.equal(e.sin,true);
   }
   if(e.name==='stardust-lock'&&/:(vir24|cen24)$/.test(e.id))lockedDust.set(e.id,e);
   if(e.name==='ascend-payment'){
     assert.equal(zone.get(e.material)?.zone,'exile');assert.equal(zone.get(e.material)?.seat,active);
     assert.ok(['hand','plot'].includes(zone.get(e.id)?.zone));assert.notEqual(printedType.get(e.material),'教主');
   }
   if(e.name==='gu-ancestor-check'){
     assert.equal(lockedDust.get(e.id)?.met,true);assert.ok(e.id.endsWith(':cen24'));
     assert.deepEqual(zone.get(e.id),{zone:'limbo',seat:e.owner});
     const field=[...zone].filter(([,z])=>z.zone==='field');
     const wild=field.filter(([,z])=>z.seat===e.owner).flatMap(([id])=>printedSymbols.get(id)).filter(x=>x==='野性').length;
     const enemy=field.filter(([id,z])=>z.seat!==e.owner&&printedType.get(id)==='信徒'&&!transformed.has(id)).length;
     assert.equal(e.wild,wild);assert.equal(e.enemy,enemy);guCheck=e;
   }
   if(e.name==='rat-king-check'){
     assert.equal(lockedDust.get(e.id)?.met,true);
     assert.equal(printedType.get(e.id),'魔法');assert.ok(e.id.endsWith(':vir24'));
     assert.deepEqual(zone.get(e.id),{zone:'limbo',seat:e.owner});
     const candidates=[...zone].filter(([id])=>printedType.get(id)==='信徒');
     assert.equal(e.exile,candidates.filter(([,z])=>z.zone==='exile'&&z.seat===e.owner).length);
     assert.equal(e.remaining,candidates.filter(([id,z])=>z.zone==='field'&&!transformed.has(id)).length);
     ratCheck=e;
   }
   if(e.name==='turn-start'){
     assert.equal(e.actions,e.turn===1?1:2);
     if(active!==null)assert.equal(e.seat,1-active);
     budget=e.actions;active=e.seat;
   }else if(e.name==='spend'){
     assert.equal(e.seat,active);assert.ok(e.n>0&&e.n<=budget);
     budget-=e.n;assert.equal(e.remaining,budget);
   }else if(e.name==='turn-end'){
     assert.equal(e.remainingActions,budget);
   }else if(e.name==='ritual-complete'){
     assert.deepEqual(zone.get(e.id),{zone:'score',seat:e.owner});
   }else if(e.name==='win'){
     assert.equal(winner,null);assert.ok([0,1].includes(e.winner));
     winner=e.winner;
     if(e.reason==='ritual-count')assert.equal([...zone.values()].filter(z=>z.seat===winner&&z.zone==='score').length,2);
     else if(e.reason==='empty-deck-ritual-not-executed'){
       assert.equal(winner,1-active);
       assert.ok(![...zone.values()].some(z=>z.seat===active&&z.zone==='deck'));
     }else if(e.reason==='rat-king'){
       assert.equal(ratCheck?.seq,index-1);assert.equal(ratCheck.owner,winner);assert.ok(ratCheck.exile>ratCheck.remaining);
     }else if(e.reason==='gu-ancestor'){
       assert.equal(guCheck?.seq,index-1);assert.equal(guCheck.owner,winner);assert.ok(guCheck.wild>guCheck.enemy);
     }else assert.fail('Unknown terminal reason '+e.reason);
   }
 }
 assert.equal(winner===null?'unresolved':seats[winner]+'_win',outcome);
}
function variantDeck(swaps) {
 assert.ok(Array.isArray(swaps)&&swaps.length<=4,'At most four main-faction replacements');
 const list=[...mixed];
 for(const [i,pair] of swaps.entries()) {
   assert.ok(Array.isArray(pair)&&pair.length===2,'Each replacement must have an out and in ID');
   const [out,incoming]=pair;
   assert.ok(custom.mainIds.includes(out)&&!swaps.slice(0,i).some(([prior])=>prior===out),'Replace a distinct main-deck slot');
   const card=lookup.get(incoming);
   assert.ok(card&&card.id.startsWith('fox')&&!['教主','儀式'].includes(card.type)&&
     !mixed.includes(card)&&!list.includes(card),'Use a distinct unused White Fox ordinary card');
   list[list.findIndex(c=>c.id===out)]=card;
 }
 return list;
}
function replay(seed,customFirst,{withTrace=false,moveLimit=340,swaps=[],pilot=policy,opponent='white-fox',challenger='custom'}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new Error('Invalid uint32 seed');
 const seats=customFirst?['custom','original']:['original','custom'];
 const prebuilt={'white-fox':catalogs.fox,crow:catalogs.cro,gate:catalogs.dor,asylum:catalogs.asy,moth:catalogs.mot,kitchen:catalogs.kit,virus:catalogs.vir,cinnabar:catalogs.cen};
 assert.ok(Object.hasOwn(prebuilt,opponent),'Unknown opponent prebuilt');
 assert.ok(challenger==='custom'||Object.hasOwn(prebuilt,challenger)||Object.hasOwn(variants,challenger),'Unknown challenger');
 assert.ok(challenger==='custom'||!swaps.length,'Swaps are only supported for the archived custom list');
 const decksForMatch={original:prebuilt[opponent],custom:challenger==='custom'?(swaps.length?variantDeck(swaps):mixed):(prebuilt[challenger]??variants[challenger])};
 const randomFor=Object.fromEntries(Object.entries({original:0x429b21,custom:0xe04a91}).map(([k,s])=>[k,seeded(seed,s)]));
 const random=seat=>randomFor[seats[seat]]();
 const shuffle=(ids,seat)=>{
   const out=[...ids];
   for(let i=out.length-1;i>0;i--){const j=Math.floor(random(seat)*(i+1));[out[i],out[j]]=[out[j],out[i]];}
   return out;
 };
 const decisions=[],hooksUsed={};let g,stop=null;
 const tracked=Object.fromEntries(Object.entries(handlers).map(([id,h])=>[id,Object.fromEntries(Object.entries(h).map(([hook,fn])=>{
   if(typeof fn!=='function'||hook==='passive'||hook==='ritualReady')return [hook,fn];
   return [hook,(...args)=>{const result=fn(...args);const row=(hooksUsed[id]??={});row[hook]=(row[hook]??0)+1;return result;}];
 }))]));
 try{
   for(const c of new Set(Object.values(decksForMatch).flat()))if(!Object.hasOwn(handlers,c.id))throw new UnsupportedRule('Unregistered card: '+c.id);
   g=new Game({decks:seats.map(s=>decksForMatch[s]),handlers:tracked,first:0,shuffle,random,choose:pilot.pick});
   for(const seat of [0,1])g.mulligan(seat,pilot.openingMulligan(g,seat));
   let halfTurn=0,played=new Map();
   for(let i=0;i<moveLimit&&!g.result;i++){
     if(halfTurn!==g.turnNumber){halfTurn=g.turnNumber;played=new Map();}
     const action=pilot.selectAction(g,g.turn,g.legalActions(g.turn),played);
     const decision={seat:g.turn,turn:g.turnNumber,action,symbolsBefore:symbolSnapshot(g)};
     decisions.push(decision);
     if(action.id)played.set(action.id,(played.get(action.id)??0)+1);
     g.act(action);
     g.invariant();
     decision.symbolsAfter=symbolSnapshot(g);
   }
   if(!g.result)stop={code:'move_limit',message:'Reached the explicit action limit without a terminal result.'};
 }catch(e){
   if(!(e instanceof UnsupportedRule))throw e;
   stop={code:e.code??'unsupported_rule',message:e.message,context:e.context??null};
 }
 if(!stop&&g.result){g.invariant();assert.ok([0,1].includes(g.result.winner));}
 const outcome=stop?'unresolved':seats[g.result.winner]+'_win';
 const trace=g?.trace??[];
 auditTrace(trace,seats,outcome,decksForMatch);
 const result={seed,customFirst,outcome,reason:stop??g.result.reason,turn:g?.turnNumber??null,actions:decisions.length,
  score:[0,1].map(seat=>g?.cardsIn(seat,'score').map(c=>c.printedId)??[]),
  events:trace.length,hooksUsed,
  traceSha256:crypto.createHash('sha256').update(JSON.stringify({decisions,trace})).digest('hex')};
 return withTrace?{...result,seats,decisions,trace}:result;
}
function batch(count,start=1){
 if(![10,100,1000].includes(count))throw Error('Allowed paired batches: 10,100,1000');
 const games=[];
 for(let i=0;i<count/2;i++)for(const customFirst of [false,true])games.push(replay(start+i,customFirst));
 const tally=Object.fromEntries(['custom_win','original_win','unresolved'].map(k=>[k,games.filter(g=>g.outcome===k).length]));
 const byReason={};for(const g of games)if(g.outcome==='unresolved')byReason[g.reason.message]=(byReason[g.reason.message]??0)+1;
 return {policy:policy.policyId,count,seedFirst:start,seedLast:start+count/2-1,valid:count-tally.unresolved,
  ...tally,customWinRate:tally.unresolved?null:tally.custom_win/count,
  unresolvedOutcomeBounds:[tally.custom_win/count,(tally.custom_win+tally.unresolved)/count],unresolvedReasons:byReason,games};
}
if(require.main===module){
 const [cmd,...args]=process.argv.slice(2);
 let out;
 if(cmd==='coverage')out=coverage();
 else if(cmd==='coverage-all')out=allCoverage();
 else if(cmd==='one')out=replay(Number(args[0]??1),args[1]==='custom',{withTrace:true});
 else if(cmd==='batch')out=batch(Number(args[0]),Number(args[1]??1));
 else if(cmd==='find'){
   const start=Number(args[0]??1),limit=Number(args[1]??50);
   assert.ok(Number.isInteger(start)&&start>=0&&Number.isInteger(limit)&&limit>=1&&limit<=500);
   const probes=[];let firstCompleted=null;
   search:for(let i=0;i<limit;i++)for(const side of [false,true]){
     const g=replay(start+i,side);probes.push(g);
     if(g.outcome!=='unresolved'){firstCompleted=replay(start+i,side,{withTrace:true});break search;}
   }
   out={probes,firstCompleted};
 }else throw Error('Usage: node duel/match.cjs coverage | coverage-all | one SEED original|custom | batch 10|100|1000 [FIRST_SEED] | find [FIRST_SEED] [LIMIT]');
 process.stdout.write(JSON.stringify(out,null,2)+'\n');
}
module.exports={coverage,allCoverage,replay,batch,seeded,variantDeck};
