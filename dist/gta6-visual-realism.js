'use strict';
// SkyboundGTA6Visuals: Photorealistic GTA 6 / MSFS 2024 Atmosphere, PMREM IBL, ACES Lighting & Volumetric Cumulus Banks
(function (root) {
  const PRESETS = {
    golden_hour: {
      id: 'golden_hour',
      label: 'Golden Hour',
      sunElevationDeg: 18,
      sunAzimuthDeg: -54,
      sunColor: 0xffdfb2,
      sunIntensity: 3.35,
      hemiSkyColor: 0x5c89c4,
      hemiGroundColor: 0x3b3328,
      hemiIntensity: 0.66,
      fogColor: 0xc4b098,
      skyBgColor: 0x678eb8,
      horizonSkirtColor: 0x1a3852,
      fogDensityClear: 0.000023,
      exposure: 1.03,
      twilightBoost: 0.62,
      dayRatioFloor: 0.78,
      envZenith: [16, 42, 102],
      envMidSky: [48, 98, 164],
      envHorizon: [246, 194, 140],
      envHorizonGlow: [255, 222, 168],
      envGroundTop: [88, 78, 60],
      envGroundBot: [44, 40, 32],
      cloudTop: [1.0, 0.93, 0.83],
      cloudBase: [0.42, 0.48, 0.60],
      cloudRim: [1.0, 0.76, 0.44],
      envIntensityCar: 1.45
    },
    crisp_day: {
      id: 'crisp_day',
      label: 'Crisp Daylight',
      sunElevationDeg: 46,
      sunAzimuthDeg: -38,
      sunColor: 0xfff2dc,
      sunIntensity: 3.15,
      hemiSkyColor: 0x729fd4,
      hemiGroundColor: 0x453f33,
      hemiIntensity: 0.74,
      fogColor: 0x9ab8d4,
      skyBgColor: 0x5c96cc,
      horizonSkirtColor: 0x1a4468,
      fogDensityClear: 0.000019,
      exposure: 1.06,
      twilightBoost: 0.08,
      dayRatioFloor: 0.96,
      envZenith: [22, 68, 146],
      envMidSky: [76, 138, 204],
      envHorizon: [204, 224, 240],
      envHorizonGlow: [246, 242, 230],
      envGroundTop: [88, 86, 68],
      envGroundBot: [48, 49, 40],
      cloudTop: [0.99, 0.99, 1.0],
      cloudBase: [0.52, 0.60, 0.72],
      cloudRim: [1.0, 0.96, 0.88],
      envIntensityCar: 1.25
    },
    dusk: {
      id: 'dusk',
      label: 'Sunset Dusk',
      sunElevationDeg: 7,
      sunAzimuthDeg: -74,
      sunColor: 0xffa86a,
      sunIntensity: 2.15,
      hemiSkyColor: 0x556ea6,
      hemiGroundColor: 0x3b312a,
      hemiIntensity: 0.66,
      fogColor: 0xa67e72,
      skyBgColor: 0x4b5c82,
      horizonSkirtColor: 0x16253b,
      fogDensityClear: 0.000028,
      exposure: 1.04,
      twilightBoost: 0.92,
      dayRatioFloor: 0.44,
      envZenith: [16, 26, 64],
      envMidSky: [64, 72, 118],
      envHorizon: [238, 142, 92],
      envHorizonGlow: [255, 178, 114],
      envGroundTop: [68, 56, 46],
      envGroundBot: [32, 29, 26],
      cloudTop: [0.98, 0.72, 0.54],
      cloudBase: [0.28, 0.30, 0.44],
      cloudRim: [1.0, 0.56, 0.28],
      envIntensityCar: 1.30
    },
    night: {
      id: 'night',
      label: 'Starlight Night',
      sunElevationDeg: -16,
      sunAzimuthDeg: 110,
      sunColor: 0x8bb0e0,
      sunIntensity: 0.32,
      hemiSkyColor: 0x1e3054,
      hemiGroundColor: 0x14161e,
      hemiIntensity: 0.26,
      fogColor: 0x0b1220,
      skyBgColor: 0x060b16,
      horizonSkirtColor: 0x08101c,
      fogDensityClear: 0.000032,
      exposure: 0.98,
      twilightBoost: 0.0,
      dayRatioFloor: 0.0,
      envZenith: [5, 10, 24],
      envMidSky: [12, 20, 42],
      envHorizon: [34, 42, 62],
      envHorizonGlow: [64, 52, 44],
      envGroundTop: [20, 22, 28],
      envGroundBot: [10, 12, 16],
      cloudTop: [0.16, 0.21, 0.32],
      cloudBase: [0.06, 0.09, 0.15],
      cloudRim: [0.34, 0.46, 0.68],
      envIntensityCar: 0.85
    }
  };

  const PRESET_ORDER = ['golden_hour', 'crisp_day', 'dusk', 'night'];

  const state = {
    initialized: false,
    preset: 'golden_hour',
    userLockedPreset: false,
    ctx: null,
    pmremGen: null,
    pmremRT: null,
    envCanvas: null,
    envTex: null,
    lastEnvKey: '',
    clouds: null,
    sunFlare: null,
    lastShadowMode: '',
    lastTimeHour: 13,
    frameCount: 0,
    lastShadowX: NaN,
    lastShadowY: NaN,
    lastShadowZ: NaN,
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

  // 1. Procedural 512x256 HDR-like Equirectangular Sky + Sun + Horizon + Earthy Ground Bounce + PMREM Bake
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

    // Subtle sunlit cumulus wisps in upper-horizon sky band for realistic car/aircraft reflections
    if (!fog && presetCfg.id !== 'night') {
      const wispAlpha = storm ? 0.14 : 0.24;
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

        // Wide warm atmospheric scattering halo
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

        // Tight specular sun disc hotspot for crisp metallic car/aircraft highlights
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

    const dir = sunDir || { x: -0.5, y: 0.4, z: -0.3 };
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const key = [
      presetCfg.id,
      Math.round((dir.x / len) * 20),
      Math.round((dir.y / len) * 20),
      Math.round((dir.z / len) * 20),
      weather || '0',
      rtOn ? 1 : 0
    ].join('|');

    if (key === state.lastEnvKey && (state.pmremRT || state.envTex)) {
      const activeEnv = state.pmremRT ? state.pmremRT.texture : state.envTex;
      if (scene.environment !== activeEnv) scene.environment = activeEnv;
      return activeEnv;
    }

    if (!paintProceduralEquirectSky(canvas, presetCfg, sunDir, weather, rtOn)) return null;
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
          scene.environment = nextRT.texture;
          return nextRT.texture;
        }
      } catch (_err) {
        // Clean fallback to equirectangular CanvasTexture in headless/low-mem WebGL
      }
    }

    scene.environment = state.envTex;
    return state.envTex;
  }

  // 2. Photorealistic Volumetric Sunlit Cumulus Cloud Banks (1,600m - 3,400m) via single-draw InstancedMesh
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

    // Soft multi-lobe cumulus puff alpha/heightmap canvas texture (256x256)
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
    const aLobe = new Float32Array(TOTAL * 2); // x = vertical lit bias [0..1], y = random opacity factor

    const banks = [];
    let idx = 0;
    for (let b = 0; b < BANK_COUNT; b++) {
      const bx = (rand() - 0.5) * SPAN;
      const bz = (rand() - 0.5) * SPAN;
      // Realistic MSFS 2024 cumulus deck between 1,600m and 3,400m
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

          // Volumetric top-to-bottom sunlit shading + golden-hour silver lining
          float verticalLit = clamp(vUv.y * 0.72 + vLobeLit * 0.42 - 0.08, 0.0, 1.0);
          vec3 viewDir = normalize(vWorldPos - uCamPos);
          float sunAlign = max(0.0, dot(viewDir, normalize(uSunDir)));
          float silverLining = pow(sunAlign, 4.5) * (1.0 - tex.a * 0.45) * 0.65 + pow(sunAlign, 18.0) * 0.35;

          vec3 col = mix(uBaseColor, uTopColor, smoothstep(0.12, 0.88, verticalLit));
          col += uRimColor * silverLining * (0.45 + 0.55 * verticalLit);

          // Aerial perspective blend into horizon haze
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
        uniforms.uOpacity.value = storm ? 0.86 : cloudsWeather ? 0.80 : fog ? 0.45 : presetCfg.id === 'night' ? 0.36 : 0.68;

        const stepDt = Math.min(0.1, Math.max(0, dt || 0.016));
        const cx = camPos.x;
        const cz = camPos.z;

        for (let b = 0; b < banks.length; b++) {
          const bank = banks[b];
          bank.bx += bank.driftSpeed * stepDt;
          bank.bz += bank.driftSpeed * 0.32 * stepDt;

          // Wrap seamlessly around player position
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

  // 3. Apply Photorealistic GTA 6 / MSFS 2024 Lighting, Tone Mapping, Aerial Fog & PMREM IBL
  function applyEnvironment(params) {
    if (!params) return null;
    const {
      THREE, renderer, scene, sunlight, ambient, sunDirection,
      atmosphericSky, seaRayUniforms, terrainHorizonUniforms, horizonSkirtMat,
      hour, weather, rtOn, materials
    } = params;

    // Infer preset from time-of-day only if the user hasn't manually locked a preset
    // and the time differs from the default 13:00 initial value
    if (!state.userLockedPreset && typeof hour === 'number' && isFinite(hour)) {
      if (hour < 5.5 || hour >= 19.25) {
        state.preset = 'night';
      } else if ((hour >= 5.5 && hour < 7.2) || (hour >= 17.0 && hour < 19.25)) {
        state.preset = 'dusk';
      } else if (Math.abs(hour - 13) > 0.05) {
        state.preset = (hour >= 15.2 || hour <= 8.8) ? 'golden_hour' : 'crisp_day';
      }
      // When hour === 13 (default initial load), keep rich late-afternoon 'golden_hour' default!
      state.lastTimeHour = hour;
    }

    const cfg = getPresetConfig(state.preset);
    const storm = weather === 'storm';
    const fog = weather === 'fog';
    const wet = weather === 'wet' || storm;
    const clouds = weather === 'clouds';
    const weatherStrength = storm ? 0.28 : fog ? 0.45 : wet ? 0.66 : clouds ? 0.88 : 1.0;

    // Compute sun direction from preset elevation & azimuth for rich golden-hour raking shadows
    const elevRad = (cfg.sunElevationDeg * Math.PI) / 180;
    const azRad = (cfg.sunAzimuthDeg * Math.PI) / 180;
    const dist = 920;
    const sx = Math.cos(elevRad) * Math.sin(azRad) * dist;
    const sy = Math.sin(elevRad) * dist;
    const sz = Math.cos(elevRad) * Math.cos(azRad) * dist;

    if (sunDirection) {
      if (cfg.id === 'night') {
        // Moon shadow direction overhead
        sunDirection.set(-380, 620, 260);
      } else {
        sunDirection.set(sx, Math.max(95, sy), sz);
      }
    }

    const dayRatio = cfg.id === 'night' ? 0.02 : cfg.id === 'dusk' ? 0.48 : cfg.id === 'golden_hour' ? 0.86 : 1.0;

    // ACES Filmic Tone Mapping & Adaptive Exposure
    if (renderer && THREE) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const weatherExpOffset = storm ? -0.06 : fog ? -0.04 : 0.0;
      renderer.toneMappingExposure = clamp(cfg.exposure + weatherExpOffset + (rtOn ? 0.0 : -0.04), 0.90, 1.18);
      if (renderer.shadowMap) {
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
    }

    // Warm Golden Key Sunlight + Balanced Cool Sky / Warm Earthy Ground HemisphereLight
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
      ambient.intensity = cfg.hemiIntensity * (storm ? 0.72 : fog ? 0.90 : 1.0) * (rtOn ? 1.0 : 0.92);
    }

    // Aerial-Perspective Fog & Sky Backdrop matching sun angle & weather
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

    // Sync Ocean Raytracing & Atmospheric Sky Uniforms so sky dome matches golden-hour sun & scattering!
    if (seaRayUniforms) {
      seaRayUniforms.dayRatio.value = dayRatio;
      if (sunDirection) seaRayUniforms.sunDir.value.copy(sunDirection).normalize();
    }
    if (atmosphericSky && atmosphericSky.uniforms) {
      if (sunDirection) atmosphericSky.uniforms.sun.value.copy(sunDirection).normalize();
      atmosphericSky.uniforms.daylight.value = dayRatio;
      atmosphericSky.uniforms.twilight.value = Math.max(atmosphericSky.uniforms.twilight.value || 0, cfg.twilightBoost);
    }

    // Tune PBR material envMapIntensity for metallic reflections without plastic glare
    if (materials) {
      if (materials.fuselage) materials.fuselage.envMapIntensity = rtOn ? 1.45 : 0.85;
      if (materials.trim) materials.trim.envMapIntensity = rtOn ? 1.38 : 0.82;
      if (materials.windowMat) materials.windowMat.envMapIntensity = rtOn ? 1.75 : 0.95;
      if (materials.asphalt) {
        materials.asphalt.envMapIntensity = wet && rtOn ? 1.35 : 0.55;
      }
      if (materials.concrete) {
        materials.concrete.envMapIntensity = wet && rtOn ? 1.20 : 0.48;
      }
    }

    // Bake & apply PMREM HDR-like Environment Map
    const envMap = bakeEnvironmentMap(THREE, renderer, scene, cfg, sunDirection, weather, rtOn);
    if (renderer && renderer.shadowMap && renderer.shadowMap.enabled) {
      renderer.shadowMap.needsUpdate = true;
    }
    return { dayRatio, envMap, preset: cfg.id };
  }

  // 2b. Lightweight Cinematic Golden-Hour Sun Disc & Anamorphic Lens Glow (1 Sprite, zero post-pass overhead)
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
      // Subtle horizontal anamorphic cinematic streak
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
      opacity: 0.78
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
    if (ctx && ctx.THREE && ctx.renderer && !ctx.renderer.instrumentOnly) {
      ctx.renderer.toneMapping = ctx.THREE.ACESFilmicToneMapping;
      ctx.renderer.toneMappingExposure = PRESETS[state.preset].exposure;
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

  // Per-frame update: adaptive FPS guard + smart shadow refresh + volumetric cumulus drift + altitude fog
  function update(frame) {
    if (!state.initialized || !frame) return;
    const {
      renderer, camera, sunlight, sunDirection, scene, flight, dt, weather,
      quality, hangarMode, overviewActive, geActive, viewerX, viewerY, viewerZ
    } = frame;

    const activeRenderer = renderer || (state.ctx && state.ctx.renderer) || null;
    const cfg = getPresetConfig(state.preset);
    state.frameCount++;

    // 0. Lightweight Adaptive FPS Guard (if rolling FPS < 28 for >= 2s, drop shadows to every 4th frame & halve clouds)
    const clampedDt = (typeof dt === 'number' && isFinite(dt) && dt > 0.001 && dt < 0.5) ? dt : 0.016;
    state.fpsAccum += clampedDt;
    state.fpsFrames++;
    if (state.fpsAccum >= 0.5) {
      state.rollingFps = state.fpsFrames / state.fpsAccum;
      if (state.rollingFps < 28) {
        state.lowFpsSeconds += state.fpsAccum;
        state.highFpsSeconds = 0;
        if (state.lowFpsSeconds >= 2.0) state.lowPerfMode = true;
      } else if (state.rollingFps >= 38) {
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

    // 1. Crisp shadow frustum following player car (tight 135m) or aircraft (420m) + zero-lag throttled shadow bake
    if (sunlight && sunDirection && camera && !hangarMode) {
      const modeKey = geActive ? 'ground' : 'flight';
      let forceShadowUpdate = false;
      if (state.lastShadowMode !== modeKey && sunlight.shadow && sunlight.shadow.camera) {
        const half = geActive ? 135 : 420;
        const sc = sunlight.shadow.camera;
        sc.left = -half;
        sc.right = half;
        sc.top = half;
        sc.bottom = -half;
        sc.near = 10;
        sc.far = geActive ? 1600 : 2100;
        sc.updateProjectionMatrix();
        sunlight.shadow.bias = geActive ? -0.00025 : -0.00018;
        sunlight.shadow.normalBias = geActive ? 0.045 : 0.08;
        state.lastShadowMode = modeKey;
        forceShadowUpdate = true;
      }

      if (geActive) {
        // Snap target to 1m grid near player vehicle/camera for rock-steady shadows
        const tx = Math.round(camera.position.x);
        const ty = Math.round(Math.max(0, camera.position.y - 4));
        const tz = Math.round(camera.position.z);
        sunlight.target.position.set(tx, ty, tz);
        sunlight.position.copy(sunlight.target.position).add(sunDirection);
      } else if (typeof viewerX === 'number' && typeof viewerZ === 'number') {
        sunlight.target.position.set(viewerX, viewerY || 0, viewerZ);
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
        if (forceShadowUpdate || movedSq > 12.25 || (state.frameCount % shadowCadence === 0)) {
          activeRenderer.shadowMap.needsUpdate = true;
          state.lastShadowX = cx;
          state.lastShadowY = cy;
          state.lastShadowZ = cz;
        }
      }
    } else if (activeRenderer && activeRenderer.shadowMap && activeRenderer.shadowMap.enabled && hangarMode) {
      if (state.frameCount % 2 === 0) activeRenderer.shadowMap.needsUpdate = true;
    }

    // 2. Altitude-adaptive aerial perspective fog density (clears gracefully at high cruise)
    if (scene && scene.fog && weather !== 'storm' && weather !== 'fog' && weather !== 'wet') {
      const alt = Math.max(0, (flight && !geActive ? flight.y : camera ? camera.position.y : 0) || 0);
      const tAlt = clamp((alt - 1800) / 6800, 0, 1);
      scene.fog.density = lerp(cfg.fogDensityClear, 0.0000052, tAlt);
    }

    // 3. Update volumetric cumulus cloud banks (1,600m - 3,400m) & golden-hour sun lens glow
    if (state.sunFlare && camera && sunDirection) {
      const showSun = !hangarMode && cfg.id !== 'night' && weather !== 'storm' && weather !== 'fog';
      state.sunFlare.sprite.visible = showSun;
      if (showSun) {
        const sl = Math.hypot(sunDirection.x, sunDirection.y, sunDirection.z) || 1;
        state.sunFlare.sprite.position.set(
          camera.position.x + (sunDirection.x / sl) * 26000,
          camera.position.y + (sunDirection.y / sl) * 26000,
          camera.position.z + (sunDirection.z / sl) * 26000
        );
        state.sunFlare.mat.opacity = weather === 'wet' ? 0.36 : cfg.id === 'dusk' ? 0.88 : 0.72;
      }
    }
    if (state.clouds && camera) {
      const showClouds = !hangarMode && !overviewActive && quality !== 'low';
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

  function getPreset() {
    return state.preset;
  }

  function cyclePreset() {
    const idx = PRESET_ORDER.indexOf(state.preset);
    const next = PRESET_ORDER[(idx + 1) % PRESET_ORDER.length];
    return setPreset(next);
  }

  function getActiveEnvMap() {
    return state.pmremRT ? state.pmremRT.texture : state.envTex;
  }

  function getPerformanceState() {
    return {
      rollingFps: Math.round(state.rollingFps),
      lowPerfMode: state.lowPerfMode,
      shadowCadence: state.lowPerfMode ? 4 : 2,
      cloudPuffs: state.clouds ? state.clouds.mesh.count : 0
    };
  }

  const api = {
    PRESETS,
    PRESET_ORDER,
    init,
    applyEnvironment,
    update,
    setPreset,
    getPreset,
    cyclePreset,
    getActiveEnvMap,
    getPerformanceState,
    paintProceduralEquirectSky
  };

  if (typeof root !== 'undefined' && root) {
    root.SkyboundGTA6Visuals = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
