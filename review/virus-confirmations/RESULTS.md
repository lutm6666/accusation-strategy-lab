# 疫病中心三項玩家確認裁定

已逐一對照提問情境與玩家回答，三項均寫入[人讀裁定](../../rules/RULINGS.md)與[機器規則](../../rules/rules.json)。以下是本專案玩家確認範圍，不標為官方 FAQ。

| 牌 | 落實與驗證 |
|---|---|
| [感染的聖女 vir07](https://accusation-card-tool.pages.dev/card/vir07/) | 每成功除外一名己方信徒，從己方棄牌區放置至多兩張可用荒野。剩一張就放一張，沒荒野就不放；不能因此取消另一個已選除外。驗證 0、1、2 張及前後順序。 |
| [原始樣本－寄生 vir21](https://accusation-card-tool.pages.dev/card/vir21/) | 寄生被黯燭破壞而宿主留場：宿主原地恢復為罪惡信徒、不重進場、不發出新變罪惡的觸發；已解決的星塵控制權不回滾，其他附著保留，原本駐守此荒野的信徒解除駐守。也保留宿主先離場的舊測試。 |
| [進化樣本－救贖 vir23](https://accusation-card-tool.pages.dev/card/vir23/) | 星塵奪取前立即解除該信徒的既有駐守或解構；不使其變罪惡，不更動既有附著及其控制權。未明文確認的通用奪取依舊可在有支援連結時中止。 |

這批沒有改用未確認的通則，也沒有新增 2v2 結果。

## 驗收與回歸

- 424 項測試全過。三個窄情境的正確結果由[定向測試](../../tests/duel-virus.test.cjs)直接驗證，不再只驗證會停。
- 固定牌表、策略、對手、種子與先後手，共重跑 **13,920 場**：56 方向的 11,520 場，以及疫病中心的 2,400 場。全部合法完局，勝負與完整事件雜湊皆和舊版本相同。
- 這 13,920 場沒有自然觸發本次三個窄情境；定向測試與自然對局覆蓋仍分開記錄。這是重跑舊樣本，沒有把它們再加一次到累計對局數。其他未確認分支仍保留中止。

[逐批重跑比對](regression.json)。可用 [56 方向重建程式](../direction-sweep/RESULTS.md#重建完整紀錄)與 `node duel/probe-virus.cjs --archives LEDGER_DIR TRACE_DIR` 產生新舊重播，然後執行：

```sh
node tools/compare-virus-confirmations.cjs OLD_SWEEP NEW_SWEEP OLD_VIRUS NEW_VIRUS
node --test tests/*.test.cjs
```
