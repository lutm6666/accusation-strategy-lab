'use strict';
// The authoritative replay never leaves the server. Only viewFor() is sent to players.
const {Game,UnsupportedRule}=require('../duel/state.cjs');
const handlers=require('../duel/handlers.cjs');
const {catalogs}=require('../duel/decks.cjs');
const {raidOptions,raidFrom,factions}=require('../play/session.cjs');
const ENGINE=1, LIMIT=340;
class Pause extends Error {constructor(prompt){super('Awaiting player');this.prompt=prompt;}}
class InvalidCommand extends Error {}
const agree=(ok)=>{if(!ok)throw new InvalidCommand('這不是目前可執行的操作。');};
async function replay(room,extra){
 const {randomKey,first,commands,decks}=room;
 // Replay with an AES-CTR stream private to this room, not the public demo's 32-bit seed.
 const key=await crypto.subtle.importKey('raw',Uint8Array.from(randomKey.match(/../g),x=>parseInt(x,16)),'AES-CTR',false,['encrypt']);
 const tapes=await Promise.all([0,1].map(seat=>{
  const counter=new Uint8Array(16);counter[0]=seat;
  return crypto.subtle.encrypt({name:'AES-CTR',counter,length:64},key,new Uint8Array(65536)).then(x=>new DataView(x));
 }));
 const offsets=[0,0];
 const random=s=>{
  if(offsets[s]>=tapes[s].byteLength)throw new UnsupportedRule('Private randomness limit');
  const x=tapes[s].getUint32(offsets[s]);offsets[s]+=4;return x/4294967296;
 };
 const shuffle=(ids,s)=>{
  const out=[...ids];
  for(let i=out.length-1;i>0;i--){const n=Math.floor(random(s)*(i+1));[out[i],out[n]]=[out[n],out[i]];}
  return out;
 };
 let game,prompt=null,stopped=null,i=0;
 const list=extra===undefined?commands:[...commands,extra];
 const choose=(p)=>{
  if(i===list.length)throw new Pause(p);
  const move=list[i++];
  agree(move&&move.seat===p.seat);
  const {answer}=move;
  if(p.kind==='action'){
   if(Number.isInteger(answer)){agree(!!p.options[answer]);return p.options[answer];}
   agree(answer&&Number.isInteger(answer.plan)&&Array.isArray(answer.attackers)&&answer.attackers.length<=24);
   const plan=p.raids[answer.plan];agree(!!plan);
   agree(answer.attackers.every(n=>Number.isInteger(n)&&!!plan.attackers[n]));
   const a=raidFrom({holyWar:plan.holyWar,target:plan.target,ids:answer.attackers.map(n=>plan.attackers[n].id)},p.raids);
   agree(a);return a;
  }
  agree(Array.isArray(answer)&&answer.length>=p.min&&answer.length<=p.max&&new Set(answer).size===answer.length&&
    answer.every(n=>Number.isInteger(n)&&n>=0&&n<p.options.length));
  return answer.map(n=>p.options[n]);
 };
 const pauseChoice=({seat,label,options,min,max,game:g})=>{
  if(options.length===1&&min===1&&max===1)return options;
  const source=g.counterSource??[...g.stack].reverse().find(x=>x.id)?.id;
  const window=label==='accuse'?g.trace.findLast(e=>e.name==='counter-window'):null;
  const sorted=options.every(id=>g.registry.get(id)?.zone==='deck')?[...options].sort():options;
  return choose({kind:'choice',seat,label,options:sorted,min,max,source,window});
 };
 try{
  game=new Game({decks:decks.map(d=>catalogs[d]),handlers,choose:pauseChoice,shuffle,random,first});
  for(const seat of [first,1-first]){
   const options=game.cardsIn(seat,'hand').map(c=>c.id);
   game.mulligan(seat,choose({kind:'mulligan',seat,label:'mulligan',options,min:0,max:options.length}));
  }
  for(let n=0;n<LIMIT&&!game.result;n++){
   const seat=game.turn,options=game.legalActions(seat).filter(a=>a.kind!=='attack');
   game.act(choose({kind:'action',seat,options,raids:raidOptions(game,seat)}));
   game.invariant();
  }
  if(!game.result)stopped={kind:'limit'};
 }catch(e){
  if(e instanceof Pause)prompt=e.prompt;
  else if(e instanceof UnsupportedRule)stopped={kind:'rule',source:e.context?.origin?.id??e.context?.id};
  else throw e;
 }
 agree(i===list.length);
 return {game,prompt,stopped};
}
const types={leader:'教主',follower:'信徒',location:'地點',ritual:'儀式',spell:'魔法'};
const actions={play:'打出',quick:'快速效果',location:'用地點',rebuild:'重構',end:'結束回合'};
const choices={mulligan:'開局調度（可不換牌）',accuse:'要控訴嗎？',guard:'選擇駐守目標',deconstruct:'選擇解構目標',
 'ending-discard':'回合結束棄牌','asylum-sleep-sin-order':'安眠藥：排列己方觸發順序',
 'chant-or-guard':'先詠頌還是駐守？','chant-or-deconstruct':'先詠頌還是解構？',
 'moth-deer-minimum':'夜鹿：從可進場的最低聲量信徒中選一名','cinnabar-snake-raid-mode':'選擇正常破壞或支付代價後改為除外'};
const words={normal:'正常破壞',exile:'除外',hand:'手牌',deck:'牌庫',plot:'陰謀區',discard:'棄牌區',
 self:'自己',enemy:'對手',chant:'詠頌',leader:'教主效果',guard:'駐守',deconstruct:'解構',draw:'抽牌',field:'場上',none:'不執行',base:'基本效果',alchemy:'依煉金結算',half:'破壞一半',one:'破壞一名',destroy:'破壞'};
const publicZones=new Set(['field','plot','discard','exile','score']);
const publicMoves=new Set(['play','counter-reveal','destroy','exile','guard','deconstruct','ritual-complete','attack','monastery-repeat','sin','clear-sin']);
const eventNames={play:'打出', 'counter-reveal':'控訴',destroy:'破壞',exile:'除外',guard:'駐守',deconstruct:'解構',
 'ritual-complete':'完成儀式',attack:'襲擊','monastery-repeat':'再次詠頌',sin:'轉為罪惡','clear-sin':'解除罪惡'};
function viewFor(room,seat,computed){
 const common={seat,expiresAt:room.expiresAt,revision:room.revision,labels:room.decks.map(d=>factions[d]??null)};
 if(room.decks.length<2)return {...common,status:'waiting'};
 if(room.engine!==ENGINE)return {...common,status:'stopped',stop:'對戰規則版本已更新，舊房間已停止。此局不判勝負。'};
 const {game:g,prompt,stopped}=computed;
 const by=id=>g.registry.get(id);
 // An opponent's hand, deck, plot and offerings have no identifier on this view.
 const face=c=>c&&(publicZones.has(c.zone)||c.owner===seat&&(['hand','sacrifice'].includes(c.zone)));
 const name=id=>face(by(id))?by(id).name:'未公開卡牌';
 const display=c=>({id:c.id,printedId:c.printedId,name:c.name,type:types[c.type],symbols:c.symbols,
  sin:c.sin,voice:c.type==='follower'?g.voice(c.id):null,printedVoice:c.volume??null,
  guardValue:c.type==='location'&&c.zone==='field'?g.guard(c.id):null,
  guard:face(by(c.guardTarget))?name(c.guardTarget):null,deconstruct:face(by(c.deconstructTarget))?name(c.deconstructTarget):null,
  attachment:face(by(c.attachedTo))?name(c.attachedTo):null});
 const revealed=(e)=>e?.name==='reveal-hand'&&(e.viewingSeat===seat||e.targetSeat===seat);
 const explicit=new Set(g.trace.filter(e=>revealed(e)&&e.turn===g.turnNumber).flatMap(e=>e.ids));
 const showOption=(id,p)=>{
  if(typeof id!=='string')return id===seat?'自己':'對手';
  const ids=id.split('+');
  if(ids.every(x=>by(x.split('@')[0])))return ids.map(x=>{
   const c=by(x.split('@')[0]);
   if(!face(c)&&!explicit.has(c.id)&&!(c.owner===seat&&c.zone==='deck'&&p.label.includes('search')))return '未公開卡牌';
   return c.name+(p.label==='accuse'?'（聲量 '+g.voice(c.id,'accuse')+'）':'');
  }).join('、');
  // Do not forward arbitrary raw engine strings (they may embed private ids).
  return words[id]??(/^[a-z]+(?:-[a-z]+){0,2}$/.test(id)?id:'選項');
 };
 const side=i=>Object.fromEntries(['deck','hand','field','plot','discard','exile','score','sacrifice'].map(z=>{
  const cs=g.cardsIn(i,z);return [z,{count:cs.length,cards:cs.filter(face).map(display)}];
 }));
 const visible=g.trace.filter(e=>publicMoves.has(e.name)||revealed(e)||['mulligan-reveal','search-reveal'].includes(e.name));
 const history=visible.slice(-14).map((e,i,tail)=>{
  if(revealed(e))return {turn:e.turn,text:'夜鹿公開手牌：'+e.ids.map(id=>by(id)?.name??'').join('、')};
  if(e.name==='mulligan-reveal')return {turn:e.turn,text:(e.seat===seat?'你':'對手')+'公開調度：'+(e.ids.map(id=>by(id)?.name??'').join('、')||'未換牌')};
  if(e.name==='search-reveal')return {turn:e.turn,text:(e.seat===seat?'你':'對手')+'公開搜尋結果：「'+by(e.id)?.name+'」'};
  const c=by(e.id??e.target);
  // Public play and accusations disclose the source even if it later returns to hand.
  const printed=(['play','counter-reveal','attack','destroy','exile','ritual-complete'].includes(e.name)?c?.name:
   face(c)?c.name:null);
  const publicCard=c&&['play','counter-reveal'].includes(e.name);
  return {turn:e.turn,text:(e.seat===seat?'你':'對手')+'：'+eventNames[e.name]+(printed?'「'+printed+'」':''),
   ...(publicCard?{preview:{serial:visible.length-tail.length+i,kind:e.name,printedId:c.printedId,name:c.name}}:{})};
 });
 const p=prompt&&prompt.seat===seat?prompt:null;
 let decision=null;
 if(p?.kind==='action')decision={kind:'action',options:p.options.map(a=>{
  const card=a.id??a.ritual;
  const payments=(a.payments??[]).map(x=>name(x.id)+'／'+x.symbol).join(' → ');
  return {text:(a.ritual?'執行儀式':actions[a.kind])+ (card?'「'+name(card)+'」':'')+(payments?'（飛升：'+payments+'）':''),
   card:face(by(card))?display(by(card)):null};
 }),raids:p.raids.map(r=>({text:(r.holyWar?'聖戰：':'襲擊：')+name(r.target)+'（需聲量 '+r.required+'）',
  required:r.required,attackers:r.attackers.map(a=>({text:name(a.id),voice:a.voice,solo:a.solo}))}))};
 else if(p)decision={kind:p.kind,label:choices[p.label]??(p.label.includes('order')?'安排結算順序':'選擇效果對象或方式'),
  order:p.label.includes('order')||p.min===p.max&&p.min>1,min:p.min,max:p.max,
  options:p.options.map(o=>({text:showOption(o,p),card:face(by(o))?display(by(o)):null})),
  source:p.window?.id?by(p.window.id)?.name??null:name(p.source),calamity:p.window?.doom??null};
 return {...common,status:stopped?'stopped':g.result?'finished':'active',turn:g.turnNumber,active:g.turn,
  phase:g.phase,actions:g.actions,pending:prompt?.seat??null,decision,sides:[side(0),side(1)],history,
  result:g.result?{winner:g.result.winner,reason:g.result.reason}:null,
  stop:stopped?(stopped.kind==='limit'?'本局已達安全上限，不判勝負。':
   '第 '+g.turnNumber+' 回合的裁定需要確認'+(stopped.source&&face(by(stopped.source))?'（'+name(stopped.source)+'）':'')+'，本局不判勝負。'):null};
}
module.exports={replay,viewFor,ENGINE,InvalidCommand,factions};
