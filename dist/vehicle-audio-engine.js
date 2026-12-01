(function (root) {
  'use strict';
  // SKYBOUND GLOBAL — v107 Real Multi-Cylinder Car Engine Sound Engine
  // Pure Web Audio API zero-latency synthesizer (zero external MP3 dependencies, headless/Node safe).
  // Maps all 44 fleet vehicles to 8 authentic real-world engine archetypes with RPM-tracked harmonics,
  // throttle-load exhaust shaping, turbo spool + blow-off valve (BOV), gear-shift exhaust pops,
  // lift-off overrun crackles, and dynamic asphalt tire squeal.

  const PROFILES = {
    v10_v12_exotic: {
      id: 'v10_v12_exotic',
      label: 'V10 / V12 Exotic Howl',
      cylMul: 5.2,
      wave1: 'sawtooth',
      wave2: 'sawtooth',
      wave3: 'triangle',
      harm2: 1.5,
      harm3: 3.0,
      baseGain: 0.34,
      h2Gain: 0.28,
      h3Gain: 0.22,
      filterMin: 260,
      filterMax: 3400,
      filterQ: 2.2,
      drive: 18,
      turbo: false,
      bov: false,
      overrunPop: true,
      rotaryBrap: false,
      isEv: false
    },
    flat6_track: {
      id: 'flat6_track',
      label: 'Flat-6 Motorsport Scream',
      cylMul: 3.0,
      wave1: 'sawtooth',
      wave2: 'triangle',
      wave3: 'sawtooth',
      harm2: 2.0,
      harm3: 3.0,
      baseGain: 0.32,
      h2Gain: 0.26,
      h3Gain: 0.24,
      filterMin: 240,
      filterMax: 3200,
      filterQ: 2.8,
      drive: 16,
      turbo: false,
      bov: false,
      overrunPop: true,
      rotaryBrap: false,
      isEv: false
    },
    v8_supercar: {
      id: 'v8_supercar',
      label: 'Muscular V8 Growl & Bark',
      cylMul: 4.0,
      wave1: 'sawtooth',
      wave2: 'square',
      wave3: 'triangle',
      harm2: 0.5,
      harm3: 1.5,
      baseGain: 0.36,
      h2Gain: 0.24,
      h3Gain: 0.20,
      filterMin: 160,
      filterMax: 2100,
      filterQ: 1.9,
      drive: 24,
      turbo: false,
      bov: false,
      overrunPop: true,
      rotaryBrap: false,
      isEv: false
    },
    i6_turbo_jdm: {
      id: 'i6_turbo_jdm',
      label: 'Inline-6 / Turbo Spool + BOV',
      cylMul: 3.0,
      wave1: 'sawtooth',
      wave2: 'triangle',
      wave3: 'sine',
      harm2: 2.0,
      harm3: 0.5,
      baseGain: 0.30,
      h2Gain: 0.22,
      h3Gain: 0.16,
      filterMin: 190,
      filterMax: 2400,
      filterQ: 1.8,
      drive: 14,
      turbo: true,
      bov: true,
      overrunPop: true,
      rotaryBrap: false,
      isEv: false
    },
    rotary_rx7: {
      id: 'rotary_rx7',
      label: '13B Twin-Rotor Brap & Turbine',
      cylMul: 2.5,
      wave1: 'sawtooth',
      wave2: 'triangle',
      wave3: 'sine',
      harm2: 2.0,
      harm3: 4.0,
      baseGain: 0.30,
      h2Gain: 0.26,
      h3Gain: 0.18,
      filterMin: 220,
      filterMax: 3000,
      filterQ: 3.0,
      drive: 15,
      turbo: true,
      bov: true,
      overrunPop: true,
      rotaryBrap: true,
      isEv: false
    },
    ev_futuristic: {
      id: 'ev_futuristic',
      label: 'Dual-Motor Electric Inverter',
      cylMul: 1.0,
      wave1: 'sine',
      wave2: 'triangle',
      wave3: 'sine',
      harm2: 2.0,
      harm3: 3.5,
      baseGain: 0.22,
      h2Gain: 0.14,
      h3Gain: 0.10,
      filterMin: 350,
      filterMax: 4200,
      filterQ: 1.2,
      drive: 0,
      turbo: false,
      bov: false,
      overrunPop: false,
      rotaryBrap: false,
      isEv: true
    },
    diesel_4x4_commercial: {
      id: 'diesel_4x4_commercial',
      label: 'Torquey Diesel 4x4 / Commercial',
      cylMul: 2.0,
      wave1: 'sawtooth',
      wave2: 'square',
      wave3: 'triangle',
      harm2: 0.5,
      harm3: 1.5,
      baseGain: 0.34,
      h2Gain: 0.22,
      h3Gain: 0.14,
      filterMin: 120,
      filterMax: 1250,
      filterQ: 1.6,
      drive: 20,
      turbo: true,
      bov: false,
      overrunPop: false,
      rotaryBrap: false,
      isEv: false
    },
    inline4_street: {
      id: 'inline4_street',
      label: 'Refined Inline-4 Street Purr',
      cylMul: 2.0,
      wave1: 'sawtooth',
      wave2: 'triangle',
      wave3: 'sine',
      harm2: 2.0,
      harm3: 0.5,
      baseGain: 0.24,
      h2Gain: 0.16,
      h3Gain: 0.12,
      filterMin: 170,
      filterMax: 1650,
      filterQ: 1.4,
      drive: 8,
      turbo: false,
      bov: false,
      overrunPop: false,
      rotaryBrap: false,
      isEv: false
    }
  };

  // Per-vehicle bespoke acoustic signatures across ALL 44 fleet vehicles (each car sounds distinct!)
  const VEHICLE_BASE_PROFILE = {
    revuelto: 'v10_v12_exotic',
    lexus_lfa: 'v10_v12_exotic',
    huracan_sto: 'v10_v12_exotic',
    audi_r8_v10: 'v10_v12_exotic',
    pagani_utopia: 'v10_v12_exotic',
    chiron: 'v10_v12_exotic',
    koenigsegg_jesko: 'v10_v12_exotic',
    gt3rs: 'flat6_track',
    nsx_na2: 'flat6_track',
    sf90: 'v8_supercar',
    ferrari_296: 'v8_supercar',
    ferrari_f40: 'v8_supercar',
    mclaren750s: 'v8_supercar',
    corvette_z06: 'v8_supercar',
    amg_gt_bs: 'v8_supercar',
    aston_vantage: 'v8_supercar',
    amg_g63: 'v8_supercar',
    wrangler_392: 'v8_supercar',
    m4comp: 'i6_turbo_jdm',
    tw_police: 'i6_turbo_jdm',
    supra: 'i6_turbo_jdm',
    gtr_r35: 'i6_turbo_jdm',
    skyline_r34: 'i6_turbo_jdm',
    civic_typer: 'i6_turbo_jdm',
    focus_stline: 'i6_turbo_jdm',
    rx7_fd: 'rotary_rx7',
    model3p: 'ev_futuristic',
    taycan_turbo_gt: 'ev_futuristic',
    gogoro_moto: 'ev_futuristic',
    delica_4x4: 'diesel_4x4_commercial',
    defender_110: 'diesel_4x4_commercial',
    ranger_raptor: 'diesel_4x4_commercial',
    taipei_bus: 'diesel_4x4_commercial',
    veryca: 'diesel_4x4_commercial',
    altis: 'inline4_street',
    corolla_cross: 'inline4_street',
    rav4: 'inline4_street',
    camry: 'inline4_street',
    yaris: 'inline4_street',
    crv: 'inline4_street',
    mazda3: 'inline4_street',
    jimny: 'inline4_street',
    alphard: 'inline4_street',
    tw_taxi: 'inline4_street'
  };

  const UNIQUE_AUDIO_TUNINGS = {
    revuelto:        { label: 'V12 Hybrid Screamer',          cylMul: 6.10, pitchScale: 1.12, harm2: 1.5, harm3: 3.0, filterMin: 280, filterMax: 3900, filterQ: 2.6, drive: 20 },
    lexus_lfa:       { label: 'Yamaha 4.8L V10 Concert Howl', cylMul: 5.05, pitchScale: 1.18, harm2: 1.5, harm3: 3.0, filterMin: 295, filterMax: 4200, filterQ: 4.1, drive: 17 },
    huracan_sto:     { label: '5.2L V10 Odd-Firing Snarl',    cylMul: 4.92, pitchScale: 1.04, harm2: 1.25, harm3: 2.5, filterMin: 245, filterMax: 3350, filterQ: 2.9, drive: 24 },
    audi_r8_v10:     { label: '5.2L FSI V10 German Roar',     cylMul: 4.82, pitchScale: 0.96, harm2: 1.5, harm3: 2.75, filterMin: 215, filterMax: 3100, filterQ: 2.3, drive: 19 },
    pagani_utopia:   { label: 'AMG 6.0L BiTurbo V12 Metallic',cylMul: 5.72, pitchScale: 1.02, harm2: 2.0, harm3: 2.5, filterMin: 250, filterMax: 3600, filterQ: 3.4, drive: 22, turbo: true, turboFreq: 2050, turboGainMax: 0.055 },
    chiron:          { label: '8.0L W16 Quad-Turbo Jet',      cylMul: 7.40, pitchScale: 0.85, harm2: 0.75, harm3: 1.5, filterMin: 145, filterMax: 2550, filterQ: 1.7, drive: 23, turbo: true, bov: true, turboFreq: 2450, turboGainMax: 0.095 },
    koenigsegg_jesko:{ label: '5.0L Flat-Plane BiTurbo V8',   cylMul: 4.55, pitchScale: 1.24, harm2: 2.0, harm3: 3.5, filterMin: 270, filterMax: 3850, filterQ: 3.8, drive: 25, turbo: true, bov: true, turboFreq: 2250, turboGainMax: 0.075 },
    gt3rs:           { label: '4.0L 9000RPM Flat-6 Mezger',   cylMul: 3.05, pitchScale: 1.15, harm2: 2.0, harm3: 3.0, filterMin: 255, filterMax: 3450, filterQ: 3.2, drive: 16 },
    nsx_na2:         { label: '3.2L DOHC VTEC V6 Twin-Cam',   cylMul: 2.92, pitchScale: 1.05, harm2: 1.5, harm3: 3.0, filterMin: 210, filterMax: 2950, filterQ: 2.4, drive: 14 },
    sf90:            { label: '4.0L Flat-Plane Twin-Turbo V8',cylMul: 4.15, pitchScale: 1.14, harm2: 2.0, harm3: 3.0, filterMin: 230, filterMax: 3150, filterQ: 2.6, drive: 21, turbo: true, bov: true, evBlend: 0.14, turboFreq: 2100 },
    ferrari_296:     { label: '3.0L 120-Deg V6 Piccolo V12',  cylMul: 3.35, pitchScale: 1.19, harm2: 1.5, harm3: 3.0, filterMin: 240, filterMax: 3300, filterQ: 3.3, drive: 18, turbo: true, turboFreq: 2150 },
    ferrari_f40:     { label: '2.9L Vintage IHI BiTurbo V8',  cylMul: 3.82, pitchScale: 0.94, harm2: 1.5, harm3: 2.5, filterMin: 185, filterMax: 2650, filterQ: 2.2, drive: 29, turbo: true, bov: true, turboFreq: 1980, turboGainMax: 0.088, bovPitch: 3900 },
    mclaren750s:     { label: '4.0L M840T V8 Wastegate Snap', cylMul: 3.92, pitchScale: 1.08, harm2: 1.75, harm3: 3.0, filterMin: 215, filterMax: 2900, filterQ: 2.9, drive: 20, turbo: true, bov: true, turboFreq: 2200, bovPitch: 3500 },
    corvette_z06:    { label: '5.5L LT6 Flat-Plane V8 Scream',cylMul: 4.30, pitchScale: 1.16, harm2: 2.0, harm3: 3.0, filterMin: 225, filterMax: 3650, filterQ: 2.7, drive: 22 },
    amg_gt_bs:       { label: '4.0L AMG Flat-Plane Rumble',   cylMul: 3.72, pitchScale: 0.89, harm2: 0.5, harm3: 1.5, filterMin: 140, filterMax: 2200, filterQ: 1.7, drive: 27, turbo: true, turboFreq: 1750 },
    aston_vantage:   { label: '4.0L British GT V8 Baritone',  cylMul: 3.88, pitchScale: 0.82, harm2: 0.5, harm3: 1.5, filterMin: 150, filterMax: 2150, filterQ: 2.0, drive: 21 },
    amg_g63:         { label: 'Side-Pipe BiTurbo V8 Thump',   cylMul: 3.60, pitchScale: 0.74, harm2: 0.5, harm3: 1.25, filterMin: 118, filterMax: 1850, filterQ: 1.6, drive: 26, idleLope: 0.12 },
    wrangler_392:    { label: '6.4L HEMI OHV Pushrod Chop',   cylMul: 3.48, pitchScale: 0.68, harm2: 0.5, harm3: 1.5, filterMin: 105, filterMax: 1680, filterQ: 1.5, drive: 29, idleLope: 0.18 },
    m4comp:          { label: 'S58 3.0L BiTurbo Raspy I6',    cylMul: 3.12, pitchScale: 1.07, harm2: 2.0, harm3: 2.5, filterMin: 205, filterMax: 2750, filterQ: 2.7, drive: 20, turbo: true, bov: true, turboFreq: 2050 },
    tw_police:       { label: 'B48 Interceptor Turbo Cruiser',cylMul: 2.22, pitchScale: 1.03, harm2: 2.0, harm3: 1.5, filterMin: 195, filterMax: 2350, filterQ: 2.1, drive: 15, turbo: true, bov: false, turboFreq: 1900 },
    supra:           { label: 'B58 3.0L Straight-Six Burble', cylMul: 2.98, pitchScale: 0.94, harm2: 2.0, harm3: 0.5, filterMin: 180, filterMax: 2380, filterQ: 1.9, drive: 14, turbo: true, bov: true, turboFreq: 1850 },
    gtr_r35:         { label: 'VR38DETT 3.8L Twin-Turbo V6',  cylMul: 3.22, pitchScale: 0.91, harm2: 1.5, harm3: 3.0, filterMin: 175, filterMax: 2680, filterQ: 2.3, drive: 18, turbo: true, bov: true, turboFreq: 2350, turboGainMax: 0.088 },
    skyline_r34:     { label: 'RB26DETT 2.6L JDM Twin-Cam I6',cylMul: 3.02, pitchScale: 1.11, harm2: 2.0, harm3: 3.0, filterMin: 215, filterMax: 2950, filterQ: 2.6, drive: 16, turbo: true, bov: true, turboFreq: 2150, bovPitch: 3750 },
    civic_typer:     { label: 'K20C1 VTEC Turbo Hot-Hatch',   cylMul: 2.16, pitchScale: 1.12, harm2: 2.0, harm3: 2.5, filterMin: 210, filterMax: 2580, filterQ: 2.5, drive: 17, turbo: true, bov: true, turboFreq: 2000 },
    focus_stline:    { label: '1.5L 3-Cylinder EcoBoost Thrum',cylMul: 1.55, pitchScale: 1.02, harm2: 1.5, harm3: 2.0, filterMin: 165, filterMax: 2100, filterQ: 2.0, drive: 13, turbo: true, bov: true, turboFreq: 1780 },
    rx7_fd:          { label: '13B-REW Sequential Twin-Rotor',cylMul: 2.50, pitchScale: 1.00, harm2: 2.0, harm3: 4.0, filterMin: 220, filterMax: 3050, filterQ: 3.1, drive: 15, rotaryBrap: true, turbo: true, bov: true },
    model3p:         { label: 'Dual-Motor AWD Sine Inverter', isEv: true, evBaseHz: 118, evSlope: 4.8, harm2: 2.0, harm3: 3.5, baseGain: 0.22, filterMin: 360, filterMax: 4400, filterQ: 1.2 },
    taycan_turbo_gt: { label: 'Porsche 800V Electric Sport',  isEv: true, evBaseHz: 86,  evSlope: 3.7, harm2: 1.5, harm3: 2.5, baseGain: 0.28, filterMin: 240, filterMax: 3200, filterQ: 1.9, drive: 6 },
    gogoro_moto:     { label: 'Gogoro Belt-Drive Urban EV',   isEv: true, evBaseHz: 176, evSlope: 6.2, harm2: 2.0, harm3: 4.0, baseGain: 0.19, filterMin: 440, filterMax: 4800, filterQ: 1.9 },
    delica_4x4:      { label: '4D56 Mechanical 4x4 Turbo Van',cylMul: 1.95, pitchScale: 0.82, harm2: 0.5, harm3: 1.5, filterMin: 110, filterMax: 1180, filterQ: 1.8, drive: 22, turbo: true, idleLope: 0.14, turboFreq: 1600 },
    defender_110:    { label: '3.0L Ingenium MHEV Diesel 4x4',cylMul: 2.65, pitchScale: 0.76, harm2: 1.5, harm3: 2.0, filterMin: 125, filterMax: 1380, filterQ: 1.5, drive: 18, turbo: true, turboFreq: 1950 },
    ranger_raptor:   { label: '3.0L EcoBoost Baja BiTurbo V6',cylMul: 2.95, pitchScale: 0.95, harm2: 1.5, harm3: 2.5, filterMin: 160, filterMax: 2350, filterQ: 2.1, drive: 21, turbo: true, bov: true, overrunPop: true, turboFreq: 2100 },
    taipei_bus:      { label: '8.9L City Low-Floor Diesel Bus',cylMul: 2.25, pitchScale: 0.56, harm2: 0.5, harm3: 1.25, filterMin: 82, filterMax: 880, filterQ: 1.4, drive: 24, turbo: true, idleLope: 0.16, turboFreq: 1450 },
    veryca:          { label: '1.5L Kei-Truck Diff Whine',    cylMul: 1.85, pitchScale: 1.18, harm2: 2.0, harm3: 3.0, filterMin: 195, filterMax: 1620, filterQ: 2.0, drive: 14, turbo: false },
    altis:           { label: '1.8L Quiet Commuter DOHC I4',  cylMul: 1.96, pitchScale: 0.96, harm2: 2.0, harm3: 0.5, filterMin: 162, filterMax: 1420, filterQ: 1.3, drive: 7 },
    corolla_cross:   { label: '1.8L Hybrid Urban Crossover',  cylMul: 1.98, pitchScale: 0.91, harm2: 2.0, harm3: 3.0, filterMin: 155, filterMax: 1380, filterQ: 1.4, drive: 6, evBlend: 0.30 },
    rav4:            { label: '2.5L E-Four AWD Hybrid SUV',   cylMul: 2.06, pitchScale: 0.84, harm2: 1.5, harm3: 2.5, filterMin: 145, filterMax: 1460, filterQ: 1.5, drive: 8, evBlend: 0.28 },
    camry:           { label: '2.5L Dynamic Force Flagship',  cylMul: 2.08, pitchScale: 0.87, harm2: 2.0, harm3: 0.5, filterMin: 148, filterMax: 1520, filterQ: 1.3, drive: 7, evBlend: 0.24 },
    yaris:           { label: '1.5L Nimble Compact Hatchback',cylMul: 1.92, pitchScale: 1.16, harm2: 2.0, harm3: 1.5, filterMin: 210, filterMax: 1850, filterQ: 1.8, drive: 10 },
    crv:             { label: '1.5L VTEC Turbo Family SUV',   cylMul: 2.02, pitchScale: 0.99, harm2: 2.0, harm3: 1.5, filterMin: 175, filterMax: 1720, filterQ: 1.6, drive: 10, turbo: true, turboFreq: 1650, turboGainMax: 0.042 },
    mazda3:          { label: '2.0L Skyactiv-G High-Comp I4', cylMul: 2.04, pitchScale: 1.06, harm2: 2.0, harm3: 1.5, filterMin: 182, filterMax: 1920, filterQ: 1.7, drive: 9 },
    jimny:           { label: '1.5L K15B Short-Gear 4x4',     cylMul: 1.88, pitchScale: 1.09, harm2: 1.5, harm3: 2.0, filterMin: 178, filterMax: 1760, filterQ: 2.3, drive: 13 },
    alphard:         { label: '3.5L Executive VIP Lounge',    cylMul: 2.85, pitchScale: 0.78, harm2: 1.5, harm3: 0.5, filterMin: 130, filterMax: 1350, filterQ: 1.2, drive: 7 },
    tw_taxi:         { label: '1.8L Yellow Cab Hybrid Hum',   cylMul: 1.94, pitchScale: 0.93, harm2: 2.0, harm3: 3.5, filterMin: 150, filterMax: 1320, filterQ: 1.3, drive: 6, evBlend: 0.42 }
  };

  // Register unique per-vehicle profile objects in PROFILES & VEHICLE_PROFILE_MAP (44 unique acoustic signatures)
  const VEHICLE_PROFILE_MAP = {};
  const RESOLVED_PROFILES = new Map();
  for (const [vid, tuning] of Object.entries(UNIQUE_AUDIO_TUNINGS)) {
    const baseKey = VEHICLE_BASE_PROFILE[vid] || 'inline4_street';
    const base = PROFILES[baseKey] || PROFILES.inline4_street;
    const sigId = 'sig_' + vid;
    const resolved = Object.assign({}, base, tuning, {
      id: sigId,
      baseArchetype: baseKey
    });
    RESOLVED_PROFILES.set(sigId, resolved);
    PROFILES[sigId] = resolved;
    VEHICLE_PROFILE_MAP[vid] = sigId;
  }

  function getProfileForSpec(spec) {
    if (!spec) return PROFILES.inline4_street;
    if (spec.soundProfile && PROFILES[spec.soundProfile]) return PROFILES[spec.soundProfile];
    if (spec.id && VEHICLE_PROFILE_MAP[spec.id] && PROFILES[VEHICLE_PROFILE_MAP[spec.id]]) {
      return PROFILES[VEHICLE_PROFILE_MAP[spec.id]];
    }
    if (spec.ev) return PROFILES.ev_futuristic;
    if (spec.style === 'bus' || spec.style === 'kei_truck' || spec.style === 'van_4x4' || spec.style === 'pickup_4x4') {
      return PROFILES.diesel_4x4_commercial;
    }
    if (spec.style === 'hypercar') return PROFILES.v10_v12_exotic;
    if (spec.style === 'supercar') return PROFILES.v8_supercar;
    if (spec.style === 'coupe') return PROFILES.i6_turbo_jdm;
    return PROFILES.inline4_street;
  }

  // --- Web Audio Engine State ---
  let audioCtx = null;
  let nodes = null;
  let active = false;
  let muted = false;
  let masterVolume = 1.0;
  let currentProfileId = null;
  let lastGear = null;
  let prevThrottle = 0;
  let lastPopTime = 0;
  let lastResumeTryMs = 0;
  let unlockBound = false;

  function makeSaturationCurve(amount) {
    const n = 256;
    const curve = new Float32Array(n);
    const k = Math.max(0, amount || 0);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = k > 0 ? ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x)) : x;
    }
    return curve;
  }

  function createNoiseBuffer(ac) {
    const len = Math.floor(ac.sampleRate * 1.5);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function ensureAudioGraph() {
    if (nodes) return true;
    const AudioCtor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtor) return false;
    try {
      audioCtx = audioCtx || new AudioCtor();
      const ac = audioCtx;
      const now = ac.currentTime;

      const masterGain = ac.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      if (typeof ac.createDynamicsCompressor === 'function') {
        const comp = ac.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-14, now);
        comp.knee.setValueAtTime(16, now);
        comp.ratio.setValueAtTime(4, now);
        comp.attack.setValueAtTime(0.004, now);
        comp.release.setValueAtTime(0.12, now);
        masterGain.connect(comp);
        comp.connect(ac.destination);
      } else {
        masterGain.connect(ac.destination);
      }

      // Engine harmonic bus -> tone filter -> warm analog saturation -> master
      const engineBus = ac.createGain();
      engineBus.gain.setValueAtTime(0.75, now);

      const exhaustFilter = ac.createBiquadFilter();
      exhaustFilter.type = 'lowpass';
      exhaustFilter.frequency.setValueAtTime(320, now);
      exhaustFilter.Q.setValueAtTime(1.6, now);

      const shaper = ac.createWaveShaper();
      shaper.curve = makeSaturationCurve(12);
      shaper.oversample = 'none';

      engineBus.connect(exhaustFilter);
      exhaustFilter.connect(shaper);
      shaper.connect(masterGain);

      // 3 harmonic oscillators + rotary brap LFO
      const osc1 = ac.createOscillator();
      const osc2 = ac.createOscillator();
      const osc3 = ac.createOscillator();
      const gain1 = ac.createGain();
      const gain2 = ac.createGain();
      const gain3 = ac.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc3.type = 'sine';
      gain1.gain.setValueAtTime(0.25, now);
      gain2.gain.setValueAtTime(0.15, now);
      gain3.gain.setValueAtTime(0.10, now);

      osc1.connect(gain1); gain1.connect(engineBus);
      osc2.connect(gain2); gain2.connect(engineBus);
      osc3.connect(gain3); gain3.connect(engineBus);

      // Rotary brap idle LFO modulating engineBus gain subtly
      const brapLfo = ac.createOscillator();
      const brapDepth = ac.createGain();
      brapLfo.type = 'sine';
      brapLfo.frequency.setValueAtTime(15, now);
      brapDepth.gain.setValueAtTime(0, now);
      brapLfo.connect(brapDepth);
      brapDepth.connect(engineBus.gain);

      // Turbo spool whistle oscillator
      const turboOsc = ac.createOscillator();
      const turboGain = ac.createGain();
      turboOsc.type = 'sine';
      turboOsc.frequency.setValueAtTime(2200, now);
      turboGain.gain.setValueAtTime(0.0001, now);
      turboOsc.connect(turboGain);
      turboGain.connect(masterGain);

      // Shared looped white-noise buffer for tire squeal + gear-shift BOV/exhaust pops
      const noiseBuf = createNoiseBuffer(ac);

      // Continuous tire squeal path
      const squealSrc = ac.createBufferSource();
      squealSrc.buffer = noiseBuf;
      squealSrc.loop = true;
      const squealFilter = ac.createBiquadFilter();
      squealFilter.type = 'bandpass';
      squealFilter.frequency.setValueAtTime(1150, now);
      squealFilter.Q.setValueAtTime(9.5, now);
      const squealGain = ac.createGain();
      squealGain.gain.setValueAtTime(0.0001, now);
      squealSrc.connect(squealFilter);
      squealFilter.connect(squealGain);
      squealGain.connect(masterGain);

      // One-shot burst channel (BOV psshhh / exhaust pop) fed by looped noise gated cleanly
      const burstSrc = ac.createBufferSource();
      burstSrc.buffer = noiseBuf;
      burstSrc.loop = true;
      const burstFilter = ac.createBiquadFilter();
      burstFilter.type = 'bandpass';
      burstFilter.frequency.setValueAtTime(1800, now);
      burstFilter.Q.setValueAtTime(3.0, now);
      const burstGain = ac.createGain();
      burstGain.gain.setValueAtTime(0.0001, now);
      burstSrc.connect(burstFilter);
      burstFilter.connect(burstGain);
      burstGain.connect(masterGain);

      osc1.start(now);
      osc2.start(now);
      osc3.start(now);
      brapLfo.start(now);
      turboOsc.start(now);
      squealSrc.start(now);
      burstSrc.start(now);

      nodes = {
        masterGain, engineBus, exhaustFilter, shaper,
        osc1, osc2, osc3, gain1, gain2, gain3,
        brapLfo, brapDepth,
        turboOsc, turboGain,
        squealFilter, squealGain,
        burstFilter, burstGain
      };
      return true;
    } catch (_) {
      return false;
    }
  }

  function unlockAudio() {
    if (!audioCtx) ensureAudioGraph();
    if (audioCtx && (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted')) {
      audioCtx.resume().catch(() => {});
    }
    return Boolean(audioCtx && audioCtx.state === 'running');
  }

  function bindAutoUnlock() {
    if (unlockBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    unlockBound = true;
    const onGesture = () => {
      unlockAudio();
      if (audioCtx && audioCtx.state === 'running') {
        window.removeEventListener?.('pointerdown', onGesture, true);
        window.removeEventListener?.('keydown', onGesture, true);
        window.removeEventListener?.('touchstart', onGesture, true);
        window.removeEventListener?.('click', onGesture, true);
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true, capture: true });
    window.addEventListener('keydown', onGesture, { passive: true, capture: true });
    window.addEventListener('touchstart', onGesture, { passive: true, capture: true });
    window.addEventListener('click', onGesture, { passive: true, capture: true });
  }
  bindAutoUnlock();

  function applyProfile(profile) {
    if (!nodes || !audioCtx || currentProfileId === profile.id) return;
    currentProfileId = profile.id;
    nodes.osc1.type = profile.wave1;
    nodes.osc2.type = profile.wave2;
    nodes.osc3.type = profile.wave3;
    nodes.exhaustFilter.Q.setTargetAtTime(profile.filterQ, audioCtx.currentTime, 0.04);
    nodes.shaper.curve = makeSaturationCurve(profile.drive);
  }

  function triggerShiftBurst(kind, profile) {
    if (!nodes || !audioCtx || muted || !active) return;
    const now = audioCtx.currentTime;
    if (now - lastPopTime < 0.14) return;
    lastPopTime = now;

    if (kind === 'bov') {
      // Crisp turbo blow-off valve ("psshhh!")
      const bovF = (profile && profile.bovPitch) || 3200;
      nodes.burstFilter.Q.setValueAtTime(4.2, now);
      nodes.burstFilter.frequency.setValueAtTime(bovF, now);
      nodes.burstFilter.frequency.exponentialRampToValueAtTime(950, now + 0.19);
      nodes.burstGain.gain.cancelScheduledValues(now);
      nodes.burstGain.gain.setValueAtTime(0.0001, now);
      nodes.burstGain.gain.linearRampToValueAtTime(0.32, now + 0.015);
      nodes.burstGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.20);
    } else {
      // Percussive exhaust backfire / overrun pop
      nodes.burstFilter.Q.setValueAtTime(2.6, now);
      nodes.burstFilter.frequency.setValueAtTime(240, now);
      nodes.burstFilter.frequency.exponentialRampToValueAtTime(95, now + 0.09);
      nodes.burstGain.gain.cancelScheduledValues(now);
      nodes.burstGain.gain.setValueAtTime(0.0001, now);
      nodes.burstGain.gain.linearRampToValueAtTime(0.45, now + 0.008);
      nodes.burstGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.10);
    }
  }

  function getTargetMasterGain() {
    return (active && !muted) ? Math.max(0.0001, 0.56 * masterVolume) : 0.0001;
  }

  function setActive(isOn) {
    active = Boolean(isOn);
    if (!active) {
      lastGear = null;
      prevThrottle = 0;
    } else {
      bindAutoUnlock();
      unlockAudio();
    }
    if (nodes && audioCtx) {
      const now = audioCtx.currentTime;
      const target = getTargetMasterGain();
      nodes.masterGain.gain.setTargetAtTime(target, now, active ? 0.06 : 0.09);
      if (!active) {
        nodes.squealGain.gain.setTargetAtTime(0.0001, now, 0.05);
        nodes.turboGain.gain.setTargetAtTime(0.0001, now, 0.05);
      }
    }
  }

  function setMuted(isMuted) {
    muted = Boolean(isMuted);
    if (nodes && audioCtx) {
      const target = getTargetMasterGain();
      nodes.masterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.05);
    }
  }

  function setVolume(vol) {
    const num = Number(vol);
    if (!Number.isFinite(num)) return;
    masterVolume = Math.max(0, Math.min(1, num));
    if (nodes && audioCtx) {
      nodes.masterGain.gain.setTargetAtTime(getTargetMasterGain(), audioCtx.currentTime, 0.05);
    }
  }

  function update(params) {
    if (!active || !params) return;
    if (!nodes && !ensureAudioGraph()) return;
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') {
      const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      if (nowMs - lastResumeTryMs > 250) {
        lastResumeTryMs = nowMs;
        audioCtx.resume().catch(() => {});
      }
      return;
    }

    const profile = getProfileForSpec(params.spec);
    applyProfile(profile);

    const now = audioCtx.currentTime;
    const rpm = Math.max(700, Math.min(10500, Number(params.rpm) || 900));
    const speedKmh = Math.max(0, Number(params.speedKmh) || 0);
    const throttle = Math.max(0, Math.min(1, Number(params.throttle) || 0));
    const braking = Boolean(params.braking);
    const gear = params.gear;
    const slipRatio = Math.max(0, Math.min(1, Number(params.slipRatio) || 0));
    const boost = Boolean(params.boost);

    const rpmNorm = Math.max(0, Math.min(1, (rpm - 800) / 7800));
    const load = Math.min(1.25, 0.42 + throttle * 0.58 + (boost && throttle > 0.2 ? 0.18 : 0));

    // Master volume smoothly tracks active/mute state
    const targetMaster = getTargetMasterGain();
    nodes.masterGain.gain.setTargetAtTime(targetMaster, now, 0.05);

    if (profile.isEv) {
      // Futuristic electric inverter whine (bespoke evBaseHz & evSlope per EV)
      const invFreq = (profile.evBaseHz || 110) + speedKmh * (profile.evSlope || 4.4) + throttle * 42;
      nodes.osc1.frequency.setTargetAtTime(invFreq, now, 0.03);
      nodes.osc2.frequency.setTargetAtTime(invFreq * profile.harm2, now, 0.03);
      nodes.osc3.frequency.setTargetAtTime(invFreq * profile.harm3, now, 0.03);
      const evLevel = Math.min(1, 0.22 + (speedKmh / 120) * 0.58 + throttle * 0.20);
      nodes.gain1.gain.setTargetAtTime(profile.baseGain * evLevel, now, 0.04);
      nodes.gain2.gain.setTargetAtTime(profile.h2Gain * evLevel, now, 0.04);
      nodes.gain3.gain.setTargetAtTime(profile.h3Gain * evLevel * (0.4 + throttle * 0.6), now, 0.04);
      nodes.exhaustFilter.frequency.setTargetAtTime((profile.filterMin || 350) + speedKmh * 14 + throttle * 600, now, 0.04);
      nodes.brapDepth.gain.setTargetAtTime(0, now, 0.05);
      nodes.turboGain.gain.setTargetAtTime(0.0001, now, 0.05);
    } else {
      // Combustion engine firing fundamental + 2nd & 3rd harmonics (scaled by per-car pitchScale & hybrid/lope character)
      const f0 = Math.max(20, (rpm / 60) * profile.cylMul * 0.5 * (profile.pitchScale || 1));
      const evBlend = profile.evBlend || 0;
      const f3 = evBlend > 0 ? Math.max(f0 * profile.harm3, 180 + speedKmh * 4.2) : f0 * profile.harm3;
      nodes.osc1.frequency.setTargetAtTime(f0, now, 0.025);
      nodes.osc2.frequency.setTargetAtTime(f0 * profile.harm2, now, 0.025);
      nodes.osc3.frequency.setTargetAtTime(f3, now, 0.025);

      nodes.gain1.gain.setTargetAtTime(profile.baseGain * load, now, 0.04);
      nodes.gain2.gain.setTargetAtTime(profile.h2Gain * (0.35 + rpmNorm * 0.65) * load, now, 0.04);
      nodes.gain3.gain.setTargetAtTime(profile.h3Gain * (0.25 + rpmNorm * 0.75 + evBlend * 0.35) * load, now, 0.04);

      // Exhaust tone filter opens dynamically with throttle load & RPM
      const cutoff = profile.filterMin + (profile.filterMax - profile.filterMin) * (rpmNorm * 0.62 + throttle * 0.38);
      nodes.exhaustFilter.frequency.setTargetAtTime(cutoff, now, 0.035);

      // Rotary 13B idle brap-brap pulse or cam-lope chop at low RPM
      if (profile.rotaryBrap) {
        const idleAmt = Math.max(0, 1 - (rpm - 900) / 2600);
        nodes.brapLfo.frequency.setTargetAtTime(13 + rpmNorm * 14, now, 0.04);
        nodes.brapDepth.gain.setTargetAtTime(idleAmt * 0.24, now, 0.05);
      } else if (profile.idleLope) {
        const lopeAmt = Math.max(0, 1 - (rpm - 800) / 1800) * profile.idleLope;
        nodes.brapLfo.frequency.setTargetAtTime(8 + rpmNorm * 6, now, 0.04);
        nodes.brapDepth.gain.setTargetAtTime(lopeAmt, now, 0.05);
      } else {
        nodes.brapDepth.gain.setTargetAtTime(0, now, 0.05);
      }

      // Turbo spool whistle with per-vehicle turboFreq & turboGainMax
      if (profile.turbo) {
        const spool = Math.max(0, Math.min(1, (rpmNorm * 0.75 + (boost ? 0.25 : 0)) * (0.25 + throttle * 0.75)));
        nodes.turboOsc.frequency.setTargetAtTime((profile.turboFreq || 1850) + spool * 3400, now, 0.06);
        nodes.turboGain.gain.setTargetAtTime(0.0001 + spool * spool * (profile.turboGainMax || 0.065), now, 0.06);
      } else {
        nodes.turboGain.gain.setTargetAtTime(0.0001, now, 0.06);
      }

      // Gear-shift exhaust pop / turbo blow-off valve ("psshhh!")
      if (lastGear !== null && gear !== lastGear && speedKmh > 28) {
        if (profile.bov && typeof gear === 'number' && typeof lastGear === 'number' && gear > lastGear) {
          triggerShiftBurst('bov', profile);
        } else if (profile.overrunPop) {
          triggerShiftBurst('pop', profile);
        }
      }
      // Lift-off overrun crackle when releasing throttle at high RPM on exotics / V8s / flat-6
      if (profile.overrunPop && prevThrottle > 0.6 && throttle < 0.15 && rpm > 4800) {
        triggerShiftBurst('pop', profile);
      }
    }

    // Tire squeal filtered noise proportional to lateral slipRatio or hard braking at speed
    const brakeScreech = (braking && speedKmh > 52) ? Math.min(0.85, (speedKmh - 52) / 90) : 0;
    const squealAmt = Math.max(slipRatio > 0.18 ? (slipRatio - 0.18) / 0.82 : 0, brakeScreech);
    nodes.squealFilter.frequency.setTargetAtTime(980 + Math.min(480, speedKmh * 2.4), now, 0.04);
    nodes.squealGain.gain.setTargetAtTime(squealAmt > 0.04 ? squealAmt * 0.18 : 0.0001, now, 0.035);

    lastGear = gear;
    prevThrottle = throttle;
  }

  const api = {
    PROFILES,
    VEHICLE_PROFILE_MAP,
    getProfileForSpec,
    unlockAudio,
    setActive,
    setMuted,
    setVolume,
    isMuted: () => muted,
    isActive: () => active,
    update
  };

  if (typeof module !== 'undefined') module.exports = api;
  if (typeof root !== 'undefined') root.SkyboundVehicleAudio = api;
})(typeof window !== 'undefined' ? window : global);
