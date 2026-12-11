# 墓地資源：電腦出牌、留牌與控訴驗收

基底：`1e3b59a430e12a5f7740a9784ab3c770373b1abe`。檢查 213 張結構化卡牌中涉及己方棄牌區的資料，並用引擎對照代表互動。以下 47 張是以棄牌區為來源、資源或計數的策略盤點，不包括單純讓牌進棄牌區的所有手段。另將灰眼童等產生資源的牌、合法目標與具體代價配對。不表示 47 張已接入新的 AI，也不是模擬勝率。

| 教團／模組 | 墓地資源牌（原卡連結） |
|---|---|
| 鴉教團 | [第十三夜](https://accusation-card-tool.pages.dev/card/cro01/)、[黑色葬禮](https://accusation-card-tool.pages.dev/card/cro02/)、[失眠掘墓人](https://accusation-card-tool.pages.dev/card/cro09/)、[鐘塔守衛](https://accusation-card-tool.pages.dev/card/cro12/)、[鴉雛](https://accusation-card-tool.pages.dev/card/cro14/)、[羽墓園](https://accusation-card-tool.pages.dev/card/cro19/)、[湖畔墓園](https://accusation-card-tool.pages.dev/card/cro20/) |
| 白狐神社 | [雪白尾](https://accusation-card-tool.pages.dev/card/fox01/)、[神巫](https://accusation-card-tool.pages.dev/card/fox05/)、[本殿](https://accusation-card-tool.pages.dev/card/fox19/)、[魂燈](https://accusation-card-tool.pages.dev/card/fox22/) |
| 門教團 | [鑰匙持有人](https://accusation-card-tool.pages.dev/card/dor01/)、[概念術士](https://accusation-card-tool.pages.dev/card/dor09/)、[Δ議會博士](https://accusation-card-tool.pages.dev/card/dor11/)、[門物質研究間](https://accusation-card-tool.pages.dev/card/dor16/)、[研究室中庭](https://accusation-card-tool.pages.dev/card/dor17/)、[整理資料](https://accusation-card-tool.pages.dev/card/dor23/) |
| 瘋人院 | [院長](https://accusation-card-tool.pages.dev/card/asy01/)、[艾德與比利](https://accusation-card-tool.pages.dev/card/asy06/)、[主治醫師](https://accusation-card-tool.pages.dev/card/asy14/) |
| 逐光者 | [搬運者](https://accusation-card-tool.pages.dev/card/mot15/)、[誘蛾林道](https://accusation-card-tool.pages.dev/card/mot18/)、[點亮燈火](https://accusation-card-tool.pages.dev/card/mot24/) |
| 禁忌廚房 | [廚餘回收](https://accusation-card-tool.pages.dev/card/kit03/)、[臃腫肉團](https://accusation-card-tool.pages.dev/card/kit09/)、[餐廚學徒](https://accusation-card-tool.pages.dev/card/kit10/)、[洗碗工](https://accusation-card-tool.pages.dev/card/kit12/)、[屠宰場](https://accusation-card-tool.pages.dev/card/kit17/)、[冷藏櫃](https://accusation-card-tool.pages.dev/card/kit19/) |
| 疫病中心 | [感染的聖女](https://accusation-card-tool.pages.dev/card/vir07/)、[解剖師](https://accusation-card-tool.pages.dev/card/vir08/)、[隱密製藥廠](https://accusation-card-tool.pages.dev/card/vir14/)、[起源地探索](https://accusation-card-tool.pages.dev/card/vir18/) |
| 紫靈山 | [黑蟾法師](https://accusation-card-tool.pages.dev/card/cen01/)、[黃石](https://accusation-card-tool.pages.dev/card/cen06/)、[養殖者](https://accusation-card-tool.pages.dev/card/cen08/)、[霜蟾](https://accusation-card-tool.pages.dev/card/cen10/)、[還魂橋](https://accusation-card-tool.pages.dev/card/cen17/)、[百蠱堂](https://accusation-card-tool.pages.dev/card/cen18/)、[蠱丹法](https://accusation-card-tool.pages.dev/card/cen21/)、[轉生術](https://accusation-card-tool.pages.dev/card/cen22/) |
| 放逐者 | [竊密者](https://accusation-card-tool.pages.dev/card/exi05/)、[盜火賊](https://accusation-card-tool.pages.dev/card/exi09/)、[追書者地窖](https://accusation-card-tool.pages.dev/card/exi10/)、[亡途鐵道](https://accusation-card-tool.pages.dev/card/exi13/)、[荊棘墓園](https://accusation-card-tool.pages.dev/card/exi14/)、[不穩定召喚](https://accusation-card-tool.pages.dev/card/exi17/) |

## AI 評分契約

1. **按牌組與可知狀態，而非教團名或卡名加分。** 查看己方公開區域、自己手牌、已知構築及合法行動。構築中有回收牌但尚未可用，只記長期價值，不當成下一步必然收益；不可偷看對方手牌或任一牌庫順序。
2. **把墓地看成幾種互斥用途。** 回牌到手、直接進場、施放附著魔法、直接觸發基本效果、獻祭／除外支付、洗回牌庫、維持儀式／聲量門檻，分項看。依種類、等級或聲量、符號、星塵、當前行動數及目標決定能否兌現。取回同一張牌不能同時計入另一個仍需要它留在墓地的效果。
3. **保留唯一高聲量答案，與立即收益比較。** 比較直接打出、繼續留手、控訴與不控訴。灰眼童預設留手；只有確實有必須即刻移除的地點、回合內還能合法襲擊、灰眼童的聲量能改變結果時，才考慮主動下場。控訴時破壞己方信徒要計目前場面損失、死亡效果、墓地用途與可回收性，不等同於白送，也不是一律有利。
4. **對實際構築做反例檢查。** 黑色葬禮、廚餘回收與湖畔墓園的計數對象不同；鐘塔守衛僅收地點；失眠掘墓人限聲量不大於 3 的信徒，有墓園才額外詠頌；紫靈山黃石只在控訴時計入己方墓地魔法。一般棄牌不等於移除場上符號；除外與獻祭也不可混作進墓。同時避免把回收當作一定能合法結算的連段。

## 已驗證的三個局面

- **鴉＋禁忌廚房：** 灰眼童（聲量 5）控訴災厄 4 的魂燈，將己方鴉司祭送進棄牌區；下一個鴉回合的失眠掘墓人能把它收回。證明阻斷與備料可同時成立，而不需場上沒有信徒。
- **禁忌廚房＋鴉：** 廚餘回收達九張時已就緒；抽走其中一張至手牌就失去資格。AI 不能只看回收收益。
- **疫病中心＋紫靈山：** 墓地的附著魔法移至手牌時，黃石當下的控訴聲量減一。是否仍能控訴要重新對照災厄。

指令：`node --test tests/grave-resource-study.test.cjs` 三項通過；`node tools/build-battle.cjs`、`node tools/build-battle.cjs --check`、`node --test tests/*.test.cjs` 全部通過（499 項，0 失敗／skip／TODO）。這是引擎與策略設計的底線，不是完整對局或新 AI 部署。後續比較需包含沒有合法回收目標、取回後失去門檻、保留控訴成功和必要立即襲擊，再做同種子交換先後手及獨立複驗。
