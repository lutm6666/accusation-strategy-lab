# 零號病患：立即解除駐守／解構後重跑

更新：扭曲書庫裁定確認後，見[下一輪重跑](../twisted-library/RESULTS.md)。
依本專案玩家確認，零號病患奪取時，先解除原來的駐守或解構，再轉移信徒。依原站通用 QA，附著魔法跟著宿主移動，但留在原控制者名下。只套用到這張牌，不把這則裁定套到扭曲書庫或慈懷。

重跑相同 2,400 場、相同種子及先後手：**2,383 場合法完局、17 場未決**。新完局 72 場，先前 2,311 場合法對局的結果、逐場事件雜湊均未改變。零號病患本身未再造成未決；其他未決不列勝負。

| 尚待確認 | 來源 | 場次 |
|---|---|---:|
| 慈懷奪取後尚未啟動的駐守／解構 | play | 2 |
| 其他奪取效果遇到已有駐守／解構 | vir13 | 14 |
| 鼠王除外首張後，聲量匹配名單改變 | vir24 | 1 |


329 項測試通過，新增兩個測試分別驗證駐守和解構在轉移前解除；駐守案例亦驗證原附著仍在宿主上。其餘舊配對報告一致。

[矩陣](matrix.json)｜[逐場帳冊](ledgers/)｜[變更統計](delta.json)｜[其中一場完整紀錄](examples/patient-zero-completed.json)

```sh
node duel/probe-virus.cjs --archives /tmp/virus-patient-zero-ledgers /tmp/virus-patient-zero-events | diff - review/virus-pilot/patient-zero/matrix.json
node --test tests/*.test.cjs
```
