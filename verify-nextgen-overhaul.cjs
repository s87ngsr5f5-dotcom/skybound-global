'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');

console.log('=== Skybound Air Next-Gen Overhaul Verification ===');

// 1. Save Migration (v1/v2 -> v3) + Backup + Rollback
{
  const SaveMig = require(path.join(DIST, 'save-migration.js'));
  const mem = {
    'skybound.career.v1': JSON.stringify({ xp: 1200, credits: 50000 }),
    'skybound.controls.v2': JSON.stringify({ sensitivity: 0.8 }),
    'skybound.tutorial.v2': JSON.stringify({ stage1: { completed: true } })
  };
  const storage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; },
    key: (i) => Object.keys(mem)[i] || null,
    get length() { return Object.keys(mem).length; }
  };

  const res = SaveMig.migrateSaves(storage);
  assert.strictEqual(res.ok, true, 'migrateSaves should succeed');
  assert.strictEqual(storage.getItem('skybound.saveSchemaVersion'), '3', 'schema version must be 3');
  assert.ok(storage.getItem('skybound.saveBackup.v3'), 'backup key must exist');

  SaveMig.recordLastSession({ mode: 'flight', vehicleId: 'a223', vehicleName: 'Airbus A220-300', locationId: 'RCTP', locationLabel: '桃園 RCTP' }, storage);
  const last = SaveMig.getLastSession(storage);
  assert.strictEqual(last.vehicleId, 'a223', 'lastSession vehicleId must persist');

  const rb = SaveMig.rollbackSaveMigration(storage);
  assert.strictEqual(rb.ok, true, 'rollback must succeed');
  assert.strictEqual(JSON.parse(storage.getItem('skybound.career.v1')).xp, 1200, 'original career XP must survive rollback');
  console.log('1. Save migration v3 + backup + session resume + rollback: OK');
}

// 2. Boot Loader never shows 100% on WEBGL_UNAVAILABLE / failure
{
  const loader = require(path.join(DIST, 'boot-loader.js'));
  loader.registerAsset('core', 'a.js');
  loader.markAssetLoaded('a.js');
  assert.ok(loader.getOverallProgress() < 1.0, 'progress before markReady must be < 1.0');
  loader.markFailed('WEBGL_UNAVAILABLE', { stage: 'core', detail: 'WebGL unavailable test' });
  assert.ok(loader.getOverallProgress() < 1.0, 'progress on failure must be < 1.0');
  loader.destroy();
  console.log('2. Boot loader failure progress < 100% invariant: OK');
}

// 3. Civil Aircraft Asset Registry (c172s + a223)
{
  const Reg = require(path.join(DIST, 'aircraft-asset-registry.js'));
  for (const id of ['c172s', 'a223']) {
    const meta = Reg.getMetadata(id);
    assert.ok(meta, `metadata for ${id} must exist`);
    assert.strictEqual(meta.isApproximate, false, `${id} must be primary refined civil showcase`);
    assert.ok(meta.budget && meta.budget.maxTrianglesNear > 0, `${id} must define triangle budget`);
    assert.ok(meta.license && meta.source, `${id} must disclose source and license`);
  }
  console.log('3. Civil aircraft asset registry (c172s, a223): OK');
}

// 4. Proving Ground (桃園大園封閉試車場): 4 checkpoints -> lap -> PB -> retry preserves PB
{
  const PG = require(path.join(DIST, 'proving-ground.js'));
  const mem = {};
  const storage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); }
  };
  const tr = PG.createTracker({ originX: 0, originZ: 0, carId: 'gt3rs', storage });
  const cps = PG.TRACK_CONFIG.checkpoints;

  // Cross start line
  const r0 = PG.stepTracker(tr, cps[0].x, cps[0].z, 0.5);
  assert.strictEqual(r0.event, 'lap_started', 'crossing start gantry starts lap');

  // Cross CP1, CP2, CP3 with time elapsed
  const r1 = PG.stepTracker(tr, cps[1].x, cps[1].z, 12.0);
  assert.strictEqual(r1.event, 'checkpoint');
  const r2 = PG.stepTracker(tr, cps[2].x, cps[2].z, 14.0);
  assert.strictEqual(r2.event, 'checkpoint');
  const r3 = PG.stepTracker(tr, cps[3].x, cps[3].z, 15.0);
  assert.strictEqual(r3.event, 'checkpoint');

  // Cross start/finish line to finish lap
  const rFin = PG.stepTracker(tr, cps[0].x, cps[0].z, 10.0);
  assert.strictEqual(rFin.event, 'lap_finished', 'completing all checkpoints finishes lap');
  assert.strictEqual(rFin.isNewPB, true, 'first lap must set new PB');
  const savedPb = PG.getBestLap(storage);
  assert.strictEqual(savedPb.bestMs, rFin.lapMs, 'PB must persist to storage');

  // Retry must NOT delete PB
  PG.resetRunPreservingPB(tr);
  assert.strictEqual(tr.currentLapMs, 0, 'retry resets current lap timer');
  assert.strictEqual(tr.bestMs, savedPb.bestMs, 'retry preserves PB in tracker');
  assert.strictEqual(PG.getBestLap(storage).bestMs, savedPb.bestMs, 'retry preserves PB in storage');
  console.log('4. Dayuan Proving Ground 4-checkpoint lap & PB retention on retry: OK');
}

// 5. Honest 5-Tier Quality & Render Disclosure (no misleading RT claim on raster)
{
  const Perf = require(path.join(DIST, 'perf-diagnostics.js'));
  const disc = Perf.getRenderDisclosure();
  assert.ok(disc && typeof disc.activeRenderPath === 'string', 'getRenderDisclosure must return activeRenderPath');
  assert.strictEqual(disc.hardwareRayTracingSupported, false, 'must not claim hardware ray tracing on WebGL raster');
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  assert.ok(html.includes('id="rtLighting"'), 'index.html must retain #rtLighting id');
  assert.ok(html.includes('環境反射與體積大氣（PMREM 光柵）'), 'index.html must honestly label PMREM raster');
  assert.ok(html.includes('id="hangarApplyLivery"'), 'index.html must include #hangarApplyLivery confirm button');
  console.log('5. Honest 5-tier quality disclosure & HTML wiring: OK');
}

// 6. Experimental CPU BVH Path-Traced Photo Mode kernel
{
  const PM = require(path.join(DIST, 'photo-pathtracer.js'));
  const prims = PM.buildSubjectPrimitives('aircraft');
  const bvh = PM.buildBVH(prims);
  assert.ok(bvh, 'BVH root must build');
  let seed = 42;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const col = PM.traceRay(bvh, [0, 2, 10], [0, -0.05, -1], [0.5, 0.5, 0.7], rng, 3);
  assert.strictEqual(col.length, 3, 'traceRay returns RGB tuple');
  assert.ok(col.every((c) => Number.isFinite(c) && c >= 0), 'traceRay RGB must be finite non-negative');
  console.log('6. Experimental CPU BVH Path-Tracer kernel: OK');
}

// 7. 台灣陸空總部 8 Pavilions & QA Presets
{
  const OW = require(path.join(DIST, 'ow20-menu-hud.js'));
  assert.strictEqual(OW.ENTRANCES.length, 8, 'Taiwan HQ must expose 8 original pavilions');
  const QA = require(path.join(DIST, 'qa-presets.js'));
  assert.ok(QA.list().length >= 6, 'QA presets must define >= 6 deterministic presets');
  console.log('7. Taiwan Air & Ground HQ 8 pavilions & QA presets: OK');
}

console.log('=== ALL NEXT-GEN OVERHAUL CHECKS PASSED! ===');
