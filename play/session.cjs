'use strict';
const {Game,UnsupportedRule}=require('../duel/state.cjs');
const handlers=require('../duel/handlers.cjs');
const {seeded}=require('../duel/seed.cjs');
const {catalogs,variants,build}=require('../duel/decks.cjs');
const basic=require('../duel/policy.cjs'),resource=require('../duel/replication-policy.cjs');
const tabletop=require('../duel/tabletop-policy.cjs');
const tabletop2=require('../duel/tabletop-purpose-policy.cjs');
const tabletop3=require('../duel/tabletop-combo-policy.cjs');
const tabletop4=require('../duel/tabletop-tactics-policy.cjs');
const policies=Object.freeze({basic,resource,tabletop,tabletop2,tabletop3,tabletop4});
const factions=Object.freeze(Object.fromEntries(Object.keys(catalogs).filter(k=>k!=='exi').map(k=>[k,catalogs[k][0].faction])));
const curated={
 'grid-dor-cen':'門教團＋紫靈山',
 'gate-cen-snow':'門教團＋紫靈山（千雪版）',
 'grid-vir-mot':'疫病中心＋逐光者',
 'asylum-moth':'瘋人院＋逐光者',
 'grid-fox-cro':'白狐神社＋鴉教團',
};
const symbols=[...new Set(Object.values(catalogs).flat().flatMap(c=>c.symbols))];
const own=(o,k)=>Object.hasOwn(o,k);
const limit=340;
class Waiting extends Error {constructor(prompt){super('Waiting for your decision');this.prompt=prompt;}}
function customDeck(x){
 if(!x||typeof x!=='object'||!own(factions,x.main)||!own(factions,x.sub))throw Error('請選擇不同的主要與附屬教團。');
 if(x.main===x.sub||!Array.isArray(x.mainIds)||!Array.isArray(x.subIds))throw Error('自訂牌組的格式不正確。');
 return build(x.main,x.sub,x.mainIds,x.subIds);
}
function chooseDeck(name,custom){
 if(own(factions,name))return catalogs[name];
 if(own(curated,name))return variants[name];
 if(name==='custom')return customDeck(custom);
 throw Error('找不到這副牌。');
}
const deckLabel=(name,custom)=>name==='custom'?factions[custom.main]+'＋'+factions[custom.sub]+'（自訂）':factions[name]??curated[name];
function raidOptions(g,seat=0){
 const out=[];
 if(g.attackLocked(seat)||g.actions<g.raidCost(seat))return out;
 for(const holyWar of [false,true]){
  const attackers=g.eligibleAttackers(seat,{holyWar}).map(id=>({id,voice:g.voice(id,'attack'),solo:g.condition(id,'soloRaid')}));
  if(!attackers.length)continue;
  for(const target of g.cardsIn(1-seat,'field',c=>g.attackTargetAllowed(seat,c.id,holyWar))){
   const required=(target.type==='follower'?g.voice(target.id,'normal'):g.guard(target.id))-g.raidBonus(seat);
   const voice=Math.max(attackers.reduce((n,x)=>n+(x.solo?0:x.voice),0),...attackers.filter(x=>x.solo).map(x=>x.voice));
   if(voice>=required)out.push({holyWar,target:target.id,required,attackers});
  }
 }
 return out;
}
function raidFrom(answer,plans){
 if(!answer||!Array.isArray(answer.ids)||!answer.ids.length||new Set(answer.ids).size!==answer.ids.length)return null;
 const plan=plans.find(x=>x.holyWar===answer.holyWar&&x.target===answer.target);
 if(!plan)return null;
 const selected=answer.ids.map(id=>plan.attackers.find(x=>x.id===id));
 if(selected.some(x=>!x)||selected.length>1&&selected.some(x=>x.solo)||selected.reduce((n,x)=>n+x.voice,0)<plan.required)return null;
 return {kind:'attack',id:undefined,ids:[...answer.ids],target:plan.target,holyWar:plan.holyWar};
}
function session(config,commands=[],{humanPilot=null,moveLimit=limit}={}){
 const {seed,player,opponent,custom,first,level}=config;
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||![0,1].includes(first)||!own(policies,level)||!Array.isArray(commands))
  throw Error('對局設定不正確。');
 if(opponent==='custom')throw Error('請選擇電腦的牌組。');
 const decks=[chooseDeck(player,custom),chooseDeck(opponent)];
 const randoms=[seeded(seed,0xe04a91),seeded(seed,0x429b21)];
 const random=s=>randoms[s]();
 const shuffle=(ids,s)=>{
  const xs=[...ids];for(let i=xs.length-1;i>0;i--){const j=Math.floor(random(s)*(i+1));[xs[i],xs[j]]=[xs[j],xs[i]];}return xs;
 };
 const cpu=policies[level];
 let cursor=0,g,paused=null,stopped=null,actionsTaken=0;
 const keyOf=(prompt,game)=>JSON.stringify([prompt.kind,game.turnNumber,game.trace.length,prompt.label??null,prompt.source??null]);
 function ask(game,prompt){
  prompt.key=keyOf(prompt,game);
  if(cursor===commands.length)throw new Waiting(prompt);
  const cmd=commands[cursor++];
  if(!cmd||cmd.key!==prompt.key)throw Error('這個選擇已失效，請重新開局。');
  if(prompt.kind==='action'){
   if(cmd.answer?.kind==='attack'){
    const result=raidFrom(cmd.answer,prompt.raids);if(!result)throw Error('不合法的襲擊隊伍。');return result;
   }
   if(!Number.isInteger(cmd.answer)||!prompt.options[cmd.answer])throw Error('不合法的行動。');
   return prompt.options[cmd.answer];
  }
  if(!Array.isArray(cmd.answer)||new Set(cmd.answer).size!==cmd.answer.length||cmd.answer.length<prompt.min||
    cmd.answer.length>prompt.max||cmd.answer.some(id=>!prompt.options.includes(id)))throw Error('不合法的卡牌選擇。');
  return cmd.answer;
 }
 function chooser(input){
  if(input.seat===1)return cpu.pick(input);
  if(humanPilot)return humanPilot.pick(input);
  const {game,seat,label,options,min,max}=input;
  if(min===1&&max===1&&options.length===1)return options;
  const source=game.counterSource??[...game.stack].reverse().find(x=>x.id||x.action?.id||x.action?.ritual);
  return ask(game,{kind:'choice',seat,label,options,min,max,
   source:typeof source==='string'?source:source?.id??source?.action?.id??source?.action?.ritual??null,
   window:label==='accuse'?game.trace.findLast(e=>e.name==='counter-window'):null});
 }
 try{
  g=new Game({decks,handlers,choose:chooser,shuffle,random,first});
  for(const seat of [first,1-first]){
   let ids;
   if(seat===1||humanPilot)ids=(seat===1?cpu:humanPilot).openingMulligan(g,seat);
   else {
    const options=g.cardsIn(seat,'hand').map(c=>c.id);
    ids=ask(g,{kind:'mulligan',seat,label:'mulligan',options,min:0,max:options.length});
   }
   g.mulligan(seat,ids);
  }
  let halfTurn=0,played=new Map();
  for(;actionsTaken<moveLimit&&!g.result;actionsTaken++){
   if(halfTurn!==g.turnNumber){halfTurn=g.turnNumber;played=new Map();}
   const seat=g.turn,legal=g.legalActions(seat);
   const next=seat===1||humanPilot?(seat===1?cpu:humanPilot).selectAction(g,seat,legal,played):
    ask(g,{kind:'action',seat,label:'action',raids:raidOptions(g),
     options:legal.some(a=>a.kind==='end'&&!a.ritual)?legal:[...legal,{kind:'end'}]});
   if(next.id)played.set(next.id,(played.get(next.id)??0)+1);
   g.act(next);
  }
  if(!g.result)stopped={kind:'limit',message:'到達行動安全上限。這局不計勝負。'};
  if(cursor!==commands.length)throw Error('對局紀錄含多餘的操作。');
 }catch(e){
  if(e instanceof Waiting)paused=e.prompt;
  else if(e instanceof UnsupportedRule)stopped={kind:'rule',message:e.message,context:e.context};
  else throw e;
 }
 return {game:g,prompt:paused,stopped,actionsTaken,labels:[deckLabel(player,custom),deckLabel(opponent)]};
}
module.exports={session,factions,curated,symbols,customDeck,raidFrom,raidOptions};
