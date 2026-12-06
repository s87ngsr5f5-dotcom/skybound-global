'use strict';
/**
 * SKYBOUND 2.0 — 6-Stage Interactive Telemetry-Driven Tutorial (`window.SkyboundTutorial`)
 * Stages:
 *   1) 基本按鍵及視角操作 (Basic Controls & Camera)
 *   2) 地面滑行 (Ground Taxi)
 *   3) 跑道起飛 (Runway Takeoff)
 *   4) 高度與航向控制 (Altitude & Heading Control)
 *   5) 進場及降落 (Approach & Landing)
 *   6) 獨立完成飛行 (Solo Complete Flight)
 * Strictly advances on real flight/input telemetry — never fixed timers alone.
 */
(function (root) {
  const STORAGE_KEY = 'skybound.tutorial.v2';
  const RAD_TO_DEG = 180 / Math.PI;

  function wrapDeg(deg) {
    return ((deg % 360) + 360) % 360;
  }

  function angleDiffDeg(targetDeg, currentDeg) {
    let d = wrapDeg(targetDeg) - wrapDeg(currentDeg);
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  }

  function groundHeightOf(f, context) {
    if (context && typeof context.groundHeight === 'function') {
      return context.groundHeight(f.x, f.z);
    }
    if (typeof root.terrainHeight === 'function') {
      return root.terrainHeight(f.x, f.z);
    }
    if (typeof root.regionalHeight === 'function') {
      return root.regionalHeight(f.x, f.z);
    }
    return f?.departure?.elevation || 0;
  }

  function getAGL(f, context) {
    if (!f) return 0;
    const gearH = f.aircraft?.gearHeight || 0;
    return Math.max(0, (f.y || 0) - groundHeightOf(f, context) - gearH);
  }

  function hasEngineRunning(f) {
    if (!f) return false;
    if (Array.isArray(f.engines)) return f.engines.some(Boolean);
    return f.battery !== false;
  }

  const STAGE_DEFS = [
    {
      id: 1,
      key: 'basic_controls',
      title: '基本按鍵及視角操作',
      subtitle: 'Stage 1 · Controls & Camera',
      startType: 'runway',
      description: '測試操縱桿/鍵盤俯仰滾轉與油門輸入，並切換或移動觀察視角。',
      steps: [
        { id: 'input_axes', label: '操作俯仰／滾轉或方向舵輸入' },
        { id: 'input_throttle', label: '推拉油門（W / S 或滑桿）' },
        { id: 'camera_view', label: '切換飛行視角（C 鍵）或移動環視視角' }
      ]
    },
    {
      id: 2,
      key: 'ground_taxi',
      title: '地面滑行',
      subtitle: 'Stage 2 · Ground Taxi',
      startType: 'runway',
      description: '釋放停機煞車、以穩定低速滑行並使用方向舵轉向後停住。',
      steps: [
        { id: 'release_brake', label: '確認引擎啟動並釋放停機煞車（B 鍵）' },
        { id: 'taxi_roll', label: '維持 10–55 km/h 穩定滑行至少 35 公尺' },
        { id: 'taxi_steer_stop', label: '以 Q / E（方向舵）轉向修正後減速煞停' }
      ]
    },
    {
      id: 3,
      key: 'runway_takeoff',
      title: '跑道起飛',
      subtitle: 'Stage 3 · Runway Takeoff',
      startType: 'runway',
      description: '釋放煞車推滿油門加速，離地起飛並建立穩定爬升姿態。',
      steps: [
        { id: 'takeoff_power', label: '釋放煞車並將油門推至 75% 以上' },
        { id: 'liftoff', label: '加速並拉桿離地（速度 > 65 km/h）' },
        { id: 'climb_out', label: '維持正爬升率並爬升至離地 60 公尺以上' }
      ]
    },
    {
      id: 4,
      key: 'altitude_heading',
      title: '高度與航向控制',
      subtitle: 'Stage 4 · Altitude & Heading',
      startType: 'air',
      description: '轉向目標航向並爬升／保持在目標高度帶內穩定平飛。',
      steps: [
        { id: 'capture_heading', label: '對準目標航向（誤差 ±12° 內）' },
        { id: 'capture_altitude', label: '抵達目標高度（誤差 ±55 公尺內）' },
        { id: 'stabilize_both', label: '同時穩定保持目標航向與高度 3 秒' }
      ]
    },
    {
      id: 5,
      key: 'approach_landing',
      title: '進場及降落',
      subtitle: 'Stage 5 · Approach & Landing',
      startType: 'air',
      description: '建立進場構型（起落架與襟翼）、穩定下滑並安全觸地減速。',
      steps: [
        { id: 'approach_config', label: '放下起落架（G）與進場襟翼（F）並控制進場速度' },
        { id: 'glide_descent', label: '保持平穩下滑道（下降率 0.5–6.5 m/s）' },
        { id: 'safe_touchdown', label: '平穩觸地並減速至 22 km/h 以下' }
      ]
    },
    {
      id: 6,
      key: 'solo_flight',
      title: '獨立完成飛行',
      subtitle: 'Stage 6 · Solo Complete Flight',
      startType: 'runway',
      description: '無輔助獨立完成：起飛離場 → 飛越訓練航距 → 返場安全落地並停妥煞車。',
      steps: [
        { id: 'solo_takeoff', label: '獨立起飛並爬升至離地 150 公尺以上' },
        { id: 'solo_cruise', label: '飛行距離達 1,500 公尺以上' },
        { id: 'solo_land', label: '返回跑道安全落地（垂直速度 ≤ 5 m/s）' },
        { id: 'solo_park', label: '完全停住並拉起停機煞車（B 鍵）' }
      ]
    }
  ];

  function createTutorialSystem() {
    const state = {
      active: false,
      currentStageId: 1,
      stepDone: {},
      completedStages: {},
      telemetry: {
        axisInputObserved: false,
        throttleInputObserved: false,
        cameraInputObserved: false,
        lastCameraMode: null,
        lastPos: null,
        taxiDistM: 0,
        startHeadingDeg: null,
        maxHeadingDeltaDeg: 0,
        holdSteadySec: 0,
        wasAirborne: false,
        originPos: null,
        maxDistFromOriginM: 0,
        targetHeadingDeg: null,
        targetAltitudeM: null,
        lastTouchdownVs: null
      },
      lastHint: '',
      lastConfirmation: '',
      confirmationUntil: 0,
      stageCompletedAt: 0,
      listeners: new Set(),
      uiEl: null,
      visible: false
    };

    function loadProgress() {
      try {
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.completedStages === 'object') {
            state.completedStages = parsed.completedStages;
          }
        }
      } catch {}
    }

    function saveProgress() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({
            completedStages: state.completedStages,
            updatedAt: new Date().toISOString()
          }));
        }
      } catch {}
    }

    loadProgress();

    function notify(event, payload) {
      for (const fn of state.listeners) {
        try { fn(event, payload); } catch {}
      }
    }

    function resetTelemetry() {
      state.stepDone = {};
      state.stageCompletedAt = 0;
      state.lastHint = '';
      state.lastConfirmation = '';
      state.confirmationUntil = 0;
      state.telemetry = {
        axisInputObserved: false,
        throttleInputObserved: false,
        cameraInputObserved: false,
        lastCameraMode: null,
        lastPos: null,
        taxiDistM: 0,
        startHeadingDeg: null,
        maxHeadingDeltaDeg: 0,
        holdSteadySec: 0,
        wasAirborne: false,
        originPos: null,
        maxDistFromOriginM: 0,
        targetHeadingDeg: null,
        targetAltitudeM: null,
        lastTouchdownVs: null
      };
    }

    function getStageDef(stageId = state.currentStageId) {
      return STAGE_DEFS.find(s => s.id === Number(stageId)) || STAGE_DEFS[0];
    }

    function startStage(stageId = 1, opts = {}) {
      const def = getStageDef(stageId);
      state.currentStageId = def.id;
      state.active = true;
      state.visible = opts.showUI !== false;
      resetTelemetry();
      if (opts.flight) {
        initTelemetryFromFlight(opts.flight, opts.context);
      }
      renderUI();
      notify('stage_started', getState());
      return {
        stage: def,
        recommendedStart: def.startType
      };
    }

    function stop() {
      state.active = false;
      state.visible = false;
      renderUI();
      notify('stopped', getState());
    }

    function initTelemetryFromFlight(f, context) {
      if (!f) return;
      const t = state.telemetry;
      if (!t.originPos) t.originPos = { x: f.x || 0, y: f.y || 0, z: f.z || 0 };
      if (!t.lastPos) t.lastPos = { x: f.x || 0, z: f.z || 0 };
      const hdgDeg = wrapDeg((f.heading || 0) * RAD_TO_DEG);
      if (t.startHeadingDeg === null) t.startHeadingDeg = hdgDeg;
      if (t.targetHeadingDeg === null) {
        t.targetHeadingDeg = wrapDeg(hdgDeg + 30);
      }
      if (t.targetAltitudeM === null) {
        const ground = groundHeightOf(f, context);
        t.targetAltitudeM = Math.max(ground + 350, Math.round((f.y || ground + 350) + 120));
      }
    }

    function markStepDone(stepId, label) {
      if (state.stepDone[stepId]) return false;
      state.stepDone[stepId] = true;
      state.lastConfirmation = `✓ 完成：${label}`;
      state.confirmationUntil = Date.now() + 4500;
      notify('step_complete', { stageId: state.currentStageId, stepId, label });
      return true;
    }

    function recordInput(input = {}) {
      if (!state.active) return;
      const t = state.telemetry;
      if (Math.abs(input.pitch || 0) > 0.08 || Math.abs(input.roll || 0) > 0.08 || Math.abs(input.rudder || 0) > 0.08) {
        t.axisInputObserved = true;
      }
      if (Math.abs(input.throttle || 0) > 0.06 || input.throttleChanged) {
        t.throttleInputObserved = true;
      }
      if (input.cameraChanged || input.lookChanged) {
        t.cameraInputObserved = true;
      }
    }

    function recordCameraChange(mode) {
      if (!state.active) return;
      if (state.telemetry.lastCameraMode !== null && state.telemetry.lastCameraMode !== mode) {
        state.telemetry.cameraInputObserved = true;
      } else if (mode !== undefined) {
        state.telemetry.cameraInputObserved = true;
      }
      state.telemetry.lastCameraMode = mode;
    }

    function evaluateHints(f, input, context) {
      if (!f) return '';
      const agl = getAGL(f, context);
      const speed = Math.hypot(f.vx || 0, f.vz || 0);
      const enginesOn = hasEngineRunning(f);
      const throttleUp = (input?.throttle || 0) > 0.08 || (f.power || 0) > 0.15;

      if (f.ground && throttleUp && !enginesOn) {
        return '引擎尚未啟動！請先開啟電源與引擎再推油門。';
      }
      if (f.ground && f.parkingBrake && throttleUp && state.currentStageId !== 1) {
        return '停機煞車未釋放！請按 B 鍵釋放停機煞車後再滑行或起飛。';
      }
      if (f.stall) {
        return '失速警告！請立即壓低機鼻並推滿油門恢復空速。';
      }
      if (!f.ground && (f.pitch || 0) > 0.38) {
        return '仰角過大！請輕推機鼻（↓）避免失速。';
      }
      if (!f.ground && Math.abs(f.bank || 0) > 0.75 && state.currentStageId !== 1) {
        return '機身傾斜角過大！請回正副翼保持平穩。';
      }
      if (state.currentStageId === 2 && f.ground && speed > 20) {
        return '地面滑行過快！請收小油門並按空白鍵輕點煞車。';
      }
      if (state.currentStageId === 4 && !f.ground) {
        const t = state.telemetry;
        const hdgDeg = wrapDeg((f.heading || 0) * RAD_TO_DEG);
        const hErr = angleDiffDeg(t.targetHeadingDeg, hdgDeg);
        const aErr = (t.targetAltitudeM || 0) - (f.y || 0);
        if (Math.abs(hErr) > 14) {
          return `航向偏差 ${Math.round(Math.abs(hErr))}°（目標 ${Math.round(t.targetHeadingDeg)}°），請向${hErr > 0 ? '右' : '左'}轉修正。`;
        }
        if (Math.abs(aErr) > 60) {
          return `高度偏差 ${Math.round(Math.abs(aErr))} m（目標 ${Math.round(t.targetAltitudeM)} m），請${aErr > 0 ? '拉桿爬升' : '微壓機鼻下降'}。`;
        }
      }
      if (state.currentStageId === 5 && !f.ground) {
        if (agl < 180 && f.aircraft?.retract && !f.gear) {
          return '進場高度低於 180 m，請按 G 鍵放下起落架！';
        }
        if (agl < 120 && (f.vy || 0) < -6.5) {
          return '進場下降率過高！請適度帶桿拉高機鼻並補油門。';
        }
        if (speed > (f.aircraft?.approach || 55) + 42) {
          return '進場空速過快！請收油門、放襟翼（F）或使用減速板（空白鍵）。';
        }
      }
      if (state.currentStageId === 6 && f.ground && state.telemetry.wasAirborne && speed < 1.5 && !f.parkingBrake) {
        return '已安全停妥！請按 B 鍵拉起停機煞車完成本階段。';
      }
      return '';
    }

    function evaluate(f, dt = 0, context = {}) {
      if (!state.active || !f) return getState();
      const def = getStageDef();
      const t = state.telemetry;
      const input = context.input || {};
      const clampedDt = Math.max(0, Math.min(0.5, Number(dt) || 0));

      initTelemetryFromFlight(f, context);
      recordInput(input);
      if (context.cameraMode !== undefined) {
        if (t.lastCameraMode !== null && t.lastCameraMode !== context.cameraMode) {
          t.cameraInputObserved = true;
        }
        t.lastCameraMode = context.cameraMode;
      }
      if (Math.abs(context.lookDelta || 0) > 0.05) {
        t.cameraInputObserved = true;
      }

      const agl = getAGL(f, context);
      const speed = Number.isFinite(f.speed) ? f.speed : Math.hypot(f.vx || 0, f.vz || 0);
      const hdgDeg = wrapDeg((f.heading || 0) * RAD_TO_DEG);
      const enginesOn = hasEngineRunning(f);
      if (!f.ground || f.airborne) t.wasAirborne = true;

      if (t.lastPos) {
        const stepDist = Math.hypot((f.x || 0) - t.lastPos.x, (f.z || 0) - t.lastPos.z);
        if (f.ground && speed > 1) t.taxiDistM += stepDist;
        t.lastPos.x = f.x || 0;
        t.lastPos.z = f.z || 0;
      }
      if (t.originPos) {
        const distOrig = Math.hypot((f.x || 0) - t.originPos.x, (f.z || 0) - t.originPos.z);
        if (distOrig > t.maxDistFromOriginM) t.maxDistFromOriginM = distOrig;
      }
      if (t.startHeadingDeg !== null) {
        const hd = Math.abs(angleDiffDeg(hdgDeg, t.startHeadingDeg));
        if (hd > t.maxHeadingDeltaDeg) t.maxHeadingDeltaDeg = hd;
      }
      if (f.touchdown && Number.isFinite(f.touchdown.verticalSpeed)) {
        t.lastTouchdownVs = f.touchdown.verticalSpeed;
      }

      // Evaluate each stage strictly via live telemetry
      if (def.id === 1) {
        if (t.axisInputObserved) markStepDone('input_axes', def.steps[0].label);
        if (t.throttleInputObserved || (f.power || 0) > 0.12) markStepDone('input_throttle', def.steps[1].label);
        if (t.cameraInputObserved) markStepDone('camera_view', def.steps[2].label);
      } else if (def.id === 2) {
        if (enginesOn && !f.parkingBrake) markStepDone('release_brake', def.steps[0].label);
        if (state.stepDone.release_brake && f.ground && speed >= 3 && speed <= 20 && t.taxiDistM >= 35) {
          markStepDone('taxi_roll', def.steps[1].label);
        }
        if (state.stepDone.taxi_roll && f.ground && (t.maxHeadingDeltaDeg >= 8 || Math.abs(input.rudder || 0) > 0.15) && speed < 2.0) {
          markStepDone('taxi_steer_stop', def.steps[2].label);
        }
      } else if (def.id === 3) {
        if (enginesOn && !f.parkingBrake && (f.power || 0) >= 0.72) {
          markStepDone('takeoff_power', def.steps[0].label);
        }
        if (state.stepDone.takeoff_power && !f.ground && speed > 18) {
          markStepDone('liftoff', def.steps[1].label);
        }
        if (state.stepDone.liftoff && !f.ground && agl >= 60 && (f.vy || 0) > 0.8 && (f.pitch || 0) >= 0.02) {
          markStepDone('climb_out', def.steps[2].label);
        }
      } else if (def.id === 4) {
        const hErr = Math.abs(angleDiffDeg(t.targetHeadingDeg, hdgDeg));
        const aErr = Math.abs((t.targetAltitudeM || 0) - (f.y || 0));
        const hdgOk = !f.ground && hErr <= 12 && Math.abs(f.bank || 0) <= 0.56;
        const altOk = !f.ground && aErr <= 55;
        if (hdgOk) markStepDone('capture_heading', def.steps[0].label);
        if (altOk) markStepDone('capture_altitude', def.steps[1].label);
        if (hdgOk && altOk) {
          t.holdSteadySec += clampedDt;
          if (t.holdSteadySec >= 3.0) {
            markStepDone('stabilize_both', def.steps[2].label);
          }
        } else {
          t.holdSteadySec = Math.max(0, t.holdSteadySec - clampedDt * 0.5);
        }
      } else if (def.id === 5) {
        const gearReady = !f.aircraft?.retract || Boolean(f.gear);
        const flapsReady = (f.flaps || 0) >= 1 || f.aircraft?.helicopter;
        const speedReady = speed <= (f.aircraft?.approach || 55) + 42;
        if (gearReady && flapsReady && speedReady) {
          markStepDone('approach_config', def.steps[0].label);
        }
        if (!f.ground && (f.vy || 0) < -0.4 && (f.vy || 0) > -7.0 && Math.abs(f.bank || 0) < 0.45) {
          markStepDone('glide_descent', def.steps[1].label);
        }
        const safeTouch = (f.landed || (f.ground && t.wasAirborne)) && !f.ended &&
          (t.lastTouchdownVs === null || Math.abs(t.lastTouchdownVs) <= 4.5);
        if (safeTouch && speed <= 6.2) {
          markStepDone('safe_touchdown', def.steps[2].label);
        }
      } else if (def.id === 6) {
        if (!f.ground && agl >= 150) {
          markStepDone('solo_takeoff', def.steps[0].label);
        }
        if (state.stepDone.solo_takeoff && t.maxDistFromOriginM >= 1500) {
          markStepDone('solo_cruise', def.steps[1].label);
        }
        const safeLand = (f.landed || (f.ground && t.wasAirborne)) && !f.ended &&
          (t.lastTouchdownVs === null || Math.abs(t.lastTouchdownVs) <= 5.0);
        if (state.stepDone.solo_cruise && safeLand) {
          markStepDone('solo_land', def.steps[2].label);
        }
        if (state.stepDone.solo_land && f.ground && speed < 1.5 && f.parkingBrake) {
          markStepDone('solo_park', def.steps[3].label);
        }
      }

      state.lastHint = evaluateHints(f, input, context);

      const allDone = def.steps.every(s => Boolean(state.stepDone[s.id]));
      if (allDone && !state.stageCompletedAt) {
        state.stageCompletedAt = Date.now();
        state.completedStages[def.id] = {
          completedAt: new Date().toISOString(),
          key: def.key
        };
        state.lastConfirmation = `🎉 恭喜完成第 ${def.id} 關：${def.title}！`;
        state.confirmationUntil = Date.now() + 8000;
        saveProgress();
        notify('stage_complete', { stageId: def.id, state: getState() });
      }

      renderUI();
      return getState();
    }

    function ensureStyles() {
      if (typeof document === 'undefined' || document.getElementById('skyboundTutorialStyles')) return;
      const style = document.createElement('style');
      style.id = 'skyboundTutorialStyles';
      style.textContent = `
        #skyboundTutorialCard{position:fixed;top:64px;right:14px;z-index:55;width:min(330px,92vw);background:rgba(13,20,30,0.92);border:1px solid rgba(101,220,255,0.38);border-radius:12px;padding:12px 14px;color:#e8f4fc;font:13px/1.45 system-ui,-apple-system,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,0.55);pointer-events:auto}
        #skyboundTutorialCard[hidden]{display:none!important}
        .tut-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}
        .tut-title{font-weight:800;font-size:14px;color:#f8fafc}
        .tut-sub{font-size:11px;color:#7dd3fc;display:block}
        .tut-close{background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);color:#fff;border-radius:6px;padding:2px 7px;cursor:pointer;font-size:12px}
        .tut-pills{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin:6px 0 8px}
        .tut-pill{padding:4px 0;font-size:11px;font-weight:700;border-radius:6px;border:1px solid rgba(148,163,184,0.3);background:rgba(30,41,59,0.7);color:#cbd5e1;cursor:pointer;text-align:center}
        .tut-pill.active{border-color:#38bdf8;background:#0c4a6e;color:#fff}
        .tut-pill.done{border-color:#22c55e;background:#14532d;color:#bbf7d0}
        .tut-steps{list-style:none;padding:0;margin:8px 0;display:grid;gap:5px}
        .tut-steps li{display:flex;align-items:flex-start;gap:6px;font-size:12px;padding:5px 7px;border-radius:7px;background:rgba(20,32,46,0.75);border:1px solid rgba(148,163,184,0.15)}
        .tut-steps li.done{border-color:rgba(74,222,128,0.45);background:rgba(20,83,45,0.45);color:#bbf7d0}
        .tut-confirm{margin:6px 0;padding:6px 8px;border-radius:7px;background:rgba(20,83,45,0.75);border:1px solid #4ade80;color:#dcfce7;font-size:12px;font-weight:600}
        .tut-hint{margin:6px 0;padding:6px 8px;border-radius:7px;background:rgba(120,53,15,0.78);border:1px solid #fbbf24;color:#fef3c7;font-size:12px}
        .tut-meta{font-size:11px;color:#94a3b8;margin-top:4px;font-family:monospace}
        .tut-actions{display:flex;gap:6px;justify-content:flex-end;margin-top:8px}
        .tut-actions button{padding:5px 10px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;border:1px solid rgba(125,211,252,0.35);background:#163850;color:#e0f2fe}
        .tut-actions button.primary{background:#f8c751;color:#111827;border:none}
      `;
      (document.head || document.documentElement).appendChild(style);
    }

    function renderUI() {
      if (typeof document === 'undefined') return;
      if (!state.visible && !state.uiEl) return;
      ensureStyles();
      if (!state.uiEl) {
        const el = document.createElement('section');
        el.id = 'skyboundTutorialCard';
        el.setAttribute('aria-label', '6 階段互動飛行教學');
        document.body?.appendChild(el);
        state.uiEl = el;
      }
      const el = state.uiEl;
      el.hidden = !state.visible;
      if (!state.visible) return;

      const def = getStageDef();
      const stageDone = Boolean(state.stageCompletedAt);
      const showConfirm = state.lastConfirmation && Date.now() <= state.confirmationUntil;
      const pillsHtml = STAGE_DEFS.map(s => {
        const cls = ['tut-pill'];
        if (s.id === def.id) cls.push('active');
        if (state.completedStages[s.id]) cls.push('done');
        return `<button type="button" class="${cls.join(' ')}" data-tut-stage="${s.id}">${s.id}</button>`;
      }).join('');

      const stepsHtml = def.steps.map(step => {
        const ok = Boolean(state.stepDone[step.id]);
        return `<li class="${ok ? 'done' : ''}"><span>${ok ? '✓' : '·'}</span><span>${step.label}</span></li>`;
      }).join('');
      const isTouch = typeof document !== 'undefined' && document.body?.classList?.contains('mobile-mode');
      const deviceTip = isTouch
        ? '觸控模式：左搖桿俯仰滾轉 · 右側滑桿油門與方向舵 · 點「視角」切換鏡頭'
        : '鍵盤／手把：W·S 油門 · 方向鍵俯仰滾轉 · Q·E 方向舵 · B 停機煞車 · C 視角（遊戲控制提示）';

      let metaLine = '';
      if (def.id === 2) metaLine = `滑行距離：${Math.round(state.telemetry.taxiDistM)} / 35 m`;
      else if (def.id === 4) metaLine = `目標航向 ${Math.round(state.telemetry.targetHeadingDeg || 0)}° · 目標高度 ${Math.round(state.telemetry.targetAltitudeM || 0)} m · 穩定 ${state.telemetry.holdSteadySec.toFixed(1)}/3.0s`;
      else if (def.id === 6) metaLine = `最遠航距：${Math.round(state.telemetry.maxDistFromOriginM)} / 1500 m`;

      el.innerHTML = `
        <div class="tut-head">
          <div><span class="tut-sub">${def.subtitle}</span><span class="tut-title">${def.id}. ${def.title}</span></div>
          <button type="button" class="tut-close" data-tut-close>✕</button>
        </div>
        <div class="tut-pills">${pillsHtml}</div>
        <div style="font-size:12px;color:#cbd5e1">${def.description}</div>
        <div style="font-size:11px;color:#9bacbf;margin-top:4px">${deviceTip}</div>
        <ul class="tut-steps">${stepsHtml}</ul>
        ${showConfirm ? `<div class="tut-confirm">${state.lastConfirmation}</div>` : ''}
        ${state.lastHint ? `<div class="tut-hint">💡 ${state.lastHint}</div>` : ''}
        ${metaLine ? `<div class="tut-meta">${metaLine}</div>` : ''}
        <div class="tut-actions">
          <button type="button" data-tut-retry>重試本關</button>
          ${stageDone && def.id < 6 ? '<button type="button" class="primary" data-tut-next>下一關 →</button>' : ''}
        </div>
      `;

      el.querySelector('[data-tut-close]').onclick = () => stop();
      el.querySelector('[data-tut-retry]').onclick = () => startStage(def.id, { showUI: true });
      const nextBtn = el.querySelector('[data-tut-next]');
      if (nextBtn) nextBtn.onclick = () => startStage(def.id + 1, { showUI: true });
      el.querySelectorAll('[data-tut-stage]').forEach(btn => {
        btn.onclick = () => startStage(Number(btn.dataset.tutStage), { showUI: true });
      });
    }

    function getState() {
      const def = getStageDef();
      return {
        active: state.active,
        visible: state.visible,
        stageId: def.id,
        stageKey: def.key,
        stageTitle: def.title,
        recommendedStart: def.startType,
        steps: def.steps.map(s => ({ ...s, done: Boolean(state.stepDone[s.id]) })),
        completedCount: def.steps.filter(s => state.stepDone[s.id]).length,
        totalSteps: def.steps.length,
        stageCompleted: Boolean(state.stageCompletedAt),
        completedStages: { ...state.completedStages },
        hint: state.lastHint,
        confirmation: Date.now() <= state.confirmationUntil ? state.lastConfirmation : '',
        telemetry: { ...state.telemetry }
      };
    }

    function addListener(fn) {
      if (typeof fn === 'function') state.listeners.add(fn);
      return () => state.listeners.delete(fn);
    }

    function resetProgress() {
      state.completedStages = {};
      saveProgress();
      renderUI();
    }

    return {
      STAGE_DEFS,
      startStage,
      stop,
      evaluate,
      recordInput,
      recordCameraChange,
      getState,
      isActive: () => Boolean(state.active),
      getProgress: () => {
        const out = {};
        for (const s of STAGE_DEFS) {
          out[s.id] = { completed: Boolean(state.completedStages[s.id]), completedAt: state.completedStages[s.id] || null };
        }
        return out;
      },
      getStages: () => STAGE_DEFS.map(s => ({ ...s, completed: Boolean(state.completedStages[s.id]) })),
      resetProgress,
      addListener,
      setVisible(v) { state.visible = Boolean(v); renderUI(); }
    };
  }

  const instance = createTutorialSystem();
  root.SkyboundTutorial = instance;
  if (typeof module !== 'undefined') module.exports = instance;
})(typeof window !== 'undefined' ? window : globalThis);
