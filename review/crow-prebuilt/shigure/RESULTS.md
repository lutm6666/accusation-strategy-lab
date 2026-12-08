# 時雨裁定確認：重驗鴉預組配對

[時雨（fox23）](https://accusation-card-tool.pages.dev/card/fox23/) 的星塵先破壞己方荒野，再按實際破壞的數量處理敵方信徒。玩家確認：若敵方信徒不足，仍破壞其現有信徒。例如破壞自己 2 張荒野、對方只有 1 名信徒，仍破壞那 1 名。只更新時雨，不外推其他牌。

原本停在時雨的種子 3315（鴉先手、鴉優先打法）已合法完成。第 10 回合先破壞兩張己方荒野，再破壞唯一的敵方信徒。第 15 回合白狐勝；每步可由種子重現。

| 對鴉預組的牌表 | 原打法 | 鴉儀式優先 |
|---|---:|---:|
| 白狐預組 | 799/1,000（79.9%） | 685/1,000（68.5%） |
| 白狐＋鴉原版 | 762/1,000（76.2%） | 698/1,000（69.8%） |
| 白狐＋鴉橋控版 | 799/1,000（79.9%） | 715/1,000（71.5%） |

兩種策略、三組牌表共 6,600 場（含原策略 600 場回歸），全部合法完局，0 場未決。配對重用種子以對照不同牌表，交換先後手。橋控版對鴉預組在兩種策略下都優於自訂原版，但這不是實戰勝率，也不能外推到其他教團。

```sh
node duel/resolved-crow.cjs /tmp/shigure-base | diff - review/crow-prebuilt/shigure/original-strategy.json
node duel/resolved-crow.cjs --crow-aware /tmp/shigure-crow-aware | diff - review/crow-prebuilt/shigure/crow-aware.json
node duel/probe-crow.cjs whiteFox 3315 false crow-aware
node --test tests/*.test.cjs
```

180 項測試全過；213 張結構化資料的來源稽核未出現新增落差。
