'use strict';
/**
 * SKYBOUND AIR — 桃園大園封閉試車場 (`dayuan_proving_ground`)
 * Independent closed-loop proving ground with 3D asphalt track, kerbs, start/finish gantry,
 * 4 sequential checkpoints, fixed-timestep lap timing, persistent Personal Best (PB),
 * retry without deleting PB, and lap settlement card.
 */
(function (root) {
  const PB_STORAGE_KEY = 'skybound.provingGround.pb.v1';

  const TRACK_CONFIG = Object.freeze({
    id: 'dayuan_proving_ground',
    name: '桃園大園封閉試車場',
    lat: 25.0715,
    lon: 121.2015,
    trackWidthM: 14.5,
    // Closed loop waypoints in local meters relative to track origin (x: East, z: South)
    waypoints: Object.freeze([
      { x: 0, z: 0 },
      { x: 0, z: -180 },
      { x: 55, z: -265 },
      { x: 165, z: -290 },
      { x: 255, z: -230 },
      { x: 275, z: -120 },
      { x: 220, z: -30 },
      { x: 245, z: 80 },
      { x: 185, z: 165 },
      { x: 75, z: 170 },
      { x: 10, z: 105 }
    ]),
    checkpoints: Object.freeze([
      { index: 0, label: '起終點龍門', x: 0, z: -20, radiusM: 18 },
      { index: 1, label: 'CP1 北彎煞車區', x: 110, z: -278, radiusM: 22 },
      { index: 2, label: 'CP2 東側連續彎', x: 252, z: -75, radiusM: 22 },
      { index: 3, label: 'CP3 南迴轉彎道', x: 130, z: 168, radiusM: 22 }
    ])
  });

  function readPB(storage) {
    const st = storage || (typeof root !== 'undefined' ? root.localStorage : null);
    if (!st) return null;
    try {
      const raw = typeof st.getItem === 'function' ? st.getItem(PB_STORAGE_KEY) : st[PB_STORAGE_KEY];
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Number.isFinite(parsed?.bestMs) ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function writePB(record, storage) {
    const st = storage || (typeof root !== 'undefined' ? root.localStorage : null);
    if (!st || !record) return;
    try {
      const raw = JSON.stringify(record);
      if (typeof st.setItem === 'function') st.setItem(PB_STORAGE_KEY, raw);
      else st[PB_STORAGE_KEY] = raw;
    } catch (_) {}
  }

  function createTracker(options = {}) {
    const storage = options.storage || null;
    const saved = readPB(storage);
    return {
      active: true,
      originX: Number(options.originX || 0),
      originZ: Number(options.originZ || 0),
      carId: options.carId || 'gt3rs',
      lapRunning: false,
      currentLapMs: 0,
      nextCheckpoint: 1,
      checkpointsPassed: 0,
      splitTimesMs: [],
      lapsCompleted: 0,
      lastLapMs: null,
      bestMs: saved ? saved.bestMs : null,
      bestCarId: saved ? saved.carId : null,
      isNewPB: false,
      storage
    };
  }

  function stepTracker(tracker, worldX, worldZ, dtSec) {
    if (!tracker || !tracker.active) return { event: null };
    const lx = worldX - tracker.originX;
    const lz = worldZ - tracker.originZ;
    const dtMs = Math.max(0, Number(dtSec) || 0) * 1000;

    if (tracker.lapRunning) {
      tracker.currentLapMs += dtMs;
    }

    // Start line crossing starts timer if not running
    const startCp = TRACK_CONFIG.checkpoints[0];
    const distStart = Math.hypot(lx - startCp.x, lz - startCp.z);
    if (!tracker.lapRunning && distStart <= startCp.radiusM) {
      tracker.lapRunning = true;
      tracker.currentLapMs = 0;
      tracker.nextCheckpoint = 1;
      tracker.checkpointsPassed = 0;
      tracker.splitTimesMs = [];
      tracker.isNewPB = false;
      return { event: 'lap_started', checkpoint: 0 };
    }

    if (!tracker.lapRunning) return { event: null };

    // Sequential intermediate checkpoints CP1 -> CP2 -> CP3
    if (tracker.nextCheckpoint < TRACK_CONFIG.checkpoints.length) {
      const cp = TRACK_CONFIG.checkpoints[tracker.nextCheckpoint];
      const dist = Math.hypot(lx - cp.x, lz - cp.z);
      if (dist <= cp.radiusM) {
        const passedIdx = tracker.nextCheckpoint;
        tracker.checkpointsPassed += 1;
        tracker.splitTimesMs.push(Math.round(tracker.currentLapMs));
        tracker.nextCheckpoint += 1;
        return { event: 'checkpoint', checkpoint: passedIdx, elapsedMs: Math.round(tracker.currentLapMs) };
      }
      return { event: null };
    }

    // All 3 intermediate checkpoints passed -> crossing start/finish finishes the lap!
    if (distStart <= startCp.radiusM && tracker.currentLapMs >= 1500) {
      const finishedMs = Math.round(tracker.currentLapMs);
      tracker.lastLapMs = finishedMs;
      tracker.lapsCompleted += 1;
      const isNewPB = tracker.bestMs === null || finishedMs < tracker.bestMs;
      tracker.isNewPB = isNewPB;
      if (isNewPB) {
        tracker.bestMs = finishedMs;
        tracker.bestCarId = tracker.carId;
        writePB({ bestMs: finishedMs, carId: tracker.carId, updatedAt: Date.now() }, tracker.storage);
      }
      // Prepare next flying lap
      tracker.currentLapMs = 0;
      tracker.nextCheckpoint = 1;
      tracker.checkpointsPassed = 0;
      tracker.splitTimesMs = [];
      return {
        event: 'lap_finished',
        lapMs: finishedMs,
        bestMs: tracker.bestMs,
        isNewPB
      };
    }

    return { event: null };
  }

  function resetRunPreservingPB(tracker) {
    if (!tracker) return;
    tracker.lapRunning = false;
    tracker.currentLapMs = 0;
    tracker.nextCheckpoint = 1;
    tracker.checkpointsPassed = 0;
    tracker.splitTimesMs = [];
    tracker.isNewPB = false;
  }

  // Runtime singleton state for 3D scene & HUD
  const runtime = {
    tracker: null,
    meshGroup: null,
    scene: null,
    hudEl: null,
    settlementEl: null,
    segments: [],
    onRetryCallback: null,
    onExitCallback: null
  };

  function sampleSurface(worldX, worldZ) {
    if (!runtime.tracker || !runtime.tracker.active || !runtime.segments.length) return null;
    const halfW = TRACK_CONFIG.trackWidthM * 0.5 + 1.4;
    let best = null;
    let bestDistSq = Infinity;
    for (const seg of runtime.segments) {
      const vx = seg.bx - seg.ax;
      const vz = seg.bz - seg.az;
      const lenSq = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((worldX - seg.ax) * vx + (worldZ - seg.az) * vz) / lenSq));
      const px = seg.ax + vx * t;
      const pz = seg.az + vz * t;
      const dx = worldX - px;
      const dz = worldZ - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq <= halfW * halfW && dSq < bestDistSq) {
        bestDistSq = dSq;
        best = {
          onRoad: true,
          deckY: seg.topY,
          lateral: Math.sqrt(dSq),
          halfW: TRACK_CONFIG.trackWidthM * 0.5,
          surfaceType: 'asphalt',
          gripMul: 1.06,
          roadName: TRACK_CONFIG.name
        };
      }
    }
    return best;
  }

  function formatMs(ms) {
    if (!Number.isFinite(ms)) return '--:--.--';
    const totalSec = ms / 1000;
    const mins = Math.floor(totalSec / 60);
    const secs = (totalSec % 60).toFixed(2).padStart(5, '0');
    return `${String(mins).padStart(2, '0')}:${secs}`;
  }

  function mountTrack3D(THREE, scene, originX, originY, originZ, sampleGroundFn) {
    unmountTrack3D();
    if (!THREE || !scene) return null;

    const group = new THREE.Group();
    group.name = 'DayuanProvingGround3D';
    group.userData = { isRoadSurface: true };

    // Crisp textured asphalt canvas with subtle grain and centerline/edge lines
    let asphaltMap = null;
    try {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const ctx2d = c.getContext('2d');
      ctx2d.fillStyle = '#262d36';
      ctx2d.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1800; i++) {
        const g = 34 + ((i * 37) % 24);
        ctx2d.fillStyle = `rgb(${g},${g + 3},${g + 7})`;
        ctx2d.fillRect((i * 73) % 256, (i * 139) % 256, 2, 2);
      }
      // Crisp white shoulder lines + dashed yellow centerline
      ctx2d.fillStyle = '#e5edf7';
      ctx2d.fillRect(10, 0, 6, 256);
      ctx2d.fillRect(240, 0, 6, 256);
      ctx2d.fillStyle = '#f2b658';
      ctx2d.fillRect(125, 18, 6, 92);
      ctx2d.fillRect(125, 146, 6, 92);
      asphaltMap = new THREE.CanvasTexture(c);
      asphaltMap.wrapS = THREE.RepeatWrapping;
      asphaltMap.wrapT = THREE.RepeatWrapping;
      asphaltMap.repeat.set(1, 10);
      if (THREE.SRGBColorSpace) asphaltMap.colorSpace = THREE.SRGBColorSpace;
    } catch (_) {}

    const asphaltMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asphaltMap,
      roughness: 0.72,
      metalness: 0.06
    });
    const kerbRed = new THREE.MeshStandardMaterial({ color: 0xd33b3b, roughness: 0.72, metalness: 0.05 });
    const kerbWhite = new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.72, metalness: 0.05 });
    const gantryMat = new THREE.MeshStandardMaterial({ color: 0x1c2c3e, roughness: 0.45, metalness: 0.55 });
    const bannerMat = new THREE.MeshBasicMaterial({ color: 0x73ccf2 });

    const pts = TRACK_CONFIG.waypoints;
    const width = TRACK_CONFIG.trackWidthM;
    const deckThickness = 0.36;
    runtime.segments = [];

    // Compute a safe uniform elevated slab baseline >= max terrain height around the loop so track never clips terrain
    let maxLoopGround = originY;
    if (typeof sampleGroundFn === 'function') {
      for (const p of pts) {
        const gy = sampleGroundFn(originX + p.x, originZ + p.z);
        if (Number.isFinite(gy) && gy > maxLoopGround) maxLoopGround = gy;
      }
    }
    const trackTopY = maxLoopGround + 0.32;

    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const ax = originX + a.x;
      const az = originZ + a.z;
      const bx = originX + b.x;
      const bz = originZ + b.z;
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz) + 3.2;
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const angle = Math.atan2(dx, dz);

      const seg = new THREE.Mesh(new THREE.BoxGeometry(width, deckThickness, len), asphaltMat);
      seg.position.set(mx, trackTopY - deckThickness * 0.5, mz);
      seg.rotation.y = angle;
      seg.receiveShadow = true;
      seg.userData = { isRoadSurface: true };
      group.add(seg);

      runtime.segments.push({ ax, az, bx, bz, topY: trackTopY });

      // Corner kerbs along both shoulders
      const kerbLen = Math.min(28, len * 0.45);
      for (const side of [-1, 1]) {
        const perpX = Math.cos(angle) * (width * 0.5 + 0.45) * side;
        const perpZ = -Math.sin(angle) * (width * 0.5 + 0.45) * side;
        const kerb = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.22, kerbLen),
          (i + (side > 0 ? 1 : 0)) % 2 === 0 ? kerbRed : kerbWhite
        );
        kerb.position.set(mx + perpX, trackTopY - 0.04, mz + perpZ);
        kerb.rotation.y = angle;
        group.add(kerb);
      }
    }

    // Start/Finish Gantry at checkpoint 0
    const startCp = TRACK_CONFIG.checkpoints[0];
    for (const sx of [-width * 0.56, width * 0.56]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7.5, 0.8), gantryMat);
      pillar.position.set(originX + startCp.x + sx, trackTopY + 3.75, originZ + startCp.z);
      group.add(pillar);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 2.4, 1.3, 0.9), gantryMat);
    crossBeam.position.set(originX + startCp.x, trackTopY + 7.2, originZ + startCp.z);
    group.add(crossBeam);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(width + 1.6, 0.35, 0.96), bannerMat);
    strip.position.set(originX + startCp.x, trackTopY + 7.2, originZ + startCp.z);
    group.add(strip);

    // Checkpoint pylons (CP1..CP3)
    const cpMat = new THREE.MeshBasicMaterial({ color: 0xf2b658 });
    for (let i = 1; i < TRACK_CONFIG.checkpoints.length; i++) {
      const cp = TRACK_CONFIG.checkpoints[i];
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 5.2, 10), cpMat);
      pylon.position.set(originX + cp.x + 8.5, trackTopY + 2.6, originZ + cp.z);
      group.add(pylon);
    }

    scene.add(group);
    runtime.meshGroup = group;
    runtime.scene = scene;
    return group;
  }

  function unmountTrack3D() {
    if (runtime.meshGroup && runtime.scene) {
      try { runtime.scene.remove(runtime.meshGroup); } catch (_) {}
    }
    runtime.meshGroup = null;
    runtime.scene = null;
    runtime.segments = [];
    if (runtime.hudEl) runtime.hudEl.hidden = true;
    if (runtime.settlementEl) runtime.settlementEl.hidden = true;
  }

  function ensureHud() {
    if (typeof document === 'undefined') return null;
    if (!runtime.hudEl) {
      const el = document.createElement('div');
      el.id = 'skyboundProvingHud';
      el.style.cssText = 'position:fixed;top:64px;right:16px;z-index:8200;background:rgba(8,14,24,0.88);border:1px solid #263549;border-radius:12px;padding:10px 14px;color:#EDF3FA;font-family:"Noto Sans TC",system-ui,sans-serif;font-size:12.5px;min-width:210px;font-variant-numeric:tabular-nums;box-shadow:0 10px 28px rgba(0,0,0,0.45);';
      document.body.appendChild(el);
      runtime.hudEl = el;
    }
    return runtime.hudEl;
  }

  function showSettlement(result) {
    if (typeof document === 'undefined') return;
    if (!runtime.settlementEl) {
      const el = document.createElement('div');
      el.id = 'skyboundProvingSettlement';
      el.style.cssText = 'position:fixed;inset:0;z-index:9200;display:flex;align-items:center;justify-content:center;background:rgba(5,10,18,0.75);backdrop-filter:blur(8px);';
      document.body.appendChild(el);
      runtime.settlementEl = el;
    }
    runtime.settlementEl.hidden = false;
    runtime.settlementEl.innerHTML = `
      <div style="width:min(420px,92vw);background:#101B2B;border:1px solid #263549;border-radius:16px;padding:20px;color:#EDF3FA;font-family:'Noto Sans TC',system-ui,sans-serif;display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:17px;">桃園大園封閉試車場 · 單圈結算</strong>
          ${result.isNewPB ? '<span style="background:rgba(83,208,142,0.18);color:#53D08E;border:1px solid #53D08E;border-radius:999px;padding:2px 9px;font-size:11.5px;font-weight:700;">新最佳紀錄</span>' : ''}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div style="background:#080E18;border:1px solid #263549;border-radius:10px;padding:10px;">
            <span style="display:block;font-size:11px;color:#9BACBF;">本圈成績</span>
            <strong style="font-size:20px;font-variant-numeric:tabular-nums;">${formatMs(result.lapMs)}</strong>
          </div>
          <div style="background:#080E18;border:1px solid #263549;border-radius:10px;padding:10px;">
            <span style="display:block;font-size:11px;color:#9BACBF;">個人最佳 (PB)</span>
            <strong style="font-size:20px;color:#F2B658;font-variant-numeric:tabular-nums;">${formatMs(result.bestMs)}</strong>
          </div>
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button type="button" id="pgRetryBtn" style="min-height:38px;padding:0 16px;border-radius:8px;border:1px solid #F2B658;background:#F2B658;color:#080E18;font-weight:700;cursor:pointer;">再跑一圈（保留 PB）</button>
          <button type="button" id="pgCloseBtn" style="min-height:38px;padding:0 14px;border-radius:8px;border:1px solid #263549;background:#162436;color:#EDF3FA;cursor:pointer;">繼續試駕</button>
        </div>
      </div>`;
    document.getElementById('pgRetryBtn')?.addEventListener('click', () => {
      runtime.settlementEl.hidden = true;
      retry();
    });
    document.getElementById('pgCloseBtn')?.addEventListener('click', () => {
      runtime.settlementEl.hidden = true;
    });
  }

  function renderHud() {
    const t = runtime.tracker;
    if (!t || !t.active) return;
    const el = ensureHud();
    if (!el) return;
    el.hidden = false;
    const cpTotal = TRACK_CONFIG.checkpoints.length - 1;
    el.innerHTML = `
      <div style="font-weight:700;color:#73CCF2;margin-bottom:4px;">桃園大園封閉試車場</div>
      <div style="display:flex;justify-content:space-between;"><span>本圈計時</span><strong>${formatMs(t.currentLapMs)}</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>檢查點</span><strong>${t.checkpointsPassed} / ${cpTotal}</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>個人最佳</span><strong style="color:#F2B658;">${formatMs(t.bestMs)}</strong></div>
      <div style="margin-top:6px;display:flex;gap:6px;">
        <button type="button" id="pgHudRetryBtn" style="flex:1;padding:4px 8px;border-radius:6px;border:1px solid #263549;background:#142236;color:#EDF3FA;font-size:11.5px;cursor:pointer;">重試本圈</button>
      </div>`;
    document.getElementById('pgHudRetryBtn')?.addEventListener('click', retry);
  }

  function startSession(opts = {}) {
    runtime.onRetryCallback = typeof opts.onRetry === 'function' ? opts.onRetry : null;
    runtime.onExitCallback = typeof opts.onExit === 'function' ? opts.onExit : null;
    runtime.tracker = createTracker({
      originX: opts.originX || 0,
      originZ: opts.originZ || 0,
      carId: opts.carId || 'gt3rs'
    });
    if (opts.THREE && opts.scene) {
      mountTrack3D(opts.THREE, opts.scene, opts.originX || 0, opts.originY || 0, opts.originZ || 0, opts.sampleGround);
    }
    renderHud();
    return runtime.tracker;
  }

  function update(worldX, worldZ, dtSec) {
    if (!runtime.tracker || !runtime.tracker.active) return null;
    const res = stepTracker(runtime.tracker, worldX, worldZ, dtSec);
    renderHud();
    if (res.event === 'lap_finished') {
      showSettlement(res);
    }
    return res;
  }

  function retry() {
    if (runtime.tracker) {
      resetRunPreservingPB(runtime.tracker);
      renderHud();
    }
    if (typeof runtime.onRetryCallback === 'function') {
      runtime.onRetryCallback();
    }
  }

  function stopSession() {
    if (runtime.tracker) runtime.tracker.active = false;
    unmountTrack3D();
  }

  const api = {
    TRACK_CONFIG,
    PB_STORAGE_KEY,
    createTracker,
    stepTracker,
    resetRunPreservingPB,
    startSession,
    update,
    retry,
    stopSession,
    mountTrack3D,
    unmountTrack3D,
    sampleSurface,
    getBestLap: (storage) => readPB(storage),
    getState: () => (runtime.tracker ? { ...runtime.tracker } : null)
  };

  root.SkyboundProvingGround = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
