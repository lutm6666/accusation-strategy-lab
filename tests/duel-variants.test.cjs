'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {replay,variantDeck}=require('../duel/match.cjs');
const pilot=require('../duel/ritual-policy.cjs');
const {summarize}=require('../duel/compare-variants.cjs');
const swaps=[['fox05','fox15'],['fox11','fox09']];
test('variant stays 24 unique cards, 12 White Fox + 8 Crow + same four fixed cards',()=>{
  const ids=variantDeck(swaps).map(c=>c.id);
  assert.equal(new Set(ids).size,24);
  assert.deepEqual(ids.slice(0,4),['fox01','fox02','fox03','fox04']);
  assert.equal(ids.slice(4,16).filter(id=>id.startsWith('fox')).length,12);
  assert.deepEqual(ids.slice(16),variantDeck([]).slice(16).map(c=>c.id));
  assert.ok(swaps.every(([out,inc])=>!ids.includes(out)&&ids.includes(inc)));
});
test('variant rejects crossed factions, fixed cards, duplicate incoming and duplicate slot',()=>{
  for (const input of [[['fox05','cro07']],[['fox01','fox15']],[['fox05','fox02']],[['fox05','fox06']],
      [['fox05','fox15'],['fox11','fox15']],[['fox05','fox15'],['fox05','fox09']]]) assert.throws(()=>variantDeck(input));
});
test('variant alternate pilot both seats deterministic with audited traces',()=>{
  for(const customFirst of [false,true]){
    const g=replay(1756,customFirst,{swaps,pilot,withTrace:true});
    assert.notEqual(g.outcome,'unresolved');
    assert.equal(g.traceSha256,replay(1756,customFirst,{swaps,pilot}).traceSha256);
    const customSeat=Number(!customFirst);
    assert.ok(g.trace.some(e=>e.id===customSeat+':fox15'||e.id===customSeat+':fox09'));
    assert.ok(!g.trace.some(e=>e.id===customSeat+':fox05'||e.id===customSeat+':fox11'));
  }
});
test('paired stats do not turn stops into losses or wins',()=>{
  const row=(seed,outcome)=>({seed,customFirst:true,outcome,reason:outcome==='unresolved'?{code:'unsupported_rule'}:'ritual-count'});
  const a=new Map([[1,row(1,'custom_win')],[2,row(2,'original_win')],[3,row(3,'unresolved')]]);
  const b=new Map([[1,row(1,'unresolved')],[2,row(2,'custom_win')],[3,row(3,'original_win')]]);
  const r=summarize(a,b);
  assert.deepEqual([r.pairedValid,r.baselineWins,r.variantWins,r.gain,r.loss],[1,0,1,1,0]);
  assert.equal(r.baselineStops[0].seed,3);
  assert.equal(r.variantStops[0].seed,1);
});
