'use strict';
(() => {
 const typeByName={信徒:'follower',地點:'location',魔法:'spell'};
 const zones={field:'場上',deck:'牌庫',discard:'棄牌區',exile:'除外區'};
 const links={fox01:'雪白尾',fox10:'祈願之子'};
 function metric(g,c,q){
  const self=c.owner,seat=q.owner==='all_players'?null:q.owner==='chosen_enemy'?1-self:self;
  const whose=q.owner==='all_players'?'雙方':q.owner==='chosen_enemy'?'對手':'己方';
  const inZone=()=>g.cardsIn(seat,q.zone);
  if(q.metric==='symbol_count')return {label:q.symbol,current:g.symbols(self,q.symbol)};
  if(q.metric==='distinct_symbol_count')return {label:'己方不同符號',current:new Set(inZone().flatMap(x=>x.symbols)).size};
  if(q.metric==='total_guard')return {label:'己方地點守護加總',current:inZone().filter(x=>x.type==='location').reduce((n,x)=>n+g.guard(x.id),0)};
  if(q.metric==='any_card_present'){
   if(!q.cardIds.every(id=>links[id]))return null;
   return {label:q.cardIds.map(id=>links[id]).join('或')+'留場',current:Number(inZone().some(x=>q.cardIds.includes(x.printedId))),required:1,operator:'gte'};
  }
  if(q.metric!=='card_count'||!Object.hasOwn(zones,q.zone)||q.cardType&&!typeByName[q.cardType])return null;
  if(q.state&&!['sinful','non_sinful','attached'].includes(q.state)||q.voice&&q.voice.operator!=='gte')return null;
  const pieces=inZone().filter(x=>
   (!q.cardType||x.type===typeByName[q.cardType])&&(!q.locationType||x.locationType===q.locationType)&&
   (q.state!=='sinful'||x.sin)&&(q.state!=='non_sinful'||!x.sin)&&(q.state!=='attached'||x.attachedTo)&&
   (!q.symbol||x.symbols.includes(q.symbol))&&(!q.voice||g.voice(x.id)>=q.voice.amount));
  const detail=q.locationType??((q.state==='attached'?'附著':q.state==='sinful'?'罪惡':q.state==='non_sinful'?'非罪惡':'')+
   (q.symbol??'')+(q.voice?'聲量至少 '+q.voice.amount+' 的':'')+(q.cardType??'牌'));
  return {label:whose+zones[q.zone]+detail,current:pieces.length};
 }
 function progress(g,c,conditions,prompt){
  if(!c||c.type!=='ritual'||c.zone!=='field'||g.result||g.stopped)return null;
  if(!Array.isArray(conditions)||!conditions.length)return null;
  const rows=[],needs={};
  for(const q of conditions){
   if(!['self','all_players','chosen_enemy'].includes(q.owner))return null;
   const m=metric(g,c,q);if(!m)return null;
   const required=m.required??q.amount,operator=m.operator??q.operator;
   if(!Number.isInteger(required)||!['gte','lte','eq'].includes(operator))return null;
   const gap=operator==='gte'?Math.max(required-m.current,0):operator==='lte'?Math.max(m.current-required,0):Math.abs(m.current-required);
   const symbol=q.metric==='symbol_count';
   if(symbol)needs[q.symbol]=required;
   rows.push({...m,required,operator,gap,symbol});
  }
  const raw=rows.filter(x=>x.symbol).reduce((n,x)=>n+x.gap,0);
  const remaining=raw?g.ritualDeficit(c.id,needs):0;
  const fit=remaining===0&&rows.every(x=>x.symbol||!x.gap);
  const locked=g.locked(c.owner,'ritual');
  const canEnd=prompt?.kind==='action'&&c.owner===0&&prompt.options.some(a=>a.kind==='end'&&a.ritual===c.id);
  let status;
  if(canEnd)status='條件已達成，可在結束回合時執行';
  else if(locked)status='這回合被效果禁止執行儀式';
  else if(!fit)status='條件尚未達成';
  else if(prompt?.kind!=='action')status='目前數值已達標，等效果結算後再確認';
  else if(c.owner!==g.turn)status='條件已達成，要等該玩家的回合結束';
  else status='目前數值已達標，但本次尚不能執行';
  return {rows,remaining,discount:raw-remaining,status,canEnd,fit};
 }
 function append(host,p){
  const make=(tag,s,cls)=>{const n=document.createElement(tag);if(s)n.textContent=s;if(cls)n.className=cls;return n;};
  const box=make('section',null,'table-ritual-progress');
  box.append(make('h4','即時儀式條件'),make('p',p.status,p.canEnd?'ritual-ready':''));
  const list=make('ul');
  for(const x of p.rows){
   const value=x.operator==='gte'?x.current+'／'+x.required:x.current+'（'+(x.operator==='lte'?'最多 ':'需要 ')+x.required+'）';
   const gap=!x.gap?' · 達標':x.symbol&&p.discount?' · 原缺 '+x.gap:x.current>x.required?' · 需再減 '+x.gap:' · 還差 '+x.gap;
   list.append(make('li',x.label+'：'+value+gap));
  }
  box.append(list);
  if(p.discount)box.append(make('p','減免已抵 '+p.discount+' 個符號；'+(p.remaining?'合計還差 '+p.remaining+' 個。':'符號需求已滿足。')));
  if(p.canEnd)box.append(make('p','執行仍可能被控訴，不等於已完成。'));
  host.append(box);
 }
 const api={progress,append};
 if(typeof module!=='undefined')module.exports=api;else globalThis.ACC_RITUAL_PROGRESS=api;
})();
