# 瘋人院：深度催眠連結裁定確認後重跑

[深度催眠](https://accusation-card-tool.pages.dev/card/asy23/) 的基本效果一附著就解除目標既有的駐守或解構，即使沒有星塵也一樣。星塵的控制權轉移在解除連結之後，不影響這個時機。附著之後離場不自動恢復連結；再次建立連結仍依正常打出或明文啟動。這是本專案玩家確認的個別裁定，不延伸到別的附著魔法。

相同亂數種子 3906–3955，每個種子換先後手、兩套策略、三副挑戰牌表、兩個對手。前一版最後 6 場未決全部完成，這輪 **1,200 場、0 未決**。每格 100 場，以下是模擬勝場，不是玩家實測。

| 挑戰牌表 | 原策略對白狐 | 原策略對鴉 | 教團策略對白狐 | 教團策略對鴉 |
|---|---:|---:|---:|---:|
| 瘋人院預組 | 40 | 73 | 39 | 49 |
| 瘋人院＋門 | 41 | 55 | 37 | 34 |
| 瘋人院＋鴉 | 36 | 59 | 38 | 50 |

對鴉時，原預組優勢隨策略大幅縮小；這不支持單憑原策略的 73/100 宣稱預組遠勝自訂。自訂牌表與滿足條件的種子都列在 [摘要](matrix.json)。[逐場帳冊](ledgers/) 可對照重放雜湊。

```sh
node duel/probe-asylum.cjs --archives /tmp/asylum-final-ledgers /tmp/asylum-final-events | diff - review/asylum-pilot/hypnosis/matrix.json
node duel/probe-asylum.cjs 3914 false asylum-crow white-fox base
node --test tests/*.test.cjs
```

236 項測試通過；可重建全部 1,200 場的完整逐決策與事件檔。
