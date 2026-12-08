# 易主與解構：兩場回歸

兩條[玩家裁定](../../rules/RULINGS.md#疫病中心與附著原卡通用-qa-與教團-qa)已實作：

1. **救贖（vir23）奪取已在解構的異象分析師（dor06）**：先解除既有解構，再轉移控制權。原儀式留場，附著及附著魔法的控制者不變；此例不外推到救贖奪取已駐守的信徒。
2. **概念術士（dor09）被慈懷（vir06）控訴並奪取**：新控制者未花行動打出該牌，所以該次不啟動解構；同樣的原則適用駐守。後續有明文啟動時仍可選新目標。若控訴但控制者未變，原有正常進場資格不受影響。

## 同種子回歸

404 項測試通過（包含原 61 項規則驗收）。同樣的策略、牌組與種子，每個種子交換先後手。

| 批次 | 合法完局 | 中止 |
|---|---:|---:|
| 紫靈山 | 1,200 | 0 |
| 放逐者 | 1,600 | 0 |
| 疫病中心 | 2,400 | 0 |
| 瘋人院 | 1,200 | 0 |
| 合計 | 6,400 | 0 |

原有 6,398 場完局的勝負與完整事件雜湊均逐場一致；只新增原本停下的兩場合法完局。此結果僅覆蓋本輪試跑的 1v1 牌組、策略和種子，不代表所有自組牌的交互作用均已驗證，更不是玩家實測勝率。

## 重播

兩場原中止對局：[救贖 4802](seizure-4802.json)、[慈懷 4812](entry-4812.json)。完整事件可重看，分別有解除解構及不啟動解構的紀錄。異動帳冊每列為配對檔名、種子、挑戰方先手、舊結果與雜湊、新結果與雜湊；未變動沿用[前版帳冊](../rat-king-gu-ancestor/RESULTS.md)。

```sh
node --test tests/*.test.cjs
node tools/verify-research.mjs
for batch in cinnabar exiles virus asylum; do
  for round in control-support rat-king-gu-ancestor cinnabar-links cinnabar-reduction cinnabar-ordered; do
    expected="review/$round/$batch-matrix.json"
    [ ! -f "$expected" ] || break
  done
  node "duel/probe-$batch.cjs" --archives "/tmp/$batch-ledgers" "/tmp/$batch-events" | diff - "$expected"
done
```
