# 卡牌規則研究資料

> 通用規則研究基準：[完整紙本規則](../rules/COMPLETE_RULEBOOK.md)；[機器可讀規則](../rules/rules.json)；[驗收案例](../rules/TEST_CASES.md)；[個別裁定與待確認事項](../rules/RULINGS.md)。

## 卡片層與裁定層

- `data/card-rules/index.json`：快照 SHA-256、分組、總筆數。九個分組檔依卡號實際前綴切分。
- 每張有來源頁、紙面數值、重複符號、結構化效果、補充註記及可定位的 QA。24 儀式和 8 教主另在 `research/priority.mjs` 可讀取完整條件。原卡全文留在原站，程式資料是逐張轉成機械事實，不是全文鏡像。
- `effects` 依原卡順序。每段有 `kind`、`trigger`、`conditions`、`targets`、`duration`、`limits`、`operations`。沒有單獨的頂層值時為 `null`；目標與條件仍可能在 operation 內。空陣列只代表來源明示無該卡效果，未知不能視作無效果。
- 一個效果可能有多個依序 operation、巢狀判斷、可選替代或依符號倍數重複。原始資料的星塵數值與強化分支分開；斷翅的鴉、竊密者的異常星塵欄原樣記錄，不推成未見的強化。
- 成套術語允許增補 token；目前資料可統計、查詢及人工核對，但不是完整執行 DSL，尚不能直接用來結算所有對局。每個不明欄在 notes 或 `research/mechanics.json` 列出。飛升卡面需求已有結構化；13張紙本照片已補足通用支付與時機，減免下限、玩家分配及逐張支付順序的已確認範圍見[裁定](../rules/RULINGS.md#紫靈山紙本優先核對)。
- `qa.questionIndexes` 是該**分類**公開問答的 1-based 題號，帶網址。不寫數字時只定位分類；有些編號由具名卡牌提及自動建立，不等於每個字都可套到任何其他卡。
- 正常雙人勝利是完成兩個儀式；兩個星塵特殊勝利另存機制檔。教主從陰謀區開始，任一方先完成一個儀式後才可打出，並非信徒；各教主的快速效果各自一次／自己的回合，且不需一般行動。通則依本頁上方的統一規則庫；個別例外核對 [原站卡面與 QA](https://accusation-card-tool.pages.dev/#/qa)。

## 規則驗收與資料稽核

- [可執行驗收說明](../rules/VALIDATION.md)：逐項對應紙本、推導或外部卡面／QA；展示適用範圍和會停止的未實作情況。
- [213 張卡的逐卡稽核結果](../review/card-rule-consistency.json)：核對印刷欄位、來源、關鍵字和選定時機／例外。這不是逐卡效果的對局執行證明。

## 方向搭配與開局比較

- [56 個主副教團的完整模擬矩陣](../review/direction-sweep/RESULTS.md)：同種子交換先後手，對照三副預組，另附完整構築與重播方式。
- [門／紫靈山、疫病／逐光者的兩套 AI 複驗](../review/pair-replication/RESULTS.md)：2,400 場合法完局、依對手拆分，含配對區間和可重播紀錄。
- [門／紫靈山六個單卡替換](../review/gate-cinnabar-swaps/RESULTS.md)：獨立種子複驗，保留原表、先後手與兩個對手的對照。

- `data/pairings.json`：8×7 方向性假說，每組都列副教團支援牌、戰術與一項取捨；三副既有牌加八副新牌。每副均驗證固定 3 儀式、1 教主，主 12／副 8 一般牌，不重複、未混用非法教團牌。不聲稱競技強度或真人勝率。
- 原裝基準採該主要教團本身的原裝 24 張；從 20 張隨機一般牌看調度前三張。機率為無放回組合計算，固定 3 儀式與教主不計入該抽樣。無開局效果、對手、額外抽牌或行動；不是儀式達標率或對局勝率。

例如：

```sh
node tools/opening-benchmark.mjs 逐光者 白狐神社 mot05 mot06 mot09 mot10 mot11 mot13 mot15 mot16 mot17 mot18 mot19 mot24 fox08 fox10 fox11 fox14 fox16 fox17 fox18 fox19
node tools/match-report.mjs
```

逐光者調度前任一地點：原裝 60.1%、混白狐 80.7%；同時至少有一名信徒與一個地點：53.1% → 73.3%。「回歸原始」留在遊戲開始手牌的棄牌效果沒有套入此數。完整勝率目前是未計算，而非 50%。`match-report.mjs` 目前只接收已驗證引擎的逐局記錄；要求同種子交換先後手，停止／未知獨立計數，有未決局時不顯示單一勝率。需先覆蓋各卡結算、目標與控訴時序、獻祭/附著/控制權、空牌庫與特勝，再使用明示的選牌策略及種子。

## 重建

用原站 [cards.json](https://accusation-card-tool.pages.dev/cards.json) 和網站載入的 [QA 模組](https://accusation-card-tool.pages.dev/assets/qaData-DIH7V_iD.js)：

```sh
node tools/build-research.mjs /path/to/cards.json /path/to/qaData.js
node tools/verify-research.mjs
```

上游快照更動時先審核差異，不自動重建舊結構。來源全文不加入本庫。
