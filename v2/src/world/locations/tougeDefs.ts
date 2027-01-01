// 台灣四大真實跑山名道（北宜公路台9線、蘇花公路台9丁清水斷崖、136縣道赤崁頂、台7乙線8.2K追焦彎）
// 皆基於真實 WGS84 台灣地理方位與真實海拔走勢等比例映射為 14~20km 無死路閉合大環線
import { clamp, fbm2, ridge2, smoothstep } from '../../core/math.ts';
import type { LocationDef } from './defs.ts';

/**
 * 1. 北宜公路（台9線 坪林・財茂彎・石牌縣界 538m・九彎十八拐下頭城）：
 * 東側 (+X) 為開闊蘭陽平原與太平洋（遠海聳立真實龜山島雙峰輪廓）；
 * 西側 (-X) 為雪山山脈北段丘陵茶園，海拔自坪林 210m 爬升至石牌縣界 538m，再以九彎十八拐盤降蘭陽平原！
 */
function beiyiRawHeight(x: number, z: number): number {
  const shoreX = 2450 + Math.sin(z * 0.00085) * 260;
  // 蘭陽沖積平原（x ∈ [1150, shoreX] 平緩降入太平洋）
  const plainMask = smoothstep(shoreX + 120, shoreX - 240, x);
  // 雪山山脈斷層崖（x ≈ 1150 往西拔起至石牌 538m，對應九彎十八拐陡降山坡！）
  const escarpment = smoothstep(1250, -350, x) * 485;
  // 西側坪林茶鄉丘陵緩降與遠方高嶺
  const inlandHills = smoothstep(-350, -3200, x) * 140;
  const pinglinValley = Math.exp(-Math.pow((x + 1950) / 850, 2)) * 210;
  const spurs = ridge2(x * 0.00072 + 1.1, z * 0.00072 - 0.6, 4) * 165 * smoothstep(1350, -150, x);
  const micro = fbm2(x * 0.0026, z * 0.0026, 3) * 16 * plainMask;

  // 太平洋上真實「龜山島」（位於頭城外海東南方，龜頭 + 龜甲雙峰）
  const gBody = Math.exp(-(Math.pow(x - 6200, 2) + Math.pow(z - 420, 2)) / (520 * 520)) * 398;
  const gHead = Math.exp(-(Math.pow(x - 5650, 2) + Math.pow(z - 680, 2)) / (240 * 240)) * 235;
  const guishanIsland = gBody + gHead;

  const landH = 8 * plainMask + escarpment + inlandHills - pinglinValley + spurs + micro;
  const seaFloor = -18 * (1 - plainMask);
  return Math.max(-20, landH + seaFloor) + guishanIsland;
}

/**
 * 2. 蘇花公路（台9丁線 和仁・清水斷崖・匯德・崇德）：
 * 西側 (-X) 拔起百米近垂直花蓮大理石絕壁（清水山系直衝 1150m+）；
 * 公路沿 x ≈ 0~140 懸壁半山腰（海拔 68~145m）蜿蜒緊貼斷崖與太平洋牛奶海！
 */
function suhuaRawHeight(x: number, z: number): number {
  const coastX = 165 + Math.sin(z * 0.00125) * 95 + Math.cos(z * 0.0029 + 0.5) * 42;
  const landMask = smoothstep(coastX + 110, coastX - 210, x);
  // 清水斷崖壯麗大理石陡崖（緊貼海岸往西急升，形成台灣八景清水斷崖絕壁）
  const cliffFace = Math.pow(smoothstep(coastX + 10, coastX - 950, x), 1.15) * 540;
  const qingshuiPeak = Math.pow(smoothstep(coastX - 900, coastX - 4200, x), 1.25) * 760;
  const ridges = ridge2(x * 0.00078 - 2.2, z * 0.00078 + 1.4, 4) * 210 * smoothstep(coastX - 80, coastX - 650, x);
  const detail = fbm2(x * 0.0034, z * 0.0034, 3) * 18 * landMask;

  // 大清水溪出海口天然凹灣（z ≈ 420）與崇德礫石海灣（z ≈ 2550）
  const cove1 = Math.exp(-Math.pow((z - 420) / 380, 2)) * smoothstep(coastX - 380, coastX + 60, x);
  const cove2 = Math.exp(-Math.pow((z - 2550) / 480, 2)) * smoothstep(coastX - 460, coastX + 60, x);
  const coveCut = clamp(cove1 + cove2, 0, 1);

  const landH = (cliffFace + qingshuiPeak + ridges + detail + 10 * landMask) * (1 - coveCut * 0.82);
  const seaFloor = -18 * (1 - landMask) - coveCut * 9;
  return Math.max(-22, landH + seaFloor);
}

/**
 * 3. 136 縣道（台中太平一江橋 → 連續髮夾彎 → 赤崁頂 1175m）：
 * 西側 (-X) 為太平頭汴坑溪谷（海拔 ~250m）；
 * 往東 (+X) 連續盤山爬升至稜線最高點「赤崁頂」（x ≈ 0, z ≈ 0，海拔 1175m）俯瞰台中盆地與中央山脈雲海！
 */
function tw136RawHeight(x: number, z: number): number {
  const baseValley = 240;
  // 東西向中脊山脈（x ≈ 200 處為赤崁頂 1175m 高點稜線，東西兩側形成深谷與連環髮夾山坡）
  const ridgeProfile = Math.exp(-Math.pow((x - 180) / 1450, 2)) * 845;
  const chikanPeak = Math.exp(-(Math.pow(x - 40, 2) + Math.pow(z + 60, 2)) / (640 * 640)) * 125;
  const farMountains = smoothstep(2600, 5800, Math.hypot(x - 1200, z)) * 420 * ridge2(x * 0.00046, z * 0.00046, 4);
  const spurs = ridge2(x * 0.00085 + 3.1, z * 0.00085 - 1.7, 4) * 145;
  const hills = fbm2(x * 0.0024, z * 0.0024, 3) * 28;
  return baseValley + ridgeProfile + chikanPeak + spurs * 0.65 + farMountains + hills;
}

/**
 * 4. 台7乙線（三峽湊合橋・五寮・8.2K 追焦彎道・復興三民）：
 * 桃園復興／新北三峽交界的翠綠溪谷中海拔山林（海拔 175m ~ 480m），
 * 地勢流暢起伏、視線開闊，最適合中高速連續 S 彎刷彎與 8.2K 追焦彎！
 */
function tw7bRawHeight(x: number, z: number): number {
  const base = 185;
  // 南側 (+Z 復興三民方向) 緩升至 ~430m，兩側為五寮山／插天山系翠綠山巒
  const southClimb = smoothstep(-2200, 2600, z) * 235;
  const valleyWalls = smoothstep(420, 2100, Math.abs(x)) * 310;
  const spurs = ridge2(x * 0.00072 - 1.5, z * 0.00072 + 2.3, 4) * 165;
  const rolling = fbm2(x * 0.0021, z * 0.0021, 4) * 42;
  const farRange = smoothstep(3200, 6600, Math.hypot(x, z)) * 390 * ridge2(x * 0.00042, z * 0.00042, 4);
  return base + southClimb + valleyWalls + spurs * 0.55 + rolling + farRange;
}

export const TOUGE_LOCATIONS: Record<'beiyi' | 'suhua' | 'tw136' | 'tw7b', LocationDef> = {
  beiyi: {
    id: 'beiyi',
    name: '北宜公路・九彎十八拐',
    subtitle: 'BEIYI · 台9線北宜公路・石牌 538m & 龜山島海景',
    region: '新北坪林 ↔ 宜蘭頭城 · 19km 財茂彎・海倫咖啡・九彎十八拐大環線',
    badge: '台9線 · 19km',
    defaultAtmosphere: 'taimali_sunrise',
    primaryMode: 'drive',
    worldExtent: 24000,
    oceanLevel: 0,
    cloudSeaY: 980,
    rivers: [
      {
        id: 'beishi_river',
        name: '坪林北勢溪',
        width: 72,
        depth: 6.2,
        color: 0x1a7778,
        flowSpeed: 0.25,
        points: [
          { x: -1180, z: -2650 },
          { x: -1760, z: -1620 },
          { x: -2020, z: -480 },
          { x: -1880, z: 760 },
          { x: -2250, z: 2150 },
          { x: -2680, z: 3250 }
        ]
      }
    ],
    road: {
      id: 'tw_9_beiyi',
      name: '台9線 北宜公路（坪林・財茂彎・石牌縣界・九彎十八拐）',
      closed: true,
      width: 10.6,
      shoulder: 2.2,
      maxGrade: 0.095,
      deckOffset: 0.45,
      spawnFraction: 0.24, // 出生於石牌縣界／海倫咖啡前，直入九彎十八拐俯瞰龜山島！
      waypoints: [
        // 坪林茶園起點 → 財茂彎連續 S 彎爬升至石牌縣界 538m
        { x: -2150, z: -1450 },
        { x: -1620, z: -980 },
        { x: -1180, z: -1240 },
        { x: -720, z: -760 },
        { x: -340, z: -980 },
        { x: -60, z: -460 },
        { x: -140, z: 40 }, // 石牌縣界／海倫咖啡制高點
        // 九彎十八拐經典連續之字髮夾下坡段（面向蘭陽平原與龜山島！）
        { x: 240, z: 280 },
        { x: 560, z: -80 },
        { x: 420, z: 620 },
        { x: 860, z: 340 },
        { x: 720, z: 1060 },
        { x: 1180, z: 820 },
        { x: 1060, z: 1540 },
        { x: 1580, z: 1420 },
        // 蘭陽平原頭城濱海景觀段 → 經北側丘陵返程回坪林
        { x: 1920, z: 2150 },
        { x: 1420, z: 2780 },
        { x: 380, z: 2860 },
        { x: -760, z: 2540 },
        { x: -1640, z: 1860 },
        { x: -2180, z: 880 },
        { x: -2360, z: -380 }
      ]
    },
    rawHeight: beiyiRawHeight,
    floraStyle: 'subtropical',
    landmarkSFraction: 0.25
  },

  suhua: {
    id: 'suhua',
    name: '蘇花公路・清水斷崖',
    subtitle: 'SUHUA · 台9丁線 清水斷崖大理石絕壁 & 太平洋牛奶海',
    region: '花蓮和平 ↔ 崇德 · 17.5km 斷崖貼壁・4 座防落石明隧道大環線',
    badge: '台9丁 · 17.5km',
    defaultAtmosphere: 'taimali_sunrise',
    primaryMode: 'drive',
    worldExtent: 24000,
    oceanLevel: 0,
    cloudSeaY: 1450,
    rivers: [
      {
        id: 'daqingshui_river',
        name: '大清水溪',
        width: 86,
        depth: 6.8,
        color: 0x22939c,
        flowSpeed: 0.3,
        points: [
          { x: -2250, z: 280 },
          { x: -1280, z: 380 },
          { x: -340, z: 420 },
          { x: 380, z: 440 }
        ]
      }
    ],
    road: {
      id: 'tw_9d_suhua',
      name: '台9丁線 蘇花公路（和仁・清水斷崖・匯德明隧道・崇德）',
      closed: true,
      width: 10.8,
      shoulder: 2.0,
      maxGrade: 0.082,
      deckOffset: 0.5,
      spawnFraction: 0.16, // 出生於清水斷崖臨海經典段，左絕壁右牛奶海直入明隧道！
      waypoints: [
        // 東側貼崖經典臨海台9丁主線（高懸太平洋上空 70~135m）
        { x: -20, z: -2950 },
        { x: 45, z: -2120 },
        { x: -35, z: -1360 },
        { x: 60, z: -640 },
        { x: 18, z: -40 },
        { x: 155, z: 430, minY: 22.0 }, // 大清水溪跨谷海景橋
        { x: 25, z: 980 },
        { x: 85, z: 1620 },
        { x: 165, z: 2380, minY: 16.5 }, // 崇德海灣景觀高架橋
        { x: 40, z: 3180 },
        // 崇德折返 → 西側蘇花改聯絡高架／山腰景觀道回環和仁
        { x: -640, z: 3580 },
        { x: -1380, z: 3020 },
        { x: -1460, z: 1960 },
        { x: -1240, z: 860 },
        { x: -1420, z: -260 },
        { x: -1180, z: -1420 },
        { x: -1320, z: -2540 },
        { x: -680, z: -3220 }
      ]
    },
    rawHeight: suhuaRawHeight,
    floraStyle: 'coastal',
    landmarkSFraction: 0.21
  },

  tw136: {
    id: 'tw136',
    name: '136 縣道・太平赤崁頂',
    subtitle: 'ROUTE 136 · 台中太平 136 縣道・赤崁頂 1175m 跑山聖地',
    region: '台中太平 ↔ 南投國姓 · 16.5km 連環髮夾彎直攻赤崁頂大環線',
    badge: '市136 · 16.5km',
    defaultAtmosphere: 'wuling_dusk',
    primaryMode: 'drive',
    worldExtent: 18000,
    cloudSeaY: 820,
    rivers: [
      {
        id: 'toubiankeng_creek',
        name: '頭汴坑溪',
        width: 58,
        depth: 6.0,
        color: 0x1d7c84,
        flowSpeed: 0.27,
        points: [
          { x: -1420, z: -2250 },
          { x: -1680, z: -1120 },
          { x: -1820, z: 140 },
          { x: -1620, z: 1380 },
          { x: -1950, z: 2480 }
        ]
      }
    ],
    road: {
      id: 'tw_136_chikanding',
      name: '市道136線 太平跑山聖地（一江橋・連環髮夾・赤崁頂 1175m）',
      closed: true,
      width: 9.8,
      shoulder: 2.0,
      maxGrade: 0.112,
      deckOffset: 0.45,
      spawnFraction: 0.22, // 出生於攻頂連環髮夾彎，幾百公尺直衝赤崁頂經典紅字石碑！
      waypoints: [
        // 太平頭汴坑溪谷起跑 → 連環髮夾彎攻頂赤崁頂 1175m
        { x: -1860, z: -880 },
        { x: -1380, z: -520 },
        { x: -1120, z: -920 },
        { x: -760, z: -380 },
        { x: -540, z: -760 },
        { x: -240, z: -220 },
        { x: 40, z: -60 }, // 赤崁頂 1175m 觀景台最高點！
        // 國姓側盤山稜線高速彎道 → 南側翠綠山谷聯絡道回太平（總長 15.5+ km 無死路大環線）
        { x: 540, z: 220 },
        { x: 1120, z: -180 },
        { x: 1780, z: 360 },
        { x: 2380, z: 1180 },
        { x: 1860, z: 2280 },
        { x: 740, z: 2680 },
        { x: -580, z: 2480 },
        { x: -1680, z: 1960 },
        { x: -2360, z: 980 },
        { x: -2420, z: -180 }
      ]
    },
    rawHeight: tw136RawHeight,
    floraStyle: 'subtropical',
    landmarkSFraction: 0.29
  },

  tw7b: {
    id: 'tw7b',
    name: '台7乙線・8.2K 追焦彎',
    subtitle: 'ROUTE 7B · 三峽五寮 ↔ 復興三民・台7乙 8.2K 追焦聖地',
    region: '新北三峽 ↔ 桃園復興 · 15.8km 中高速連續 S 彎・追焦彎大環線',
    badge: '台7乙 · 15.8km',
    defaultAtmosphere: 'wuling_dusk',
    primaryMode: 'drive',
    worldExtent: 18000,
    cloudSeaY: 760,
    rivers: [
      {
        id: 'wuliao_creek',
        name: '三峽五寮溪',
        width: 54,
        depth: 5.8,
        color: 0x1b767c,
        flowSpeed: 0.26,
        points: [
          { x: -420, z: 2850 },
          { x: -560, z: 1620 },
          { x: -440, z: 320 },
          { x: -620, z: -980 },
          { x: -380, z: -2350 }
        ]
      }
    ],
    road: {
      id: 'tw_7b_sanxia',
      name: '台7乙線 跑山聖地（三峽湊合橋・五寮・8.2K 追焦彎・復興三民）',
      closed: true,
      width: 11.2,
      shoulder: 2.3,
      maxGrade: 0.078,
      deckOffset: 0.42,
      spawnFraction: 0.21, // 出生於五寮高速 S 彎，前方就是經典 8.2K 追焦大彎！
      waypoints: [
        // 三峽湊合橋 → 五寮中高速流暢 S 彎 → 8.2K 追焦大彎 → 復興三民
        { x: -160, z: -2420 },
        { x: 140, z: -1780 },
        { x: -180, z: -1160 },
        { x: 220, z: -560 },
        { x: -120, z: -40 },
        { x: 310, z: 460 }, // 8.2K 經典追焦大彎！
        { x: -140, z: 1020 },
        { x: 260, z: 1620 },
        { x: -60, z: 2280 },
        // 三民圓環折返 → 經東側角板山林蔭大道平滑回三峽
        { x: 640, z: 2680 },
        { x: 1480, z: 2240 },
        { x: 1860, z: 1260 },
        { x: 1620, z: 180 },
        { x: 1840, z: -980 },
        { x: 1420, z: -2060 },
        { x: 680, z: -2640 }
      ]
    },
    rawHeight: tw7bRawHeight,
    floraStyle: 'subtropical',
    landmarkSFraction: 0.26
  }
};
