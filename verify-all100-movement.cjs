'use strict';
/**
 * verify-all100-movement.cjs
 * OW2.0 Sec 13: 100-Aircraft Physics & Movement Test
 * Tests ALL 100 aircraft across runway, air, and cold (post-startup) modes
 * using actual physics.js, fleet.js, fleet-expansion.js, helicopter.js,
 * controls.js, operations.js, and flight.js upgrade modifier logic.
 */
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const memory = new Map();
const sandbox = {
  console,
  Math,
  Number,
  String,
  Boolean,
  Array,
  Object,
  Map,
  Set,
  JSON,
  Date,
  Error,
  atob: globalThis.atob,
  btoa: globalThis.btoa,
  Int16Array,
  Uint8Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  Float32Array,
  Float64Array,
  crypto: require('node:crypto'),
  localStorage: {
    getItem: k => (memory.has(k) ? memory.get(k) : null),
    setItem: (k, v) => memory.set(k, String(v)),
    removeItem: k => memory.delete(k)
  },
  module: { exports: {} },
  globalThis: null
};
sandbox.global = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const loadOrder = [
  'elevation',
  'physics',
  'regional-elevation',
  'kinmen-elevation',
  'island-elevation',
  'pilot-elevation',
  'world-atlas',
  'region',
  'fleet',
  'benchmarks',
  'helicopter',
  'fleet-expansion',
  'operations',
  'controls'
];

for (const name of loadOrder) {
  const code = fs.readFileSync(`dist/${name}.js`, 'utf8');
  vm.runInContext(code, sandbox, { filename: `dist/${name}.js` });
}

// Extract upgrade modifier block from dist/flight.js so this test checks the real flight.js logic!
const flightSrc = fs.readFileSync('dist/flight.js', 'utf8');
function extractUpgradeModifierFn(src) {
  const idx = src.indexOf('const upgMods=');
  if (idx === -1) {
    // Check if core-integrator refactored to a helper call
    const helperIdx = src.indexOf('applyAircraftUpgrades(');
    if (helperIdx === -1) throw new Error('Cannot locate upgMods block in dist/flight.js');
  }
  const blockStart = src.indexOf('if(upgMods&&flight?.aircraft){', idx);
  assert.ok(blockStart !== -1, 'Could not find if(upgMods&&flight?.aircraft) in dist/flight.js');
  // Find matching closing brace for the if block
  let depth = 0;
  let blockEnd = -1;
  for (let i = src.indexOf('{', blockStart); i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        blockEnd = i + 1;
        break;
      }
    }
  }
  assert.ok(blockEnd > blockStart, 'Could not parse upgMods block braces in dist/flight.js');
  const snippet = src.slice(blockStart, blockEnd);
  return vm.runInContext(
    `(function(flight, upgMods){ ${snippet} return flight; })`,
    sandbox
  );
}

const applyFlightJsUpgrades = extractUpgradeModifierFn(flightSrc);
const defaultUpgMods = {
  thrustMult: 1,
  liftMult: 1,
  agilityMult: 1,
  fuelBurnMult: 1,
  fuelCapMult: 1
};
const boostedUpgMods = {
  thrustMult: 1.18,
  liftMult: 1.07,
  agilityMult: 1.12,
  fuelBurnMult: 0.84,
  fuelCapMult: 1.2
};

const {
  fleet,
  allAirports,
  makeRegionalFlight,
  stepTrainer,
  smoothControls,
  startEngine,
  simTick,
  regionalHeight
} = vm.runInContext(
  '({ fleet, allAirports, makeRegionalFlight, stepTrainer, smoothControls, startEngine, simTick, regionalHeight })',
  sandbox
);
assert.equal(fleet.length, 100, `Expected 100 aircraft in fleet, got ${fleet.length}`);

const dep = allAirports.find(a => a.code === 'RCTP') || allAirports[0];
const dest = allAirports.find(a => a.code === 'RCKH') || allAirports[1];
const route = [
  { x: dep.x, z: dep.z, y: dep.elevation + 300, name: dep.code },
  { x: dest.x, z: dest.z, y: dest.elevation + 300, name: dest.code }
];

const failures = [];
const categoryStats = new Map();

function recordCategory(cat, metrics) {
  if (!categoryStats.has(cat)) {
    categoryStats.set(cat, { count: 0, runwaySpeeds: [], coldSpeeds: [], airSpeeds: [], accelMps2: [] });
  }
  const s = categoryStats.get(cat);
  s.count++;
  s.runwaySpeeds.push(metrics.runwaySpeed);
  s.coldSpeeds.push(metrics.coldSpeed);
  s.airSpeeds.push(metrics.airSpeed);
  s.accelMps2.push(metrics.accel);
}

function checkFiniteFlight(f, ac, mode, stepIdx) {
  const fields = [f.x, f.y, f.z, f.vx, f.vy, f.vz, f.speed, f.pitch, f.bank, f.heading];
  for (const val of fields) {
    if (!Number.isFinite(val)) {
      return `${ac.id} [${mode}] non-finite state at step ${stepIdx}: x=${f.x},y=${f.y},z=${f.z},vx=${f.vx},vy=${f.vy},vz=${f.vz},speed=${f.speed}`;
    }
  }
  const floor = regionalHeight(f.x, f.z) + ac.gearHeight;
  if (f.y < floor - 0.15) {
    return `${ac.id} [${mode}] ground clipping at step ${stepIdx}: y=${f.y.toFixed(2)} < floor=${floor.toFixed(2)}`;
  }
  return null;
}

function simulateMode(ac, mode, upgMods) {
  const f = makeRegionalFlight(dep, dest, ac, mode, 0, route);
  f.fuel ??= ac.missionFuel ?? 5000;
  f.fuelStart ??= f.fuel;
  applyFlightJsUpgrades(f, upgMods);

  if (mode === 'cold') {
    f.battery = true;
    for (let i = 0; i < f.engines.length; i++) {
      const ok = startEngine(f, i);
      if (!ok || !f.engines[i]) {
        return { error: `${ac.id} [cold] failed to start engine ${i}` };
      }
    }
    f.parkingBrake = false;
  } else if (mode === 'runway') {
    f.parkingBrake = false;
  }

  const startX = f.x;
  const startY = f.y;
  const startZ = f.z;
  const durationSec = mode === 'air' ? 5 : (ac.helicopter ? 8 : 10);
  const steps = Math.round(durationSec / simTick);
  let maxSpeed = 0;
  let prevX = f.x;
  let prevY = f.y;
  let prevZ = f.z;

  for (let i = 0; i < steps; i++) {
    const pitchInput = ac.helicopter ? (mode === 'air' ? 0.35 : 0.45) : (mode === 'air' ? 0.02 : 0);
    const rawInput = { pitch: pitchInput, roll: 0, rudder: 0, trim: 0, throttle: 1, brake: false, response: 0.55, maneuver: 0.82 };
    const ctrl = smoothControls(f, rawInput, simTick);
    stepTrainer(f, ctrl, simTick);

    const err = checkFiniteFlight(f, ac, mode, i);
    if (err) return { error: err };

    const stepDist = Math.hypot(f.x - prevX, f.y - prevY, f.z - prevZ);
    if (stepDist > 10) { // >1200 m/s in 1/120s tick indicates teleport
      return { error: `${ac.id} [${mode}] teleport spike at step ${i}: stepDist=${stepDist.toFixed(2)}m` };
    }
    if (f.ended) {
      return { error: `${ac.id} [${mode}] unexpectedly ended/crashed at step ${i} (y=${f.y.toFixed(2)}, vy=${f.vy.toFixed(2)})` };
    }
    prevX = f.x;
    prevY = f.y;
    prevZ = f.z;
    const hSpeed = Math.hypot(f.vx, f.vz);
    maxSpeed = Math.max(maxSpeed, hSpeed, f.speed || 0);
  }

  const horizSpeed = Math.hypot(f.vx, f.vz);
  const distMoved = Math.hypot(f.x - startX, f.z - startZ);
  const altGain = f.y - startY;

  if (ac.helicopter) {
    if (mode !== 'air' && (f.ground || altGain < 2.0)) {
      return { error: `${ac.id} [${mode}] helicopter stuck on ground: ground=${f.ground}, altGain=${altGain.toFixed(2)}m, power=${f.power.toFixed(2)}, rpm=${f.rotorRPM?.toFixed(2)}` };
    }
    if (horizSpeed < 2.0 || distMoved < 5.0) {
      return { error: `${ac.id} [${mode}] helicopter insufficient forward speed: horizSpeed=${horizSpeed.toFixed(2)} m/s, dist=${distMoved.toFixed(2)}m` };
    }
  } else {
    const minExpectedSpeed = mode === 'air' ? 15 : 8;
    const minExpectedDist = mode === 'air' ? 50 : 25;
    if (horizSpeed < minExpectedSpeed || distMoved < minExpectedDist) {
      return { error: `${ac.id} [${mode}] fixed-wing stuck/too slow: horizSpeed=${horizSpeed.toFixed(2)} m/s, dist=${distMoved.toFixed(2)}m, thrust=${f.aircraft.thrust}, power=${f.aircraft.power}` };
    }
  }

  return {
    horizSpeed,
    maxSpeed,
    distMoved,
    altGain,
    accel: horizSpeed / durationSec
  };
}

for (const ac of fleet) {
  const rRunway = simulateMode(ac, 'runway', defaultUpgMods);
  if (rRunway.error) failures.push(rRunway.error);

  const rAir = simulateMode(ac, 'air', defaultUpgMods);
  if (rAir.error) failures.push(rAir.error);

  const rCold = simulateMode(ac, 'cold', defaultUpgMods);
  if (rCold.error) failures.push(rCold.error);

  // Also test runway with boosted upgrades to catch upgrade modifier regressions
  const rBoosted = simulateMode(ac, 'runway', boostedUpgMods);
  if (rBoosted.error) failures.push(`[upgraded] ${rBoosted.error}`);

  if (!rRunway.error && !rAir.error && !rCold.error) {
    recordCategory(ac.category || 'unknown', {
      runwaySpeed: rRunway.horizSpeed,
      coldSpeed: rCold.horizSpeed,
      airSpeed: rAir.horizSpeed,
      accel: rRunway.accel
    });
  }
}

console.log('=== OW2.0 100-Aircraft Movement Verification ===');
for (const [cat, st] of categoryStats.entries()) {
  const avg = arr => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
  const min = arr => Math.min(...arr);
  const max = arr => Math.max(...arr);
  console.log(
    `Category ${cat.padEnd(11)} (${String(st.count).padStart(2)}): ` +
    `runway=${min(st.runwaySpeeds).toFixed(1)}..${max(st.runwaySpeeds).toFixed(1)} m/s (avg accel ${avg(st.accelMps2).toFixed(2)} m/s^2) | ` +
    `cold=${min(st.coldSpeeds).toFixed(1)}..${max(st.coldSpeeds).toFixed(1)} m/s | ` +
    `air=${min(st.airSpeeds).toFixed(1)}..${max(st.airSpeeds).toFixed(1)} m/s`
  );
}

if (failures.length > 0) {
  console.error(`\nFAILED: ${failures.length} movement failure(s) across 100 aircraft:`);
  for (const f of failures.slice(0, 30)) console.error('  - ' + f);
  if (failures.length > 30) console.error(`  ... and ${failures.length - 30} more`);
  process.exit(1);
}

console.log(`\nPASS: All 100 aircraft passed runway, air, cold (post-startup), and upgraded runway movement checks (0 failures).`);
