# 扭曲書庫：解除既有支援後重跑

更新：紙本駐守條件核對後，見[最新重跑](../lantern/RESULTS.md)。
玩家確認：扭曲書庫在取得信徒前立即解除其原有駐守或解構。只有零號病患及扭曲書庫套用此裁定；不推論其他奪取效果，也不變更附著魔法的控制權。

原配對、種子及先後手重跑，共 2,400 場。**2,396 場合法完局，4 場保留未決。** 有 13 場由未決改為完局；原先 2,383 場合法對局的結果與逐場事件雜湊完全一致。331 項測試全過，小幅增加兩項，分別驗證書庫解除駐守與解構，並驗證附著與原守護值。

- 3 場：燈籠巡遊遭慈懷控訴並被奪取，尚未啟動的駐守由誰決定。
- 1 場：鼠王先除外垂死引路人後，同聲量名單改變。


[矩陣](matrix.json)｜[逐場帳冊](ledgers/)｜[一場完整紀錄](examples/twisted-library-completed.json)｜[上輪零號病患比較](../patient-zero/RESULTS.md)。

```sh
node --test tests/*.test.cjs
node duel/probe-virus.cjs --archives /tmp/book-ledgers /tmp/book-events | diff - review/virus-pilot/twisted-library/matrix.json
```
