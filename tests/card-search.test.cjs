'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
const {build}=require('../tools/build-card-index.cjs');
const box=vm.createContext({document:{querySelector:()=>null,querySelectorAll:()=>[]},URLSearchParams,location:{search:''}});
for(const f of ['data/catalog.js','data/effects.js','strategy.js','data/card-index.js','data/faction-guides.js','app.js','card-search.js'])vm.runInContext(read(f),box);
const {matches,related}=vm.runInContext('cardSearch',box), cards=box.ACC_CARDS, index=box.ACC_CARD_INDEX;
const card=id=>cards.find(c=>c.id===id), found=s=>Array.from(cards.filter(c=>matches(c,s)),c=>c.id), ids=list=>Array.from(list,c=>c.id);
test('card index is generated from the rule data and covers every card',()=>{
 assert.equal(read('data/card-index.js'),build());
 assert.deepEqual(Object.keys(index).sort(),Array.from(cards,c=>c.id).sort());
});
test('ability tags describe what a card has, not what it merely mentions',()=>{
 const has=(id,tag)=>index[id].tags.includes(tag);
 assert.ok(has('exi04','駐守')&&has('cen16','除外')&&has('dor06','解構')&&has('cen15','飛升')&&has('cro05','詠頌'));
 assert.ok(!has('dor13','解構')&&!has('dor10','解構')&&!has('fox15','駐守')&&!has('kit20','破壞')&&!has('cen20','飛升')&&!has('cro18','詠頌'));
 assert.deepEqual([...index.exi04.places],[]);
});
test('filters combine by narrowing and empty filters keep all cards',()=>{
 assert.equal(found({}).length,213);
 const know=found({sym:['知識']}), both=found({sym:['知識','夜幕']});
 assert.ok(both.length&&both.length<know.length&&both.every(id=>know.includes(id)));
 for(const id of found({sym:['知識'],tag:['解構'],type:'信徒',vol:'3'})){const c=card(id);assert.ok(c.symbols.includes('知識')&&c.volume>=3&&index[id].tags.includes('解構'));}
 assert.ok(found({sym:['知識'],tag:['解構'],type:'信徒',vol:'3'}).includes('dor05'));
 assert.ok(found({vol:'1'}).every(id=>card(id).type==='信徒'));
 assert.ok(!found({cal:'1'}).includes('dor15'));
 assert.deepEqual(found({q:'dor06'}),['dor06']);
 assert.ok(found({q:'飛升'}).includes('cen16'));
});
test('related cards stay in the faction and follow symbols, places and guide text',()=>{
 for(const c of cards){const r=related(c);for(const m of [...r.guide,...r.helpers,...r.helps]){assert.equal(m.faction,c.faction);assert.notEqual(m.id,c.id);}}
 const talk=related(card('dor02'));
 assert.ok(talk.helpers.length>=5&&talk.helpers.every(c=>c.symbols.includes('知識')));
 assert.ok(ids(talk.guide).includes('dor06'));
 assert.ok(ids(related(card('dor05')).helps).includes('dor02'));
 assert.ok(ids(related(card('dor16')).helps).includes('dor04'),'圖書館 is needed by 門之創造');
 const exile=related(card('exi01'));assert.equal(exile.helpers.length+exile.helps.length,0);
});
test('related cards separate what a card needs from what it creates or compares against',()=>{
 const needs=id=>[...index[id].needs,...index[id].places], helpers=id=>related(card(id)).helpers;
 assert.ok(helpers('cro04').length&&helpers('cro04').every(c=>c.type==='信徒'&&c.symbols.includes('夜幕')),'無聲奉獻 counts followers only');
 assert.ok(!ids(related(card('cro01')).helps).includes('cro04'));
 for(const id of ['mot13','vir21'])assert.ok(!needs(id).includes('荒野'),id+' turns its target into 荒野');
 assert.ok(!ids(related(card('vir16')).helps).includes('vir21'));
 for(const [id,place] of [['mot14','荒野'],['kit16','墓園']]){
  const want=ids(cards.filter(c=>c.faction===card(id).faction&&c.locationType===place));
  assert.ok(want.length&&want.every(x=>ids(helpers(id)).includes(x)),id);
 }
 assert.deepEqual(needs('asy06'),['煉金']);
 assert.ok(helpers('asy06').length&&helpers('asy06').every(c=>c.symbols.includes('煉金')));
 for(const id of ['cen10','cen13','cen14','cen15','cen16'])assert.ok(helpers(id).length&&helpers(id).every(c=>c.type!=='教主'),id+' cannot use the leader');
 assert.ok(ids(helpers('cen20')).includes('cen01'),'plain symbol counts still include the leader');
});
test('card page loads its index before the search script and keeps old links working',()=>{
 const html=read('cards.html'), at=n=>{const i=html.indexOf(n);assert.ok(i>0,n);return i;};
 assert.ok(at('src="data/card-index.js')<at('src="card-search.js')&&at('src="app.js')<at('src="card-search.js'));
 for(const id of ['search','faction-filter','type-filter','place-filter','volume-filter','calamity-filter','symbol-chips','tag-chips','card-count','card-list','card-more','card-dialog','filter-clear','more-filters'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.ok(read('app.js').includes("query.set('q',id)"));
});
