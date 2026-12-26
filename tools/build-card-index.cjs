'use strict';
// 由 data/card-rules 產生查卡用的「關鍵能力、需要的符號與地點、裁定數」。
// node tools/build-card-index.cjs          重新產生 data/card-index.js
// node tools/build-card-index.cjs --check  只核對，不寫檔
const fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..'), out=path.join(root,'data/card-index.js');
const SYMBOLS=['夜幕','知識','凋零','禁忌','野性','自然','煉金','醫藥','灰燼'];
const PLACES=['橋','聖地','墓園','圖書館','荒野','庭院'];
const KEYWORDS=['駐守','解構','聖戰','供品'];
const OPS={
 飛升:['require_flight_symbols'],附著:['attach','attach_spell'],獻祭:['sacrifice'],抽牌:['draw'],
 破壞:['destroy','destroy_all'],除外:['exile','replace_attack_result'],搜尋:['search','search_and_place'],
 奪取控制:['gain_control','take_control'],解除罪惡:['remove_sin','clear_sinful','remove_sinful_state'],
};
// 觸發時機寫在 trigger 名稱裡，沒有另外的地點欄位。
const TRIGGER_PLACES={own_wilderness_location_destroyed:'荒野',own_graveyard_location_leaves_board:'墓園'};
// 效果做完才變成的地點，是結果不是需要。
const RESULT_OPS=['replace_location_type','replace_card_type'];
const NON_LEADER=['儀式','信徒','地點'];
const TAGS=['詠頌',...KEYWORDS,...Object.keys(OPS)];
function describe(card){
 const tags=new Set(), needs=new Set(), places=new Set();
 let from=null; // 符號只能由哪些類型的牌提供；null＝不限
 const walk=(node,key)=>{
  if(Array.isArray(node))return node.forEach(n=>walk(n,key));
  if(node===null||typeof node!=='object'){
   if(key==='symbol'&&SYMBOLS.includes(node))needs.add(node);
   if(/^location_?type$/i.test(key)&&PLACES.includes(node))places.add(node);
   return;
  }
  for(const [tag,ops] of Object.entries(OPS))if(ops.includes(node.op))tags.add(tag);
  if(node.op==='prohibit_guard_location_type')return; // 「不能駐守荒野」不是需要荒野
  if(RESULT_OPS.includes(node.op))return;
  if(node.op==='compare'){ // 「煉金多於醫藥」只需要煉金
   if(node.operator!=='>')throw new Error(card.id+' 出現未處理的比較：'+node.operator);
   return walk(node.left,'left');
  }
  if(TRIGGER_PLACES[node.trigger])places.add(TRIGGER_PLACES[node.trigger]);
  if(node.symbol&&node.cardType)from=[node.cardType];
  if(node.op==='require_flight_symbols'||(node.where?.symbols&&/non_leader/.test(node.target)))from=NON_LEADER;
  // 只算自己有的或給予的關鍵字；「啟動場上信徒的解構」不算有解構。
  if(['keyword','apply_keyword','has_keyword','grant_keyword'].includes(node.op))for(const w of [node.keyword,node.name])if(KEYWORDS.includes(w))tags.add(w);
  if(node.op==='allow_guard')tags.add('駐守');
  for(const [k,v] of Object.entries(node)){if(SYMBOLS.includes(k))needs.add(k);walk(v,k);}
 };
 for(const e of card.effects){if(e.kind==='chant')tags.add('詠頌');walk(e,'');}
 const order=(list,set)=>list.filter(x=>set.has(x));
 return {tags:order(TAGS,tags),needs:order(SYMBOLS,needs),...(from&&{from}),places:order(PLACES,places),rulings:card.rulings?.length??0};
}
function build(){
 const rows=JSON.parse(fs.readFileSync(path.join(root,'data/card-rules/index.json'),'utf8')).groups
  .flatMap(g=>JSON.parse(fs.readFileSync(path.join(root,g.path),'utf8')).map(c=>[c.id,describe(c)]));
 return "'use strict';\n// 自動產生，請勿手改：node tools/build-card-index.cjs\nglobalThis.ACC_CARD_TAGS = "+JSON.stringify(TAGS)+";\nglobalThis.ACC_CARD_INDEX = {\n"
  +rows.map(([id,d])=>' '+id+':'+JSON.stringify(d)).join(',\n')+'\n};\n';
}
module.exports={build,describe,TAGS};
if(require.main===module){
 const text=build();
 if(process.argv.includes('--check')){
  if(fs.readFileSync(out,'utf8')!==text){console.error('data/card-index.js 不是最新，請重新產生。');process.exit(1);}
 }else fs.writeFileSync(out,text);
}
