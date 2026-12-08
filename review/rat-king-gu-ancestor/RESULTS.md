# 鼠王比卡面聲量，蠱祖棄至可執行

依[玩家裁定](../../rules/RULINGS.md)：

- **進化樣本-鼠王**：先除外自己場上一名信徒，記住其印刷聲量。然後在當時場上找印刷聲量相同的信徒，由玩家排序逐張除外。控訴與襲擊的聲量修正不改變配對；星塵仍是己方除外信徒嚴格多於全場信徒才勝利。本次不重判其他牌的聲量條件。
- **蠱祖降臨**：成功抽一張後棄兩張，若僅有一張則棄那張，不中止對局。若第一步未能抽牌，不跳過該步直接棄牌；星塵是獨立的勝利檢查。

## 回歸

402 項測試通過，保留 61 項既有規則驗收；所有種子交換先後手。

| 批次 | 場次 | 上版合法完局 | 本次合法完局 | 仍中止 |
|---|---:|---:|---:|---:|
| 紫靈山 | 1,200 | 1,197 | 1,198 | 2 |
| 放逐者 | 1,600 | 1,600 | 1,600 | 0 |
| 疫病中心 | 2,400 | 2,399 | 2,400 | 0 |
| 瘋人院 | 1,200 | 1,200 | 1,200 | 0 |
| 合計 | 6,400 | 6,396 | 6,398 | 2 |

原停止於蠱祖、鼠王的兩場已完局，未出現新的中止原因。僅餘兩場易主／解構尚未判定：種子 4802「救贖」星塵奪取正在解構的異象分析師；4812「慈懷」控訴並奪取尚未啟動解構的概念術士。未決不計勝負。

## 可重播例

- [鼠王種子 4546](rat-4546.json)：先除外印刷聲量 2 的垂死引路人，再除外與它印刷聲量相同的兩名信徒。對局正常結束。
- [蠱祖種子 4823](gu-4823.json)：抽到空蟲院後，手上只剩這張，棄置後遊戲繼續。對局正常結束。

異動帳冊的欄位為配對檔名、種子、挑戰方先手、舊結果與雜湊、新結果與雜湊；其餘場次沿用[上版](../cinnabar-links/RESULTS.md)。以下可重建完整事件及帳冊。

```sh
node --test tests/*.test.cjs
node tools/verify-research.mjs
for batch in cinnabar exiles virus asylum; do
  expected="review/rat-king-gu-ancestor/$batch-matrix.json"
  [ -f "$expected" ] || expected="review/cinnabar-links/$batch-matrix.json"
  [ -f "$expected" ] || expected="review/cinnabar-reduction/$batch-matrix.json"
  [ -f "$expected" ] || expected="review/cinnabar-ordered/$batch-matrix.json"
  node "duel/probe-$batch.cjs" --archives "/tmp/$batch-ledgers" "/tmp/$batch-events" | diff - "$expected"
done
```
