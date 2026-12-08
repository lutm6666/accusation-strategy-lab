# 連結素材的飛升付款、免罪信徒襲擊

依[玩家確認的裁定](../../rules/RULINGS.md#紫靈山紙本優先核對)，飛升逐張除外；該素材離場時立即解除駐守或解構，附著魔法回到其控制者棄牌區，獻祭牌從離場儀式進棄牌區。這一步引發的效果先結算，再除外下一張素材。若還魂橋仍在場，可回收己方信徒的附著魔法，只要它已回到自己的棄牌區。

免罪信徒只要符合其餘襲擊資格，照常消耗行動、參與襲擊；免罪有效時不轉為罪惡。同場一般參與者照常轉罪，明文禁止襲擊、供品、聲量等限制不變。

## 回歸

保留原有 61 項驗收，總計 400 項測試通過。重用相同種子與策略，每個種子交換先後手。

| 批次 | 場次 | 上版合法完局 | 本次合法完局 | 仍中止 |
|---|---:|---:|---:|---:|
| 紫靈山 | 1,200 | 1,143 | 1,197 | 3 |
| 放逐者 | 1,600 | 1,591 | 1,600 | 0 |
| 疫病中心 | 2,400 | 2,399 | 2,399 | 1 |
| 瘋人院 | 1,200 | 1,200 | 1,200 | 0 |
| 合計 | 6,400 | 6,333 | 6,396 | 4 |

上版 57 場連結素材未決與 6 場免罪襲擊未決都已完成。仍中止：種子 4802，vir23 奪取有既有支援連結的 dor06；4812，dor09 詠頌被控訴且在解構啟動前易主；4823，蠱祖降臨須棄兩張而只剩一張；4546，鼠王第一張除外使聲量配對改變。未決不算勝負；同種子新走法可能改變勝負，不視為實測勝率變化。

## 完整事件

- [附著魔法回到對手棄牌區](linked-payment.json)：紫靈山原裝對疫病中心，種子 4800，挑戰方先手、通用策略。帶著「原始樣本-衰弱」（vir19）的蛇娘子被除外時，魔法回到對手棄牌區；蜘蛛僧隨後才打出。
- [免罪信徒與一般信徒共同襲擊](immune-raid.json)：紫靈山原裝對鴉，種子 4810，挑戰方先手、通用策略。千雪轉罪，著魔煉丹師不轉罪，目標仍被破壞。

異動帳冊每列是配對檔名、種子、挑戰方先手、舊結果與雜湊、新結果與雜湊。未列異動的紀錄沿用[上版](../cinnabar-reduction/RESULTS.md)。

```sh
node --test tests/*.test.cjs
node tools/verify-research.mjs
for batch in cinnabar exiles virus asylum; do
  expected="review/cinnabar-links/$batch-matrix.json"
  [ -f "$expected" ] || expected="review/cinnabar-reduction/$batch-matrix.json"
  [ -f "$expected" ] || expected="review/cinnabar-ordered/$batch-matrix.json"
  node "duel/probe-$batch.cjs" --archives "/tmp/$batch-ledgers" "/tmp/$batch-events" | diff - "$expected"
done
```
