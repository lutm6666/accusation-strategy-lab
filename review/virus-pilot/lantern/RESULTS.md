# 慈懷奪取燈籠巡遊：駐守的進場資格

核對玩家提供的紙本「駐守 X」，並用原站規則 PDF 第 3 頁「駐守 X」「控制權」「啟動」交叉比對。燈籠巡遊被慈懷控訴並在啟動駐守前遭奪取：原打出者已失去這張牌，新控制者並未用回合行動打出它，因此不啟動該次進場駐守。這是從紙本條件推導的具體處理，不是一般詠頌被控訴就取消駐守，也不取消後來的明文啟動。本次不外推到解構。

以相同種子交換先後手重跑 2,400 場：**2,399 場合法完局，1 場未決**。原來正常結束的 2,396 場結果及事件雜湊都未改變；新增 3 場完局。剩下鼠王在除外第一名信徒後改變場上聲量的快照問題，未列勝、敗或和。332 項測試全過。

[矩陣](matrix.json)｜[有變動的逐局雜湊](changed.jsonl)｜[一場完整事件](example-completed.json)｜[前輪逐場帳冊](../twisted-library/ledgers/)。

```sh
node --test tests/*.test.cjs
node duel/probe-virus.cjs --archives /tmp/vir-lantern-ledgers /tmp/vir-lantern-events | diff - review/virus-pilot/lantern/matrix.json
```
