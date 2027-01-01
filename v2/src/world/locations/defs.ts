// 四大台灣精修場景純資料定義（高程模型、真實方位角跑道、路網控制點、光影與出生點）
import { DEG2RAD, fbm2, ridge2, smoothstep, clamp } from '../../core/math.ts';
import type { AtmosphereId } from '../presets.ts';
import type { RiverDef } from '../riverPath.ts';

import { TOUGE_LOCATIONS } from './tougeDefs.ts';

export type LocationId =
  | 'songshan'
  | 'beiyi'
  | 'suhua'
  | 'tw136'
  | 'tw7b'
  | 'wuling'
  | 'jiufen'
  | 'taimali';

export interface RunwayDef {
  id: string;
  label: string;
  centerX: number;
  centerZ: number;
  length: number;
  width: number;
  elevation: number;
  /** 跑道主方向（弧度，0=朝北 -Z，PI/2=朝東 +X；RCSS 10/28 真實航向為 92.22°） */
  heading: number;
}

export interface LocationDef {
  id: LocationId;
  name: string;
  subtitle: string; // 電影感純淨漫遊字幕
  region: string;
  badge: string;
  defaultAtmosphere: AtmosphereId;
  /** 區域預設模式 */
  primaryMode: 'flight' | 'drive';
  /** 地形尺寸（遠景大網格覆蓋） */
  worldExtent: number;
  /** 海平面高度（undefined 表示純高山場景無海） */
  oceanLevel?: number;
  /** 雲海基準海拔 */
  cloudSeaY: number;
  /** 跑道（僅機場區域） */
  runway?: RunwayDef;
  /** 河流與溪流水系定義 */
  rivers?: ReadonlyArray<RiverDef>;
  /** 公路定義 */
  road?: {
    id: string;
    name: string;
    closed?: boolean;
    width: number;
    shoulder: number;
    maxGrade: number;
    deckOffset: number;
    waypoints: ReadonlyArray<{ x: number; z: number; minY?: number }>;
    spawnFraction: number;
    wetDefault?: boolean;
  };
  /** 原始地形高程函式（未切填道路/跑道之前） */
  rawHeight: (x: number, z: number) => number;
  /** 植被生態風格 */
  floraStyle: 'urban' | 'alpine' | 'subtropical' | 'coastal';
  /** 地標參考距離（公尺） */
  landmarkSFraction?: number;
}

/**
 * 松山機場與真實大台北盆地地形（對齊 OSM 97,340 棟真實建築座標系）：
 * 原點 (0,0) = 松山機場跑道中心；
 * 台北盆地平坦沖積平原覆蓋 x ∈ [-6800, +5200], z ∈ [-1750, +4650]（容納台北車站、信義 101 z≈3950、大巨蛋、松山、大直）；
 * 北側劍潭山／陽明山系於 z < -1850 拔起，南側象山／四獸山系於 z > +4700 拔起成為 101 壯麗山景背幕。
 */
function songshanRawHeight(x: number, z: number): number {
  // 盆地平坦遮罩（涵蓋完整台北市中心建成區）
  const westOut = smoothstep(-6600, -9600, x);
  const eastOut = smoothstep(4900, 8600, x);
  const northOut = smoothstep(-1750, -5200, z);
  const southOut = smoothstep(4650, 7800, z);
  const basinEdge = clamp(Math.max(westOut, eastOut, northOut, southOut), 0, 1);

  // 北側劍潭山／內湖金面山／陽明山系（基隆河與淡水河河床由 Heightfield 統一依 riverPath 精準下切）
  const northMtn = northOut * (360 + 680 * ridge2(x * 0.00048, z * 0.00048, 4));
  // 東南側象山／四獸山／南港山系（襯托台北 101 天際線）
  const southMtn = southOut * (320 + 610 * ridge2(x * 0.00044 + 4.2, z * 0.00044, 4));
  // 東西遠山輪廓（觀音山／汐止群山）
  const sideMtn = Math.max(westOut, eastOut) * (220 + 490 * ridge2(x * 0.00038 - 2.1, z * 0.00038, 4));

  const micro = fbm2(x * 0.0018, z * 0.0018, 3) * 14 * basinEdge;
  let h = 4.5 + northMtn + southMtn + sideMtn + micro;

  // 東北遠方北海岸外海
  const seaCut = smoothstep(8200, 10800, -z + x * 0.35);
  h = h * (1 - seaCut) - 8 * seaCut;
  return h;
}

/** 合歡山・武嶺 3275m（15.8km 閉合高山稜線環道，雙側俯瞰深谷與金色雲海） */
function wulingRawHeight(x: number, z: number): number {
  const base = 3060;
  const distCenter = Math.hypot(x * 0.72, z * 0.88);
  // 環狀高山鞍部高原（半徑 ~2200m 內維持 2980~3290m 高山箭竹草甸，外圍深切雲海山谷與遠方奇萊群峰）
  const plateauDrop = Math.pow(smoothstep(1850, 3900, distCenter), 1.35) * 680;
  const centralPeak = Math.exp(-(x * x + z * z) / (950 * 950)) * 185;
  const softWaves = fbm2(x * 0.0011 + 2.3, z * 0.0011 - 1.1, 4) * 125;
  const ridges = ridge2(x * 0.00075 + 1.4, z * 0.00075 - 0.9, 4) * 135;
  const farMask = smoothstep(3400, 6800, Math.hypot(x, z));
  const farPeaks = farMask * (240 + 620 * ridge2(x * 0.00048 - 5, z * 0.00048 + 3, 4));
  const detail = fbm2(x * 0.0042, z * 0.0042, 3) * 18;
  return base + centralPeak + softWaves + ridges * 0.55 - plateauDrop + farPeaks + detail;
}

/** 九份・金瓜石・陰陽海山城夜雨（14.5km 山海閉合大環線，面朝基隆嶼與東海） */
function jiufenRawHeight(x: number, z: number): number {
  const shoreX = 310 + Math.sin(z * 0.0013) * 135 + Math.cos(z * 0.0006) * 85;
  const coastEdge = smoothstep(shoreX + 90, shoreX - 380, x);
  const inlandClimb = smoothstep(shoreX - 180, shoreX - 2800, x) * 460;
  const mountain = coastEdge * 145 + inlandClimb;
  const spurs = ridge2(x * 0.001 + 1.7, z * 0.001 - 0.8, 4) * 185 * coastEdge;
  const hills = fbm2(x * 0.0032, z * 0.0032, 3) * 24 * coastEdge;
  const isletDist = Math.hypot(x - 2150, z + 420);
  const islet = Math.exp(-(isletDist * isletDist) / (280 * 280)) * 195;
  const seaFloor = -16 * (1 - coastEdge);
  return Math.max(-20, mountain + spurs + hills + seaFloor) + islet;
}

/** 台東太麻里—多良—金崙山海大環線（17.2km 閉合環島級公路：東側太平洋雙跨海大橋 + 西側柔和階地與海岸山脈翠綠縱谷） */
function taimaliRawHeight(x: number, z: number): number {
  const shoreX = 95 + Math.sin(z * 0.0011) * 72 + Math.sin(z * 0.0027 + 0.8) * 34;
  // 放寬濱海沙灘與緩升階地過渡帶（杜絕高架橋旁出現垂直拉伸灰黑懸崖牆）
  const landMask = smoothstep(shoreX + 120, shoreX - 310, x);
  const terraceSlope = smoothstep(shoreX - 40, shoreX - 1150, x) * 195;
  const highBack = Math.pow(smoothstep(shoreX - 1450, shoreX - 4800, x), 1.35) * 620;
  const ridge = ridge2(x * 0.00058 - 3, z * 0.00058 + 2, 4) * 145 * smoothstep(shoreX - 180, shoreX - 850, x);
  const coastalPlain = landMask * 7.5;
  const detail = fbm2(x * 0.0028, z * 0.0028, 3) * 12 * landMask;
  const islandDist = Math.hypot(x - 5200, z - 600);
  const island = Math.exp(-(islandDist * islandDist) / (760 * 760)) * 290;
  // 兩處開闊柔和天然海灣（對應多良跨海大橋 z≈760 與金崙跨海大橋 z≈3250）
  const bay1 = Math.exp(-Math.pow((z - 760) / 520, 2)) * smoothstep(shoreX - 420, shoreX + 60, x);
  const bay2 = Math.exp(-Math.pow((z - 3250) / 560, 2)) * smoothstep(shoreX - 440, shoreX + 60, x);
  const bayCarve = clamp(bay1 + bay2, 0, 1);
  const h = (coastalPlain + terraceSlope + highBack + ridge + detail) * (1 - bayCarve * 0.86) - 10 * (1 - landMask) - bayCarve * 8.5;
  return h + island;
}

export const LOCATIONS: Record<LocationId, LocationDef> = {
  ...TOUGE_LOCATIONS,
  songshan: {
    id: 'songshan',
    name: '台北松山・信義都會',
    subtitle: 'TAIPEI · 松山機場 RCSS & 信義 101 都會區',
    region: '台北市松山／信義區 · 真實 3D 立體城市',
    badge: '3D 台北城',
    defaultAtmosphere: 'taimali_sunrise',
    primaryMode: 'flight',
    worldExtent: 22000,
    oceanLevel: 0,
    cloudSeaY: 2200,
    runway: {
      id: 'RCSS-10-28',
      label: '跑道 10/28',
      centerX: 0,
      centerZ: 0,
      length: 2605,
      width: 60,
      elevation: 4.5,
      heading: 92.22 * DEG2RAD // 對齊真實 OSM 松山機場 10/28 跑道真航向 92.22°
    },
    rivers: [
      {
        id: 'keelung_river',
        name: '基隆河',
        width: 215,
        depth: 7.2,
        waterY: 1.85,
        color: 0x17627a,
        flowSpeed: 0.18,
        embankment: true,
        points: [
          { x: 7400, z: -260 },
          { x: 5200, z: -520 },
          { x: 3600, z: -760 },
          { x: 2850, z: -640 },
          { x: 1820, z: -540 },
          { x: 780, z: -660 },
          { x: -240, z: -615 },
          { x: -1350, z: -660 },
          { x: -2320, z: -480 },
          { x: -2840, z: -180 },
          { x: -3780, z: -340 },
          { x: -4680, z: -780 },
          { x: -5380, z: -1280 }
        ]
      },
      {
        id: 'tamsui_river',
        name: '淡水河',
        width: 440,
        depth: 8.5,
        waterY: 1.65,
        color: 0x13536d,
        flowSpeed: 0.14,
        embankment: true,
        points: [
          { x: -4750, z: 6200 },
          { x: -5180, z: 4200 },
          { x: -5360, z: 2200 },
          { x: -5440, z: 420 },
          { x: -5380, z: -1280 },
          { x: -5680, z: -3150 },
          { x: -6350, z: -5600 }
        ]
      }
    ],
    road: {
      id: 'taipei_dunhua_xinyi',
      name: '台北都會環城大道（敦化・信義 101・大直・圓山 20km 環線）',
      closed: true,
      width: 16.0,
      shoulder: 2.8,
      maxGrade: 0.045,
      deckOffset: 0.24,
      spawnFraction: 0.58,
      waypoints: [
        { x: 1960, z: 2650 },
        { x: 2450, z: 1350 },
        { x: 2860, z: 320 },
        { x: 2840, z: -640, minY: 13.5 },
        { x: 2150, z: -1060 },
        { x: 920, z: -1120 },
        { x: -380, z: -1080 },
        { x: -1680, z: -1020 },
        { x: -2760, z: -680 },
        { x: -2840, z: 280, minY: 13.5 },
        { x: -2350, z: 960 },
        { x: -1250, z: 860 },
        { x: -340, z: 820 },
        { x: -342, z: 1650 },
        { x: -348, z: 2650 },
        { x: -358, z: 3680 },
        { x: -310, z: 4010 },
        { x: 180, z: 4035 },
        { x: 760, z: 4052 },
        { x: 1340, z: 4062 },
        { x: 1860, z: 3820 }
      ]
    },
    rawHeight: songshanRawHeight,
    floraStyle: 'urban'
  },
  wuling: {
    id: 'wuling',
    name: '合歡山・武嶺',
    subtitle: 'WULING · 合歡山・武嶺 3275m 環山公路',
    region: '南投仁愛 · 台14甲線 16km 高山雲海閉合環線',
    badge: '3,275m · 16km',
    defaultAtmosphere: 'wuling_dusk',
    primaryMode: 'drive',
    worldExtent: 18000,
    cloudSeaY: 2760,
    rivers: [
      {
        id: 'liwu_headwater',
        name: '立霧溪高山源流',
        width: 48,
        depth: 7.5,
        color: 0x1e7894,
        flowSpeed: 0.34,
        points: [
          { x: 1620, z: 1680 },
          { x: 1460, z: 620 },
          { x: 1220, z: -480 },
          { x: 1640, z: -1580 },
          { x: 2680, z: -2480 },
          { x: 3850, z: -3280 }
        ]
      }
    ],
    road: {
      id: 'tw_14a_wuling',
      name: '台14甲線 合歡山・武嶺高山環線',
      closed: true,
      width: 10.2,
      shoulder: 2.2,
      maxGrade: 0.115,
      deckOffset: 0.52,
      spawnFraction: 0.19,
      waypoints: [
        { x: -2450, z: 1480 },
        { x: -1860, z: 1080 },
        { x: -1320, z: 1260 },
        { x: -860, z: 740 },
        { x: -620, z: 260 },
        { x: -280, z: 95 },
        { x: 0, z: 0 },
        { x: 340, z: -120 },
        { x: 760, z: 65 },
        { x: 1280, z: -240 },
        { x: 1880, z: -640 },
        { x: 2480, z: -1220 },
        { x: 2320, z: -2120 },
        { x: 1440, z: -2560 },
        { x: 320, z: -2320 },
        { x: -780, z: -2580 },
        { x: -1840, z: -2140 },
        { x: -2560, z: -1280 },
        { x: -2860, z: -160 },
        { x: -2820, z: 920 }
      ]
    },
    rawHeight: wulingRawHeight,
    floraStyle: 'alpine',
    landmarkSFraction: 0.23
  },
  jiufen: {
    id: 'jiufen',
    name: '九份・金瓜石山城',
    subtitle: 'JIUFEN · 九份老街・金瓜石・陰陽海環線',
    region: '新北瑞芳 · 14.5km 紅燈籠山城與濱海夜雨環線',
    badge: '雨夜 · 14.5km',
    defaultAtmosphere: 'jiufen_rain_night',
    primaryMode: 'drive',
    worldExtent: 16000,
    oceanLevel: 0,
    cloudSeaY: 850,
    rivers: [
      {
        id: 'jinguashi_creek',
        name: '金瓜石溪',
        width: 46,
        depth: 5.8,
        color: 0x16546a,
        flowSpeed: 0.28,
        points: [
          { x: -1680, z: 540 },
          { x: -1020, z: 460 },
          { x: -420, z: 560 },
          { x: 140, z: 620 },
          { x: 560, z: 690 }
        ]
      }
    ],
    road: {
      id: 'jiufen_102',
      name: '市道102 九份老街・金瓜石濱海環線',
      closed: true,
      width: 9.6,
      shoulder: 2.0,
      maxGrade: 0.082,
      deckOffset: 0.42,
      spawnFraction: 0.14,
      wetDefault: true,
      waypoints: [
        { x: -140, z: -1980 },
        { x: 55, z: -1380 },
        { x: 25, z: -860 },
        { x: -35, z: -420 },
        { x: 22, z: -40 },
        { x: -28, z: 320 },
        { x: 35, z: 740 },
        { x: -45, z: 1220 },
        { x: 85, z: 1760 },
        { x: 285, z: 2280 },
        { x: 395, z: 1680, minY: 9.5 },
        { x: 410, z: 740, minY: 10.5 },
        { x: 385, z: -280, minY: 9.5 },
        { x: 320, z: -1280 },
        { x: 195, z: -2120 },
        { x: -380, z: -2460 },
        { x: -880, z: -1820 },
        { x: -760, z: -760 },
        { x: -940, z: 380 },
        { x: -740, z: 1480 },
        { x: -1220, z: 880 },
        { x: -1260, z: -580 },
        { x: -940, z: -1680 }
      ]
    },
    rawHeight: jiufenRawHeight,
    floraStyle: 'subtropical',
    landmarkSFraction: 0.18
  },
  taimali: {
    id: 'taimali',
    name: '台東太麻里海岸',
    subtitle: 'TAIMALI · 太麻里・多良・金崙山海環線',
    region: '台東南迴 · 17.5km 雙跨海高架與海岸山脈閉合環線',
    badge: '山海 · 17.5km',
    defaultAtmosphere: 'taimali_sunrise',
    primaryMode: 'drive',
    worldExtent: 24000,
    oceanLevel: 0,
    cloudSeaY: 1650,
    rivers: [
      {
        id: 'taimali_river',
        name: '太麻里溪',
        width: 112,
        depth: 7.2,
        color: 0x1b7c86,
        flowSpeed: 0.28,
        points: [
          { x: -2950, z: 580 },
          { x: -1950, z: 690 },
          { x: -960, z: 740 },
          { x: -220, z: 770 },
          { x: 280, z: 780 }
        ]
      },
      {
        id: 'jinlun_river',
        name: '金崙溪',
        width: 118,
        depth: 7.6,
        color: 0x197584,
        flowSpeed: 0.26,
        points: [
          { x: -3050, z: 3080 },
          { x: -1980, z: 3220 },
          { x: -920, z: 3260 },
          { x: -180, z: 3260 },
          { x: 340, z: 3250 }
        ]
      }
    ],
    road: {
      id: 'tw_9_taimali',
      name: '台9線 太麻里・多良・金崙山海環線',
      closed: true,
      width: 11.8,
      shoulder: 2.2,
      maxGrade: 0.065,
      deckOffset: 0.55,
      spawnFraction: 0.145,
      waypoints: [
        { x: -85, z: -3200 },
        { x: -35, z: -2250 },
        { x: -15, z: -1350 },
        { x: 12, z: -520 },
        { x: -14, z: 80 },
        { x: 115, z: 460, minY: 11.0 },
        { x: 175, z: 780, minY: 13.5 },
        { x: 105, z: 1120, minY: 11.0 },
        { x: -12, z: 1620 },
        { x: 8, z: 2240 },
        { x: 130, z: 2780, minY: 12.0 },
        { x: 190, z: 3260, minY: 14.5 },
        { x: 115, z: 3740, minY: 11.5 },
        { x: -75, z: 4180 },
        { x: -720, z: 4060 },
        { x: -1240, z: 3220 },
        { x: -1060, z: 2050 },
        { x: -1340, z: 860 },
        { x: -1120, z: -380 },
        { x: -1380, z: -1580 },
        { x: -1080, z: -2680 },
        { x: -560, z: -3320 }
      ]
    },
    rawHeight: taimaliRawHeight,
    floraStyle: 'coastal',
    landmarkSFraction: 0.2
  }
};

export const LOCATION_ORDER: LocationId[] = [
  'songshan',
  'beiyi',
  'suhua',
  'tw136',
  'tw7b',
  'wuling',
  'jiufen',
  'taimali'
];

export function getLocationSafeFloor(def: LocationDef): number {
  return def.oceanLevel !== undefined ? def.oceanLevel + 0.5 : clamp(2400, 0, 4000);
}
