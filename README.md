# 控訴研究所

《控訴》的非官方繁體中文攻略，涵蓋四盒、八個教團。

- **新手教學**：第一局流程、控訴情境練習與紙本規則速查。
- **八教團攻略**：開局、轉線、常見陷阱，以及與卡牌索引連動的關鍵卡。
- **查卡索引**：八教團 192 張；21 張比賽兌換牌另列，不混入基礎構築。每張附效果摘要，支援教團、類型、卡名、卡號、符號、地點類型及效果關鍵詞搜尋；每張牌直達原查卡頁。
- **牌組研究室**：三副範例、雙教團 24 張選牌檢查（放逐者可分配到任一側）、文字牌表、抽取機率估算。

這是靜態網站。直接開啟 `index.html`，或在固定目錄執行 `python -m http.server 8000`。不需要帳號、後端或外部套件；卡面原文和裁定仍請使用原查卡工具。打法與範始牌組只代表戰術推論，還未經實戰驗證。

主導覽分為[新手教學](learn.html)、[八教團](factions.html)、[查卡](cards.html)及[組牌](deck.html)，各有獨立網址。八教團攻略共用一個版型，用 `factions.html#dor` 這類網址直接開啟；詳細內容在 `data/faction-guides.js`，每項都標來源。舊的首頁章節連結會轉到對應頁面。組牌草稿會在同一瀏覽器分頁內保留，研究頁也可直接載入預組。

規則研究統一入口：[完整紙本規則](rules/COMPLETE_RULEBOOK.md)｜[關鍵字](rules/KEYWORDS.md)｜[結算時序](rules/TIMING_AND_RESOLUTION.md)｜[個別裁定與待確認事項](rules/RULINGS.md)｜[機器可讀規則](rules/rules.json)｜[引擎驗收案例](rules/TEST_CASES.md)。

詳細來源見 [RULES_AND_SOURCES.md](RULES_AND_SOURCES.md)。各教團執行器、已結算批次、現存中止條件及模擬限制集中於 [裁定與覆蓋總覽](RULINGS_STATUS.md)。

## 研究資料與預組比較

開啟 `research.html`（請用 HTTP 開站）可查 213 張卡的結構化規則、56 組方向搭配、11 副樣本和精確開局機率。正式資料介面、重建與未驗證的完整對局限制見 [研究資料說明](research/README.md)。

## 完整對局試驗（由白狐起步，後擴至八教團）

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

## 和電腦對戰

開啟 [battle.html](battle.html) 可在瀏覽器內進行單人 1 對 1。可選八個原裝教團、研究牌組，或在首頁完成 24 張組牌後選「用這副牌對戰」。對戰提供調度、控訴、卡牌目標、襲擊與聖戰、快速效果、儀式和公開事件。可選通用練習、舊版教團策略，以及優先儀式的教團戰術。牌序可用固定種子重現；兩個入口均支援本機續玩。未確認規則會終止對局而不判勝負，尚不支援多人或 2v2。

更動規則引擎、瀏覽器對戰或牌表後，更新不需外部套件的靜態瀏覽器套件：

```sh
node tools/build-battle.cjs
node tools/build-battle.cjs --check
node --test tests/*.test.cjs
python3 -m http.server 8000
```

在 `/battle.html` 試玩；同一入口亦可用已下載的完整網站目錄開啟。介面使用與 `duel/match.cjs` 同源的 `Game`、卡牌執行器和洗牌器；中斷等待玩家輸入時，由相同種子與已做的選擇重建，避免略過或重複結算卡牌。

[牌桌 Demo](battle-demo.html) 在桌機牌面分段展示完整結構化效果，在手機版點開單張看完整卡面。牌桌固定在一個畫面，手牌和場上牌用按鈕換組；需要結算選擇時從對話框操作。完整效果資料從本站 `data/card-rules/` 載入，請使用 HTTP/HTTPS 開啟。兩個對戰頁共用一個瀏覽器本機存檔，含洗牌種子、已確認操作與未送出的選擇，不同步到其他裝置。

## 雙人遠端對戰（測試版）

[公開雙人入口](https://accusation-duel-1v1.lutm6666.chatgpt.site/)：可直接開房並把一次性邀請傳給對手。不用登入。

此模式共用 1v1 規則引擎，但由伺服器保管完整牌局、逐次驗證合法操作；兩台瀏覽器各只取得該席有權看到的資料。首版支援八副原裝牌組、一次性房間邀請、回到原席、襲擊／聖戰與控訴提示。不支援自訂牌組、旁觀、線上配對或 2v2。遇未確認裁定不判勝負。

- 本機測試（Node 24，零外部套件）：`DUEL_DB=/tmp/accusation-duels.sqlite node remote/serve.cjs`，開啟 `http://127.0.0.1:8787/remote.html`。測第二個席位請用另一個瀏覽器或私密視窗。
- GitHub Pages 仍是靜態網站；遠端房間需要獨立的伺服器，不會在 GitHub Pages 啟動。伺服器建置：`node tools/build-remote.cjs dist/server/index.js`，搭配 D1 `DB` 綁定與 [房間資料表遷移](remote/migrations/0000_duel_rooms.sql)。根網址即為房間頁入口。正式公開前先以兩台裝置開局。
- 房間自建立起 24 小時後不可存取，過期資料在下次建立房間時清除。玩家席位金鑰存在當初使用的瀏覽器；清除網站資料、換裝置或關閉私密瀏覽後，沒有帳號可找回席位。邀請一旦被使用即失效。房間沒有公開列表，請只把邀請貼給同行玩家。
- `remote/game.cjs` 的 `ENGINE` 標記決策紀錄相容性；若引擎、牌表、亂數或選項順序變更會改變重播，更新此值，舊房停止而不猜測或重新判輸贏。單人存檔不受此模式影響。
