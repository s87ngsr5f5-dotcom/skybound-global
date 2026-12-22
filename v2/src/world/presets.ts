// 四套電影級台灣光影氛圍預設（含松山晴空基準）

export type AtmosphereId =
  | 'taimali_sunrise'
  | 'wuling_dusk'
  | 'starry_clouds'
  | 'jiufen_rain_night';

export interface AtmospherePreset {
  id: AtmosphereId;
  name: string;
  shortName: string;
  icon: string;
  sunElevationDeg: number;
  sunAzimuthDeg: number; // 0 = 北(-Z), 90 = 東(+X)
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  exposure: number;
  skyRayleigh: number;
  skyMie: number;
  skyMieG: number;
  cloudCoverage: number;
  cloudDensity: number;
  cloudElevation: number;
  starOpacity: number;
  moonOpacity: number;
  cloudSeaOpacity: number;
  cloudSeaTint: number;
  wetness: number;
  rain: number;
  lanternGlow: number;
  skyLanterns: boolean;
  bloomStrength: number;
  bloomThreshold: number;
  carLights: boolean;
  ambientLift: number;
  oceanSunColor: number;
  oceanWaterColor: number;
}

export const ATMOSPHERE_ORDER: AtmosphereId[] = [
  'taimali_sunrise',
  'wuling_dusk',
  'starry_clouds',
  'jiufen_rain_night'
];

export const ATMOSPHERES: Record<AtmosphereId, AtmospherePreset> = {
  taimali_sunrise: {
    id: 'taimali_sunrise',
    name: '太麻里日出',
    shortName: '日出',
    icon: '🌅',
    sunElevationDeg: 22,
    sunAzimuthDeg: 138, // 東南方柔和晨光，避免松山起飛直對大太陽致盲
    sunColor: 0xffd7a8,
    sunIntensity: 2.35,
    hemiSky: 0x94bfea,
    hemiGround: 0x564d40,
    hemiIntensity: 0.72,
    fogColor: 0xc5d6e5,
    fogDensity: 0.000075,
    exposure: 0.56,
    skyRayleigh: 1.85,
    skyMie: 0.0045,
    skyMieG: 0.78,
    cloudCoverage: 0.44,
    cloudDensity: 0.42,
    cloudElevation: 0.48,
    starOpacity: 0,
    moonOpacity: 0.06,
    cloudSeaOpacity: 0.14,
    cloudSeaTint: 0xffe4c8,
    wetness: 0.06,
    rain: 0,
    lanternGlow: 0.18,
    skyLanterns: false,
    bloomStrength: 0.1,
    bloomThreshold: 1.45,
    carLights: false,
    ambientLift: 0.04,
    oceanSunColor: 0xffcc88,
    oceanWaterColor: 0x0b4263
  },
  wuling_dusk: {
    id: 'wuling_dusk',
    name: '武嶺黃昏',
    shortName: '黃昏',
    icon: '🌇',
    sunElevationDeg: 13.5,
    sunAzimuthDeg: 248, // 西方中央山脈溫暖金紅側光長影
    sunColor: 0xffad6c,
    sunIntensity: 2.45,
    hemiSky: 0x6f89c2,
    hemiGround: 0x453b2e,
    hemiIntensity: 0.68,
    fogColor: 0xc6967f,
    fogDensity: 0.00012,
    exposure: 0.68,
    skyRayleigh: 2.4,
    skyMie: 0.006,
    skyMieG: 0.78,
    cloudCoverage: 0.5,
    cloudDensity: 0.48,
    cloudElevation: 0.44,
    starOpacity: 0.15,
    moonOpacity: 0.4,
    cloudSeaOpacity: 0.58,
    cloudSeaTint: 0xf2bf99,
    wetness: 0.05,
    rain: 0,
    lanternGlow: 0.9,
    skyLanterns: false,
    bloomStrength: 0.14,
    bloomThreshold: 1.38,
    carLights: true,
    ambientLift: 0.05,
    oceanSunColor: 0xffa66b,
    oceanWaterColor: 0x0c2e4a
  },
  starry_clouds: {
    id: 'starry_clouds',
    name: '星空銀河雲海',
    shortName: '星空',
    icon: '🌌',
    sunElevationDeg: -14,
    sunAzimuthDeg: 215,
    sunColor: 0x9abbe8,
    sunIntensity: 0.85,
    hemiSky: 0x35507c,
    hemiGround: 0x1a2230,
    hemiIntensity: 0.62,
    fogColor: 0x0e192c,
    fogDensity: 0.00014,
    exposure: 0.95,
    skyRayleigh: 0.35,
    skyMie: 0.002,
    skyMieG: 0.72,
    cloudCoverage: 0.14,
    cloudDensity: 0.24,
    cloudElevation: 0.55,
    starOpacity: 1.0,
    moonOpacity: 1.0,
    cloudSeaOpacity: 0.66,
    cloudSeaTint: 0x5c7ca4,
    wetness: 0.12,
    rain: 0,
    lanternGlow: 1.6,
    skyLanterns: true,
    bloomStrength: 0.22,
    bloomThreshold: 1.15,
    carLights: true,
    ambientLift: 0.12,
    oceanSunColor: 0x9ec5f0,
    oceanWaterColor: 0x061322
  },
  jiufen_rain_night: {
    id: 'jiufen_rain_night',
    name: '九份雨夜濕路面',
    shortName: '雨夜',
    icon: '🏮',
    sunElevationDeg: -10,
    sunAzimuthDeg: 320,
    sunColor: 0x99b8e6,
    sunIntensity: 0.92,
    hemiSky: 0x45608a,
    hemiGround: 0x3a2a22,
    hemiIntensity: 1.02,
    fogColor: 0x1b2436,
    fogDensity: 0.00046,
    exposure: 1.02,
    skyRayleigh: 0.45,
    skyMie: 0.004,
    skyMieG: 0.76,
    cloudCoverage: 0.65,
    cloudDensity: 0.54,
    cloudElevation: 0.38,
    starOpacity: 0.45,
    moonOpacity: 0.65,
    cloudSeaOpacity: 0.35,
    cloudSeaTint: 0x4a5d7c,
    wetness: 0.94,
    rain: 1.0,
    lanternGlow: 1.38,
    skyLanterns: true,
    bloomStrength: 0.24,
    bloomThreshold: 1.08,
    carLights: true,
    ambientLift: 0.26,
    oceanSunColor: 0xa5bad8,
    oceanWaterColor: 0x0c1e33
  }
};
