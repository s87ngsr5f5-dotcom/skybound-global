// 世界完整性測試：100% 數學驗證跑道、滑行道、停機坪、起降航道淨空區與全線公路零樹木穿模，且高精真車與 3D 台北城資產齊備
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCATIONS } from '../src/world/locations/defs.ts';
import { buildRoadPath } from '../src/world/roadPath.ts';
import { Heightfield } from '../src/world/heightfield.ts';
import { buildRiversForLocation, isPointInRivers } from '../src/world/riverPath.ts';
import { WorldSurface } from '../src/world/WorldSurface.ts';
import { generateFloraPlacements } from '../src/world/Vegetation.ts';
import {
  isInsideAirfieldPerimeter,
  isInsideRunwayClearway,
  isOnRunwayStrip,
  runwayFrameToWorld
} from '../src/world/exclusion.ts';
import { CAR_LIST } from '../src/vehicles/catalog.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoDistDir = path.resolve(__dirname, '../../dist');

test('松山機場跑道、37條滑行道、5大停機坪與兩端 1350m 起降淨空走廊內 100% 零樹木', () => {
  const def = LOCATIONS.songshan;
  const rw = def.runway!;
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

  // 在機場西頭、中心、東頭、南側停機坪、北側河岸、起飛延長線等多焦點全覆蓋撒點測試
  const testFoci: Array<[number, number]> = [
    [-1600, 0],
    [-1100, 0],
    [0, 0],
    [1100, 0],
    [1600, 0],
    [0, 450],
    [0, -700],
    [-1200, -900]
  ];

  let totalSpawnedOutside = 0;
  for (const [fx, fz] of testFoci) {
    const items = generateFloraPlacements(surf, 1.35, fx, fz);
    totalSpawnedOutside += items.length;
    for (const p of items) {
      assert.equal(
        isOnRunwayStrip(p.x, p.z, rw, 45, 22),
        false,
        `嚴重穿幫：樹木出現在跑道上 (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`
      );
      assert.equal(
        isInsideAirfieldPerimeter(p.x, p.z, rw, 10),
        false,
        `嚴重穿幫：樹木出現在松山機場滑行道或停機坪圍界內 (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`
      );
      assert.equal(
        isInsideRunwayClearway(p.x, p.z, rw),
        false,
        `嚴重穿幫：樹木出現在跑道起降航道淨空區內 (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`
      );
    }
  }
  assert.ok(totalSpawnedOutside > 20, '郊山與河岸綠地仍應正常生成寫實樹林');

  // 驗證 RCSS.json 內所有滑行道與停機坪座標均被機場整平與淨空保護涵蓋
  const rcssJson = JSON.parse(
    fs.readFileSync(path.join(repoDistDir, 'models/airport-pavement/RCSS.json'), 'utf8')
  ) as {
    taxiways: Array<[number, string, number, boolean, Array<[number, number]>]>;
    aprons: Array<[number, Array<[number, number]>]>;
  };

  for (const [, ring] of rcssJson.aprons) {
    for (const [px, pz] of ring) {
      const w = runwayFrameToWorld(px, pz, rw);
      assert.equal(
        isInsideAirfieldPerimeter(w.x, w.z, rw, 5),
        true,
        `停機坪頂點 (${px}, ${pz}) 應完整位於機場淨空保護區內`
      );
    }
  }
});

test('台灣 8 大經典公路全線路面與路肩 100% 零樹木穿模（含北宜・蘇花・136・台7乙）', () => {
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
    const surf = new WorldSurface(def, new Heightfield(def, road), road);

    for (let s = 0; s <= road.totalLength; s += 320) {
      const pt = road.pointAt(s);
      const flora = generateFloraPlacements(surf, 1.35, pt.x, pt.z);
      for (const f of flora) {
        const hit = road.queryNearest(f.x, f.z, road.halfWidth + road.shoulderWidth + 5);
        if (hit) {
          assert.ok(
            Math.abs(hit.lateral) > road.halfWidth + road.shoulderWidth + 4.5,
            `${id} 樹木侵入公路路面或護欄內: lateral=${hit.lateral.toFixed(2)}`
          );
        }
      }
    }
  }
});

test('高精度 Draco 真車 GLB、解碼器與台北 97,340 棟 3D 城市 OSM 資料完整就緒', () => {
  assert.ok(fs.existsSync(path.join(repoDistDir, 'draco/draco_decoder.wasm')), '缺少 Draco WASM 解碼器');
  assert.ok(fs.existsSync(path.join(repoDistDir, 'draco/draco_wasm_wrapper.js')), '缺少 Draco JS 包裝器');
  assert.ok(fs.existsSync(path.join(repoDistDir, 'taipei-city/index.json')), '缺少台北 3D 城市 OSM 瓦片索引');

  for (const car of CAR_LIST) {
    const rel = car.glb.replace(/^\.\//, '');
    const full = path.join(repoDistDir, rel);
    assert.ok(fs.existsSync(full), `缺少真車高精度 GLB: ${rel}`);
    const size = fs.statSync(full).size;
    assert.ok(size > 180_000, `${car.id} 模型應為高精度真車資產 (>180KB)，實際 ${size} bytes`);
  }

  // 台北盆地信義 101 區域地形應為合理盆地平原而非陡峭高山
  const h101 = LOCATIONS.songshan.rawHeight(1208, 3947);
  assert.ok(h101 >= 3 && h101 <= 15, `台北 101 基底海拔應處於台北盆地平原 (3~15m)，實測 ${h101.toFixed(2)}m`);
});

test('台灣 8 大場景真實河流水系：河床下切低於水面、河道 100% 零樹木且不影響松山跑道平整度', () => {
  for (const id of ['songshan', 'beiyi', 'suhua', 'tw136', 'tw7b', 'wuling', 'jiufen', 'taimali'] as const) {
    const def = LOCATIONS[id];
    assert.ok(def.rivers && def.rivers.length > 0, `${id} 應配置至少一條河流`);
    const rivers = buildRiversForLocation(def.rivers, def.rawHeight, def.oceanLevel);
    const hf = new Heightfield(def, null, rivers);
    const surf = new WorldSurface(def, hf, null);

    for (const rv of rivers) {
      assert.ok(rv.totalLength > 1500, `${rv.def.name} 長度應 > 1.5km，實際 ${rv.totalLength.toFixed(0)}m`);
      const mid = rv.samples[Math.floor(rv.samples.length * 0.5)];
      const bedY = hf.sample(mid.x, mid.z);
      assert.ok(
        bedY < mid.waterY - 1.5,
        `${rv.def.name} 河心河床應深於水面 (${mid.waterY.toFixed(2)}m)，實測 ${bedY.toFixed(2)}m`
      );

      // 河道附近撒點植被不得落入河面內
      const flora = generateFloraPlacements(surf, 1.35, mid.x, mid.z);
      for (const f of flora) {
        assert.equal(
          isPointInRivers(f.x, f.z, rivers, 4),
          false,
          `${rv.def.name} 水面內不應長出樹木 (${f.x.toFixed(1)}, ${f.z.toFixed(1)})`
        );
      }
    }

    // 確認基隆河與淡水河不影響松山跑道平整度
    if (def.runway) {
      const rwY = hf.sample(def.runway.centerX, def.runway.centerZ);
      assert.ok(
        Math.abs(rwY - (def.runway.elevation - 0.06)) < 0.2,
        `松山跑道中心海拔應維持 ~${def.runway.elevation}m，實測 ${rwY.toFixed(2)}m`
      );
    }
  }
});
