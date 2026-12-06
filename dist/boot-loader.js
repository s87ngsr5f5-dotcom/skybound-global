'use strict';
/**
 * SKYBOUND 2.0 — Staged Real Boot Loader & Error Recovery
 * Tracks actual script/asset completion across 4 stages without faking progress:
 *   1) core (核心系統) -> 2) aircraft (機型模型) -> 3) scenery (機場與世界地景) -> 4) ambient (延遲環境素材)
 */
(function (root) {
  const STAGES = [
    { id: 'core', label: '核心系統', weight: 0.30, blocking: true },
    { id: 'aircraft', label: '機型模型', weight: 0.35, blocking: true },
    { id: 'scenery', label: '機場與地景', weight: 0.35, blocking: true },
    { id: 'ambient', label: '環境素材（背景延遲）', weight: 0.0, blocking: false }
  ];

  const AIRCRAFT_PATTERNS = [
    'fleet', 'aero-aircraft', 'benchmark', 'b773', 'b748f', 'f16', 'f14', 'fa18', 'an124',
    'airliner-refinement', 'fighter-refinement', 'helicopter', 'downloaded-aircraft', 'aircraft-skins',
    'gltf-loader', 'draco-loader', 'hangar'
  ];
  const SCENERY_PATTERNS = [
    'airport-', 'taipei-', 'taiwan-', 'world-', 'global-scenery', 'natural-trees', 'city-lite',
    'building-collision', 'ground-', 'terrain-', 'atmospheric-sky', 'weather-storm', 'carrier-ops',
    'flight.js', 'mission-map', 'open-world-map-entry', 'campaign-'
  ];

  function classifyScript(src) {
    const file = String(src || '').split('?')[0].split('/').pop().toLowerCase();
    if (!file) return 'core';
    if (AIRCRAFT_PATTERNS.some(p => file.includes(p))) return 'aircraft';
    if (SCENERY_PATTERNS.some(p => file.includes(p))) return 'scenery';
    return 'core';
  }

  function createBootLoader() {
    const state = {
      stages: {
        core: { id: 'core', label: '核心系統', total: 0, loaded: 0, status: 'loading', error: null },
        aircraft: { id: 'aircraft', label: '機型模型', total: 0, loaded: 0, status: 'pending', error: null },
        scenery: { id: 'scenery', label: '機場與地景', total: 0, loaded: 0, status: 'pending', error: null },
        ambient: { id: 'ambient', label: '環境素材（背景延遲）', total: 0, loaded: 0, status: 'deferred', error: null }
      },
      trackedAssets: new Map(), // key -> { stage, loaded, failed, error }
      deferredQueue: [],
      deferredStarted: false,
      ready: false,
      failed: false,
      failureReason: '',
      failureDetail: null,
      lastProgressAt: Date.now(),
      timeoutMs: 45000,
      watchdogTimer: null,
      listeners: new Set(),
      callbacks: {
        onRetry: null,
        onSafeMode: null,
        onStart2D: null
      },
      domEnhanced: false,
      observer: null,
      pollTimer: null
    };

    function notify(event, payload) {
      for (const fn of state.listeners) {
        try { fn(event, payload); } catch {}
      }
    }

    function getStageProgress(stageId) {
      const st = state.stages[stageId];
      if (!st) return 0;
      if (st.status === 'done') return 1;
      if (st.total <= 0) return st.status === 'loading' ? 0 : 0;
      return Math.max(0, Math.min(1, st.loaded / st.total));
    }

    function getOverallProgress() {
      if (state.ready && !state.failed) return 1;
      let sum = 0;
      let weightTotal = 0;
      for (const def of STAGES) {
        if (!def.blocking) continue;
        weightTotal += def.weight;
        sum += def.weight * getStageProgress(def.id);
      }
      const raw = weightTotal > 0 ? sum / weightTotal : 0;
      return Math.max(0, Math.min(0.95, raw));
    }

    function getPhaseMessage(stageId) {
      if (stageId === 'core') return '初始化控制…';
      if (stageId === 'ambient') return '背景載入環境素材…';
      return '載入最低可玩場景…';
    }

    function getActiveStage() {
      for (const def of STAGES) {
        if (!def.blocking) continue;
        const st = state.stages[def.id];
        if (st.status === 'failed') return st;
        if (st.status !== 'done') return st;
      }
      return state.stages.scenery;
    }

    function ensureDom() {
      if (typeof document === 'undefined') return null;
      const notice = document.getElementById('startupNotice');
      if (!notice) return null;
      const card = notice.querySelector('.boot-card') || notice;

      if (!state.domEnhanced) {
        state.domEnhanced = true;
        // Inject minimal self-contained styles so recovery UI works even if CSS fails
        if (!document.getElementById('skyboundBootStyles')) {
          const style = document.createElement('style');
          style.id = 'skyboundBootStyles';
          style.textContent = `
            #startupNotice .boot-bar-fill.is-determinate{animation:none!important;left:0!important;transition:width .18s ease-out;background:linear-gradient(90deg,#38bdf8,#73CCF2 65%,#F2B658)}
            #startupNotice .boot-bar-fill.is-failed{animation:none!important;left:0!important;background:#EF5350!important}
            #bootProgressMeta{display:flex;justify-content:space-between;align-items:center;width:min(320px,78vw);font-size:12px;color:#9BACBF;font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei UI",system-ui,sans-serif;font-variant-numeric:tabular-nums}
            #bootStageList{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;width:min(360px,84vw);margin-top:2px}
            .boot-stage-pill{font-size:11px;padding:4px 6px;border-radius:8px;background:rgba(20,44,66,0.7);border:1px solid rgba(120,190,230,0.22);color:#8bb4ca;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
            .boot-stage-pill.active{border-color:#65dcff;color:#eef9ff;background:rgba(25,72,108,0.85)}
            .boot-stage-pill.done{border-color:#4ade80;color:#bbf7d0;background:rgba(16,66,46,0.72)}
            .boot-stage-pill.failed{border-color:#f87171;color:#fecaca;background:rgba(95,24,24,0.8)}
            .boot-stage-pill.deferred{border-style:dashed;opacity:.82}
            #bootErrorDetail{max-width:min(380px,84vw);font-size:12px;color:#fecaca;background:rgba(80,18,22,0.78);border:1px solid rgba(248,113,113,0.45);border-radius:10px;padding:8px 12px;line-height:1.45;text-align:left}
            #bootRecoveryActions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:4px}
            #bootSafeModeBtn{background:#1d4e6b;border:1px solid #65dcff;color:#e6f6ff;border-radius:8px;padding:9px 13px;font-weight:700;cursor:pointer}
          `;
          (document.head || document.documentElement).appendChild(style);
        }

        const bar = card.querySelector('.boot-bar');
        const fill = card.querySelector('.boot-bar-fill');
        if (fill) {
          fill.classList.add('is-determinate');
          fill.style.width = '0%';
        }

        if (bar && !document.getElementById('bootProgressMeta')) {
          const meta = document.createElement('div');
          meta.id = 'bootProgressMeta';
          meta.innerHTML = '<span id="bootStageLabel">初始化控制…</span><span id="bootProgressPct">0%</span>';
          bar.insertAdjacentElement('beforebegin', meta);
        }

        if (bar && !document.getElementById('bootStageList')) {
          const list = document.createElement('div');
          list.id = 'bootStageList';
          list.innerHTML = STAGES.map(s =>
            `<span class="boot-stage-pill" data-boot-stage="${s.id}">${s.label}</span>`
          ).join('');
          bar.insertAdjacentElement('afterend', list);
        }

        const msg = document.getElementById('startupMessage');
        if (msg && !document.getElementById('bootErrorDetail')) {
          const errBox = document.createElement('div');
          errBox.id = 'bootErrorDetail';
          errBox.hidden = true;
          msg.insertAdjacentElement('afterend', errBox);
        }

        const retryBtn = document.getElementById('retryStartup');
        const start2DBtn = document.getElementById('start2D');
        let actionsWrap = document.getElementById('bootRecoveryActions');
        if (!actionsWrap && (retryBtn || start2DBtn)) {
          actionsWrap = document.createElement('div');
          actionsWrap.id = 'bootRecoveryActions';
          card.appendChild(actionsWrap);
          if (retryBtn) actionsWrap.appendChild(retryBtn);
          if (start2DBtn) actionsWrap.appendChild(start2DBtn);
        }

        if (actionsWrap && !document.getElementById('bootSafeModeBtn')) {
          const safeBtn = document.createElement('button');
          safeBtn.id = 'bootSafeModeBtn';
          safeBtn.type = 'button';
          safeBtn.hidden = true;
          safeBtn.textContent = '低畫質安全模式啟動';
          safeBtn.onclick = () => triggerSafeMode();
          if (start2DBtn && start2DBtn.parentNode === actionsWrap) {
            actionsWrap.insertBefore(safeBtn, start2DBtn);
          } else {
            actionsWrap.appendChild(safeBtn);
          }
        }

        if (retryBtn && !retryBtn.dataset.bootBound) {
          retryBtn.dataset.bootBound = '1';
          const prevOnclick = retryBtn.onclick;
          let handlingRetry = false;
          retryBtn.onclick = e => {
            if (!handlingRetry && typeof state.callbacks.onRetry === 'function') {
              handlingRetry = true;
              try {
                const res = state.callbacks.onRetry(e);
                if (res !== false) return;
              } finally {
                handlingRetry = false;
              }
            }
            if (typeof prevOnclick === 'function' && prevOnclick !== retryBtn.onclick) {
              prevOnclick.call(retryBtn, e);
              return;
            }
            if (typeof location !== 'undefined') {
              const u = new URL(location.href);
              u.searchParams.set('reload', Date.now().toString(36));
              location.replace(u.href);
            }
          };
        }

        if (start2DBtn && !start2DBtn.dataset.bootBound) {
          start2DBtn.dataset.bootBound = '1';
          const existingOnclick = start2DBtn.onclick;
          let handlingStart2D = false;
          start2DBtn.onclick = e => {
            if (!handlingStart2D && typeof state.callbacks.onStart2D === 'function') {
              handlingStart2D = true;
              try {
                const res = state.callbacks.onStart2D(e);
                if (res !== false) return;
              } finally {
                handlingStart2D = false;
              }
            }
            if (typeof existingOnclick === 'function' && existingOnclick !== start2DBtn.onclick) {
              existingOnclick.call(start2DBtn, e);
              return;
            }
            if (typeof location !== 'undefined') {
              const u = new URL(location.href);
              u.searchParams.set('mode', '2d');
              location.replace(u.href);
            }
          };
        }
      }

      return notice;
    }

    function render() {
      const notice = ensureDom();
      if (!notice) return;

      const isReadyOk = Boolean(state.ready && !state.failed);
      const rawPct = Math.round(getOverallProgress() * 100);
      const cappedPct = isReadyOk ? 100 : Math.min(95, rawPct);
      const fill = notice.querySelector('.boot-bar-fill');
      if (fill) {
        fill.classList.add('is-determinate');
        fill.classList.toggle('is-failed', Boolean(state.failed));
        fill.style.width = cappedPct + '%';
      }

      const pctEl = document.getElementById('bootProgressPct');
      if (pctEl) {
        pctEl.textContent = state.failed ? '未完成' : (cappedPct + '%');
      }

      const active = state.stages.ambient.status === 'loading' && !state.failed && !isReadyOk
        ? state.stages.ambient
        : getActiveStage();
      const phaseMsg = getPhaseMessage(active.id);
      const labelEl = document.getElementById('bootStageLabel');
      if (labelEl) {
        labelEl.textContent = state.failed
          ? `啟動中斷 · ${active.label}`
          : isReadyOk
            ? '可開始'
            : phaseMsg;
      }

      for (const def of STAGES) {
        const pill = notice.querySelector(`[data-boot-stage="${def.id}"]`);
        if (!pill) continue;
        const st = state.stages[def.id];
        pill.className = 'boot-stage-pill';
        if (st.status === 'done') pill.classList.add('done');
        else if (st.status === 'failed') pill.classList.add('failed');
        else if (st.status === 'loading') pill.classList.add('active');
        else if (st.status === 'deferred') pill.classList.add('deferred');
      }

      const msgEl = document.getElementById('startupMessage');
      if (msgEl && !state.failed) {
        if (isReadyOk) {
          msgEl.textContent = state.stages.ambient.status === 'loading'
            ? '背景載入環境素材…'
            : '可開始';
        } else {
          const countStr = active.total > 0 ? ` (${active.loaded}/${active.total})` : '';
          msgEl.textContent = `${phaseMsg}${countStr}`;
        }
      }
    }

    function recalcStageCounts() {
      for (const def of STAGES) {
        if (!def.blocking) continue;
        const st = state.stages[def.id];
        if (st.manualTotal != null) continue;
        let total = 0;
        let loaded = 0;
        for (const entry of state.trackedAssets.values()) {
          if (entry.stage === def.id) {
            total++;
            if (entry.loaded) loaded++;
          }
        }
        st.total = total;
        st.loaded = loaded;
        if (st.status !== 'failed') {
          if (total > 0 && loaded >= total) st.status = 'done';
          else if (loaded > 0 || (def.id === 'core' && total > 0)) st.status = 'loading';
        }
      }
    }

    function scanDocumentScripts() {
      if (typeof document === 'undefined' || !document.scripts) return;
      let changed = false;
      const scripts = Array.from(document.scripts);
      for (const script of scripts) {
        if (!script.src) continue;
        let key;
        try {
          const url = new URL(script.src, typeof location !== 'undefined' ? location.href : 'http://localhost/');
          if (typeof location !== 'undefined' && url.origin !== location.origin) continue;
          if (url.pathname.startsWith('/cdn-cgi/')) continue;
          key = url.pathname;
        } catch {
          key = script.src;
        }
        const stage = script.dataset?.bootStage || classifyScript(key);
        let entry = state.trackedAssets.get(key);
        if (!entry) {
          entry = { stage, loaded: false, failed: false, src: key };
          state.trackedAssets.set(key, entry);
          changed = true;
          if (!script.dataset.bootHooked) {
            script.dataset.bootHooked = '1';
            script.addEventListener('load', () => markAssetLoaded(key, stage), { once: true });
            script.addEventListener('error', () => {
              markFailed(`資源載入失敗：${key.split('/').pop()}`, { stage, asset: key });
            }, { once: true });
          }
        }
        // Scripts earlier in document order than currentScript (or already complete) are loaded
        const isBeforeCurrent = document.currentScript &&
          (script.compareDocumentPosition(document.currentScript) & 4) !== 0;
        if (!entry.loaded && !entry.failed && (isBeforeCurrent || script.readyState === 'complete' || document.readyState === 'complete')) {
          entry.loaded = true;
          changed = true;
        }
      }
      if (changed) {
        state.lastProgressAt = Date.now();
        recalcStageCounts();
        render();
        notify('progress', getSnapshot());
      }
    }

    function registerAsset(key, stage = 'core') {
      if (!key) return;
      if (!state.trackedAssets.has(key)) {
        state.trackedAssets.set(key, { stage, loaded: false, failed: false, src: key });
        recalcStageCounts();
        render();
      }
    }

    function markAssetLoaded(key, stage) {
      if (!key) return;
      let entry = state.trackedAssets.get(key);
      if (!entry) {
        entry = { stage: stage || classifyScript(key), loaded: true, failed: false, src: key };
        state.trackedAssets.set(key, entry);
      } else {
        entry.loaded = true;
        entry.failed = false;
      }
      state.lastProgressAt = Date.now();
      recalcStageCounts();
      render();
      notify('progress', getSnapshot());
    }

    function reportStageProgress(stageId, loaded, total, statusText) {
      const st = state.stages[stageId];
      if (!st) return;
      st.manualTotal = Math.max(1, Number(total) || 1);
      st.total = st.manualTotal;
      st.loaded = Math.max(0, Math.min(st.total, Number(loaded) || 0));
      if (st.status !== 'failed') {
        st.status = st.loaded >= st.total ? 'done' : 'loading';
      }
      state.lastProgressAt = Date.now();
      render();
      if (statusText && typeof document !== 'undefined') {
        const msg = document.getElementById('startupMessage');
        if (msg && !state.failed && !state.ready) msg.textContent = statusText;
      }
      notify('progress', getSnapshot());
    }

    function completeStage(stageId) {
      const st = state.stages[stageId];
      if (!st) return;
      if (st.total <= 0) st.total = 1;
      st.loaded = st.total;
      st.status = 'done';
      state.lastProgressAt = Date.now();
      // Promote next pending blocking stage to loading
      const idx = STAGES.findIndex(s => s.id === stageId);
      if (idx >= 0 && STAGES[idx + 1] && STAGES[idx + 1].blocking) {
        const next = state.stages[STAGES[idx + 1].id];
        if (next && next.status === 'pending') next.status = 'loading';
      }
      render();
      notify('stage_complete', { stageId, snapshot: getSnapshot() });
    }

    function markFailed(reason, detail = {}) {
      state.ready = false;
      state.failed = true;
      state.failureReason = String(reason || '未知初始化錯誤');
      state.failureDetail = detail;
      const stageId = detail.stage || getActiveStage().id;
      if (state.stages[stageId]) {
        state.stages[stageId].status = 'failed';
        state.stages[stageId].error = state.failureReason;
      }
      stopWatchdog();
      ensureDom();
      render();

      if (typeof document !== 'undefined') {
        const notice = document.getElementById('startupNotice');
        if (notice) {
          notice.hidden = false;
          notice.style.display = 'grid';
        }
        const msg = document.getElementById('startupMessage');
        if (msg) msg.textContent = state.failureReason;
        const errBox = document.getElementById('bootErrorDetail');
        if (errBox) {
          const parts = [`階段：${state.stages[stageId]?.label || stageId}`];
          if (detail.asset) parts.push(`資源：${String(detail.asset).split('/').pop()}`);
          if (detail.code) parts.push(`代碼：${detail.code}`);
          parts.push(`原因：${state.failureReason}`);
          errBox.textContent = parts.join(' ｜ ');
          errBox.hidden = false;
        }
        const retryBtn = document.getElementById('retryStartup');
        if (retryBtn) retryBtn.hidden = false;
        const safeBtn = document.getElementById('bootSafeModeBtn');
        if (safeBtn) safeBtn.hidden = false;
        const start2D = document.getElementById('start2D');
        if (start2D) start2D.hidden = false;
      }
      notify('failed', { reason: state.failureReason, detail, snapshot: getSnapshot() });
    }

    function triggerSafeMode() {
      try {
        localStorage.setItem('skybound-quality', 'low');
        localStorage.setItem('skybound-safemode', '1');
      } catch {}
      if (typeof document !== 'undefined') {
        const q = document.getElementById('quality');
        if (q) {
          q.value = 'low';
          if (typeof q.onchange === 'function') q.onchange();
        }
        const fq = document.getElementById('flightQuality');
        if (fq) fq.value = 'low';
      }
      if (typeof state.callbacks.onSafeMode === 'function') {
        state.callbacks.onSafeMode();
        return true;
      }
      if (typeof location !== 'undefined') {
        const u = new URL(location.href);
        u.searchParams.set('quality', 'low');
        u.searchParams.set('safe', '1');
        u.searchParams.set('reload', Date.now().toString(36));
        location.replace(u.href);
      }
      return true;
    }

    function deferAmbient(name, taskFn) {
      if (typeof taskFn !== 'function') return;
      state.deferredQueue.push({ name: name || `ambient_${state.deferredQueue.length + 1}`, fn: taskFn, done: false });
      state.stages.ambient.total = state.deferredQueue.length;
      if (state.ready && !state.deferredStarted) {
        scheduleDeferredAmbient();
      }
    }

    function scheduleDeferredAmbient() {
      if (state.deferredStarted) return;
      state.deferredStarted = true;
      const runNext = () => {
        const item = state.deferredQueue.find(t => !t.done);
        if (!item) {
          state.stages.ambient.status = 'done';
          render();
          notify('ambient_done', getSnapshot());
          return;
        }
        state.stages.ambient.status = 'loading';
        try { item.fn(); } catch (e) { item.error = e?.message || String(e); }
        item.done = true;
        state.stages.ambient.loaded = state.deferredQueue.filter(t => t.done).length;
        state.stages.ambient.total = state.deferredQueue.length;
        render();
        if (typeof requestIdleCallback === 'function') {
          requestIdleCallback(() => runNext(), { timeout: 600 });
        } else {
          setTimeout(runNext, 24);
        }
      };
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(() => runNext(), { timeout: 500 });
      } else {
        setTimeout(runNext, 32);
      }
    }

    function markReady() {
      if (state.failed) return;
      for (const def of STAGES) {
        if (!def.blocking) continue;
        const st = state.stages[def.id];
        if (st.total <= 0) st.total = 1;
        st.loaded = st.total;
        st.status = 'done';
      }
      state.ready = true;
      stopWatchdog();
      stopScriptTracking();
      render();
      if (typeof document !== 'undefined') {
        const notice = document.getElementById('startupNotice');
        if (notice) {
          notice.style.display = 'none';
          notice.hidden = true;
        }
      }
      notify('ready', getSnapshot());
      if (state.deferredQueue.length > 0) {
        scheduleDeferredAmbient();
      } else {
        state.stages.ambient.status = 'done';
      }
    }

    function checkWatchdog() {
      if (state.ready || state.failed) return;
      const elapsedSinceProgress = Date.now() - state.lastProgressAt;
      if (elapsedSinceProgress >= state.timeoutMs) {
        const pending = [];
        for (const [k, v] of state.trackedAssets.entries()) {
          if (!v.loaded && !v.failed) pending.push(k.split('/').pop());
        }
        const active = getActiveStage();
        markFailed(
          pending.length
            ? `載入逾時（${Math.round(state.timeoutMs / 1000)}s）：等待 ${pending.slice(0, 3).join(', ')} 回應`
            : `載入逾時（${Math.round(state.timeoutMs / 1000)}s）：${active.label} 尚未完成初始化`,
          { stage: active.id, code: 'BOOT_TIMEOUT', asset: pending[0] || null }
        );
      }
    }

    function startWatchdog(timeoutMs) {
      if (Number.isFinite(timeoutMs) && timeoutMs > 500) state.timeoutMs = timeoutMs;
      stopWatchdog();
      state.lastProgressAt = Date.now();
      state.watchdogTimer = setInterval(checkWatchdog, 1000);
    }

    function stopWatchdog() {
      if (state.watchdogTimer) {
        clearInterval(state.watchdogTimer);
        state.watchdogTimer = null;
      }
    }

    function stopScriptTracking() {
      if (state.observer) {
        try { state.observer.disconnect(); } catch {}
        state.observer = null;
      }
      if (state.pollTimer) {
        clearInterval(state.pollTimer);
        state.pollTimer = null;
      }
    }

    function init(options = {}) {
      if (options.onRetry) state.callbacks.onRetry = options.onRetry;
      if (options.onSafeMode) state.callbacks.onSafeMode = options.onSafeMode;
      if (options.onStart2D) state.callbacks.onStart2D = options.onStart2D;
      if (Number.isFinite(options.timeoutMs)) state.timeoutMs = options.timeoutMs;

      ensureDom();
      scanDocumentScripts();
      render();
      startWatchdog(state.timeoutMs);

      if (typeof document !== 'undefined' && !state.pollTimer && !state.ready) {
        state.pollTimer = setInterval(scanDocumentScripts, 120);
        if (typeof MutationObserver !== 'undefined' && !state.observer && document.documentElement) {
          state.observer = new MutationObserver(() => scanDocumentScripts());
          state.observer.observe(document.documentElement, { childList: true, subtree: true });
        }
        if (typeof root.addEventListener === 'function') {
          root.addEventListener('DOMContentLoaded', () => {
            scanDocumentScripts();
            if (!state.ready && !state.failed) completeStage('aircraft');
          }, { once: true });
          root.addEventListener('error', event => {
            if (state.ready || state.failed) return;
            const src = event?.target?.src || event?.filename;
            if (!src) return;
            try {
              const u = new URL(src, typeof location !== 'undefined' ? location.href : 'http://localhost/');
              if (typeof location !== 'undefined' && u.origin !== location.origin) return;
              if (u.pathname.startsWith('/cdn-cgi/')) return;
              const asset = u.pathname.split('/').pop();
              markFailed(
                event.message ? `初始化錯誤（${asset}）：${String(event.message).slice(0, 120)}` : `資源無法載入：${asset}`,
                { stage: classifyScript(u.pathname), asset: u.pathname }
              );
            } catch {}
          }, true);
        }
      }
      return getSnapshot();
    }

    function getSnapshot() {
      return {
        ready: state.ready,
        failed: state.failed,
        failureReason: state.failureReason,
        failureDetail: state.failureDetail,
        progress: getOverallProgress(),
        activeStage: getActiveStage().id,
        stages: Object.fromEntries(
          Object.entries(state.stages).map(([k, v]) => [k, { ...v }])
        ),
        deferredPending: state.deferredQueue.filter(t => !t.done).length
      };
    }

    function addListener(fn) {
      if (typeof fn === 'function') state.listeners.add(fn);
      return () => state.listeners.delete(fn);
    }

    function destroy() {
      stopWatchdog();
      stopScriptTracking();
      state.listeners.clear();
    }

    return {
      STAGES,
      init,
      registerAsset,
      markAssetLoaded,
      scanDocumentScripts,
      reportStageProgress,
      completeStage,
      markReady,
      markFailed,
      triggerSafeMode,
      deferAmbient,
      getSnapshot,
      getOverallProgress,
      addListener,
      destroy
    };
  }

  const instance = createBootLoader();
  root.SkyboundBoot = instance;
  if (typeof document !== 'undefined') {
    instance.init();
  }
  if (typeof module !== 'undefined') module.exports = instance;
})(typeof window !== 'undefined' ? window : globalThis);
