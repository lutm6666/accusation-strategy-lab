// Rebuild from the checked-in curated overlays and a locally downloaded source snapshot.
// Do not commit the upstream raw card corpus or compiled FAQ files.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import priority from '../research/priority.mjs';
import {pairs,curated,factionKeys} from '../research/pair-study.mjs';
const sourcePath=process.argv[2];
if(!sourcePath)throw Error('node tools/build-research.mjs PATH_TO_cards.json [PATH_TO_qa.js]');
const bytes=fs.readFileSync(sourcePath), upstream=JSON.parse(bytes), pub='https://accusation-card-tool.pages.dev/';
const root=new URL('../',import.meta.url);
const write=(file,v)=>fs.writeFileSync(new URL(file,root),JSON.stringify(v,null,2)+'\n');
const dataContext=vm.createContext({});
for(const f of ['data/catalog.js','strategy.js'])vm.runInContext(fs.readFileSync(new URL(f,root),'utf8'),dataContext);
const index=new Map(dataContext.ACC_CARDS.map(x=>[x.id,x])), map=new Map(upstream.map(x=>[x.id,x]));
const sha=crypto.createHash('sha256').update(bytes).digest('hex');
const expected='b7cdf05426abe88c9bb5eaa382b31be90324ae054ec833873bda1e5bd315fcd4';
if(sha!==expected)throw Error('上游資料已變更：先用審核流程校對內容差異再更新鎖定雜湊。');
const overlays={...priority};
for(const name of ['ordinary-one','ordinary-two','ordinary-three']){
 const raw=JSON.parse(fs.readFileSync(new URL('research/overlays/'+name+'.json',root),'utf8'));
 for(const [id,v] of Object.entries(raw)){if(overlays[id])throw Error('duplicate '+id);overlays[id]=v;}
}
const assert=(b,m)=>{if(!b)throw Error(m)};
const fields=['id','name','type','faction','source','calamity','volume','guard','stardust','locationType','symbols'];
assert(upstream.length===213&&map.size===213&&index.size===213&&Object.keys(overlays).length===213,'213 unique cards');
let qa=[];
if(process.argv[3]){
 const content=fs.readFileSync(process.argv[3],'utf8');
 // Compiled asset is untrusted; parse template-literal strings as data, never execute the bundle.
 const matches=[...content.matchAll(/category:`((?:\\.|[^`])*)`,questions:\[(.*?)\]\}/gs)];
 qa=matches.map((m)=>({category:m[1],questions:[...m[2].matchAll(/q:`((?:\\.|[^`])*)`,a:`((?:\\.|[^`])*)`/gs)].map(q=>({q:q[1],a:q[2]}))}));
 assert(qa.length===10&&qa.reduce((t,g)=>t+g.questions.length,0)===62,'unrecognized upstream QA bundle');
}
const group=Object.fromEntries([...factionKeys,'exi'].map(k=>[k,[]]));
const manualKeywordRules={聖戰:'holy_war',供品:'offering',飛升:'ascension'};
for(const c of upstream){
 const ref=index.get(c.id), overlay=overlays[c.id];
 assert(ref&&overlay&&c.effect.trim(),c.id+' missing source, index, or overlay');
 for(const k of fields)assert(JSON.stringify(c[k])===JSON.stringify(ref[k]),c.id+' field '+k);
 assert(Array.isArray(overlay.effects)&&overlay.effects.length===0===c.effect.includes('沒有任何效果'),'no-effect classification '+c.id);
 const notes=overlay.notes??[];
 const rulings=new Map();
 const addRuling=(raw)=>{
  const q=typeof raw==='string'?{category:raw}:raw;
  assert(typeof q?.category==='string'&&q.category.trim(),c.id+' invalid QA category');
  if(q.questionIndexes!==undefined) assert(Array.isArray(q.questionIndexes)&&q.questionIndexes.every(n=>Number.isInteger(n)&&n>0),c.id+' invalid QA question index');
  const group=qa.find(g=>g.category===q.category);
  if(qa.length) assert(group&&(q.questionIndexes??[]).every(n=>n<=group.questions.length),c.id+' unknown source QA question');
  const prev=rulings.get(q.category);
  rulings.set(q.category,{category:q.category,questionIndexes:[...new Set([...(prev?.questionIndexes??[]),...(q.questionIndexes??[])])].sort((a,b)=>a-b),source:pub+'#/qa/'+encodeURIComponent(q.category)});
 };
 for(const q of [...(overlay.qa??[]),...(overlay.qaCategories??[])])addRuling(q);
 for(const g of qa){
  const ids=g.questions.flatMap((q,i)=>(q.q+' '+q.a).includes('《'+c.name+'》')?[i+1]:[]);
  if(!ids.length)continue;
  addRuling({category:g.category,questionIndexes:ids});
 }
 const keywords=Object.keys(manualKeywordRules).filter(k=>c.effect.includes(k)).map(k=>({name:k,rule:manualKeywordRules[k],referenceOnly:!c.effect.startsWith(k)}));
 const effects=overlay.effects.map((e,i)=>{
  assert(e.kind&&e.trigger&&Array.isArray(e.operations),c.id+' malformed effect '+i);
  const metadata={id:c.id+'-'+(i+1),kind:e.kind,trigger:e.trigger,conditions:e.conditions??null,targets:e.targets??null,duration:e.duration??null,limits:e.limits??null,operations:e.operations};
  if(e.kind==='stardust')Object.assign(metadata,{activation:{metric:'stardust',operator:'gte',amount:c.stardust,snapshot:'at_spell_play',canceled_if_spell_accused:true,
   // A pre-window Calamity modifier is counted for eligibility before any later cancellation.
   ...(e.trigger==='spell_played_before_accusation'?{stage:'pre_accusation_calamity'}:{})
  }});
  return {...e,...metadata};
 });
 assert((effects.some(e=>e.kind==='stardust'))===c.effect.includes('星塵效果：'),c.id+' stardust syntax coverage');
 group[c.id.slice(0,3)].push({...ref,sourceUrl:pub+'card/'+c.id+'/',cardTextStatus:effects.length?'structured_paraphrase':'explicit_no_effect',
   ...(keywords.length?{keywords}:{}),effects,notes,rulings:[...rulings.values()],reviewStatus:'source_compared_not_engine_verified'});
}
const groups=Object.entries(group).map(([key,cards])=>{
 assert(cards.length===(key==='exi'?21:24),key+' unexpected size');write('data/card-rules/'+key+'.json',cards);
 return {key,faction:cards[0].faction,count:cards.length,path:'data/card-rules/'+key+'.json'};
});
write('data/card-rules/index.json',{schemaVersion:1,verifiedOn:'2026-12-07',upstream:{url:pub+'cards.json',sha256:sha,baseRules:pub+'rules.pdf',qa:pub+'#/qa'},coverage:{total:213,ritual:24,leader:8,mode:'source comparison; not executed by a rules engine'},groups});
const fixed=c=>c.type==='儀式'||c.type==='教主';
const ordinary=(pre)=>[...map.values()].filter(c=>c.id.startsWith(pre)&&!fixed(c));
const name=Object.fromEntries(groups.map(g=>[g.key,g.faction]));
const prefixes=Object.fromEntries(groups.map(g=>[g.faction,g.key]));
const choose=(n,k)=>{if(n<k||k<0)return 0;let r=1;for(let i=1;i<=k;i++)r=r*(n-i+1)/i;return Math.round(r);};
const opening=(ids)=>{
 const cs=ids.map(id=>map.get(id));const out={};const metrics={follower:c=>c.type==='信徒',location:c=>c.type==='地點',bridge:c=>c.locationType==='橋',voice3:c=>c.type==='信徒'&&c.volume>=3,knowledge:c=>c.symbols.includes('知識'),alchemy:c=>c.symbols.includes('煉金'),ash:c=>c.symbols.includes('灰燼'),nature:c=>c.symbols.includes('自然'),medicine:c=>c.symbols.includes('醫藥'),taboo:c=>c.symbols.includes('禁忌'),wither:c=>c.symbols.includes('凋零')};
 for(const [k,p] of Object.entries(metrics)){const K=cs.filter(p).length;out[k]={count:K,amongInitial3:1-choose(20-K,3)/choose(20,3)};}
 const f=out.follower.count,l=out.location.count;out.followerAndLocation={amongInitial3:1-(choose(20-f,3)+choose(20-l,3)-choose(20-f-l,3))/choose(20,3)};
 return out;
}
const namedPresets=[
 ...dataContext.ACC_PRESETS.map(p=>[p.main,p.sub,p.title,p.ids.slice(0,12).join(' '),p.ids.slice(12).join(' ')]),...curated
];
const decks=namedPresets.map(([main,sub,title,mainStr,subStr])=>{
 const mainIds=mainStr.split(' '), subIds=subStr.split(' '), ids=[...mainIds,...subIds];
 assert(main!==sub&&mainIds.length===12&&subIds.length===8&&new Set(ids).size===20,title+' 12/8 duplicate');
 for(const [side,x] of [[main,mainIds],[sub,subIds]])for(const id of x){const c=map.get(id);assert(c&&!fixed(c)&&[side,'放逐者'].includes(c.faction),title+' invalid '+id);}
 const key=prefixes[main]+':'+prefixes[sub];
 const fixedIds=upstream.filter(c=>c.faction===main&&fixed(c)).map(c=>c.id);
 assert(fixedIds.length===4,title+' fixed');
 return {key,title,main,sub,mainIds,subIds,fixedIds,format:'1 leader + 3 rituals + 12 main + 8 secondary',evaluation:'rule-legal example, not playtested',opening:{original:opening(ordinary(prefixes[main]).map(c=>c.id)),custom:opening(ids)},gameWinRate:null};
});
const resources=Object.fromEntries(factionKeys.map(f=>{
 const pool=ordinary(f); const sym={};
 for(const c of pool)for(const s of c.symbols)sym[s]=(sym[s]??0)+1;
 return [f,{symbolIcons:sym,followers:pool.filter(c=>c.type==='信徒').length,locations:pool.filter(c=>c.type==='地點').length,spells:pool.filter(c=>c.type==='魔法').length,bridges:pool.filter(c=>c.locationType==='橋').length,printedVoiceAtLeast3:pool.filter(c=>c.type==='信徒'&&c.volume>=3).length}];
}));
const rowPairs=Object.entries(pairs).map(([key,[ids,hypothesis,tradeoff]])=>{
 const [m,s]=key.split(':');const supportIds=ids.split(' ');
 assert(m!==s&&factionKeys.includes(m)&&factionKeys.includes(s)&&supportIds.length===3,key+' invalid pair');
 assert(supportIds.every(id=>id.startsWith(s)&&map.has(id)&&!fixed(map.get(id))),key+' invalid support');
 return {key,main:name[m],sub:name[s],supportIds,hypothesis,tradeoff,deckIds:decks.filter(d=>d.key===key).map(d=>d.title),status:'source_based_strategy_hypothesis'};
});
assert(rowPairs.length===56&&factionKeys.every(k=>rowPairs.filter(x=>x.key.startsWith(k+':')).length===7),'pair coverage');
assert(decks.length===11,'recipe coverage');
const extra=decks.slice(dataContext.ACC_PRESETS.length).map(d=>({title:d.title,main:d.main,sub:d.sub,ids:[...d.mainIds,...d.subIds],hint:pairs[d.key][1]+' '+pairs[d.key][2]}));
fs.writeFileSync(new URL('data/research-presets.js',root),'globalThis.ACC_RESEARCH_PRESETS = '+JSON.stringify(extra,null,2)+';\n');
write('data/pairings.json',{schemaVersion:1,coverage:'8x7 directional main/sub hypotheses, not a ranking',metrics:'Native 20 ordinary cards; symbols count printed icons, not turn or win rate.',resources,pairs:rowPairs,decks});
console.log(JSON.stringify({cards:Object.values(group).flat().length,effects:Object.values(group).flat().reduce((n,c)=>n+c.effects.length,0),rulings:Object.values(group).flat().reduce((n,c)=>n+c.rulings.length,0),pairs:rowPairs.length,decks:decks.length}));
