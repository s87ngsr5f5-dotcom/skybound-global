'use strict';
/**
 * SKYBOUND 2.0 — Deterministic Mission State Machine (`window.SkyboundMissionSM`)
 * States:
 *   PREFLIGHT -> TAXI -> TAKEOFF -> CRUISE -> APPROACH -> LANDED -> PARKED -> SERVICE -> DEBRIEF
 *   plus FAILED (with exact failure reason + instant retry)
 * Enforces deterministic transitions with zero contradictory conditions or post-completion softlocks.
 */
(function (root) {
  const STATES = Object.freeze({
    PREFLIGHT: 'PREFLIGHT',
    TAXI: 'TAXI',
    TAKEOFF: 'TAKEOFF',
    CRUISE: 'CRUISE',
    APPROACH: 'APPROACH',
    LANDED: 'LANDED',
    PARKED: 'PARKED',
    SERVICE: 'SERVICE',
    DEBRIEF: 'DEBRIEF',
    FAILED: 'FAILED'
  });

  const VALID_TRANSITIONS = Object.freeze({
    [STATES.PREFLIGHT]: [STATES.TAXI, STATES.TAKEOFF, STATES.CRUISE, STATES.FAILED],
    [STATES.TAXI]: [STATES.TAKEOFF, STATES.CRUISE, STATES.FAILED],
    [STATES.TAKEOFF]: [STATES.CRUISE, STATES.APPROACH, STATES.LANDED, STATES.FAILED],
    [STATES.CRUISE]: [STATES.APPROACH, STATES.LANDED, STATES.DEBRIEF, STATES.FAILED],
    [STATES.APPROACH]: [STATES.CRUISE, STATES.LANDED, STATES.DEBRIEF, STATES.FAILED],
    [STATES.LANDED]: [STATES.PARKED, STATES.SERVICE, STATES.DEBRIEF, STATES.FAILED],
    [STATES.PARKED]: [STATES.SERVICE, STATES.DEBRIEF, STATES.FAILED],
    [STATES.SERVICE]: [STATES.DEBRIEF, STATES.FAILED],
    [STATES.DEBRIEF]: [], // Terminal until retry/new flight
    [STATES.FAILED]: []   // Terminal until retry/new flight
  });

  const STATE_META = Object.freeze({
    [STATES.PREFLIGHT]: { label: '起飛前準備', en: 'PREFLIGHT', color: '#94a3b8' },
    [STATES.TAXI]: { label: '地面滑行', en: 'TAXI', color: '#38bdf8' },
    [STATES.TAKEOFF]: { label: '跑道起飛', en: 'TAKEOFF', color: '#22d3ee' },
    [STATES.CRUISE]: { label: '航路巡航', en: 'CRUISE', color: '#4ade80' },
    [STATES.APPROACH]: { label: '進場降落', en: 'APPROACH', color: '#fbbf24' },
    [STATES.LANDED]: { label: '已落地減速', en: 'LANDED', color: '#a3e635' },
    [STATES.PARKED]: { label: '停機就位', en: 'PARKED', color: '#34d399' },
    [STATES.SERVICE]: { label: '地勤／下客服務', en: 'SERVICE', color: '#60a5fa' },
    [STATES.DEBRIEF]: { label: '任務完成結算', en: 'DEBRIEF', color: '#facc15' },
    [STATES.FAILED]: { label: '任務失敗', en: 'FAILED', color: '#f87171' }
  });

  function canTransition(from, to) {
    if (!from) return Boolean(STATES[to]);
    if (from === to) return true;
    const allowed = VALID_TRANSITIONS[from];
    return Array.isArray(allowed) && allowed.includes(to);
  }

  function resolveFailureReason(f, explicitReason) {
    if (explicitReason) return String(explicitReason);
    if (!f) return '任務中斷';
    if (f.missionFailureReason) return f.missionFailureReason;
    if (f.failReason) return f.failReason;
    if (f.endedReason) return f.endedReason;
    if (f.crashedBuilding) return '碰撞建築物墜毀';
    if (Number.isFinite(f.fuel) && f.fuel <= 0) return '燃油耗盡';
    if (f.touchdown && Number.isFinite(f.touchdown.verticalSpeed) && Math.abs(f.touchdown.verticalSpeed) > 6.5) {
      return `落地衝擊過大 (${Math.abs(f.touchdown.verticalSpeed).toFixed(1)} m/s)`;
    }
    if (f.climbLesson?.failed) return '巡航高度或條件失敗';
    return '飛行事故或超出安全包絡線';
  }

  function hasEngineOn(f) {
    if (!f) return false;
    if (Array.isArray(f.engines)) return f.engines.some(Boolean);
    return f.battery !== false;
  }

  function requiresService(f) {
    return Boolean(f && (f.mission === 'passenger' || f.mission === 'cargo' || f.service));
  }

  function isServiceComplete(f) {
    if (!f) return true;
    if (!requiresService(f)) return true;
    if (f.mission === 'passenger' && f.service) {
      return !hasEngineOn(f) && f.service.delivered === f.passengers && !f.service.door && !f.bridge;
    }
    if (f.mission === 'cargo') {
      return !hasEngineOn(f) && Boolean(f.loadedAtDeparture) && !f.pallets?.some(Boolean) && !f.noseDoor && !f.sideDoor;
    }
    return true;
  }

  function computeGuidance(f, nextState) {
    if (!f) return '';
    switch (nextState) {
      case STATES.PREFLIGHT:
        if (!f.battery) return '請開啟主電源與引擎';
        if (!hasEngineOn(f)) return '請啟動引擎準備滑行或起飛';
        if (f.parkingBrake) return '引擎就緒，請釋放停機煞車 (B)';
        return '推油門開始移動';
      case STATES.TAXI:
        return '依循滑行道前往跑道端';
      case STATES.TAKEOFF:
        return f.parkingBrake ? '請釋放停機煞車 (B) 並推滿油門起飛' : '保持跑道中線加速至離地速度';
      case STATES.CRUISE:
        return '依航路導航飛行並維持巡航高度';
      case STATES.APPROACH:
        return '對準跑道下滑道，準備放下起落架與襟翼';
      case STATES.LANDED:
        return '保持中線減速，前往停機坪';
      case STATES.PARKED:
        return requiresService(f) ? '已停妥，請拉起停機煞車並關閉引擎' : '已停妥，準備進入任務結算';
      case STATES.SERVICE:
        return f.mission === 'cargo' ? '請開啟貨門並卸載貨物' : '請接通空橋讓旅客下機並關閉空橋';
      case STATES.DEBRIEF:
        return f.missionResult || '任務順利完成';
      case STATES.FAILED:
        return f.missionFailureReason || '任務失敗，可立即重試';
      default:
        return '';
    }
  }

  function evaluateNextState(f) {
    if (!f) return STATES.PREFLIGHT;
    const cur = f.missionState;
    // Terminal lock: never regress out of DEBRIEF or FAILED
    if (cur === STATES.DEBRIEF || cur === STATES.FAILED) return cur;

    if (f.ended || f.climbLesson?.failed || (Number.isFinite(f.fuel) && f.fuel <= 0 && !f.landed)) {
      return STATES.FAILED;
    }
    if (f.finished) {
      return STATES.DEBRIEF;
    }

    const gs = Math.hypot(f.vx || 0, f.vz || 0);
    const stopped = gs < 1.2;

    if (f.landed) {
      const atGate = Boolean(
        f.awaitingService ||
        (f.approach && f.lesson === 'free' && stopped && f.parkingBrake) ||
        (f.arrivalTaxi && f.taxiIndex >= f.arrivalTaxi.length - 1 && stopped && f.parkingBrake)
      );
      if (atGate) {
        if (requiresService(f) && !isServiceComplete(f)) {
          return (!hasEngineOn(f) && (f.bridge || f.service?.door || f.noseDoor || f.sideDoor || f.awaitingService))
            ? STATES.SERVICE
            : STATES.PARKED;
        }
        return STATES.PARKED;
      }
      return STATES.LANDED;
    }

    if (f.airborne || !f.ground) {
      if (f.phase === 'approach' || (Array.isArray(f.route) && f.route.length > 0 && f.waypoint >= f.route.length - 1)) {
        return STATES.APPROACH;
      }
      return STATES.CRUISE;
    }

    // On ground before liftoff
    if (f.phase === 'takeoff' || (f.start === 'runway' && (!f.parkingBrake || gs > 2.5 || (f.power || 0) > 0.2))) {
      return STATES.TAKEOFF;
    }
    if (f.phase === 'taxi' || (f.start === 'cold' && hasEngineOn(f) && (!f.parkingBrake || gs > 0.6))) {
      return STATES.TAXI;
    }
    return STATES.PREFLIGHT;
  }

  function createController() {
    const listeners = new Set();
    let retryHandler = null;
    let bannerEl = null;

    function notify(event, payload) {
      for (const fn of listeners) {
        try { fn(event, payload); } catch {}
      }
    }

    function ensureHistory(f) {
      if (!Array.isArray(f.missionHistory)) f.missionHistory = [];
    }

    function initFlight(f, opts = {}) {
      if (!f) return null;
      const initial = f.start === 'air' ? STATES.CRUISE : f.start === 'runway' ? STATES.PREFLIGHT : STATES.PREFLIGHT;
      f.missionState = initial;
      f.missionFailureReason = null;
      f.missionResult = null;
      f.missionHistory = [{ state: initial, at: Date.now(), reason: 'flight_init' }];
      f.missionGuidance = computeGuidance(f, initial);
      if (typeof opts.onRetry === 'function') retryHandler = opts.onRetry;
      renderBanner(f);
      notify('init', getSnapshot(f));
      return f.missionState;
    }

    function step(f, opts = {}) {
      if (!f) return null;
      if (!f.missionState) initFlight(f, opts);
      const prev = f.missionState;
      if (prev === STATES.DEBRIEF || prev === STATES.FAILED) {
        // Post-completion softlock guard: ensure awaitingService is always cleared on terminal state
        if (f.awaitingService) f.awaitingService = false;
        return prev;
      }

      const candidate = evaluateNextState(f);
      if (candidate !== prev && canTransition(prev, candidate)) {
        f.missionState = candidate;
        ensureHistory(f);
        if (candidate === STATES.FAILED) {
          f.missionFailureReason = resolveFailureReason(f, opts.reason);
          f.finished = true;
          f.awaitingService = false;
        } else if (candidate === STATES.DEBRIEF) {
          f.finished = true;
          f.awaitingService = false;
          f.missionResult = f.missionResult || f.contract?.result || '任務完成';
        }
        f.missionHistory.push({
          from: prev,
          state: candidate,
          at: Date.now(),
          reason: candidate === STATES.FAILED ? f.missionFailureReason : 'telemetry'
        });
        f.missionGuidance = computeGuidance(f, candidate);
        renderBanner(f);
        notify('transition', { from: prev, to: candidate, snapshot: getSnapshot(f) });
      } else {
        f.missionGuidance = computeGuidance(f, f.missionState);
      }
      return f.missionState;
    }

    function fail(f, reason) {
      if (!f) return null;
      if (!f.missionState) initFlight(f);
      if (f.missionState === STATES.DEBRIEF || f.missionState === STATES.FAILED) {
        return f.missionState;
      }
      const prev = f.missionState;
      f.ended = true;
      f.finished = true;
      f.awaitingService = false;
      f.missionFailureReason = resolveFailureReason(f, reason);
      f.failReason = f.missionFailureReason;
      f.missionState = STATES.FAILED;
      ensureHistory(f);
      f.missionHistory.push({ from: prev, state: STATES.FAILED, at: Date.now(), reason: f.missionFailureReason });
      f.missionGuidance = computeGuidance(f, STATES.FAILED);
      renderBanner(f);
      notify('failed', { from: prev, reason: f.missionFailureReason, snapshot: getSnapshot(f) });
      return STATES.FAILED;
    }

    function complete(f, resultText = '任務完成') {
      if (!f) return null;
      if (!f.missionState) initFlight(f);
      if (f.missionState === STATES.FAILED || f.missionState === STATES.DEBRIEF) {
        return f.missionState;
      }
      const prev = f.missionState;
      f.finished = true;
      f.awaitingService = false;
      f.missionResult = resultText;
      f.missionState = STATES.DEBRIEF;
      ensureHistory(f);
      f.missionHistory.push({ from: prev, state: STATES.DEBRIEF, at: Date.now(), reason: resultText });
      f.missionGuidance = computeGuidance(f, STATES.DEBRIEF);
      renderBanner(f);
      notify('completed', { from: prev, result: resultText, snapshot: getSnapshot(f) });
      return STATES.DEBRIEF;
    }

    function setRetryHandler(fn) {
      if (typeof fn === 'function') retryHandler = fn;
    }

    function retry() {
      hideBanner();
      if (typeof retryHandler === 'function') {
        retryHandler();
        return true;
      }
      if (typeof document !== 'undefined') {
        const retryBtn = document.getElementById('retryLanding') || document.getElementById('tacticalRetry') || document.getElementById('fly');
        if (retryBtn && typeof retryBtn.click === 'function') {
          retryBtn.click();
          return true;
        }
      }
      return false;
    }

    function hideBanner() {
      if (bannerEl) bannerEl.hidden = true;
    }

    function renderBanner(f) {
      if (typeof document === 'undefined' || !f) return;
      if (f.missionState !== STATES.FAILED) {
        if (bannerEl) bannerEl.hidden = true;
        return;
      }
      if (!bannerEl) {
        bannerEl = document.createElement('div');
        bannerEl.id = 'missionSmFailedBanner';
        bannerEl.style.cssText = 'position:fixed;left:50%;top:16%;transform:translateX(-50%);z-index:88;max-width:min(420px,92vw);background:rgba(28,12,16,0.95);border:1px solid #f87171;border-radius:14px;padding:16px 20px;color:#fee2e2;box-shadow:0 20px 50px rgba(0,0,0,0.7);text-align:center;font:14px/1.5 system-ui,-apple-system,sans-serif';
        document.body?.appendChild(bannerEl);
      }
      bannerEl.hidden = false;
      bannerEl.innerHTML = `
        <div style="font-size:16px;font-weight:800;color:#fca5a5;margin-bottom:6px">任務失敗 (${STATES.FAILED})</div>
        <div style="font-size:13px;color:#fecaca;margin-bottom:12px" data-msm-reason></div>
        <div style="display:flex;gap:8px;justify-content:center">
          <button type="button" data-msm-retry style="background:#f8c751;color:#111827;border:none;border-radius:8px;padding:8px 16px;font-weight:800;cursor:pointer">立即重試</button>
          <button type="button" data-msm-close style="background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:8px;padding:8px 12px;cursor:pointer">關閉</button>
        </div>
      `;
      bannerEl.querySelector('[data-msm-reason]').textContent = f.missionFailureReason || '飛行中斷';
      bannerEl.querySelector('[data-msm-retry]').onclick = () => retry();
      bannerEl.querySelector('[data-msm-close]').onclick = () => hideBanner();
    }

    function getSnapshot(f) {
      if (!f) return null;
      const st = f.missionState || STATES.PREFLIGHT;
      return {
        state: st,
        meta: STATE_META[st] || STATE_META.PREFLIGHT,
        guidance: f.missionGuidance || computeGuidance(f, st),
        failureReason: f.missionFailureReason || null,
        result: f.missionResult || null,
        finished: Boolean(f.finished),
        history: Array.isArray(f.missionHistory) ? [...f.missionHistory] : []
      };
    }

    function addListener(fn) {
      if (typeof fn === 'function') listeners.add(fn);
      return () => listeners.delete(fn);
    }

    return {
      STATES,
      VALID_TRANSITIONS,
      STATE_META,
      canTransition,
      initFlight,
      step,
      fail,
      complete,
      retry,
      setRetryHandler,
      hideBanner,
      getSnapshot,
      getState: f => f?.missionState || STATES.PREFLIGHT,
      addListener
    };
  }

  const instance = createController();
  root.SkyboundMissionSM = instance;
  if (typeof module !== 'undefined') module.exports = instance;
})(typeof window !== 'undefined' ? window : globalThis);
