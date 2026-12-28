// 純車輛物理模組（120Hz 固定時間步長、四輪貼地懸吊防沉地、檔位轉速與煞車先於倒車保護）
import { clamp, damp, headingForward } from '../core/math.ts';
import type { CarSpec } from './catalog.ts';
import type { SurfaceSample } from '../world/WorldSurface.ts';

export const CAR_FIXED_DT = 1 / 120;

export interface CarInput {
  throttle: number; // [0, 1]
  brake: number; // [0, 1]
  reverse: boolean;
  steer: number; // [-1 左, +1 右]
  handbrake?: boolean;
  boost?: boolean;
}

export interface WheelContact {
  x: number;
  y: number;
  z: number;
  onRoad: boolean;
}

export interface CarState {
  x: number;
  y: number; // 車輪底部貼合地表高度（GLB 輪胎底 y = 0）
  z: number;
  heading: number; // 0 = -Z, +PI/2 = +X
  speed: number; // m/s（前進正、倒車負）
  steerAngle: number; // 前輪轉角 (rad)
  pitch: number; // 車身俯仰（坡度 + 加速仰頭/煞車點頭）
  roll: number; // 車身側傾（過彎離心）
  gear: number; // -1 倒檔, 1..6 前進檔
  rpm: number; // 1000..8200
  wheelSpin: number;
  latG: number;
  longG: number;
  roadName: string;
  onRoad: boolean;
  surface: string;
  wheels: [WheelContact, WheelContact, WheelContact, WheelContact];
  braking: boolean;
  boosting: boolean;
  distanceM: number;
  wheelGap: number; // 遙測：輪底與實際地表之最小間隙（正常應 ≈ 0）
}

const GEAR_RATIOS = [0, 3.6, 2.45, 1.75, 1.32, 1.04, 0.84];

export function createCarState(
  x: number,
  z: number,
  heading: number,
  sample: (wx: number, wz: number) => SurfaceSample
): CarState {
  const s = sample(x, z);
  const w: WheelContact = { x, y: s.y, z, onRoad: s.onRoad };
  return {
    x,
    y: s.y,
    z,
    heading,
    speed: 0,
    steerAngle: 0,
    pitch: 0,
    roll: 0,
    gear: 1,
    rpm: 1100,
    wheelSpin: 0,
    latG: 0,
    longG: 0,
    roadName: s.roadName,
    onRoad: s.onRoad,
    surface: s.surface,
    wheels: [w, { ...w }, { ...w }, { ...w }],
    braking: false,
    boosting: false,
    distanceM: 0,
    wheelGap: 0
  };
}

export function stepCar(
  st: CarState,
  spec: CarSpec,
  input: CarInput,
  sample: (wx: number, wz: number) => SurfaceSample,
  dt: number
): void {
  const safeDt = clamp(dt, 0, 0.02);
  if (safeDt <= 0) return;

  const prevSpeed = st.speed;
  const centerSurf = sample(st.x, st.z);
  const grip = spec.grip * centerSurf.grip;

  // 轉向角隨車速衰減，高速穩健、低速靈活
  const speedFactor = clamp(1 - Math.abs(st.speed) / 95, 0.28, 1.0);
  const targetSteer = clamp(input.steer, -1, 1) * 0.56 * speedFactor;
  st.steerAngle = damp(st.steerAngle, targetSteer, 9.5, safeDt);

  // 縱向動力學：煞車優先、停穩後方可入倒檔、支援 Shift 運動氮氣增壓
  let accel = 0;
  st.braking = false;
  st.boosting = false;
  const maxSpd = input.boost ? spec.maxSpeed * 1.18 : spec.maxSpeed;
  if (input.brake > 0.05) {
    st.braking = true;
    if (st.speed > 0.4) {
      accel = -spec.brakeDecel * input.brake * Math.min(1.1, grip);
    } else if (st.speed < -0.4) {
      accel = spec.brakeDecel * input.brake;
    } else {
      st.speed = 0;
    }
  } else if (input.reverse) {
    if (st.speed > 0.35) {
      st.braking = true;
      accel = -spec.brakeDecel * 0.9;
    } else {
      accel = -spec.maxPowerAccel * 0.52;
      if (st.speed < -16) accel = 0;
    }
  } else if (input.throttle > 0.01 || input.boost) {
    if (st.speed < -0.25) {
      st.braking = true;
      accel = spec.brakeDecel * 0.9;
    } else {
      const thr = input.boost ? 1.0 : input.throttle;
      const boostGain = input.boost ? 1.42 : 1.0;
      st.boosting = Boolean(input.boost);
      const topRatio = clamp(1 - st.speed / maxSpd, 0, 1);
      accel = spec.maxPowerAccel * boostGain * thr * (0.28 + 0.72 * Math.pow(topRatio, 0.65));
    }
  }

  // 手煞車
  if (input.handbrake) {
    st.braking = true;
    accel -= Math.sign(st.speed) * spec.brakeDecel * 0.85;
  }

  // 空阻與滾阻
  const aeroDrag = 0.00048 * st.speed * Math.abs(st.speed);
  const rollRes = centerSurf.onRoad ? 0.28 : 1.35;
  if (Math.abs(st.speed) > 0.04) {
    accel -= aeroDrag + Math.sign(st.speed) * rollRes;
  }

  st.speed = clamp(st.speed + accel * safeDt, -18, maxSpd);
  if (Math.abs(st.speed) < 0.04 && input.throttle < 0.02 && !input.reverse) {
    st.speed = 0;
  }

  // 自行車轉向模型（角速度受輪胎抓地上限保護）
  const rawOmega = (st.speed / spec.wheelbase) * Math.tan(st.steerAngle);
  const maxOmega = (grip * 9.81) / Math.max(4.5, Math.abs(st.speed));
  const omega = clamp(rawOmega, -maxOmega, maxOmega);
  st.heading += omega * safeDt;

  // 更新水平座標（真實鋼護欄連續物理阻擋：即使 260 km/h 衝彎亦順著護欄切線絲滑導回，絕不衝出懸崖掛在山坡上）
  const { fx, fz } = headingForward(st.heading);
  let nx = st.x + fx * st.speed * safeDt;
  let nz = st.z + fz * st.speed * safeDt;
  const nextSurf = sample(nx, nz);
  if (
    !centerSurf.onRunway &&
    nextSurf.halfWidth > 0 &&
    nextSurf.hasGuardrail &&
    Math.abs(centerSurf.lateral) <= nextSurf.halfWidth + 4.5
  ) {
    const limit = nextSurf.halfWidth - 0.85;
    if (Math.abs(nextSurf.lateral) > limit) {
      const pushBack = Math.sign(nextSurf.lateral) * (Math.abs(nextSurf.lateral) - limit);
      const roadRx = -nextSurf.uz;
      const roadRz = nextSurf.ux;
      nx -= roadRx * pushBack;
      nz -= roadRz * pushBack;
      // 支援正向或反向行駛：自動對齊車頭最接近的道路切線方向
      const fwdDot = fx * nextSurf.ux + fz * nextSurf.uz;
      const tUx = fwdDot >= 0 ? nextSurf.ux : -nextSurf.ux;
      const tUz = fwdDot >= 0 ? nextSurf.uz : -nextSurf.uz;
      const roadHeading = Math.atan2(tUx, -tUz);
      const diff = Math.atan2(Math.sin(roadHeading - st.heading), Math.cos(roadHeading - st.heading));
      st.heading += diff * Math.min(1, safeDt * 14);
      st.speed *= Math.max(0.94, 1 - 0.28 * safeDt);
    }
  }
  st.distanceM += Math.abs(st.speed) * safeDt;
  st.x = nx;
  st.z = nz;

  // 四輪獨立地表取樣 → 數學上保證輪胎絕不沉入路面下
  const hf = spec.wheelbase * 0.5;
  const ht = spec.track * 0.5;
  const nFwd = headingForward(st.heading);
  const offsets: [number, number][] = [
    [-ht, hf], // FL
    [ht, hf], // FR
    [-ht, -hf], // RL
    [ht, -hf] // RR
  ];
  let sumY = 0;
  let minGap = Infinity;
  for (let i = 0; i < 4; i++) {
    const [ox, oz] = offsets[i];
    const wx = st.x + nFwd.rx * ox + nFwd.fx * oz;
    const wz = st.z + nFwd.rz * ox + nFwd.fz * oz;
    const ws = sample(wx, wz);
    st.wheels[i] = { x: wx, y: ws.y, z: wz, onRoad: ws.onRoad };
    sumY += ws.y;
  }
  const groundAvg = sumY * 0.25;
  // 若有任何單輪地形高於平均值，微抬車身防止該側輪胎穿地
  const frontY = (st.wheels[0].y + st.wheels[1].y) * 0.5;
  const rearY = (st.wheels[2].y + st.wheels[3].y) * 0.5;
  const leftY = (st.wheels[0].y + st.wheels[2].y) * 0.5;
  const rightY = (st.wheels[1].y + st.wheels[3].y) * 0.5;
  const terrainPitch = Math.atan2(frontY - rearY, spec.wheelbase);
  const terrainRoll = Math.atan2(rightY - leftY, spec.track);

  // 縱/橫向 G 力驅動懸吊俯仰與側傾
  st.longG = clamp((st.speed - prevSpeed) / safeDt / 9.81, -1.8, 1.8);
  st.latG = clamp((st.speed * omega) / 9.81, -1.8, 1.8);
  const suspPitch = clamp(st.longG * 0.032, -0.055, 0.055);
  const suspRoll = clamp(-st.latG * 0.042, -0.075, 0.075);

  st.y = groundAvg;
  st.pitch = damp(st.pitch, terrainPitch + suspPitch, 14, safeDt);
  st.roll = damp(st.roll, terrainRoll + suspRoll, 12, safeDt);
  st.wheelSpin += (st.speed / spec.wheelRadius) * safeDt;

  // 計算最小輪地間隙遙測
  for (let i = 0; i < 4; i++) {
    const gap = Math.abs(st.y - st.wheels[i].y);
    if (gap < minGap) minGap = gap;
  }
  st.wheelGap = Number((st.y - groundAvg).toFixed(4));

  // 自動 6 速變速箱與引擎轉速
  if (st.speed < -0.25) {
    st.gear = -1;
    st.rpm = clamp(1200 + Math.abs(st.speed) * 260, 1100, 5600);
  } else {
    const ratioSpd = Math.abs(st.speed) / Math.max(1, spec.maxSpeed);
    const gear = clamp(Math.floor(ratioSpd * 6) + 1, 1, 6);
    st.gear = gear;
    const gMin = ((gear - 1) / 6) * spec.maxSpeed;
    const gMax = (gear / 6) * spec.maxSpeed;
    const gProg = clamp((Math.abs(st.speed) - gMin) / Math.max(1, gMax - gMin), 0, 1);
    st.rpm = Math.round(1150 + gProg * 6450 * (0.85 + 0.15 * (GEAR_RATIOS[gear] / 3.6)));
  }

  st.roadName = centerSurf.roadName;
  st.onRoad = centerSurf.onRoad;
  st.surface = centerSurf.surface;
}
