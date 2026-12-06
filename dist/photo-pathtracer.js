'use strict';
/**
 * SKYBOUND AIR — Single-Player Photo Mode & Experimental CPU BVH Progressive Path-Traced Photo Mode
 * (`window.SkyboundPhotoMode`)
 * - Standard Raster Snapshot (strips private room/chat overlays, preserves OSM/ESA attribution)
 * - Genuine Experimental CPU BVH Monte Carlo Progressive Path Tracer (diffuse + glossy + shadow rays + sky dome)
 * - Clears accumulation immediately on camera/FOV/exposure change
 * - Instant cancel & local PNG download
 */
(function (root) {
  const ATTRIBUTION_TEXT = 'Skybound Air · Map/Landcover © OpenStreetMap / ESA WorldCover';

  // --- Minimal Real BVH & Ray-Box / Ray-Sphere Path Tracing Kernel ---
  function v3(x, y, z) { return [x, y, z]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function mulV(a, b) { return [a[0] * b[0], a[1] * b[1], a[2] * b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }
  function norm(a) {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  }

  function intersectAABB(ro, invRd, min, max, tMax) {
    let t0 = 0.001;
    let t1 = tMax;
    for (let i = 0; i < 3; i++) {
      let near = (min[i] - ro[i]) * invRd[i];
      let far = (max[i] - ro[i]) * invRd[i];
      if (near > far) { const tmp = near; near = far; far = tmp; }
      t0 = near > t0 ? near : t0;
      t1 = far < t1 ? far : t1;
      if (t0 > t1) return false;
    }
    return true;
  }

  function intersectBoxPrimitive(ro, rd, prim, tMax) {
    const invRd = [1 / (rd[0] || 1e-9), 1 / (rd[1] || 1e-9), 1 / (rd[2] || 1e-9)];
    let tmin = 0.001;
    let tmax = tMax;
    let hitAxis = -1;
    let hitSign = 1;
    for (let i = 0; i < 3; i++) {
      let t0 = (prim.min[i] - ro[i]) * invRd[i];
      let t1 = (prim.max[i] - ro[i]) * invRd[i];
      let s = -1;
      if (t0 > t1) { const tmp = t0; t0 = t1; t1 = tmp; s = 1; }
      if (t0 > tmin) { tmin = t0; hitAxis = i; hitSign = s; }
      if (t1 < tmax) tmax = t1;
      if (tmin > tmax) return null;
    }
    if (hitAxis < 0) return null;
    const n = [0, 0, 0];
    n[hitAxis] = hitSign;
    return { t: tmin, p: add(ro, mul(rd, tmin)), n, mat: prim.mat };
  }

  function intersectSpherePrimitive(ro, rd, prim, tMax) {
    const oc = sub(ro, prim.center);
    const b = dot(oc, rd);
    const c = dot(oc, oc) - prim.radius * prim.radius;
    const disc = b * b - c;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    let t = -b - s;
    if (t < 0.001 || t > tMax) {
      t = -b + s;
      if (t < 0.001 || t > tMax) return null;
    }
    const p = add(ro, mul(rd, t));
    const n = norm(sub(p, prim.center));
    return { t, p, n, mat: prim.mat };
  }

  function primitiveBounds(prim) {
    if (prim.type === 'sphere') {
      const r = prim.radius;
      return {
        min: [prim.center[0] - r, prim.center[1] - r, prim.center[2] - r],
        max: [prim.center[0] + r, prim.center[1] + r, prim.center[2] + r]
      };
    }
    return { min: prim.min, max: prim.max };
  }

  function buildBVH(prims) {
    const list = prims.map((p) => ({ prim: p, bounds: primitiveBounds(p) }));
    function recurse(items) {
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (const it of items) {
        for (let i = 0; i < 3; i++) {
          if (it.bounds.min[i] < min[i]) min[i] = it.bounds.min[i];
          if (it.bounds.max[i] > max[i]) max[i] = it.bounds.max[i];
        }
      }
      if (items.length <= 2) {
        return { min, max, leaf: true, prims: items.map((i) => i.prim) };
      }
      const ext = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
      const axis = ext[0] >= ext[1] && ext[0] >= ext[2] ? 0 : (ext[1] >= ext[2] ? 1 : 2);
      items.sort((a, b) => (a.bounds.min[axis] + a.bounds.max[axis]) - (b.bounds.min[axis] + b.bounds.max[axis]));
      const mid = items.length >> 1;
      return {
        min,
        max,
        leaf: false,
        left: recurse(items.slice(0, mid)),
        right: recurse(items.slice(mid))
      };
    }
    return list.length ? recurse(list) : null;
  }

  function intersectBVH(node, ro, rd, invRd, tMax) {
    if (!node || !intersectAABB(ro, invRd, node.min, node.max, tMax)) return null;
    if (node.leaf) {
      let closest = null;
      let bestT = tMax;
      for (const prim of node.prims) {
        const hit = prim.type === 'sphere'
          ? intersectSpherePrimitive(ro, rd, prim, bestT)
          : intersectBoxPrimitive(ro, rd, prim, bestT);
        if (hit && hit.t < bestT) {
          bestT = hit.t;
          closest = hit;
        }
      }
      return closest;
    }
    const hL = intersectBVH(node.left, ro, rd, invRd, tMax);
    const hR = intersectBVH(node.right, ro, rd, invRd, hL ? hL.t : tMax);
    return hR || hL;
  }

  function buildSubjectPrimitives(subjectType) {
    const floorMat = { albedo: [0.22, 0.25, 0.29], roughness: 0.55, metalness: 0.1 };
    const paintMat = subjectType === 'car'
      ? { albedo: [0.82, 0.22, 0.22], roughness: 0.22, metalness: 0.45 }
      : { albedo: [0.92, 0.94, 0.97], roughness: 0.30, metalness: 0.18 };
    const wingMat = { albedo: [0.76, 0.80, 0.85], roughness: 0.28, metalness: 0.65 };
    const glassMat = { albedo: [0.16, 0.28, 0.38], roughness: 0.08, metalness: 0.2 };
    const rubberMat = { albedo: [0.09, 0.10, 0.11], roughness: 0.88, metalness: 0.04 };
    const accentMat = { albedo: [0.94, 0.71, 0.34], roughness: 0.35, metalness: 0.25 };

    const prims = [
      // Runway / studio floor slab
      { type: 'box', min: [-40, -0.5, -40], max: [40, 0, 40], mat: floorMat },
      // Centerline marking strip
      { type: 'box', min: [-0.25, 0.001, -24], max: [0.25, 0.015, 24], mat: accentMat }
    ];

    if (subjectType === 'car') {
      prims.push(
        { type: 'box', min: [-0.95, 0.36, -2.25], max: [0.95, 0.92, 2.25], mat: paintMat },
        { type: 'box', min: [-0.78, 0.92, -1.05], max: [0.78, 1.38, 0.95], mat: glassMat },
        { type: 'box', min: [-0.90, 1.02, -2.18], max: [0.90, 1.08, -1.86], mat: rubberMat },
        { type: 'sphere', center: [-0.92, 0.35, 1.38], radius: 0.35, mat: rubberMat },
        { type: 'sphere', center: [0.92, 0.35, 1.38], radius: 0.35, mat: rubberMat },
        { type: 'sphere', center: [-0.92, 0.35, -1.38], radius: 0.35, mat: rubberMat },
        { type: 'sphere', center: [0.92, 0.35, -1.38], radius: 0.35, mat: rubberMat }
      );
    } else {
      // Civil airliner / trainer showcase proxy (fuselage, wings, tail, engines, landing gear)
      prims.push(
        { type: 'box', min: [-0.72, 1.12, -4.4], max: [0.72, 2.42, 4.4], mat: paintMat },
        { type: 'sphere', center: [0, 1.72, 4.4], radius: 0.68, mat: paintMat },
        { type: 'box', min: [-0.58, 1.85, 3.2], max: [0.58, 2.28, 4.25], mat: glassMat },
        { type: 'box', min: [-6.6, 1.48, -0.75], max: [6.6, 1.66, 0.95], mat: wingMat },
        { type: 'box', min: [-2.2, 2.1, -4.3], max: [2.2, 2.24, -3.3], mat: wingMat },
        { type: 'box', min: [-0.1, 2.35, -4.35], max: [0.1, 4.35, -3.05], mat: accentMat },
        { type: 'sphere', center: [-2.4, 1.15, 0.45], radius: 0.44, mat: wingMat },
        { type: 'sphere', center: [2.4, 1.15, 0.45], radius: 0.44, mat: wingMat },
        { type: 'sphere', center: [0, 0.34, 3.1], radius: 0.34, mat: rubberMat },
        { type: 'sphere', center: [-1.45, 0.42, -0.25], radius: 0.42, mat: rubberMat },
        { type: 'sphere', center: [1.45, 0.42, -0.25], radius: 0.42, mat: rubberMat }
      );
    }
    return prims;
  }

  function skyRadiance(rd, sunDir) {
    const t = Math.max(0, Math.min(1, rd[1] * 0.5 + 0.5));
    const horizon = [0.85, 0.72, 0.58];
    const zenith = [0.18, 0.40, 0.74];
    const base = [
      horizon[0] * (1 - t) + zenith[0] * t,
      horizon[1] * (1 - t) + zenith[1] * t,
      horizon[2] * (1 - t) + zenith[2] * t
    ];
    const sunDot = Math.max(0, dot(rd, sunDir));
    const sunGlow = Math.pow(sunDot, 28) * 1.8 + Math.pow(sunDot, 240) * 10.0;
    return [base[0] + sunGlow * 1.0, base[1] + sunGlow * 0.88, base[2] + sunGlow * 0.68];
  }

  function randHemisphere(n, rng) {
    const u1 = rng();
    const u2 = rng();
    const r = Math.sqrt(u1);
    const phi = 2 * Math.PI * u2;
    const x = r * Math.cos(phi);
    const y = r * Math.sin(phi);
    const z = Math.sqrt(Math.max(0, 1 - u1));
    const up = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const t = norm(cross(up, n));
    const b = cross(n, t);
    return norm(add(add(mul(t, x), mul(b, y)), mul(n, z)));
  }

  function traceRay(bvh, ro, rd, sunDir, rng, maxDepth = 3) {
    let throughput = [1, 1, 1];
    let radiance = [0, 0, 0];
    let curRo = ro;
    let curRd = rd;

    for (let depth = 0; depth < maxDepth; depth++) {
      const invRd = [1 / (curRd[0] || 1e-9), 1 / (curRd[1] || 1e-9), 1 / (curRd[2] || 1e-9)];
      const hit = intersectBVH(bvh, curRo, curRd, invRd, 1e4);
      if (!hit) {
        const sky = skyRadiance(curRd, sunDir);
        radiance = add(radiance, mulV(throughput, sky));
        break;
      }

      const n = hit.n;
      const p = add(hit.p, mul(n, 0.002));
      const mat = hit.mat;

      // Direct sun shadow ray (NEE)
      const ndotl = Math.max(0, dot(n, sunDir));
      if (ndotl > 0) {
        const sInv = [1 / (sunDir[0] || 1e-9), 1 / (sunDir[1] || 1e-9), 1 / (sunDir[2] || 1e-9)];
        const occluded = intersectBVH(bvh, p, sunDir, sInv, 80);
        if (!occluded) {
          const direct = mul(mulV(mat.albedo, [2.6, 2.25, 1.85]), ndotl * 0.42);
          radiance = add(radiance, mulV(throughput, direct));
        }
      }

      // Bounce: mix specular reflection & diffuse cosine hemisphere
      const isSpec = rng() < (0.15 + mat.metalness * 0.65);
      if (isSpec) {
        const d = dot(curRd, n);
        const refl = sub(curRd, mul(n, 2 * d));
        const jitter = randHemisphere(n, rng);
        const rough = mat.roughness * mat.roughness;
        curRd = norm(add(mul(refl, 1 - rough), mul(jitter, rough)));
        const specCol = [
          0.95 * (1 - mat.metalness) + mat.albedo[0] * mat.metalness,
          0.95 * (1 - mat.metalness) + mat.albedo[1] * mat.metalness,
          0.95 * (1 - mat.metalness) + mat.albedo[2] * mat.metalness
        ];
        throughput = mulV(throughput, specCol);
      } else {
        curRd = randHemisphere(n, rng);
        throughput = mulV(throughput, mat.albedo);
      }
      curRo = p;
    }
    return radiance;
  }

  function acesToneMap(v) {
    const a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
    return Math.max(0, Math.min(1, (v * (a * v + b)) / (v * (c * v + d) + e)));
  }

  // --- Photo Mode UI & Progressive Controller ---
  const state = {
    open: false,
    mode: 'raster', // 'raster' | 'pathtrace'
    subject: 'aircraft',
    yaw: 0.72,
    pitch: 0.22,
    fov: 42,
    exposure: 1.05,
    spp: 0,
    targetSpp: 24,
    width: 360,
    height: 202,
    accumBuf: null,
    bvh: null,
    rafId: 0,
    runningPT: false,
    seed: 1337
  };

  function nextRand() {
    state.seed = (state.seed * 1664525 + 1013904223) >>> 0;
    return state.seed / 4294967296;
  }

  function resetAccumulation() {
    state.spp = 0;
    if (state.accumBuf) state.accumBuf.fill(0);
  }

  function stopPathTrace() {
    state.runningPT = false;
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    syncStatus();
  }

  function renderRasterSnapshot() {
    const canvas = document.getElementById('pmCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = 960;
    canvas.height = 540;
    ctx.fillStyle = '#0B1422';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const mainCanvas = document.querySelector('canvas.world') || document.querySelector('canvas');
    if (mainCanvas && mainCanvas.width > 0 && mainCanvas.height > 0) {
      try {
        ctx.drawImage(mainCanvas, 0, 0, canvas.width, canvas.height);
      } catch (_) {}
    }
    stampAttribution(ctx, canvas.width, canvas.height, '標準光柵拍照（已自動移除私人房間／聊天室資訊）');
  }

  function stampAttribution(ctx, w, h, modeTag) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 14, 24, 0.72)';
    ctx.fillRect(0, h - 28, w, 28);
    ctx.fillStyle = '#EDF3FA';
    ctx.font = '12px "Noto Sans TC", system-ui, sans-serif';
    ctx.fillText(ATTRIBUTION_TEXT, 12, h - 10);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#73CCF2';
    ctx.fillText(modeTag, w - 12, h - 10);
    ctx.restore();
  }

  function renderProgressivePass() {
    if (!state.bvh) return;
    const w = state.width;
    const h = state.height;
    if (!state.accumBuf || state.accumBuf.length !== w * h * 3) {
      state.accumBuf = new Float32Array(w * h * 3);
    }

    const dist = state.subject === 'car' ? 6.6 : 11.5;
    const targetY = state.subject === 'car' ? 0.75 : 1.75;
    const camPos = [
      Math.sin(state.yaw) * Math.cos(state.pitch) * dist,
      targetY + Math.sin(state.pitch) * dist,
      Math.cos(state.yaw) * Math.cos(state.pitch) * dist
    ];
    const forward = norm(sub([0, targetY, 0], camPos));
    const right = norm(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    const fovScale = Math.tan((state.fov * Math.PI) / 360);
    const aspect = w / h;
    const sunDir = norm([0.55, 0.36, 0.75]);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = ((x + nextRand()) / w * 2 - 1) * aspect * fovScale;
        const v = (1 - (y + nextRand()) / h * 2) * fovScale;
        const rd = norm(add(add(forward, mul(right, u)), mul(up, v)));
        const col = traceRay(state.bvh, camPos, rd, sunDir, nextRand, 3);
        const idx = (y * w + x) * 3;
        state.accumBuf[idx] += col[0];
        state.accumBuf[idx + 1] += col[1];
        state.accumBuf[idx + 2] += col[2];
      }
    }
    state.spp += 1;

    const canvas = document.getElementById('pmCanvas');
    if (canvas) {
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      const img = ctx.createImageData(w, h);
      const invSpp = state.exposure / Math.max(1, state.spp);
      for (let i = 0, p = 0; i < w * h; i++, p += 4) {
        const r = acesToneMap(state.accumBuf[i * 3] * invSpp);
        const g = acesToneMap(state.accumBuf[i * 3 + 1] * invSpp);
        const b = acesToneMap(state.accumBuf[i * 3 + 2] * invSpp);
        img.data[p] = Math.round(Math.pow(r, 1 / 2.2) * 255);
        img.data[p + 1] = Math.round(Math.pow(g, 1 / 2.2) * 255);
        img.data[p + 2] = Math.round(Math.pow(b, 1 / 2.2) * 255);
        img.data[p + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      stampAttribution(ctx, w, h, `實驗性 CPU BVH 路徑追蹤 · ${state.spp}/${state.targetSpp} spp`);
    }
  }

  function startPathTrace() {
    stopPathTrace();
    state.mode = 'pathtrace';
    state.bvh = buildBVH(buildSubjectPrimitives(state.subject));
    resetAccumulation();
    state.runningPT = true;
    syncStatus();

    const step = () => {
      if (!state.open || !state.runningPT) return;
      renderProgressivePass();
      syncStatus();
      if (state.spp < state.targetSpp) {
        state.rafId = requestAnimationFrame(step);
      } else {
        state.runningPT = false;
        syncStatus();
      }
    };
    state.rafId = requestAnimationFrame(step);
  }

  function syncStatus() {
    const el = document.getElementById('pmStatus');
    if (!el) return;
    if (state.mode === 'pathtrace') {
      el.textContent = state.runningPT
        ? `實驗性路徑追蹤計算中：${state.spp} / ${state.targetSpp} spp（調整視角將重設累積）`
        : `實驗性路徑追蹤完成：${state.spp} / ${state.targetSpp} spp（可下載 PNG 或微調鏡頭）`;
    } else {
      el.textContent = '標準即時光柵截圖模式（非光追，已去除私人房間與聊天覆蓋層）';
    }
  }

  function downloadPng() {
    const canvas = document.getElementById('pmCanvas');
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `skybound-photo-${state.mode}-${Date.now()}.png`;
    a.click();
  }

  function ensureModal() {
    if (typeof document === 'undefined') return null;
    let el = document.getElementById('skyboundPhotoModeModal');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'skyboundPhotoModeModal';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.style.cssText = 'position:fixed;inset:0;z-index:9600;display:flex;align-items:center;justify-content:center;background:rgba(5,10,18,0.88);backdrop-filter:blur(12px);color:#EDF3FA;font-family:"Noto Sans TC",system-ui,sans-serif;';
    el.innerHTML = `
      <div style="width:min(980px,95vw);background:#080E18;border:1px solid #263549;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;">
        <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;background:#101B2B;border-bottom:1px solid #263549;gap:8px;flex-wrap:wrap;">
          <div>
            <strong style="font-size:15.5px;">相片模式 / 實驗性路徑追蹤拍照模式</strong>
            <div id="pmStatus" style="font-size:12px;color:#9BACBF;margin-top:2px;"></div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="pmModeRasterBtn" style="min-height:34px;padding:0 12px;border-radius:8px;border:1px solid #263549;background:#142236;color:#EDF3FA;cursor:pointer;">即時光柵截圖</button>
            <button type="button" id="pmModePTBtn" style="min-height:34px;padding:0 12px;border-radius:8px;border:1px solid #73CCF2;background:rgba(115,204,242,0.16);color:#EDF3FA;cursor:pointer;">實驗性路徑追蹤拍照</button>
            <button type="button" id="pmCancelPTBtn" style="min-height:34px;padding:0 12px;border-radius:8px;border:1px solid #EF5350;background:rgba(239,83,80,0.16);color:#FCA5A5;cursor:pointer;">取消渲染</button>
            <button type="button" id="pmDownloadBtn" style="min-height:34px;padding:0 14px;border-radius:8px;border:1px solid #F2B658;background:#F2B658;color:#080E18;font-weight:700;cursor:pointer;">下載 PNG</button>
            <button type="button" id="pmCloseBtn" style="min-height:34px;padding:0 12px;border-radius:8px;border:1px solid #263549;background:#142236;color:#EDF3FA;cursor:pointer;">關閉</button>
          </div>
        </div>
        <div style="background:#050A12;display:flex;align-items:center;justify-content:center;padding:12px;">
          <canvas id="pmCanvas" style="max-width:100%;max-height:56vh;border-radius:10px;border:1px solid #263549;image-rendering:auto;"></canvas>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 16px;background:#101B2B;border-top:1px solid #263549;flex-wrap:wrap;font-size:12.5px;">
          <label>機位水平角 <input type="range" id="pmYaw" min="-3.14" max="3.14" step="0.06" value="0.72"></label>
          <label>機位仰角 <input type="range" id="pmPitch" min="0.08" max="0.95" step="0.04" value="0.22"></label>
          <label>鏡頭焦距 FOV <input type="range" id="pmFov" min="26" max="65" step="1" value="42"></label>
          <label>曝光 <input type="range" id="pmExposure" min="0.7" max="1.6" step="0.05" value="1.05"></label>
          <label>主體
            <select id="pmSubject" style="background:#080E18;color:#EDF3FA;border:1px solid #263549;border-radius:6px;padding:3px 6px;">
              <option value="aircraft">民航機體（停機坪）</option>
              <option value="car">跑車主體（試車道）</option>
            </select>
          </label>
        </div>
      </div>`;
    document.body.appendChild(el);

    document.getElementById('pmCloseBtn')?.addEventListener('click', close);
    document.getElementById('pmCancelPTBtn')?.addEventListener('click', stopPathTrace);
    document.getElementById('pmDownloadBtn')?.addEventListener('click', downloadPng);
    document.getElementById('pmModeRasterBtn')?.addEventListener('click', () => {
      stopPathTrace();
      state.mode = 'raster';
      renderRasterSnapshot();
      syncStatus();
    });
    document.getElementById('pmModePTBtn')?.addEventListener('click', startPathTrace);

    const onCamAdjust = () => {
      state.yaw = Number(document.getElementById('pmYaw')?.value || 0.72);
      state.pitch = Number(document.getElementById('pmPitch')?.value || 0.22);
      state.fov = Number(document.getElementById('pmFov')?.value || 42);
      state.exposure = Number(document.getElementById('pmExposure')?.value || 1.05);
      state.subject = document.getElementById('pmSubject')?.value || 'aircraft';
      if (state.mode === 'pathtrace') {
        startPathTrace(); // Clears accumulation automatically on camera move
      }
    };
    ['pmYaw', 'pmPitch', 'pmFov', 'pmExposure', 'pmSubject'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', onCamAdjust);
    });
    return el;
  }

  function open(opts = {}) {
    const el = ensureModal();
    if (!el) return false;
    state.open = true;
    const isGround = root.SkyboundGroundExplorer?.getMode?.() === 'drive';
    state.subject = opts.subject || (isGround ? 'car' : 'aircraft');
    const subSel = document.getElementById('pmSubject');
    if (subSel) subSel.value = state.subject;
    el.hidden = false;
    if (opts.mode === 'pathtrace') {
      startPathTrace();
    } else {
      state.mode = 'raster';
      renderRasterSnapshot();
      syncStatus();
    }
    return true;
  }

  function close() {
    stopPathTrace();
    state.open = false;
    const el = document.getElementById('skyboundPhotoModeModal');
    if (el) el.hidden = true;
  }

  const api = {
    open,
    close,
    startPathTrace,
    stopPathTrace,
    resetAccumulation,
    isOpen: () => state.open,
    isBlockingMainLoop: () => state.open,
    getState: () => ({
      open: state.open,
      mode: state.mode,
      spp: state.spp,
      targetSpp: state.targetSpp,
      runningPT: state.runningPT,
      subject: state.subject
    }),
    // Pure testable path-tracing kernel exports
    buildBVH,
    buildSubjectPrimitives,
    intersectAABB,
    intersectBVH,
    traceRay
  };

  root.SkyboundPhotoMode = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
