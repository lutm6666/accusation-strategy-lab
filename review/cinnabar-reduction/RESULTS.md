# 著魔煉丹師控訴與飛升減免

採用玩家裁定（[規則紀錄](../../rules/RULINGS.md#紫靈山紙本優先核對)），保留紙本的一般資格與時序：

- [著魔煉丹師](https://accusation-card-tool.pages.dev/card/cen11/) 的控訴聲量足夠、且未被禁止時，可從手牌控訴。對方該次效果無效，煉丹師進場不變罪惡。這不裁定它是否可襲擊，也不更動明文不能控訴的牌。
- 飛升減免比照獻祭、解構，由付款玩家選擇減掉原需求的哪一個符號，可降到零。仍須一個回合行動；剩餘每格各用一張合法素材，付款前鎖定減免。可在蜈蚣智者原本需要知識、醫藥各一格時，減知識而用醫藥牌支付，或反之。

## 同種子重跑

沿用四組測試的種子、對手及策略，每種子交換先後手。**394 項測試通過**，包含聲量不足不能控訴、無素材飛升照耗行動、減免來源同時是素材、以及連結未決不偷跑。中止場次不算勝負。

| 批次 | 場次 | 上版合法完局 | 本次合法完局 | 仍中止 |
|---|---:|---:|---:|---:|
| 紫靈山 | 1,200 | 964 | 1,143 | 57 |
| 放逐者 | 1,600 | 1,517 | 1,591 | 9 |
| 疫病中心 | 2,400 | 2,399 | 2,399 | 1 |
| 瘋人院 | 1,200 | 1,200 | 1,200 | 0 |
| 合計 | 6,400 | 6,080 | 6,333 | 67 |

新增 253 場合法完局。剩下 67 場：57 場飛升素材有連結、6 場免罪信徒襲擊、4 場個案（兩種控制權交互作用、蠱祖降臨棄牌數量、鼠王聲量時點）。這輪沒有再因著魔煉丹師控訴或飛升減免停局。

## 重播

[`ascend-reduction` 完整事件](reduction-replay.json)與[著魔煉丹師控訴完整事件](accusation-replay.json)。異動帳冊每列為配對檔名、種子、挑戰玩家先手、舊結果、舊雜湊、新結果、新雜湊。未列異動的場次沿用[上一輪](../cinnabar-ordered/RESULTS.md)的帳冊。

```sh
node --test tests/*.test.cjs
node tools/verify-research.mjs
for batch in cinnabar exiles virus asylum; do
  expected="review/cinnabar-reduction/$batch-matrix.json"
  [ -f "$expected" ] || expected="review/cinnabar-ordered/$batch-matrix.json"
  node "duel/probe-$batch.cjs" --archives "/tmp/$batch-ledgers" "/tmp/$batch-events" | diff - "$expected"
done
```
