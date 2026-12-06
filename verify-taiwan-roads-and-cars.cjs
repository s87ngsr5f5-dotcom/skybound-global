'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const distDir = path.join(__dirname, 'dist');
const THREE = require(path.join(distDir, 'three.js'));

const regionalOrigin = { lat: 25 + (4 + 10.535 / 60) / 60, lon: 121 + (33 + 9.085 / 60) / 60 };
const eastScale = 111319.49 * Math.cos(regionalOrigin.lat * Math.PI / 180);
const lonLatToWorld = (lon, lat) => ({
  x: (lon - regionalOrigin.lon) * eastScale,
  z: (regionalOrigin.lat - lat) * 110772
});

function createDomSandbox() {
  const byId = new Map();
  const keyListeners = { keydown: [], keyup: [] };
  const makeEl = (tag = 'div') => {
    const classes = new Set();
    const attrs = new Map();
    const listeners = new Map();
    let htmlStr = '';
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      width: 256,
      height: 128,
      hidden: false,
      value: '',
      textContent: '',
      dataset: {},
      style: {},
      children: [],
      parentNode: null,
      getContext: (kind) => (tag === 'canvas' && kind === '2d') ? new Proxy({
        measureText: (t) => ({ width: String(t || '').length * 8 }),
        createLinearGradient: () => ({ addColorStop: () => {} }),
        createRadialGradient: () => ({ addColorStop: () => {} })
      }, {
        get(t, p) { return p in t ? t[p] : () => {}; }
      }) : null,
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        toggle: (c, f) => (f === undefined ? (classes.has(c) ? (classes.delete(c), false) : (classes.add(c), true)) : (f ? classes.add(c) : classes.delete(c), Boolean(f))),
        contains: (c) => classes.has(c)
      },
      set innerHTML(v) {
        htmlStr = String(v);
        const ids = [...htmlStr.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
        for (const id of ids) {
          if (!byId.has(id)) {
            const child = makeEl(id.includes('Select') ? 'select' : 'div');
            child.id = id;
            byId.set(id, child);
          }
        }
        for (const m of htmlStr.matchAll(/<select[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
          const sel = byId.get(m[1]);
          if (sel) sel.innerHTML = m[2];
        }
      },
      get innerHTML() { return htmlStr; },
      appendChild(ch) {
        ch.parentNode = el;
        el.children.push(ch);
        if (ch.id) byId.set(ch.id, ch);
        return ch;
      },
      remove() {},
      closest() { return null; },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k); },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      querySelector(sel) {
        if (sel.startsWith('#')) return byId.get(sel.slice(1)) || null;
        return null;
      },
      querySelectorAll() { return []; }
    };
    return el;
  };

  const body = makeEl('body');
  const head = makeEl('head');
  const sandbox = {
    THREE,
    console,
    Math,
    Date,
    setTimeout,
    clearTimeout,
    document: {
      head,
      body,
      createElement: (tag) => makeEl(tag),
      getElementById: (id) => byId.get(id) || null,
      addEventListener: (ev, fn) => {
        if (keyListeners[ev]) keyListeners[ev].push(fn);
      }
    },
    window: null,
    globalThis: null,
    addEventListener: (ev, fn) => {
      if (keyListeners[ev]) keyListeners[ev].push(fn);
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.window.addEventListener = sandbox.addEventListener;
  return { sandbox, byId, keyListeners };
}

console.log('1. Checking HTML load order, Open World v107 Forza/GTA6 HUD + Vehicle Audio + Compression + Landmarks...');
for (const name of ['index.html', 'iphone.html']) {
  const html = fs.readFileSync(path.join(distDir, name), 'utf8');
  for (const tag of [
    'mobile-clean-ui.css?v=107',
    'open-world-hub.css?v=107',
    'SKYBOUND <b>OPEN WORLD</b>',
    '載入陸空開放世界',
    '<small id="edition">1.0</small>',
    'taipei-city.js?v=glass29&ground=2&airport=078&arch=098&fix=104',
    'global-scenery.js?v=0992&runways=105&pavement=125&fix=108',
    'taiwan-city.js?v=62&r=69&u=70&arch=098&infill=108&fix=108',
    'ground-detail.js?v=0991&runways=105&pavement=125&fix=108',
    'taiwan-n1-freeway.js?v=183',
    'taiwan-road-network.js?v=183',
    'taiwan-scenic-offroad.js?v=105',
    'taiwan-vehicles-catalog.js?v=183',
    'taiwan-interactive-landmarks.js?v=104',
    'vehicle-audio-engine.js?v=107',
    'ground-explorer.js?v=183',
    'gta6-visual-realism.js?v=108',
    'mobile-clean-ui.js?v=107',
    'map-ai-model.js?v=600',
    'draco-loader.js?v=102',
    'open-world-map-entry.js?v=104',
    'campaign-story.js?v=101',
    'ge=101&ow=101&lm=104&gta=107'
  ]) {
    assert.ok(html.includes(tag), `${name} must include ${tag}`);
  }
  assert.ok(html.indexOf('mobile-clean-ui.css') < html.indexOf('open-world-hub.css?v=107'), `${name}: open-world-hub.css after mobile-clean-ui.css`);
  assert.ok(html.indexOf('src="taiwan-n1-freeway.js') < html.indexOf('src="taiwan-road-network.js'), `${name}: taiwan-road-network.js after taiwan-n1-freeway.js`);
  assert.ok(html.indexOf('src="taiwan-road-network.js') < html.indexOf('src="taiwan-scenic-offroad.js'), `${name}: taiwan-scenic-offroad.js after taiwan-road-network.js`);
  assert.ok(html.indexOf('src="taiwan-scenic-offroad.js') < html.indexOf('src="taiwan-vehicles-catalog.js'), `${name}: taiwan-vehicles-catalog.js after taiwan-scenic-offroad.js`);
  assert.ok(html.indexOf('src="taiwan-vehicles-catalog.js') < html.indexOf('src="taiwan-interactive-landmarks.js'), `${name}: taiwan-interactive-landmarks.js after taiwan-vehicles-catalog.js`);
  assert.ok(html.indexOf('src="taiwan-interactive-landmarks.js') < html.indexOf('src="vehicle-audio-engine.js'), `${name}: vehicle-audio-engine.js after taiwan-interactive-landmarks.js`);
  assert.ok(html.indexOf('src="vehicle-audio-engine.js') < html.indexOf('src="ground-explorer.js'), `${name}: ground-explorer.js after vehicle-audio-engine.js`);
  assert.ok(html.indexOf('src="ground-explorer.js') < html.indexOf('src="gta6-visual-realism.js'), `${name}: gta6-visual-realism.js after ground-explorer.js`);
  assert.ok(html.indexOf('src="gta6-visual-realism.js') < html.indexOf('src="flight.js'), `${name}: flight.js after gta6-visual-realism.js`);
  assert.ok(html.indexOf('src="open-world-map-entry.js?v=104"') < html.indexOf('src="campaign-story.js?v=101"'), `${name}: open-world-map-entry.js must load before campaign-story.js`);
}

const flightJs = fs.readFileSync(path.join(distDir, 'flight.js'), 'utf8');
assert.ok(flightJs.includes('SkyboundTaiwanRoads?.refreshNear') || flightJs.includes('SkyboundTaiwanRoads.refreshNear'), 'flight.js must stream SkyboundTaiwanRoads');
assert.ok(flightJs.includes('SkyboundTaiwanScenic?.refreshNear') || flightJs.includes('SkyboundTaiwanScenic.refreshNear'), 'flight.js must stream SkyboundTaiwanScenic');
assert.ok(flightJs.includes('SkyboundTaiwanScenic.updateEffects'), 'flight.js must call SkyboundTaiwanScenic.updateEffects');
assert.ok(flightJs.includes('startFlightAt'), 'flight.js must define startFlightAt for arbitrary map-pin flight launches');

const geSource = fs.readFileSync(path.join(distDir, 'ground-explorer.js'), 'utf8');
assert.ok(!geSource.includes('roadStripGroup'), 'ground-explorer.js must not contain legacy BoxGeometry roadStripGroup loop');

const globalSceneryJs = fs.readFileSync(path.join(distDir, 'global-scenery.js'), 'utf8');
assert.ok(globalSceneryJs.includes('isNearRoad'), 'global-scenery.js must guard buildings/trees against roads via isNearRoad');
assert.ok(globalSceneryJs.includes('1100'), 'global-scenery.js must block urban apartments on high alpine ridges (>1100m)');

const taiwanCityJs = fs.readFileSync(path.join(distDir, 'taiwan-city.js'), 'utf8');
assert.ok(taiwanCityJs.includes('isNearRoad'), 'taiwan-city.js must guard buildings/trees against roads via isNearRoad');
assert.ok(!taiwanCityJs.includes('liftBridge = 8') && !taiwanCityJs.includes('liftBridge=8'), 'taiwan-city.js must not spawn lifted 8m spaghetti viaduct decks');
assert.ok(!taiwanCityJs.includes('addBox(curbs,mx,groundY') && !taiwanCityJs.includes('pierColor)'), 'taiwan-city.js must not draw giant ground-blocking city bridge piers');

console.log('2. Loading NLSC taiwan-highways.js + Taiwan road/scenic/vehicle/GE/MapEntry modules...');
const { sandbox, byId, keyListeners } = createDomSandbox();
vm.createContext(sandbox);

// Load full NLSC taiwan-highways.js (covered by read-deleted-test-assets.cjs when deleted from working tree)
const nlscCode = fs.readFileSync(path.join(distDir, 'taiwan-highways.js'), 'utf8');
vm.runInContext(nlscCode, sandbox, { filename: 'taiwan-highways.js' });
const nlscData = vm.runInContext('typeof taiwanHighways !== "undefined" ? taiwanHighways : null', sandbox);
assert.ok(Array.isArray(nlscData) && nlscData.length > 5000, 'taiwanHighways NLSC dataset must load >5000 polylines');

for (const file of [
  'taiwan-n1-freeway.js',
  'taiwan-road-network.js',
  'taiwan-scenic-offroad.js',
  'taiwan-vehicles-catalog.js',
  'taiwan-interactive-landmarks.js',
  'vehicle-audio-engine.js',
  'ground-explorer.js',
  'gta6-visual-realism.js',
  'open-world-map-entry.js'
]) {
  const code = fs.readFileSync(path.join(distDir, file), 'utf8');
  vm.runInContext(code, sandbox, { filename: file });
}

const N1 = sandbox.SkyboundTaiwanN1Freeway;
const Roads = sandbox.SkyboundTaiwanRoads;
const Scenic = sandbox.SkyboundTaiwanScenic;
const Vehicles = sandbox.SkyboundVehicles;
const InteractiveLandmarks = sandbox.SkyboundInteractiveLandmarks;
const VehicleAudio = sandbox.SkyboundVehicleAudio;
const GE = sandbox.SkyboundGroundExplorer;
const GTA6 = sandbox.SkyboundGTA6Visuals;
const MapEntry = sandbox.SkyboundMapEntry;
assert.ok(N1 && Roads && Scenic && Vehicles && InteractiveLandmarks && VehicleAudio && GE && GTA6 && MapEntry, 'All Taiwan road, scenic, vehicle, interactive landmarks, vehicle audio, ground explorer, GTA6 visuals, and MapEntry globals must exist');
assert.strictEqual(typeof GTA6.setPreset, 'function', 'SkyboundGTA6Visuals must export setPreset');
for (const fnName of ['setActive', 'setMuted', 'update', 'getProfileForSpec']) {
  assert.strictEqual(typeof VehicleAudio[fnName], 'function', `SkyboundVehicleAudio.${fnName} must be exported`);
}
for (const spec of GE.REAL_CARS) {
  const prof = VehicleAudio.getProfileForSpec(spec);
  assert.ok(prof && typeof prof.id === 'string' && prof.id.length > 0, `SkyboundVehicleAudio must map vehicle ${spec.id} to a valid engine archetype`);
}
assert.strictEqual(InteractiveLandmarks.LANDMARKS.length, 6, `Expected 6 interactive Taiwan landmarks, got ${InteractiveLandmarks.LANDMARKS?.length}`);
for (const lmId of ['cksmh', 'taipei101_plaza', 'npm_taipei', 'longshan_temple', 'chihkan_tower', 'kaohsiung_music']) {
  assert.ok(InteractiveLandmarks.LANDMARKS.some((l) => l.id === lmId), `Missing interactive landmark: ${lmId}`);
}
for (const fnName of ['refreshNear', 'isInsideLandmark', 'getFloorY', 'getNearbyLandmark', 'updateInteractionUI', 'triggerInteract', 'ensureCoords']) {
  assert.strictEqual(typeof InteractiveLandmarks[fnName], 'function', `SkyboundInteractiveLandmarks.${fnName} must be exported`);
}
InteractiveLandmarks.ensureCoords(lonLatToWorld);
const cksmhPt = lonLatToWorld(121.5218, 25.0347);
assert.strictEqual(InteractiveLandmarks.isInsideLandmark(cksmhPt.x, cksmhPt.z, 0), true, 'isInsideLandmark must return true at CKSMH Liberty Square center');
assert.strictEqual(InteractiveLandmarks.isInsideLandmark(cksmhPt.x + 5000, cksmhPt.z + 5000, 0), false, 'isInsideLandmark must return false far from landmarks');
for (const fnName of ['mount', 'unmount', 'getSelectedTarget', 'selectPinById', 'selectCoord', 'setMode', 'setRegion', 'setLayer', 'launch']) {
  assert.strictEqual(typeof MapEntry[fnName], 'function', `SkyboundMapEntry.${fnName} must be exported`);
}
assert.strictEqual(typeof N1.isNearRoad, 'function', 'SkyboundTaiwanN1Freeway must export isNearRoad');
assert.strictEqual(typeof Roads.isNearRoad, 'function', 'SkyboundTaiwanRoads must export isNearRoad');
assert.strictEqual(typeof Roads.isNearScenicRoute, 'function', 'SkyboundTaiwanRoads must export isNearScenicRoute');

// 3. Verify Taiwan Scenic Routes, Off-Road Trails & NLSC Indexing
console.log('3. Verifying 17 scenic/off-road routes, 22 scenic spots, and NLSC road indexing...');
assert.strictEqual(Roads.TAIWAN_SCENIC_ROUTES.length, 17, `Expected 17 TAIWAN_SCENIC_ROUTES, got ${Roads.TAIWAN_SCENIC_ROUTES.length}`);
const routeNames = Roads.TAIWAN_SCENIC_ROUTES.map((r) => r.name || r.highway).join(' | ');
for (const expectedRoute of ['國道3號', '國道5號', '台14甲', '台8線', '台9線', '台11線', '台18線', '台20線', '台21線', '台7線', '陽金', '丹大林道', '郡大林道', '能高越嶺', '力行產業道路', '浸水營', '大雪山林道']) {
  assert.ok(routeNames.includes(expectedRoute), `Missing scenic/offroad route: ${expectedRoute}`);
}
assert.strictEqual(Roads.SCENIC_DRIVE_SPOTS.length, 22, `Expected 22 SCENIC_DRIVE_SPOTS, got ${Roads.SCENIC_DRIVE_SPOTS.length}`);
assert.ok(Array.isArray(Roads.TAIWAN_INTERCHANGE_CONNECTORS) && Roads.TAIWAN_INTERCHANGE_CONNECTORS.length >= 14, `Expected >=14 TAIWAN_INTERCHANGE_CONNECTORS, got ${Roads.TAIWAN_INTERCHANGE_CONNECTORS?.length}`);

// Verify 1:1 sculpted beveled ExtrudeGeometry vehicle bodywork across all 44 vehicles
let totalExtrudeMeshes = 0;
let sculptedCount = 0;
for (const spec of GE.REAL_CARS) {
  const grp = Vehicles.buildDetailedVehicle(THREE, spec);
  let extrudes = 0;
  grp.traverse((o) => {
    if (o.isMesh && o.geometry && o.geometry.type === 'ExtrudeGeometry') extrudes++;
  });
  if (extrudes >= 1) sculptedCount++;
  totalExtrudeMeshes += extrudes;
}
assert.ok(sculptedCount >= 40 && totalExtrudeMeshes >= 80, `Expected >=40 sculpted ExtrudeGeometry vehicles (>=80 meshes), got ${sculptedCount} vehicles (${totalExtrudeMeshes} meshes)`);

// Altitude-aware synthetic terrain matching Wuling (3275m), Danda (2100m), Taipei (15m)
const wulingPt = lonLatToWorld(121.2757, 24.1370);
const dandaPt = lonLatToWorld(121.1155, 23.7765);
const taipeiPt = lonLatToWorld(121.5645, 25.0339);
const scenicGround = (x, z) => {
  if (Math.hypot(x - wulingPt.x, z - wulingPt.z) < 8000) return 3275;
  if (Math.hypot(x - dandaPt.x, z - dandaPt.z) < 8000) {
    // 25-degree uphill slope heading west-northwest (-X) so 4x4 hill climb is exercised
    const dx = Math.max(0, -(x - dandaPt.x));
    return 1850 + dx * 0.48;
  }
  if (Math.hypot(x - taipeiPt.x, z - taipeiPt.z) < 8000) return 15;
  return 950;
};

const scene = new THREE.Scene();
Roads.ensureNlscLoaded(lonLatToWorld, scenicGround);
const samplePoly = nlscData.find((h) => h[2] && h[2].length >= 4);
const nlscPt = lonLatToWorld(samplePoly[2][1], samplePoly[2][0]);
const drawnNlsc = Roads.refreshNear(scene, nlscPt.x, nlscPt.z, lonLatToWorld, scenicGround);
const nlscStats = Roads.getStats();
assert.ok(nlscStats.nlscLoaded && nlscStats.nlscIndexed, 'NLSC roads must be loaded and spatially indexed');
assert.ok(nlscStats.nlscPolylines > 5000 && nlscStats.nlscSegments > 80000, `Expected >80k NLSC segments, got ${nlscStats.nlscSegments}`);
assert.ok(drawnNlsc > 0 && nlscStats.renderedNlscSegments > 0, `Expected rendered NLSC segments around NLSC road point, got ${drawnNlsc}`);

const drawnWuling = Roads.refreshNear(scene, wulingPt.x, wulingPt.z, lonLatToWorld, scenicGround);
const roadStats = Roads.getStats();
assert.ok(drawnWuling > 20 && roadStats.renderedScenicSegments > 20, `Expected >20 rendered scenic road segments around Wuling, got ${drawnWuling}`);
assert.strictEqual(roadStats.renderedNlscSegments, 0, `NLSC deduplication must eliminate overlapping NLSC roads at Wuling (got ${roadStats.renderedNlscSegments})`);

// Verify unified isNearRoad clearance & continuous ribbon geometry on N1 & Wuling
const wuyangWp = N1.N1_WAYPOINTS.find((w) => w.name.includes('泰山五楊')) || N1.N1_WAYPOINTS[11];
const wuyangPt = lonLatToWorld(wuyangWp.lon, wuyangWp.lat);
N1.refreshNear(scene, wuyangPt.x, wuyangPt.z, lonLatToWorld, scenicGround);
assert.strictEqual(N1.isNearRoad(wuyangPt.x, wuyangPt.z, 16), true, 'N1.isNearRoad must return true on Wuyang centerline');
assert.strictEqual(N1.isNearRoad(wuyangPt.x + 8000, wuyangPt.z + 8000, 16), false, 'N1.isNearRoad must return false far from N1');
assert.strictEqual(Roads.isNearRoad(wulingPt.x, wulingPt.z, 16), true, 'Roads.isNearRoad must return true on Wuling centerline');
assert.strictEqual(Roads.isNearRoad(wulingPt.x + 8000, wulingPt.z + 8000, 16), false, 'Roads.isNearRoad must return false far from roads');
const sceneNames = [];
scene.traverse((o) => { if (o.name) sceneNames.push(o.name); });
assert.ok(sceneNames.some((n) => n.includes('N1_Asphalt_Deck_Ribbon')), 'N1 freeway must render continuous shared-vertex ribbon geometry');
assert.ok(sceneNames.includes('N1_Guardrail_Posts_Instanced'), 'N1 near-view steel rails must have batched posts');
assert.ok(sceneNames.some((n) => n.includes('TW_MountainPass_Deck_Ribbons')), 'Wuling mountain highway must render continuous shared-vertex ribbon geometry');
const wulingHit = Roads.findNearestScenicSegment(wulingPt.x, wulingPt.z, 50);
const mountainRails = Roads.getRoadBarriers(wulingHit.seg);
assert.equal(mountainRails.length, 2, 'Wuling needs a physical rail on each side of the paved road');
assert.ok(mountainRails[0].offset * mountainRails[1].offset < 0, 'the mountain guardrails must leave the centre open');

for (const spot of Roads.SCENIC_DRIVE_SPOTS) {
  const wp = lonLatToWorld(spot.lon, spot.lat);
  const s = Roads.sampleRoadSurface(wp.x, wp.z);
  assert.strictEqual(s.onRoad, true, `Spot ${spot.id} (${spot.label}) must sample onRoad=true`);
  if (spot.offroad) {
    assert.strictEqual(s.surfaceType, 'gravel_offroad', `Offroad spot ${spot.id} must sample gravel_offroad`);
    assert.strictEqual(s.gripMul, 0.78);
  } else {
    assert.ok(s.surfaceType === 'asphalt' || s.surfaceType === 'mountain_pass', `Paved spot ${spot.id} unexpected surface ${s.surfaceType}`);
    assert.ok(s.gripMul >= 0.92, `Paved spot ${spot.id} gripMul expected >= 0.92, got ${s.gripMul}`);
  }
}

// Also verify the real NLSC polyline coordinate is sampled as onRoad
const nlscSample = Roads.sampleRoadSurface(nlscPt.x, nlscPt.z);
assert.strictEqual(nlscSample.onRoad, true, 'NLSC road vertex must sample onRoad=true');

// 4. Verify Central Mountain Landmarks, Altitude-Stratified Flora, Sea of Clouds & Dust/Gravel VFX
console.log('4. Verifying 7 Central Mountain landmarks, stratified flora, Sea of Clouds & off-road VFX...');
assert.strictEqual(Scenic.LANDMARKS.length, 7, 'Must define all 7 iconic Taiwan landmarks');
const landmarkIds = new Set(Scenic.LANDMARKS.map((l) => l.id));
for (const id of ['wuling', 'taroko_changchun', 'qingshui_cliff', 'sunmoon_ita_thao', 'alishan_sacred_tree', 'yushan_tataka', 'yangmingshan_xiaoyoukeng']) {
  assert.ok(landmarkIds.has(id), `Missing landmark: ${id}`);
}

for (const [label, pt, alt] of [
  ['lowland', taipeiPt, 200],
  ['mid-elevation', lonLatToWorld(120.9155, 23.8665), 1000],
  ['subalpine', dandaPt, 2200],
  ['alpine-wuling', wulingPt, 3275]
]) {
  Scenic.refreshNear(scene, pt.x, pt.z, lonLatToWorld, () => alt, false);
  const st = Scenic.getStats();
  assert.ok(st.floraInstances > 100, `Expected stratified flora at ${label} (${alt}m), got ${st.floraInstances}`);
}

for (const lm of Scenic.LANDMARKS) {
  const lp = lonLatToWorld(lm.lon, lm.lat);
  Scenic.refreshNear(scene, lp.x, lp.z, lonLatToWorld, () => lm.elevationM, false);
  const st = Scenic.getStats();
  assert.ok(st.visibleLandmarks >= 1, `Landmark ${lm.id} must be visible when near its coordinates`);
}

Scenic.refreshNear(scene, wulingPt.x, wulingPt.z, lonLatToWorld, scenicGround, false);
const wulingStats = Scenic.getStats();
assert.strictEqual(wulingStats.builtLandmarks, 7, 'All 7 3D landmarks must be built');
assert.ok(wulingStats.cloudCount >= 20, `Expected >=20 Sea of Clouds planes, got ${wulingStats.cloudCount}`);
assert.ok(wulingStats.trailMarkerCount > 0 && wulingStats.trailBoulderCount > 0, 'Trail markers and boulders must populate');

for (let i = 0; i < 6; i++) {
  Scenic.updateEffects(0.05, {
    x: dandaPt.x, y: 1850, z: dandaPt.z, heading: 0, speed: 16, onDirt: true, surfaceType: 'gravel_offroad'
  });
}
const fxStats = Scenic.getStats();
assert.ok(fxStats.activeDustParticles > 0 && fxStats.activeGravelParticles > 0, 'Off-road driving must emit dust and gravel particles');
Scenic.updateEffects(0.016, null); // Flight mode safety

// 5. Verify Integrated Ground Explorer Catalogs, Optgroups, 4x4 Climbing & Surface Badges
console.log('5. Verifying Ground Explorer 44 vehicles, 40 spots, optgroups & 4x4 off-road physics...');
const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 10000);
GE.init({
  scene,
  camera: cam,
  lonLatToWorld,
  renderedGround: scenicGround,
  getCurrentAirport: () => ({ code: 'RCTP', x: 0, z: 0, axis: 0 }),
  getAircraftPos: () => ({ x: 0, z: 0, heading: 0 }),
  setFlightPaused: () => {},
  syncExplorerFocus: () => {},
  isNight: () => false
});

assert.strictEqual(GE.REAL_CARS.length, 44, `Expected 44 cars in GE.REAL_CARS, got ${GE.REAL_CARS.length}`);
assert.ok(GE.DRIVE_SPOTS.length >= 40, `Expected >=40 drive spots in GE.DRIVE_SPOTS, got ${GE.DRIVE_SPOTS.length}`);

const carHtml = byId.get('geCarSelect').innerHTML;
for (const grp of ['台灣日常街車', '台灣特色車輛', '中央山脈越野 4x4', '經典跑車與超跑']) {
  assert.ok(carHtml.includes(`<optgroup label="${grp}">`), `#geCarSelect missing optgroup ${grp}`);
}
const spotHtml = byId.get('geSpotSelect').innerHTML;
for (const grp of ['國道1號 中山高速公路', '台灣風景省道與公路', '中央山脈越野林道', '全球都市']) {
  assert.ok(spotHtml.includes(`<optgroup label="${grp}">`), `#geSpotSelect missing optgroup ${grp}`);
}

// Drive Ford Ranger Raptor up Wuling & Danda off-road trail
GE.setMode('drive');
GE.swapCarModel('ranger_raptor');
GE.teleportToSpot('tw_14a_wuling');
GE.update(0.016);
const wulingBadge = byId.get('geRoadName').textContent;
assert.ok(wulingBadge.includes('武嶺') && wulingBadge.includes('3275m') && /海拔 3,27[567]m/.test(wulingBadge), `Expected Wuling 3275m badge, got "${wulingBadge}"`);

GE.teleportToSpot('tw_offroad_danda');
const startX = cam.position.x;
// Hold W key to drive up steep Danda off-road incline
keyListeners.keydown.forEach((fn) => fn({ code: 'KeyW', target: null, preventDefault: () => {} }));
for (let f = 0; f < 90; f++) GE.update(0.03);
keyListeners.keyup.forEach((fn) => fn({ code: 'KeyW' }));
const dandaBadge = byId.get('geRoadName').textContent;
assert.ok(dandaBadge.includes('丹大林道') && dandaBadge.includes('越野4x4'), `Expected Danda 4x4 badge, got "${dandaBadge}"`);
assert.ok(Math.hypot(cam.position.x - startX, 0) > 5, '4x4 Ranger Raptor must climb Danda off-road trail smoothly');

// 6. Verify 1-click Open World & Map-First coordinate launch APIs
assert.strictEqual(typeof GE.launchDirectDrive, 'function', 'SkyboundGroundExplorer must export launchDirectDrive');
assert.strictEqual(typeof GE.launchDirectWalk, 'function', 'SkyboundGroundExplorer must export launchDirectWalk');
assert.strictEqual(typeof GE.launchDirectDriveAt, 'function', 'SkyboundGroundExplorer must export launchDirectDriveAt');
assert.strictEqual(typeof GE.launchDirectWalkAt, 'function', 'SkyboundGroundExplorer must export launchDirectWalkAt');
assert.strictEqual(typeof GE.launchDirectFlightAt, 'function', 'SkyboundGroundExplorer must export launchDirectFlightAt');
assert.strictEqual(typeof GE.teleportToCoords, 'function', 'SkyboundGroundExplorer must export teleportToCoords');
let worldStarted = false;
let flightTargetLaunched = null;
GE.init({
  scene,
  camera: cam,
  lonLatToWorld,
  renderedGround: scenicGround,
  getCurrentAirport: () => ({ code: 'RCTP', x: 0, z: 0, axis: 0 }),
  getAircraftPos: () => ({ x: 0, z: 0, heading: 0 }),
  getFlight: () => (worldStarted ? { x: 0, y: 0, z: 0 } : null),
  startWorld: () => { worldStarted = true; },
  startFlightAt: (aircraftId, target) => { worldStarted = true; flightTargetLaunched = { aircraftId, target }; return true; },
  setFlightPaused: () => {},
  syncExplorerFocus: () => {},
  isNight: () => false
});
GE.setMode('flight');
assert.strictEqual(GE.launchDirectDrive('tw_police', 'tw_14a_wuling'), true, 'launchDirectDrive must succeed');
assert.strictEqual(worldStarted, true, 'launchDirectDrive must start 3D world when flight is inactive');
assert.strictEqual(GE.getMode(), 'drive', 'launchDirectDrive must enter drive mode');
assert.strictEqual(GE.launchDirectWalk('tw_offroad_danda'), true, 'launchDirectWalk must succeed');
assert.strictEqual(GE.getMode(), 'walk', 'launchDirectWalk must enter walk mode');

assert.strictEqual(GE.launchDirectDriveAt('ranger_raptor', { lat: 24.1370, lon: 121.2757, label: '自訂武嶺點', headingDeg: 45 }), true, 'launchDirectDriveAt must succeed on arbitrary coordinates');
assert.strictEqual(GE.getMode(), 'drive', 'launchDirectDriveAt must enter drive mode');
assert.strictEqual(GE.launchDirectWalkAt({ lat: 23.7765, lon: 121.1155, label: '自訂丹大點' }), true, 'launchDirectWalkAt must succeed');
assert.strictEqual(GE.getMode(), 'walk', 'launchDirectWalkAt must enter walk mode');
assert.strictEqual(GE.launchDirectFlightAt('f16', { lat: 25.0339, lon: 121.5645, label: '台北101上空', isCustom: true }), true, 'launchDirectFlightAt must succeed');
assert.strictEqual(GE.getMode(), 'flight', 'launchDirectFlightAt must enter flight mode');
assert.ok(flightTargetLaunched && flightTargetLaunched.aircraftId === 'f16' && Math.abs(flightTargetLaunched.target.lat - 25.0339) < 1e-4, 'launchDirectFlightAt must forward aircraftId and coordinates to startFlightAt');

console.log('verify-taiwan-roads-and-cars: OK (v101 Map-First Entry, smooth ribbon roads, NLSC dedup, isNearRoad clearance, 17 scenic/offroad routes, 44 vehicles & coordinate launch APIs verified)');
