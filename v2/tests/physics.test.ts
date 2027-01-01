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

test('台灣 8 大公路場景（含北宜・蘇花・136・台7乙・台北・武嶺・九份・太麻里）出生點必在路面上且 120Hz 駕駛全程輪胎零沉地', () => {
  const carSpec = CAR_LIST[0];
  for (const id of ['songshan', 'beiyi', 'suhua', 'tw136', 'tw7b', 'wuling', 'jiufen', 'taimali'] as const) {
    const def = LOCATIONS[id];
    const road = buildRoadPath({
      id: def.road!.id,
      name: def.road!.name,
      closed: def.road!.closed,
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
      assert.ok(Math.abs(st.wheelGap) < 0.04, `${id} 輪地間隙異常: ${st.wheelGap}`);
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

test('台灣 8 大場景公路均為 13.5km+ 無縫閉合大環線，且太麻里 240km/h 極速過彎全程受護欄保護不衝出山坡', () => {
  for (const id of ['songshan', 'beiyi', 'suhua', 'tw136', 'tw7b', 'wuling', 'jiufen', 'taimali'] as const) {
    const def = LOCATIONS[id];
    const road = buildRoadPath({
      id: def.road!.id,
      name: def.road!.name,
      closed: def.road!.closed,
      waypoints: def.road!.waypoints,
      width: def.road!.width,
      shoulder: def.road!.shoulder,
      maxGrade: def.road!.maxGrade,
      deckOffset: def.road!.deckOffset,
      baseHeight: def.rawHeight
    });
    assert.equal(road.closed, true, `${id} 應為閉合環線公路`);
    assert.ok(road.totalLength >= 13500, `${id} 環線總長應 >= 13.5km，實測 ${(road.totalLength / 1000).toFixed(2)}km`);
    const pStart = road.points[0];
    const pEnd = road.points[road.points.length - 1];
    assert.ok(Math.hypot(pStart.x - pEnd.x, pStart.z - pEnd.z) < 0.1, `${id} 首尾平面應無縫閉合`);
    assert.ok(Math.abs(pStart.y - pEnd.y) < 0.05, `${id} 首尾高程應零台階無縫閉合`);
  }

  // 模擬玩家在太麻里海岸不打方向盤全油門 + Boost 飆至 240+ km/h 持續 45 秒（約 3 公里），驗證鋼護欄順暢導引不飛出懸崖山坡
  const tmDef = LOCATIONS.taimali;
  const tmRoad = buildRoadPath({
    id: tmDef.road!.id,
    name: tmDef.road!.name,
    closed: tmDef.road!.closed,
    waypoints: tmDef.road!.waypoints,
    width: tmDef.road!.width,
    shoulder: tmDef.road!.shoulder,
    maxGrade: tmDef.road!.maxGrade,
    deckOffset: tmDef.road!.deckOffset,
    baseHeight: tmDef.rawHeight
  });
  const tmHf = new Heightfield(tmDef, tmRoad);
  const tmSurf = new WorldSurface(tmDef, tmHf, tmRoad);
  const sp = tmRoad.pointAt(tmRoad.totalLength * tmDef.road!.spawnFraction);
  const st = createCarState(sp.x, sp.z, sp.heading, (x, z) => tmSurf.sample(x, z));

  for (let i = 0; i < 120 * 45; i++) {
    stepCar(
      st,
      CAR_LIST[0],
      { throttle: 1, brake: 0, reverse: false, steer: 0, boost: true },
      (x, z) => tmSurf.sample(x, z),
      CAR_FIXED_DT
    );
    assert.equal(st.onRoad, true, `第 ${(i / 120).toFixed(2)}s 車輛不應衝出護欄掉上山坡 (x=${st.x.toFixed(1)}, z=${st.z.toFixed(1)})`);
  }
  assert.ok(st.distanceM > 2400, `45 秒極速行駛距離應 > 2.4km，實測 ${(st.distanceM / 1000).toFixed(2)}km`);
});
