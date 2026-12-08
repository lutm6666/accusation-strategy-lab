'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Game}=require('../duel/state.cjs'),{catalogs,build,variants}=require('../duel/decks.cjs'),{replay,allCoverage}=require('../duel/match.cjs');
const handlers=Object.assign({},...['exiles','cinnabar','virus','kitchen','moth','asylum','gate','fox-fixed','fox-followers','fox-sites-spells','crow','crow-prebuilt'].map(s=>require('../duel/'+s+'.cjs')));
const byId=new Map(Object.values(catalogs).flat().map(c=>[c.id,c]));
const x=n=>'0:exi'+n,f=n=>'1:fox'+n,y=n=>'1:exi'+n,o=n=>'0:fox'+n;
const one=({options})=>options.slice(0,1),picked=id=>({options})=>options.includes(id)?[id]:[];
const ev=(g,n,id)=>g.trace.findLast(e=>e.name===n&&(!id||e.id===id));
const put=(g,z,...ids)=>ids.forEach(id=>g.move(id,z));
function fixture(ids,picks={},left='fox',right='fox',enemy=[]){
 function deck(faction,add){
  const fixed=catalogs[faction].slice(0,4),rest=catalogs[faction].slice(4);
  return [...fixed,...add.map(id=>byId.get(id)),...rest.filter(c=>!add.includes(c.id)).slice(0,20-add.length)];
 }
 const g=new Game({decks:[deck(left,ids),deck(right,enemy)],handlers,shuffle:a=>a,random:()=>0,choose:r=>picks[r.label]?picks[r.label](r):r.options.slice(0,r.min)});
 g.mulligan(0);g.mulligan(1);
 for(const c of g.cardsIn(null,'hand',c=>c.type!=='ritual'))g.move(c.id,'deck');
 return g;
}
test('exi01 draws then discards even the drawn card, but not when draw cannot happen',()=>{
 const g=fixture(['exi01']);put(g,'field',x('01'));g.triggerChant(x('01'));assert.ok(ev(g,'draw').seq<ev(g,'discard').seq);
 const h=fixture(['exi01']);put(h,'field',x('01'));put(h,'discard',...h.cardsIn(0,'deck').map(c=>c.id));h.triggerChant(x('01'));
 assert.ok(ev(h,'draw-empty'));assert.equal(ev(h,'discard'),undefined);
});
test('exi02 destroys own follower in accusation before entering sinful',()=>{
 const g=fixture(['exi02'],{accuse:picked(x('02'))});put(g,'hand',x('02'));put(g,'field',o('05'),f('05'));g.turn=1;
 g.resolveCountered('chant',f('05'),()=>true,2);
 assert.equal(g.card(o('05')).zone,'discard');assert.equal(g.card(x('02')).sin,true);
 assert.ok(ev(g,'destroy',o('05')).seq<ev(g,'enter',x('02')).seq);
});
test('exi03 black tails both reduce either ritual, can reach negative doom, not other effects',()=>{
 const g=fixture(['exi03'],{},'fox','fox',['exi03']);
 put(g,'field',x('03'),y('03'),o('02'),f('02'));
 g.mod(0,'ritualCalamity',-2);assert.equal(g.calamity(o('02')),g.card(o('02')).calamity-4);
 assert.equal(g.calamity(f('02')),g.card(f('02')).calamity-2);assert.equal(g.calamity(o('22')),g.card(o('22')).calamity);
});
test('exi04 excludes Woodland guard and FAQ removes Swamp Witch when a different guard converts it',()=>{
 const g=fixture(['exi04','mot13']);put(g,'field',x('04'),'0:mot13',o('16'),o('18'));
 assert.equal(g.mayGuard(x('04'),o('18')),false);
 assert.throws(()=>g.guardTo(x('04'),o('18'),3),/Invalid guard/);
 g.guardTo(x('04'),o('16'),3);g.guardTo('0:mot13',o('16'),3);
 assert.equal(g.card(o('16')).locationType,'荒野');assert.equal(g.card(x('04')).guardTarget,null);assert.equal(g.card(x('04')).sin,false);
 assert.ok(ev(g,'unguard',x('04')));g.invariant();
});
test('exi05 optionally sacrifices a ritual from hand or discard to an own field ritual',()=>{
 const g=fixture(['exi05'],{'exile-optional-sacrifice':picked(o('03'))});put(g,'field',x('05'),o('02'));put(g,'discard',o('03'));
 g.triggerChant(x('05'));assert.equal(g.card(o('03')).sacrificedTo,o('02'));assert.equal(g.card(o('04')).zone,'hand');
});
test('exi06 exiles before accusation entry and independently when made sinful',()=>{
 const g=fixture(['exi06'],{accuse:picked(x('06'))});put(g,'hand',x('06'));put(g,'field',f('05'));g.turn=1;
 const r=g.resolveCountered('chant',f('05'),()=>true,5);
 assert.equal(r.cancelled,true);assert.equal(g.card(x('06')).zone,'exile');assert.equal(ev(g,'enter',x('06')),undefined);
 const h=fixture(['exi06']);put(h,'field',x('06'));h.sin(x('06'));assert.equal(h.card(x('06')).zone,'exile');
});
test('exi07 blank resolves after dust lock and uses printed rather than boosted doom',()=>{
 const g=fixture(['exi07','exi17']);put(g,'field',x('07'),o('05'),o('06'),o('08'));g.sin(o('08'));put(g,'hand',x('17'));
 g.mod(0,'spellCalamity',4);g.play(x('17'));
 assert.equal(ev(g,'stardust-lock',x('17')).met,true);assert.equal(ev(g,'stardust-lock',x('17')).dust,3);
 assert.equal(ev(g,'execute',x('17')).doom,6);assert.equal(g.card(x('07')).zone,'hand');assert.equal(g.card(o('08')).sin,false);
 assert.ok(ev(g,'stardust-lock',x('17')).seq<ev(g,'zone',x('07')).seq);
});
test('exi08 exiles eligible sinful follower with modified voice three or higher',()=>{
 const g=fixture(['exi08']);put(g,'field',x('08'),f('05'),f('06'));g.sin(f('05'));g.sin(f('06'));
 g.mod(f('05'),'voice',2-g.voice(f('05')));g.mod(f('06'),'voice',3-g.voice(f('06')));g.triggerChant(x('08'));
 assert.equal(g.card(f('06')).zone,'exile');assert.equal(g.card(f('05')).zone,'field');
});
test('exi09 can pick up to two own discarded spells and then exiles up to the matching count as far as possible',()=>{
 const g=fixture(['exi09'],{'exile-up-to-two-own-spells':({options})=>options.slice(0,2)});
 put(g,'field',x('09'));put(g,'discard',o('21'),o('22'),o('05'),f('05'));
 g.triggerChant(x('09'));assert.equal(g.card(o('21')).zone,'exile');assert.equal(g.card(o('22')).zone,'exile');
 assert.equal(g.card(f('05')).zone,'exile');assert.equal(g.card(o('05')).zone,'discard');
});
test('exi10 counts own discarded rituals, not rival or field rituals, for spell doom only',()=>{
 const g=fixture(['exi10']);put(g,'field',x('10'));put(g,'discard',o('02'),o('03'),f('02'));
 assert.equal(g.calamity(o('22')),g.card(o('22')).calamity+2);assert.equal(g.calamity(o('05')),g.card(o('05')).calamity??0);
});
test('exi11 with two stations, current player screen is consumed before accusation-effect condition',()=>{
 const g=fixture(['exi11'],{accuse:picked('1:vir06')},'fox','fox',['exi11','vir06']);
 put(g,'field',x('11'),y('11'),o('05'));put(g,'hand','1:vir06');
 g.resolveCountered('chant',o('05'),()=>true,2);
 assert.equal(g.card(x('11')).zone,'plot');assert.equal(g.card(y('11')).zone,'field');
 assert.equal(g.card('1:vir06').sin,true);assert.equal(ev(g,'accusation-effect-nullified','1:vir06').by,x('11'));
});
test('exi11 does not suppress the counter itself and is not used for a follower with no accused effect',()=>{
 const g=fixture(['exi11'],{accuse:picked(f('09'))});put(g,'field',x('11'),o('05'));put(g,'hand',f('09'));
 assert.equal(g.resolveCountered('chant',o('05'),()=>true,0).cancelled,true);assert.equal(g.card(x('11')).zone,'field');
});
test('exi12 adds ritual doom only with two Courtyards and own scored ritual',()=>{
 const g=fixture(['exi12','cen19']);put(g,'field',x('12'),'0:cen19',o('02'),o('03'));
 assert.equal(g.calamity(o('02')),g.card(o('02')).calamity);g.complete(o('03'));
 assert.equal(g.calamity(o('02')),g.card(o('02')).calamity+1);
 g.destroy('0:cen19');assert.equal(g.calamity(o('02')),g.card(o('02')).calamity);
});
test('exi13 computes each full seven after discard and clears at turn end',()=>{
 const g=fixture(['exi13']);put(g,'field',x('13'),o('02'));put(g,'hand',o('05'));
 put(g,'discard',...['06','07','08','09','10','11'].map(o));
 g.locationAction(x('13'));assert.equal(g.calamity(o('02')),g.card(o('02')).calamity+1);
 g.end();assert.equal(g.calamity(o('02')),g.card(o('02')).calamity);
});
test('exi14 snapshots discarded woodlands, destroys eligible enemy cards then exiles woods and breaks cemetery',()=>{
 const g=fixture(['exi14','vir16']);put(g,'field',x('14'),f('05'),f('17'));put(g,'discard',o('18'),'0:vir16');
 g.locationAction(x('14'));
 assert.equal(g.card(f('05')).zone,'discard');assert.equal(g.card(f('17')).zone,'discard');
 assert.equal(g.card(o('18')).zone,'exile');assert.equal(g.card('0:vir16').zone,'exile');assert.equal(g.card(x('14')).zone,'discard');
});
test('exi15 can clear either side; starred sacrifice is only own non-sinful then increases ritual doom',()=>{
 const g=fixture(['exi15'],{'exile-clear-sin':picked(f('05')),'exile-potion-sacrifice':picked(o('05'))});
 put(g,'field',o('02'),o('05'),o('06'),o('08'),f('05'));g.sin(f('05'));put(g,'hand',x('15'));
 g.play(x('15'));assert.equal(g.card(f('05')).sin,false);assert.equal(g.card(o('05')).sacrificedTo,o('02'));
 assert.equal(g.calamity(o('02')),g.card(o('02')).calamity+1);
});
test('exi16 search is revealed and shuffled; starred branch places a location without a normal extra action',()=>{
 const g=fixture(['exi16'],{'exile-search':picked(o('18')),'exile-place-location':picked(o('18'))});
 put(g,'field',o('05'),o('06'));put(g,'hand',x('16'));g.play(x('16'));
 assert.equal(ev(g,'search-reveal',o('18')).source,'deck');assert.equal(g.card(o('18')).zone,'field');assert.equal(g.actions,0);
});
test('exi17 starred calamity counts Libraries and its basic adds two only after actual exile',()=>{
 const g=fixture(['exi17','exi10']);put(g,'field',x('10'),o('02'),o('05'),o('06'),o('08'));put(g,'hand',x('17'));put(g,'discard',o('03'));
 g.play(x('17'));assert.equal(ev(g,'execute',x('17')).doom,4);assert.equal(g.card(o('03')).zone,'exile');
 assert.equal(g.calamity(o('02')),g.card(o('02')).calamity+2);
});
test('exi18 can attach to opposing leader and removes both passive and quick abilities; stars count own Exile followers',()=>{
 const g=fixture(['exi18','exi01','exi05']);put(g,'field',x('01'),x('05'),o('05'),o('06'),f('01'),f('02'));put(g,'hand',x('18'));
 const before=g.calamity(f('02'));g.play(x('18'));
 assert.equal(ev(g,'execute',x('18')).doom,3);assert.equal(g.card(x('18')).attachedTo,f('01'));assert.equal(g.card(f('01')).zone,'field');
 assert.equal(g.calamity(f('02')),before-1);assert.equal(g.spec(f('01')).quick,undefined);g.invariant();
 g.destroy(x('18'));assert.equal(g.calamity(f('02')),before);
});
test('exi31 offering moves to plot when destroyed, then turns own follower sinful',()=>{
 const g=fixture(['exi31']);put(g,'field',x('31'),o('05'));assert.equal(g.condition(x('31'),'offering'),true);
 g.destroy(x('31'));assert.equal(g.card(x('31')).zone,'plot');assert.equal(g.card(o('05')).sin,true);
 assert.ok(ev(g,'zone',x('31')).seq<ev(g,'sin',o('05')).seq);
});
test('exi32 reveals own hand on accusation and opposing hand only on own-turn destruction',()=>{
 const g=fixture(['exi32'],{accuse:picked(x('32'))});g.turn=1;put(g,'field',f('05'));put(g,'hand',x('32'));
 g.resolveCountered('chant',f('05'),()=>true,1);assert.equal(ev(g,'hand-reveal',x('32')).owner,0);
 const h=fixture(['exi32']);put(h,'field',x('32'));put(h,'hand',f('05'));h.destroy(x('32'));
 assert.equal(ev(h,'hand-reveal',x('32')).owner,1);assert.ok(ev(h,'hand-reveal',x('32')).ids.includes(f('05')));
});
test('exi33 must attack alone and exiles sinful Holy War target before itself',()=>{
 const g=fixture(['exi33']);put(g,'field',x('33'),o('05'),f('05'));g.sin(f('05'));g.mod(f('05'),'voice',2-g.voice(f('05')));
 assert.throws(()=>g.attack(0,[x('33'),o('05')],f('05'),{holyWar:true}));
 g.attack(0,[x('33')],f('05'),{holyWar:true});assert.equal(g.card(f('05')).zone,'exile');assert.equal(g.card(x('33')).zone,'exile');
 assert.ok(ev(g,'exile',f('05')).seq<ev(g,'exile',x('33')).seq);
});
test('exi neutral pool is legal in either twelve/eight slot and no duplicate cross-slot or neutral leader faction is accepted',()=>{
 const source=['fox05','fox06','fox07','fox08','fox11','fox15','fox18','fox20','exi03','exi04','exi11','exi32'];
 const sub=['dor05','dor06','dor09','dor15','dor19','exi01','exi16','exi18'];
 assert.equal(build('fox','dor',source,sub).length,24);
 assert.throws(()=>build('fox','dor',source,[...sub.slice(0,7),'exi03']),/Repeated card/);
 assert.throws(()=>build('fox','exi',source,sub),/Unknown/);
 const union=new Set(['fox-exiles','cinnabar-exiles','kitchen-exiles'].flatMap(key=>variants[key].filter(c=>c.id.startsWith('exi')).map(c=>c.id)));
 assert.equal(union.size,21);
});
test('Exiles mixed decks replay deterministically against legal original opponents, in either seat',()=>{
 for(const first of [true,false]){
  const opts={challenger:'fox-exiles',opponent:'moth',withTrace:true};
  assert.deepEqual(replay(5100,first,opts),replay(5100,first,opts));
 }
});

test('all 213 printed IDs expose a source, registered hooks and an existing test destination',()=>{
 const fs=require('node:fs');const list=allCoverage();
 assert.equal(list.length,213);assert.equal(new Set(list.map(c=>c.id)).size,213);
 for(const c of list){assert.match(c.source,new RegExp('/card/'+c.id+'/'));assert.ok(fs.existsSync(c.test),c.test);}
});
test('Pharmaceutical Lab can play the suppressed-leader attachment from discard',()=>{
 const g=fixture(['exi18'],{'virus-cast':picked(x('18'))},'vir');
 put(g,'field','0:vir14','0:vir17',f('01'),f('02'));put(g,'discard',x('18'));g.locationAction('0:vir14');
 assert.equal(ev(g,'effect-play',x('18')).from,'discard');assert.equal(g.card(x('18')).attachedTo,f('01'));assert.equal(g.muted(f('01')),true);
});
