'use strict';
// SkyboundGTA6Visuals: Cross-Scene Consistent Atmosphere, PMREM IBL, View-Dependent Wet Road Fresnel,
// Visual Comfort Options & Texel-Snapped Near-Player Shadows
(function (root) {
  const VISUAL_OPTIONS_KEY = 'skybound.visualComfort.v1';

  const PRESETS = {
    golden_hour: {
      id: 'golden_hour',
      label: 'Golden Hour',
      sunElevationDeg: 22,
      sunAzimuthDeg: -50,
      sunColor: 0xffe6c4,
      sunIntensity: 2.48,
      hemiSkyColor: 0x8ab8ea,
      hemiGroundColor: 0x6b6354,
      hemiIntensity: 1.24,
      fogColor: 0xc9d4df,
      skyBgColor: 0x6d9ed0,
      horizonSkirtColor: 0x204d78,
      fogDensityClear: 0.000034,
      exposure: 1.08,
      whiteBalanceTempK: 5700,
      twilightBoost: 0.48,
      dayRatioFloor: 0.84,
      envZenith: [28, 68, 138],
      envMidSky: [76, 134, 200],
      envHorizon: [242, 206, 168],
      envHorizonGlow: [254, 232, 196],
      envGroundTop: [112, 104, 88],
      envGroundBot: [64, 60, 52],
      cloudTop: [1.0, 0.96, 0.90],
      cloudBase: [0.58, 0.64, 0.74],
      cloudRim: [1.0, 0.84, 0.60],
      envIntensityCar: 1.65
    },
    crisp_day: {
      id: 'crisp_day',
      label: 'Crisp Daylight',
      sunElevationDeg: 48,
      sunAzimuthDeg: -38,
      sunColor: 0xfff7ea,
      sunIntensity: 2.38,
      hemiSkyColor: 0x9ec8f5,
      hemiGroundColor: 0x706c5c,
      hemiIntensity: 1.35,
      fogColor: 0xb7d4ee,
      skyBgColor: 0x67a7e0,
      horizonSkirtColor: 0x225a8c,
      fogDensityClear: 0.000030,
      exposure: 1.08,
      whiteBalanceTempK: 6100,
      twilightBoost: 0.05,
      dayRatioFloor: 0.98,
      envZenith: [34, 92, 178],
      envMidSky: [98, 162, 224],
      envHorizon: [216, 234, 248],
      envHorizonGlow: [248, 246, 238],
      envGroundTop: [116, 114, 96],
      envGroundBot: [68, 70, 62],
      cloudTop: [1.0, 1.0, 1.0],
      cloudBase: [0.64, 0.72, 0.82],
      cloudRim: [1.0, 0.98, 0.92],
      envIntensityCar: 1.55
    },
    dusk: {
      id: 'dusk',
      label: 'Sunset Dusk',
      sunElevationDeg: 7,
      sunAzimuthDeg: -74,
      sunColor: 0xffad72,
      sunIntensity: 2.12,
      hemiSkyColor: 0x5872a8,
      hemiGroundColor: 0x3b322b,
      hemiIntensity: 0.68,
      fogColor: 0xa68074,
      skyBgColor: 0x4b5c82,
      horizonSkirtColor: 0x16253b,
      fogDensityClear: 0.000028,
      exposure: 1.02,
      whiteBalanceTempK: 5000,
      twilightBoost: 0.90,
      dayRatioFloor: 0.44,
      envZenith: [18, 28, 66],
      envMidSky: [66, 74, 118],
      envHorizon: [232, 144, 96],
      envHorizonGlow: [250, 178, 118],
      envGroundTop: [68, 56, 48],
      envGroundBot: [34, 30, 28],
      cloudTop: [0.96, 0.73, 0.56],
      cloudBase: [0.30, 0.32, 0.45],
      cloudRim: [0.98, 0.58, 0.30],
      envIntensityCar: 1.26
    },
    night: {
      id: 'night',
      label: 'Starlight Night',
      sunElevationDeg: -16,
      sunAzimuthDeg: 110,
      sunColor: 0x8fb4e2,
      sunIntensity: 0.34,
      hemiSkyColor: 0x203256,
      hemiGroundColor: 0x161820,
      hemiIntensity: 0.28,
      fogColor: 0x0c1422,
      skyBgColor: 0x070c18,
      horizonSkirtColor: 0x08101c,
      fogDensityClear: 0.000032,
      exposure: 0.99,
      whiteBalanceTempK: 6500,
      twilightBoost: 0.0,
      dayRatioFloor: 0.0,
      envZenith: [6, 11, 26],
      envMidSky: [14, 22, 44],
      envHorizon: [36, 44, 64],
      envHorizonGlow: [66, 54, 46],
      envGroundTop: [22, 24, 30],
      envGroundBot: [11, 13, 18],
      cloudTop: [0.16, 0.21, 0.32],
      cloudBase: [0.06, 0.09, 0.15],
      cloudRim: [0.34, 0.46, 0.68],
      envIntensityCar: 0.85
    },
    studio: {
      id: 'studio',
      label: 'Hangar Studio Softbox',
      sunElevationDeg: 38,
      sunAzimuthDeg: -32,
      sunColor: 0xf6f8fc,
      sunIntensity: 2.55,
      hemiSkyColor: 0xb6c8dc,
      hemiGroundColor: 0x464c54,
      hemiIntensity: 0.92,
      fogColor: 0x222c36,
      skyBgColor: 0x1b242e,
      horizonSkirtColor: 0x151e27,
      fogDensityClear: 0.000008,
      exposure: 1.03,
      whiteBalanceTempK: 5800,
      twilightBoost: 0.0,
      dayRatioFloor: 0.92,
      envZenith: [58, 68, 82],
      envMidSky: [168, 182, 198],
      envHorizon: [226, 232, 240],
      envHorizonGlow: [242, 246, 250],
      envGroundTop: [74, 80, 88],
      envGroundBot: [42, 46, 52],
      cloudTop: [0.95, 0.97, 1.0],
      cloudBase: [0.55, 0.60, 0.66],
      cloudRim: [0.98, 0.98, 1.0],
      envIntensityCar: 1.32
    }
  };

  const PRESET_ORDER = ['golden_hour', 'crisp_day', 'dusk', 'night'];

  function loadSavedVisualOptions() {
    try {
      const raw = root?.localStorage?.getItem(VISUAL_OPTIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return null;
  }

  function isBeginnerOrTutorialActive() {
    try {
      if (root?.SkyboundInput?.getMode?.() === 'simple') return true;
      if (root?.SkyboundTutorial?.getState?.()?.active) return true;
    } catch {}
    return false;
  }

  function getDefaultVisualOptions() {
    const conservative = isBeginnerOrTutorialActive();
    return {
      clouds: true,
      particles: true,
      sunBloom: !conservative,
      motionBlur: false,
      cameraShake: false
    };
  }

  const savedOpts = loadSavedVisualOptions();
  const initialOpts = Object.assign(getDefaultVisualOptions(), savedOpts || {});

  const state = {
    initialized: false,
    preset: 'golden_hour',
    userLockedPreset: false,
    ctx: null,
    lastFrame: null,
    materialsRef: null,
    pmremGen: null,
    pmremRT: null,
    envCanvas: null,
    envTex: null,
    lastEnvKey: '',
    clouds: null,
    sunFlare: null,
    lastShadowMode: '',
    lastShadowMapSize: 0,
    lastTimeHour: 13,
    frameCount: 0,
    lastShadowX: NaN,
    lastShadowY: NaN,
    lastShadowZ: NaN,
    lastSnappedTarget: { x: 0, y: 0, z: 0, texelSize: 0 },
    targetExposure: 1.02,
    currentExposure: 1.02,
    exposureOffsetEv: 0.0,
    exposureInitialized: false,
    highReflectionEnabled: true,
    visualOptions: initialOpts,
    userExplicitVisualOptions: Boolean(savedOpts),
    fpsAccum: 0,
    fpsFrames: 0,
    rollingFps: 60,
    lowFpsSeconds: 0,
    highFpsSeconds: 0,
    lowPerfMode: false
  };

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function mixRgb(a, b, t) {
    return [
      Math.round(lerp(a[0], b[0], t)),
      Math.round(lerp(a[1], b[1], t)),
      Math.round(lerp(a[2], b[2], t))
    ];
  }

  function rgbStr(c) {
    return `rgb(${clamp(c[0], 0, 255)},${clamp(c[1], 0, 255)},${clamp(c[2], 0, 255)})`;
  }

  function getPresetConfig(name) {
    return PRESETS[name] || PRESETS.golden_hour;
  }

  /**
   * Spec §6 View-Dependent Wet Road / Runway Surface Parameters (NEVER a chrome/black mirror!).
   * Roughness stays strictly >= 0.24 (0.24..0.38 when wet) with micro-roughness preserved so
   * road lane markings and runway centerlines remain 100% legible in rain and night.
   */
  function getWetSurfaceParams(weather, viewCos = 0.45, rtOn = true) {
    const w = String(weather || '0').toLowerCase();
    const isStorm = w === 'storm';
    const isWet = w === 'wet' || isStorm;
    const cosTheta = clamp(Number.isFinite(viewCos) ? Math.abs(viewCos) : 0.45, 0.0, 1.0);
    // Schlick grazing Fresnel (stronger near horizon, gentle looking straight down)
    const fresnel = Math.pow(1.0 - cosTheta, 4.0);

    if (!isWet) {
      return {
        isWet: false,
        roughness: 0.88,
        concreteRoughness: 0.91,
        microRoughness: 0.44,
        metalness: 0.0,
        fresnel: Number((fresnel * 0.15).toFixed(4)),
        envMapIntensity: rtOn ? 0.46 : 0.28,
        concreteEnvIntensity: rtOn ? 0.40 : 0.24,
        markingContrastMin: 0.96,
        mirrorForbidden: true
      };
    }

    const baseRough = isStorm ? 0.33 : 0.38;
    const grazingRough = isStorm ? 0.24 : 0.27;
    const roughness = clamp(lerp(baseRough, grazingRough, fresnel * 0.85), 0.24, 0.38);
    const concreteRoughness = clamp(roughness + 0.03, 0.26, 0.38);
    const envGain = rtOn && state.highReflectionEnabled
      ? lerp(0.62, isStorm ? 1.24 : 1.12, fresnel)
      : 0.44;

    return {
      isWet: true,
      roughness: Number(roughness.toFixed(4)),
      concreteRoughness: Number(concreteRoughness.toFixed(4)),
      microRoughness: 0.26,
      metalness: 0.0,
      fresnel: Number(fresnel.toFixed(4)),
      envMapIntensity: Number(envGain.toFixed(4)),
      concreteEnvIntensity: Number((envGain * 0.88).toFixed(4)),
      markingContrastMin: 0.92,
      mirrorForbidden: true
    };
  }

  /**
   * Spec §6 Texel-Aligned Directional Shadow Frustum Snapping in Light Space.
   * Eliminates shadow swimming/shimmering on aircraft wheels, car tires, and highway guardrails.
   */
  function snapShadowFrustumTexel(anchor, sunDir, halfExtent, shadowMapSize) {
    const half = Math.max(20, Number(halfExtent) || 135);
    const mapSize = Math.max(256, Number(shadowMapSize) || 1024);
    const texelSize = (half * 2) / mapSize;

    const px = Number(anchor?.x) || 0;
    const py = Number(anchor?.y) || 0;
    const pz = Number(anchor?.z) || 0;

    let lx = Number(sunDir?.x) || -0.5;
    let ly = Number(sunDir?.y) || 0.6;
    let lz = Number(sunDir?.z) || -0.3;
    const lLen = Math.hypot(lx, ly, lz) || 1;
    lx /= lLen; ly /= lLen; lz /= lLen;

    // Build stable orthonormal basis (right, up, forward=L)
    const upRefX = 0;
    const upRefY = Math.abs(ly) > 0.94 ? 0 : 1;
    const upRefZ = Math.abs(ly) > 0.94 ? 1 : 0;

    let rx = upRefY * lz - upRefZ * ly;
    let ry = upRefZ * lx - upRefX * lz;
    let rz = upRefX * ly - upRefY * lx;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    rx /= rLen; ry /= rLen; rz /= rLen;

    const ux = ly * rz - lz * ry;
    const uy = lz * rx - lx * rz;
    const uz = lx * ry - ly * rx;

    const u = px * rx + py * ry + pz * rz;
    const v = px * ux + py * uy + pz * uz;
    const w = px * lx + py * ly + pz * lz;

    const uSnap = Math.round(u / texelSize) * texelSize;
    const vSnap = Math.round(v / texelSize) * texelSize;
    const depthStep = texelSize * 2.0;
    const wSnap = Math.round(w / depthStep) * depthStep;

    return {
      x: rx * uSnap + ux * vSnap + lx * wSnap,
      y: ry * uSnap + uy * vSnap + ly * wSnap,
      z: rz * uSnap + uz * vSnap + lz * wSnap,
      texelSize
    };
  }

  // 1. Procedural 512x256 HDR-like Equirectangular Sky + Sun + Horizon + Balanced Taiwan Ground Bounce
  function ensureEnvCanvas() {
    if (state.envCanvas) return state.envCanvas;
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    state.envCanvas = c;
    return c;
  }

  function paintProceduralEquirectSky(canvas, presetCfg, sunDir, weather, rtOn) {
    if (!canvas) return false;
    const ink = canvas.getContext && canvas.getContext('2d');
    if (!ink) return false;
    const w = canvas.width || 512;
    const h = canvas.height || 256;

    const storm = weather === 'storm';
    const fog = weather === 'fog';
    const wet = weather === 'wet';
    const overcast = storm ? 0.72 : fog ? 0.62 : wet ? 0.34 : 0.0;

    const zCol = mixRgb(presetCfg.envZenith, [56, 68, 84], overcast);
    const mCol = mixRgb(presetCfg.envMidSky, [92, 106, 122], overcast);
    const hCol = mixRgb(presetCfg.envHorizon, [148, 158, 168], overcast);
    const hgCol = mixRgb(presetCfg.envHorizonGlow, [166, 174, 182], overcast);
    const gTop = mixRgb(presetCfg.envGroundTop, [58, 62, 64], overcast * 0.5);
    const gBot = mixRgb(presetCfg.envGroundBot, [34, 38, 40], overcast * 0.5);

    const grad = ink.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, rgbStr(zCol));
    grad.addColorStop(0.24, rgbStr(mCol));
    grad.addColorStop(0.45, rgbStr(hCol));
    grad.addColorStop(0.50, rgbStr(hgCol));
    grad.addColorStop(0.535, rgbStr(gTop));
    grad.addColorStop(1.0, rgbStr(gBot));
    ink.fillStyle = grad;
    ink.fillRect(0, 0, w, h);

    if (presetCfg.id === 'studio') {
      // Studio overhead softbox strips for crisp fuselage/wheel/glass inspection comparisons
      ink.fillStyle = 'rgba(248,252,255,0.68)';
      for (let i = 0; i < 4; i++) {
        ink.fillRect(36 + i * 124, Math.round(h * 0.14), 76, Math.round(h * 0.10));
      }
      ink.fillStyle = 'rgba(210,226,245,0.34)';
      ink.fillRect(0, Math.round(h * 0.36), w, Math.round(h * 0.07));
      return true;
    }

    // Subtle sunlit cumulus wisps in upper-horizon sky band for realistic car/aircraft reflections
    if (!fog && presetCfg.id !== 'night') {
      const wispAlpha = storm ? 0.14 : 0.22;
      const wispCol = presetCfg.id === 'dusk' ? `rgba(255,194,142,${wispAlpha})` : `rgba(255,244,226,${wispAlpha})`;
      ink.fillStyle = wispCol;
      for (let i = 0; i < 14; i++) {
        const cx = ((i * 73 + 29) % w);
        const cy = h * (0.28 + ((i * 37) % 17) * 0.011);
        const rx = 26 + ((i * 19) % 34);
        const ry = 5 + ((i * 7) % 6);
        ink.beginPath();
        if (ink.ellipse) {
          ink.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        } else {
          ink.arc(cx, cy, ry, 0, Math.PI * 2);
        }
        ink.fill();
      }
    }

    // Bright HDR-like sun hotspot + warm scattering aureole (wrapped across seam)
    const dir = sunDir ? { x: sunDir.x, y: sunDir.y, z: sunDir.z } : { x: -0.5, y: 0.4, z: -0.3 };
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    dir.x /= len; dir.y /= len; dir.z /= len;

    const u = ((Math.atan2(dir.z, dir.x) / (Math.PI * 2)) + 1) % 1;
    const v = Math.acos(clamp(dir.y, -1, 1)) / Math.PI;
    const isNight = presetCfg.id === 'night';
    const sunGain = (isNight ? 0.22 : 1.0) * (storm ? 0.25 : fog ? 0.38 : wet ? 0.72 : 1.0) * (rtOn ? 1.0 : 0.55);

    if (sunGain > 0.03) {
      for (const offset of [-w, 0, w]) {
        const sx = u * w + offset;
        const sy = v * h;

        const haloR = h * (isNight ? 0.24 : 0.48);
        const halo = ink.createRadialGradient(sx, sy, 1, sx, sy, haloR);
        if (isNight) {
          halo.addColorStop(0, `rgba(210,228,255,${Math.min(1, 0.72 * sunGain)})`);
          halo.addColorStop(0.3, `rgba(120,156,215,${Math.min(1, 0.25 * sunGain)})`);
          halo.addColorStop(1, 'rgba(120,156,215,0)');
        } else {
          halo.addColorStop(0, `rgba(255,253,242,${Math.min(1, 1.0 * sunGain)})`);
          halo.addColorStop(0.10, `rgba(255,236,192,${Math.min(1, 0.85 * sunGain)})`);
          halo.addColorStop(0.34, `rgba(255,196,132,${Math.min(1, 0.42 * sunGain)})`);
          halo.addColorStop(0.72, `rgba(232,188,154,${Math.min(1, 0.14 * sunGain)})`);
          halo.addColorStop(1, 'rgba(232,188,154,0)');
        }
        ink.fillStyle = halo;
        ink.fillRect(sx - haloR, sy - haloR, haloR * 2, haloR * 2);

        if (!isNight && !storm && !fog) {
          const coreR = h * 0.065;
          const core = ink.createRadialGradient(sx, sy, 0.5, sx, sy, coreR);
          core.addColorStop(0, 'rgba(255,255,255,1)');
          core.addColorStop(0.45, 'rgba(255,248,225,0.92)');
          core.addColorStop(1, 'rgba(255,230,175,0)');
          ink.fillStyle = core;
          ink.fillRect(sx - coreR, sy - coreR, coreR * 2, coreR * 2);
        }
      }
    }

    return true;
  }

  function bakeEnvironmentMap(THREE, renderer, scene, presetCfg, sunDir, weather, rtOn) {
    if (!THREE || !scene || !renderer || renderer.instrumentOnly) return null;
    const canvas = ensureEnvCanvas();
    if (!canvas) return null;

    const effectiveRt = Boolean(rtOn && state.highReflectionEnabled);
    const dir = sunDir || { x: -0.5, y: 0.4, z: -0.3 };
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const key = [
      presetCfg.id,
      Math.round((dir.x / len) * 20),
      Math.round((dir.y / len) * 20),
      Math.round((dir.z / len) * 20),
      weather || '0',
      effectiveRt ? 1 : 0
    ].join('|');

    if (key === state.lastEnvKey && (state.pmremRT || state.envTex)) {
      const activeEnv = state.pmremRT ? state.pmremRT.texture : state.envTex;
      scene.environment = state.highReflectionEnabled ? activeEnv : null;
      return scene.environment;
    }

    if (!paintProceduralEquirectSky(canvas, presetCfg, sunDir, weather, effectiveRt)) return null;
    state.lastEnvKey = key;

    if (!state.envTex) {
      state.envTex = new THREE.CanvasTexture(canvas);
      state.envTex.mapping = THREE.EquirectangularReflectionMapping;
      if (THREE.SRGBColorSpace) state.envTex.colorSpace = THREE.SRGBColorSpace;
    } else {
      state.envTex.needsUpdate = true;
    }

    const isLowMem = typeof navigator !== 'undefined' &&
      (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '') || (navigator.deviceMemory && navigator.deviceMemory <= 4));

    if (!isLowMem && typeof THREE.PMREMGenerator === 'function' && typeof renderer.getContext === 'function') {
      try {
        if (!state.pmremGen) {
          state.pmremGen = new THREE.PMREMGenerator(renderer);
          if (typeof state.pmremGen.compileEquirectangularShader === 'function') {
            state.pmremGen.compileEquirectangularShader();
          }
        }
        const nextRT = state.pmremGen.fromEquirectangular(state.envTex);
        if (nextRT && nextRT.texture) {
          if (state.pmremRT) state.pmremRT.dispose();
          state.pmremRT = nextRT;
          scene.environment = state.highReflectionEnabled ? nextRT.texture : null;
          return scene.environment;
        }
      } catch (_err) {
        // Clean fallback to equirectangular CanvasTexture in headless/low-mem WebGL
      }
    }

    scene.environment = state.highReflectionEnabled ? state.envTex : null;
    return scene.environment;
  }

  // 2. Volumetric Sunlit Cumulus Cloud Banks (1,600m - 3,400m) via single-draw InstancedMesh
  function createVolumetricCloudBanks(THREE, scene) {
    if (
      !THREE || !scene ||
      typeof THREE.InstancedMesh !== 'function' ||
      typeof THREE.PlaneGeometry !== 'function' ||
      typeof THREE.ShaderMaterial !== 'function' ||
      typeof THREE.InstancedBufferAttribute !== 'function' ||
      typeof document === 'undefined'
    ) {
      return null;
    }

    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext && c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);
      const puffs = [
        [128, 138, 92, 0.55],
        [82, 130, 68, 0.72],
        [174, 128, 70, 0.70],
        [128, 94, 78, 0.92],
        [98, 102, 58, 0.85],
        [158, 100, 56, 0.84],
        [128, 74, 48, 0.78]
      ];
      for (const [px, py, r, a] of puffs) {
        const g = ctx.createRadialGradient(px, py - r * 0.12, r * 0.1, px, py, r);
        g.addColorStop(0.0, `rgba(255,255,255,${a})`);
        g.addColorStop(0.48, `rgba(246,248,252,${a * 0.78})`);
        g.addColorStop(0.78, `rgba(224,232,244,${a * 0.28})`);
        g.addColorStop(1.0, 'rgba(210,220,235,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const puffTex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) puffTex.colorSpace = THREE.SRGBColorSpace;

    const SPAN = 58000;
    const HALF = SPAN * 0.5;
    const BANK_COUNT = 30;
    const PUFFS_PER_BANK = 6;
    const TOTAL = BANK_COUNT * PUFFS_PER_BANK;

    let seed = 482719;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const geo = new THREE.PlaneGeometry(1, 1);
    const aCenter = new Float32Array(TOTAL * 3);
    const aScale = new Float32Array(TOTAL * 2);
    const aLobe = new Float32Array(TOTAL * 2);

    const banks = [];
    let idx = 0;
    for (let b = 0; b < BANK_COUNT; b++) {
      const bx = (rand() - 0.5) * SPAN;
      const bz = (rand() - 0.5) * SPAN;
      const by = 1650 + rand() * 1700;
      const bankW = 1400 + rand() * 2200;
      const bankH = 420 + rand() * 680;
      const driftSpeed = 7 + rand() * 11;
      banks.push({ bx, by, bz, driftSpeed, startIdx: idx, puffs: [] });

      for (let p = 0; p < PUFFS_PER_BANK; p++) {
        const ang = (p / PUFFS_PER_BANK) * Math.PI * 2 + rand() * 0.7;
        const radDist = (p === 0 ? 0.08 : 0.26 + rand() * 0.45) * bankW * 0.55;
        const ox = Math.cos(ang) * radDist;
        const oz = Math.sin(ang) * radDist;
        const isCrown = p < 2;
        const oy = isCrown ? bankH * (0.28 + rand() * 0.34) : bankH * (-0.18 + rand() * 0.34);
        const pw = bankW * (isCrown ? (0.48 + rand() * 0.24) : (0.58 + rand() * 0.32));
        const ph = bankH * (isCrown ? (0.72 + rand() * 0.36) : (0.52 + rand() * 0.28));

        banks[b].puffs.push({ ox, oy, oz });
        aCenter[idx * 3] = bx + ox;
        aCenter[idx * 3 + 1] = by + oy;
        aCenter[idx * 3 + 2] = bz + oz;
        aScale[idx * 2] = pw;
        aScale[idx * 2 + 1] = ph;
        aLobe[idx * 2] = isCrown ? 0.78 + rand() * 0.22 : 0.22 + rand() * 0.38;
        aLobe[idx * 2 + 1] = 0.65 + rand() * 0.35;
        idx++;
      }
    }

    const centerAttr = new THREE.InstancedBufferAttribute(aCenter, 3);
    geo.setAttribute('aCenter', centerAttr);
    geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(aScale, 2));
    geo.setAttribute('aLobe', new THREE.InstancedBufferAttribute(aLobe, 2));

    const uniforms = {
      uMap: { value: puffTex },
      uSunDir: { value: new THREE.Vector3(-0.5, 0.4, -0.3).normalize() },
      uTopColor: { value: new THREE.Color(1.0, 0.94, 0.85) },
      uBaseColor: { value: new THREE.Color(0.46, 0.52, 0.64) },
      uRimColor: { value: new THREE.Color(1.0, 0.78, 0.48) },
      uFogColor: { value: new THREE.Color(0xc2b29e) },
      uOpacity: { value: 0.72 },
      uCamPos: { value: new THREE.Vector3() }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        attribute vec3 aCenter;
        attribute vec2 aScale;
        attribute vec2 aLobe;
        uniform vec3 uCamPos;
        varying vec2 vUv;
        varying float vLobeLit;
        varying float vLobeAlpha;
        varying float vCamDist;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vLobeLit = aLobe.x;
          vLobeAlpha = aLobe.y;
          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 wp = aCenter + camRight * (position.x * aScale.x) + camUp * (position.y * aScale.y);
          vWorldPos = wp;
          vCamDist = length(wp - uCamPos);
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uSunDir;
        uniform vec3 uTopColor;
        uniform vec3 uBaseColor;
        uniform vec3 uRimColor;
        uniform vec3 uFogColor;
        uniform float uOpacity;
        uniform vec3 uCamPos;
        varying vec2 vUv;
        varying float vLobeLit;
        varying float vLobeAlpha;
        varying float vCamDist;
        varying vec3 vWorldPos;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          float edgeFade = smoothstep(550.0, 2400.0, vCamDist) * (1.0 - smoothstep(18500.0, 28500.0, vCamDist));
          float alpha = tex.a * uOpacity * vLobeAlpha * edgeFade;
          if (alpha < 0.015) discard;

          float verticalLit = clamp(vUv.y * 0.72 + vLobeLit * 0.42 - 0.08, 0.0, 1.0);
          vec3 viewDir = normalize(vWorldPos - uCamPos);
          float sunAlign = max(0.0, dot(viewDir, normalize(uSunDir)));
          float silverLining = pow(sunAlign, 4.5) * (1.0 - tex.a * 0.45) * 0.65 + pow(sunAlign, 18.0) * 0.35;

          vec3 col = mix(uBaseColor, uTopColor, smoothstep(0.12, 0.88, verticalLit));
          col += uRimColor * silverLining * (0.45 + 0.55 * verticalLit);

          float haze = smoothstep(10500.0, 27500.0, vCamDist) * 0.62;
          col = mix(col, uFogColor, haze);

          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });

    const mesh = new THREE.InstancedMesh(geo, mat, TOTAL);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.name = 'GTA6 Volumetric Cumulus Banks';

    const dummy = new THREE.Matrix4();
    for (let i = 0; i < TOTAL; i++) {
      mesh.setMatrixAt(i, dummy);
    }
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);

    return {
      mesh,
      uniforms,
      banks,
      centerAttr,
      aCenter,
      SPAN,
      HALF,
      fullCount: TOTAL,
      halfCount: Math.max(1, Math.floor(TOTAL * 0.5)),
      update(camPos, dt, presetCfg, sunDir, weather, fogColor, visible, lowPerf) {
        mesh.visible = Boolean(visible);
        if (!mesh.visible || !camPos) return;
        const targetCount = lowPerf ? this.halfCount : this.fullCount;
        if (mesh.count !== targetCount) mesh.count = targetCount;

        uniforms.uCamPos.value.copy(camPos);
        if (sunDir) uniforms.uSunDir.value.copy(sunDir).normalize();
        if (fogColor) uniforms.uFogColor.value.copy(fogColor);

        const storm = weather === 'storm';
        const fog = weather === 'fog';
        const cloudsWeather = weather === 'clouds';
        const wet = weather === 'wet';

        const top = presetCfg.cloudTop;
        const base = presetCfg.cloudBase;
        const rim = presetCfg.cloudRim;
        const dim = storm ? 0.52 : fog ? 0.72 : wet ? 0.78 : 1.0;

        uniforms.uTopColor.value.setRGB(top[0] * dim, top[1] * dim, top[2] * dim);
        uniforms.uBaseColor.value.setRGB(base[0] * dim, base[1] * dim, base[2] * dim);
        uniforms.uRimColor.value.setRGB(rim[0] * (storm ? 0.25 : 1.0), rim[1] * (storm ? 0.25 : 1.0), rim[2] * (storm ? 0.25 : 1.0));
        uniforms.uOpacity.value = storm ? 0.84 : cloudsWeather ? 0.78 : fog ? 0.42 : presetCfg.id === 'night' ? 0.34 : 0.66;

        const stepDt = Math.min(0.1, Math.max(0, dt || 0.016));
        const cx = camPos.x;
        const cz = camPos.z;

        for (let b = 0; b < banks.length; b++) {
          const bank = banks[b];
          bank.bx += bank.driftSpeed * stepDt;
          bank.bz += bank.driftSpeed * 0.32 * stepDt;

          let dx = bank.bx - cx;
          let dz = bank.bz - cz;
          if (dx > HALF) bank.bx -= SPAN;
          else if (dx < -HALF) bank.bx += SPAN;
          if (dz > HALF) bank.bz -= SPAN;
          else if (dz < -HALF) bank.bz += SPAN;

          let idxP = bank.startIdx;
          for (let p = 0; p < bank.puffs.length; p++) {
            const pf = bank.puffs[p];
            aCenter[idxP * 3] = bank.bx + pf.ox;
            aCenter[idxP * 3 + 1] = bank.by + pf.oy;
            aCenter[idxP * 3 + 2] = bank.bz + pf.oz;
            idxP++;
          }
        }
        centerAttr.needsUpdate = true;
      }
    };
  }

  function computeTargetExposure(cfg, weather, rtOn) {
    const storm = weather === 'storm';
    const fog = weather === 'fog';
    const wet = weather === 'wet';
    const weatherExpOffset = storm ? -0.04 : fog ? -0.025 : wet ? -0.015 : 0.0;
    const evMultiplier = Math.pow(2, clamp(state.exposureOffsetEv, -1.5, 1.5));
    const raw = (cfg.exposure + weatherExpOffset + (rtOn ? 0.0 : -0.03)) * evMultiplier;
    return clamp(raw, 0.72, 1.65);
  }

  // 3. Apply Balanced Cross-Scene Lighting, Smooth Tone Mapping, Wet Road Fresnel & PMREM IBL
  function applyEnvironment(params) {
    if (!params) return null;
    const {
      THREE, renderer, scene, sunlight, ambient, sunDirection,
      atmosphericSky, seaRayUniforms, terrainHorizonUniforms, horizonSkirtMat,
      hour, weather, rtOn, materials
    } = params;

    if (materials) state.materialsRef = materials;
    if (state.ctx) {
      if (THREE && !state.ctx.THREE) state.ctx.THREE = THREE;
      if (renderer && !state.ctx.renderer) state.ctx.renderer = renderer;
      if (scene && !state.ctx.scene) state.ctx.scene = scene;
      if (sunlight && !state.ctx.sunlight) state.ctx.sunlight = sunlight;
      if (ambient && !state.ctx.ambient) state.ctx.ambient = ambient;
      if (sunDirection && !state.ctx.sunDirection) state.ctx.sunDirection = sunDirection;
    }

    if (!state.userLockedPreset && typeof hour === 'number' && isFinite(hour)) {
      if (hour < 5.5 || hour >= 19.25) {
        state.preset = 'night';
      } else if ((hour >= 5.5 && hour < 7.2) || (hour >= 17.0 && hour < 19.25)) {
        state.preset = 'dusk';
      } else if (Math.abs(hour - 13) > 0.05) {
        state.preset = (hour >= 15.2 || hour <= 8.8) ? 'golden_hour' : 'crisp_day';
      }
      state.lastTimeHour = hour;
    }

    const cfg = getPresetConfig(state.preset);
    const storm = weather === 'storm';
    const fog = weather === 'fog';
    const wet = weather === 'wet' || storm;
    const clouds = weather === 'clouds';
    const weatherStrength = storm ? 0.30 : fog ? 0.46 : wet ? 0.68 : clouds ? 0.88 : 1.0;

    const elevRad = (cfg.sunElevationDeg * Math.PI) / 180;
    const azRad = (cfg.sunAzimuthDeg * Math.PI) / 180;
    const dist = 920;
    const sx = Math.cos(elevRad) * Math.sin(azRad) * dist;
    const sy = Math.sin(elevRad) * dist;
    const sz = Math.cos(elevRad) * Math.cos(azRad) * dist;

    if (sunDirection) {
      if (cfg.id === 'night') {
        sunDirection.set(-380, 620, 260);
      } else {
        sunDirection.set(sx, Math.max(95, sy), sz);
      }
    }

    const dayRatio = cfg.id === 'night' ? 0.02 : cfg.id === 'dusk' ? 0.48 : cfg.id === 'golden_hour' ? 0.86 : 1.0;

    // Smooth cross-scene exposure target (prevents sudden flashes across day/dusk/wet night)
    state.targetExposure = computeTargetExposure(cfg, weather, rtOn);
    if (!state.exposureInitialized) {
      state.currentExposure = state.targetExposure;
      state.exposureInitialized = true;
    } else {
      // Gentle initial step; remaining delta is smoothly interpolated per-frame in update()
      state.currentExposure = lerp(state.currentExposure, state.targetExposure, 0.35);
    }

    if (renderer && THREE) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = state.currentExposure;
      if (renderer.shadowMap) {
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
    }

    if (sunlight && THREE) {
      sunlight.color.setHex(cfg.sunColor);
      if (storm) sunlight.color.lerp(new THREE.Color(0xc2d4ea), 0.55);
      sunlight.intensity = cfg.sunIntensity * weatherStrength * (rtOn ? 1.0 : 0.88);
    }

    if (ambient && THREE) {
      ambient.color.setHex(cfg.hemiSkyColor);
      ambient.groundColor.setHex(cfg.hemiGroundColor);
      if (storm) {
        ambient.color.lerp(new THREE.Color(0x6c7f94), 0.5);
        ambient.groundColor.lerp(new THREE.Color(0x363d44), 0.5);
      }
      ambient.intensity = cfg.hemiIntensity * (storm ? 0.76 : fog ? 0.92 : 1.0) * (rtOn ? 1.0 : 0.92);
    }

    if (scene && THREE) {
      if (scene.background && scene.background.setHex) {
        scene.background.setHex(cfg.skyBgColor);
        if (storm) scene.background.lerp(new THREE.Color(0x1f2d3c), 0.72);
        else if (fog) scene.background.lerp(new THREE.Color(0xb8c4ce), 0.78);
        else if (wet) scene.background.lerp(new THREE.Color(0x899eb2), 0.42);
      }
      if (scene.fog && scene.fog.color) {
        scene.fog.color.setHex(cfg.fogColor);
        if (storm) scene.fog.color.lerp(new THREE.Color(0x283645), 0.72);
        else if (fog) scene.fog.color.lerp(new THREE.Color(0xc2cdd6), 0.78);
        else if (wet) scene.fog.color.lerp(new THREE.Color(0x95a8ba), 0.45);
        scene.fog.density = storm ? 0.00034 : fog ? 0.00062 : wet ? 0.000062 : cfg.fogDensityClear;
      }
      if (terrainHorizonUniforms && terrainHorizonUniforms.color && scene.fog) {
        terrainHorizonUniforms.color.value.copy(scene.fog.color);
      }
      if (horizonSkirtMat && horizonSkirtMat.color) {
        horizonSkirtMat.color.setHex(cfg.horizonSkirtColor);
      }
    }

    if (seaRayUniforms) {
      seaRayUniforms.dayRatio.value = dayRatio;
      if (sunDirection) seaRayUniforms.sunDir.value.copy(sunDirection).normalize();
    }
    if (atmosphericSky && atmosphericSky.uniforms) {
      if (sunDirection) atmosphericSky.uniforms.sun.value.copy(sunDirection).normalize();
      atmosphericSky.uniforms.daylight.value = dayRatio;
      atmosphericSky.uniforms.twilight.value = Math.max(atmosphericSky.uniforms.twilight.value || 0, cfg.twilightBoost);
    }

    // View-dependent wet surface parameters: keeps roughness >= 0.24 so lane/runway markings stay crisp
    const wetParams = getWetSurfaceParams(weather, 0.35, rtOn);
    if (materials) {
      const reflScale = state.highReflectionEnabled ? 1.0 : 0.25;
      if (materials.fuselage) materials.fuselage.envMapIntensity = (rtOn ? 1.38 : 0.82) * reflScale;
      if (materials.trim) materials.trim.envMapIntensity = (rtOn ? 1.32 : 0.80) * reflScale;
      if (materials.windowMat) materials.windowMat.envMapIntensity = (rtOn ? 1.65 : 0.92) * reflScale;
      if (materials.asphalt) {
        materials.asphalt.roughness = wetParams.roughness;
        materials.asphalt.metalness = 0.0;
        materials.asphalt.envMapIntensity = wetParams.envMapIntensity * reflScale;
      }
      if (materials.concrete) {
        materials.concrete.roughness = wetParams.concreteRoughness;
        materials.concrete.metalness = 0.0;
        materials.concrete.envMapIntensity = wetParams.concreteEnvIntensity * reflScale;
      }
    }

    const envMap = bakeEnvironmentMap(THREE, renderer, scene, cfg, sunDirection, weather, rtOn);
    if (renderer && renderer.shadowMap && renderer.shadowMap.enabled) {
      renderer.shadowMap.needsUpdate = true;
    }
    return { dayRatio, envMap, preset: cfg.id, wetSurface: wetParams };
  }

  function createSunFlareSprite(THREE, scene) {
    if (!THREE || !scene || typeof THREE.Sprite !== 'function' || typeof THREE.SpriteMaterial !== 'function' || typeof document === 'undefined') {
      return null;
    }
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext && c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);
      const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 124);
      g.addColorStop(0.0, 'rgba(255,254,246,1.0)');
      g.addColorStop(0.08, 'rgba(255,244,214,0.92)');
      g.addColorStop(0.24, 'rgba(255,204,132,0.42)');
      g.addColorStop(0.55, 'rgba(255,168,94,0.12)');
      g.addColorStop(1.0, 'rgba(255,168,94,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      const ag = ctx.createLinearGradient(0, 128, 256, 128);
      ag.addColorStop(0.0, 'rgba(255,220,160,0)');
      ag.addColorStop(0.35, 'rgba(255,232,188,0.14)');
      ag.addColorStop(0.5, 'rgba(255,250,234,0.34)');
      ag.addColorStop(0.65, 'rgba(255,232,188,0.14)');
      ag.addColorStop(1.0, 'rgba(255,220,160,0)');
      ctx.fillStyle = ag;
      ctx.fillRect(0, 121, 256, 14);
    }
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false,
      opacity: 0.72
    });
    const sprite = new THREE.Sprite(mat);
    sprite.name = 'GTA6 Sun Lens Glow';
    sprite.scale.set(5200, 5200, 1);
    sprite.frustumCulled = false;
    scene.add(sprite);
    return { sprite, mat };
  }

  function init(ctx) {
    state.ctx = ctx || null;
    state.initialized = true;
    if (!state.userExplicitVisualOptions) {
      state.visualOptions = getDefaultVisualOptions();
    }
    if (ctx && ctx.THREE && ctx.renderer && !ctx.renderer.instrumentOnly) {
      ctx.renderer.toneMapping = ctx.THREE.ACESFilmicToneMapping;
      const baseExp = getPresetConfig(state.preset).exposure;
      state.targetExposure = baseExp;
      state.currentExposure = baseExp;
      state.exposureInitialized = true;
      ctx.renderer.toneMappingExposure = baseExp;
      if (ctx.renderer.shadowMap) {
        ctx.renderer.shadowMap.type = ctx.THREE.PCFSoftShadowMap;
        ctx.renderer.shadowMap.autoUpdate = false;
        ctx.renderer.shadowMap.needsUpdate = true;
      }
      if (!state.clouds && ctx.scene) {
        state.clouds = createVolumetricCloudBanks(ctx.THREE, ctx.scene);
      }
      if (!state.sunFlare && ctx.scene) {
        state.sunFlare = createSunFlareSprite(ctx.THREE, ctx.scene);
      }
    }
    return api;
  }

  function estimateCameraRoadViewCos(camera) {
    if (!camera || !camera.rotation) return 0.35;
    // Approximate cos between camera forward ray and ground normal (0, 1, 0)
    const pitch = Number(camera.rotation.x) || 0;
    return clamp(Math.max(0.08, Math.abs(Math.sin(pitch))), 0.08, 0.98);
  }

  function update(frame) {
    if (!state.initialized || !frame) return;
    state.lastFrame = frame;
    const {
      renderer, camera, sunlight, sunDirection, scene, flight, dt, weather,
      quality, hangarMode, overviewActive, geActive, viewerX, viewerY, viewerZ
    } = frame;

    const activeRenderer = renderer || (state.ctx && state.ctx.renderer) || null;
    const cfg = getPresetConfig(state.preset);
    state.frameCount++;

    const clampedDt = (typeof dt === 'number' && isFinite(dt) && dt > 0.001 && dt < 0.5) ? dt : 0.016;

    // 0a. Smooth Cross-Scene Exposure Lerp (prevents sudden flashes across day/dusk/night/storm)
    if (activeRenderer && !activeRenderer.instrumentOnly) {
      state.targetExposure = computeTargetExposure(cfg, weather, true);
      const expAlpha = 1 - Math.exp(-clampedDt * 2.8);
      state.currentExposure = lerp(state.currentExposure, state.targetExposure, expAlpha);
      activeRenderer.toneMappingExposure = state.currentExposure;
    }

    // 0b. Update view-dependent wet road Fresnel roughness dynamically so grazing views shimmer naturally without mirror artifacts
    if (state.materialsRef && (weather === 'wet' || weather === 'storm')) {
      const viewCos = estimateCameraRoadViewCos(camera);
      const wp = getWetSurfaceParams(weather, viewCos, true);
      const reflScale = state.highReflectionEnabled ? 1.0 : 0.25;
      if (state.materialsRef.asphalt) {
        state.materialsRef.asphalt.roughness = wp.roughness;
        state.materialsRef.asphalt.metalness = 0.0;
        state.materialsRef.asphalt.envMapIntensity = wp.envMapIntensity * reflScale;
      }
      if (state.materialsRef.concrete) {
        state.materialsRef.concrete.roughness = wp.concreteRoughness;
        state.materialsRef.concrete.metalness = 0.0;
        state.materialsRef.concrete.envMapIntensity = wp.concreteEnvIntensity * reflScale;
      }
    }

    // 0c. Lightweight Adaptive FPS Guard with hysteresis
    state.fpsAccum += clampedDt;
    state.fpsFrames++;
    if (state.fpsAccum >= 0.5) {
      state.rollingFps = state.fpsFrames / state.fpsAccum;
      if (state.rollingFps < 28) {
        state.lowFpsSeconds += state.fpsAccum;
        state.highFpsSeconds = 0;
        if (state.lowFpsSeconds >= 2.5) state.lowPerfMode = true;
      } else if (state.rollingFps >= 40) {
        state.highFpsSeconds += state.fpsAccum;
        state.lowFpsSeconds = 0;
        if (state.highFpsSeconds >= 3.0) state.lowPerfMode = false;
      } else {
        state.lowFpsSeconds = Math.max(0, state.lowFpsSeconds - state.fpsAccum * 0.5);
        state.highFpsSeconds = 0;
      }
      state.fpsAccum = 0;
      state.fpsFrames = 0;
    }

    // 1. Texel-Aligned Near-Player Shadow Cascading / Snapping (eliminates wheel/tire/guardrail shadow swimming)
    if (sunlight && sunDirection && camera) {
      const modeKey = hangarMode ? 'hangar' : geActive ? 'ground' : 'flight';
      const half = hangarMode ? 75 : geActive ? 135 : 420;
      const shadowMapSize = sunlight.shadow?.mapSize?.width || sunlight.shadow?.mapSize?.x ||
        (quality === 'high' || quality === 'ultra' ? 2048 : 1024);

      let forceShadowUpdate = false;
      if ((state.lastShadowMode !== modeKey || state.lastShadowMapSize !== shadowMapSize) && sunlight.shadow && sunlight.shadow.camera) {
        const sc = sunlight.shadow.camera;
        sc.left = -half;
        sc.right = half;
        sc.top = half;
        sc.bottom = -half;
        sc.near = 8;
        sc.far = hangarMode ? 650 : geActive ? 1600 : 2100;
        sc.updateProjectionMatrix();
        // Tuned bias & normalBias to eliminate both Peter-Panning (floating tire/gear shadow) and acne stripes
        if (hangarMode) {
          sunlight.shadow.bias = -0.00008;
          sunlight.shadow.normalBias = 0.014;
        } else if (geActive) {
          sunlight.shadow.bias = -0.00012;
          sunlight.shadow.normalBias = 0.018;
        } else {
          sunlight.shadow.bias = -0.00016;
          sunlight.shadow.normalBias = 0.032;
        }
        state.lastShadowMode = modeKey;
        state.lastShadowMapSize = shadowMapSize;
        forceShadowUpdate = true;
      }

      if (!hangarMode) {
        const anchor = geActive
          ? { x: camera.position.x, y: Math.max(0, camera.position.y - 2.5), z: camera.position.z }
          : {
              x: typeof viewerX === 'number' ? viewerX : camera.position.x,
              y: typeof viewerY === 'number' ? viewerY : 0,
              z: typeof viewerZ === 'number' ? viewerZ : camera.position.z
            };
        const snapped = snapShadowFrustumTexel(anchor, sunDirection, half, shadowMapSize);
        state.lastSnappedTarget = snapped;
        sunlight.target.position.set(snapped.x, snapped.y, snapped.z);
        sunlight.target.updateMatrixWorld?.();
        sunlight.position.copy(sunlight.target.position).add(sunDirection);
      }

      if (activeRenderer && activeRenderer.shadowMap && activeRenderer.shadowMap.enabled) {
        if (activeRenderer.shadowMap.autoUpdate !== false) {
          activeRenderer.shadowMap.autoUpdate = false;
        }
        const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
        const movedSq = Number.isFinite(state.lastShadowX)
          ? (cx - state.lastShadowX) ** 2 + (cy - state.lastShadowY) ** 2 + (cz - state.lastShadowZ) ** 2
          : Infinity;
        const shadowCadence = state.lowPerfMode ? 4 : 2;
        if (forceShadowUpdate || movedSq > 9.0 || (state.frameCount % shadowCadence === 0)) {
          activeRenderer.shadowMap.needsUpdate = true;
          state.lastShadowX = cx;
          state.lastShadowY = cy;
          state.lastShadowZ = cz;
        }
      }
    }

    // 2. Altitude-adaptive aerial perspective fog density
    if (scene && scene.fog && weather !== 'storm' && weather !== 'fog' && weather !== 'wet') {
      const alt = Math.max(0, (flight && !geActive ? flight.y : camera ? camera.position.y : 0) || 0);
      const tAlt = clamp((alt - 1800) / 6800, 0, 1);
      scene.fog.density = lerp(cfg.fogDensityClear, 0.0000052, tAlt);
    }

    // 3. Respect independent visual comfort options & never obscure takeoff tutorial / low-visibility prompts
    const tutorialActive = Boolean(root?.SkyboundTutorial?.getState?.()?.active);
    const allowSunBloom = Boolean(state.visualOptions.sunBloom) && !tutorialActive;
    const allowClouds = Boolean(state.visualOptions.clouds);

    if (state.sunFlare && camera && sunDirection) {
      const showSun = allowSunBloom && !hangarMode && cfg.id !== 'night' && cfg.id !== 'studio' && weather !== 'storm' && weather !== 'fog';
      state.sunFlare.sprite.visible = showSun;
      if (showSun) {
        const sl = Math.hypot(sunDirection.x, sunDirection.y, sunDirection.z) || 1;
        state.sunFlare.sprite.position.set(
          camera.position.x + (sunDirection.x / sl) * 26000,
          camera.position.y + (sunDirection.y / sl) * 26000,
          camera.position.z + (sunDirection.z / sl) * 26000
        );
        state.sunFlare.mat.opacity = weather === 'wet' ? 0.34 : cfg.id === 'dusk' ? 0.80 : 0.66;
      }
    }

    if (state.clouds && camera) {
      const showClouds = allowClouds && !hangarMode && !overviewActive && quality !== 'low' && cfg.id !== 'studio';
      state.clouds.update(
        camera.position,
        dt,
        cfg,
        sunDirection,
        weather,
        scene && scene.fog ? scene.fog.color : null,
        showClouds,
        state.lowPerfMode
      );
    }

    // Optional particle suppression if user disabled particles in visual comfort options
    if (scene && state.visualOptions.particles === false && (state.frameCount % 15 === 1)) {
      for (const child of scene.children || []) {
        if (child && child.name && /Rain|Snow|Spray|Particle|Contrail/i.test(child.name)) {
          child.visible = false;
        }
      }
    }
  }

  function setVisualOptions(partial = {}) {
    if (!partial || typeof partial !== 'object') return getVisualOptions();
    const keys = ['clouds', 'particles', 'sunBloom', 'motionBlur', 'cameraShake'];
    for (const k of keys) {
      if (typeof partial[k] === 'boolean') {
        state.visualOptions[k] = partial[k];
        state.userExplicitVisualOptions = true;
      }
    }
    try {
      root?.localStorage?.setItem(VISUAL_OPTIONS_KEY, JSON.stringify(state.visualOptions));
    } catch {}
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.motionBlur = state.visualOptions.motionBlur ? '1' : '0';
      document.body.dataset.cameraShake = state.visualOptions.cameraShake ? '1' : '0';
    }
    if (state.clouds) state.clouds.mesh.visible = Boolean(state.visualOptions.clouds);
    if (state.sunFlare && !state.visualOptions.sunBloom) state.sunFlare.sprite.visible = false;
    return getVisualOptions();
  }

  function getVisualOptions() {
    return { ...state.visualOptions };
  }

  function setExposureOffset(ev = 0) {
    state.exposureOffsetEv = clamp(Number(ev) || 0, -1.5, 1.5);
    const cfg = getPresetConfig(state.preset);
    const weather = state.lastFrame?.weather || '0';
    state.targetExposure = computeTargetExposure(cfg, weather, true);
    state.currentExposure = state.targetExposure;
    const activeRenderer = state.lastFrame?.renderer || state.ctx?.renderer;
    if (activeRenderer && !activeRenderer.instrumentOnly) {
      activeRenderer.toneMappingExposure = state.currentExposure;
    }
    return state.currentExposure;
  }

  function getExposureState() {
    return {
      preset: state.preset,
      targetExposure: Number(state.targetExposure.toFixed(4)),
      currentExposure: Number(state.currentExposure.toFixed(4)),
      exposureOffsetEv: Number(state.exposureOffsetEv.toFixed(3)),
      whiteBalanceTempK: getPresetConfig(state.preset).whiteBalanceTempK || 5800
    };
  }

  function setHighReflection(enabled) {
    state.highReflectionEnabled = Boolean(enabled);
    state.lastEnvKey = '';
    const scene = state.lastFrame?.scene || state.ctx?.scene;
    const renderer = state.lastFrame?.renderer || state.ctx?.renderer;
    const THREE = state.ctx?.THREE || root?.THREE;
    if (scene && renderer && THREE) {
      bakeEnvironmentMap(
        THREE,
        renderer,
        scene,
        getPresetConfig(state.preset),
        state.lastFrame?.sunDirection || state.ctx?.sunDirection,
        state.lastFrame?.weather || '0',
        state.highReflectionEnabled
      );
    }
    if (state.ctx && typeof state.ctx.onPresetChange === 'function') {
      try { state.ctx.onPresetChange(state.preset); } catch {}
    }
    return state.highReflectionEnabled;
  }

  function getSceneContext() {
    return {
      THREE: state.ctx?.THREE || root?.THREE || null,
      renderer: state.lastFrame?.renderer || state.ctx?.renderer || null,
      scene: state.lastFrame?.scene || state.ctx?.scene || null,
      camera: state.lastFrame?.camera || null,
      sunlight: state.lastFrame?.sunlight || state.ctx?.sunlight || null,
      sunDirection: state.lastFrame?.sunDirection || state.ctx?.sunDirection || null,
      ambient: state.ctx?.ambient || null,
      flight: state.lastFrame?.flight || null,
      weather: state.lastFrame?.weather || '0',
      quality: state.lastFrame?.quality || 'auto',
      hangarMode: Boolean(state.lastFrame?.hangarMode),
      overviewActive: Boolean(state.lastFrame?.overviewActive),
      geActive: Boolean(state.lastFrame?.geActive),
      materials: state.materialsRef || null
    };
  }

  function setPreset(name) {
    if (!PRESETS[name]) return state.preset;
    state.preset = name;
    state.userLockedPreset = true;
    state.lastEnvKey = '';
    if (state.ctx && typeof state.ctx.onPresetChange === 'function') {
      state.ctx.onPresetChange(name);
    }
    return state.preset;
  }

  function unlockPresetAutoTime() {
    state.userLockedPreset = false;
  }

  function getPreset() {
    return state.preset;
  }

  function cyclePreset() {
    const idx = PRESET_ORDER.indexOf(state.preset);
    const next = PRESET_ORDER[(idx + 1) % PRESET_ORDER.length];
    return setPreset(next);
  }

  function getActiveEnvMap() {
    if (!state.highReflectionEnabled) return null;
    return state.pmremRT ? state.pmremRT.texture : state.envTex;
  }

  function getPerformanceState() {
    return {
      rollingFps: Math.round(state.rollingFps),
      lowPerfMode: state.lowPerfMode,
      shadowCadence: state.lowPerfMode ? 4 : 2,
      cloudPuffs: state.clouds ? state.clouds.mesh.count : 0,
      snappedShadowTexelM: Number((state.lastSnappedTarget.texelSize || 0).toFixed(4)),
      currentExposure: Number(state.currentExposure.toFixed(4)),
      highReflectionEnabled: state.highReflectionEnabled
    };
  }

  const api = {
    PRESETS,
    PRESET_ORDER,
    init,
    applyEnvironment,
    update,
    setPreset,
    unlockPresetAutoTime,
    getPreset,
    cyclePreset,
    getActiveEnvMap,
    getPerformanceState,
    paintProceduralEquirectSky,
    getWetSurfaceParams,
    snapShadowFrustumTexel,
    setVisualOptions,
    getVisualOptions,
    setExposureOffset,
    getExposureState,
    setHighReflection,
    getSceneContext
  };

  if (typeof root !== 'undefined' && root) {
    root.SkyboundGTA6Visuals = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
