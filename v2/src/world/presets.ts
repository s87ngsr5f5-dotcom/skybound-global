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
  skyTurbidity: number;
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
    sunElevationDeg: 19,
    sunAzimuthDeg: 136,
    sunColor: 0xffcfa0,
    sunIntensity: 1.78,
    hemiSky: 0x7daee2,
    hemiGround: 0x4c4438,
    hemiIntensity: 0.64,
    fogColor: 0x89abc9,
    fogDensity: 0.000058,
    exposure: 0.46,
    skyTurbidity: 2.1,
    skyRayleigh: 1.65,
    skyMie: 0.0012,
    skyMieG: 0.95,
    cloudCoverage: 0.42,
    cloudDensity: 0.38,
    cloudElevation: 0.5,
    starOpacity: 0,
    moonOpacity: 0.04,
    cloudSeaOpacity: 0.14,
    cloudSeaTint: 0xffdfc0,
    wetness: 0.06,
    rain: 0,
    lanternGlow: 0.18,
    skyLanterns: false,
    bloomStrength: 0.07,
    bloomThreshold: 1.58,
    carLights: false,
    ambientLift: 0.04,
    oceanSunColor: 0xf2b976,
    oceanWaterColor: 0x0a3b59
  },
  wuling_dusk: {
    id: 'wuling_dusk',
    name: '武嶺黃昏',
    shortName: '黃昏',
    icon: '🌇',
    sunElevationDeg: 11.5,
    sunAzimuthDeg: 248,
    sunColor: 0xf59e56,
    sunIntensity: 1.72,
    hemiSky: 0x617cb4,
    hemiGround: 0x3e352a,
    hemiIntensity: 0.62,
    fogColor: 0x8f6c5e,
    fogDensity: 0.000095,
    exposure: 0.49,
    skyTurbidity: 2.35,
    skyRayleigh: 2.15,
    skyMie: 0.0015,
    skyMieG: 0.955,
    cloudCoverage: 0.46,
    cloudDensity: 0.42,
    cloudElevation: 0.46,
    starOpacity: 0.18,
    moonOpacity: 0.38,
    cloudSeaOpacity: 0.52,
    cloudSeaTint: 0xe6ac82,
    wetness: 0.05,
    rain: 0,
    lanternGlow: 0.85,
    skyLanterns: false,
    bloomStrength: 0.08,
    bloomThreshold: 1.56,
    carLights: true,
    ambientLift: 0.05,
    oceanSunColor: 0xe58d52,
    oceanWaterColor: 0x0b2a44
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
    fogDensity: 0.00012,
    exposure: 0.88,
    skyTurbidity: 1.6,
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
    fogDensity: 0.00042,
    exposure: 0.94,
    skyTurbidity: 2.0,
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
