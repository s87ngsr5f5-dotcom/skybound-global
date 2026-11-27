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
      getElementById: (id) => byId.get(id) || null
    },
    window: null,
    globalThis: null,
    addEventListener: () => {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.window.addEventListener = () => {};
  return { sandbox, byId };
}

console.log('1. Checking HTML script load order in index.html and iphone.html...');
for (const name of ['index.html', 'iphone.html']) {
  const html = fs.readFileSync(path.join(distDir, name), 'utf8');
  const scripts = [
    'taiwan-n1-freeway.js',
    'taiwan-road-network.js',
    'taiwan-scenic-offroad.js',
    'taiwan-vehicles-catalog.js',
    'ground-explorer.js',
    'flight.js'
  ];
  let prevPos = -1;
  for (const s of scripts) {
    const pos = html.indexOf(`src="${s}`);
    assert.ok(pos > prevPos, `${name} must load ${s} in strict dependency order`);
    prevPos = pos;
  }
}

console.log('2. Running VM verification on N1 Freeway, 44 Vehicles & Ground Explorer...');
const { sandbox, byId } = createDomSandbox();
vm.createContext(sandbox);

for (const file of ['taiwan-n1-freeway.js', 'taiwan-vehicles-catalog.js', 'ground-explorer.js']) {
  const code = fs.readFileSync(path.join(distDir, file), 'utf8');
  vm.runInContext(code, sandbox, { filename: file });
}

const N1 = sandbox.SkyboundTaiwanN1Freeway;
const Vehicles = sandbox.SkyboundVehicles;
const GE = sandbox.SkyboundGroundExplorer;
assert.ok(N1, 'SkyboundTaiwanN1Freeway must be exposed');
assert.ok(Vehicles, 'SkyboundVehicles must be exposed');
assert.ok(GE, 'SkyboundGroundExplorer must be exposed');

// Verify 373km N1 Freeway waypoints & Catmull-Rom build
assert.ok(Array.isArray(N1.N1_WAYPOINTS) && N1.N1_WAYPOINTS.length >= 50, 'N1_WAYPOINTS must have >= 50 interchanges');
assert.strictEqual(N1.N1_WAYPOINTS[0].km, 0.0, 'N1 starts at 0.0K Keelung');
assert.ok(N1.N1_WAYPOINTS[N1.N1_WAYPOINTS.length - 1].km >= 372.5, 'N1 reaches 372.7K Kaohsiung End');

const scene = new THREE.Scene();
const flatGround = () => 12;
assert.strictEqual(N1.ensureBuilt(lonLatToWorld, flatGround), true, 'N1 ensureBuilt must succeed');
assert.ok(N1.getSegmentCount() > 3000, `Expected >3000 N1 segments across 373km, got ${N1.getSegmentCount()}`);

// Stream Wuyang viaduct (38K) and verify elevated deckY + traffic
const wuyangPt = lonLatToWorld(121.3945, 25.0675);
const drawnWuyang = N1.refreshNear(scene, wuyangPt.x, wuyangPt.z, lonLatToWorld, flatGround);
assert.ok(drawnWuyang > 20, `Wuyang viaduct must render segments, got ${drawnWuyang}`);
const wuyangNearest = N1.findNearestSegment(wuyangPt.x, wuyangPt.z, 250);
assert.ok(wuyangNearest && wuyangNearest.seg, 'Wuyang viaduct segment must exist within 250m');
const surfWuyang = N1.sampleRoadSurface(wuyangNearest.seg.mx, wuyangNearest.seg.mz);
assert.strictEqual(surfWuyang.onRoad, true, 'Wuyang sampleRoadSurface must detect onRoad=true');
assert.ok(surfWuyang.deckY > flatGround(wuyangNearest.seg.mx, wuyangNearest.seg.mz) + 8, `Wuyang viaduct deckY (${surfWuyang.deckY}) must be elevated > 8m above ground`);

const khEndPt = lonLatToWorld(120.3248, 22.5835);
const surfKh = N1.sampleRoadSurface(khEndPt.x, khEndPt.z);
assert.strictEqual(surfKh.onRoad, true, 'Kaohsiung 372.7K endpoint must sample onRoad=true');
assert.ok(Number(surfKh.km) >= 370, `Kaohsiung endpoint km expected >=370, got ${surfKh.km}`);

N1.updateTraffic(0.016, wuyangPt.x, wuyangPt.z);
const trafficGrp = scene.children.find((c) => c.name === 'Taiwan_N1_Live_Traffic');
assert.ok(trafficGrp && trafficGrp.children.length >= 10, 'N1 live AI traffic cluster must populate');

// Verify all 44 vehicles & detailed 3D builds
assert.strictEqual(Vehicles.EXTRA_TAIWAN_VEHICLES.length, 18, 'EXTRA_TAIWAN_VEHICLES must contain 18 Taiwan vehicles');
assert.strictEqual(GE.REAL_CARS.length, 44, `GE.REAL_CARS must have 44 total vehicles (26 + 18), got ${GE.REAL_CARS.length}`);

const expectedIds = [
  'altis', 'civic_typer', 'supra', 'model3p', 'm4comp', 'amg_g63', 'gtr_r35', 'gt3rs',
  'mclaren750s', 'sf90', 'revuelto', 'chiron', 'rx7_fd', 'nsx_na2', 'skyline_r34',
  'lexus_lfa', 'aston_vantage', 'audi_r8_v10', 'corvette_z06', 'amg_gt_bs', 'ferrari_f40',
  'ferrari_296', 'huracan_sto', 'taycan_turbo_gt', 'pagani_utopia', 'koenigsegg_jesko',
  'corolla_cross', 'rav4', 'camry', 'yaris', 'crv', 'mazda3', 'focus_stline', 'alphard',
  'tw_taxi', 'tw_police', 'veryca', 'delica_4x4', 'taipei_bus', 'gogoro_moto',
  'jimny', 'wrangler_392', 'defender_110', 'ranger_raptor'
];
const actualIds = new Set(GE.REAL_CARS.map((c) => c.id));
for (const id of expectedIds) {
  assert.ok(actualIds.has(id), `Missing expected vehicle id: ${id}`);
}

for (const spec of GE.REAL_CARS) {
  assert.ok(spec.hp > 0 && spec.mass > 0 && spec.topSpeed > 0, `Invalid spec numbers for ${spec.id}`);
  const mesh = Vehicles.buildDetailedVehicle(THREE, spec);
  const minTopChildren = spec.style === 'scooter' ? 3 : 5;
  assert.ok(mesh && mesh.isGroup && mesh.children.length >= minTopChildren, `buildDetailedVehicle failed for ${spec.id}`);
  assert.ok(mesh.userData.suspensionBody && mesh.userData.suspensionBody.children.length >= 10, `Detailed body parts missing for ${spec.id}`);
  assert.ok(Array.isArray(mesh.userData.wheelPivots), `wheelPivots missing on ${spec.id}`);
  assert.ok(Array.isArray(mesh.userData.wheelSpinners) && mesh.userData.wheelSpinners.length >= 2, `wheelSpinners missing on ${spec.id}`);
  assert.ok(mesh.userData.tailMat, `tailMat missing on ${spec.id}`);
  assert.ok(mesh.userData.suspensionBody, `suspensionBody missing on ${spec.id}`);
  if (spec.id === 'tw_police') {
    assert.ok(mesh.userData.policeLights, 'tw_police must expose policeLights for strobe animation');
  }
  const tailBefore = mesh.userData.tailMat.emissiveIntensity;
  Vehicles.updateVehicleEffects(mesh, 0.05, true, 22, 0.04);
  assert.ok(mesh.userData.tailMat.emissiveIntensity > tailBefore, `Brake lights must brighten on ${spec.id}`);
}

for (let i = 0; i < 6; i++) {
  const tv = Vehicles.buildTrafficVariant(THREE, i);
  assert.ok(tv && tv.isGroup && tv.children.length >= 4, `Traffic variant ${i} must build`);
}

// Verify Ground Explorer driving on N1 Wuyang with tw_police
const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 10000);
GE.init({
  scene,
  camera: cam,
  lonLatToWorld,
  renderedGround: flatGround,
  getCurrentAirport: () => ({ code: 'RCTP', x: 0, z: 0, axis: 0 }),
  getAircraftPos: () => ({ x: 0, z: 0, heading: 0 }),
  setFlightPaused: () => {},
  syncExplorerFocus: () => {},
  isNight: () => false
});

GE.setMode('drive');
GE.swapCarModel('tw_police');
GE.teleportToSpot('tw_n1_wuyang');
GE.update(0.016);
const roadNameEl = byId.get('geRoadName');
assert.ok(roadNameEl && roadNameEl.textContent.includes('國道1號'), `Expected 國道1號 badge at Wuyang, got "${roadNameEl?.textContent}"`);
assert.ok(byId.get('geCarSelect').innerHTML.includes('tw_taxi') && byId.get('geCarSelect').innerHTML.includes('ranger_raptor'), '#geCarSelect must contain Taiwan vehicles');

console.log('verify-cars-and-n1-freeway: OK (44 detailed vehicles, 373km N1 freeway, Wuyang elevated viaduct, AI traffic & HTML load order verified)');
