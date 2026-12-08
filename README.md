# 控訴研究所

《控訴》的非官方繁體中文攻略，涵蓋四盒、八個教團。

- **新手教學**：第一局流程、控訴情境練習與紙本規則速查。
- **八教團攻略**：開局、轉線、常見陷阱，以及與卡牌索引連動的關鍵卡。
- **查卡索引**：八教團 192 張；21 張比賽兌換牌另列，不混入基礎構築。每張附效果摘要，支援教團、類型、卡名、卡號、符號、地點類型及效果關鍵詞搜尋；每張牌直達原查卡頁。
- **牌組研究室**：三副範例、雙教團 24 張選牌檢查（放逐者可分配到任一側）、文字牌表、抽取機率估算。

這是靜態網站。直接開啟 `index.html`，或在固定目錄執行 `python -m http.server 8000`。不需要帳號、後端或外部套件；卡面原文和裁定仍請使用原查卡工具。打法與範始牌組只代表戰術推論，還未經實戰驗證。

規則研究統一入口：[完整紙本規則](rules/COMPLETE_RULEBOOK.md)｜[關鍵字](rules/KEYWORDS.md)｜[結算時序](rules/TIMING_AND_RESOLUTION.md)｜[個別裁定與待確認事項](rules/RULINGS.md)｜[機器可讀規則](rules/rules.json)｜[引擎驗收案例](rules/TEST_CASES.md)。

詳細來源見 [RULES_AND_SOURCES.md](RULES_AND_SOURCES.md)。

## 研究資料與預組比較

開啟 `research.html`（請用 HTTP 開站）可查 213 張卡的結構化規則、56 組方向搭配、11 副樣本和精確開局機率。正式資料介面、重建與未驗證的完整對局限制見 [研究資料說明](research/README.md)。

## 完整對局試驗（限白狐與「穩穩蓋場」）

[逐卡執行器、重跑方式與分階段結果](duel/README.md)。只計合法結算的終局；待確認裁定會停止並留下紀錄。

[白狐＋鴉儀式差距與兩種自動策略的換牌驗證](review/white-fox-diagnostics/RESULTS.md)。

進一步研究：[狐渡與白衣武士單卡拆解](review/white-fox-ablation/RESULTS.md)｜[鴉教團預組試跑、逐卡覆蓋與待確認裁定](review/crow-prebuilt/RESULTS.md)。

鴉雛裁定確認後，見 [白狐／橋控對鴉預組的跨牌組驗證](review/crow-prebuilt/resolved/RESULTS.md)。

櫻華控訴裁定確認後，見 [鴉預組完整配對與打法敏感度比較](review/crow-prebuilt/final/RESULTS.md)。

時雨裁定確認後，見 [白狐與鴉教團 6,600 場合法完局報告](review/crow-prebuilt/shigure/RESULTS.md)。

[門教團 24 張執行器、兩副新自訂牌表與 1,200 場試跑](review/gate-pilot/RESULTS.md)。

[門教團裁定確認後的 1,200 場重跑](review/gate-pilot/resolved/RESULTS.md)｜[瘋人院執行器與首輪配對](review/asylum-pilot/RESULTS.md)。

[瘋人院裁定更新：1,194 場完局、6 場未決](review/asylum-pilot/confirmed/RESULTS.md)。

[瘋人院三項裁定確認後：1,200 場全數結算](review/asylum-pilot/hypnosis/RESULTS.md)。

[逐光者執行器、四副新構築及 2,000 場換邊配對](review/moth-pilot/RESULTS.md)。

[禁忌廚房 24 張與 1,600 場首次配對](review/kitchen-pilot/RESULTS.md)。

[禁忌廚房抽牌裁定：1,591 場完局、9 場未決](review/kitchen-pilot/confirmed/RESULTS.md)。

[禁忌廚房全數完局與岩鹽排序對照](review/kitchen-pilot/oven/RESULTS.md)。
