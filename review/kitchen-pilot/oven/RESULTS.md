# 禁忌廚房：惡魔烤箱連鎖確認後的全完局配對

玩家確認烤箱可選定破壞順序，也可將不可觸岩鹽排最後。若先破壞岩鹽，立即先結算岩鹽的被破壞時效果；岩鹽另行破壞的信徒不計入烤箱的三名。烤箱直接破壞不到三名就不完成儀式，也不執行後續破壞烤箱。這個具體結論不外推到其他卡。

用原種子 4006–4055、每種子交換先後手，照原兩套策略重新跑配對。**1,600 場全數完局。** 之前停下的 9 場都依玩家確認規則繼續，原有 1,591 場完局的逐場事件雜湊完全一致。每格 100 場，表中的數字是模擬勝場，不是玩家實測。

| 挑戰牌表 | 原打法對白狐 | 原打法對鴉 | 教團打法對白狐 | 教團打法對鴉 |
|---|---:|---:|---:|---:|
| 禁忌廚房預組 | 9 | 44 | 34 | 58 |
| 廚房＋逐光者 | 13 | 60 | 37 | 52 |
| 廚房＋鴉 | 7 | 50 | 28 | 57 |
| 逐光者＋廚房 | 14 | 71 | 19 | 55 |

### 只改烤箱的破壞順序

保留同一批種子、牌表、選定的三名和其餘打法，只把已選中的岩鹽排最後。追加 800 場均合法完局：原本 9 次因連鎖而少於三名的情況，這版降到 0；兩場由敗轉勝、0 場由勝轉敗。這是同一樣本上的單變因對照，可支持「在需要烤箱直接破壞三名的場面，岩鹽排最後比較穩」，不代表有可外推的勝率增幅。

[摘要與逐卡來源](matrix.json)｜[原策略逐場帳冊](ledgers/)｜[順序對照](order-ablation.json)。程序可重建完整對局與事件雜湊：
```sh
node duel/probe-kitchen.cjs --archives /tmp/oven-confirmed-ledgers /tmp/oven-confirmed-events | diff - review/kitchen-pilot/oven/matrix.json
node duel/kitchen-oven-ablation.cjs /tmp/oven-order-events | diff - review/kitchen-pilot/oven/order-ablation.json
node duel/probe-kitchen.cjs 4036 false kitchen white-fox
node --test tests/*.test.cjs
```

294 項測試全過。
