// 載具目錄（對應 v2/public/models/ 內已驗證的 10 份 GLB 資產）

export type AircraftKind = 'airliner' | 'fighter' | 'helicopter';

export interface AircraftSpec {
  id: string;
  name: string;
  kind: AircraftKind;
  glb: string;
  maxThrustAccel: number; // 最大推力加速度 (m/s^2)
  cruiseSpeed: number; // 參考巡航速度 (m/s)
  stallSpeed: number; // 失速速度 (m/s)
  rotateSpeed: number; // 抬輪起飛速度 (m/s)
  maxSpeed: number;
  wingAreaRatio: number; // 升力係數倍率
  dragCoef: number;
  turnRate: number;
  cockpitOffset: { x: number; y: number; z: number };
  chaseDist: number;
  chaseHeight: number;
  description: string;
}

export interface CarSpec {
  id: string;
  name: string;
  glb: string;
  colorHint: number;
  maxPowerAccel: number;
  maxSpeed: number; // m/s
  brakeDecel: number;
  wheelbase: number;
  track: number;
  wheelRadius: number;
  grip: number;
  mass: number;
  description: string;
}

export const AIRCRAFT_LIST: AircraftSpec[] = [
  {
    id: 'a320neo',
    name: 'Airbus A320neo',
    kind: 'airliner',
    glb: './models/aircraft/a320neo.glb',
    maxThrustAccel: 8.6,
    cruiseSpeed: 145,
    stallSpeed: 54,
    rotateSpeed: 64,
    maxSpeed: 235,
    wingAreaRatio: 1.0,
    dragCoef: 0.00024,
    turnRate: 0.72,
    cockpitOffset: { x: 0, y: 4.1, z: -15.5 },
    chaseDist: 44,
    chaseHeight: 13,
    description: '雙發窄體客機｜穩定好飛、適合松山起落與信義天際線巡航'
  },
  {
    id: 'b789',
    name: 'Boeing 787-9',
    kind: 'airliner',
    glb: './models/aircraft/b789.glb',
    maxThrustAccel: 8.0,
    cruiseSpeed: 165,
    stallSpeed: 60,
    rotateSpeed: 72,
    maxSpeed: 258,
    wingAreaRatio: 0.96,
    dragCoef: 0.00021,
    turnRate: 0.56,
    cockpitOffset: { x: 0, y: 5.7, z: -26.2 },
    chaseDist: 68,
    chaseHeight: 18,
    description: '寬體長程旗艦｜優雅後掠翼與高展弦比巡航姿態'
  },
  {
    id: 'f16v',
    name: 'F-16V Viper',
    kind: 'fighter',
    glb: './models/aircraft/f16v.glb',
    maxThrustAccel: 17.5,
    cruiseSpeed: 220,
    stallSpeed: 62,
    rotateSpeed: 72,
    maxSpeed: 420,
    wingAreaRatio: 1.08,
    dragCoef: 0.00018,
    turnRate: 1.65,
    cockpitOffset: { x: 0, y: 2.6, z: -3.2 },
    chaseDist: 22,
    chaseHeight: 6.2,
    description: '台灣空軍主力戰機｜高推重比、靈敏滾轉與高速低空衝場'
  },
  {
    id: 'h145',
    name: 'Airbus H145',
    kind: 'helicopter',
    glb: './models/aircraft/h145.glb',
    maxThrustAccel: 11.0,
    cruiseSpeed: 68,
    stallSpeed: 0,
    rotateSpeed: 0,
    maxSpeed: 92,
    wingAreaRatio: 1.0,
    dragCoef: 0.0008,
    turnRate: 1.25,
    cockpitOffset: { x: 0, y: 2.0, z: -2.7 },
    chaseDist: 18,
    chaseHeight: 6.0,
    description: '雙發搜救直升機｜可原地垂直起降與超低空穿梭台北市區'
  }
];

export const CAR_LIST: CarSpec[] = [
  {
    id: 'gt3rs',
    name: 'Porsche 911 GT3 RS',
    glb: './models/vehicles/gt3rs.glb',
    colorHint: 0xd9e0e8,
    maxPowerAccel: 10.6,
    maxSpeed: 84,
    brakeDecel: 16.5,
    wheelbase: 2.46,
    track: 1.66,
    wheelRadius: 0.34,
    grip: 1.28,
    mass: 1450,
    description: '高轉速自然進氣｜武嶺髮夾彎極致抓地與精準轉向'
  },
  {
    id: 'ferrari_296',
    name: 'Ferrari 296 GTB',
    glb: './models/vehicles/ferrari_296.glb',
    colorHint: 0xc8232c,
    maxPowerAccel: 11.8,
    maxSpeed: 92,
    brakeDecel: 17.5,
    wheelbase: 2.6,
    track: 1.68,
    wheelRadius: 0.34,
    grip: 1.3,
    mass: 1470,
    description: '油電雙增壓超跑｜太麻里海岸大道極速巡航首選'
  },
  {
    id: 'supra',
    name: 'Toyota GR Supra',
    glb: './models/vehicles/supra.glb',
    colorHint: 0xe6b635,
    maxPowerAccel: 8.8,
    maxSpeed: 74,
    brakeDecel: 14.5,
    wheelbase: 2.47,
    track: 1.62,
    wheelRadius: 0.34,
    grip: 1.12,
    mass: 1520,
    description: '前置後驅山道跑車｜九份夜雨優雅滑行與燈籠反射'
  },
  {
    id: 'civic_typer',
    name: 'Honda Civic Type R',
    glb: './models/vehicles/civic_typer.glb',
    colorHint: 0xeeeeee,
    maxPowerAccel: 8.2,
    maxSpeed: 72,
    brakeDecel: 14.0,
    wheelbase: 2.73,
    track: 1.62,
    wheelRadius: 0.34,
    grip: 1.14,
    mass: 1430,
    description: '冠軍白前驅鋼砲｜均衡輕快、彎道容錯率高'
  },
  {
    id: 'model3p',
    name: 'Tesla Model 3 Perf.',
    glb: './models/vehicles/model3p.glb',
    colorHint: 0x2e4d7a,
    maxPowerAccel: 10.4,
    maxSpeed: 73,
    brakeDecel: 15.0,
    wheelbase: 2.88,
    track: 1.6,
    wheelRadius: 0.34,
    grip: 1.15,
    mass: 1850,
    description: '雙馬達純電轎跑｜零遲滯扭力與靜謐山海漫遊'
  },
  {
    id: 'tw_taxi',
    name: '台灣小黃計程車',
    glb: './models/vehicles/tw_taxi.glb',
    colorHint: 0xf4c425,
    maxPowerAccel: 5.8,
    maxSpeed: 54,
    brakeDecel: 12.0,
    wheelbase: 2.7,
    track: 1.54,
    wheelRadius: 0.34,
    grip: 0.98,
    mass: 1380,
    description: '在地經典黃色計程車｜九份老街氛圍滿分的慢遊座駕'
  }
];

export function getAircraftSpec(id: string): AircraftSpec {
  return AIRCRAFT_LIST.find((a) => a.id === id) ?? AIRCRAFT_LIST[0];
}

export function getCarSpec(id: string): CarSpec {
  return CAR_LIST.find((c) => c.id === id) ?? CAR_LIST[0];
}
