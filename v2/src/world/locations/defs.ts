// 四大台灣精修場景純資料定義（高程模型、跑道、路網控制點、光影與出生點）
import { fbm2, ridge2, smoothstep, clamp } from '../../core/math.ts';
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
  /** 跑道主方向（弧度，0=朝北 -Z，PI/2=朝東 +X） */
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

/** 松山機場與台北盆地（陽明山 + 基隆河 + 信義天際線 + 四獸山） */
function songshanRawHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const basinFlat = 1 - smoothstep(1350, 2900, dist);
  // 基隆河蜿蜒河道（位於跑道北側約 z ≈ -360）
  const riverZ = -380 + Math.sin(x * 0.0014) * 140 + Math.sin(x * 0.0037) * 55;
  const riverDist = Math.abs(z - riverZ);
  const riverCarve = smoothstep(155, 65, riverDist) * smoothstep(3500, 1200, Math.abs(x));
  // 北側陽明山 / 大屯山系
  const northMtn = smoothstep(-650, -3400, z) * (420 + 620 * ridge2(x * 0.00055, z * 0.00055, 4));
  // 南側與東南側四獸山 / 中央山脈剪影
  const southMtn = smoothstep(1450, 4800, z) * (360 + 580 * ridge2(x * 0.00045 + 4, z * 0.00045, 4));
  const rimMtn = smoothstep(2900, 6800, dist) * (240 + 480 * ridge2(x * 0.0004, z * 0.0004, 4));
  // 細微起伏
  const micro = fbm2(x * 0.0022, z * 0.0022, 3) * 18 * (1 - basinFlat);
  let h = 4.2 + (northMtn + southMtn + rimMtn + micro) * (1 - basinFlat * 0.92);
  h -= riverCarve * 6.5;
  // 東北側外海延伸（基隆北海岸遠景）
  const seaCut = smoothstep(6800, 9200, -z + x * 0.4);
  h = h * (1 - seaCut) - 8 * seaCut;
  return h;
}

/** 合歡山・武嶺 3275m（公路沿開闊高山稜線蜿蜒，兩側俯瞰深谷與金色雲海） */
function wulingRawHeight(x: number, z: number): number {
  const base = 3090;
  // 稜線略為寬緩，讓公路騎在視野開闊的脊背上而非深溝裡
  const ridgeCenterZ = Math.sin(x * 0.0014) * 180;
  const ridgeDist = Math.abs(z - ridgeCenterZ);
  const valleyDrop = Math.pow(smoothstep(120, 1450, ridgeDist), 1.35) * 760;
  const softWaves = fbm2(x * 0.0012 + 2.3, z * 0.0012 - 1.1, 4) * 110;
  // 遠方群山襯托天際線（距離公路 1.6km 以外才拔起高峰）
  const farMask = smoothstep(1400, 3800, Math.hypot(x, z));
  const farPeaks = farMask * (180 + 520 * ridge2(x * 0.00055 - 5, z * 0.00055 + 3, 4));
  const detail = fbm2(x * 0.0042, z * 0.0042, 3) * 18;
  return base + softWaves - valleyDrop + farPeaks + detail;
}

/** 九份老街山城夜雨（陡峭山腰面朝基隆嶼與東海） */
function jiufenRawHeight(x: number, z: number): number {
  // 西側（x < -80）拔起基隆山與茶壺山坡，東側（x > 260）陡降至海面
  const coastEdge = smoothstep(420, -260, x + Math.sin(z * 0.0022) * 140);
  const slope = coastEdge * 260 + smoothstep(-200, -1800, x) * 520;
  const spurs = ridge2(x * 0.0012 + 1.7, z * 0.0012 - 0.8, 4) * 210 * coastEdge;
  const hills = fbm2(x * 0.0035, z * 0.0035, 3) * 26 * coastEdge;
  // 遠方海上基隆嶼剪影
  const isletDist = Math.hypot(x - 1650, z + 520);
  const islet = Math.exp(-(isletDist * isletDist) / (230 * 230)) * 182;
  // 南北遠方海岸岬角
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
  // 海中遠處綠島剪影
  const islandDist = Math.hypot(x - 4600, z - 600);
  const island = Math.exp(-(islandDist * islandDist) / (680 * 680)) * 280;
  // 在 z ∈ [220, 740] 做一處海灣凹口，搭配弧形跨海高架橋
  const bayCarve = Math.exp(-Math.pow((z - 480) / 260, 2)) * smoothstep(shoreX - 210, shoreX - 10, x);
  const h = (coastalPlain + cliff + ridge + detail) * (1 - bayCarve * 0.92) - 10 * (1 - landMask) - bayCarve * 12;
  return h + island;
}

export const LOCATIONS: Record<LocationId, LocationDef> = {
  songshan: {
    id: 'songshan',
    name: '台北松山機場',
    subtitle: 'RCSS · 台北松山機場 & 信義天際線',
    region: '台北市松山區 · 陸空出發樞紐',
    badge: '飛行樞紐',
    defaultAtmosphere: 'wuling_dusk',
    primaryMode: 'flight',
    worldExtent: 18000,
    oceanLevel: 0,
    cloudSeaY: 2200,
    runway: {
      id: 'RCSS-10-28',
      label: '跑道 10',
      centerX: 0,
      centerZ: 0,
      length: 2600,
      width: 48,
      elevation: 4.5,
      heading: Math.PI / 2 // 朝東 +X 起飛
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
        { x: 155, z: 480, minY: 12.0 }, // 跨海弧形高架橋段（致敬澎湖跨海大橋／金崙高架）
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
