'use strict';
/**
 * 專項驗證腳本：驗證 1-4 路境風格改造（陸空雙層地表、台灣經典公路、光影氛圍、純淨漫遊）
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const DIST = path.join(__dirname, 'dist');

// 1. 驗證 TerrainMicroDetail 陸空雙層地表著色器注入與狀態切換
const tmd = require(path.join(DIST, 'terrain-microdetail.js'));
assert.strictEqual(typeof tmd.setGroundStyle, 'function', 'TerrainMicroDetail.setGroundStyle 必須存在');
assert.strictEqual(typeof tmd.getGroundStyle, 'function', 'TerrainMicroDetail.getGroundStyle 必須存在');

tmd.setGroundStyle(0.85, 0.9);
const gs = tmd.getGroundStyle();
assert.ok(Math.abs(gs.stylizeBlend - 0.85) < 1e-6, 'stylizeBlend 應正確更新為 0.85');
assert.ok(Math.abs(gs.wetness - 0.9) < 1e-6, 'wetness 應正確更新為 0.9');

const mockShader = {
  uniforms: {},
  vertexShader: '#include <beginnormal_vertex>\n#include <begin_vertex>',
  fragmentShader: '#include <color_fragment>\n#include <alphamap_fragment>\n#include <roughnessmap_fragment>'
};
tmd.inject(mockShader, { grass: {}, asphalt: {}, rock: {}, forest: {} });
assert.ok(mockShader.uniforms.uGroundStylizeBlend, 'Shader 應綁定 uGroundStylizeBlend');
assert.ok(mockShader.uniforms.uTerrainWetness, 'Shader 應綁定 uTerrainWetness');
assert.ok(mockShader.fragmentShader.includes('uGroundStylizeBlend'), 'Fragment Shader 應包含 uGroundStylizeBlend');
assert.ok(mockShader.fragmentShader.includes('uTerrainWetness'), 'Fragment Shader 應包含 uTerrainWetness');

// 2. 驗證 SkyboundRoadUnfolds（極簡 THREE mock，零瀏覽器開銷）
global.TerrainMicroDetail = tmd;
global.SkyboundGTA6Visuals = {
  lastPreset: null,
  setPreset(p) { this.lastPreset = p; return p; }
};

class MockObj {
  constructor() {
    this.children = [];
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.matrix = {};
    this.visible = true;
  }
  add(...items) { this.children.push(...items); }
  remove(item) { this.children = this.children.filter((c) => c !== item); }
  updateMatrix() {}
}
class MockGeo {
  setAttribute() {}
  computeVertexNormals() {}
  rotateX() {}
  dispose() {}
}
class MockMat {
  constructor(opts = {}) { Object.assign(this, opts); }
  dispose() {}
}
class MockMesh extends MockObj {
  constructor(g, m) { super(); this.geometry = g; this.material = m; }
}
class MockInstanced extends MockMesh {
  constructor(g, m, count) { super(g, m); this.count = count; this.instanceMatrix = { needsUpdate: false }; }
  setMatrixAt() {}
}

const MockTHREE = {
  Group: MockObj,
  Object3D: MockObj,
  BufferGeometry: MockGeo,
  Float32BufferAttribute: class {},
  BufferAttribute: class {},
  BoxGeometry: MockGeo,
  ConeGeometry: MockGeo,
  CylinderGeometry: MockGeo,
  SphereGeometry: MockGeo,
  DodecahedronGeometry: MockGeo,
  PlaneGeometry: MockGeo,
  MeshStandardMaterial: MockMat,
  MeshBasicMaterial: MockMat,
  PointsMaterial: MockMat,
  Mesh: MockMesh,
  Points: MockMesh,
  InstancedMesh: MockInstanced,
  DoubleSide: 2
};

const ru = require(path.join(DIST, 'road-unfolds-kit.js'));
assert.strictEqual(ru.ROUTE_DEFS.length, 3, '應定義 3 條台灣經典公路');
assert.strictEqual(ru.ATMOSPHERE_ORDER.length, 4, '應定義 4 套電影光影氛圍');
assert.strictEqual(ru.CAMERA_MODES.length, 4, '應定義 4 種電影鏡頭');

const scene = new MockObj();
ru.init({
  THREE: MockTHREE,
  scene,
  ctx: {
    renderedGround: (x, z) => 120 + Math.sin(x * 0.005) * 35 + Math.cos(z * 0.005) * 20,
    lonLatToWorld: (lon, lat) => ({ x: (lon - 121.0) * 10000, z: (25.0 - lat) * 10000 })
  }
});

const st = ru.getState();
assert.strictEqual(st.initialized, true, 'init 後應標記 initialized');
assert.strictEqual(st.routeCount, 3, '應建構 3 條經典公路網格');

// 測試武嶺精修公路貼地查詢防沉地
const wulingDef = ru.ROUTE_DEFS[0];
const wulingOrigin = { x: (wulingDef.lon - 121.0) * 10000, z: (25.0 - wulingDef.lat) * 10000 };
const hit = ru.sampleSurface(wulingOrigin.x, wulingOrigin.z);
assert.ok(hit && hit.onRoad, '武嶺起點應命中經典精修公路');
const baseH = 120 + Math.sin(wulingOrigin.x * 0.005) * 35 + Math.cos(wulingOrigin.z * 0.005) * 20;
assert.ok(hit.deckY > baseH, '精修公路 deckY 必須嚴格高於基礎地形以防輪胎下沉');

// 測試 4 套光影氛圍切換
const rainPreset = ru.applyAtmospherePreset('jiufen_rain_night');
assert.strictEqual(rainPreset.id, 'jiufen_rain_night');
assert.strictEqual(global.SkyboundGTA6Visuals.lastPreset, 'night');
assert.strictEqual(tmd.getGroundStyle().wetness, 1.0, '九份雨夜應將地表濕潤度設為 1.0');

const nextPreset = ru.cycleAtmospherePreset();
assert.strictEqual(nextPreset.id, 'taimali_sunrise', '循環光影應回到太麻里日出');

// 測試高空 vs 地面陸空雙層地表平滑更新
tmd.setGroundStyle(1.0, 0.0);
for (let i = 0; i < 40; i++) {
  ru.update({ dt: 0.1, geActive: false, agl: 1600, viewerX: 0, viewerY: 1600, viewerZ: 0, weather: '0' });
}
assert.ok(tmd.getGroundStyle().stylizeBlend < 0.02, '高空飛行 (1600m) 應自動淡出風格化地表，維持衛星圖');

for (let i = 0; i < 40; i++) {
  ru.update({ dt: 0.1, geActive: true, agl: 2, viewerX: wulingOrigin.x, viewerY: hit.deckY, viewerZ: wulingOrigin.z, weather: '0' });
}
assert.ok(tmd.getGroundStyle().stylizeBlend > 0.98, '地面駕駛應自動啟用 100% 風格化高清地貌');

// 測試純淨漫遊與電影鏡頭循環
assert.strictEqual(ru.togglePureRoam(), true);
const c1 = ru.cycleRoamCamera();
const c2 = ru.cycleRoamCamera();
const c3 = ru.cycleRoamCamera();
assert.strictEqual(c1.id, 'aerial_chase');
assert.strictEqual(c2.id, 'front_quarter');
assert.strictEqual(c3.id, 'low_wheel');
assert.strictEqual(ru.togglePureRoam(), false);

// 3. 檢查 HTML 正確引入腳本
for (const htmlFile of ['index.html', 'iphone.html']) {
  const html = fs.readFileSync(path.join(DIST, htmlFile), 'utf8');
  assert.ok(html.includes('road-unfolds-kit.js'), htmlFile + ' 必須引入 road-unfolds-kit.js');
}

console.log('✅ verify-road-unfolds.cjs 全部斷言通過（陸空雙層地表 / 3條台灣經典公路 / 4套電影光影 / 純淨漫遊）');
