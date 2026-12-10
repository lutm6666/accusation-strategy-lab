'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const dir='data/card-rules';
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const groups=['asy','cen','cro','dor','exi','fox','kit','mot','vir'];
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
function loadRules(){
 const names=fs.readdirSync(path.join(root,dir)).filter(x=>/\.json$/i.test(x)).sort();
 const files=new Map(names.map(name=>{
  const raw=read(dir+'/'+name);
  assert.ok(raw.trim(),name+' must not be empty');
  assert.doesNotThrow(()=>JSON.parse(raw),name+' must be legal JSON');
  return [name,JSON.parse(raw)];
 }));
 return {names,files};
}
test('rule JSON manifest and all grouped files agree on filenames, counts, and identity',()=>{
 const {names,files}=loadRules(), index=files.get('index.json');
 assert.ok(object(index)&&Number.isInteger(index.schemaVersion));
 assert.deepEqual(names,[...groups.map(x=>x+'.json'),'index.json'].sort());
 assert.deepEqual(index.groups.map(g=>g.key).sort(),groups);
 const cards=[];
 for(const group of index.groups){
  const {key,count,faction}=group;
  assert.equal(group.path,dir+'/'+key+'.json');
  const rows=files.get(key+'.json');
  assert.ok(Array.isArray(rows)&&rows.length>0,group.path);
  assert.equal(rows.length,count,group.path);
  assert.equal(count,key==='exi'?21:24,group.path);
  for(const c of rows){
   assert.ok(object(c)&&new RegExp('^'+key+'[0-9]{2}$').test(c.id),JSON.stringify(c?.id));
   assert.equal(c.faction,faction,c.id);
   cards.push(c);
  }
 }
 assert.equal(new Set(cards.map(c=>c.id)).size,cards.length,'duplicate card ID');
 assert.equal(cards.length,index.coverage.total);
 assert.equal(cards.filter(c=>c.type==='儀式').length,index.coverage.ritual);
 assert.equal(cards.filter(c=>c.type==='教主').length,index.coverage.leader);
});
test('rule details fulfill the research and battle views, with a matching browser catalog',async()=>{
 const {files}=loadRules();
 const ctx=vm.createContext({});
 for(const f of ['data/catalog.js','data/effects.js'])vm.runInContext(read(f),ctx,{filename:f});
 const catalog=new Map(ctx.ACC_CARDS.map(c=>[c.id,c]));
 const cards=groups.flatMap(g=>files.get(g+'.json'));
 const ids=cards.map(c=>c.id).sort();
 assert.equal(ctx.ACC_CARDS.length,cards.length);
 assert.deepEqual([...catalog.keys()].sort(),ids);
 assert.deepEqual(Object.keys(ctx.ACC_EFFECTS).sort(),ids);
 const {format}=require('../play/card-effects.js');
 for(const c of cards){
  const base=catalog.get(c.id);
  for(const k of ['name','faction','type']){
   assert.ok(nonempty(c[k]),c.id+' '+k);
   assert.equal(c[k],base[k],c.id+' '+k);
  }
  assert.ok(['信徒','地點','儀式','教主','魔法'].includes(c.type),c.id+' card type');
  assert.ok(nonempty(ctx.ACC_EFFECTS[c.id]),c.id+' summary');
  assert.ok(Array.isArray(c.symbols)&&c.symbols.every(nonempty),c.id+' symbols');
  assert.deepEqual(c.symbols,[...base.symbols],c.id+' symbols');
  assert.equal(new URL(c.sourceUrl).origin,'https://accusation-card-tool.pages.dev',c.id+' sourceUrl');
  for(const k of ['volume','guard','calamity','stardust'])if(c[k]!==undefined)
   assert.ok(Number.isInteger(c[k])&&c[k]>=0,c.id+' '+k);
  if(c.type==='信徒')assert.ok(Number.isInteger(c.volume),c.id+' volume');
  if(c.type==='地點')assert.ok(nonempty(c.locationType)&&Number.isInteger(c.guard),c.id+' location');
  assert.ok(Array.isArray(c.notes)&&c.notes.every(nonempty),c.id+' notes');
  assert.ok(Array.isArray(c.rulings),c.id+' rulings');
  for(const q of c.rulings){
   assert.ok(nonempty(q.category)&&Array.isArray(q.questionIndexes)&&q.questionIndexes.every(Number.isInteger),c.id+' QA metadata');
   assert.equal(new URL(q.source).protocol,'https:',c.id+' QA source');
  }
  assert.ok(Array.isArray(c.effects),c.id+' effects');
  for(const e of c.effects){
   assert.ok(object(e)&&nonempty(e.id)&&nonempty(e.kind)&&nonempty(e.trigger),c.id+' effect');
   assert.ok(Array.isArray(e.operations)&&e.operations.every(object),e.id+' operations');
   assert.ok(e.conditions==null||Array.isArray(e.conditions)&&e.conditions.every(object),e.id+' conditions');
   if(e.kind==='stardust')assert.ok(object(e.activation)&&Number.isInteger(e.activation.amount),e.id+' activation');
  }
  assert.equal(format(c).sections.length,c.effects.length,c.id+' formatted effects');
 }
 const loaded=[];
 const browser=vm.createContext({document:{},fetch:async url=>{
  loaded.push(url);
  const data=files.get(path.basename(url));
  return {ok:Boolean(data),json:async()=>data};
 }});
 vm.runInContext(read('play/card-effects.js'),browser,{filename:'play/card-effects.js'});
 assert.equal(await browser.ACC_CARD_EFFECTS.ready,true,'browser hydration');
 assert.deepEqual(loaded.sort(),groups.map(g=>dir+'/'+g+'.json'));
});
