'use strict';
/**
 * SKYBOUND 2.0 — 3D Performance Presets, Honest Quality Tier Table, Render Path Disclosure,
 * Hysteresis Adaptive Resolution, LOD/Frustum/Instancing Helpers, WebGL Context Recovery,
 * and Toggleable Diagnostics Panel (`window.SkyboundPerf`)
 */
(function (root) {
  const QUALITY_PRESETS = {
    '2d': {
      id: '2d',
      canonical: '2d',
      label: '2D 相容模式 (2D Instrument)',
      pixelRatioCap: 1.0,
      mobilePixelRatioCap: 1.0,
      shadowsEnabled: false,
      shadowMapSize: 0,
      shadowDistanceM: 0,
      maxAnisotropy: 1,
      textureResolutionScale: 0.5,
      trafficBudget: 0,
      cityRadiusScale: 0,
      lodBias: 0.5,
      adaptiveMinScale: 1.0,
      adaptiveMaxScale: 1.0,
      satelliteRingTiles: 0
    },
    low: {
      id: 'low',
      canonical: 'low',
      label: '流暢 (Low)',
      pixelRatioCap: 0.75,
      mobilePixelRatioCap: 0.75,
      shadowsEnabled: false,
      shadowMapSize: 512,
      shadowDistanceM: 0,
      maxAnisotropy: 2,
      textureResolutionScale: 0.5,
      trafficBudget: 16,
      cityRadiusScale: 0.65,
      lodBias: 0.65,
      adaptiveMinScale: 0.72,
      adaptiveMaxScale: 1.0,
      satelliteRingTiles: 0
    },
    medium: {
      id: 'medium',
      canonical: 'medium',
      alias: 'satellite',
      label: '衛星中畫質 (Medium)',
      pixelRatioCap: 1.15,
      mobilePixelRatioCap: 1.0,
      shadowsEnabled: true,
      shadowMapSize: 1024,
      shadowDistanceM: 240,
      maxAnisotropy: 4,
      textureResolutionScale: 0.75,
      trafficBudget: 28,
      cityRadiusScale: 0.85,
      lodBias: 0.85,
      adaptiveMinScale: 0.82,
      adaptiveMaxScale: 1.0,
      satelliteRingTiles: 5
    },
    auto: {
      id: 'auto',
      canonical: 'auto',
      alias: 'balanced',
      label: '自動高清晰 (Auto HD)',
      pixelRatioCap: 1.75,
      mobilePixelRatioCap: 1.25,
      shadowsEnabled: true,
      shadowMapSize: 1024,
      shadowDistanceM: 460,
      maxAnisotropy: 16,
      textureResolutionScale: 1.0,
      trafficBudget: 44,
      cityRadiusScale: 1.05,
      lodBias: 1.12,
      adaptiveMinScale: 0.90,
      adaptiveMaxScale: 1.0,
      satelliteRingTiles: 4
    },
    high: {
      id: 'high',
      canonical: 'high',
      label: '精細高畫質 (High)',
      pixelRatioCap: 2.0,
      mobilePixelRatioCap: 1.5,
      shadowsEnabled: true,
      shadowMapSize: 2048,
      shadowDistanceM: 520,
      maxAnisotropy: 16,
      textureResolutionScale: 1.0,
      trafficBudget: 64,
      cityRadiusScale: 1.15,
      lodBias: 1.2,
      adaptiveMinScale: 0.92,
      adaptiveMaxScale: 1.0,
      satelliteRingTiles: 6
    },
    ultra: {
      id: 'ultra',
      canonical: 'ultra',
      label: '極致 (Ultra)',
      pixelRatioCap: 2.0,
      mobilePixelRatioCap: 1.5,
      shadowsEnabled: true,
      shadowMapSize: 2048,
      shadowDistanceM: 520,
      maxAnisotropy: 16,
      textureResolutionScale: 1.0,
      trafficBudget: 84,
      cityRadiusScale: 1.35,
      lodBias: 1.35,
      adaptiveMinScale: 0.92,
      adaptiveMaxScale: 1.0,
      satelliteRingTiles: 9
    },
    photo: {
      id: 'photo',
      canonical: 'photo',
      label: '照片模式（僅用戶手動進入，不與常態遊玩共用成本）',
      pixelRatioCap: 2.0,
      mobilePixelRatioCap: 1.5,
      shadowsEnabled: true,
      shadowMapSize: 2048,
      shadowDistanceM: 45,
      maxAnisotropy: 16,
      textureResolutionScale: 1.0,
      trafficBudget: 0,
      cityRadiusScale: 1.0,
      lodBias: 1.35,
      adaptiveMinScale: 1.0,
      adaptiveMaxScale: 1.0,
      satelliteRingTiles: 6,
      manualOnly: true
    }
  };

  const QUALITY_TIER_TABLE = Object.freeze({
    '2d': Object.freeze({
      id: '2d',
      tierName: '2D 相容模式',
      label: '2D 相容模式（純 2D Canvas 向量儀表）',
      shadowMapSize: 0,
      shadowDistanceM: 0,
      reflectionMethod: '無',
      cloudsAndParticles: '無（關閉所有 3D 雲層與天氣粒子）',
      pixelRatioCap: 1.0,
      mobilePixelRatioCap: 1.0,
      targetDevice: '無 WebGL 環境、極舊文書機、整合顯卡異常或省電備援',
      sharesGameplayCost: true
    }),
    low: Object.freeze({
      id: 'low',
      tierName: '低畫質 3D (low)',
      label: '低畫質 3D（流暢優先）',
      shadowMapSize: 512,
      shadowDistanceM: 0,
      reflectionMethod: '基礎環境探針',
      cloudsAndParticles: '關閉體積積雲與次要粒子，僅保留基礎天氣提示',
      pixelRatioCap: 0.75,
      mobilePixelRatioCap: 0.75,
      targetDevice: '入門筆電、舊款手機平板、安全模式啟動',
      sharesGameplayCost: true
    }),
    medium: Object.freeze({
      id: 'medium',
      tierName: '中畫質 3D (medium/satellite)',
      label: '衛星中畫質 (Medium)',
      shadowMapSize: 1024,
      shadowDistanceM: 240,
      reflectionMethod: '基礎環境探針',
      cloudsAndParticles: '半量雲團與輕量雨滴粒子',
      pixelRatioCap: 1.15,
      mobilePixelRatioCap: 1.0,
      targetDevice: '主流輕薄筆電、一般行動裝置',
      sharesGameplayCost: true
    }),
    auto: Object.freeze({
      id: 'auto',
      tierName: '標準 (auto/balanced)',
      label: '標準自動平衡 (Auto / Balanced)',
      shadowMapSize: 1024,
      shadowDistanceM: 420,
      reflectionMethod: 'PMREM 環境反射 + 視角相關濕地反射',
      cloudsAndParticles: '標準積雲層、雨霧粒子與動態解析度遲滯保護',
      pixelRatioCap: 1.25,
      mobilePixelRatioCap: 1.0,
      targetDevice: '主流桌機、新世代筆電與高階行動裝置（預設）',
      sharesGameplayCost: true
    }),
    high: Object.freeze({
      id: 'high',
      tierName: '高畫質 (high)',
      label: '高畫質 (High)',
      shadowMapSize: 2048,
      shadowDistanceM: 420,
      reflectionMethod: 'PMREM 環境反射 + 視角相關濕地反射',
      cloudsAndParticles: '完整體積積雲、雨水與大氣散射粒子（可獨立開關）',
      pixelRatioCap: 2.0,
      mobilePixelRatioCap: 1.5,
      targetDevice: '獨立顯卡桌機、Apple Silicon 高階機型',
      sharesGameplayCost: true
    }),
    ultra: Object.freeze({
      id: 'ultra',
      tierName: '高畫質極致 (ultra)',
      label: '極致高畫質 (Ultra)',
      shadowMapSize: 2048,
      shadowDistanceM: 520,
      reflectionMethod: 'PMREM 環境反射 + 視角相關濕地反射',
      cloudsAndParticles: '高密度體積雲海、遠距地標與完整天氣粒子（可獨立開關）',
      pixelRatioCap: 2.0,
      mobilePixelRatioCap: 1.5,
      targetDevice: '高階獨立顯卡桌機',
      sharesGameplayCost: true
    }),
    photo: Object.freeze({
      id: 'photo',
      tierName: '照片模式 (photo)',
      label: '照片模式（僅用戶手動進入，不與常態遊玩共用成本）',
      shadowMapSize: 2048,
      shadowDistanceM: 45,
      reflectionMethod: '實驗單景漸進路徑追蹤',
      cloudsAndParticles: '凍結單人世界狀態取樣；離開即釋放累積緩衝區，常態遊玩零額外負擔',
      pixelRatioCap: 2.0,
      mobilePixelRatioCap: 1.5,
      targetDevice: '單人靜態近景攝影專用（手動進入／隨時取消回即時光柵）',
      sharesGameplayCost: false
    })
  });

  const QUALITY_ALIASES = {
    '2d': '2d',
    low: 'low',
    medium: 'medium',
    satellite: 'medium',
    auto: 'auto',
    balanced: 'auto',
    high: 'high',
    ultra: 'ultra',
    photo: 'photo'
  };

  const WEBGPU_DISCLOSURE_NOTE = '瀏覽器枚舉到 WebGPU 不代表具備硬體光追單元；常態遊玩使用穩定 WebGL 光柵路徑';

  function normalizeQuality(quality) {
    const key = String(quality || 'auto').trim().toLowerCase();
    return QUALITY_ALIASES[key] || 'auto';
  }

  function getQualityProfile(quality, isMobile = false) {
    const canonical = normalizeQuality(quality);
    const base = QUALITY_PRESETS[canonical] || QUALITY_PRESETS.auto;
    const cap = isMobile ? base.mobilePixelRatioCap : base.pixelRatioCap;
    const tierMeta = QUALITY_TIER_TABLE[canonical] || QUALITY_TIER_TABLE.auto;
    return {
      ...base,
      requested: quality || canonical,
      effectivePixelRatioCap: cap,
      effectiveShadowMapSize: isMobile ? Math.min(1024, base.shadowMapSize) : base.shadowMapSize,
      effectiveTrafficBudget: isMobile ? Math.max(0, Math.round(base.trafficBudget * 0.6)) : base.trafficBudget,
      reflectionMethod: tierMeta.reflectionMethod,
      shadowDistanceM: tierMeta.shadowDistanceM,
      targetDevice: tierMeta.targetDevice
    };
  }

  function getQualityTierTable() {
    return Object.values(QUALITY_TIER_TABLE).map(row => ({ ...row }));
  }

  function getPresetList() {
    return [
      { id: 'low', htmlValue: 'low', label: QUALITY_PRESETS.low.label },
      { id: 'medium', htmlValue: 'satellite', label: QUALITY_PRESETS.medium.label },
      { id: 'auto', htmlValue: 'balanced', label: QUALITY_PRESETS.auto.label },
      { id: 'high', htmlValue: 'high', label: QUALITY_PRESETS.high.label },
      { id: 'ultra', htmlValue: 'ultra', label: QUALITY_PRESETS.ultra.label }
    ];
  }

  /**
   * Adaptive Resolution Controller with >=2.5s cooldown & deadband hysteresis [14.5ms .. 26ms].
   * Scales ONLY the 3D WebGL canvas buffer; DOM/CSS HUD fonts remain at 100% native device resolution.
   */
  function createAdaptiveResolutionController(opts = {}) {
    let scale = 1.0;
    let frameSum = 0;
    let frameCount = 0;
    let nextReviewAt = 0;
    let lastScaleChangeAt = -Infinity;
    const cooldownMs = Math.max(2500, Number(opts.cooldownMs || opts.reviewIntervalMs) || 2600);
    const downThresholdMs = Number.isFinite(opts.downThresholdMs) ? opts.downThresholdMs : 26.0;
    const upThresholdMs = Number.isFinite(opts.upThresholdMs) ? opts.upThresholdMs : 14.5;
    const downStep = Number.isFinite(opts.downStep) ? opts.downStep : 0.06;
    const upStep = Number.isFinite(opts.upStep) ? opts.upStep : 0.04;

    return {
      getScale: () => scale,
      getConfig: () => ({
        cooldownMs,
        downThresholdMs,
        upThresholdMs,
        downStep,
        upStep,
        hudNativeDomResolution: true
      }),
      reset(nowMs = 0) {
        scale = 1.0;
        frameSum = 0;
        frameCount = 0;
        nextReviewAt = nowMs + cooldownMs;
        lastScaleChangeAt = -Infinity;
      },
      step(frameTimeMs, quality, nowMs = 0) {
        const profile = getQualityProfile(quality);
        const minScale = opts.minScale ?? profile.adaptiveMinScale;
        const maxScale = opts.maxScale ?? profile.adaptiveMaxScale;
        const clampedDt = Math.max(1, Math.min(250, Number(frameTimeMs) || 16.7));
        frameSum += clampedDt;
        frameCount++;

        if (nowMs < nextReviewAt || frameCount < 12) {
          return {
            scale,
            changed: false,
            avgFrameMs: frameSum / Math.max(1, frameCount),
            inDeadband: true
          };
        }

        const avg = frameSum / frameCount;
        let next = scale;
        const cooldownElapsed = (nowMs - lastScaleChangeAt) >= cooldownMs;

        if (cooldownElapsed) {
          if (avg > downThresholdMs) {
            next = Math.max(minScale, Number((scale - downStep).toFixed(3)));
          } else if (avg < upThresholdMs) {
            next = Math.min(maxScale, Number((scale + upStep).toFixed(3)));
          }
        }

        const changed = Math.abs(next - scale) > 0.001;
        if (changed) {
          scale = next;
          lastScaleChangeAt = nowMs;
        }
        frameSum = 0;
        frameCount = 0;
        nextReviewAt = nowMs + cooldownMs;
        return {
          scale,
          changed,
          avgFrameMs: avg,
          inDeadband: avg >= upThresholdMs && avg <= downThresholdMs
        };
      }
    };
  }

  // Zero-allocation Frustum Culler helper
  function createFrustumCuller(THREE_REF) {
    const T = THREE_REF || (typeof THREE !== 'undefined' ? THREE : null);
    if (!T || !T.Frustum || !T.Matrix4) {
      return {
        update() {},
        isBoxVisible() { return true; },
        isSphereVisible() { return true; }
      };
    }
    const frustum = new T.Frustum();
    const projScreenMatrix = new T.Matrix4();
    const box = new T.Box3();
    const sphere = new T.Sphere();
    return {
      update(camera) {
        if (!camera) return;
        camera.updateMatrixWorld();
        projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        frustum.setFromProjectionMatrix(projScreenMatrix);
      },
      isBoxVisible(minX, minY, minZ, maxX, maxY, maxZ) {
        box.min.set(minX, minY, minZ);
        box.max.set(maxX, maxY, maxZ);
        return frustum.intersectsBox(box);
      },
      isSphereVisible(x, y, z, radius) {
        sphere.center.set(x, y, z);
        sphere.radius = radius;
        return frustum.intersectsSphere(sphere);
      }
    };
  }

  // LOD distance helper
  function applyLOD(object3D, distanceSq, thresholds = {}) {
    if (!object3D) return 'none';
    const nearSq = (thresholds.near ?? 1500) ** 2;
    const midSq = (thresholds.mid ?? 6000) ** 2;
    const farSq = (thresholds.far ?? 22000) ** 2;
    const bias = thresholds.lodBias || 1;
    const adjDistSq = distanceSq / Math.max(0.25, bias * bias);

    if (adjDistSq > farSq) {
      object3D.visible = false;
      return 'culled';
    }
    object3D.visible = true;
    const ud = object3D.userData;
    if (ud) {
      if (ud.closeDetails) ud.closeDetails.visible = adjDistSq <= nearSq;
      if (ud.midDetails) ud.midDetails.visible = adjDistSq <= midSq;
    }
    return adjDistSq <= nearSq ? 'high' : adjDistSq <= midSq ? 'mid' : 'low';
  }

  // Reusable InstancedMesh batch helper (zero per-frame matrix allocations)
  function createInstancedBatch(THREE_REF, geometry, material, maxCount) {
    const T = THREE_REF || (typeof THREE !== 'undefined' ? THREE : null);
    if (!T || !T.InstancedMesh) return null;
    const mesh = new T.InstancedMesh(geometry, material, maxCount);
    mesh.instanceMatrix.setUsage?.(T.DynamicDrawUsage || 35048);
    const dummy = new T.Object3D();
    const tmpColor = new T.Color();
    return {
      mesh,
      maxCount,
      setTransformAt(index, x, y, z, rotY = 0, sx = 1, sy = 1, sz = 1) {
        if (index < 0 || index >= maxCount) return;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      },
      setColorAt(index, hexOrColor) {
        if (index < 0 || index >= maxCount || typeof mesh.setColorAt !== 'function') return;
        tmpColor.set(hexOrColor);
        mesh.setColorAt(index, tmpColor);
      },
      commit(activeCount) {
        mesh.count = Math.max(0, Math.min(maxCount, activeCount));
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      },
      dispose() {
        try { geometry?.dispose?.(); } catch {}
        try { material?.dispose?.(); } catch {}
        if (mesh.parent) mesh.parent.remove(mesh);
      }
    };
  }

  function createPerfDiagnostics() {
    const state = {
      requestedQuality: 'auto',
      quality: 'auto',
      renderMode: 'webgl', // 'webgl' | '2d' | 'photo-pt'
      safeModeActive: false,
      fallbackReason: '',
      errorCode: '',
      resolutionScale: 1.0,
      effectiveDpr: 1.0,
      fps: 0,
      frameTimeMs: 16.7,
      p50FrameTimeMs: 16.7,
      p95FrameTimeMs: 16.7,
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0,
      heapUsedMB: null,
      heapLimitMB: null,
      contextLost: false,
      contextLostCount: 0,
      panelVisible: false,
      adaptiveCtrl: createAdaptiveResolutionController(),
      frameRing: new Float32Array(90),
      frameRingIdx: 0,
      frameRingFilled: 0,
      fpsFrames: 0,
      fpsWindowStart: 0,
      lastDomUpdateAt: 0,
      attachedRenderer: null,
      attachedCanvas: null,
      lostHandler: null,
      restoredHandler: null,
      keyHandler: null,
      panelEl: null,
      bannerEl: null,
      callbacks: {
        onContextLost: null,
        onContextRestored: null,
        onSafeMode: null,
        onFallback2D: null
      }
    };

    function detectWeatherIsWet() {
      if (typeof document !== 'undefined') {
        const w = document.getElementById('weather')?.value;
        if (w === 'wet' || w === 'storm') return true;
      }
      return false;
    }

    function detectIs2DMode() {
      if (state.renderMode === '2d') return true;
      if (state.attachedRenderer?.instrumentOnly) return true;
      if (typeof location !== 'undefined' && location.search) {
        try {
          if (new URLSearchParams(location.search).get('mode') === '2d') return true;
        } catch {}
      }
      return false;
    }

    function detectIsPhotoPathTracing() {
      if (state.renderMode === 'photo-pt') return true;
      if (root.SkyboundPhotoMode && typeof root.SkyboundPhotoMode.isPathTracingActive === 'function') {
        try {
          return Boolean(root.SkyboundPhotoMode.isPathTracingActive());
        } catch {}
      }
      return false;
    }

    function getRenderDisclosure() {
      const is2D = detectIs2DMode();
      const isPhotoPT = !is2D && detectIsPhotoPathTracing();
      const webgpuAvailable = typeof navigator !== 'undefined' && Boolean(navigator.gpu);

      let requested = state.requestedQuality;
      if (typeof document !== 'undefined') {
        const qSel = document.getElementById('quality');
        if (qSel && qSel.value && (!requested || requested === 'auto')) {
          requested = qSel.value;
        }
      }
      requested = String(requested || state.quality || 'auto');

      const gtaLowPerf = Boolean(root.SkyboundGTA6Visuals?.getPerformanceState?.()?.lowPerfMode);
      let effectiveQuality = normalizeQuality(state.quality || requested);
      if (is2D) effectiveQuality = '2d';
      else if (isPhotoPT) effectiveQuality = 'photo';
      else if (state.safeModeActive || state.contextLost || gtaLowPerf) {
        if (effectiveQuality !== '2d') effectiveQuality = 'low';
      }

      let activeRenderPath = 'WebGL 光柵渲染 + PMREM 環境反射';
      if (is2D) {
        activeRenderPath = '2D Canvas 儀表相容路徑';
      } else if (isPhotoPT) {
        activeRenderPath = '路徑追蹤照片模式（實驗 · CPU 幾何光線累積）';
      }

      const wetActive = detectWeatherIsWet();
      const reflectionLabel = wetActive
        ? '螢幕空間／視角菲涅爾濕地反射（離屏依賴探針備援，非幾何光追）'
        : '環境反射（HDRI／程序天空探針）';

      let fallbackReason = state.fallbackReason || '';
      let errorCode = state.errorCode || '';

      if (!fallbackReason) {
        if (state.contextLost) {
          fallbackReason = 'WebGL 顯示內容中斷，等待自動恢復或切換 2D 模式';
          errorCode = errorCode || 'WEBGL_CONTEXT_LOST';
        } else if (is2D) {
          fallbackReason = '以 2D 儀表相容模式運行';
        } else if (state.safeModeActive) {
          fallbackReason = '安全模式啟動';
          errorCode = errorCode || 'SAFE_MODE_ACTIVE';
        } else if (state.resolutionScale < 0.99 || gtaLowPerf) {
          fallbackReason = '幀時間偏高，已自動調降動態解析度';
        }
      }

      const nativeDpr = (typeof root.devicePixelRatio === 'number' && root.devicePixelRatio > 0)
        ? root.devicePixelRatio
        : 1;
      const rendererDpr = (state.attachedRenderer && typeof state.attachedRenderer.getPixelRatio === 'function')
        ? state.attachedRenderer.getPixelRatio()
        : null;
      const dpr = Number((rendererDpr || state.effectiveDpr || (nativeDpr * state.resolutionScale)).toFixed(2));

      return {
        requestedQuality: requested,
        effectiveQuality,
        activeRenderPath,
        reflectionLabel,
        webgpuAvailable,
        hardwareRayTracingSupported: false,
        webgpuNote: WEBGPU_DISCLOSURE_NOTE,
        resolutionScale: Number(state.resolutionScale.toFixed(3)),
        dpr,
        hudDomNativeDpr: Number(nativeDpr.toFixed(2)),
        fallbackReason,
        errorCode
      };
    }

    function setRenderMode(mode, reason = '', code = '') {
      if (mode === '2d' || mode === 'webgl' || mode === 'photo-pt') {
        state.renderMode = mode;
      }
      if (reason !== undefined) state.fallbackReason = String(reason || '');
      if (code !== undefined) state.errorCode = String(code || '');
      if (state.panelVisible) renderPanel();
      return getRenderDisclosure();
    }

    function setFallbackState(reason = '', errorCode = '', opts = {}) {
      state.fallbackReason = String(reason || '');
      state.errorCode = String(errorCode || '');
      if (typeof opts.safeMode === 'boolean') state.safeModeActive = opts.safeMode;
      if (opts.renderMode) state.renderMode = opts.renderMode;
      if (state.panelVisible) renderPanel();
      return getRenderDisclosure();
    }

    function setRequestedQuality(quality) {
      state.requestedQuality = String(quality || 'auto');
      state.quality = normalizeQuality(quality);
      if (state.panelVisible) renderPanel();
    }

    function ensureStyles() {
      if (typeof document === 'undefined' || document.getElementById('skyboundPerfStyles')) return;
      const style = document.createElement('style');
      style.id = 'skyboundPerfStyles';
      style.textContent = `
        #perfDiagPanel{position:fixed;left:12px;bottom:12px;z-index:85;min-width:264px;max-width:338px;background:rgba(10,16,24,0.92);border:1px solid rgba(110,195,240,0.35);border-radius:10px;padding:10px 12px;color:#e6f4fc;font:11.5px/1.45 ui-monospace,SFMono-Regular,Consolas,monospace;box-shadow:0 10px 28px rgba(0,0,0,0.55);pointer-events:auto}
        #perfDiagPanel .perf-head{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;font-weight:700;color:#7dd3fc}
        #perfDiagPanel .perf-head-actions{display:flex;gap:4px;align-items:center}
        #perfDiagPanel .perf-close,#perfDiagPanel .perf-qa-btn{background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);color:#fff;border-radius:6px;padding:1px 6px;font-size:11px;cursor:pointer}
        #perfDiagPanel .perf-qa-btn{color:#fde68a;border-color:rgba(251,191,36,0.38)}
        #perfDiagPanel .perf-grid{display:grid;grid-template-columns:auto 1fr;gap:2px 10px}
        #perfDiagPanel .perf-k{color:#94a3b8;white-space:nowrap}
        #perfDiagPanel .perf-v{color:#f8fafc;font-weight:700;text-align:right;word-break:break-word}
        #perfDiagPanel .perf-v.warn{color:#fbbf24}
        #perfDiagPanel .perf-v.bad{color:#f87171}
        #webglRecoveryBanner{position:fixed;inset:0;z-index:120;background:rgba(6,12,20,0.88);display:grid;place-items:center;padding:18px}
        #webglRecoveryBanner[hidden]{display:none!important}
        .webgl-recovery-card{max-width:420px;width:100%;background:#0f1b29;border:1px solid rgba(248,113,113,0.55);border-radius:14px;padding:18px 20px;color:#f1f5f9;box-shadow:0 20px 50px rgba(0,0,0,0.65);text-align:center}
        .webgl-recovery-card h3{margin:0 0 8px;font-size:17px;color:#fca5a5}
        .webgl-recovery-card p{margin:0 0 14px;font-size:13px;color:#cbd5e1;line-height:1.5}
        .webgl-recovery-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
        .webgl-recovery-actions button{padding:8px 12px;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;border:1px solid rgba(148,163,184,0.35);background:#1e3a52;color:#f8fafc}
        .webgl-recovery-actions button.primary{background:#f8c751;color:#111827;border:none}
      `;
      (document.head || document.documentElement).appendChild(style);
    }

    function ensurePanel() {
      if (typeof document === 'undefined') return null;
      if (state.panelEl && document.body?.contains(state.panelEl)) return state.panelEl;
      ensureStyles();
      let el = document.getElementById('perfDiagPanel');
      if (!el) {
        el = document.createElement('aside');
        el.id = 'perfDiagPanel';
        el.hidden = !state.panelVisible;
        el.setAttribute('aria-label', '效能診斷面板');
        el.innerHTML = `
          <div class="perf-head">
            <span>⚡ 效能診斷 (F9)</span>
            <div class="perf-head-actions">
              <button type="button" class="perf-qa-btn" data-perf-action="qa" title="開啟開發者 QA 對照場景 (Ctrl+Shift+Q)">QA 對照</button>
              <button type="button" class="perf-close" aria-label="關閉診斷">✕</button>
            </div>
          </div>
          <div class="perf-grid">
            <span class="perf-k">實際路徑</span><span class="perf-v" data-perf="path">-</span>
            <span class="perf-k">畫質 / 縮放</span><span class="perf-v" data-perf="quality">-</span>
            <span class="perf-k">FPS</span><span class="perf-v" data-perf="fps">-</span>
            <span class="perf-k">P50 / P95</span><span class="perf-v" data-perf="frametime">-</span>
            <span class="perf-k">回退原因</span><span class="perf-v" data-perf="fallback">-</span>
            <span class="perf-k">Draw Calls</span><span class="perf-v" data-perf="calls">-</span>
            <span class="perf-k">Triangles</span><span class="perf-v" data-perf="tris">-</span>
            <span class="perf-k">Geo / Tex</span><span class="perf-v" data-perf="mem">-</span>
            <span class="perf-k">JS Heap</span><span class="perf-v" data-perf="heap">-</span>
          </div>
        `;
        el.querySelector('.perf-close').onclick = () => hidePanel();
        const qaBtn = el.querySelector('[data-perf-action="qa"]');
        if (qaBtn) {
          qaBtn.onclick = () => {
            if (root.SkyboundQAPresets && typeof root.SkyboundQAPresets.toggleDrawer === 'function') {
              root.SkyboundQAPresets.toggleDrawer();
            }
          };
        }
        document.body?.appendChild(el);
      }
      state.panelEl = el;
      return el;
    }

    function ensureBanner() {
      if (typeof document === 'undefined') return null;
      if (state.bannerEl && document.body?.contains(state.bannerEl)) return state.bannerEl;
      ensureStyles();
      let el = document.getElementById('webglRecoveryBanner');
      if (!el) {
        el = document.createElement('div');
        el.id = 'webglRecoveryBanner';
        el.hidden = true;
        el.setAttribute('role', 'alert');
        el.innerHTML = `
          <div class="webgl-recovery-card">
            <h3>WebGL 3D 渲染內容已中斷</h3>
            <p id="webglRecoveryText">偵測到顯示卡重置或瀏覽器釋放了 WebGL 內容。系統正在嘗試自動恢復，您也可切換安全模式或 2D 儀表。</p>
            <div class="webgl-recovery-actions">
              <button type="button" id="webglRetryBtn">重新載入頁面</button>
              <button type="button" id="webglSafeBtn">低畫質安全模式</button>
              <button type="button" id="webgl2DBtn" class="primary">切換 2D 儀表飛行</button>
            </div>
          </div>
        `;
        el.querySelector('#webglRetryBtn').onclick = () => {
          if (typeof location !== 'undefined') location.reload();
        };
        el.querySelector('#webglSafeBtn').onclick = () => {
          state.safeModeActive = true;
          state.fallbackReason = '安全模式啟動';
          state.errorCode = 'SAFE_MODE_ACTIVE';
          try { localStorage.setItem('skybound-quality', 'low'); } catch {}
          if (typeof state.callbacks.onSafeMode === 'function') state.callbacks.onSafeMode();
          else if (typeof root.SkyboundBoot?.triggerSafeMode === 'function') root.SkyboundBoot.triggerSafeMode();
          el.hidden = true;
        };
        el.querySelector('#webgl2DBtn').onclick = () => {
          el.hidden = true;
          state.renderMode = '2d';
          state.fallbackReason = 'WebGL 無法初始化或中斷，已回退 2D 模式';
          state.errorCode = 'WEBGL_UNAVAILABLE';
          if (typeof state.callbacks.onFallback2D === 'function') {
            state.callbacks.onFallback2D();
            return;
          }
          const btn2D = document.getElementById('start2D');
          if (btn2D && typeof btn2D.onclick === 'function') {
            btn2D.click();
          } else if (typeof location !== 'undefined') {
            const u = new URL(location.href);
            u.searchParams.set('mode', '2d');
            location.replace(u.href);
          }
        };
        document.body?.appendChild(el);
      }
      state.bannerEl = el;
      return el;
    }

    function renderPanel() {
      if (!state.panelVisible || typeof document === 'undefined') return;
      const el = ensurePanel();
      if (!el) return;
      el.hidden = false;
      const disclosure = getRenderDisclosure();
      const setVal = (key, text, cls) => {
        const node = el.querySelector(`[data-perf="${key}"]`);
        if (!node) return;
        node.textContent = text;
        node.className = 'perf-v' + (cls ? ' ' + cls : '');
      };
      setVal('path', disclosure.activeRenderPath);
      setVal(
        'quality',
        `${disclosure.requestedQuality}→${disclosure.effectiveQuality} · ${(state.resolutionScale * 100).toFixed(0)}%`
      );
      const fpsCls = state.fps > 0 && state.fps < 20 ? 'bad' : state.fps > 0 && state.fps < 35 ? 'warn' : '';
      setVal('fps', state.fps > 0 ? `${state.fps.toFixed(1)}` : '--', fpsCls);
      setVal('frametime', `${state.p50FrameTimeMs.toFixed(1)} / ${state.p95FrameTimeMs.toFixed(1)} ms`);
      const fbCls = disclosure.errorCode ? 'bad' : disclosure.fallbackReason ? 'warn' : '';
      setVal('fallback', disclosure.fallbackReason || '無（正常）', fbCls);
      setVal('calls', String(state.drawCalls));
      setVal('tris', state.triangles >= 1000 ? `${(state.triangles / 1000).toFixed(1)}k` : String(state.triangles));
      setVal('mem', `${state.geometries} / ${state.textures}`);
      setVal('heap', state.heapUsedMB !== null ? `${state.heapUsedMB.toFixed(1)} / ${state.heapLimitMB.toFixed(0)} MB` : 'N/A');
    }

    function computePercentiles() {
      const len = Math.min(state.frameRingFilled, state.frameRing.length);
      if (len === 0) return { p50: state.frameTimeMs, p95: state.frameTimeMs };
      const copy = Array.from(state.frameRing.subarray(0, len)).sort((a, b) => a - b);
      const p50 = copy[Math.min(len - 1, Math.floor(len * 0.50))];
      const p95 = copy[Math.min(len - 1, Math.floor(len * 0.95))];
      return { p50, p95 };
    }

    function recordFrame(renderer, frameTimeMs, nowMs, quality) {
      const now = Number.isFinite(nowMs) ? nowMs : (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const dt = Math.max(0.5, Math.min(500, Number(frameTimeMs) || 16.7));
      if (quality) {
        state.requestedQuality = String(quality);
        state.quality = normalizeQuality(quality);
      }
      if (renderer) {
        state.attachedRenderer = renderer;
        if (typeof renderer.getPixelRatio === 'function') {
          state.effectiveDpr = renderer.getPixelRatio();
        }
      }

      state.frameTimeMs = state.frameTimeMs * 0.85 + dt * 0.15;
      state.frameRing[state.frameRingIdx] = dt;
      state.frameRingIdx = (state.frameRingIdx + 1) % state.frameRing.length;
      if (state.frameRingFilled < state.frameRing.length) state.frameRingFilled++;

      state.fpsFrames++;
      if (!state.fpsWindowStart) state.fpsWindowStart = now;
      const elapsed = now - state.fpsWindowStart;
      if (elapsed >= 500) {
        state.fps = (state.fpsFrames * 1000) / elapsed;
        state.fpsFrames = 0;
        state.fpsWindowStart = now;
        const pct = computePercentiles();
        state.p50FrameTimeMs = pct.p50;
        state.p95FrameTimeMs = pct.p95;
      }

      if (renderer && renderer.info) {
        state.drawCalls = renderer.info.render?.calls ?? 0;
        state.triangles = renderer.info.render?.triangles ?? 0;
        state.geometries = renderer.info.memory?.geometries ?? 0;
        state.textures = renderer.info.memory?.textures ?? 0;
      }

      if (typeof performance !== 'undefined' && performance.memory) {
        const mb = 1024 * 1024;
        state.heapUsedMB = performance.memory.usedJSHeapSize / mb;
        state.heapLimitMB = performance.memory.jsHeapSizeLimit / mb;
      }

      if (state.panelVisible && now - state.lastDomUpdateAt >= 250) {
        state.lastDomUpdateAt = now;
        renderPanel();
      }
      return getMetrics();
    }

    function attachRenderer(renderer, callbacks = {}) {
      if (callbacks.onContextLost) state.callbacks.onContextLost = callbacks.onContextLost;
      if (callbacks.onContextRestored) state.callbacks.onContextRestored = callbacks.onContextRestored;
      if (callbacks.onSafeMode) state.callbacks.onSafeMode = callbacks.onSafeMode;
      if (callbacks.onFallback2D) state.callbacks.onFallback2D = callbacks.onFallback2D;

      state.attachedRenderer = renderer || null;
      if (renderer?.instrumentOnly) {
        state.renderMode = '2d';
        if (!state.fallbackReason) {
          state.fallbackReason = 'WebGL 無法初始化，已回退 2D 模式';
          state.errorCode = 'WEBGL_UNAVAILABLE';
        }
      }

      const canvas = renderer?.domElement;
      detachRenderer();
      state.attachedRenderer = renderer || null;
      if (canvas && typeof canvas.addEventListener === 'function') {
        state.attachedCanvas = canvas;
        state.lostHandler = event => {
          if (event && typeof event.preventDefault === 'function') event.preventDefault();
          state.contextLost = true;
          state.contextLostCount++;
          state.errorCode = 'WEBGL_CONTEXT_LOST';
          state.fallbackReason = 'WebGL 顯示內容已中斷';
          const banner = ensureBanner();
          if (banner) banner.hidden = false;
          if (typeof state.callbacks.onContextLost === 'function') {
            try { state.callbacks.onContextLost(event); } catch {}
          }
        };
        state.restoredHandler = event => {
          state.contextLost = false;
          if (state.errorCode === 'WEBGL_CONTEXT_LOST') {
            state.errorCode = '';
            state.fallbackReason = '';
          }
          if (state.bannerEl) state.bannerEl.hidden = true;
          if (renderer && renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
          if (typeof state.callbacks.onContextRestored === 'function') {
            try { state.callbacks.onContextRestored(event); } catch {}
          }
        };
        canvas.addEventListener('webglcontextlost', state.lostHandler, false);
        canvas.addEventListener('webglcontextrestored', state.restoredHandler, false);
      }

      if (typeof root.addEventListener === 'function' && !state.keyHandler) {
        state.keyHandler = e => {
          if (e.code === 'F9' && !e.repeat) {
            e.preventDefault?.();
            togglePanel();
          }
        };
        root.addEventListener('keydown', state.keyHandler);
      }
    }

    function detachRenderer() {
      if (state.attachedCanvas) {
        if (state.lostHandler) state.attachedCanvas.removeEventListener('webglcontextlost', state.lostHandler, false);
        if (state.restoredHandler) state.attachedCanvas.removeEventListener('webglcontextrestored', state.restoredHandler, false);
        state.attachedCanvas = null;
        state.lostHandler = null;
        state.restoredHandler = null;
      }
    }

    function showPanel() {
      state.panelVisible = true;
      renderPanel();
    }

    function hidePanel() {
      state.panelVisible = false;
      if (state.panelEl) state.panelEl.hidden = true;
    }

    function togglePanel(force) {
      const next = typeof force === 'boolean' ? force : !state.panelVisible;
      if (next) showPanel();
      else hidePanel();
      return state.panelVisible;
    }

    function setResolutionScale(scale) {
      state.resolutionScale = Math.max(0.5, Math.min(2.0, Number(scale) || 1.0));
    }

    function getMetrics() {
      const disclosure = getRenderDisclosure();
      return {
        quality: state.quality,
        requestedQuality: disclosure.requestedQuality,
        effectiveQuality: disclosure.effectiveQuality,
        activeRenderPath: disclosure.activeRenderPath,
        fallbackReason: disclosure.fallbackReason,
        errorCode: disclosure.errorCode,
        resolutionScale: state.resolutionScale,
        fps: Number(state.fps.toFixed(1)),
        frameTimeMs: Number(state.frameTimeMs.toFixed(2)),
        p50FrameTimeMs: Number(state.p50FrameTimeMs.toFixed(2)),
        p95FrameTimeMs: Number(state.p95FrameTimeMs.toFixed(2)),
        drawCalls: state.drawCalls,
        triangles: state.triangles,
        geometries: state.geometries,
        textures: state.textures,
        heapUsedMB: state.heapUsedMB !== null ? Number(state.heapUsedMB.toFixed(2)) : null,
        heapLimitMB: state.heapLimitMB !== null ? Number(state.heapLimitMB.toFixed(2)) : null,
        contextLost: state.contextLost,
        contextLostCount: state.contextLostCount,
        panelVisible: state.panelVisible
      };
    }

    function destroy() {
      detachRenderer();
      if (state.keyHandler && typeof root.removeEventListener === 'function') {
        root.removeEventListener('keydown', state.keyHandler);
        state.keyHandler = null;
      }
      state.panelEl?.remove?.();
      state.bannerEl?.remove?.();
      state.panelEl = null;
      state.bannerEl = null;
    }

    return {
      QUALITY_PRESETS,
      QUALITY_TIER_TABLE,
      WEBGPU_DISCLOSURE_NOTE,
      normalizeQuality,
      getQualityProfile,
      getQualityTierTable,
      getPresetList,
      getRenderDisclosure,
      setRenderMode,
      setFallbackState,
      setRequestedQuality,
      createAdaptiveResolutionController,
      createFrustumCuller,
      applyLOD,
      createInstancedBatch,
      attachRenderer,
      detachRenderer,
      recordFrame,
      setResolutionScale,
      showPanel,
      hidePanel,
      togglePanel,
      getMetrics,
      destroy
    };
  }

  const instance = createPerfDiagnostics();
  root.SkyboundPerf = instance;
  if (typeof module !== 'undefined') module.exports = instance;
})(typeof window !== 'undefined' ? window : globalThis);
