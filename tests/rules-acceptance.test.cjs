'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const core=require('../engine/rules-core.cjs');
const manifest=readFileSync(join(__dirname,'../rules/TEST_CASES.md'),'utf8');
(function acceptance(deps) {
const {Engine,IllegalMove,UnsupportedRule,buildDeck,assert,test,manifest}=deps;
const cases=new Map(),t=(id,fn)=>{assert.ok(!cases.has(id),id);cases.set(id,fn);};
const key=(g)=>g.events.map(e=>e.name);
const trace=(g,n)=>g.events.filter(e=>e.name===n);
const last=(g,n)=>trace(g,n).at(-1);
const eng=(opts={})=>new Engine({shuffle:a=>a, ...opts});
const bad=(fn)=>assert.throws(fn,IllegalMove);
const put=(g,id,type='follower',extra={})=>g.put({id,type,zone:'field',owner:0,fixture:true,...extra});
const draw=(g,n,owner=0,p='d')=>Array.from({length:n},(_,i)=>put(g,p+i,'location',{owner,zone:'deck'}).id);
const hand=(g,n,owner=0,p='h')=>Array.from({length:n},(_,i)=>put(g,p+i,'follower',{owner,zone:'hand'}).id);
const field=(g,n,owner=0,p='f',extra={})=>Array.from({length:n},(_,i)=>put(g,p+i,'follower',{owner,...extra}).id);
const ritual=(g,id,extras={})=>put(g,id,'ritual',extras);
const family=f=>[{id:f+'l',type:'leader',faction:f},{id:f+'r1',type:'ritual',faction:f},{id:f+'r2',type:'ritual',faction:f},{id:f+'r3',type:'ritual',faction:f},...Array.from({length:20},(_,i)=>({id:f+i,type:'follower',faction:f}))].map(c=>({...c,fixture:true}));
const a=family('A'), b=family('B');
const spec={main:'A',sub:'B',mainIds:a.slice(4,16).map(c=>c.id),subIds:b.slice(4,12).map(c=>c.id)};
function support(g,source,target,kind,n){const c=put(g,source,'follower',{entry:'action'});g.attachSupport(source,target,kind,n);return c;}
function start(teams=[0,1],first=0){const g=eng({teams,first});g.setup(teams.map(()=>a));return g;}
function normal(){const g=start();g.mulligan(0,[]);g.mulligan(1,[]);return g;}
function window(g,doom,selects=false,effect,source='event'){g.open({seat:0,source,kind:'event',doom,selects,effect});}
const resolve=(g,resp,seat=1)=>g.resolve({response:resp,seat});

t('SET-01',()=>{const g=start();for(const seat of [0,1]){assert.deepEqual(g.list(seat,'plot').map(c=>c.type),['leader']);assert.equal(g.list(seat,'hand').length,6);assert.equal(g.list(seat,'hand').filter(c=>c.type==='ritual').length,3);assert.equal(g.list(seat,'deck').length,17);}assert.equal(g.phase,'mulligan');});
t('SET-02',()=>{const g=start();const returned=['0:Ar1','0:A0','0:A1'];bad(()=>g.mulligan(1,[]));const mark=g.events.length;g.mulligan(0,returned);assert.equal(g.list(0,'hand').length,6);const trace=g.events.slice(mark);assert.deepEqual(trace[0],{name:'mulligan-reveal',seat:0,ids:returned});assert.deepEqual(trace.find(x=>x.name==='draw').ids,['0:A3','0:A4','0:A5']);for(const id of returned){assert.equal(g.card(id).zone,'deck');assert.ok(trace.findIndex(x=>x.name==='draw')<trace.findIndex(x=>x.id===id&&x.to==='deck'));}assert.equal(trace.at(-1).name,'mulligan-shuffle');});
t('SET-03',()=>{const out=buildDeck([...a,...b],spec);assert.equal(out.length,24);assert.equal(out.filter(c=>c.type==='ritual'&&c.faction==='A').length,3);assert.equal(out.filter(c=>c.type==='leader'&&c.faction==='A').length,1);assert.equal(out.filter(c=>c.type==='follower'&&c.faction==='A').length,12);assert.equal(out.filter(c=>c.type==='follower'&&c.faction==='B').length,8);});
t('SET-04',()=>bad(()=>buildDeck([...a,...b],{...spec,subIds:['Br1',...spec.subIds.slice(1)]})));
t('TURN-01',()=>{const g=normal();assert.equal(g.turn,0);assert.equal(g.actions,1);g.spend(1);bad(()=>g.spend(1));});
t('TURN-02',()=>{const g=normal();g.startEnd();g.finishEnd();assert.equal(g.turn,1);assert.equal(g.actions,2);g.spend(2);bad(()=>g.spend(1));});
t('TURN-03',()=>{const g=eng();g.actions=2;let n=0;put(g,'l','location',{location:()=>n++});g.location('l');g.resolve();g.location('l');g.resolve();assert.equal(n,2);assert.deepEqual(trace(g,'spend').map(x=>x.n),[1,1]);assert.equal(g.actions,0);});
t('TURN-04',()=>{const g=eng();let n=0;for(const id of ['a','b'])put(g,id,'follower',{quick:{q:()=>n++}});g.quick('a','q');g.quick('b','q');bad(()=>g.quick('a','q'));bad(()=>g.quick('b','q'));assert.equal(n,2);assert.equal(g.actions,1);assert.equal(trace(g,'spend').length,0);});
t('TURN-05',()=>{const g=eng();ritual(g,'r',{zone:'discard'});bad(()=>g.rebuild('r'));assert.equal(g.card('r').zone,'discard');g.actions=2;g.rebuild('r');assert.equal(g.card('r').zone,'field');assert.equal(g.actions,0);assert.equal(last(g,'spend').n,2);});
t('END-01',()=>{const g=eng(),hs=hand(g,8);draw(g,4);g.startEnd();g.finishEnd(hs.slice(0,2));assert.equal(g.list(0,'hand').length,8);assert.equal(g.list(0,'discard').length,2);assert.ok(key(g).indexOf('discard')<key(g).indexOf('draw'));assert.equal(g.turn,1);});
t('END-02',()=>{const g=eng();ritual(g,'r',{symbolNeeds:{x:1}});assert.equal(g.ritualReady('r'),false);g.startEnd();assert.deepEqual(g.result,{team:1,reason:'empty-deck-ritual-not-executed'});});
t('END-03',()=>{const g=eng();ritual(g,'r',{doom:2});put(g,'acc','follower',{owner:1,zone:'hand',volume:2});g.startEnd('r');assert.equal(resolve(g,'acc').cancelled,true);g.finishEnd();assert.equal(g.result,null);assert.equal(g.turn,1);assert.equal(g.card('r').zone,'field');assert.equal(g.list(0,'score').length,0);});
t('END-04',()=>{const g=eng();draw(g,3);ritual(g,'r');assert.equal(g.ritualReady('r'),true);g.startEnd();g.finishEnd();assert.equal(g.result,null);assert.equal(g.turn,1);assert.equal(g.card('r').zone,'field');});
t('WIN-01',()=>{const g=eng();draw(g,4);ritual(g,'r1',{zone:'score'});ritual(g,'r2');g.startEnd('r2');g.resolve();assert.deepEqual(g.result,{team:0,reason:'ritual-count'});g.finishEnd();assert.equal(g.turn,0);assert.equal(trace(g,'draw').length,0);});
t('WIN-02',()=>{const g=eng();put(g,'l0','leader',{zone:'plot'});put(g,'l1','leader',{zone:'plot',owner:1});ritual(g,'r',{symbols:['x']});assert.equal(g.symbolMap(0).x,1);g.complete('r');assert.deepEqual(g.symbolMap(0),{});assert.equal(g.card('r').horizontal,true);g.play('l0');g.next();g.play('l1');assert.equal(g.card('l0').zone,'field');assert.equal(g.card('l1').zone,'field');assert.equal(g.result,null);});
t('WIN-03',()=>{const g=eng();put(g,'lead','leader',{zone:'plot'});bad(()=>g.play('lead'));assert.equal(g.card('lead').zone,'plot');assert.equal(g.actions,1);});
t('ACC-01',()=>{const g=eng();put(g,'a','follower',{zone:'hand',owner:1,volume:2});put(g,'b','follower',{zone:'hand',owner:1,volume:3});window(g,5);assert.equal(g.canCounter(1,'a'),false);assert.equal(g.canCounter(1,'b'),false);bad(()=>resolve(g,['a','b']));assert.equal(g.pending.doom,5);assert.equal(g.list(1,'hand').length,2);});
t('ACC-02',()=>{const g=eng();let no=0;put(g,'a','follower',{zone:'hand',owner:1,volume:5,onAccuse:(s)=>{assert.equal(s.card('a').zone,'hand');s.event('observed-on-counter');}});window(g,5,false,()=>no++);assert.equal(g.canCounter(1,'a'),true);resolve(g,'a');const order=key(g);assert.deepEqual(order.slice(order.indexOf('counter-reveal')),['counter-reveal','effect-nullified','on-counter','observed-on-counter','zone','enter','sin']);assert.equal(no,0);assert.equal(g.card('a').zone,'field');assert.equal(g.card('a').sin,true);});
t('ACC-03',()=>{const g=eng();let s=0;put(g,'s','follower',{zone:'hand',owner:1,volume:4,sing:()=>s++});window(g,4);resolve(g,'s');assert.equal(s,0);assert.equal(trace(g,'execute').length,1);assert.equal(g.card('s').entry,'counter');});
t('ACC-04',()=>{const g=eng();ritual(g,'r',{doom:3});put(g,'a','follower',{zone:'hand',owner:1,volume:3});g.startEnd('r');assert.equal(resolve(g,'a').cancelled,true);assert.equal(g.card('r').zone,'field');assert.equal(g.list(0,'score').length,0);assert.equal(trace(g,'ritual-completed').length,0);});
t('ACC-05',()=>{const g=eng();field(g,1);let base=0,star=0;put(g,'m','spell',{zone:'hand',doom:2,starCost:1,spell:()=>base++,starExtra:()=>star++});put(g,'a','follower',{zone:'hand',owner:1,volume:2});assert.equal(g.play('m').star,true);resolve(g,'a');assert.equal(base,0);assert.equal(star,0);assert.equal(g.card('m').zone,'discard');});

t('ATK-01',()=>{const g=eng();put(g,'a','follower',{volume:2});put(g,'b','follower',{volume:3});put(g,'l','location',{owner:1,guard:5});g.attack(['a','b'],'l');assert.equal(g.actions,0);assert.equal(g.card('l').zone,'discard');assert.equal(g.card('a').sin,true);assert.equal(g.card('b').sin,true);assert.deepEqual(key(g).slice(-4),['sin','sin','zone','destroy']);});
t('ATK-02',()=>{const g=eng();put(g,'a','follower',{volume:5,sin:true});put(g,'b','follower',{volume:0});put(g,'l','location',{owner:1,guard:0});bad(()=>g.attack(['a'],'l'));bad(()=>g.attack(['b'],'l'));assert.equal(g.actions,1);assert.equal(g.card('l').zone,'field');});
t('SIN-01',()=>{const g=eng();put(g,'a','follower',{symbols:['x']});assert.equal(g.activeEffects('a'),true);assert.equal(g.stardust(0),1);g.sin('a');assert.equal(g.activeEffects('a'),false);assert.deepEqual(g.symbolMap(0),{x:1});assert.equal(g.stardust(0),0);});
t('STAR-01',()=>{const g=eng();put(g,'a');let after=0;put(g,'m','spell',{zone:'hand',starCost:1,spell:s=>s.sin('a'),starExtra:()=>after++});assert.equal(g.play('m').star,true);g.resolve();assert.equal(g.stardust(0),0);assert.equal(after,1);assert.equal(last(g,'stardust-lock').met,true);});
t('STAR-02',()=>{const g=eng();put(g,'a');put(g,'m','spell',{zone:'hand',doom:2,starCost:1,starDoom:2});put(g,'low','follower',{zone:'hand',owner:1,volume:3});put(g,'ok','follower',{zone:'hand',owner:1,volume:4});assert.equal(g.play('m').doom,4);assert.equal(g.canCounter(1,'low'),false);assert.equal(g.canCounter(1,'ok'),true);assert.equal(last(g,'counter-window').doom,4);});
t('TIME-01',()=>{const g=eng();const ah=hand(g,1), bh=hand(g,1,1,'b');const done=g.sequence([()=>g.draw(0,1),()=>g.parallel([()=>g.drop(0,ah),()=>g.drop(1,bh)])]);assert.equal(done,false);assert.equal(g.card(ah[0]).zone,'hand');assert.equal(g.card(bh[0]).zone,'hand');assert.equal(trace(g,'discard').length,0);});
t('TIME-02',()=>{const g=eng();put(g,'enemy','follower',{owner:1});g.parallel([()=>{if(!g.followers(0).length)return false;throw Error('fixture');},()=>g.destroy('enemy')]);assert.equal(g.card('enemy').zone,'discard');assert.equal(last(g,'destroy').id,'enemy');});
t('TIME-03',()=>{const g=eng();const got=g.orderSimultaneous([{id:'after',timing:'after',seat:0},{id:'when',timing:'when',seat:0}]);assert.deepEqual(got.map(x=>x.id),['when','after']);});
t('TIME-04',()=>{const g=eng();let n=0;window(g,3,true,(_g,_s,target)=>assert.equal(target,'t'));assert.equal(n,0);assert.equal(trace(g,'target-selected').length,0);g.resolve({select:()=>{n++;return't';}});assert.equal(n,1);assert.ok(key(g).indexOf('counter-window')<key(g).indexOf('target-selected'));});
t('TIME-05',()=>{const g=eng();let saw=0;window(g,3,false,s=>s.direct('nested',()=>saw++));g.resolve();assert.equal(saw,1);assert.equal(trace(g,'counter-window').length,1);assert.equal(last(g,'direct-trigger').id,'nested');});
t('TIME-06',()=>{const g=eng();put(g,'f1','follower',{symbols:['x']});put(g,'f2','follower',{symbols:['x','x']});const seen=[];g.repeatSymbol(0,'x',1,i=>{seen.push(i);if(i===0)g.destroy('f2');});assert.equal(g.symbolMap(0).x,1);assert.deepEqual(seen,[0,1,2]);assert.equal(last(g,'repeats-lock').count,3);});
t('GUARD-01',()=>{const g=eng();put(g,'l','location',{guard:4});support(g,'a','l','guarding',2);support(g,'b','l','guarding',3);assert.equal(g.guard('l'),9);assert.equal(g.followers(0).length,2);});
t('GUARD-02',()=>{const g=eng();put(g,'l','location',{guard:4});const a=support(g,'a','l','guarding',2);g.sin('a');g.sin('a',false);assert.equal(a.sin,false);assert.equal(a.guarding,undefined);assert.equal(g.guard('l'),4);assert.equal(trace(g,'unlink').length,1);});
t('GUARD-03',()=>{const g=eng();put(g,'l','location',{guard:4});const a=support(g,'a','l','guarding',2);g.destroy('l');assert.equal(a.zone,'field');assert.equal(a.guarding,undefined);assert.equal(g.card('l').zone,'discard');});
t('DEC-01',()=>{const g=eng();ritual(g,'r',{symbolNeeds:{x:6}});support(g,'a','r','deconstructing',1);support(g,'b','r','deconstructing',1);assert.deepEqual(g.ritualCosts('r'),{required:6,reduction:2,effective:4,shortage:6});assert.equal(g.followers(0).length,2);});
t('DEC-02',()=>{const g=eng();ritual(g,'r',{owner:1});put(g,'a','follower',{owner:1,zone:'hand',volume:3,keywords:['deconstruction']});window(g,2);resolve(g,'a');assert.equal(g.card('a').entry,'counter');assert.equal(g.card('a').sin,true);assert.equal(g.card('a').deconstructing,undefined);assert.equal(trace(g,'link').length,0);});
t('DEC-03',()=>{const g=eng();ritual(g,'r');ritual(g,'r2');const a=support(g,'a','r','deconstructing',1);g.complete('r');assert.equal(a.zone,'field');assert.equal(a.deconstructing,undefined);assert.equal(g.ritualCosts('r2').reduction,0);});
t('SAC-01',()=>{const g=eng();const h=hand(g,2);ritual(g,'r',{symbolNeeds:{x:3,y:3}});for(const id of h){g.sacrifice(0,id,'r');assert.equal(g.card(id).under,'r');assert.equal(g.visible(id,1),false);assert.equal(g.visible(id,0),true);}assert.equal(g.ritualCosts('r').effective,4);assert.equal(trace(g,'sacrifice').length,2);});
t('SAC-02',()=>{const g=eng();const h=hand(g,2);ritual(g,'r');h.forEach(id=>g.sacrifice(0,id,'r'));g.complete('r');assert.equal(g.list(0,'sacrifice').length,0);assert.deepEqual(g.list(0,'discard').map(c=>c.id),h);assert.equal(g.card('r').zone,'score');});
t('SAC-03',()=>{const g=eng();const [h]=hand(g,1);ritual(g,'r',{zone:'hand'});bad(()=>g.sacrifice(0,h,'r'));g.play('r');g.sacrifice(0,h,'r');assert.equal(g.card(h).zone,'sacrifice');assert.equal(g.ritualCosts('r').reduction,0);});
t('ZONE-01',()=>{const g=eng();put(g,'a','follower',{owner:1});g.control('a',0);g.destroy('a');assert.equal(g.card('a').owner,0);assert.equal(g.card('a').zone,'discard');assert.equal(g.list(1,'discard').length,0);});
t('ZONE-02',()=>{const g=eng();put(g,'host','follower',{owner:1});put(g,'m','spell',{attachedTo:'host',owner:0,spellPlayer:0});g.control('host',0);g.move('m','discard',1);assert.equal(g.card('m').owner,0);assert.equal(g.card('m').zone,'discard');assert.equal(g.card('host').zone,'field');});
t('ZONE-03',()=>{const g=eng({shuffle:a=>a.reverse()});draw(g,3);g.search(0,'d1','hand',c=>c.id==='d1');assert.equal(g.card('d1').zone,'hand');assert.deepEqual(g.list(0,'deck').map(c=>c.id),['d2','d0']);assert.deepEqual(key(g),['search-reveal','zone','search-shuffle']);});

t('HOLY-01',()=>{const g=eng();put(g,'a','follower',{volume:2,keywords:['holy']});put(g,'b','follower',{volume:3,keywords:['holy']});put(g,'target','follower',{volume:5,sin:true,owner:1});g.attack(['a','b'],'target');assert.equal(g.actions,0);assert.equal(g.card('target').zone,'discard');assert.equal(g.card('a').sin,true);assert.equal(g.card('b').sin,true);assert.deepEqual(key(g).slice(-4),['sin','sin','zone','destroy']);});
t('HOLY-02',()=>{const g=eng();put(g,'a','follower',{volume:2,keywords:['holy']});put(g,'b','follower',{volume:3});put(g,'target','follower',{volume:5,sin:true,owner:1});bad(()=>g.attack(['a','b'],'target'));assert.equal(g.actions,1);assert.equal(g.card('target').zone,'field');});
t('OFF-01',()=>{const g=eng();put(g,'a','follower',{volume:6,keywords:['offering']});put(g,'l','location',{owner:1,guard:1});bad(()=>g.attack(['a'],'l'));put(g,'b','follower',{volume:6,keywords:['offering'],owner:1,zone:'hand'});window(g,2);assert.equal(g.canCounter(1,'b'),false);bad(()=>resolve(g,'b'));assert.equal(g.card('b').zone,'hand');});
t('OFF-02',()=>{const g=eng();put(g,'a','follower',{volume:2});put(g,'b','follower',{volume:3});put(g,'target','follower',{volume:5,keywords:['offering'],owner:1});g.attack(['a','b'],'target');assert.equal(g.card('target').zone,'discard');assert.equal(g.card('a').sin,true);assert.equal(g.card('b').sin,true);assert.ok(key(g).lastIndexOf('sin')<key(g).indexOf('destroy'));});
function fly(g,owner=0){return put(g,'fly','follower',{printedId:'cen15',owner,zone:'hand',volume:5,ascend:{'知識':1,'醫藥':1}});}
const p=(id,symbol)=>({id,symbol});
t('FLY-01',()=>{const g=eng();fly(g);put(g,'know','follower',{symbols:['知識']});put(g,'med','location',{symbols:['醫藥']});g.play('fly',{payments:[p('know','知識'),p('med','醫藥')]});assert.equal(g.actions,0);assert.equal(g.card('fly').zone,'field');assert.equal(g.card('know').zone,'exile');assert.equal(g.card('med').zone,'exile');assert.ok(key(g).lastIndexOf('ascend-payment')<key(g).indexOf('play'));});
t('FLY-02',()=>{const g=eng();fly(g);put(g,'dual','follower',{symbols:['知識','醫藥']});bad(()=>g.play('fly',{payments:[p('dual','知識'),p('dual','醫藥')]}));assert.equal(g.card('dual').zone,'field');assert.equal(g.card('fly').zone,'hand');assert.equal(g.actions,1);});
t('FLY-03',()=>{for(const [zone,type]of [['hand','follower'],['discard','follower'],['field','leader']]){const g=eng();fly(g);put(g,'ok','location',{symbols:['醫藥']});put(g,'not',type,{zone,symbols:['知識']});bad(()=>g.play('fly',{payments:[p('not','知識'),p('ok','醫藥')]}));assert.equal(g.card('not').zone,zone);assert.equal(g.card('ok').zone,'field');}});
t('FLY-04',()=>{const g=eng();fly(g,1);bad(()=>g.place('fly',1));window(g,2);assert.equal(g.canCounter(1,'fly'),false);bad(()=>resolve(g,'fly'));assert.equal(g.card('fly').zone,'hand');});
t('FLY-05',()=>{const fields={printedId:'cen11',mentions:['飛升'],volume:4};const g=eng();const h=eng();put(g,'ref','follower',{...fields,zone:'hand'});g.play('ref');assert.equal(g.card('ref').zone,'field');put(h,'ref','follower',{...fields,zone:'hand',owner:1});window(h,3);resolve(h,'ref');assert.equal(h.card('ref').zone,'field');assert.equal(h.card('ref').entry,'counter');});
t('TEAM-01',()=>{const g=start([0,1,0,1],2),got=[];for(const seat of [2,3,0,1])g.mulligan(seat,[]);for(let i=0;i<5;i++){got.push([g.turn,g.actions]);g.startEnd();g.finishEnd(g.list(g.turn,'hand').slice(6).map(c=>c.id));}assert.deepEqual(got,[[2,1],[3,2],[0,2],[1,2],[2,2]]);});
t('TEAM-02',()=>{const g=eng({teams:[0,1,0,1]});for(const [id,owner]of [['a',0],['b',0],['c',2],['d',2]]){ritual(g,id,{owner});g.complete(id);if(id!=='d')assert.equal(g.result,null);}assert.deepEqual(g.result,{team:0,reason:'ritual-count'});});
t('TEAM-03',()=>{const g=eng({teams:[0,1,0,1]});ritual(g,'scored',{zone:'score'});ritual(g,'r',{symbolNeeds:{x:1}});assert.equal(g.ritualReady('r'),false);g.startEnd();assert.deepEqual(g.result,{team:1,reason:'empty-deck-ritual-not-executed'});});
t('TEAM-04',()=>{const g=eng({teams:[0,1,0,1]});for(const id of ['a','b','c'])ritual(g,id,{zone:'score'});g.startEnd();g.finishEnd();assert.equal(g.result,null);assert.equal(g.turn,1);});

t('QA-01',()=>{for(const print of ['fox06','fox20']){
   const g=eng();ritual(g,'r',{symbolNeeds:{x:10}});
   assert.equal(g.ritualReady('r'),false);
   if(print==='fox06'){
     put(g,'s1','location',{locationType:'聖地'});put(g,'s2','location',{locationType:'聖地'});
     put(g,print,'follower',{zone:'hand',doom:3,sing:s=>s.foxCompletion(print,'r','s1')});g.play(print);
   }else{
     put(g,print,'location',{guard:10,doom:3,location:s=>s.foxCompletion(print,'r')});g.location(print);
   }
   g.resolve();assert.equal(g.card('r').zone,'score');assert.equal(g.card(print==='fox06'?'s1':print).zone,'discard');
 }});
t('QA-02',()=>{const g=eng();const h=eng();for(const [s,has]of [[g,false],[h,true]]){
   ritual(s,'r',{symbolNeeds:{x:1}});if(has)put(s,'helper','location',{symbols:['x']});
   put(s,'kit23','spell',{zone:'hand',doom:1,spell:e=>e.kitchenCompletion(0,'r')});s.play('kit23');
   if(has)s.resolve();else bad(()=>s.resolve());assert.equal(s.card('r').zone,has?'score':'field');
 }});
t('QA-03',()=>{const g=eng();put(g,'regular','follower',{volume:9});put(g,'holy','follower',{volume:9,keywords:['holy']});put(g,'target','follower',{volume:3,keywords:['offering'],sin:true,owner:1});bad(()=>g.attack(['regular'],'target'));assert.equal(g.actions,1);g.attack(['holy'],'target');assert.equal(g.card('target').zone,'discard');});
t('QA-04',()=>{for(const print of ['vir24','cen24'])for(const margin of [0,1]){
   const g=eng();put(g,print,'spell',{zone:'hand'});
   if(print==='vir24'){
     put(g,'target','follower',{volume:1});field(g,4,0,'f',{volume:2});
     field(g,3+margin,0,'x',{zone:'exile',volume:3});
     g.specificMagic(print,0,{spell:print});g.resolve({select:()=> 'target'});
   }else{
     field(g,8);put(g,'enemy','follower',{owner:1});
     g.card('f0').symbols=margin?['野性','野性']:['野性'];
     draw(g,1);const h=hand(g,2);g.specificMagic(print,0,{spell:print,discard:h});g.resolve();
   }
   const cmp=last(g,'alt-compare');assert.equal(cmp.own-cmp.total,margin);assert.equal(g.result?.reason,margin?print:undefined);
 }});

test('manifest has all 61 executable cases, no unmatched or skipped',()=>{const ids=[...manifest.matchAll(/^\|([A-Z]+-[0-9]{2})\|/gm)].map(m=>m[1]);assert.equal(ids.length,61);assert.equal(cases.size,61);assert.deepEqual([...cases.keys()].sort(),ids.sort());});
for(const [id,fn]of cases)test(id,fn);
test('unsupported real-card execution fails closed before spending or entering',()=>{const g=eng();put(g,'unimplemented','follower',{zone:'hand',fixture:false});assert.throws(()=>g.play('unimplemented'),UnsupportedRule);assert.equal(g.actions,1);assert.equal(g.card('unimplemented').zone,'hand');});
test('fixture ascension payment immediately releases its guard link',()=>{const g=eng();fly(g);put(g,'temple','location');put(g,'know','follower',{symbols:['知識'],entry:'action'});g.attachSupport('know','temple','guarding',1);put(g,'med','location',{symbols:['醫藥']});g.play('fly',{payments:[p('know','知識'),p('med','醫藥')]});assert.equal(g.actions,0);assert.equal(g.card('know').zone,'exile');assert.equal(g.card('know').guarding,undefined);assert.equal(g.card('med').zone,'exile');assert.equal(g.card('temple').zone,'field');assert.equal(g.card('fly').zone,'field');});
test('one-card end draw takes the last card without immediate loss',()=>{const g=eng();const [id]=draw(g,1);g.startEnd();g.finishEnd();assert.equal(g.turn,1);assert.equal(g.card(id).zone,'hand');assert.equal(g.list(0,'deck').length,0);assert.equal(g.result,null);assert.equal(last(g,'draw-shortfall').drawn,1);});
})({...core,assert,test,manifest});
