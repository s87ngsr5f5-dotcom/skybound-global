'use strict';
(function(root, factory){
  const controlsLib = (typeof module !== 'undefined' && module.exports)
    ? require('./controls.js')
    : (root.SkyboundControls || root);
  const api = factory(root, controlsLib);
  if(typeof module !== 'undefined' && module.exports) module.exports = api;
  if(root && typeof root === 'object') root.SkyboundInput = api;
})(typeof window !== 'undefined' ? window : globalThis, function(root, controlsLib){

  const STORAGE_KEY = 'skybound.controls.v2';
  const MODE_STORAGE_KEY = 'skybound.controlMode.v1';
  const SIM_TICK = 1 / 120;

  const CONTROL_MODES = controlsLib.CONTROL_MODES || {
    simple:   { id: 'simple',   label: '簡易', sensitivity: 0.68, deadzone: 0.14, keepBank: false, autoLevel: true,  autoCoordination: true,  attitudeAssist: true,  expo: 0.45, maneuverScale: 0.95 },
    standard: { id: 'standard', label: '標準', sensitivity: 0.78, deadzone: 0.12, keepBank: false, autoLevel: true,  autoCoordination: true,  attitudeAssist: false, expo: 0.28, maneuverScale: 1.05 },
    pro:      { id: 'pro',      label: '專業', sensitivity: 0.95, deadzone: 0.06, keepBank: true,  autoLevel: false, autoCoordination: false, attitudeAssist: false, expo: 0.18, maneuverScale: 1.15 }
  };

  const ACTION_META = Object.freeze({
    // Hold axes & continuous holds
    ArrowUp:       { kind: 'hold',    label: '抬頭／俯仰',     category: 'axis' },
    ArrowDown:     { kind: 'hold',    label: '低頭／俯仰',     category: 'axis' },
    ArrowLeft:     { kind: 'hold',    label: '左坡度',         category: 'axis' },
    ArrowRight:    { kind: 'hold',    label: '右坡度',         category: 'axis' },
    KeyQ:          { kind: 'hold',    label: '左舵',           category: 'axis' },
    KeyE:          { kind: 'hold',    label: '右舵',           category: 'axis' },
    KeyX:          { kind: 'hold',    label: '抬頭配平／熱焰', category: 'axis' },
    KeyZ:          { kind: 'hold',    label: '低頭配平',       category: 'axis' },
    Space:         { kind: 'hold',    label: '煞車／減速板',   category: 'hold' },
    Numpad4:       { kind: 'hold',    label: '左坡度 (Num)',   category: 'axis' },
    Numpad6:       { kind: 'hold',    label: '右坡度 (Num)',   category: 'axis' },
    Numpad8:       { kind: 'hold',    label: '抬頭 (Num)',     category: 'axis' },
    Numpad2:       { kind: 'hold',    label: '低頭 (Num)',     category: 'axis' },
    Numpad0:       { kind: 'hold',    label: '左舵 (Num)',     category: 'axis' },
    NumpadEnter:   { kind: 'hold',    label: '右舵 (Num)',     category: 'axis' },
    NumpadDecimal: { kind: 'hold',    label: '煞車 (Num)',     category: 'hold' },
    // Toggle actions (never repeat on key hold)
    KeyC:          { kind: 'toggle',  label: '切換視角',       category: 'view' },
    KeyF:          { kind: 'toggle',  label: '襟翼',           category: 'system' },
    KeyG:          { kind: 'toggle',  label: '起落架',         category: 'system' },
    KeyP:          { kind: 'toggle',  label: '暫停',           category: 'sim' },
    KeyB:          { kind: 'toggle',  label: '停機煞車',       category: 'system' },
    KeyL:          { kind: 'toggle',  label: '燈光',           category: 'system' },
    KeyJ:          { kind: 'toggle',  label: '自動輔助',       category: 'autopilot' },
    KeyH:          { kind: 'toggle',  label: '姿態儀',         category: 'view' },
    KeyO:          { kind: 'toggle',  label: '尾鉤',           category: 'system' },
    KeyT:          { kind: 'toggle',  label: '雨刷／換靶',     category: 'system' },
    KeyN:          { kind: 'toggle',  label: '座艙視角',       category: 'view' },
    // One-shot actions (never repeat on key hold)
    KeyI:          { kind: 'oneshot', label: '啟動引擎 1',     category: 'system' },
    KeyV:          { kind: 'oneshot', label: '回正坡度',       category: 'flight' },
    KeyR:          { kind: 'oneshot', label: '重飛',           category: 'sim' },
    Home:          { kind: 'oneshot', label: '視角回正',       category: 'view' },
    KeyM:          { kind: 'oneshot', label: '發射武器／導航', category: 'combat' },
    KeyK:          { kind: 'oneshot', label: '機砲射擊',       category: 'combat' }
  });

  const BINDING_LABELS = Object.freeze({
    ArrowUp: '抬頭',
    ArrowDown: '低頭',
    ArrowLeft: '左坡度',
    ArrowRight: '右坡度',
    KeyQ: '左舵',
    KeyE: '右舵',
    KeyX: '抬頭配平',
    KeyZ: '低頭配平',
    Space: '煞車',
    KeyC: '切換視角',
    KeyF: '襟翼',
    KeyG: '起落架',
    KeyP: '暫停',
    KeyR: '重飛',
    KeyB: '停機煞車',
    KeyI: '引擎 1',
    KeyL: '燈光',
    KeyV: '回正坡度'
  });

  const FLIGHT_CONTROL_CODES = new Set([
    ...Object.keys(ACTION_META),
    'KeyW', 'KeyS', 'KeyA', 'KeyD',
    'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
    'PageUp', 'PageDown', 'NumpadAdd', 'NumpadSubtract'
  ]);

  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

  function readStorage(key){
    try { return root.localStorage?.getItem(key) ?? null; } catch { return null; }
  }
  function writeStorage(key, val){
    try { root.localStorage?.setItem(key, val); } catch {}
  }

  function loadSettings(){
    let saved = {};
    try { saved = JSON.parse(readStorage(STORAGE_KEY) || '{}') || {}; } catch {}
    const modeSaved = readStorage(MODE_STORAGE_KEY);
    if(modeSaved && !saved.mode) saved.mode = modeSaved;
    const upgraded = (controlsLib.upgradeControls || (x => ({ ...x })))(saved);
    return upgraded;
  }

  function normalizeMode(mode){
    return Object.hasOwn(CONTROL_MODES, mode) ? mode : 'standard';
  }

  function formatKeyCode(code){
    if(!code) return '';
    const map = {
      ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
      Space: '空白鍵', Home: 'Home', Enter: 'Enter', NumpadEnter: 'Num↵',
      NumpadDecimal: 'Num.', NumpadAdd: 'Num+', NumpadSubtract: 'Num-',
      ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
      PageUp: 'PgUp', PageDown: 'PgDn'
    };
    if(map[code]) return map[code];
    if(code.startsWith('Key')) return code.slice(3);
    if(code.startsWith('Digit')) return code.slice(5);
    if(code.startsWith('Numpad')) return 'Num' + code.slice(6);
    return code;
  }

  function isEditableTarget(target){
    if(!target) return false;
    if(target.isContentEditable) return true;
    if(typeof target.closest === 'function'){
      if(target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""], [contenteditable]')) return true;
      if(target.closest('#quickControls[open]')) return true;
    }
    const tag = (target.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  function isFlightModeActive(){
    const ge = root.SkyboundGroundExplorer;
    if(ge && typeof ge.getMode === 'function'){
      return ge.getMode() === 'flight';
    }
    return true;
  }

  function createInputManager(){
    let settings = loadSettings();
    const heldKeys = new Set();
    const pointer = { x: 0, y: 0, active: false, id: null, left: 0, top: 0 };
    const lookState = { yaw: 0, pitch: 0, zoom: 0, drag: null };
    let previousButtons = [];
    let paused = false;
    let activeFlight = null;
    let accumulator = 0;
    let actionHandler = null;
    let clearListeners = new Set();
    let modeListeners = new Set();
    let initialized = false;
    let cleanupFns = [];

    function persistSettings(){
      writeStorage(STORAGE_KEY, JSON.stringify(settings));
      writeStorage(MODE_STORAGE_KEY, settings.mode || 'standard');
      if(typeof document !== 'undefined' && document.body){
        document.body.dataset.controlMode = settings.mode || 'standard';
      }
    }

    function getThrottleKeys(){
      const raw = String(settings.throttleKeys || 'KeyW,KeyS').split(',').map(s => s.trim()).filter(Boolean);
      return [raw[0] || 'KeyW', raw[1] || 'KeyS'];
    }

    function boundCode(physical){
      const assigned = settings.bindings || {};
      const mapped = Object.keys(BINDING_LABELS).find(code => (assigned[code] || code) === physical);
      if(mapped) return mapped;
      return Object.hasOwn(BINDING_LABELS, physical) ? null : physical;
    }

    function getPhysicalForAction(logicalCode){
      if(logicalCode === 'throttleUp') return getThrottleKeys()[0];
      if(logicalCode === 'throttleDown') return getThrottleKeys()[1];
      return settings.bindings?.[logicalCode] || logicalCode;
    }

    function getKeyHint(logicalCode){
      return formatKeyCode(getPhysicalForAction(logicalCode));
    }

    function getActionKind(code){
      if(/^Digit[0-9]$/.test(code)) return 'oneshot';
      return ACTION_META[code]?.kind || 'hold';
    }

    function setBinding(logicalCode, physicalCode){
      if(!Object.hasOwn(BINDING_LABELS, logicalCode) || !physicalCode){
        return { ok: false, reason: 'invalid' };
      }
      const assigned = settings.bindings || {};
      const clashAction = Object.keys(BINDING_LABELS).find(
        other => other !== logicalCode && (assigned[other] || other) === physicalCode
      );
      if(clashAction){
        return { ok: false, reason: 'clash', clashWith: clashAction, label: BINDING_LABELS[clashAction] };
      }
      if(getThrottleKeys().includes(physicalCode)){
        return { ok: false, reason: 'clash', clashWith: 'throttle', label: '油門鍵位' };
      }
      settings.bindings = { ...assigned, [logicalCode]: physicalCode };
      heldKeys.clear();
      persistSettings();
      syncKeyHints();
      return { ok: true, bindings: { ...settings.bindings } };
    }

    function setThrottleKeys(upCode, downCode){
      if(!upCode || !downCode || upCode === downCode){
        return { ok: false, reason: 'clash', label: '油門加減不可重複' };
      }
      const assigned = settings.bindings || {};
      for(const physical of [upCode, downCode]){
        const clashAction = Object.keys(BINDING_LABELS).find(other => (assigned[other] || other) === physical);
        if(clashAction){
          return { ok: false, reason: 'clash', clashWith: clashAction, label: BINDING_LABELS[clashAction] };
        }
      }
      settings.throttleKeys = `${upCode},${downCode}`;
      heldKeys.clear();
      persistSettings();
      syncKeyHints();
      return { ok: true, throttleKeys: settings.throttleKeys };
    }

    function resetBindings(){
      const next = { ...settings };
      delete next.bindings;
      next.throttleKeys = 'KeyW,KeyS';
      settings = (controlsLib.upgradeControls || (x => x))(next);
      heldKeys.clear();
      persistSettings();
      syncKeyHints();
      return { ...settings };
    }

    function syncKeyHints(rootEl){
      if(typeof document === 'undefined') return;
      const scope = rootEl || document;
      if(typeof scope.querySelectorAll === 'function'){
        scope.querySelectorAll('[data-key-action]').forEach(el => {
          const actionCode = el.dataset.keyAction;
          const base = el.dataset.keyLabel || '';
          const hint = getKeyHint(actionCode);
          if(hint) el.textContent = base ? `${base} ${hint}` : hint;
        });
        scope.querySelectorAll('[data-code]').forEach(btn => {
          const actionCode = btn.dataset.code;
          if(!actionCode) return;
          if(!btn.dataset.baseLabel){
            const raw = btn.textContent.trim();
            btn.dataset.baseLabel = raw.replace(/\s+[A-Z0-9↑↓←→]+$/i, '').trim();
          }
          const hint = getKeyHint(actionCode);
          if(hint && btn.dataset.baseLabel){
            btn.textContent = `${btn.dataset.baseLabel} ${hint}`;
          }
        });
      }
      const drawer = document.getElementById('desktopKeyDrawer');
      if(drawer){
        const [up, down] = getThrottleKeys();
        drawer.textContent =
          `${formatKeyCode(up)}/${formatKeyCode(down)} 油門 · ` +
          `${getKeyHint('ArrowUp')}/${getKeyHint('ArrowDown')} 俯仰 · ` +
          `${getKeyHint('ArrowLeft')}/${getKeyHint('ArrowRight')} 滾轉 · ` +
          `${getKeyHint('KeyQ')}/${getKeyHint('KeyE')} 方向舵 · ` +
          `${getKeyHint('KeyZ')}/${getKeyHint('KeyX')} 配平 · ` +
          `${getKeyHint('KeyF')} 襟翼 · ${getKeyHint('KeyG')} 起落架 · ` +
          `${getKeyHint('KeyB')} 停機煞 · ${getKeyHint('Space')} 減速 · ` +
          `${getKeyHint('KeyC')} 視角 · ${getKeyHint('KeyH')} 儀表 · ${getKeyHint('KeyJ')} 自動輔助`;
      }
    }

    function getMode(){
      return normalizeMode(settings.mode);
    }

    function setMode(mode){
      const nextMode = normalizeMode(mode);
      settings = controlsLib.applyModeProfile
        ? controlsLib.applyModeProfile(settings, nextMode)
        : { ...settings, mode: nextMode, ...CONTROL_MODES[nextMode] };
      persistSettings();
      if(typeof root.dispatchEvent === 'function' && typeof CustomEvent === 'function'){
        root.dispatchEvent(new CustomEvent('skybound:controlmode', { detail: { mode: nextMode, settings: { ...settings } } }));
      }
      for(const fn of modeListeners){
        try { fn(nextMode, { ...settings }); } catch {}
      }
      return { ...settings };
    }

    function getModePreset(mode){
      return CONTROL_MODES[normalizeMode(mode || settings.mode)];
    }

    function getSettings(){
      return { ...settings };
    }

    function updateSettings(patch){
      if(patch && typeof patch === 'object'){
        if(patch.mode && patch.mode !== settings.mode && Object.keys(patch).length === 1){
          return setMode(patch.mode);
        }
        settings = (controlsLib.upgradeControls || (x => x))({ ...settings, ...patch });
        persistSettings();
      }
      return { ...settings };
    }

    function clearHeld(reason){
      heldKeys.clear();
      pointer.active = false;
      pointer.id = null;
      pointer.x = 0;
      pointer.y = 0;
      lookState.drag = null;
      previousButtons = [];
      if(activeFlight){
        activeFlight.bankCommand = 0;
        if(activeFlight.manualControls){
          activeFlight.manualControls.pitch = 0;
          activeFlight.manualControls.roll = 0;
          activeFlight.manualControls.rudder = 0;
        }
      }
      const tc = root.touchControls || (typeof touchControls !== 'undefined' ? touchControls : null);
      if(tc && typeof tc.reset === 'function'){
        try { tc.reset(); } catch {}
      }
      if(reason === 'blur' || reason === 'visibilitychange' || reason === 'pause' || reason === 'restart' || reason === 'menu'){
        accumulator = 0;
      }
      for(const fn of clearListeners){
        try { fn(reason || 'manual'); } catch {}
      }
    }

    function setPaused(nextPaused){
      paused = Boolean(nextPaused);
      clearHeld('pause');
      return paused;
    }

    function onFlightStart(flight){
      activeFlight = flight || null;
      paused = false;
      clearHeld('start');
    }

    function onFlightRestart(flight){
      activeFlight = flight || activeFlight;
      paused = false;
      clearHeld('restart');
    }

    function onMenuReturn(){
      activeFlight = null;
      paused = false;
      clearHeld('menu');
    }

    function setFlight(flight){
      activeFlight = flight || null;
    }

    function setActionHandler(fn){
      actionHandler = typeof fn === 'function' ? fn : null;
    }

    function dispatchAction(code, source, event){
      const kind = getActionKind(code);
      if(kind === 'hold') return false;
      if(actionHandler){
        actionHandler(code, { kind, source, event });
      }
      return true;
    }

    function axis(positive, negative){
      return Number(heldKeys.has(positive)) - Number(heldKeys.has(negative));
    }

    function curveAxis(value, deadzone, expo){
      if(typeof controlsLib.gamepadAxis === 'function'){
        return controlsLib.gamepadAxis(value, deadzone, expo);
      }
      if(!Number.isFinite(value)) return 0;
      const dz = clamp(deadzone ?? 0.12, 0, 0.45);
      const mag = clamp((Math.abs(value) - dz) / (1 - dz), 0, 1);
      const e = clamp(expo ?? 0.42, 0, 1);
      return Math.sign(value) * ((1 - e) * mag + e * mag * mag);
    }

    function sampleAxes(f, opts){
      const modeId = normalizeMode(settings.mode);
      const preset = CONTROL_MODES[modeId];
      let pad = null;
      try {
        pad = Array.from(root.navigator?.getGamepads?.() || []).find(Boolean) || null;
      } catch {}
      const buttons = pad?.buttons || [];
      for(const [idx, code] of [[2, 'KeyF'], [3, 'KeyC'], [8, 'KeyB'], [9, 'KeyP']]){
        if(buttons[idx]?.pressed && !previousButtons[idx]){
          dispatchAction(code, 'gamepad', null);
        }
      }
      previousButtons = Array.from(buttons, b => Boolean(b?.pressed));

      const [up, down] = getThrottleKeys();
      const touchCtrl = root.touchControls || (typeof touchControls !== 'undefined' ? touchControls : null);
      const touch = touchCtrl?.input || { roll: 0, pitch: 0, rudder: 0, brake: false };
      const touchAxes = touchCtrl?.axes ? touchCtrl.axes() : touch;
      const mobilePanelOpen = typeof document !== 'undefined' && Boolean(document.getElementById('hud')?.dataset?.mobilePanel);
      const controlAxes = touchAxes !== touch && mobilePanelOpen ? touch : touchAxes;
      const touchGain = Math.min(1.25, 0.80 + (Number(settings.sensitivity) || 0.55) * 0.45);
      const expo = preset.expo;
      const dz = Number(settings.deadzone) || preset.deadzone;

      const kbRoll = axis('ArrowRight', 'ArrowLeft') + axis('Numpad6', 'Numpad4') +
        (getThrottleKeys().includes('KeyA') ? 0 : axis('KeyD', 'KeyA'));
      const kbPitch = axis('ArrowUp', 'ArrowDown') + axis('Numpad8', 'Numpad2');
      const kbRudder = axis('KeyE', 'KeyQ') + axis('NumpadEnter', 'Numpad0');
      const kbBoost = 0.65 + 0.35 * (Number(settings.sensitivity) || 0.55);

      const rawRoll = kbRoll * kbBoost +
        curveAxis(pad?.axes?.[0], dz, expo) +
        (pointer.active ? curveAxis(pointer.x, dz, expo) : 0) +
        curveAxis(controlAxes.roll, 0.06, expo) * touchGain;

      const rawPitch = kbPitch * kbBoost -
        curveAxis(pad?.axes?.[1], dz, expo) +
        (pointer.active ? curveAxis(pointer.y, dz, expo) : 0) +
        curveAxis(controlAxes.pitch, 0.06, expo) * touchGain;

      const rawRudder = kbRudder * kbBoost +
        curveAxis(pad?.axes?.[2], dz, expo) +
        curveAxis(touch.rudder, 0.06, expo) * touchGain;

      const manual = (controlsLib.manualAxes || (r => r))({
        pitch: rawPitch, roll: rawRoll, rudder: rawRudder
      }, settings);

      const precision = v => v * ((1 - expo * 0.65) + (expo * 0.65) * Math.abs(v));
      manual.roll = precision(manual.roll);
      manual.pitch = precision(manual.pitch);
      manual.rudder = precision(manual.rudder);

      const auxThrottleUp = heldKeys.has('ShiftLeft') || heldKeys.has('ShiftRight') || heldKeys.has('PageUp') || heldKeys.has('NumpadAdd');
      const auxThrottleDown = heldKeys.has('ControlLeft') || heldKeys.has('ControlRight') || heldKeys.has('PageDown') || heldKeys.has('NumpadSubtract');
      const throttle = clamp(
        (axis(up, down) + Number(auxThrottleUp) - Number(auxThrottleDown) +
          Number(Boolean(buttons[5]?.pressed)) - Number(Boolean(buttons[4]?.pressed))) * 0.52,
        -0.52, 0.52
      );

      const bankCos = Math.cos(f?.bank || 0);
      const turnCoordRudder = f?.ground
        ? manual.roll
        : (preset.autoCoordination && Math.abs(manual.rudder) < 0.05 && bankCos > 0.15
          ? manual.roll * (modeId === 'simple' ? 0.32 : 0.22) * bankCos
          : 0);

      const autoLevel = modeId === 'pro'
        ? Boolean(f?.levelWings)
        : (!settings.keepBank || Boolean(f?.levelWings));

      const speed = f?.speed || 0;
      const baseManeuver = f?.hold ? 1 : (f?.ground ? 1 : 1.20 - 0.38 * clamp((speed - 100) / 200, 0, 1));

      return {
        mode: modeId,
        manual,
        pitch: clamp(manual.pitch, -1, 1),
        roll: clamp(manual.roll, -1, 1),
        rudder: clamp(manual.rudder + turnCoordRudder, -1, 1),
        throttle,
        trim: axis('KeyX', 'KeyZ') * 0.22,
        brake: Boolean(touch.brake || heldKeys.has('Space') || heldKeys.has('NumpadDecimal') || buttons[0]?.pressed),
        autoLevel,
        attitudeAssist: modeId === 'simple' && !f?.hold && !f?.ground && !opts?.disableModeAssist,
        response: Number(settings.sensitivity) || preset.sensitivity,
        yokeDamping: Boolean(settings.mouse && !f?.hold && !f?.tactical?.aimAssist && Math.abs(manual.pitch) < 0.07),
        maneuver: clamp(baseManeuver * (f?.hold ? 1 : preset.maneuverScale), 0.5, 1.35)
      };
    }

    function stepFixedPhysics(frameDt, rate, stepFn, maxSteps = 96, budgetMs = 5){
      if(paused || !Number.isFinite(frameDt) || frameDt <= 0){
        return { steps: 0, accumulator, blend: 1 };
      }
      const simRate = Number.isFinite(rate) && rate > 0 ? rate : 1;
      accumulator = Math.min(accumulator + Math.min(frameDt, 0.1) * simRate, Math.max(0.1, simRate * 0.1));
      const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      let steps = 0;
      while(accumulator + 1e-10 >= SIM_TICK && steps < maxSteps){
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if(steps > 0 && (nowMs - startMs) >= budgetMs) break;
        const cont = stepFn(SIM_TICK, steps);
        accumulator -= SIM_TICK;
        steps++;
        if(cont === false){
          accumulator = 0;
          break;
        }
      }
      accumulator = Math.min(accumulator, simRate);
      return { steps, accumulator, blend: clamp(accumulator / SIM_TICK, 0, 1) };
    }

    function handleKeyDown(event){
      if(!event) return false;
      if(isEditableTarget(event.target)) return false;
      if(!isFlightModeActive()) return false;
      const code = boundCode(event.code);
      if(/^Digit[0-9]$/.test(event.code)){
        if(event.repeat) return false;
        return dispatchAction(event.code, 'keyboard', event);
      }
      const isThrottleKey = getThrottleKeys().includes(event.code);
      if(!FLIGHT_CONTROL_CODES.has(code) && !isThrottleKey) return false;
      const kind = getActionKind(code);
      if(kind === 'hold'){
        if(code) heldKeys.add(code);
        if(isThrottleKey) heldKeys.add(event.code);
        // KeyX has a dual role: hold for trim, one-shot flare in combat
        if(code === 'KeyX' && !event.repeat){
          dispatchAction('KeyX', 'keyboard', event);
        }
        return true;
      }
      if(event.repeat) return false;
      return dispatchAction(code, 'keyboard', event);
    }

    function handleKeyUp(event){
      if(!event) return;
      heldKeys.delete(event.code);
      const mapped = boundCode(event.code);
      if(mapped) heldKeys.delete(mapped);
    }

    function attachWindowListeners(opts){
      if(initialized || typeof root.addEventListener !== 'function') return;
      initialized = true;
      const onBlur = () => clearHeld('blur');
      const onOrient = () => clearHeld('orientationchange');
      const onPageHide = () => clearHeld('pagehide');
      const onVis = () => {
        if(typeof document === 'undefined' || document.hidden) clearHeld('visibilitychange');
      };
      root.addEventListener('blur', onBlur);
      root.addEventListener('orientationchange', onOrient);
      root.addEventListener('pagehide', onPageHide);
      cleanupFns.push(
        () => root.removeEventListener('blur', onBlur),
        () => root.removeEventListener('orientationchange', onOrient),
        () => root.removeEventListener('pagehide', onPageHide)
      );
      if(typeof document !== 'undefined' && typeof document.addEventListener === 'function'){
        document.addEventListener('visibilitychange', onVis);
        cleanupFns.push(() => document.removeEventListener('visibilitychange', onVis));
      }
      if(opts?.manageKeyboard){
        const onKD = e => { if(activeFlight) handleKeyDown(e); };
        const onKU = e => handleKeyUp(e);
        root.addEventListener('keydown', onKD);
        root.addEventListener('keyup', onKU);
        cleanupFns.push(
          () => root.removeEventListener('keydown', onKD),
          () => root.removeEventListener('keyup', onKU)
        );
      }
    }

    function destroy(){
      for(const fn of cleanupFns){ try { fn(); } catch {} }
      cleanupFns = [];
      initialized = false;
      clearHeld('destroy');
    }

    function onClear(fn){
      if(typeof fn === 'function') clearListeners.add(fn);
      return () => clearListeners.delete(fn);
    }

    function onModeChange(fn){
      if(typeof fn === 'function') modeListeners.add(fn);
      return () => modeListeners.delete(fn);
    }

    if(typeof document !== 'undefined' && document.body){
      document.body.dataset.controlMode = settings.mode || 'standard';
    }

    return {
      SIM_TICK,
      CONTROL_MODES,
      ACTION_META,
      BINDING_LABELS,
      FLIGHT_CONTROL_CODES,
      heldKeys,
      pointer,
      lookState,
      isEditableTarget,
      isFlightModeActive,
      formatKeyCode,
      getActionKind,
      getThrottleKeys,
      boundCode,
      getPhysicalForAction,
      getKeyHint,
      setBinding,
      setThrottleKeys,
      resetBindings,
      syncKeyHints,
      getMode,
      setMode,
      getModePreset,
      getSettings,
      updateSettings,
      clearHeld,
      setPaused,
      isPaused: () => paused,
      setFlight,
      onFlightStart,
      onFlightRestart,
      onMenuReturn,
      setActionHandler,
      handleKeyDown,
      handleKeyUp,
      curveAxis,
      sampleAxes,
      stepFixedPhysics,
      resetAccumulator: () => { accumulator = 0; },
      attachWindowListeners,
      destroy,
      onClear,
      onModeChange
    };
  }

  const instance = createInputManager();
  instance.createInputManager = createInputManager;
  return instance;
});
