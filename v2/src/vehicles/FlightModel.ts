// 純飛行物理模組（固定翼客機/戰機 + 直升機，零 three 依賴，確保可順暢起飛、爬升、巡航與降落）
import { clamp, damp, headingForward } from '../core/math.ts';
import type { AircraftSpec } from './catalog.ts';

export interface FlightInput {
  throttleUp: boolean;
  throttleDown: boolean;
  pitch: number; // +1 = 拉桿抬頭, -1 = 壓桿低頭
  roll: number; // +1 = 向右壓坡度/右轉, -1 = 向左
  yaw: number; // 方向舵/地面前輪
  brake: boolean;
  flapsToggle?: boolean;
  gearToggle?: boolean;
  autopilot?: boolean;
}

export interface FlightState {
  x: number;
  y: number;
  z: number;
  heading: number; // 弧度，0=-Z，+PI/2=+X
  pitch: number; // + 抬頭
  roll: number; // + 右傾
  speed: number; // 前向空速 (m/s)
  vy: number; // 垂直速度 (m/s)
  throttle: number; // [0, 1]
  onGround: boolean;
  gearDown: boolean;
  flaps: number; // 0, 1, 2
  agl: number;
  crashed: boolean;
  fanSpin: number;
  aoaDeg: number;
}

export function createFlightState(x: number, groundY: number, z: number, heading: number): FlightState {
  return {
    x,
    y: groundY,
    z,
    heading,
    pitch: 0,
    roll: 0,
    speed: 0,
    vy: 0,
    throttle: 0,
    onGround: true,
    gearDown: true,
    flaps: 1,
    agl: 0,
    crashed: false,
    fanSpin: 0,
    aoaDeg: 0
  };
}

export function stepFlight(
  st: FlightState,
  spec: AircraftSpec,
  input: FlightInput,
  groundAt: (x: number, z: number) => number,
  dt: number
): void {
  const safeDt = clamp(dt, 0, 0.05);
  if (safeDt <= 0) return;

  // 油門調整
  if (input.throttleUp) st.throttle = clamp(st.throttle + safeDt * 0.55, 0, 1);
  if (input.throttleDown) st.throttle = clamp(st.throttle - safeDt * 0.55, 0, 1);
  st.fanSpin += (2.5 + st.throttle * 34) * safeDt;

  const groundY = groundAt(st.x, st.z);

  if (spec.kind === 'helicopter') {
    stepHelicopter(st, spec, input, groundY, safeDt);
  } else {
    stepFixedWing(st, spec, input, groundY, safeDt);
  }

  st.agl = Math.max(0, st.y - groundAt(st.x, st.z));
}

function stepFixedWing(
  st: FlightState,
  spec: AircraftSpec,
  input: FlightInput,
  groundY: number,
  dt: number
): void {
  const g = 9.81;
  const flapsLift = 1 + st.flaps * 0.14;
  const flapsDrag = 1 + st.flaps * 0.18;
  const gearDrag = st.gearDown ? 1.12 : 1.0;

  // 推力、阻力與重力沿航跡分量
  const thrust = st.throttle * spec.maxThrustAccel;
  const aeroDrag = spec.dragCoef * flapsDrag * gearDrag * st.speed * st.speed;
  const rollFriction = st.onGround ? (input.brake ? 9.5 : 0.45) : 0;
  const gravAlong = g * Math.sin(st.pitch);
  st.speed = clamp(st.speed + (thrust - aeroDrag - rollFriction - gravAlong) * dt, 0, spec.maxSpeed);

  // 姿態響應
  const authority = st.onGround ? clamp(st.speed / Math.max(18, spec.rotateSpeed * 0.65), 0.15, 1) : 1;
  const targetRoll = st.onGround ? 0 : clamp(input.roll * (spec.kind === 'fighter' ? 1.15 : 0.65), -1.25, 1.25);

  if (st.onGround) {
    // 地面滑跑：只有達抬輪速度且拉桿時才可抬頭離地
    const canRotate = st.speed >= spec.rotateSpeed * 0.85;
    const targetPitch = canRotate && input.pitch > 0 ? clamp(input.pitch * 0.24, 0, 0.26) : 0;
    st.pitch = damp(st.pitch, targetPitch, 5.5, dt);
    st.roll = damp(st.roll, 0, 8, dt);
    const groundTurn = (input.yaw + input.roll * 0.65) * clamp(st.speed / 24, 0, 1) * 0.72;
    st.heading += groundTurn * dt;
  } else {
    // 空中飛行：平穩阻尼與協調轉彎
    if (Math.abs(input.roll) > 0.04) {
      st.roll = damp(st.roll, targetRoll, 3.6, dt);
    } else if (input.autopilot !== false) {
      st.roll = damp(st.roll, 0, 1.6, dt);
    }
    const maxPitch = spec.kind === 'fighter' ? 0.78 : 0.42;
    const pitchRate = spec.kind === 'fighter' ? 1.35 : 0.68;
    if (Math.abs(input.pitch) > 0.03) {
      st.pitch = clamp(st.pitch + input.pitch * pitchRate * authority * dt, -maxPitch, maxPitch);
    } else {
      // 放開搖桿時柔和回正至微仰巡航姿態
      st.pitch = damp(st.pitch, 0.015, 0.65, dt);
    }
    // 協調轉彎角速度（橫滾產生水平轉向分量）
    const bankTurn = Math.tan(clamp(st.roll, -1.05, 1.05)) * (g / Math.max(40, st.speed)) * 1.45;
    st.heading += (bankTurn + input.yaw * 0.35 * spec.turnRate) * dt;
  }

  // 升力與垂直速度計算：在 rotateSpeed 以上且抬頭時必然獲得充裕正升力離地
  const liftRatio = Math.pow(st.speed / Math.max(1, spec.rotateSpeed), 2) * flapsLift * spec.wingAreaRatio;
  const climbDemand = st.speed * Math.sin(st.pitch);
  if (st.onGround) {
    st.vy = 0;
    if (st.speed >= spec.rotateSpeed && st.pitch > 0.045) {
      st.onGround = false;
      st.vy = Math.max(2.2, climbDemand * 0.85);
    }
  } else {
    const stallFactor = clamp((liftRatio - 0.52) / 0.55, 0, 1);
    const targetVy = stallFactor * climbDemand - (1 - stallFactor) * 14;
    st.vy = damp(st.vy, targetVy, 3.8, dt);
    st.aoaDeg = clamp((st.pitch - Math.atan2(st.vy, Math.max(1, st.speed))) * (180 / Math.PI), -12, 24);
  }

  // 水平位移
  const { fx, fz } = headingForward(st.heading);
  const horizSpeed = st.onGround ? st.speed : st.speed * Math.cos(st.pitch * 0.85);
  st.x += fx * horizSpeed * dt;
  st.z += fz * horizSpeed * dt;
  st.y += st.vy * dt;

  // 觸地與平順接地
  if (st.y <= groundY) {
    st.y = groundY;
    if (!st.onGround) {
      st.onGround = true;
      st.vy = 0;
      st.pitch = Math.min(st.pitch, 0.04);
      st.roll = 0;
      if (st.y <= groundY + 0.05 && input.throttleDown) {
        st.gearDown = true;
      }
    }
  }

  // 高空自動收起落架（玩家也可手動控制）
  if (!st.onGround && st.y - groundY > 85 && st.gearDown && st.vy > 1.5) {
    st.gearDown = false;
  }
}

function stepHelicopter(
  st: FlightState,
  spec: AircraftSpec,
  input: FlightInput,
  groundY: number,
  dt: number
): void {
  // 油門 0.5 為懸停基準，高於 0.5 爬升、低於 0.5 下降
  const collective = st.throttle;
  const targetVy = (collective - 0.45) * 22;
  st.vy = damp(st.vy, st.onGround && targetVy < 0 ? 0 : targetVy, 3.2, dt);

  const targetPitch = -input.pitch * 0.34;
  const targetRoll = input.roll * 0.38;
  st.pitch = damp(st.pitch, st.onGround ? 0 : targetPitch, 4.0, dt);
  st.roll = damp(st.roll, st.onGround ? 0 : targetRoll, 4.0, dt);
  st.heading += (input.yaw * 1.15 + input.roll * 0.65) * dt;

  const targetSpeed = st.onGround ? 0 : -st.pitch * spec.maxSpeed * 2.6;
  st.speed = damp(st.speed, clamp(targetSpeed, -18, spec.maxSpeed), 1.8, dt);

  const { fx, fz } = headingForward(st.heading);
  st.x += fx * st.speed * dt;
  st.z += fz * st.speed * dt;
  st.y += st.vy * dt;

  if (st.y <= groundY) {
    st.y = groundY;
    st.vy = 0;
    st.onGround = true;
    st.speed = damp(st.speed, 0, 4, dt);
  } else {
    st.onGround = false;
  }
}
