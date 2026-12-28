# Skybound Air 2.0 — 架構說明

> 遊玩畫面全面重寫。舊版 `dist/flight.js`（8600+ 行）與 `dist/index.html` 上百支歷史腳本**完全不引用**；
> v2 僅複用舊版已驗證的 `.glb` 機型／車款資產（複製到 `v2/public/models/`），其餘渲染、場景、鏡頭、光影與 HUD 全部從頭編寫。

## 技術棧

| 項目 | 選型 |
| --- | --- |
| 建置 | Vite + TypeScript（`erasableSyntaxOnly`，純物理模組可直接用 Node 原生執行測試） |
| 3D | Three.js r188，WebGL2 4x MSAA PBR 光柵化 + ACES Filmic + PMREM 天空環境光 + UnrealBloom |
| 載具與城市資產 | Draco 高精度真車精模（最高 33.7 萬頂點 + 多層金屬清漆 + 3D 立體十輻鍛造輪圈）+ 超橢圓放樣真機模型 + 台北 177 瓦片 97,340 棟真實 OSM 3D 建築串流 |
| 渲染誠實揭露 | 偵測 WebGPU 可用性並顯示於設定頁；本版統一走 WebGL2 4x MSAA 管線（自訂雙層微法線地形著色器需 `onBeforeCompile`），不宣稱光線追蹤 |
| 測試 | `node --test tests/*.test.ts`（飛行起飛爬升、120 Hz 車輛零沉地、松山跑道/滑行道/停機坪 100% 零樹木、全線公路零樹木、Draco 與 3D 城市資產完整性） |

## 模組分層

```
src/
├─ core/        純函式工具（noise、math）— 無 three 依賴，可單元測試
├─ engine/      Renderer（4x MSAA + 畫質分檔 + 動態解析度 DRS）、Loop、Assets（GLTFLoader + DRACOLoader 快取）、Audio
├─ world/
│  ├─ locations/defs.ts     四大場景純資料：高程函式、台北敦化信義大道與山海路網、松山跑道、出生點
│  ├─ locations/props.ts    場景地標（松山航廈/8座空橋/塔台/停機坪客機、武嶺石碑涼亭、九份立體山城紅燈籠、太麻里海景高架車站）
│  ├─ TaipeiCity.ts         真實大台北 3D 立體城市：近身優先串流 177 塊 OSM 瓦片（97,340 棟多邊形建築 + 4 套台灣本土立面 PBR 材質 + 斜頂/退台塔冠 + 19,335 條街道高架橋 + RCSS 37 條滑行道與 5 大停機坪 + 15 座地標 + 流線車流）
│  ├─ exclusion.ts          五重空間淨空遮罩（跑道帶、機場周界、兩端 1350 m 起降走廊、公路路肩、3D 建築包圍盒 100% 零樹木）
│  ├─ heightfield.ts        最終高程 = 原始地形 + 跑道整平 + 公路走廊切填（與路面同源，杜絕縫隙）
│  ├─ roadPath.ts           閉合環線 Catmull-Rom 樣條（四大 14.5–20 km 環線無死路）、循環坡度限制與空間雜湊最近點查詢（純函式）
│  ├─ WorldSurface.ts       統一地表查詢 sample(x,z) → {y, onRoad, hasGuardrail, surface, grip, roadName}
│  ├─ Terrain.ts            陸空雙層地形：遠景大網格 + 近景串流瓦片（跑到哪讀到哪，每幀限量建構）
│  ├─ terrainShader.ts      高空「衛星拼塊」層 ↔ 低空「都市瀝青格網／山坡露岩程序化 PBR」層，依 AGL 平滑過渡
│  ├─ Roads.ts              貼地閉環公路網格：柏油微紋理、四線道與雙黃線、花崗岩人行道、雙臂路燈、綠底門架、彎道反光標、鋼護欄、雙向 AI 車流
│  ├─ Vegetation.ts         依瓦片串流的 InstancedMesh 樹林／箭竹／草叢
│  ├─ Ocean.ts              海面（High+ 反射水面；Low 為輕量 PBR 動態法線）
│  ├─ riverPath.ts          河流樣條、沿程坡降水位與河床下切（基隆河、淡水河、太麻里溪、金崙溪、金瓜石溪、立霧溪）
│  ├─ Rivers.ts             動態流向波紋河面、淺灘漸層著色、台北河濱防洪堤岸草坡與大直斜張橋地標
│  ├─ Atmosphere.ts         抗眩光軟肩壓縮大氣散射天空、柔金太陽精靈、霧、星空銀河、雲海、雨、天燈、月亮
│  ├─ presets.ts            四套電影光影：太麻里日出／武嶺黃昏／星空銀河雲海／九份雨夜（支援即時亮度倍率）
│  └─ World.ts              場景載入／卸載協調
├─ vehicles/
│  ├─ FlightModel.ts        純物理：客機／戰機／直升機（升力、阻力、推力、失速、地面滑跑、抬輪、起落架收放、墜毀判定）
│  ├─ CarModel.ts           純物理：120 Hz 固定步長、防高速穿出護欄回彈、NITRO 增壓、四輪貼地懸吊、檔位轉速與里程
│  ├─ ProceduralAircraft.ts 超橢圓放樣機身、環繞式曲面風擋、翼型剖面機翼、22 葉渦扇、單/雙輪起落架、F-16V 與 H145
│  ├─ catalog.ts            機型與車款參數（對應 Draco 真車 GLB 與真機規格）
│  ├─ Aircraft.ts / Car.ts  寫實載具組裝（多層金屬清漆、雙樞軸轉向自轉輪組、3D 十輻鍛造輪圈、接觸陰影、台灣車牌、小黃頂燈）
├─ camera/CameraRig.ts      阻尼追尾、駕駛艙、高角航拍、前 3/4、低位貼地、純淨漫遊自動運鏡
├─ input/Input.ts           鍵盤（含 Tab 陸空換乘 / Shift 增壓 / H 車燈 / G 起落架）/ 觸控搖桿 / 手把
├─ ui/                      玻璃質感主選單、飛行/駕駛 HUD、右上即時 GPS 環線小地圖、⇄ 換乘與亮度即時抽屜、設定頁、3D 機庫車庫
└─ game/Game.ts             狀態機：menu → flight / drive / studio，純淨漫遊與 QA 預設
```

## 資料流（每幀）

```mermaid
flowchart LR
  Input --> Game
  Game -->|120 Hz 固定步長| Physics["FlightModel / CarModel"]
  Physics -->|sample x,z| WorldSurface
  WorldSurface --> Heightfield
  WorldSurface --> RoadPath
  Physics --> Visual["Aircraft / Car 視覺"]
  Visual --> CameraRig
  CameraRig --> World["Terrain 串流 / Vegetation / Ocean / Atmosphere"]
  World --> Renderer["Renderer + Bloom + DRS"]
  Game --> UI["HUD / 選單"]
```

## 防沉地保證

1. 路面頂面高度 `deckY` 由 `roadPath` 縱斷面決定；
2. 地形在公路走廊內被整平到 `deckY - 0.3 m`，走廊外 28 m 內平滑過渡（切坡／填方），與路面網格**同源計算**；
3. 路面兩側裙邊向下深插 6 m；
4. 車輛四輪接地點直接取 `WorldSurface.sample()`，車身高度 = 四輪接地平均 + 懸吊，數學上不可能低於路面。

## QA 預設（瀏覽器實機截圖用）

`?qa=menu | takeoff | climb | wuling | jiufen | taimali | pure | studio`，並提供 `qa.html` 以 390×844 iframe 驗證手機版面。
`window.__sky` 暴露遙測：`fps`、`mode`、`agl`、`wheelGap`（輪胎與地表距離）、`errors`。
