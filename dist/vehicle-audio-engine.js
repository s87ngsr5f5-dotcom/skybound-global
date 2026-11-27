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

  // Explicit 1:1 mapping for all 44 fleet vehicles
  const VEHICLE_PROFILE_MAP = {
    // V10 / V12 Exotic
    revuelto: 'v10_v12_exotic',
    lexus_lfa: 'v10_v12_exotic',
    huracan_sto: 'v10_v12_exotic',
    audi_r8_v10: 'v10_v12_exotic',
    pagani_utopia: 'v10_v12_exotic',
    chiron: 'v10_v12_exotic',
    koenigsegg_jesko: 'v10_v12_exotic',

    // Flat-6 / High-Rev NA Track
    gt3rs: 'flat6_track',
    nsx_na2: 'flat6_track',

    // V8 Supercar / Muscle 4x4
    sf90: 'v8_supercar',
    ferrari_296: 'v8_supercar',
    ferrari_f40: 'v8_supercar',
    mclaren750s: 'v8_supercar',
    corvette_z06: 'v8_supercar',
    amg_gt_bs: 'v8_supercar',
    aston_vantage: 'v8_supercar',
    amg_g63: 'v8_supercar',
    wrangler_392: 'v8_supercar',

    // Inline-6 / Turbo JDM & Euro Performance
    m4comp: 'i6_turbo_jdm',
    tw_police: 'i6_turbo_jdm',
    supra: 'i6_turbo_jdm',
    gtr_r35: 'i6_turbo_jdm',
    skyline_r34: 'i6_turbo_jdm',
    civic_typer: 'i6_turbo_jdm',
    focus_stline: 'i6_turbo_jdm',

    // 13B Rotary
    rx7_fd: 'rotary_rx7',

    // Electric Vehicles
    model3p: 'ev_futuristic',
    taycan_turbo_gt: 'ev_futuristic',
    gogoro_moto: 'ev_futuristic',

    // Diesel 4x4 & Commercial
    delica_4x4: 'diesel_4x4_commercial',
    defender_110: 'diesel_4x4_commercial',
    ranger_raptor: 'diesel_4x4_commercial',
    taipei_bus: 'diesel_4x4_commercial',
    veryca: 'diesel_4x4_commercial',

    // Everyday Taiwan Street Inline-4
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

  function getProfileForSpec(spec) {
    if (!spec) return PROFILES.inline4_street;
    if (spec.soundProfile && PROFILES[spec.soundProfile]) return PROFILES[spec.soundProfile];
    if (spec.id && VEHICLE_PROFILE_MAP[spec.id]) return PROFILES[VEHICLE_PROFILE_MAP[spec.id]];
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
  let currentProfileId = null;
  let lastGear = null;
  let prevThrottle = 0;
  let lastPopTime = 0;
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
      masterGain.connect(ac.destination);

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
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function bindAutoUnlock() {
    if (unlockBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    unlockBound = true;
    const onGesture = () => {
      unlockAudio();
      if (audioCtx && audioCtx.state === 'running') {
        window.removeEventListener?.('pointerdown', onGesture);
        window.removeEventListener?.('keydown', onGesture);
        window.removeEventListener?.('touchstart', onGesture);
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
    window.addEventListener('touchstart', onGesture, { passive: true });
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

  function triggerShiftBurst(kind) {
    if (!nodes || !audioCtx || muted || !active) return;
    const now = audioCtx.currentTime;
    if (now - lastPopTime < 0.14) return;
    lastPopTime = now;

    if (kind === 'bov') {
      // Crisp turbo blow-off valve ("psshhh!")
      nodes.burstFilter.Q.setValueAtTime(4.2, now);
      nodes.burstFilter.frequency.setValueAtTime(3200, now);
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

  function setActive(isOn) {
    active = Boolean(isOn);
    if (!active) {
      lastGear = null;
      prevThrottle = 0;
    } else {
      bindAutoUnlock();
    }
    if (nodes && audioCtx) {
      const now = audioCtx.currentTime;
      const target = (active && !muted) ? 0.24 : 0.0001;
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
      const target = (active && !muted) ? 0.24 : 0.0001;
      nodes.masterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.05);
    }
  }

  function update(params) {
    if (!active || !params) return;
    if (!nodes && !ensureAudioGraph()) return;
    if (!audioCtx || audioCtx.state === 'suspended') return;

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
    const load = Math.min(1.15, 0.28 + throttle * 0.72 + (boost && throttle > 0.2 ? 0.15 : 0));

    // Master volume smoothly tracks active/mute state
    const targetMaster = muted ? 0.0001 : 0.24;
    nodes.masterGain.gain.setTargetAtTime(targetMaster, now, 0.05);

    if (profile.isEv) {
      // Futuristic dual-motor electric inverter whine (scales cleanly with speed & torque)
      const invFreq = 110 + speedKmh * 4.4 + throttle * 42;
      nodes.osc1.frequency.setTargetAtTime(invFreq, now, 0.03);
      nodes.osc2.frequency.setTargetAtTime(invFreq * profile.harm2, now, 0.03);
      nodes.osc3.frequency.setTargetAtTime(invFreq * profile.harm3, now, 0.03);
      const evLevel = Math.min(1, 0.06 + (speedKmh / 140) * 0.65 + throttle * 0.28);
      nodes.gain1.gain.setTargetAtTime(profile.baseGain * evLevel, now, 0.04);
      nodes.gain2.gain.setTargetAtTime(profile.h2Gain * evLevel, now, 0.04);
      nodes.gain3.gain.setTargetAtTime(profile.h3Gain * evLevel * (0.4 + throttle * 0.6), now, 0.04);
      nodes.exhaustFilter.frequency.setTargetAtTime(450 + speedKmh * 14 + throttle * 600, now, 0.04);
      nodes.brapDepth.gain.setTargetAtTime(0, now, 0.05);
      nodes.turboGain.gain.setTargetAtTime(0.0001, now, 0.05);
    } else {
      // Combustion engine firing fundamental + 2nd & 3rd harmonics
      const f0 = Math.max(24, (rpm / 60) * profile.cylMul * 0.5);
      nodes.osc1.frequency.setTargetAtTime(f0, now, 0.025);
      nodes.osc2.frequency.setTargetAtTime(f0 * profile.harm2, now, 0.025);
      nodes.osc3.frequency.setTargetAtTime(f0 * profile.harm3, now, 0.025);

      nodes.gain1.gain.setTargetAtTime(profile.baseGain * load, now, 0.04);
      nodes.gain2.gain.setTargetAtTime(profile.h2Gain * (0.35 + rpmNorm * 0.65) * load, now, 0.04);
      nodes.gain3.gain.setTargetAtTime(profile.h3Gain * (0.25 + rpmNorm * 0.75) * load, now, 0.04);

      // Exhaust tone filter opens dynamically with throttle load & RPM
      const cutoff = profile.filterMin + (profile.filterMax - profile.filterMin) * (rpmNorm * 0.62 + throttle * 0.38);
      nodes.exhaustFilter.frequency.setTargetAtTime(cutoff, now, 0.035);

      // Rotary 13B idle brap-brap pulse (fades smoothly into turbine buzz above 3500 RPM)
      if (profile.rotaryBrap) {
        const idleAmt = Math.max(0, 1 - (rpm - 900) / 2600);
        nodes.brapLfo.frequency.setTargetAtTime(13 + rpmNorm * 14, now, 0.04);
        nodes.brapDepth.gain.setTargetAtTime(idleAmt * 0.24, now, 0.05);
      } else {
        nodes.brapDepth.gain.setTargetAtTime(0, now, 0.05);
      }

      // Turbo spool whistle on turbo JDM / Diesel 4x4 profiles
      if (profile.turbo) {
        const spool = Math.max(0, Math.min(1, (rpmNorm * 0.75 + (boost ? 0.25 : 0)) * (0.25 + throttle * 0.75)));
        nodes.turboOsc.frequency.setTargetAtTime(1850 + spool * 3400, now, 0.06);
        nodes.turboGain.gain.setTargetAtTime(0.0001 + spool * spool * 0.065, now, 0.06);
      } else {
        nodes.turboGain.gain.setTargetAtTime(0.0001, now, 0.06);
      }

      // Gear-shift exhaust pop / turbo blow-off valve ("psshhh!")
      if (lastGear !== null && gear !== lastGear && speedKmh > 28) {
        if (profile.bov && typeof gear === 'number' && typeof lastGear === 'number' && gear > lastGear) {
          triggerShiftBurst('bov');
        } else if (profile.overrunPop) {
          triggerShiftBurst('pop');
        }
      }
      // Lift-off overrun crackle when releasing throttle at high RPM on exotics / V8s / flat-6
      if (profile.overrunPop && prevThrottle > 0.6 && throttle < 0.15 && rpm > 4800) {
        triggerShiftBurst('pop');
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
    setActive,
    setMuted,
    isMuted: () => muted,
    isActive: () => active,
    update
  };

  if (typeof module !== 'undefined') module.exports = api;
  if (typeof root !== 'undefined') root.SkyboundVehicleAudio = api;
})(typeof window !== 'undefined' ? window : global);
