# 《控訴》1v1 對戰引擎

213 張有對應執行器與逐卡來源，不代表所有特殊交互作用已獲裁定。未知分支會停止，不計勝負；不是 2v2 引擎。執行 `node duel/match.cjs coverage-all` 可取得完整清冊。

## 早期白狐基線

**本節原始基線只比較這兩副牌。** 正常牌組各 24 張，聯集是白狐全 24 張，加自訂牌表選用的鴉教團 8 張。牌表直接讀取現行卡牌索引與「穩穩蓋場」牌表。兩邊採完全相同的公開資訊啟發式玩家，不是實戰紀錄，也不代表最優打法。

- **通用裁定以對應版本的紙本原文為準。** 查閱 [紙本手冊與證據順序](../rules/COMPLETE_RULEBOOK.md#裁定優先順序)；[rules.json](../rules/rules.json) 是結構化轉錄，不能覆蓋紙本。原卡與官方 QA 只補充明確適用的個別例外，詳見 [結算](../rules/TIMING_AND_RESOLUTION.md) 與 [裁定](../rules/RULINGS.md)。
- `state.cjs` 執行共用牌區、行動、控訴窗、動態數值、守護關係與儀式程序；各組卡牌在獨立模組註冊經查核的執行器。空的處理器只用於兩張明載無效果的地點。
- `policy.cjs` 依自身手牌、公開場面及規則合法的候選選牌。兩副牌採相同策略；抽牌與隨機棄牌各使用所屬牌組的種子串流。每個種子交換先後手各跑一次。全知的事件檔供事後核對，不提供對手隱藏手牌給決策條件。
- `match.cjs` 建立可重現的對局。對決策及事件序列計 SHA-256；各局可用種子與先手重播並取得完整紀錄。規則不明、效果未註冊或達到動作上限時，記為未完成，沒有勝方。內部斷言失敗會中止測試；不算作遊戲敗北。配對批次有未決局時，不輸出單一勝率。
- 櫻華仍可參與襲擊，結算後不變為罪惡，下次符合條件可再襲擊（玩家確認）；其他尚未核對的免疫交互作用不外推。局部歧義只有在實際會改變結算時停止；原站已明示的特例不視為未知。正常打出的燈籠巡遊即使詠頌被控訴，仍可啟動駐守（玩家確認）。玩家也確認回合末抽牌不足時只抽至牌庫用盡，非立即判負。焚香師的聲量上限採荒野被破壞前的總守護，包含駐守（玩家確認）。

## 重跑

從儲存庫根目錄執行，無須外部套件：

```sh
node --test tests/*.test.cjs
node tools/verify-research.mjs
node duel/match.cjs coverage
node duel/match.cjs one 1 original        # 另一方向用 custom
node duel/match.cjs batch 10 1
node duel/match.cjs batch 100 6
node duel/match.cjs batch 1000 56
node duel/match.cjs batch 1000 556
node duel/match.cjs batch 1000 1056
node duel/report.cjs /tmp/white-fox-report
```

本次已發佈 [實際執行結果與逐局紀錄](../review/white-fox-pilot/RESULTS.md)。沒有用未決場次或單場結果估算勝率。


## 擴充試驗

每個教團的卡牌覆蓋表與固定種子試驗另存於 `review/`。依序見[疫病中心](../review/virus-pilot/lantern/RESULTS.md)與[紫靈山](../review/cinnabar-pilot/RESULTS.md)。其後接入[放逐者 21 張](../review/exiles-pilot/RESULTS.md)，合計 213 張。放逐者只占自訂牌組的普通卡格，不存在放逐者原裝牌組。

紫靈山：1v1 引擎已有可驗證的[飛升基礎支付與禁止控訴／效果進場測試](../tests/duel-ascension.test.cjs)。已核實的飛升減免、素材連結和離場順序見[紫靈山裁定](../rules/RULINGS.md#紫靈山紙本優先核對)；其他未確認個案仍明確停止，不納入勝負。

最新疫病中心補充：感染的聖女、寄生及救贖三項已確認；見[裁定與回歸](../review/virus-confirmations/RESULTS.md)。
