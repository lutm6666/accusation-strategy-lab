# 還魂橋：以《疫與飛升》紙本原稿重核飛升付款

核對《疫與飛升》第 3 頁通則、第 4 頁飛升、[還魂橋卡文](https://accusation-card-tool.pages.dev/card/cen17/)及原站 QA。紙本確認先除外素材再進場；沒有寫多張素材付款的順序，也沒寫橋同批離場是否會觸發回收。通則第 6 點只明說單一效果的多重目標，不能直接拿來決定支付順序。

只放行不受該裁定影響的情境：棄牌區空、所有素材均無連結、沒有其他待判的離場觸發。這時除外素材不會增加棄牌區的牌，還魂橋不可能回收。新增測試覆蓋橋先除外、橋後除外、以及有附著的素材仍停局。有可回收的牌時仍明確中止，不把這次修改解讀成還魂橋不觸發或飛升可任選付款順序。

## 同種子交換先後手重跑

| 原配對批次 | 場次 | 原合法完局 | 本次合法完局 | 仍中止 |
|---|---:|---:|---:|---:|
| 紫靈山原裝／自訂 | 1,200 | 885 | 918 | 282 |
| 放逐者自訂 | 1,600 | 1,436 | 1,460 | 140 |
| 合計 | 2,800 | 2,321 | 2,378 | 422 |

新增 57 場合法完局；原 2,321 場完局的結果及完整事件雜湊逐場一致。另有 29 場越過本次修正點，但在稍後遇到其他未確認裁定，仍不計勝負。放逐者批次先前 109 場因橋停止，其中 44 場棄牌區為空；24 場打完、20 場改在飛升減免停止；65 場仍需還魂橋裁定。386 項測試通過。含中止的配對不報勝率。

## 重播

[紫靈山矩陣](cinnabar-matrix.json)、[放逐者矩陣](exiles-matrix.json)。[紫靈山異動](cinnabar-changed.jsonl)、[放逐者異動](exiles-changed.jsonl)每列為 `[配對檔名,種子,挑戰方先手,原結果,原事件雜湊,重跑路徑結果,新事件雜湊]`。其餘逐場紀錄沿用[紫靈山舊帳冊](../cinnabar-pilot/ledgers/)及[放逐者舊帳冊](../exiles-pilot/ledgers/)。下列命令可重建完整事件及逐場帳冊。

```sh
node --test tests/*.test.cjs
node tools/verify-research.mjs
node duel/probe-cinnabar.cjs --archives /tmp/bridge-cen-ledgers /tmp/bridge-cen-events | diff - review/cinnabar-bridge/cinnabar-matrix.json
node duel/probe-exiles.cjs --archives /tmp/bridge-exi-ledgers /tmp/bridge-exi-events | diff - review/cinnabar-bridge/exiles-matrix.json
```

仍未決的具體例子：種子 5109、通用策略、紫靈山＋放逐者先手、對手為紫靈山原裝。原裝玩家要用還魂橋（煉金）與蜈蚣智者（醫藥）打出蜘蛛僧；棄牌區有修行失敗者與銀河可拿回時，是否能先除外蜈蚣智者並回收，不能由引擎代為裁定。

```sh
node duel/probe-exiles.cjs 5109 true cinnabar-exiles cinnabar base
```
