// 單元測試：驗證松山真實方位角跑道起飛爬升 300m、120Hz 駕駛物理、四大台灣場景公路與防沉地保證
import test from 'node:test';
import assert from 'node:assert/strict';
import { LOCATIONS } from '../src/world/locations/defs.ts';
import { buildRoadPath } from '../src/world/roadPath.ts';
import { Heightfield } from '../src/world/heightfield.ts';
import { WorldSurface } from '../src/world/WorldSurface.ts';
import { AIRCRAFT_LIST, CAR_LIST } from '../src/vehicles/catalog.ts';
import { createFlightState, stepFlight } from '../src/vehicles/FlightModel.ts';
import { CAR_FIXED_DT, createCarState, stepCar } from '../src/vehicles/CarModel.ts';

test('松山機場 A320neo 全油門滑跑可順利抬輪離地並爬升至 300m 以上', () => {
  const def = LOCATIONS.songshan;
  const hf = new Heightfield(def, null);
  const surf = new WorldSurface(def, hf, null);
  const rw = def.runway!;
  const startX = rw.centerX - Math.sin(rw.heading) * (rw.length * 0.43);
  const startZ = rw.centerZ + Math.cos(rw.heading) * (rw.length * 0.43);
  const st = createFlightState(startX, rw.elevation, startZ, rw.heading);
  const spec = AIRCRAFT_LIST[0];

  for (let i = 0; i < 60 * 40; i++) {
    const pitch = st.speed >= spec.rotateSpeed ? (st.agl < 320 ? 0.55 : 0) : 0;
    stepFlight(
      st,
      spec,
      { throttleUp: true, throttleDown: false, pitch, roll: 0, yaw: 0, brake: false },
      (x, z) => surf.sample(x, z).y,
      1 / 60
    );
  }
  assert.equal(st.onGround, false, '飛機應已離地');
  assert.ok(st.agl > 300, `期望 AGL > 300m，實測 ${st.agl.toFixed(1)}m`);
});

test('四大公路場景（含台北敦化信義大道、武嶺、九份、太麻里）出生點必在路面上且 120Hz 駕駛全程輪胎零沉地', () => {
  const carSpec = CAR_LIST[0];
  for (const id of ['songshan', 'wuling', 'jiufen', 'taimali'] as const) {
    const def = LOCATIONS[id];
    const road = buildRoadPath({
      id: def.road!.id,
      name: def.road!.name,
      waypoints: def.road!.waypoints,
      width: def.road!.width,
      shoulder: def.road!.shoulder,
      maxGrade: def.road!.maxGrade,
      deckOffset: def.road!.deckOffset,
      baseHeight: def.rawHeight
    });
    const hf = new Heightfield(def, road);
    const surf = new WorldSurface(def, hf, road);
    const sp = road.pointAt(road.totalLength * def.road!.spawnFraction);
    const st = createCarState(sp.x, sp.z, sp.heading, (x, z) => surf.sample(x, z));

    assert.equal(st.onRoad, true, `${id} 出生點應位於公路上`);
    for (let i = 0; i < 120 * 5; i++) {
      stepCar(st, carSpec, { throttle: 0.8, brake: 0, reverse: false, steer: 0 }, (x, z) => surf.sample(x, z), CAR_FIXED_DT);
      assert.ok(Math.abs(st.wheelGap) < 0.005, `${id} 輪地間隙異常: ${st.wheelGap}`);
      const deckY = surf.sample(st.x, st.z).y;
      assert.ok(st.y >= deckY - 0.15, `${id} 車身疑似沉入路面下: carY=${st.y}, deckY=${deckY}`);
    }
    assert.ok(st.speed > 18, `${id} 加速 5 秒後速度應 > 18 m/s，實測 ${st.speed.toFixed(1)}`);
  }
});

test('車輛高速前進時按倒車會先煞停而不會瞬間反向彈跳', () => {
  const def = LOCATIONS.wuling;
  const road = buildRoadPath({
    id: def.road!.id,
    name: def.road!.name,
    waypoints: def.road!.waypoints,
    width: def.road!.width,
    baseHeight: def.rawHeight
  });
  const surf = new WorldSurface(def, new Heightfield(def, road), road);
  const sp = road.pointAt(road.totalLength * 0.45);
  const st = createCarState(sp.x, sp.z, sp.heading, (x, z) => surf.sample(x, z));
  st.speed = 25;

  stepCar(st, CAR_LIST[0], { throttle: 0, brake: 0, reverse: true, steer: 0 }, (x, z) => surf.sample(x, z), CAR_FIXED_DT);
  assert.ok(st.speed > 20, '高速前進按倒車應先進入煞車減速');
  assert.equal(st.braking, true, '應點亮煞車燈狀態');
});
