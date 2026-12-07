# 個別裁定與證據等級
本次直接核讀的是玩家紙本13張照片。下列外部裁定來自現有專案已記錄的查卡結果（基準 d6567d4、29add76），並非本次重新連線逐條核實；不得將其標為 paper_verified。原始來源連結供後續複核。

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
P13已確認通用支付區域、每張牌只供一符號、打出前支付、僅行動進場、不能控訴。先前 research/mechanics.json 的通用程序未知標記應按本次紙本補錄。cen11 只是提供飛升替代符號的牌，不能只因提及飛升就當成飛升信徒。減免下限、分配順序、支付期間連帶觸發及特殊素材互動仍待裁定。

## 待核事項
- 原站各QA逐條比對與卡牌版本、特殊開局效果。
- 牌庫僅剩1張時抽2的具體結算、2v2控訴隊友資格與多人特勝。
- 襲擊時不能變罪惡的信徒、聲量動態修正／最低值、獻祭與附著的特殊離場事件。
- 未確定情況不得擅自填入常數、默認規則或勝率。

詳見 [現有結構化機制](../research/mechanics.json) 與 [卡牌資料說明](../research/README.md)。
