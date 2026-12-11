'use strict';
// Two runs per exact deal: a control and a candidate. Both prior seats
// alternate going first on the same seeds. These are not human win rates.
const {session,factions}=require('../play/session.cjs');
const old=require('../duel/tabletop-combo-policy.cjs');
const candidate=require('../duel/tabletop-tactics-policy.cjs');
const start=Number(process.argv[2]??38410),count=Number(process.argv[3]??32);
const custom=process.argv.includes('--curated');
if(!Number.isInteger(start)||start<0||!Number.isInteger(count)||count<1||start+count>0xffffffff)
 throw Error('Usage: node tools/check-tabletop4.cjs [first seed] [number of seeds] [--curated]');
const factionIds=Object.keys(factions);
const names=custom?['grid-fox-cro','asylum-moth','grid-dor-cen','grid-vir-mot']:factionIds;
const template=()=>({wins:0,losses:0,stops:0,attempts:0,completed:0});
const report={seedStart:start,seedLast:start+count-1,group:custom?'curated':'prebuilt',byDeck:{},comparison:{gains:0,losses:0,unchanged:0,incomplete:0}};
for(const [i,player] of names.entries()){
 const d=report.byDeck[player]={baseline:template(),candidate:template()};
 for(let n=0;n<count;n++)for(const first of [0,1]){
  const opponent=factionIds[(i+n)%factionIds.length], cfg={player,opponent,seed:start+n,first,level:'tabletop3'};
  const wins=[];
  for(const [name,pilot] of [['baseline',old],['candidate',candidate]]){
   const r=session(cfg,[],{humanPilot:pilot});
   const s=d[name];
   if(!r.game?.result||r.stopped){s.stops++;wins.push(null);continue;}
   const w=r.game.result.winner===0;
   s[w?'wins':'losses']++;wins.push(w);
   s.attempts+=r.game.trace.filter(e=>e.name==='execute'&&e.kind==='ritual'&&e.id.startsWith('0:')).length;
   s.completed+=r.game.trace.filter(e=>e.name==='ritual-complete'&&e.owner===0).length;
  }
  const [a,b]=wins;
  report.comparison[a===null||b===null?'incomplete':a===b?'unchanged':b?'gains':'losses']++;
 }
}
console.log(JSON.stringify(report,null,2));
