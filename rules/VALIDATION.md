# 《控訴》規則驗收與卡牌稽核

通用規則基準：[紙本規則整理](COMPLETE_RULEBOOK.md) 與 [rules.json](rules.json)。關鍵字、時序和卡牌例外分別參照 [KEYWORDS](KEYWORDS.md)、[TIMING_AND_RESOLUTION](TIMING_AND_RESOLUTION.md) 及 [RULINGS](RULINGS.md)。卡牌摘要不覆蓋通則；卡面或 QA 明示的例外單獨處理。

## 執行驗收

需要 Node.js 20 或以上，無需安裝套件。在儲存庫根目錄執行：

```sh
node --test tests/rules-acceptance.test.cjs
node tools/verify-research.mjs
```

這版以 [TEST_CASES.md](TEST_CASES.md) 的全部 61 個 ID 執行測試，另檢驗 ID 不遺漏、不重複，並驗證未實作卡牌仍須停止、駐守信徒支付飛升時立即離開原連結，以及只剩一張牌時的回合末抽牌。合計 65 個測試通過，無跳過。每個通則案例以明確的局面、選擇與事件驗證，QA-01 至 QA-04 使用 [複核過的卡面或公開問答](RULINGS.md#驗收案例的外部來源複核)。

核心程式是**規則案例驗證器，不是完整對戰引擎**。它能追蹤通則案例的行動、牌區、控訴、星塵快照與勝敗原因；不會直接執行 213 張卡的效果摘要。未支援或未確定的規則以 `UnsupportedRule` 停止，不採用預設結果。已覆蓋 2v2 的指定案例，不代表已解決 2v2 控訴或特殊勝利。此驗證器不執行實際牌組；本專案的飛升減免、附著素材互動與免罪襲擊回歸測試見 `duel/` 與 `tests/duel-*.test.cjs`。

## 重新核對卡牌

先下載原站的 [cards.json](https://accusation-card-tool.pages.dev/cards.json) 和 [QA 資料檔](https://accusation-card-tool.pages.dev/assets/qaData-DIH7V_iD.js)，再執行：

```sh
node tools/audit-card-rule-consistency.mjs /path/to/cards.json /path/to/qaData.js
```

[逐卡報告](../review/card-rule-consistency.json) 對 213 張逐張比對帳面資料、效果是否存在、關鍵字是本體還是只被提及、控訴時機、星塵門檻和已選定的例外。重核 14 個原站 QA 錨點。這次修復 21 張卡的 QA 分類／連結、5 張卡的飛升說明，並統一 10 張魔法的「先調整本牌災厄、再判控訴」時機；另補註催眠師與實習護士的時機或選擇者。

- `checked`：168 張通過本輪選定的靜態比對。不是每段效果均已驗證執行。
- `engine_boundary`：43 張帶有後續執行注意事項；包括需要落實的已知規則與必須保留的未知裁定。
- `source_anomaly`：2 張（exi01、exi05）原站有星塵數值但卡文沒寫星塵分支，保留數值、不補造效果。

本次沒有執行任一完整預組／自訂對局，因此不提供模擬勝率或實測勝率。正式比較需用通過整副牌行為驗證的引擎，再指定雙方決策策略並交換先後手。
