'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {sweep}=require('../duel/decks.cjs'),{opponents,prebuilt,seedStart}=require('../duel/probe-sweep.cjs');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function summarize(shards,ledgers,out){
 fs.mkdirSync(out,{recursive:true});
 const panels={},unique=new Set(),directions={},unresolved={},tally={custom:{valid:0,stopped:0},prebuilt:{valid:0,stopped:0}};
 let count,policy;
 function stopped(items,kind){
  for(const e of items){
   const k=e.reason.message;
   const row=unresolved[k]??={custom:0,prebuilt:0,example:e};
   row[kind]++;
  }
 }
 for(const main of Object.keys(prebuilt)){
  const data=JSON.parse(fs.readFileSync(path.join(shards,main+'.json'),'utf8'));
  const ledger=fs.readFileSync(path.join(ledgers,main+'.jsonl'),'utf8');
  policy??=data.policy;count??=data.count;
  assert.deepEqual([data.main,data.policy,data.seedStart,data.count,data.opponents],[main,policy,seedStart,count,opponents]);
  const rows=ledger.trim().split('\n').map(JSON.parse);
  assert.equal(rows.length,count*opponents.length*2*8);
  const byKey=new Map(),stoppingRows=[];
  for(const row of rows){
   const [challenger,opponent,seed,first,outcome,digest]=row;
   assert.ok(typeof first==='boolean'&&['custom_win','original_win','unresolved'].includes(outcome)&&/^[a-f0-9]{64}$/.test(digest));
   const key=JSON.stringify(row.slice(0,4));assert.ok(!unique.has(key),key);unique.add(key);byKey.set(key,row);
   const kind=challenger===prebuilt[main]?'prebuilt':'custom';
   tally[kind][outcome==='unresolved'?'stopped':'valid']++;
   if(outcome==='unresolved')stoppingRows.push(row);
  }
  panels[main]={ledgerRows:rows.length,ledgerSha256:hash(ledger),baselines:data.baselines,resultsFile:main+'.json'};
  const lists={};
  for(const [key,deck] of Object.entries(sweep).filter(([k])=>k.startsWith(main+':'))){
   const {cards,...meta}=deck;
   lists[key]={...meta,cardIds:cards.map(c=>c.id)};
   const {name,origin,previouslySampled}=meta;
   const direction=directions[key]={name,origin,previouslySampled,valid:0,stopped:0,fullyPaired:true,opponents:{}};
   for(const opponent of opponents){
    const b=data.baselines[opponent],v=data.results[key][opponent];
    let wins=0,valid=0,baseWins=0,baseValid=0,comparable=0,flip=0;
    for(let seed=seedStart;seed<seedStart+count;seed++)for(const first of [false,true]){
     const get=challenger=>byKey.get(JSON.stringify([challenger,opponent,seed,first]))[4];
     const a=get(deck.name),b=get(prebuilt[main]);
     if(a!=='unresolved'){valid++;wins+=a==='custom_win';}
     if(b!=='unresolved'){baseValid++;baseWins+=b==='custom_win';}
     if(a==='unresolved'||b==='unresolved')continue;
     comparable++;flip+=Number(a==='custom_win')-Number(b==='custom_win');
    }
    assert.deepEqual([v.valid,v.wins,b.valid,b.wins,v.bothValid,v.completePanelNetWins],
      [valid,wins,baseValid,baseWins,comparable,comparable===count*2?flip:null]);
    assert.equal(v.stopped.length,count*2-valid);assert.equal(b.stopped.length,count*2-baseValid);
    direction.valid+=valid;direction.stopped+=v.stopped.length;
    direction.fullyPaired&&=comparable===count*2;
    direction.opponents[opponent]={wins,valid,baseWins,baseValid,pairedNetWins:v.completePanelNetWins};
    stopped(v.stopped,'custom');
   }
  }
  for(const b of Object.values(data.baselines))stopped(b.stopped,'prebuilt');
  function compactLists(file,obj){
   // Each directory file is standalone: it includes that main faction's lists, seeded results and stop reasons.
   fs.writeFileSync(file,JSON.stringify(obj)+'\n');
  }
  compactLists(path.join(out,main+'.json'),{...data,lists});
  assert.equal(stoppingRows.length,Object.values(data.baselines).reduce((n,b)=>n+b.stopped.length,0)+
    Object.values(data.results).flatMap(o=>Object.values(o)).reduce((n,b)=>n+b.stopped.length,0));
 }
 assert.equal(Object.keys(directions).length,56);
 const covered=Object.values(directions).filter(d=>d.valid>0).length;
 const fullPanels=Object.values(directions).filter(d=>d.fullyPaired).length;
 const completeCells=Object.values(directions).flatMap(d=>Object.values(d.opponents)).filter(v=>v.pairedNetWins!==null).length;
 const summary={policy,seedStart,seedCount:count,opponents,covered,fullPanels,completeCells,tally,panels,directions,unresolved};
 fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
 const names=require('../data/pairings.json').pairs;
 const cell=o=>o.pairedNetWins===null?`未滿（混搭 ${o.wins}/${o.valid}；原裝 ${o.baseWins}/${o.baseValid}）`:`${o.wins}／${o.baseWins}`;
 const lines=['# 56 個方向共用測試面板','','完整格數字為「混搭勝場／該主教團原裝勝場」，分母各 '+(count*2)+'。未滿格有中止，只列已合法結算場數和其中勝場，不當作完整配對。','','| 主教團 | 副教團 | 對白狐 | 對鴉 | 對疫病 | 來源 |','|---|---|---:|---:|---:|---|'];
 for(const {key,main,sub} of names){
  const d=directions[key];
  lines.push(`| ${main} | ${sub} | ${opponents.map(id=>cell(d.opponents[id])).join(' | ')} | [牌表](${key.slice(0,3)}.json) |`);
 }
 fs.writeFileSync(path.join(out,'MATRIX.md'),lines.join('\n')+'\n');
 return summary;
}
if(require.main===module){
 const s=summarize(...process.argv.slice(2));
 console.log(JSON.stringify({covered:s.covered,fullPanels:s.fullPanels,completeCells:s.completeCells,tally:s.tally,unresolved:s.unresolved},null,2));
}
module.exports={summarize};
