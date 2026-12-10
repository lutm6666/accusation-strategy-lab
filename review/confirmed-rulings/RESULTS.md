# 六項玩家裁定：1v1 回歸（2026-12-10）

裁定內容見[總覽](../../RULINGS_STATUS.md)。[定向回歸](../../tests/duel-confirmed-rulings.test.cjs)涵蓋短缺時執行效果、代價不足、雙方排序（分別換邊）、詠頌來源變罪惡／移區、夜鹿候選篩選。另以[前版已知的種子 10](../../tests/stop-report.test.cjs)重播到第七回合，確認 Node 及瀏覽器 bundle 均通過原停止點。

## 整局煙霧回歸

使用教團戰術 AI，同一組 30 個種子各依序交換先後手。每場透過 `duel/match.cjs` 的 `replay` 執行區域守恆等引擎檢查及事件紀錄核對。

| 牌表 | 合法完局 | 停局 |
|---|---:|---:|
| 禁忌廚房預組 × 紫靈山預組 | 60 | 0 |
| 逐光者預組 × 紫靈山預組 | 60 | 0 |
| 瘋人院預組 × 鴉教團預組 | 60 | 0 |
| 瘋人院預組 × 門教團＋鴉教團 | 60 | 0 |
| **合計** | **240** | **0** |

這是版本回歸，不是勝率實驗；不保證自然命中每條窄分支，也不把同批重跑視為新樣本。可在儲存庫根目錄重現，若想保留逐局完整紀錄，可替每局結果另存 `trace` 與 `decisions`。

```js
const {replay}=require('./duel/match.cjs');
const pilot=require('./duel/tabletop-policy.cjs');
for(const [opponent,challenger] of [
 ['kitchen','cinnabar'],['moth','cinnabar'],['asylum','crow'],['asylum','gate-crow']
]){
 let complete=0;const stops=[];
 for(let seed=39200;seed<39230;seed++)for(const first of [false,true]){
  const game=replay(seed,first,{opponent,challenger,pilot,withTrace:true});
  if(game.outcome==='unresolved')stops.push({seed,first,reason:game.reason});
  else complete++;
 }
 console.log({opponent,challenger,complete,stops});
}
```
