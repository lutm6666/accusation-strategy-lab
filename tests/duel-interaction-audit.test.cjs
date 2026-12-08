'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {marks}=require('../tools/audit-duel-interactions.cjs');
const {variants}=require('../duel/decks.cjs');
const clip=trace=>({trace,outcome:'custom_win'});
test('interaction audit uses the matched rescue transfer, not any unlink in the same game',()=>{
 const source=require('../review/control-support/seizure-4802.json');
 assert.ok(marks(source).has('rescue-deconstruction'));
 const index=source.trace.findIndex(e=>e.name==='stardust-extra'&&e.id.endsWith(':vir23'));
 assert.ok(index>=0);
 const trace=source.trace.map((e,i)=>i===index+3?{...e,owner:e.fromOwner}:e);
 assert.ok(!marks({...source,trace}).has('rescue-deconstruction'));
});
test('interaction audit does not count a canceled recast, or a short draw without recovery',()=>{
 const id='0:vir19',source='0:vir14',opened={name:'effect-play',id,source,from:'discard'},attached={name:'attach',id,target:'1:fox05'};
 assert.ok(marks(clip([opened,attached])).has('factory-recast-discard'));
 assert.ok(!marks(clip([opened,{name:'zone',id,from:'limbo',to:'discard'},attached])).has('factory-recast-discard'));
 assert.ok(!marks(clip([{name:'draw-shortfall'},{name:'stardust-extra',id:'0:dor23',baseSucceeded:false}])).has('organize-shortfall-with-stardust'));
});
test('Gate/Virus comparison changes exactly one legal secondary slot',()=>{
 const [factory,library]=['gate-virus','gate-virus-library'].map(k=>variants[k].map(c=>c.id));
 assert.deepEqual(factory.filter(id=>!library.includes(id)),['vir14']);
 assert.deepEqual(library.filter(id=>!factory.includes(id)),['vir13']);
 assert.equal(new Set(factory).size,24);
 assert.equal(new Set(library).size,24);
});
