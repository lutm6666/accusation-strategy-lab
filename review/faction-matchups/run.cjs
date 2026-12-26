'use strict';
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {session,factions}=require('../../play/session.cjs');
const pilots={3:require('../../duel/tabletop-combo-policy.cjs'),4:require('../../duel/tabletop-tactics-policy.cjs')};
const ids=Object.keys(factions);
const pairs=ids.flatMap((a,i)=>ids.slice(i+1).map(b=>[a,b]));
assert.equal(pairs.length,28);
function play(player,opponent,v,seed,first){
 const r=session({player,opponent,level:'tabletop'+v,seed,first},[],{humanPilot:pilots[v]});
 if(r.stopped||!r.game?.result)return [null,r.stopped?.kind??'unresolved',r.stopped?.message??''];
 const {winner,reason}=r.game.result;
 assert.ok([0,1].includes(winner)&&reason);
 return [winner,reason,r.actionsTaken];
}
function batch(i){
 const [a,b]=pairs[i], rows=[];
 for(const v of [4,3])for(let s=76000;s<76200;s++)
  rows.push([a,b,v,s,play(a,b,v,s,0),play(a,b,v,s,1)]);
 return rows;
}
if(!isMainThread){
 for(let i=workerData;i<pairs.length;i+=6)parentPort.postMessage([i,batch(i)]);
}else if(process.argv.includes('--run')){
 const chunks=[];
 for(let j=0;j<6;j++){
  new Worker(__filename,{workerData:j}).on('message',([i,data])=>{
   chunks[i]=data; console.log(i,pairs[i].join('-'));
   if(chunks.filter(Boolean).length===28)
    fs.writeFileSync(path.join(__dirname,'games.ndjson'),chunks.flat().map(r=>JSON.stringify(r)).join('\n')+'\n');
  });
 }
}
if(isMainThread&&process.argv.includes('--check')){
 const rows=fs.readFileSync(path.join(__dirname,'games.ndjson'),'utf8').trim().split('\n').map(s=>JSON.parse(s));
 assert.equal(rows.length,11200);
 const report=[
 '# 八教團原裝 1v1｜電腦模擬',
 '',
 '引擎基準 6987872701f36c722c363c40f052c18d006878b7。八副原裝，不加放逐者。每列雙方都用同一版策略。V4 在白狐、鴉、瘋人院、禁忌廚房加入戰術判斷，其餘沿用 V3。兩版有共同邏輯，不視為獨立證據。',
 '',
 '每組每版 200 個種子（76000–76199），固定甲乙牌組與亂數串流，逐種子交換先手，共 400 場。每列列出甲的勝場。每種子甲勝比例可為 0、0.5、1，將完整換邊組重抽 5000 次，以第 2.5 和 97.5 百分位估算區間。未校正多重比較。若有中止或未決，整列不報勝率。結果只描述該引擎與策略，不代表真人勝率或必然相剋。',
 '',
 '|甲對乙|策略|完成|中止|未決|甲先勝場|甲後勝場|甲勝率與 95% 區間|',
 '|---|---|---:|---:|---:|---:|---:|---|'
 ];
 let k=0,done=0,halt=0,unknown=0,replayed=0;
 const reasons={};
 for(const [a,b] of pairs)for(const v of [4,3]){
  let stop=0,miss=0,w=[0,0],scores=[];
  for(let seed=76000;seed<76200;seed++){
   const row=rows[k++];
   assert.deepEqual(row.slice(0,4),[a,b,v,seed]);
   assert.equal(row.length,6);
   let wins=0;
   for(const first of [0,1]){
    const result=row[4+first], [winner,why,n]=result;
    if(seed===76000){assert.deepEqual(play(a,b,v,seed,first),result);replayed++;}
    if(winner===null){if(why==='unresolved')miss++;else stop++;continue;}
    assert.ok([0,1].includes(winner)&&why&&Number.isInteger(n)&&n>0);
    reasons[why]=(reasons[why]||0)+1;
    if(winner===0){w[first]++;wins++;}
   }
   scores.push(wins);
  }
  let stat='—';
  if(!stop&&!miss){
   let state=726121;
   const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
   const dist=Array.from({length:5000},()=>{
    let sum=0;
    for(let i=0;i<200;i++)sum+=scores[Math.floor(random()*200)];
    return sum/4;
   }).sort((x,y)=>x-y);
   stat=(w[0]+w[1])/4+'%（'+dist[124]+'–'+dist[4874]+'%）';
  }
  done+=400-stop-miss;halt+=stop;unknown+=miss;
  report.push('|'+[factions[a]+'／'+factions[b],'V'+v,400-stop-miss,stop,miss,...w,stat].join('|')+'|');
 }
 const total={done,halt,unknown,replayed,reasons};
 console.log(total);
 report.push('', '完整結算 '+done+' 場，中止 '+halt+' 場，未決 '+unknown+' 場。逐組逐版重播首個種子的兩種先手，共 '+replayed+' 場，比對勝方、終局原因和行動數。試跑及重播未併入樣本。','',
 '由專案根目錄執行 node review/faction-matchups/run.cjs --run 重建 games.ndjson，再用 node review/faction-matchups/run.cjs --check 核對和產出本表。每行依序為甲、乙、版本、種子、甲先結果、乙先結果。結果為 [勝方 0 甲或 1 乙, 終局原因, 行動數]，未完局為 [null, 分類, 說明]。');
 fs.writeFileSync(path.join(__dirname,'RESULTS.md'),report.join('\n')+'\n');
}
