// 寫實級載具目錄（對應高精度 Draco 真車模型與高細分超橢圓真機模型）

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
  /** 模型原始朝向修正角（弧度，統一對齊至 -Z 為車頭） */
  rotY: number;
  /** 真實車身長度（m） */
  targetLength: number;
  targetWidth: number;
  targetHeight: number;
  colorHint: number;
  accentColor: number;
  caliperColor: number;
  paintPattern: string;
  tailPattern: string;
  headPattern: string;
  hidePattern?: string;
  plateNumber: string;
  isTaxi?: boolean;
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
    cockpitOffset: { x: 0, y: 4.15, z: -15.6 },
    chaseDist: 44,
    chaseHeight: 12.5,
    description: '雙發窄體客機｜高細分金屬蒙皮、6 片曲面風擋、LEAP 渦扇葉片與鯊鰭小翼'
  },
  {
    id: 'b789',
    name: 'Boeing 787-9 Dreamliner',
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
    cockpitOffset: { x: 0, y: 5.65, z: -26.5 },
    chaseDist: 68,
    chaseHeight: 18,
    description: '寬體長程旗艦｜流線機鼻 4 窗風擋、鋸齒消音短艙與高展弦比上翹機翼'
  },
  {
    id: 'f16v',
    name: 'F-16V Block 70 Viper',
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
    cockpitOffset: { x: 0, y: 2.55, z: -3.4 },
    chaseDist: 21,
    chaseHeight: 5.8,
    description: '台灣空軍主力戰機｜茶色氣泡座艙罩、適形油箱 CFT、進氣道風扇與後燃器尾焰'
  },
  {
    id: 'h145',
    name: 'Airbus H145 / NASC 搜救機',
    kind: 'helicopter',
    glb: './models/ac_aw101.glb',
    maxThrustAccel: 11.0,
    cruiseSpeed: 68,
    stallSpeed: 0,
    rotateSpeed: 0,
    maxSpeed: 92,
    wingAreaRatio: 1.0,
    dragCoef: 0.0008,
    turnRate: 1.25,
    cockpitOffset: { x: 0, y: 2.1, z: -3.1 },
    chaseDist: 19,
    chaseHeight: 5.8,
    description: '雙發搜救直升機｜可原地垂直起降與超低空穿梭台北 101 及信義摩天樓群'
  }
];

export const CAR_LIST: CarSpec[] = [
  {
    id: 'ferrari_296',
    name: 'Ferrari 296 / 458 Italia',
    glb: './models/vehicles/ferrari.glb',
    rotY: 0,
    targetLength: 4.56,
    targetWidth: 1.95,
    targetHeight: 1.21,
    colorHint: 0xc8161d,
    accentColor: 0x16191e,
    caliperColor: 0xfacc15,
    paintPattern: 'body_color|body|paint',
    tailPattern: 'taillight',
    headPattern: 'projector|turn_signal|headlight',
    plateNumber: 'BFA-2968',
    maxPowerAccel: 11.8,
    maxSpeed: 92,
    brakeDecel: 17.5,
    wheelbase: 2.65,
    track: 1.68,
    wheelRadius: 0.35,
    grip: 1.3,
    mass: 1470,
    description: '義式紅鬃烈馬真車精模｜真皮內裝、碳纖維飾件、透鏡頭燈與多層清漆'
  },
  {
    id: 'gt3rs',
    name: 'Porsche 911 GT3 RS',
    glb: './models/vehicles/hypercar.glb',
    rotY: Math.PI,
    targetLength: 4.57,
    targetWidth: 1.94,
    targetHeight: 1.28,
    colorHint: 0x1e6fa8,
    accentColor: 0x15181d,
    caliperColor: 0xfacc15,
    paintPattern: 'paint',
    tailPattern: 'light_red|taillight',
    headPattern: 'light_white|headlight',
    plateNumber: 'RSR-9911',
    maxPowerAccel: 10.8,
    maxSpeed: 86,
    brakeDecel: 17.0,
    wheelbase: 2.46,
    track: 1.66,
    wheelRadius: 0.35,
    grip: 1.32,
    mass: 1450,
    description: '10.4萬頂點Draco超跑精模｜高聳流體雙支座尾翼、碳纖維前鏟擴散器與金屬清漆'
  },
  {
    id: 'supra',
    name: 'Toyota GR Supra',
    glb: './models/vehicles/wedge.glb',
    rotY: Math.PI,
    targetLength: 4.46,
    targetWidth: 1.86,
    targetHeight: 1.27,
    colorHint: 0xe8b11e,
    accentColor: 0x171a20,
    caliperColor: 0xdc2626,
    paintPattern: 'wedge_paint|paint',
    tailPattern: 'light_red|taillight',
    headPattern: 'light_white|headlight',
    plateNumber: 'BLT-5890',
    maxPowerAccel: 9.4,
    maxSpeed: 78,
    brakeDecel: 15.2,
    wheelbase: 2.47,
    track: 1.62,
    wheelRadius: 0.34,
    grip: 1.18,
    mass: 1520,
    description: '閃電黃雙門山道跑車精模｜貫穿式尾燈、百葉後窗與九份夜雨濕路面紅燈籠鏡面反射'
  },
  {
    id: 'civic_typer',
    name: 'Honda Civic Type R',
    glb: './models/vehicles/hatch_rojao.glb',
    rotY: Math.PI,
    targetLength: 4.56,
    targetWidth: 1.89,
    targetHeight: 1.42,
    colorHint: 0xf2f5f9,
    accentColor: 0x16191f,
    caliperColor: 0xdc2626,
    paintPattern: 'carroceria|pintura',
    tailPattern: 'lanterna',
    headPattern: 'farol',
    plateNumber: 'BTR-0998',
    maxPowerAccel: 8.6,
    maxSpeed: 75,
    brakeDecel: 14.8,
    wheelbase: 2.73,
    track: 1.62,
    wheelRadius: 0.34,
    grip: 1.18,
    mass: 1430,
    description: '冠軍白五門掀背運動鋼砲｜立體十輻鍛造輪圈、Brembo 紅卡鉗、真車座椅內裝與碳纖尾翼'
  },
  {
    id: 'model3p',
    name: 'Tesla Model 3 Perf.',
    glb: './models/vehicles/streamliner.glb',
    rotY: Math.PI,
    targetLength: 4.72,
    targetWidth: 1.86,
    targetHeight: 1.42,
    colorHint: 0x244c7c,
    accentColor: 0x14181f,
    caliperColor: 0xdc2626,
    paintPattern: 'liquidgraphite|paint',
    tailPattern: 'brightring|light_red',
    headPattern: 'light_white|headlight',
    plateNumber: 'EVC-3688',
    maxPowerAccel: 10.6,
    maxSpeed: 76,
    brakeDecel: 15.4,
    wheelbase: 2.88,
    track: 1.6,
    wheelRadius: 0.34,
    grip: 1.17,
    mass: 1850,
    description: '19.9萬頂點流線純電轎跑｜全景深色玻璃天幕、貫穿燈帶與零遲滯雙馬達扭力'
  },
  {
    id: 'tw_taxi',
    name: '台灣小黃計程車',
    glb: './models/vehicles/sedan_candeia.glb',
    rotY: Math.PI,
    targetLength: 4.63,
    targetWidth: 1.79,
    targetHeight: 1.45,
    colorHint: 0xf5b800,
    accentColor: 0x1b1f26,
    caliperColor: 0x94a3b8,
    paintPattern: 'carroceria|pintura',
    tailPattern: 'lanterna',
    headPattern: 'farol',
    plateNumber: 'TDC-8899',
    isTaxi: true,
    maxPowerAccel: 6.2,
    maxSpeed: 58,
    brakeDecel: 12.6,
    wheelbase: 2.7,
    track: 1.54,
    wheelRadius: 0.33,
    grip: 1.02,
    mass: 1380,
    description: '正港台灣四門三廂國民小黃轎車｜純正鮮黃清漆、立體十輻鋁圈、發光「TAXI 計程車」頂燈與白底紅字車牌'
  }
];

export function getAircraftSpec(id: string): AircraftSpec {
  return AIRCRAFT_LIST.find((a) => a.id === id) ?? AIRCRAFT_LIST[0];
}

export function getCarSpec(id: string): CarSpec {
  return CAR_LIST.find((c) => c.id === id) ?? CAR_LIST[0];
}
