# 個別裁定與證據等級
紙本整理依據玩家提供的 13 張照片。下表原先採用專案已記錄的查卡結果（基準 d6567d4、29add76）；本頁另列後續直接複核的外部證據。外部卡面及 QA 都不是紙本通則，不標為 paper_verified。

|項目|既有專案記錄|來源|
|---|---|---|
|放逐者|可分配進主12或副8的一般牌位置；不重複卡號。非紙本基礎格式的一部分|[放逐者QA](https://accusation-card-tool.pages.dev/#/qa/%E6%94%BE%E9%80%90%E8%80%85)|
|神隱修士 fox06、遺忘神龕 fox20|自身效果成立且未遭控訴時可直接完成場上儀式，不需目標原條件|[白狐神社QA](https://accusation-card-tool.pages.dev/#/qa/%E7%99%BD%E7%8B%90%E7%A5%9E%E7%A4%BE)|
|精心燉煮 kit23|目標儀式須符合條件，不可直接套用白狐裁定|[單卡](https://accusation-card-tool.pages.dev/card/kit23/)|
|罪惡供品|變罪惡失去供品能力後不能再被一般襲擊，可由聖戰攻擊|[禁忌廚房QA](https://accusation-card-tool.pages.dev/#/qa/%E7%A6%81%E5%BF%8C%E5%BB%9A%E6%88%BF)|
|聖戰單獨襲擊限制|mot09、exi33 有單獨襲擊限制，不能假設所有聖戰能共同襲擊|[逐光者QA](https://accusation-card-tool.pages.dev/#/qa/%E9%80%90%E5%85%89%E8%80%85)、[exi33](https://accusation-card-tool.pages.dev/card/exi33/)|
|灰燼|現有索引13張含灰燼，14枚印刷符號，kit07雙灰燼；未見獨立支付通則|[索引](https://accusation-card-tool.pages.dev/cards.json)|
|星塵額外效果|既有機制紀錄指出基本效果無法做完不代表星塵分支一律取消；須逐卡核實適用範圍|[通用規則QA](https://accusation-card-tool.pages.dev/#/qa/%E9%80%9A%E7%94%A8%E8%A6%8F%E5%89%87)|
|進化樣本-鼠王 vir24|災厄3、星塵5；既有記錄為先除外己方一信徒，再除外場上同聲量信徒；星塵時己方除外信徒數嚴格大於全場信徒數則勝|[單卡](https://accusation-card-tool.pages.dev/card/vir24/)|
|蠱祖降臨 cen24|災厄5、星塵8；既有記錄為抽1棄2，星塵時己方野性數嚴格大於敵方場上信徒數則勝|[單卡](https://accusation-card-tool.pages.dev/card/cen24/)|

## 飛升校訂
P13已確認通用支付區域、每張牌只供一符號、打出前支付、僅行動進場、不能控訴。research/mechanics.json 已補錄通用程序。cen11 只是提供飛升替代符號的牌，不能只因提及飛升就當成飛升信徒。減免下限、分配順序、支付期間連帶觸發及特殊素材互動仍待裁定。

## 驗收案例的外部來源複核

以 [原站卡牌資料](https://accusation-card-tool.pages.dev/cards.json) 和 [公開問答資料](https://accusation-card-tool.pages.dev/assets/qaData-DIH7V_iD.js) 直接複核。卡牌 SHA-256 與 [卡牌資料索引](../data/card-rules/index.json) 相同；問答資料 SHA-256 為 `f5c6a63e97e6889b3ac5102d9f2bd8264604ddbb2fc197594f73e8a4f5ff4561`。

|案例|核對來源|驗證範圍|
|---|---|---|
|QA-01|[白狐神社 QA 第 1 題](https://accusation-card-tool.pages.dev/#/qa/%E7%99%BD%E7%8B%90%E7%A5%9E%E7%A4%BE)|神隱修士、遺忘神龕各自的效果成立且未被控訴時，不需再檢查目標儀式的原條件。|
|QA-02|[精心燉煮](https://accusation-card-tool.pages.dev/card/kit23/)|卡面要求目標儀式已滿足自身條件；不套用白狐的例外。|
|QA-03|[禁忌廚房 QA 第 2 題](https://accusation-card-tool.pages.dev/#/qa/%E7%A6%81%E5%BF%8C%E5%BB%9A%E6%88%BF)|罪惡狀態使供品失去可被一般襲擊的特性；聖戰另依其襲擊資格判定。|
|QA-04|[進化樣本-鼠王](https://accusation-card-tool.pages.dev/card/vir24/)、[蠱祖降臨](https://accusation-card-tool.pages.dev/card/cen24/)|兩張都採嚴格大於，不包含相等；左右兩側計數對象各自依卡面。|

[通用規則 QA](https://accusation-card-tool.pages.dev/#/qa/%E9%80%9A%E7%94%A8%E8%A6%8F%E5%89%87) 另確認：控訴時效果先於進場（第 3 題）；未被控訴才選目標（第 9 題）；先處理新觸發、之後回到原效果（第 16 題）；基本效果無法繼續時，仍處理已取得資格的額外星塵效果（第 20 題）。這些核對不涵蓋每張牌的替代時機或多重例外。

## 玩家確認的補充裁定

正常打出的信徒，詠頌遭控訴只取消該次有災厄的效果，不取消獨立的進場駐守或解構。以本次玩家確認用於對戰模型；不將其註記為原站 QA 原文。

- 回合末抽2張時，牌庫只剩1張就抽完最後1張，不在此步驟判負。牌庫用盡的判定仍在該玩家的回合末儀式步驟。來源：玩家確認，未標為原站 QA。

- 焚香師（fox07）先鎖定荒野被破壞前的總守護，包含駐守加成；再處理荒野離場。成功破壞後，這個數值用於判定最多兩名敵方信徒的合計聲量上限。來源：玩家確認，未標為原站 QA。

- 櫻華（fox14）可照常參與襲擊，包含結靈發起的襲擊；成功結算後不變為罪惡，下一次符合襲擊條件時仍可參與。其他一起襲擊的信徒照常處理罪惡，普通襲擊也仍須付行動。這項玩家確認裁定不延伸到控訴。
- 鴉雛（cro14）在聲量足夠且其他條件合法時可正常控訴，先使原災厄效果失效，照常進場但不變為罪惡；也可正常襲擊，結算後不變為罪惡，後續符合條件時可再次參與。這是本專案玩家確認的個別裁定，不視為其他免疫牌的通則。

## 待核事項
- 上述範圍之外的卡牌版本、特殊開局效果與未核對的個別裁定。
- 2v2控訴隊友資格與多人特勝。
- 其他牌的罪惡免疫與襲擊交互作用、聲量動態修正／最低值、獻祭與附著的特殊離場事件。
- 未確定情況不得擅自填入常數、默認規則或勝率。

詳見 [現有結構化機制](../research/mechanics.json) 與 [卡牌資料說明](../research/README.md)。
