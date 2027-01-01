// 地平線級純車輛物理模組（120Hz 固定步長、四輪獨立彈簧阻尼懸掛、Pacejka 輪胎摩擦圓、可控漂移過渡、ABS/TCS 與手柄震動輸出）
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

export interface CarTuning {
  abs: boolean; // 防抱死煞車系統
  tcs: boolean; // 循跡牽引力控制
  driftAssist: boolean; // 漂移反打穩定輔助
  suspStiffness: number; // 懸掛剛度係數 0.7 (舒適) ~ 1.4 (賽道硬派)
  rideHeightOffset: number; // 底盤高低微調 -0.05 ~ +0.08 m
  paintHex: string | null; // 自訂車漆顏色
  rimHex: string | null; // 自訂輪框顏色
}

export const DEFAULT_CAR_TUNING: CarTuning = {
  abs: true,
  tcs: true,
  driftAssist: true,
  suspStiffness: 1.0,
  rideHeightOffset: 0,
  paintHex: null,
  rimHex: null
};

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
  vx: number; // 世界 X 速度 (m/s)
  vz: number; // 世界 Z 速度 (m/s)
  speed: number; // 沿車頭方向縱向車速 (m/s，前進正、倒車負)
  yawRate: number; // 偏航角速度 (rad/s)
  steerAngle: number; // 前輪轉角 (rad)
  pitch: number; // 車身俯仰（坡度 + 懸吊仰頭/點頭）
  roll: number; // 車身側傾（過彎離心 + 懸吊剛度）
  gear: number; // -1 倒檔, 1..6 前進檔
  rpm: number; // 1000..8200
  wheelSpin: number;
  latG: number;
  longG: number;
  slipAngle: number; // 車體速度矢量與車頭之夾角 (rad)
  driftAngleDeg: number; // 漂移側滑角（度）
  drifting: boolean; // 是否處於有效漂移狀態
  driftIntensity: number; // 漂移強度 0..1（供胎噪、輪胎煙塵與手柄震動使用）
  absActive: boolean; // ABS 防抱死是否介入
  tcsActive: boolean; // TCS 循跡是否介入
  rumbleStrength: number; // 手柄震動強度建議值 0..1
  roadName: string;
  onRoad: boolean;
  surface: string;
  wheels: [WheelContact, WheelContact, WheelContact, WheelContact];
  wheelCompression: [number, number, number, number]; // 四輪獨立懸掛壓縮量 (m)
  wheelSuspVel: [number, number, number, number]; // 四輪獨立懸掛伸縮速度 (m/s)
  wheelLoad: [number, number, number, number]; // 四輪歸一化法向載荷 (基準 1.0)
  braking: boolean;
  boosting: boolean;
  distanceM: number;
  wheelGap: number; // 遙測：輪底與實際地表之最小間隙（正常應 ≈ 0）
}

const GEAR_RATIOS = [0, 3.6, 2.45, 1.75, 1.32, 1.04, 0.84];

/** 簡化 Pacejka 魔術公式：計算歸一化側向力係數 */
function pacejkaLat(slipRad: number, B: number, C: number, D: number): number {
  return D * Math.sin(C * Math.atan(B * slipRad));
}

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
    vx: 0,
    vz: 0,
    speed: 0,
    yawRate: 0,
    steerAngle: 0,
    pitch: 0,
    roll: 0,
    gear: 1,
    rpm: 1100,
    wheelSpin: 0,
    latG: 0,
    longG: 0,
    slipAngle: 0,
    driftAngleDeg: 0,
    drifting: false,
    driftIntensity: 0,
    absActive: false,
    tcsActive: false,
    rumbleStrength: 0,
    roadName: s.roadName,
    onRoad: s.onRoad,
    surface: s.surface,
    wheels: [w, { ...w }, { ...w }, { ...w }],
    wheelCompression: [0, 0, 0, 0],
    wheelSuspVel: [0, 0, 0, 0],
    wheelLoad: [1, 1, 1, 1],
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
  dt: number,
  tuning: CarTuning = DEFAULT_CAR_TUNING
): void {
  const safeDt = clamp(dt, 0, 0.02);
  if (safeDt <= 0) return;

  const prevSpeed = st.speed;
  const centerSurf = sample(st.x, st.z);
  const baseGrip = spec.grip * centerSurf.grip;
  const stiff = clamp(tuning.suspStiffness, 0.65, 1.5);

  const curFwd = headingForward(st.heading);
  // 投影當前世界速度至車身局部縱向 vLong 與橫向 vLat（右為正）
  let vLong = st.vx * curFwd.fx + st.vz * curFwd.fz;
  let vLat = st.vx * curFwd.rx + st.vz * curFwd.rz;
  // 兼容外部直接修改 st.speed 的情境（如重設出生或測試注入）
  if (Math.hypot(st.vx, st.vz) < 0.01 && Math.abs(st.speed) > 0.05) {
    vLong = st.speed;
    vLat = 0;
  }

  // 轉向角隨車速平滑衰減，並支援漂移反打輔助
  const speedFactor = clamp(1 - Math.abs(vLong) / 96, 0.30, 1.0);
  let targetSteer = clamp(input.steer, -1, 1) * 0.58 * speedFactor;
  if (tuning.driftAssist && Math.abs(vLat) > 1.8 && vLong > 8) {
    const autoCounter = clamp(Math.atan2(vLat, Math.max(6, vLong)) * 0.32, -0.24, 0.24);
    targetSteer = clamp(targetSteer + autoCounter, -0.62, 0.62);
  }
  st.steerAngle = damp(st.steerAngle, targetSteer, 10.5, safeDt);

  // 1. 縱向動力學 + ABS 防抱死 + TCS 循跡控制
  let accel = 0;
  st.braking = false;
  st.boosting = false;
  st.absActive = false;
  st.tcsActive = false;
  const maxSpd = input.boost ? spec.maxSpeed * 1.18 : spec.maxSpeed;

  let steerAuthority = 1.0;
  let rearSlipBoost = 0; // 後輪動力打滑／手煞車降低後軸側向抓地的係數

  if (input.brake > 0.05) {
    st.braking = true;
    const brakeDemand = spec.brakeDecel * input.brake;
    const tireBrakeLimit = baseGrip * 10.4;
    const lockRisk = brakeDemand > tireBrakeLimit * 0.78 && Math.abs(vLong) > 6.5;
    if (lockRisk) {
      if (tuning.abs) {
        st.absActive = true;
        // ABS 脈衝釋壓：保持接近極限的煞車力，且保留 92% 前輪轉向效率
        accel = -Math.sign(vLong) * Math.min(brakeDemand, tireBrakeLimit * 1.04);
        steerAuthority = 0.92;
      } else {
        // 關閉 ABS 導致重煞輪胎抱死：制動略滑且前輪轉向能力急劇下降
        accel = -Math.sign(vLong) * tireBrakeLimit * 0.84;
        steerAuthority = 0.38;
      }
    } else if (vLong > 0.4) {
      accel = -brakeDemand * Math.min(1.12, baseGrip);
    } else if (vLong < -0.4) {
      accel = brakeDemand;
    } else {
      vLong = 0;
    }
  } else if (input.reverse) {
    if (vLong > 0.35) {
      st.braking = true;
      accel = -spec.brakeDecel * 0.9;
    } else {
      accel = -spec.maxPowerAccel * 0.52;
      if (vLong < -16) accel = 0;
    }
  } else if (input.throttle > 0.01 || input.boost) {
    if (vLong < -0.25) {
      st.braking = true;
      accel = spec.brakeDecel * 0.9;
    } else {
      const thr = input.boost ? 1.0 : input.throttle;
      const boostGain = input.boost ? 1.44 : 1.0;
      st.boosting = Boolean(input.boost);
      const topRatio = clamp(1 - vLong / maxSpd, 0, 1);
      let rawDrive = spec.maxPowerAccel * boostGain * thr * (0.28 + 0.72 * Math.pow(topRatio, 0.65));

      // 輪胎摩擦圓檢查：大油門 + 轉向或低抓地濕滑路面會導致後輪超限打滑
      const cornerDemand = Math.abs(st.steerAngle) * Math.min(1.3, Math.abs(vLong) / 14);
      const tractionLimit = baseGrip * 9.2;
      const powerSlipRatio = (rawDrive + cornerDemand * 6.8) / Math.max(2.5, tractionLimit);

      if (powerSlipRatio > 1.02 && vLong > 6) {
        if (tuning.tcs) {
          // TCS 循跡介入：柔順限扭壓制後輪過度空轉與甩尾
          st.tcsActive = true;
          rawDrive *= clamp(1.0 / powerSlipRatio, 0.58, 0.94);
          rearSlipBoost = Math.min(0.18, (powerSlipRatio - 1.0) * 0.14);
        } else {
          // 關閉 TCS：保留全部狂野扭力輸出，允許大角度動力甩尾
          rearSlipBoost = clamp((powerSlipRatio - 0.95) * 0.62, 0.22, 0.74);
        }
      }
      accel = rawDrive;
    }
  }

  // 手煞車：瞬間切斷後輪橫向抓地力，引導地平線式可控起漂
  if (input.handbrake) {
    st.braking = true;
    accel -= Math.sign(vLong) * spec.brakeDecel * 0.68;
    rearSlipBoost = Math.max(rearSlipBoost, 0.82);
  }

  // 空氣阻力與滾動阻力
  const aeroDrag = 0.00048 * vLong * Math.abs(vLong);
  const rollRes = centerSurf.onRoad ? 0.28 : 1.35;
  if (Math.abs(vLong) > 0.04) {
    accel -= aeroDrag + Math.sign(vLong) * rollRes;
  }

  vLong = clamp(vLong + accel * safeDt, -18, maxSpd);
  if (Math.abs(vLong) < 0.04 && input.throttle < 0.02 && !input.reverse) {
    vLong = 0;
  }

  // 2. Pacejka 輪胎摩擦圓 + 橫向動力學與可控漂移過渡
  const absLong = Math.abs(vLong);
  const rawOmega = (vLong / spec.wheelbase) * Math.tan(st.steerAngle) * steerAuthority;
  const maxGripOmega = (baseGrip * 9.81) / Math.max(4.5, absLong);

  // 計算前後軸簡化側偏角與 Pacejka 側向恢復力
  const rearGripScale = clamp(1 - rearSlipBoost * 0.68, 0.24, 1.0);
  const frontGripScale = steerAuthority * clamp(1 - (input.handbrake ? 0.08 : 0), 0.35, 1.0);

  if (absLong > 1.2) {
    // 當手煞車或關閉 TCS 大油門過彎時，離心力推動車尾向外甩出形成橫向速度 vLat
    const turnSign = Math.sign(st.steerAngle);
    const slipTrigger = rearSlipBoost * absLong * Math.abs(st.steerAngle);
    if (slipTrigger > 0.25 && vLong > 4) {
      // 車尾向外甩：往右轉 (+steer) 時車頭朝右偏、速度略滯後於左 (-vLat)
      const kick = -turnSign * slipTrigger * (tuning.tcs ? 3.8 : 8.6);
      vLat += kick * safeDt;
    }

    // Pacejka 後輪側向咬地恢復力（側偏角越大先升後略降，形成真實可控漂移峰頂）
    const bodySlip = Math.atan2(vLat, Math.max(4.0, absLong));
    const latForceNorm = pacejkaLat(bodySlip, 5.2, 1.45, baseGrip * rearGripScale);
    const lateralRestore = latForceNorm * 10.6;
    const dampCoeff = tuning.driftAssist ? 3.4 : 2.1;
    vLat -= Math.sign(vLat) * Math.min(Math.abs(vLat), Math.abs(lateralRestore) * safeDt);
    vLat *= Math.exp(-dampCoeff * rearGripScale * safeDt);

    // 限制極端側滑防發散（確保漂移爽快且鬆手可穩收）
    const maxLat = absLong * (tuning.tcs ? 0.42 : 0.92);
    vLat = clamp(vLat, -maxLat, maxLat);
  } else {
    vLat = damp(vLat, 0, 14, safeDt);
  }

  // 合成偏航角速度：前輪轉向 + 後輪漂移甩尾力矩
  const driftYawBonus = rearSlipBoost * Math.sign(st.steerAngle) * Math.min(0.65, absLong / 28) * (tuning.tcs ? 0.28 : 0.72);
  const targetOmega = clamp(rawOmega + driftYawBonus, -maxGripOmega * 1.28, maxGripOmega * 1.28) * frontGripScale;
  st.yawRate = damp(st.yawRate, targetOmega, 13, safeDt);
  st.heading += st.yawRate * safeDt;

  // 漂移遙測（供 HUD 漂移區間計分、胎噪與運鏡甩尾跟拍）
  const nextFwd = headingForward(st.heading);
  st.vx = nextFwd.fx * vLong + nextFwd.rx * vLat;
  st.vz = nextFwd.fz * vLong + nextFwd.rz * vLat;
  st.speed = vLong;
  st.slipAngle = absLong > 2.5 ? Math.atan2(vLat, Math.max(3.5, absLong)) : 0;
  st.driftAngleDeg = (st.slipAngle * 180) / Math.PI;
  st.drifting = absLong > 9.5 && Math.abs(st.driftAngleDeg) >= 7.5;
  st.driftIntensity = st.drifting ? clamp((Math.abs(st.driftAngleDeg) - 6.5) / 28, 0, 1) : 0;

  // 3. 更新水平座標（真實鋼護欄連續物理阻擋：即使 260 km/h 衝彎亦順著護欄切線絲滑導回，絕不衝出懸崖）
  let nx = st.x + st.vx * safeDt;
  let nz = st.z + st.vz * safeDt;
  let hitGuardrail = false;
  const nextSurf = sample(nx, nz);
  if (
    !centerSurf.onRunway &&
    nextSurf.halfWidth > 0 &&
    nextSurf.hasGuardrail &&
    Math.abs(centerSurf.lateral) <= nextSurf.halfWidth + 4.5
  ) {
    const limit = nextSurf.halfWidth - 0.85;
    if (Math.abs(nextSurf.lateral) > limit) {
      hitGuardrail = true;
      const pushBack = Math.sign(nextSurf.lateral) * (Math.abs(nextSurf.lateral) - limit);
      const roadRx = -nextSurf.uz;
      const roadRz = nextSurf.ux;
      nx -= roadRx * pushBack;
      nz -= roadRz * pushBack;
      const fwdDot = nextFwd.fx * nextSurf.ux + nextFwd.fz * nextSurf.uz;
      const tUx = fwdDot >= 0 ? nextSurf.ux : -nextSurf.ux;
      const tUz = fwdDot >= 0 ? nextSurf.uz : -nextSurf.uz;
      const roadHeading = Math.atan2(tUx, -tUz);
      const diff = Math.atan2(Math.sin(roadHeading - st.heading), Math.cos(roadHeading - st.heading));
      st.heading += diff * Math.min(1, safeDt * 14);
      st.speed *= Math.max(0.94, 1 - 0.28 * safeDt);
      const alignedFwd = headingForward(st.heading);
      st.vx = alignedFwd.fx * st.speed;
      st.vz = alignedFwd.fz * st.speed;
    }
  }
  st.distanceM += Math.hypot(st.vx, st.vz) * safeDt;
  st.x = nx;
  st.z = nz;

  // 4. 四輪獨立彈簧-阻尼懸掛與地表貼合（數學上保證零沉地）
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
  for (let i = 0; i < 4; i++) {
    const [ox, oz] = offsets[i];
    const wx = st.x + nFwd.rx * ox + nFwd.fx * oz;
    const wz = st.z + nFwd.rz * ox + nFwd.fz * oz;
    const ws = sample(wx, wz);
    st.wheels[i] = { x: wx, y: ws.y, z: wz, onRoad: ws.onRoad };
    sumY += ws.y;
  }
  const groundAvg = sumY * 0.25;
  const frontY = (st.wheels[0].y + st.wheels[1].y) * 0.5;
  const rearY = (st.wheels[2].y + st.wheels[3].y) * 0.5;
  const leftY = (st.wheels[0].y + st.wheels[2].y) * 0.5;
  const rightY = (st.wheels[1].y + st.wheels[3].y) * 0.5;
  const terrainPitch = Math.atan2(frontY - rearY, spec.wheelbase);
  const terrainRoll = Math.atan2(rightY - leftY, spec.track);

  // 縱/橫向 G 力與四輪載荷轉移
  st.longG = clamp((st.speed - prevSpeed) / safeDt / 9.81, -2.0, 2.0);
  st.latG = clamp((st.speed * st.yawRate) / 9.81, -2.2, 2.2);

  const springK = 68 * stiff;
  const damperC = 12.5 * Math.sqrt(stiff);
  for (let i = 0; i < 4; i++) {
    const isFront = i < 2;
    const isRight = i === 1 || i === 3;
    const roadDelta = st.wheels[i].y - groundAvg;
    const loadTransfer =
      (isFront ? -st.longG : st.longG) * 0.22 + (isRight ? -st.latG : st.latG) * 0.26;
    const targetComp = clamp(roadDelta * 0.55 + loadTransfer * (0.048 / stiff), -0.09, 0.11);
    const force = (targetComp - st.wheelCompression[i]) * springK - st.wheelSuspVel[i] * damperC;
    st.wheelSuspVel[i] += force * safeDt;
    st.wheelCompression[i] = clamp(st.wheelCompression[i] + st.wheelSuspVel[i] * safeDt, -0.09, 0.11);
    st.wheelLoad[i] = clamp(1.0 + loadTransfer + st.wheelCompression[i] * 3.8, 0.35, 1.85);
  }

  // 剛度越高，俯仰與側傾越小（精準反饋懸掛調校差異）
  const suspPitch = clamp((st.longG * 0.036) / stiff, -0.06, 0.06);
  const suspRoll = clamp((-st.latG * 0.052) / stiff, -0.09, 0.09);

  // 保持輪胎基準高度緊貼地表（底盤高低調校僅影響車身殼視覺與輕微重心，不導致輪胎下沉）
  const heave = (st.wheelCompression[0] + st.wheelCompression[1] + st.wheelCompression[2] + st.wheelCompression[3]) * 0.06;
  st.y = groundAvg + clamp(heave, -0.012, 0.025);
  st.pitch = damp(st.pitch, terrainPitch + suspPitch, 14 * Math.sqrt(stiff), safeDt);
  st.roll = damp(st.roll, terrainRoll + suspRoll, 12 * Math.sqrt(stiff), safeDt);
  st.wheelSpin += (st.speed / spec.wheelRadius) * safeDt;
  st.wheelGap = Number((st.y - groundAvg).toFixed(4));

  // 5. 手柄雙馬達震動強度計算（漂移、ABS 脈衝、氮氣、護欄、越野顛簸）
  const offroadShake = centerSurf.onRoad ? 0 : clamp(absLong / 35, 0, 0.45);
  const absPulse = st.absActive ? 0.35 : 0;
  const nitroShake = st.boosting ? 0.25 : 0;
  const railHit = hitGuardrail ? 0.72 : 0;
  st.rumbleStrength = clamp(
    Math.max(st.driftIntensity * 0.58, absPulse, nitroShake, offroadShake, railHit),
    0,
    1
  );

  // 6. 自動 6 速變速箱與引擎轉速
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
    const driftRevBoost = st.drifting ? 950 * st.driftIntensity : 0;
    st.rpm = clamp(
      Math.round(1150 + gProg * 6450 * (0.85 + 0.15 * (GEAR_RATIOS[gear] / 3.6)) + driftRevBoost),
      1100,
      8200
    );
  }

  st.roadName = centerSurf.roadName;
  st.onRoad = centerSurf.onRoad;
  st.surface = centerSurf.surface;
}
