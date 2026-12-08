# 鴉教團預組：執行器與跨牌組試跑（歷史紀錄）

> 鴉雛的控訴與襲擊已確認；新一輪結果見 [裁定確認後的配對驗證](resolved/RESULTS.md)。本頁保留確認前的試跑。

鴉教團 24 張牌皆有處理器，這輪補上其餘 16 張與各自的行為測試，合計支援白狐、鴉兩個教團共 48 張卡的已確認分支。包含黑色葬禮、群鴉風暴、無聲奉獻、教主詠頌抽牌、鐘塔控訴後破壞、雙方棄牌、兩座墓園、巢修道院與星塵改用除外。**有執行器不等於所有裁定已確認**。未確認分支明確停止；見 [逐卡覆蓋與來源](coverage.json)。

三組對手共用種子 2756–2855，交換先後手，各 200 場。同一自動策略，不報僅限完局的勝率，因為未決局不一定均勻分布。

| 對鴉教團預組 | 完局 | 未決 | 鴉雛控訴停局 | 鴉雛襲擊停局 |
|---|---:|---:|---:|---:|
| 白狐官方預組 | 149 | 51 | 49 | 2 |
| 白狐＋鴉原版 | 135 | 65 | 62 | 3 |
| 白狐＋鴉橋控版 | 152 | 48 | 45 | 3 |
| 合計 | 436 | 164 | 156 | 8 |

[鴉雛](https://accusation-card-tool.pages.dev/card/cro14/) 的卡文確認它不會變成罪惡。本輪不把對「櫻華」的專屬確認外推為鴉雛的控訴或襲擊規則。尚待確認：(1) 是否可從手牌控訴，成功後是否照常進場但不變成罪惡；(2) 是否可襲擊並在結算後保持非罪惡，之後在符合法定條件時再次襲擊。

下列重現須在確認前的提交 `2055e2f` 執行；目前版本應使用新版重跑命令：

```sh
node duel/probe-crow.cjs | diff - review/crow-prebuilt/probe.json
node duel/probe-crow.cjs --ledgers /tmp/crow-ledgers
node duel/probe-crow.cjs bridge 2756 false   # 合法完局
node duel/probe-crow.cjs bridge 2756 true    # 鴉雛控訴停止
node duel/probe-crow.cjs bridge 2760 false   # 鴉雛襲擊停止
node --test tests/*.test.cjs
```

[試跑摘要、各停局原因與可重跑的範例](probe.json)。每場種子、先後手、終局原因與重放雜湊：[白狐預組](ledger-whiteFox.json)、[自訂原版](ledger-custom.json)、[橋控版](ledger-bridge.json)。172 項測試通過。並未更新網站部署。
