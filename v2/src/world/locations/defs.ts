// 四大台灣精修場景純資料定義（高程模型、真實方位角跑道、路網控制點、光影與出生點）
import { DEG2RAD, fbm2, ridge2, smoothstep, clamp } from '../../core/math.ts';
import type { AtmosphereId } from '../presets.ts';

export type LocationId = 'songshan' | 'wuling' | 'jiufen' | 'taimali';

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
  /** 公路定義 */
  road?: {
    id: string;
    name: string;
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

  // 基隆河蜿蜒河床（位於跑道北側大直橋與民權大橋之間，對齊 OSM 水域）
  const riverZ = -580 + Math.sin(x * 0.0011 + 0.4) * 210 + Math.sin(x * 0.0029) * 65;
  const riverDist = Math.abs(z - riverZ);
  const riverCarve = smoothstep(175, 65, riverDist) * (1 - smoothstep(4600, 6800, Math.abs(x)));

  // 北側劍潭山／內湖金面山／陽明山系
  const northMtn = northOut * (360 + 680 * ridge2(x * 0.00048, z * 0.00048, 4));
  // 東南側象山／四獸山／南港山系（襯托台北 101 天際線）
  const southMtn = southOut * (320 + 610 * ridge2(x * 0.00044 + 4.2, z * 0.00044, 4));
  // 東西遠山輪廓（觀音山／汐止群山）
  const sideMtn = Math.max(westOut, eastOut) * (220 + 490 * ridge2(x * 0.00038 - 2.1, z * 0.00038, 4));

  const micro = fbm2(x * 0.0018, z * 0.0018, 3) * 14 * basinEdge;
  let h = 4.5 + northMtn + southMtn + sideMtn + micro;
  h -= riverCarve * 5.8;

  // 東北遠方北海岸外海
  const seaCut = smoothstep(8200, 10800, -z + x * 0.35);
  h = h * (1 - seaCut) - 8 * seaCut;
  return h;
}

/** 合歡山・武嶺 3275m（公路沿開闊高山稜線蜿蜒，兩側俯瞰深谷與金色雲海） */
function wulingRawHeight(x: number, z: number): number {
  const base = 3090;
  const ridgeCenterZ = Math.sin(x * 0.0014) * 180;
  const ridgeDist = Math.abs(z - ridgeCenterZ);
  const valleyDrop = Math.pow(smoothstep(120, 1450, ridgeDist), 1.35) * 760;
  const softWaves = fbm2(x * 0.0012 + 2.3, z * 0.0012 - 1.1, 4) * 110;
  const farMask = smoothstep(1400, 3800, Math.hypot(x, z));
  const farPeaks = farMask * (180 + 520 * ridge2(x * 0.00055 - 5, z * 0.00055 + 3, 4));
  const detail = fbm2(x * 0.0042, z * 0.0042, 3) * 18;
  return base + softWaves - valleyDrop + farPeaks + detail;
}

/** 九份老街山城夜雨（陡峭山腰面朝基隆嶼與東海） */
function jiufenRawHeight(x: number, z: number): number {
  const coastEdge = smoothstep(420, -260, x + Math.sin(z * 0.0022) * 140);
  const slope = coastEdge * 260 + smoothstep(-200, -1800, x) * 520;
  const spurs = ridge2(x * 0.0012 + 1.7, z * 0.0012 - 0.8, 4) * 210 * coastEdge;
  const hills = fbm2(x * 0.0035, z * 0.0035, 3) * 26 * coastEdge;
  const isletDist = Math.hypot(x - 1650, z + 520);
  const islet = Math.exp(-(isletDist * isletDist) / (230 * 230)) * 182;
  const cape = smoothstep(1400, 2600, Math.abs(z)) * smoothstep(900, -200, x) * 160;
  return Math.max(-18, slope + spurs + hills + cape - 14) + islet;
}

/** 台東太麻里・海岸日出大道（西側溫潤海岸山坡 + 東側太平洋 + 跨海弧形高架段） */
function taimaliRawHeight(x: number, z: number): number {
  const shoreX = 65 + Math.sin(z * 0.0019) * 55;
  const landMask = smoothstep(shoreX + 55, shoreX - 180, x);
  const cliff = Math.pow(smoothstep(shoreX, shoreX - 2800, x), 1.35) * 620;
  const ridge = ridge2(x * 0.00065 - 3, z * 0.00065 + 2, 4) * 280 * landMask;
  const coastalPlain = landMask * 10;
  const detail = fbm2(x * 0.003, z * 0.003, 3) * 16 * landMask;
  const islandDist = Math.hypot(x - 4600, z - 600);
  const island = Math.exp(-(islandDist * islandDist) / (680 * 680)) * 280;
  const bayCarve = Math.exp(-Math.pow((z - 480) / 260, 2)) * smoothstep(shoreX - 210, shoreX - 10, x);
  const h = (coastalPlain + cliff + ridge + detail) * (1 - bayCarve * 0.92) - 10 * (1 - landMask) - bayCarve * 12;
  return h + island;
}

export const LOCATIONS: Record<LocationId, LocationDef> = {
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
    road: {
      id: 'taipei_dunhua_xinyi',
      name: '敦化北路 → 信義路四・五段 → 台北 101',
      width: 16.0,
      shoulder: 2.5,
      maxGrade: 0.04,
      deckOffset: 0.24,
      spawnFraction: 0.14,
      waypoints: [
        { x: -338, z: 720 },
        { x: -340, z: 1350 },
        { x: -342, z: 2150 },
        { x: -352, z: 2950 },
        { x: -362, z: 3680 },
        { x: -330, z: 3985 },
        { x: -120, z: 4025 },
        { x: 260, z: 4032 },
        { x: 720, z: 4052 },
        { x: 1240, z: 4062 },
        { x: 1780, z: 4070 }
      ]
    },
    rawHeight: songshanRawHeight,
    floraStyle: 'urban'
  },
  wuling: {
    id: 'wuling',
    name: '合歡山・武嶺',
    subtitle: 'WULING · 合歡山・武嶺 3275m',
    region: '南投仁愛 · 台14甲線台灣公路最高點',
    badge: '3,275 m',
    defaultAtmosphere: 'wuling_dusk',
    primaryMode: 'drive',
    worldExtent: 12000,
    cloudSeaY: 2820,
    road: {
      id: 'tw_14a_wuling',
      name: '台14甲線 合歡山・武嶺',
      width: 9.8,
      shoulder: 2.2,
      maxGrade: 0.125,
      deckOffset: 0.55,
      spawnFraction: 0.44,
      waypoints: [
        { x: -1120, z: 760 },
        { x: -860, z: 540 },
        { x: -640, z: 620 },
        { x: -420, z: 420 },
        { x: -490, z: 180 },
        { x: -240, z: 95 },
        { x: -20, z: 10 },
        { x: 185, z: -75 },
        { x: 350, z: 45 },
        { x: 560, z: -60 },
        { x: 760, z: -260 },
        { x: 960, z: -180 },
        { x: 1180, z: -380 }
      ]
    },
    rawHeight: wulingRawHeight,
    floraStyle: 'alpine',
    landmarkSFraction: 0.5
  },
  jiufen: {
    id: 'jiufen',
    name: '九份老街',
    subtitle: 'JIUFEN · 九份老街・山城夜雨',
    region: '新北瑞芳 · 紅燈籠濕潤山道',
    badge: '雨夜山城',
    defaultAtmosphere: 'jiufen_rain_night',
    primaryMode: 'drive',
    worldExtent: 10000,
    oceanLevel: 0,
    cloudSeaY: 850,
    road: {
      id: 'jiufen_102',
      name: '市道102 九份老街山道',
      width: 9.2,
      shoulder: 1.9,
      maxGrade: 0.075,
      deckOffset: 0.4,
      spawnFraction: 0.36,
      wetDefault: true,
      waypoints: [
        { x: 80, z: -860 },
        { x: 40, z: -620 },
        { x: -40, z: -410 },
        { x: 20, z: -220 },
        { x: -25, z: -40 },
        { x: 18, z: 145 },
        { x: -55, z: 330 },
        { x: 15, z: 540 },
        { x: 95, z: 740 },
        { x: 15, z: 950 }
      ]
    },
    rawHeight: jiufenRawHeight,
    floraStyle: 'subtropical',
    landmarkSFraction: 0.48
  },
  taimali: {
    id: 'taimali',
    name: '台東太麻里海岸',
    subtitle: 'TAIMALI · 台東太麻里・太平洋日出',
    region: '台東太麻里 · 臨海跨海高架大道',
    badge: '海岸大道',
    defaultAtmosphere: 'taimali_sunrise',
    primaryMode: 'drive',
    worldExtent: 14000,
    oceanLevel: 0,
    cloudSeaY: 1650,
    road: {
      id: 'tw_9_taimali',
      name: '台9線 太麻里海岸大道',
      width: 11.4,
      shoulder: 2.2,
      maxGrade: 0.055,
      deckOffset: 0.55,
      spawnFraction: 0.34,
      waypoints: [
        { x: -120, z: -1150 },
        { x: -45, z: -850 },
        { x: -15, z: -560 },
        { x: 10, z: -280 },
        { x: -20, z: 0 },
        { x: 85, z: 240, minY: 9.5 },
        { x: 155, z: 480, minY: 12.0 },
        { x: 85, z: 720, minY: 9.5 },
        { x: -10, z: 980 },
        { x: -35, z: 1260 }
      ]
    },
    rawHeight: taimaliRawHeight,
    floraStyle: 'coastal',
    landmarkSFraction: 0.62
  }
};

export const LOCATION_ORDER: LocationId[] = ['songshan', 'wuling', 'jiufen', 'taimali'];

export function getLocationSafeFloor(def: LocationDef): number {
  return def.oceanLevel !== undefined ? def.oceanLevel + 0.5 : clamp(2400, 0, 4000);
}
