// 地平線級駕駛物理 TDD 單元測試：四輪獨立懸掛、Pacejka 漂移過渡、ABS 防抱死與 TCS 牽引力控制
import test from 'node:test';
import assert from 'node:assert/strict';
import { getCarSpec } from '../src/vehicles/catalog.ts';
import {
  CAR_FIXED_DT,
  createCarState,
  DEFAULT_CAR_TUNING,
  stepCar,
  type CarTuning
} from '../src/vehicles/CarModel.ts';
import type { SurfaceSample } from '../src/world/WorldSurface.ts';

function flatRoad(grip = 1.0, waveAmp = 0): (x: number, z: number) => SurfaceSample {
  return (x, z) => ({
    y: waveAmp > 0 ? Math.sin(z * 0.18) * waveAmp + Math.cos(x * 0.25) * waveAmp * 0.5 : 0,
    onRoad: true,
    onRunway: false,
    hasGuardrail: false,
    surface: 'asphalt',
    grip,
    roadName: '測試賽道',
    lateral: 0,
    halfWidth: 20,
    ux: 0,
    uz: -1
  });
}

test('四輪獨立懸掛：行駛起伏路面四輪各自壓縮且硬懸掛側傾小於軟懸掛、零沉地', () => {
  const spec = getCarSpec('ferrari_458');
  const softTuning: CarTuning = { ...DEFAULT_CAR_TUNING, suspStiffness: 0.7 };
  const stiffTuning: CarTuning = { ...DEFAULT_CAR_TUNING, suspStiffness: 1.4 };

  const sSoft = createCarState(0, 0, 0, flatRoad(1.0, 0.16));
  const sStiff = createCarState(0, 0, 0, flatRoad(1.0, 0.16));

  let maxSoftRoll = 0;
  let maxStiffRoll = 0;
  let sawSuspMovement = false;

  for (let i = 0; i < 240; i++) {
    const steer = i > 80 ? 0.85 : 0;
    stepCar(sSoft, spec, { throttle: 0.9, brake: 0, reverse: false, steer }, flatRoad(1.0, 0.16), CAR_FIXED_DT, softTuning);
    stepCar(sStiff, spec, { throttle: 0.9, brake: 0, reverse: false, steer }, flatRoad(1.0, 0.16), CAR_FIXED_DT, stiffTuning);
    if (sSoft.wheelCompression.some((c) => Math.abs(c) > 0.005)) sawSuspMovement = true;
    maxSoftRoll = Math.max(maxSoftRoll, Math.abs(sSoft.roll));
    maxStiffRoll = Math.max(maxStiffRoll, Math.abs(sStiff.roll));
    assert.ok(Math.abs(sSoft.wheelGap) <= 0.08, `軟懸掛不得沉地: wheelGap=${sSoft.wheelGap}`);
    assert.ok(Math.abs(sStiff.wheelGap) <= 0.08, `硬懸掛不得沉地: wheelGap=${sStiff.wheelGap}`);
  }

  assert.equal(sawSuspMovement, true, '四輪獨立懸掛應對路面起伏與過彎載荷產生彈性壓縮');
  assert.ok(
    maxStiffRoll < maxSoftRoll * 0.85,
    `硬懸掛側傾 (${maxStiffRoll.toFixed(4)}) 應明顯小於軟懸掛 (${maxSoftRoll.toFixed(4)})`
  );
});

test('Pacejka 輪胎摩擦圓與漂移過渡：高速過彎拉手煞進入可控漂移，鬆手後平穩回正', () => {
  const spec = getCarSpec('supra_gr');
  const st = createCarState(0, 0, 0, flatRoad(1.0));

  // 先加速至 ~36 m/s (130 km/h)
  for (let i = 0; i < 360; i++) {
    stepCar(st, spec, { throttle: 1, brake: 0, reverse: false, steer: 0 }, flatRoad(1.0), CAR_FIXED_DT);
  }
  assert.ok(st.speed > 30, `應加速至 30 m/s 以上，實際 ${st.speed.toFixed(1)}`);

  // 轉向 + 拉手煞 0.6 秒觸發可控漂移
  let maxDriftDeg = 0;
  let enteredDrift = false;
  for (let i = 0; i < 120; i++) {
    const hb = i < 45;
    stepCar(st, spec, { throttle: 0.85, brake: 0, reverse: false, steer: 0.9, handbrake: hb }, flatRoad(1.0), CAR_FIXED_DT);
    maxDriftDeg = Math.max(maxDriftDeg, Math.abs(st.driftAngleDeg));
    if (st.drifting) enteredDrift = true;
  }

  assert.equal(enteredDrift, true, '高速轉向配合手煞車應平滑進入漂移狀態');
  assert.ok(maxDriftDeg >= 9 && maxDriftDeg <= 55, `漂移側滑角應落於可控區間 9°~55°，實際 ${maxDriftDeg.toFixed(1)}°`);

  // 回正方向盤行駛 1.5 秒應穩定收斂回直行
  for (let i = 0; i < 180; i++) {
    stepCar(st, spec, { throttle: 0.5, brake: 0, reverse: false, steer: 0 }, flatRoad(1.0), CAR_FIXED_DT);
  }
  assert.ok(Math.abs(st.driftAngleDeg) < 4.5, `鬆開轉向後漂移角應平穩收斂 (<4.5°)，實際 ${st.driftAngleDeg.toFixed(1)}°`);
});

test('ABS 防抱死系統：重煞同時滿舵轉向時，開啟 ABS 觸發脈衝且保留更佳轉向控制力', () => {
  const spec = getCarSpec('ferrari_458');
  const stAbsOn = createCarState(0, 0, 0, flatRoad(0.78));
  const stAbsOff = createCarState(0, 0, 0, flatRoad(0.78));

  for (let i = 0; i < 300; i++) {
    stepCar(stAbsOn, spec, { throttle: 1, brake: 0, reverse: false, steer: 0 }, flatRoad(0.78), CAR_FIXED_DT);
    stepCar(stAbsOff, spec, { throttle: 1, brake: 0, reverse: false, steer: 0 }, flatRoad(0.78), CAR_FIXED_DT);
  }

  let absTriggered = false;
  for (let i = 0; i < 140; i++) {
    stepCar(
      stAbsOn,
      spec,
      { throttle: 0, brake: 1, reverse: false, steer: 1 },
      flatRoad(0.78),
      CAR_FIXED_DT,
      { ...DEFAULT_CAR_TUNING, abs: true }
    );
    stepCar(
      stAbsOff,
      spec,
      { throttle: 0, brake: 1, reverse: false, steer: 1 },
      flatRoad(0.78),
      CAR_FIXED_DT,
      { ...DEFAULT_CAR_TUNING, abs: false }
    );
    if (stAbsOn.absActive) absTriggered = true;
  }

  assert.equal(absTriggered, true, '重煞車時開啟 ABS 應觸發 absActive');
  assert.ok(
    Math.abs(stAbsOn.heading) > Math.abs(stAbsOff.heading) * 1.18,
    `ABS 開啟重煞轉向角 (${Math.abs(stAbsOn.heading).toFixed(3)}) 應顯著優於關閉抱死 (${Math.abs(stAbsOff.heading).toFixed(3)})`
  );
});

test('TCS 牽引力控制：濕滑路面大油門出彎時開啟 TCS 抑制過度甩尾，關閉 TCS 允許狂野動力滑移', () => {
  const spec = getCarSpec('ferrari_458');
  const stTcsOn = createCarState(0, 0, 0, flatRoad(0.62));
  const stTcsOff = createCarState(0, 0, 0, flatRoad(0.62));

  // 先提速至 22 m/s
  for (let i = 0; i < 180; i++) {
    stepCar(stTcsOn, spec, { throttle: 0.8, brake: 0, reverse: false, steer: 0 }, flatRoad(0.62), CAR_FIXED_DT);
    stepCar(stTcsOff, spec, { throttle: 0.8, brake: 0, reverse: false, steer: 0 }, flatRoad(0.62), CAR_FIXED_DT);
  }

  let tcsTriggered = false;
  let maxDriftOn = 0;
  let maxDriftOff = 0;
  for (let i = 0; i < 160; i++) {
    stepCar(
      stTcsOn,
      spec,
      { throttle: 1, brake: 0, reverse: false, steer: 0.95, boost: true },
      flatRoad(0.62),
      CAR_FIXED_DT,
      { ...DEFAULT_CAR_TUNING, tcs: true, driftAssist: false }
    );
    stepCar(
      stTcsOff,
      spec,
      { throttle: 1, brake: 0, reverse: false, steer: 0.95, boost: true },
      flatRoad(0.62),
      CAR_FIXED_DT,
      { ...DEFAULT_CAR_TUNING, tcs: false, driftAssist: false }
    );
    if (stTcsOn.tcsActive) tcsTriggered = true;
    maxDriftOn = Math.max(maxDriftOn, Math.abs(stTcsOn.driftAngleDeg));
    maxDriftOff = Math.max(maxDriftOff, Math.abs(stTcsOff.driftAngleDeg));
  }

  assert.equal(tcsTriggered, true, '濕滑全油門增壓過彎應觸發 tcsActive');
  assert.ok(
    maxDriftOff > maxDriftOn * 1.25,
    `關閉 TCS 動力滑移角 (${maxDriftOff.toFixed(1)}°) 應顯著大於開啟 TCS (${maxDriftOn.toFixed(1)}°)`
  );
});
