'use strict';
(function (root) {
  const HUD_MODES = ['immersive', 'standard', 'full'];
  const VEHICLE_CTXS = ['airliner', 'tactical', 'helicopter', 'ground'];
  const CONTROL_MODES = [
    { id: 'simple', label: '簡易', desc: '自動協調與強穩定輔助' },
    { id: 'standard', label: '標準', desc: '均衡操控手感與失速保護' },
    { id: 'pro', label: '專業', desc: '完整手飛與無輔助氣動' }
  ];

  const ICONS = {
    plane: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>',
    mission: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/></svg>',
    users: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    training: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>',
    hangar: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-7h10v7"/></svg>',
    globe: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 0 0 18M12 3a14 14 0 0 1 0 18"/></svg>',
    zap: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    sliders: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>',
    history: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
    award: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>',
    book: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    close: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    alert: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    car: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17h14M6 17l-1-4 2-5h10l2 5-1 4"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/></svg>',
    camera: '<svg class="ow20-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>'
  };

  const ENTRANCES = [
    { id: 'aviation', label: '民航起飛場', icon: 'plane', meta: '桃園 / 松山 / 自由飛', pin: { x: 102, y: 28, label: '桃園 RCTP', anchor: 'end', dx: -8 } },
    { id: 'driving', label: '駕駛與試車場', icon: 'car', meta: '台北 / 東北角 / 大園', pin: { x: 84, y: 48, label: '大園試車場', anchor: 'end', dx: -8 } },
    { id: 'missions', label: '民航派遣', icon: 'mission', meta: '客運 / 貨運任務', pin: { x: 132, y: 24, label: '台北松山', anchor: 'start', dx: 8 } },
    { id: 'academy', label: '飛行學院', icon: 'training', meta: '六階段訓練', pin: { x: 92, y: 84, label: '台中空域', anchor: 'end', dx: -8 } },
    { id: 'hangar', label: '3D 機庫與車庫', icon: 'hangar', meta: '賞機 / 攝影棚車庫', pin: { x: 78, y: 124, label: '高雄小港', anchor: 'end', dx: -8 } },
    { id: 'explore', label: '台灣實景探索', icon: 'globe', meta: '覆蓋圖 / 步行 / 地圖', pin: { x: 152, y: 46, label: '東北角海岸', anchor: 'start', dx: 8 } },
    { id: 'multiplayer', label: '多人空域道路', icon: 'users', meta: '斷線安全獨立單人', pin: { x: 146, y: 90, label: '花蓮東部', anchor: 'start', dx: 8 } },
    { id: 'records', label: '設定與相片', icon: 'camera', meta: '畫質 / 紀錄 / 拍照', pin: { x: 118, y: 142, label: '總部系統', anchor: 'start', dx: 8 } }
  ];

  const PAVILION_ALIASES = {
    free: 'aviation',
    training: 'academy',
    world: 'explore'
  };

  function normalizeEntryId(id) {
    const mapped = PAVILION_ALIASES[id] || id;
    return ENTRANCES.some((e) => e.id === mapped) ? mapped : 'aviation';
  }

  const TRAINING_STAGES = [
    { stage: 1, title: '基本按鍵與視角操作', desc: '熟悉視角切換、油門與基本飛控軸向反應', lesson: 'cold' },
    { stage: 2, title: '地面滑行與煞車', desc: '解除停機煞車、滑行道轉向與低速控制', lesson: 'taxi' },
    { stage: 3, title: '跑道加速起飛', desc: '推滿油門達到 VR 抬輪速度並穩定爬升', lesson: 'circuit' },
    { stage: 4, title: '高度與航向控制', desc: '在安全高度保持航向、配平與平穩轉彎', lesson: 'route' },
    { stage: 5, title: '進場與柔和降落', desc: '對準跑道下滑道、放襟翼與起落架柔和接地', lesson: 'crosswind' },
    { stage: 6, title: '獨立完整航線飛行', desc: '自起飛、巡航至目的機場完成降落全流程', lesson: 'climbLesson' }
  ];

  const HUD_MODE_LABELS = {
    immersive: '沉浸',
    standard: '標準',
    full: '完整'
  };

  const VEHICLE_CTX_LABELS = {
    airliner: '民航 HUD',
    tactical: '戰術 HUD',
    helicopter: '直升機 HUD',
    ground: '陸地駕駛'
  };

  const state = {
    initialized: false,
    activeEntry: 'aviation',
    wizardStep: 1,
    drawerTab: null,
    hudMode: 'standard',
    vehicleContext: 'airliner',
    lastTelemetrySyncMs: 0,
    allowLegacyHub: false,
    legacyUi: false,
    lastFocusedEl: null,
    glassReadouts: null
  };

  function isLegacyUiRequested() {
    return false;
  }

  function setLegacyUi() {
    state.legacyUi = false;
    writeStorage('skybound.uiMode', 'hq');
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('ow20-legacy-mode', 'title-hub-open', 'map-entry-mode', 'map-drawer-open');
      const bar = byId('ow20LegacySwitchBar');
      if (bar) bar.hidden = true;
      const hub = byId('titleHub');
      if (hub) hub.hidden = true;
    }
    return false;
  }

  const byId = (id) => (typeof document !== 'undefined' ? document.getElementById(id) : null);

  function readStorage(key, fallback) {
    try {
      const v = root.localStorage?.getItem(key);
      return v || fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      root.localStorage?.setItem(key, value);
    } catch (_) {}
  }

  function cloneOptionsInto(sourceSelect, targetSelect) {
    if (!sourceSelect || !targetSelect) return;
    const prevVal = sourceSelect.value;
    targetSelect.innerHTML = sourceSelect.innerHTML || '';
    if (prevVal) targetSelect.value = prevVal;
  }

  function getControlMode() {
    if (root.SkyboundInput?.getControlMode) return root.SkyboundInput.getControlMode();
    return readStorage('skybound.controlMode', 'standard');
  }

  function setControlMode(mode) {
    const valid = CONTROL_MODES.some((m) => m.id === mode) ? mode : 'standard';
    writeStorage('skybound.controlMode', valid);
    if (root.SkyboundInput?.setControlMode) {
      try { root.SkyboundInput.setControlMode(valid); } catch (_) {}
    }
    return valid;
  }

  function dismissLegacyHubIfAuto() {
    if (typeof document === 'undefined') return;
    const hub = byId('titleHub');
    if (hub) {
      if (!hub.hidden) root.SkyboundCampaign?.closeHub?.();
      hub.hidden = true;
    }
    document.body?.classList?.remove('title-hub-open', 'map-entry-mode', 'map-drawer-open', 'ow20-legacy-mode');
    const plan = byId('plan');
    if (plan && !document.body?.classList?.contains('flight-ui') && !document.body?.classList?.contains('hangar-active')) {
      plan.hidden = false;
    }
  }

  function setHudMode(nextMode) {
    const mode = HUD_MODES.includes(nextMode) ? nextMode : 'standard';
    state.hudMode = mode;
    writeStorage('skybound.hudMode', mode);
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.hudMode = mode;
    }
    if (state.glassReadouts?.setDisplayMode) {
      state.glassReadouts.setDisplayMode(mode);
    }
    const toolbar = byId('ow20HudToolbar');
    if (toolbar) {
      toolbar.querySelectorAll('[data-ow20-hud-mode]').forEach((btn) => {
        const active = btn.dataset.ow20HudMode === mode;
        btn.setAttribute('aria-pressed', String(active));
      });
    }
    return mode;
  }

  function setVehicleContext(nextCtx) {
    const ctx = VEHICLE_CTXS.includes(nextCtx) ? nextCtx : 'airliner';
    if (state.vehicleContext === ctx && typeof document !== 'undefined' && document.body?.dataset?.vehicleHud === ctx) {
      return ctx;
    }
    state.vehicleContext = ctx;
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.vehicleHud = ctx;
    }
    if (state.glassReadouts?.setVehicleContext) {
      state.glassReadouts.setVehicleContext(ctx);
    }
    const badge = byId('ow20VehicleCtxBadge');
    if (badge) badge.textContent = VEHICLE_CTX_LABELS[ctx] || ctx;
    return ctx;
  }

  function detectVehicleContext(f, geMode) {
    const groundActive =
      (geMode && geMode !== 'flight') ||
      (typeof document !== 'undefined' && document.body?.classList?.contains('ge-ground-active'));
    if (groundActive) return 'ground';
    if (f?.aircraft?.helicopter) return 'helicopter';
    if (f?.aircraft?.role === 'fighter' || f?.tactical) return 'tactical';
    return 'airliner';
  }

  function ensureCriticalAlertNode() {
    if (typeof document === 'undefined') return null;
    let alertEl = byId('ow20CriticalAlert');
    if (!alertEl && document.body) {
      alertEl = document.createElement('div');
      alertEl.id = 'ow20CriticalAlert';
      alertEl.setAttribute('role', 'alert');
      alertEl.hidden = true;
      alertEl.innerHTML = ICONS.alert;
      const span = document.createElement('span');
      span.id = 'ow20CriticalAlertText';
      alertEl.appendChild(span);
      document.body.appendChild(alertEl);
    }
    return alertEl;
  }

  function updateFlightTelemetry(f, speeds) {
    if (typeof document === 'undefined') return;
    const now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    if (now - state.lastTelemetrySyncMs < 65) return;
    state.lastTelemetrySyncMs = now;

    const geMode = root.SkyboundGroundExplorer?.getMode?.() || 'flight';
    const ctx = detectVehicleContext(f, geMode);
    setVehicleContext(ctx);

    const alertEl = ensureCriticalAlertNode();
    const alertTextEl = byId('ow20CriticalAlertText');
    if (!alertEl || !alertTextEl) return;

    if (!f || f.ended || ctx === 'ground') {
      alertEl.hidden = true;
      return;
    }

    const iasKts = (speeds?.ias ?? f.speed ?? 0) * 1.94384;
    const stallKts = f.aircraft?.stall || 0;
    let msg = '';
    let level = 'warning';

    if (f.windshearWarning || (byId('windshearAlert') && !byId('windshearAlert').hidden)) {
      msg = 'WINDSHEAR · 立即拉升並推滿復飛推力';
    } else if (!f.ground && !f.aircraft?.helicopter && stallKts > 0 && iasKts < stallKts * 0.96 && f.y > 15) {
      msg = 'STALL WARNING · 壓低機頭並補推力';
    } else if (!f.ground && f.y < 140 && f.vy < -9.5 && !f.gear) {
      msg = 'TERRAIN · 拉高仰角並確認起落架';
    } else if (!f.ground && f.y < 180 && f.vy < -12) {
      msg = 'SINK RATE · 減緩下降率';
      level = 'caution';
    }

    if (msg) {
      alertEl.dataset.level = level;
      if (alertTextEl.textContent !== msg) alertTextEl.textContent = msg;
      alertEl.hidden = false;
    } else {
      alertEl.hidden = true;
    }
  }

  function ensureNonOverlappingPanels() {
    if (typeof document === 'undefined') return;
    const mpDropdown = byId('hudMpDropdown');
    const leaderboard = byId('hudLeaderboard');
    const quickControls = byId('quickControls');
    const tacticalPanel = byId('tacticalPanel');
    const hud = byId('hud');

    const closeDropdown = () => {
      if (mpDropdown && !mpDropdown.hidden) mpDropdown.hidden = true;
    };
    const closeLeaderboard = () => {
      if (leaderboard && !leaderboard.hidden) leaderboard.hidden = true;
    };

    const headerMpBtn = byId('headerMpBtn');
    if (headerMpBtn && !headerMpBtn.dataset.ow20OverlapBound) {
      headerMpBtn.dataset.ow20OverlapBound = '1';
      headerMpBtn.addEventListener('click', () => {
        if (mpDropdown && !mpDropdown.hidden) closeLeaderboard();
      });
    }

    if (quickControls && !quickControls.dataset.ow20OverlapBound) {
      quickControls.dataset.ow20OverlapBound = '1';
      quickControls.addEventListener('toggle', () => {
        if (quickControls.open && tacticalPanel) tacticalPanel.open = false;
      });
    }

    if (tacticalPanel && !tacticalPanel.dataset.ow20OverlapBound) {
      tacticalPanel.dataset.ow20OverlapBound = '1';
      tacticalPanel.addEventListener('toggle', () => {
        if (tacticalPanel.open && quickControls) quickControls.open = false;
      });
    }

    if (hud && typeof MutationObserver !== 'undefined' && !hud.dataset.ow20OverlapObs) {
      hud.dataset.ow20OverlapObs = '1';
      const obs = new MutationObserver(() => {
        if (mpDropdown && leaderboard) {
          if (!mpDropdown.hidden && !leaderboard.hidden) {
            closeDropdown();
          }
        }
        if (hud.dataset.mobilePanel) {
          closeDropdown();
          closeLeaderboard();
          if (hud.dataset.mobilePanel !== 'settings' && quickControls?.open) {
            quickControls.open = false;
          }
          if (hud.dataset.mobilePanel !== 'radar' && tacticalPanel?.open) {
            tacticalPanel.open = false;
          }
        }
      });
      if (mpDropdown) obs.observe(mpDropdown, { attributes: true, attributeFilter: ['hidden'] });
      if (leaderboard) obs.observe(leaderboard, { attributes: true, attributeFilter: ['hidden'] });
      obs.observe(hud, { attributes: true, attributeFilter: ['data-mobile-panel'] });
    }
  }

  function ensureHudToolbar() {
    if (typeof document === 'undefined') return null;
    let bar = byId('ow20HudToolbar');
    if (!bar && document.body) {
      bar = document.createElement('div');
      bar.id = 'ow20HudToolbar';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'HUD 顯示模式');
      bar.innerHTML = `
        <button type="button" id="hudOptionsToggle" aria-expanded="false" aria-label="儀表與拍照選項">HUD ▾</button>
        ${HUD_MODES.map((m) => `<button type="button" data-ow20-hud-mode="${m}" aria-pressed="${state.hudMode === m}">${HUD_MODE_LABELS[m]}</button>`).join('')}
        <button type="button" id="ow20PhotoModeBtn" title="單人相片模式與實驗性路徑追蹤拍照">${ICONS.camera} 拍照</button>
        <span class="ow20-ctx-badge" id="ow20VehicleCtxBadge">${VEHICLE_CTX_LABELS[state.vehicleContext]}</span>
      `;
      bar.addEventListener('click', (e) => {
        const toggle = bar.querySelector('#hudOptionsToggle');
        if (toggle && e.target.closest('#hudOptionsToggle')) {
          toggle.setAttribute('aria-expanded',String(bar.classList.toggle('expanded')));
          return;
        }
        bar.classList.remove('expanded');
        toggle?.setAttribute('aria-expanded','false');
        const photoBtn = e.target.closest('#ow20PhotoModeBtn');
        if (photoBtn) {
          root.SkyboundPhotoMode?.open?.();
          return;
        }
        const btn = e.target.closest('[data-ow20-hud-mode]');
        if (btn) setHudMode(btn.dataset.ow20HudMode);
      });
      document.body.appendChild(bar);
    }
    return bar;
  }

  function quickFlight() {
    closeDrawer();
    state.allowLegacyHub = false;
    dismissLegacyHubIfAuto();
    const les = byId('lesson');
    if (les) {
      les.value = 'free';
      les.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const st = byId('startType');
    if (st) {
      st.value = 'runway';
      st.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const ac = byId('aircraft');
    if (ac && (!ac.value || ac.selectedOptions?.[0]?.disabled)) {
      const firstValid = [...ac.options].find((o) => !o.disabled);
      if (firstValid) {
        ac.value = firstValid.value;
        ac.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    const dep = byId('departure');
    if (dep && !dep.value && dep.options.length) {
      dep.value = dep.options[0].value;
      dep.dispatchEvent(new Event('change', { bubbles: true }));
    }
    byId('fly')?.click();
  }

  function launchTrainingStage(stageNum) {
    closeDrawer();
    const def = TRAINING_STAGES.find((s) => s.stage === stageNum) || TRAINING_STAGES[0];
    if (root.SkyboundTutorial && typeof root.SkyboundTutorial.startStage === 'function') {
      try {
        root.SkyboundTutorial.startStage(stageNum);
        return;
      } catch (_) {}
    }
    const les = byId('lesson');
    if (les) {
      const hasLesson = [...les.options].some((o) => o.value === def.lesson);
      les.value = hasLesson ? def.lesson : 'free';
      les.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const st = byId('startType');
    if (st && stageNum > 1) {
      st.value = 'runway';
      st.dispatchEvent(new Event('change', { bubbles: true }));
    }
    byId('fly')?.click();
    if (root.SkyboundTutorial?.activateStage) {
      try { root.SkyboundTutorial.activateStage(stageNum); } catch (_) {}
    }
  }

  function parkSharedNodesSafely() {
    const plan = byId('plan');
    if (!plan) return;
    // Restore any relocated live containers back to their legacy parent holders before rebuilding stage HTML
    const mapHolder = plan.querySelector('.plan-preview .map');
    const planMap = byId('planMap');
    const routePreview = byId('routePreview');
    if (mapHolder && planMap && planMap.parentNode !== mapHolder) {
      mapHolder.appendChild(planMap);
    }
    if (mapHolder && routePreview && routePreview.parentNode !== mapHolder) {
      mapHolder.appendChild(routePreview);
    }
    const logContainer = byId('log');
    const historyDetails = plan.querySelector('.plan-history details');
    if (historyDetails && logContainer && logContainer.parentNode !== historyDetails) {
      historyDetails.appendChild(logContainer);
    }
    const bindingsEl = byId('bindings');
    const throttleKeysLabel = byId('throttleKeys')?.closest('label');
    const ctrlDetails = [...plan.querySelectorAll('.plan-setup details')].find((d) => d.querySelector('#bindings'));
    if (ctrlDetails && bindingsEl && bindingsEl.parentNode !== ctrlDetails) {
      if (throttleKeysLabel) ctrlDetails.appendChild(throttleKeysLabel);
      ctrlDetails.appendChild(bindingsEl);
    }
  }

  function renderMainStage() {
    const stage = byId('ow20Stage');
    const shell = byId('ow20MenuShell');
    if (!stage || !shell) return;

    parkSharedNodesSafely();

    const activeDef = ENTRANCES.find((e) => e.id === state.activeEntry) || ENTRANCES[0];
    const crumbEl = byId('hqBreadcrumbCurrent');
    if (crumbEl) crumbEl.textContent = activeDef.label;

    shell.querySelectorAll('[data-ow20-entry]').forEach((btn) => {
      const active = btn.dataset.ow20Entry === state.activeEntry;
      btn.classList.toggle('active', active);
      btn.classList.toggle('is-active', active);
      if (btn.getAttribute('role') === 'tab' || btn.hasAttribute('aria-selected')) {
        btn.setAttribute('aria-selected', String(active));
      }
    });

    if (state.activeEntry === 'aviation') {
      renderFreeFlightWizard(stage);
      return;
    }
    if (state.activeEntry === 'driving') {
      renderDrivingStage(stage);
      return;
    }
    if (state.activeEntry === 'missions') {
      renderMissionsStage(stage);
      return;
    }
    if (state.activeEntry === 'multiplayer') {
      renderMultiplayerStage(stage);
      return;
    }
    if (state.activeEntry === 'academy') {
      renderTrainingStage(stage);
      return;
    }
    if (state.activeEntry === 'hangar') {
      renderHangarStage(stage);
      return;
    }
    if (state.activeEntry === 'explore') {
      renderWorldStage(stage);
      return;
    }
    if (state.activeEntry === 'records') {
      renderRecordsStage(stage);
    }
  }

  function renderFreeFlightWizard(stage) {
    const step = state.wizardStep;
    const acSel = byId('aircraft');
    const depSel = byId('departure');
    const dstSel = byId('destination');
    const stSel = byId('startType');
    const wxSel = byId('weather');
    const tmEl = byId('time');
    const qSel = byId('quality');
    const spSel = byId('speedProfile');
    const cwSel = byId('cruiseWind');
    const wpEl = byId('waypoints');

    const acName = acSel?.selectedOptions?.[0]?.textContent || acSel?.value || 'A220-300';
    const depName = depSel?.selectedOptions?.[0]?.textContent || depSel?.value || 'RCSS';
    const dstName = dstSel?.selectedOptions?.[0]?.textContent || dstSel?.value || 'RCTP';
    const startName = stSel?.selectedOptions?.[0]?.textContent || '跑道待命';
    const wxName = wxSel?.selectedOptions?.[0]?.textContent || '晴天';

    const stepsMeta = [
      { n: 1, title: '選飛機' },
      { n: 2, title: '選機場' },
      { n: 3, title: '選環境' },
      { n: 4, title: '開始飛行' }
    ];

    let stepPanelHtml = '';
    if (step === 1) {
      stepPanelHtml = `
        <div class="ow20-card">
          <div class="ow20-form-row">
            <label class="ow20-field">機型分類
              <select id="ow20WzCat"></select>
            </label>
            <label class="ow20-field">選擇飛機
              <select id="ow20WzAc"></select>
            </label>
          </div>
        </div>`;
    } else if (step === 2) {
      stepPanelHtml = `
        <div class="ow20-card">
          <div class="ow20-form-row">
            <label class="ow20-field">機場洲別
              <select id="ow20WzRegion"></select>
            </label>
            <label class="ow20-field">搜尋機場代碼或城市
              <input type="search" id="ow20WzApSearch" placeholder="例如 RCSS、RCTP、RJTT、KJFK">
            </label>
          </div>
          <div class="ow20-form-row">
            <label class="ow20-field">出發機場
              <select id="ow20WzDep"></select>
            </label>
            <label class="ow20-field">抵達機場
              <select id="ow20WzDst"></select>
            </label>
          </div>
        </div>`;
    } else if (step === 3) {
      stepPanelHtml = `
        <div class="ow20-card">
          <div class="ow20-form-row">
            <label class="ow20-field">起始狀態
              <select id="ow20WzStart"></select>
            </label>
            <label class="ow20-field">渲染畫質
              <select id="ow20WzQuality"></select>
            </label>
          </div>
          <details class="ow20-collapse" id="ow20AdvancedEnv">
            <summary><span>進階天氣、巡航風況與自訂航點</span><span>展開</span></summary>
            <div class="ow20-form-row">
              <label class="ow20-field">天氣狀況
                <select id="ow20WzWeather"></select>
              </label>
              <label class="ow20-field">當地時間
                <input type="time" id="ow20WzTime" value="${tmEl?.value || '13:00'}">
              </label>
              <label class="ow20-field">巡航速度曲線
                <select id="ow20WzSpeedProfile"></select>
              </label>
              <label class="ow20-field">巡航風況
                <select id="ow20WzCruiseWind"></select>
              </label>
            </div>
            <label class="ow20-field" style="margin-top:12px">自訂航點（每行一組 緯度,經度）
              <textarea id="ow20WzWaypoints" rows="2" placeholder="25.023,122.035">${wpEl?.value || ''}</textarea>
            </label>
          </details>
        </div>`;
    } else {
      stepPanelHtml = `
        <div class="ow20-card">
          <div class="ow20-summary-list">
            <div class="ow20-summary-item"><span>執飛機型</span><strong>${acName}</strong></div>
            <div class="ow20-summary-item"><span>飛行航線</span><strong>${depName} → ${dstName}</strong></div>
            <div class="ow20-summary-item"><span>起始與環境</span><strong>${startName} · ${wxName} · ${tmEl?.value || '13:00'}</strong></div>
          </div>
          <div class="ow20-topbar-actions">
            <button type="button" class="ow20-btn ow20-btn-primary" id="ow20WzFlyBtn">${ICONS.plane} 開始飛行</button>
            <button type="button" class="ow20-btn" id="ow20WzApproachBtn">練習降落</button>
            <button type="button" class="ow20-btn" id="ow20WzCruiseBtn">機型高速試飛</button>
          </div>
        </div>`;
    }

    stage.innerHTML = `
      <div class="ow20-stage-head">
        <div>
          <h2>自由飛行</h2>
          <p>依序設定機型、機場與環境，或隨時使用右上角一鍵快速飛行直接起飛</p>
        </div>
      </div>
      <div class="ow20-stepper" role="tablist" aria-label="自由飛行設定步驟">
        ${stepsMeta.map((s) => `
          <button type="button" class="ow20-step-tab${s.n === step ? ' active' : s.n < step ? ' done' : ''}" data-ow20-step="${s.n}" aria-selected="${s.n === step}">
            <span class="ow20-step-num">${s.n}</span>
            <span>${s.title}</span>
          </button>`).join('')}
      </div>
      <div class="ow20-wizard-body">
        <div style="display:flex;flex-direction:column;gap:12px;">
          ${stepPanelHtml}
          <div class="ow20-wizard-footer">
            <button type="button" class="ow20-btn ow20-btn-ghost" id="ow20WzPrevBtn" ${step === 1 ? 'disabled' : ''}>上一步</button>
            <div class="ow20-topbar-actions">
              ${step < 4 ? `<button type="button" class="ow20-btn ow20-btn-primary" id="ow20WzNextBtn">下一步</button>` : ''}
            </div>
          </div>
        </div>
        <div class="ow20-map-box">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--ow-text-secondary);">
            <span>航線預覽</span>
            <span class="ow20-num">${depSel?.value || 'RCSS'} → ${dstSel?.value || 'RCTP'}</span>
          </div>
          <div id="ow20MapSlot"></div>
        </div>
      </div>`;

    const mapSlot = byId('ow20MapSlot');
    const planMap = byId('planMap');
    const routePreview = byId('routePreview');
    if (mapSlot && planMap) {
      mapSlot.appendChild(planMap);
      if (routePreview) mapSlot.appendChild(routePreview);
    }

    // Wire bidirectional sync for step controls
    const bindSelect = (proxyId, realEl, onAfter) => {
      const p = byId(proxyId);
      if (!p || !realEl) return;
      cloneOptionsInto(realEl, p);
      p.addEventListener('change', () => {
        realEl.value = p.value;
        realEl.dispatchEvent(new Event('change', { bubbles: true }));
        if (typeof onAfter === 'function') onAfter();
      });
    };

    if (step === 1) {
      bindSelect('ow20WzCat', byId('aircraftCategory'), () => {
        const acProxy = byId('ow20WzAc');
        if (acProxy && acSel) cloneOptionsInto(acSel, acProxy);
        const info = byId('ow20WzAcInfo');
        if (info && acSel) info.textContent = acSel.selectedOptions?.[0]?.textContent || acSel.value;
      });
      bindSelect('ow20WzAc', acSel, () => {
        const info = byId('ow20WzAcInfo');
        if (info && acSel) info.textContent = acSel.selectedOptions?.[0]?.textContent || acSel.value;
      });
    } else if (step === 2) {
      bindSelect('ow20WzRegion', byId('airportRegion'), () => {
        cloneOptionsInto(depSel, byId('ow20WzDep'));
        cloneOptionsInto(dstSel, byId('ow20WzDst'));
      });
      const apSearchProxy = byId('ow20WzApSearch');
      const apSearchReal = byId('airportSearch');
      if (apSearchProxy && apSearchReal) {
        apSearchProxy.value = apSearchReal.value || '';
        apSearchProxy.addEventListener('input', () => {
          apSearchReal.value = apSearchProxy.value;
          apSearchReal.dispatchEvent(new Event('input', { bubbles: true }));
          cloneOptionsInto(depSel, byId('ow20WzDep'));
          cloneOptionsInto(dstSel, byId('ow20WzDst'));
        });
      }
      bindSelect('ow20WzDep', depSel);
      bindSelect('ow20WzDst', dstSel);
    } else if (step === 3) {
      bindSelect('ow20WzStart', stSel);
      bindSelect('ow20WzQuality', qSel);
      bindSelect('ow20WzWeather', wxSel);
      bindSelect('ow20WzSpeedProfile', spSel);
      bindSelect('ow20WzCruiseWind', cwSel);
      const tProxy = byId('ow20WzTime');
      if (tProxy && tmEl) {
        tProxy.addEventListener('change', () => {
          tmEl.value = tProxy.value;
          tmEl.dispatchEvent(new Event('change', { bubbles: true }));
        });
      }
      const wpProxy = byId('ow20WzWaypoints');
      if (wpProxy && wpEl) {
        wpProxy.addEventListener('input', () => {
          wpEl.value = wpProxy.value;
          wpEl.dispatchEvent(new Event('input', { bubbles: true }));
        });
      }
    } else if (step === 4) {
      byId('ow20WzFlyBtn')?.addEventListener('click', () => {
        const les = byId('lesson');
        if (les) {
          les.value = 'free';
          les.dispatchEvent(new Event('change', { bubbles: true }));
        }
        byId('fly')?.click();
      });
      byId('ow20WzApproachBtn')?.addEventListener('click', () => byId('approach')?.click());
      byId('ow20WzCruiseBtn')?.addEventListener('click', () => byId('quickFastCruise')?.click());
    }

    byId('ow20StageQuickFlyBtn')?.addEventListener('click', quickFlight);
    byId('ow20WzPrevBtn')?.addEventListener('click', () => setWizardStep(Math.max(1, step - 1)));
    byId('ow20WzNextBtn')?.addEventListener('click', () => setWizardStep(Math.min(4, step + 1)));
    stage.querySelectorAll('[data-ow20-step]').forEach((btn) => {
      btn.addEventListener('click', () => setWizardStep(Number(btn.dataset.ow20Step) || 1));
    });
  }

  function renderMissionsStage(stage) {
    const chapters = root.SkyboundCampaign?.allChapters || [];
    const prog = root.SkyboundCampaign?.getProgress?.() || {};
    const quickChallenges = [
      { quick: 'sunset', title: '松山夕陽起飛', desc: '黃金時刻離場巡航體驗', tag: '快速' },
      { quick: 'landing', title: '桃園 ILS 進場降落', desc: '練習穩定下滑道與跑道對準', tag: '進場' },
      { quick: 'stormApproach', title: '雷暴微下衝進場', desc: '低能見度與風切變處置演練', tag: '天氣' },
      { quick: 'refueling', title: '空中加油對接', desc: '與 KC-135 加油機保持編隊受油', tag: '戰術' },
      { quick: 'carrierCatapult', title: '航空母艦彈射起飛', desc: '甲板蒸汽彈射與離艦爬升', tag: '航艦' },
      { quick: 'carrierTrap', title: '航艦攔截降落', desc: '尾鉤捕捉攔截索精準著艦', tag: '航艦' },
      { quick: 'duel', title: '一對一戰術空戰', desc: '雷達鎖定與中程接戰訓練', tag: '空戰' },
      { lesson: 'airline', title: '定期載客任務', desc: '桃園至高雄航班派遣與客艙服務', tag: '民航' },
      { lesson: 'naritaCargo', title: '747-8F 貨運夜航', desc: '裝載配重、跨海夜航至東京成田', tag: '貨運' }
    ];

    const chapterCards = chapters.slice(0, 12).map((ch) => {
      const stars = prog[ch.id]?.stars || 0;
      return `
        <button type="button" class="ow20-item-card" data-ow20-chapter="${ch.id}">
          <span class="ow20-tag${stars ? ' done' : ''}">${ch.code || 'CH'} · ${stars ? `完成 ${stars}★` : ch.durationLabel || '任務'}</span>
          <strong>${ch.title}</strong>
          <small>${ch.departure || ''} → ${ch.destination || ''} · ${String(ch.aircraft || '').toUpperCase()}</small>
        </button>`;
    }).join('');

    stage.innerHTML = `
      <div class="ow20-stage-head">
        <div>
          <h2>任務中心</h2>
          <p>選擇劇情章節、定期客貨運派遣或特殊氣象戰術挑戰</p>
        </div>
      </div>
      <div class="ow20-grid-3">
        ${quickChallenges.map((c) => `
          <button type="button" class="ow20-item-card" ${c.quick ? `data-ow20-quick="${c.quick}"` : `data-ow20-lesson="${c.lesson}"`}>
            <span class="ow20-tag accent">${c.tag}</span>
            <strong>${c.title}</strong>
            <small>${c.desc}</small>
          </button>`).join('')}
      </div>
      ${chapterCards ? `
        <div class="ow20-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-weight:500;">戰役與資格章節</strong>
            <span class="ow20-tag">${chapters.length} 關卡</span>
          </div>
          <div class="ow20-grid-3">${chapterCards}</div>
        </div>` : ''}`;

    stage.querySelectorAll('[data-ow20-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = byId('quickFlights')?.querySelector(`[data-quick="${btn.dataset.ow20Quick}"]`);
        if (q) q.click();
      });
    });
    stage.querySelectorAll('[data-ow20-lesson]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const les = byId('lesson');
        if (les) {
          les.value = btn.dataset.ow20Lesson;
          les.dispatchEvent(new Event('change', { bubbles: true }));
        }
        byId('fly')?.click();
      });
    });
    stage.querySelectorAll('[data-ow20-chapter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        root.SkyboundCampaign?.startChapter?.(Number(btn.dataset.ow20Chapter));
      });
    });
  }

  function renderMultiplayerStage(stage) {
    const mpRoom = byId('mpRoomInput')?.value || '8888';
    const mpCall = byId('mpCallsignInput')?.value || '';
    const mpStatus = byId('mpStatusText')?.textContent || '未連線';
    const mpFb = byId('mpFeedbackMsg')?.textContent || '';
    const rooms = [
      ['8888', '8888 公共大廳'],
      ['DOGFIGHT', 'DOGFIGHT 空戰'],
      ['CARRIER', 'CARRIER 航艦'],
      ['REFUEL', 'REFUEL 加油'],
      ['RCSS-01', 'RCSS-01 松山'],
      ['RCTP-HEAVY', 'RCTP-HEAVY 桃園']
    ];

    stage.innerHTML = `
      <div class="ow20-stage-head">
        <div>
          <h2>多人連線</h2>
          <p>加入分流空域或建立專屬房間號，連線狀態依實際握手結果即時顯示</p>
        </div>
        <span class="ow20-tag accent" id="ow20MpStatusTag">${mpStatus}</span>
      </div>
      <div class="ow20-card">
        <div class="ow20-pill-row" id="ow20MpRooms">
          ${rooms.map(([id, label]) => `<button type="button" class="ow20-pill${mpRoom === id ? ' active' : ''}" data-ow20-room="${id}">${label}</button>`).join('')}
        </div>
        <div class="ow20-form-row">
          <label class="ow20-field">房間號 (Room ID)
            <input type="text" id="ow20MpRoomInput" value="${mpRoom}" placeholder="例如 8888 或 TAIPEI">
          </label>
          <label class="ow20-field">機長呼號 (Callsign)
            <input type="text" id="ow20MpCallsignInput" value="${mpCall}" placeholder="例如 CAL001">
          </label>
        </div>
        <div class="ow20-topbar-actions">
          <button type="button" class="ow20-btn ow20-btn-primary" id="ow20MpLaunchBtn">${ICONS.users} 連線並進入空域</button>
          <button type="button" class="ow20-btn" id="ow20MpJoinBtn">加入房間</button>
          <button type="button" class="ow20-btn" id="ow20MpCustomBtn">建立專屬房號</button>
          <button type="button" class="ow20-btn" id="ow20MpCopyBtn">複製邀請連結</button>
          <button type="button" class="ow20-btn ow20-btn-ghost" id="ow20MpLeaveBtn">退出房間</button>
        </div>
        <p id="ow20MpMsg" style="margin:0;font-size:12.5px;color:var(--ow-text-secondary);">${mpFb}</p>
      </div>`;

    const syncMpInputs = () => {
      const r = byId('ow20MpRoomInput')?.value || '8888';
      const c = byId('ow20MpCallsignInput')?.value || '';
      if (byId('mpRoomInput')) byId('mpRoomInput').value = r;
      if (byId('mpCallsignInput')) byId('mpCallsignInput').value = c;
    };

    stage.querySelectorAll('[data-ow20-room]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inp = byId('ow20MpRoomInput');
        if (inp) inp.value = btn.dataset.ow20Room;
        syncMpInputs();
        stage.querySelectorAll('[data-ow20-room]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    byId('ow20MpJoinBtn')?.addEventListener('click', () => {
      syncMpInputs();
      byId('mpJoinBtn')?.click();
      setTimeout(() => {
        const stEl = byId('ow20MpStatusTag');
        const msgEl = byId('ow20MpMsg');
        if (stEl && byId('mpStatusText')) stEl.textContent = byId('mpStatusText').textContent;
        if (msgEl && byId('mpFeedbackMsg')) msgEl.textContent = byId('mpFeedbackMsg').textContent;
      }, 80);
    });
    byId('ow20MpCustomBtn')?.addEventListener('click', () => {
      byId('mpCustomRoomBtn')?.click();
      if (byId('ow20MpRoomInput') && byId('mpRoomInput')) byId('ow20MpRoomInput').value = byId('mpRoomInput').value;
    });
    byId('ow20MpCopyBtn')?.addEventListener('click', () => byId('mpCopyUrlBtn')?.click());
    byId('ow20MpLeaveBtn')?.addEventListener('click', () => byId('mpLeaveBtn')?.click());
    byId('ow20MpLaunchBtn')?.addEventListener('click', () => {
      syncMpInputs();
      byId('mpJoinBtn')?.click();
      const qMp = byId('quickMultiplayer');
      if (qMp) qMp.click();
      else {
        const les = byId('lesson');
        if (les) { les.value = 'multiplayer'; les.dispatchEvent(new Event('change', { bubbles: true })); }
        byId('fly')?.click();
      }
    });
  }

  function renderTrainingStage(stage) {
    const tutProgress = root.SkyboundTutorial?.getProgress?.() || {};
    stage.innerHTML = `
      <div class="ow20-stage-head">
        <div>
          <h2>飛行訓練</h2>
          <p>6 階段實時狀態驅動訓練，依真實姿態、速度與航線完成度自動推進</p>
        </div>
        <button type="button" class="ow20-btn ow20-btn-primary" id="ow20StartTut1Btn">${ICONS.training} 從第 1 階段開始</button>
      </div>
      <div class="ow20-grid-2">
        ${TRAINING_STAGES.map((s) => {
          const done = Boolean(tutProgress[s.stage]?.completed);
          return `
            <button type="button" class="ow20-item-card" data-ow20-tut-stage="${s.stage}">
              <span class="ow20-tag${done ? ' done' : ' accent'}">Stage ${s.stage} / 6${done ? ' · 已完成' : ''}</span>
              <strong>${s.title}</strong>
              <small>${s.desc}</small>
            </button>`;
        }).join('')}
      </div>`;

    byId('ow20StartTut1Btn')?.addEventListener('click', () => launchTrainingStage(1));
    stage.querySelectorAll('[data-ow20-tut-stage]').forEach((btn) => {
      btn.addEventListener('click', () => launchTrainingStage(Number(btn.dataset.ow20TutStage)));
    });
  }

  function renderDrivingStage(stage) {
    const cars = root.SkyboundGroundExplorer?.REAL_CARS || [
      { id: 'tw_police', name: '國道紅斑馬警車 (BMW 530i)' },
      { id: 'gt3rs', name: 'Porsche 911 GT3 RS (992)' },
      { id: 'ranger_raptor', name: 'Ford Ranger Raptor 越野皮卡' }
    ];
    const assists = root.SkyboundGroundExplorer?.getDrivingAssists?.() || { steerAssist: 0.6, tcs: true, cameraShake: 'conservative' };
    const pb = root.SkyboundProvingGround?.getBestLap?.();
    const pbText = pb && Number.isFinite(pb.bestMs) ? `${(pb.bestMs / 1000).toFixed(2)} 秒` : '尚無紀錄';

    stage.innerHTML = `
      <div class="hq-stage-head">
        <div>
          <h2>地面駕駛與試車場</h2>
          <p>120 Hz 固定時間步車輛物理、先煞停再切倒檔、4 組防穿模鏡頭，與兩條開放公路示範線及桃園大園封閉試車場。</p>
        </div>
        <button type="button" class="ow20-btn ow20-btn-accent" id="hqOpenStudioGarageBtn">${ICONS.car} 開啟 3D 攝影棚車庫</button>
      </div>
      <div class="hq-card-grid">
        <div class="hq-card">
          <h3>台北都會通勤示範線</h3>
          <p>台北信義 101 經市區幹道銜接高架快速道路，自由巡航不強制計時。</p>
          <div class="hq-tag-row"><span class="hq-tag is-accent">精修路段</span><span class="hq-tag">自由巡航</span></div>
          <button type="button" class="ow20-btn ow20-btn-primary" id="hqRouteTaipeiBtn">立即出發（台北通勤）</button>
        </div>
        <div class="hq-card">
          <h3>東北角山海景觀示範線</h3>
          <p>台 2 線海岸與彎道巡航，體驗真實懸吊重心轉移與保守視野速度感。</p>
          <div class="hq-tag-row"><span class="hq-tag is-accent">山海彎道</span><span class="hq-tag">自由巡航</span></div>
          <button type="button" class="ow20-btn" id="hqRouteCoastBtn">出發（東北角山海）</button>
        </div>
        <div class="hq-card">
          <h3>台灣經典秘境公路（純淨漫遊）</h3>
          <p>陸空雙層高清地貌＋真實貼地雙黃線護欄＋專屬電影光影，一鍵無 HUD 漫遊台灣經典路線。</p>
          <div class="hq-tag-row"><span class="hq-tag is-accent">陸空雙層地表</span><span class="hq-tag is-positive">純淨漫遊 (V)</span></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
            <button type="button" class="ow20-btn ow20-btn-primary" id="hqRoadWulingBtn">⛰ 武嶺 3275m</button>
            <button type="button" class="ow20-btn" id="hqRoadJiufenBtn">🏮 九份雨夜</button>
            <button type="button" class="ow20-btn" id="hqRoadTaimaliBtn">🌊 太麻里日出</button>
          </div>
        </div>
        <div class="hq-card">
          <h3>桃園大園封閉試車場</h3>
          <p>獨立封閉環形試車道（4 個檢查點、路緣石與起終點龍門），單圈最佳：<strong>${pbText}</strong>。</p>
          <div class="hq-tag-row"><span class="hq-tag is-positive">封閉計時</span><span class="hq-tag">重試保留最佳</span></div>
          <button type="button" class="ow20-btn ow20-btn-primary" id="hqProvingGroundBtn">進入大園封閉試車場</button>
        </div>
        <div class="hq-card">
          <h3>車輛與駕駛輔助（具名可調）</h3>
          <label class="ow20-field">選擇車輛
            <select id="hqDriveCarSelect">${cars.map((c) => `<option value="${c.id}">${c.name}</option>`).join('')}</select>
          </label>
          <div class="hq-tag-row" style="align-items:center;justify-content:space-between;">
            <label style="font-size:12px;display:inline-flex;align-items:center;gap:6px;"><input type="checkbox" id="hqAssistTcs" ${assists.tcs ? 'checked' : ''}> 循跡防滑 (TCS)</label>
            <label style="font-size:12px;display:inline-flex;align-items:center;gap:6px;">轉向輔助
              <select id="hqAssistSteer" style="padding:3px 6px;border-radius:6px;background:#080E18;color:#EDF3FA;border:1px solid #263549;">
                <option value="0" ${assists.steerAssist <= 0.1 ? 'selected' : ''}>關閉</option>
                <option value="0.6" ${assists.steerAssist > 0.1 && assists.steerAssist < 0.85 ? 'selected' : ''}>標準</option>
                <option value="1" ${assists.steerAssist >= 0.85 ? 'selected' : ''}>高輔助</option>
              </select>
            </label>
          </div>
        </div>
      </div>`;

    const carSel = byId('hqDriveCarSelect');
    const savedCar = readStorage('skybound.selectedCar', '');
    if (carSel && savedCar && [...carSel.options].some((o) => o.value === savedCar)) {
      carSel.value = savedCar;
    }
    const syncAssists = () => {
      root.SkyboundGroundExplorer?.setDrivingAssists?.({
        tcs: Boolean(byId('hqAssistTcs')?.checked),
        steerAssist: Number(byId('hqAssistSteer')?.value || 0.6)
      });
    };
    byId('hqAssistTcs')?.addEventListener('change', syncAssists);
    byId('hqAssistSteer')?.addEventListener('change', syncAssists);
    byId('hqOpenStudioGarageBtn')?.addEventListener('click', () => {
      root.SkyboundStudioGarage?.open?.({ carId: carSel?.value || 'gt3rs' });
    });
    byId('hqRouteTaipeiBtn')?.addEventListener('click', () => {
      syncAssists();
      root.SkyboundGroundExplorer?.launchDirectDrive?.(carSel?.value || 'tw_police', 'route_taipei_commute');
    });
    byId('hqRouteCoastBtn')?.addEventListener('click', () => {
      syncAssists();
      root.SkyboundGroundExplorer?.launchDirectDrive?.(carSel?.value || 'gt3rs', 'route_coast_mountain');
    });
    byId('hqProvingGroundBtn')?.addEventListener('click', () => {
      syncAssists();
      root.SkyboundGroundExplorer?.launchDirectDrive?.(carSel?.value || 'gt3rs', 'dayuan_proving_ground');
    });
    const launchClassicRoad = (routeId) => {
      syncAssists();
      if (root.SkyboundRoadUnfolds?.teleportToClassicRoute) {
        root.SkyboundRoadUnfolds.teleportToClassicRoute(routeId, {
          carId: carSel?.value || 'gt3rs',
          applyAtmosphere: true,
          pureRoam: true
        });
      }
    };
    byId('hqRoadWulingBtn')?.addEventListener('click', () => launchClassicRoad('wuling_14a'));
    byId('hqRoadJiufenBtn')?.addEventListener('click', () => launchClassicRoad('jiufen_coastal'));
    byId('hqRoadTaimaliBtn')?.addEventListener('click', () => launchClassicRoad('taimali_kenting'));
  }

  function renderRecordsStage(stage) {
    const disclosure = root.SkyboundPerf?.getRenderDisclosure?.() || {};
    const activeTier = disclosure.effectiveQuality || disclosure.tier || 'auto';
    const activePathText = disclosure.activeRenderPath || disclosure.renderPath || 'WebGL2 PBR 光柵化（PMREM 環境反射）';
    const activeNoteText = disclosure.webgpuNote || disclosure.note || '標準即時渲染不使用光線追蹤，不誇稱光追。';
    const tiers = [
      { id: '2d', label: '2D 相容', desc: '無 WebGL 可直接起飛的 2D 儀表跑道模式' },
      { id: 'low', label: '流暢 (Low)', desc: '行動端與輕量筆電優先穩定幀率' },
      { id: 'auto', label: '自動平衡 (Auto)', desc: '遲滯式動態解析度與陰影平衡' },
      { id: 'high', label: '高畫質 (High)', desc: '較高陰影與城市細節（需中階以上 GPU）' }
    ];
    const backupExists = Boolean(root.localStorage?.getItem?.('skybound.saveBackup.v3'));
    const comfort = root.SkyboundGTA6Visuals?.getVisualOptions?.() || { filmGrain: false, vignette: true, bloom: true };

    stage.innerHTML = `
      <div class="hq-stage-head">
        <div>
          <h2>設定、紀錄與相片模式</h2>
          <p>誠實顯示目前渲染路徑與畫質檔位、視覺舒適度開關、存檔遷移備份與單人相片模式。</p>
        </div>
        <button type="button" class="ow20-btn ow20-btn-primary" id="hqLaunchPhotoModeBtn">${ICONS.camera} 開啟相片／路徑追蹤拍照</button>
      </div>
      <div class="hq-card-grid">
        <div class="hq-card">
          <h3>誠實渲染路徑與畫質檔位</h3>
          <p>目前路徑：<strong>${activePathText}</strong><br>${activeNoteText}</p>
          <div class="hq-tag-row">
            ${tiers.map((t) => `<button type="button" class="ow20-pill${activeTier === t.id ? ' active' : ''}" data-hq-tier="${t.id}" title="${t.desc}">${t.label}</button>`).join('')}
          </div>
        </div>
        <div class="hq-card">
          <h3>視覺舒適度與效能診斷</h3>
          <div style="display:flex;flex-direction:column;gap:8px;font-size:12.5px;">
            <label><input type="checkbox" id="hqOptBloom" ${comfort.bloom !== false ? 'checked' : ''}> 適度柔光高光 (Bloom)</label>
            <label><input type="checkbox" id="hqOptVignette" ${comfort.vignette !== false ? 'checked' : ''}> 輕量鏡頭暗角 (Vignette)</label>
            <label><input type="checkbox" id="hqOptGrain" ${comfort.filmGrain ? 'checked' : ''}> 底片微粒感 (Film Grain)</label>
          </div>
          <div class="hq-tag-row">
            <button type="button" class="ow20-btn" id="hqOpenSettingsDrawerBtn">進階系統設定</button>
            <button type="button" class="ow20-btn" id="hqOpenLogDrawerBtn">飛行紀錄</button>
            <button type="button" class="ow20-btn" id="hqOpenManualsDrawerBtn">手冊與授權</button>
          </div>
        </div>
        <div class="hq-card">
          <h3>存檔遷移與備份保護 (Schema v3)</h3>
          <p>舊版 <code>v1/v2</code> 存檔已採非破壞性自動備份與遷移，不會清除既有生涯與任務進度。</p>
          <div class="hq-tag-row">
            <span class="hq-tag is-positive">${backupExists ? '已建立 v3 安全備份' : '全新 v3 存檔'}</span>
            ${backupExists ? '<button type="button" class="ow20-btn" id="hqRollbackSaveBtn">還原遷移前備份</button>' : ''}
          </div>
        </div>
      </div>`;

    stage.querySelectorAll('[data-hq-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = btn.dataset.hqTier;
        if (tier === '2d') {
          byId('start2D')?.click();
          return;
        }
        root.SkyboundPerf?.setQuality?.(tier);
        const qSel = byId('quality');
        if (qSel && [...qSel.options].some((o) => o.value === tier)) {
          qSel.value = tier;
          qSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        syncRenderBadge();
        renderRecordsStage(stage);
      });
    });

    const syncComfort = () => {
      root.SkyboundGTA6Visuals?.setVisualOptions?.({
        bloom: Boolean(byId('hqOptBloom')?.checked),
        vignette: Boolean(byId('hqOptVignette')?.checked),
        filmGrain: Boolean(byId('hqOptGrain')?.checked)
      });
    };
    byId('hqOptBloom')?.addEventListener('change', syncComfort);
    byId('hqOptVignette')?.addEventListener('change', syncComfort);
    byId('hqOptGrain')?.addEventListener('change', syncComfort);
    byId('hqLaunchPhotoModeBtn')?.addEventListener('click', () => root.SkyboundPhotoMode?.open?.());
    byId('hqOpenSettingsDrawerBtn')?.addEventListener('click', () => openDrawer('settings'));
    byId('hqOpenLogDrawerBtn')?.addEventListener('click', () => openDrawer('log'));
    byId('hqOpenManualsDrawerBtn')?.addEventListener('click', () => openDrawer('manuals'));
    byId('hqSwitchLegacyBtn')?.addEventListener('click', () => setLegacyUi(true));
    byId('hqRollbackSaveBtn')?.addEventListener('click', () => {
      const res = root.SkyboundSaveMigration?.rollbackSaveMigration?.();
      if (res?.ok) {
        alert(`已還原 ${res.restoredKeys.length} 筆舊版存檔備份。`);
      }
    });
  }

  function renderHangarStage(stage) {
    const livSel = byId('liveryThemeSelect');
    const walletText = byId('wallet')?.textContent || '';
    const shopText = byId('shopInfo')?.textContent || '';
    const c172Meta = root.SkyboundAircraftRegistry?.getMetadata?.('c172s');
    const a223Meta = root.SkyboundAircraftRegistry?.getMetadata?.('a223');
    stage.innerHTML = `
      <div class="hq-stage-head">
        <div>
          <h2>3D 機庫與展示車庫</h2>
          <p>雙展示棚：航空 3D 機庫（主基準精修機型 SB-172 / A220-300）與 3D 汽車攝影棚車庫。</p>
        </div>
        <div class="ow20-topbar-actions">
          <button type="button" class="ow20-btn ow20-btn-primary" id="ow20Enter3dHangarBtn">${ICONS.hangar} 開啟 3D 民航機庫</button>
          <button type="button" class="ow20-btn ow20-btn-accent" id="ow20EnterStudioGarageBtn">${ICONS.car} 開啟 3D 攝影棚車庫</button>
        </div>
      </div>
      <div class="hq-card-grid">
        <div class="hq-card">
          <h3>主基準精修民航機型</h3>
          <p><strong>${c172Meta?.displayName || 'SB-172 / Cessna 172S'}</strong>：${c172Meta?.cockpitType || '3D 基礎儀表座艙'} · 預算 ${c172Meta?.budget?.maxTrianglesNear || 18500} tris</p>
          <p><strong>${a223Meta?.displayName || 'Airbus A220-300'}</strong>：${a223Meta?.cockpitType || '3D 雙發玻璃座艙'} · 預算 ${a223Meta?.budget?.maxTrianglesNear || 26000} tris</p>
          <div class="hq-tag-row"><span class="hq-tag is-positive">地面切齊起落架</span><span class="hq-tag is-accent">物理連動舵面</span><span class="hq-tag">確認才寫入塗裝</span></div>
        </div>
        <div class="hq-card">
          <h3>機庫資產與塗裝預覽</h3>
          <div class="ow20-summary-item"><span>目前資產</span><strong>${walletText || shopText || '可用機隊已載入'}</strong></div>
          <label class="ow20-field">機身塗裝貼膜
            <select id="ow20HangarLivery"></select>
          </label>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="ow20-btn" id="ow20BuyLiveryBtn">購買／套用塗裝</button>
            <button type="button" class="ow20-btn" id="ow20BuyPlaneBtn">購買目前機型</button>
          </div>
          <p id="ow20ShopMsg" style="margin:0;font-size:12.5px;color:var(--ow-text-secondary);">${byId('shopMessage')?.textContent || ''}</p>
        </div>
      </div>`;

    byId('ow20EnterStudioGarageBtn')?.addEventListener('click', () => {
      root.SkyboundStudioGarage?.open?.();
    });

    const livProxy = byId('ow20HangarLivery');
    if (livProxy && livSel) {
      cloneOptionsInto(livSel, livProxy);
      livProxy.addEventListener('change', () => {
        livSel.value = livProxy.value;
        livSel.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
    byId('ow20Enter3dHangarBtn')?.addEventListener('click', () => byId('openHangar')?.click());
    byId('ow20BuyLiveryBtn')?.addEventListener('click', () => {
      byId('buyLivery')?.click();
      if (byId('ow20ShopMsg') && byId('shopMessage')) byId('ow20ShopMsg').textContent = byId('shopMessage').textContent;
    });
    byId('ow20BuyPlaneBtn')?.addEventListener('click', () => {
      byId('buyPlane')?.click();
      if (byId('ow20ShopMsg') && byId('shopMessage')) byId('ow20ShopMsg').textContent = byId('shopMessage').textContent;
    });
  }

  function renderWorldStage(stage) {
    const cars = root.SkyboundGroundExplorer?.REAL_CARS || [
      { id: 'tw_police', name: '國道紅斑馬警車 (BMW 530i)' },
      { id: 'gt3rs', name: 'Porsche 911 GT3 RS (992)' },
      { id: 'ranger_raptor', name: 'Ford Ranger Raptor 越野皮卡' }
    ];
    const spots = (root.SkyboundGroundExplorer?.DRIVE_SPOTS || [
      { id: 'tw_n1_wuyang', label: '國道1號 五楊高架 38K' },
      { id: 'tw_14a_wuling', label: '台14甲 合歡山武嶺 3275m' },
      { id: 'city_taipei101', label: '台北市信義區 (台北 101)' }
    ]).filter((s) => !s.dynamic);

    stage.innerHTML = `
      <div class="hq-stage-head">
        <div>
          <h2>台灣實景探索</h2>
          <p>誠實標示精修地景區域與一般程序覆蓋區域，支援安全道路落地點驗證、機場航廈步行與全球衛星地圖。</p>
        </div>
      </div>
      <div class="hq-coverage-bar">
        <div><span class="hq-coverage-dot" style="background:#53D08E;"></span><strong>精修區域</strong>：桃園機場 (RCTP) 與大園封閉試車場、台北信義／松山 (RCSS)、國道一號五楊高架、東北角海岸</div>
        <div><span class="hq-coverage-dot" style="background:#73CCF2;"></span><strong>一般覆蓋區域</strong>：中南部與東部市鎮、合歡山武嶺、全球 360+ 機場（依衛星底圖與程序地形生成）</div>
      </div>
      <div class="ow20-grid-2">
        <div class="ow20-card">
          <strong style="font-weight:500;">安全道路駕駛（${cars.length} 款車輛）</strong>
          <label class="ow20-field">車輛
            <select id="ow20WorldCar">${cars.map((c) => `<option value="${c.id}">${c.name}</option>`).join('')}</select>
          </label>
          <label class="ow20-field">出發路段
            <select id="ow20WorldSpot">${spots.map((s) => `<option value="${s.id}">${s.label || s.id}</option>`).join('')}</select>
          </label>
          <button type="button" class="ow20-btn ow20-btn-primary" id="ow20LaunchDriveBtn">安全落地並出發</button>
        </div>
        <div class="ow20-card">
          <strong style="font-weight:500;">步行漫遊與衛星地圖</strong>
          <small style="color:var(--ow-text-secondary);line-height:1.5;">走進機場航廈內部、參觀地標建築，或開啟全球衛星地圖自由傳送起降。</small>
          <div class="ow20-topbar-actions">
            <button type="button" class="ow20-btn" id="ow20WalkTerminalBtn">進入機場航廈</button>
            <button type="button" class="ow20-btn" id="ow20WalkWulingBtn">武嶺觀景台步行</button>
            <button type="button" class="ow20-btn ow20-btn-accent" id="ow20OpenUnifiedMapBtn">${ICONS.globe} 開啟衛星世界地圖</button>
          </div>
        </div>
      </div>`;

    byId('ow20LaunchDriveBtn')?.addEventListener('click', () => {
      const carId = byId('ow20WorldCar')?.value || 'tw_police';
      const spotId = byId('ow20WorldSpot')?.value || 'tw_n1_wuyang';
      root.SkyboundGroundExplorer?.launchDirectDrive?.(carId, spotId);
    });
    byId('ow20WalkTerminalBtn')?.addEventListener('click', () => {
      root.SkyboundGroundExplorer?.launchDirectWalk?.('terminal');
    });
    byId('ow20WalkWulingBtn')?.addEventListener('click', () => {
      root.SkyboundGroundExplorer?.launchDirectWalk?.('tw_14a_wuling');
    });
    byId('ow20OpenUnifiedMapBtn')?.addEventListener('click', () => {
      if (root.SkyboundUnifiedMap?.open) {
        root.SkyboundUnifiedMap.open();
      } else {
        byId('openAsiaMap')?.click();
      }
    });
  }

  function ensureSecondaryModal() {
    if (typeof document === 'undefined') return null;
    let modal = byId('ow20SecondaryModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'ow20SecondaryModal';
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'ow20DrawerTitle');
    modal.innerHTML = `
      <div class="ow20-drawer">
        <div class="ow20-drawer-head">
          <strong id="ow20DrawerTitle" style="font-size:15px;font-weight:500;">設定與紀錄</strong>
          <button type="button" class="ow20-btn ow20-btn-ghost" id="ow20DrawerCloseBtn" aria-label="關閉視窗">${ICONS.close}</button>
        </div>
        <div class="ow20-drawer-tabs" role="tablist">
          <button type="button" class="ow20-pill" data-ow20-drawer-tab="settings">設定</button>
          <button type="button" class="ow20-pill" data-ow20-drawer-tab="log">飛行紀錄</button>
          <button type="button" class="ow20-pill" data-ow20-drawer-tab="achievements">成就勳章</button>
          <button type="button" class="ow20-pill" data-ow20-drawer-tab="manuals">操作手冊</button>
        </div>
        <div class="ow20-drawer-body" id="ow20DrawerBody"></div>
      </div>`;
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('#ow20DrawerCloseBtn')) {
        closeDrawer();
        return;
      }
      const tabBtn = e.target.closest('[data-ow20-drawer-tab]');
      if (tabBtn) openDrawer(tabBtn.dataset.ow20DrawerTab);
    });
    document.body.appendChild(modal);
    return modal;
  }

  function openDrawer(tab = 'settings') {
    if (typeof document !== 'undefined' && document.activeElement && document.activeElement !== document.body) {
      state.lastFocusedEl = document.activeElement;
    }
    const modal = ensureSecondaryModal();
    if (!modal) return;
    parkSharedNodesSafely();
    state.drawerTab = tab;
    modal.hidden = false;

    modal.querySelectorAll('[data-ow20-drawer-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.ow20DrawerTab === tab);
    });

    const titleMap = { settings: '系統與操控設定', log: '飛行紀錄與訓練進度', achievements: '成就勳章與資格', manuals: '操作手冊與資料來源' };
    const titleEl = byId('ow20DrawerTitle');
    if (titleEl) titleEl.textContent = titleMap[tab] || '設定';

    const body = byId('ow20DrawerBody');
    if (!body) return;

    if (tab === 'settings') {
      const curCtrlMode = getControlMode();
      const qSel = byId('quality');
      const dSel = byId('deviceMode');
      const sensEl = byId('sensitivity');
      const deadEl = byId('deadzone');
      const volEl = byId('flightVolume');
      const invEl = byId('invert');
      const kbEl = byId('keepBank');
      const msEl = byId('mouse');
      const rtEl = byId('rtLighting');

      body.innerHTML = `
        <div class="ow20-card">
          <strong style="font-weight:500;">操作模式（簡易 / 標準 / 專業）</strong>
          <div class="ow20-pill-row" id="ow20CtrlModeRow">
            ${CONTROL_MODES.map((m) => `<button type="button" class="ow20-pill${curCtrlMode === m.id ? ' active' : ''}" data-ow20-ctrl-mode="${m.id}">${m.label}</button>`).join('')}
          </div>
          <small id="ow20CtrlModeDesc" style="color:var(--ow-text-secondary);">${CONTROL_MODES.find((m) => m.id === curCtrlMode)?.desc || ''}</small>
        </div>
        <div class="ow20-card">
          <strong style="font-weight:500;">畫質與顯示</strong>
          <div class="ow20-form-row">
            <label class="ow20-field">渲染畫質<select id="ow20SetQuality"></select></label>
            <label class="ow20-field">介面模式<select id="ow20SetDevice"></select></label>
          </div>
          <label class="ow20-field">HUD 預設顯示
            <select id="ow20SetHudMode">
              <option value="immersive">沉浸模式</option>
              <option value="standard">標準 HUD</option>
              <option value="full">完整儀表</option>
            </select>
          </label>
          ${rtEl ? `<label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" id="ow20SetRt" ${rtEl.checked ? 'checked' : ''}> 光追光影與體積光</label>` : ''}
        </div>
        <div class="ow20-card">
          <strong style="font-weight:500;">飛控與靈敏度</strong>
          <label class="ow20-field">主音量 (<span id="ow20SetVolVal">${volEl?.value || 85}%</span>)<input type="range" id="ow20SetVol" min="0" max="100" value="${volEl?.value || 85}"></label>
          <label class="ow20-field">操控靈敏度 (<span id="ow20SetSensVal">${Math.round((Number(sensEl?.value || 0.55)) * 100)}%</span>)<input type="range" id="ow20SetSens" min="0.2" max="1" step="0.05" value="${sensEl?.value || 0.55}"></label>
          <label class="ow20-field">搖桿死區<input type="range" id="ow20SetDead" min="0" max="0.35" step="0.01" value="${deadEl?.value || 0.12}"></label>
          <div class="ow20-grid-2">
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" id="ow20SetInvert" ${invEl?.checked ? 'checked' : ''}> 反轉上下／俯仰</label>
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" id="ow20SetKeepBank" ${kbEl?.checked ? 'checked' : ''}> 維持傾斜角</label>
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" id="ow20SetMouse" ${msEl?.checked ? 'checked' : ''}> 滑鼠拖曳操控</label>
          </div>
          <button type="button" class="ow20-btn" id="ow20ResetCtrlBtn">恢復平順預設值</button>
        </div>
        <div class="ow20-card" id="ow20KeybindSlot">
          <strong style="font-weight:500;">按鍵設定</strong>
        </div>`;

      body.querySelectorAll('[data-ow20-ctrl-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = setControlMode(btn.dataset.ow20CtrlMode);
          body.querySelectorAll('[data-ow20-ctrl-mode]').forEach((b) => b.classList.toggle('active', b === btn));
          const desc = byId('ow20CtrlModeDesc');
          if (desc) desc.textContent = CONTROL_MODES.find((m) => m.id === mode)?.desc || '';
        });
      });

      const syncSel = (pId, realEl) => {
        const p = byId(pId);
        if (!p || !realEl) return;
        cloneOptionsInto(realEl, p);
        p.addEventListener('change', () => {
          realEl.value = p.value;
          realEl.dispatchEvent(new Event('change', { bubbles: true }));
          if (typeof realEl.onchange === 'function') realEl.onchange();
        });
      };
      syncSel('ow20SetQuality', qSel);
      syncSel('ow20SetDevice', dSel);

      const hudSel = byId('ow20SetHudMode');
      if (hudSel) {
        hudSel.value = state.hudMode;
        hudSel.addEventListener('change', () => setHudMode(hudSel.value));
      }

      const bindChk = (pId, realEl) => {
        const p = byId(pId);
        if (!p || !realEl) return;
        p.addEventListener('change', () => {
          realEl.checked = p.checked;
          realEl.dispatchEvent(new Event('change', { bubbles: true }));
        });
      };
      bindChk('ow20SetInvert', invEl);
      bindChk('ow20SetKeepBank', kbEl);
      bindChk('ow20SetMouse', msEl);
      bindChk('ow20SetRt', rtEl);

      const bindRng = (pId, realEl, outId, fmt) => {
        const p = byId(pId);
        if (!p || !realEl) return;
        p.addEventListener('input', () => {
          realEl.value = p.value;
          if (outId && byId(outId)) byId(outId).textContent = fmt(p.value);
          realEl.dispatchEvent(new Event('input', { bubbles: true }));
          realEl.dispatchEvent(new Event('change', { bubbles: true }));
        });
      };
      bindRng('ow20SetVol', volEl, 'ow20SetVolVal', (v) => `${Math.round(Number(v))}%`);
      bindRng('ow20SetSens', sensEl, 'ow20SetSensVal', (v) => `${Math.round(Number(v) * 100)}%`);
      bindRng('ow20SetDead', deadEl);

      byId('ow20ResetCtrlBtn')?.addEventListener('click', () => {
        byId('resetControls')?.click();
        openDrawer('settings');
      });

      const slot = byId('ow20KeybindSlot');
      const throttleKeysLabel = byId('throttleKeys')?.closest('label');
      const bindingsEl = byId('bindings');
      if (slot && throttleKeysLabel) slot.appendChild(throttleKeysLabel);
      if (slot && bindingsEl) slot.appendChild(bindingsEl);
      return;
    }

    if (tab === 'log') {
      body.innerHTML = `<div class="ow20-card" id="ow20LogSlot"><strong style="font-weight:500;">近期飛行與訓練紀錄</strong></div>`;
      const logSlot = byId('ow20LogSlot');
      const logEl = byId('log');
      if (logSlot && logEl) logSlot.appendChild(logEl);
      return;
    }

    if (tab === 'achievements') {
      const medals = root.SkyboundCampaign?.medals || [];
      const career = root.SkyboundCampaign?.getCareerStats?.() || { xp: 0, medals: [] };
      const unlockedSet = new Set(career.medals || []);
      body.innerHTML = `
        <div class="ow20-card">
          <div class="ow20-summary-item"><span>飛行經驗 XP</span><strong>${career.xp || 0} XP</strong></div>
          <div class="ow20-summary-item"><span>已解鎖勳章</span><strong>${unlockedSet.size} / ${medals.length || 0}</strong></div>
        </div>
        <div class="ow20-grid-2">
          ${medals.map((m) => `
            <div class="ow20-item-card${unlockedSet.has(m.id) ? ' active' : ''}" style="cursor:default;">
              <span class="ow20-tag${unlockedSet.has(m.id) ? ' done' : ''}">${unlockedSet.has(m.id) ? '已獲得' : '未解鎖'}</span>
              <strong>${m.name}</strong>
              <small>${m.desc}</small>
            </div>`).join('') || '<p style="color:var(--ow-text-secondary);font-size:13px;">完成任務與降落挑戰即可累積勳章與駕照資格。</p>'}
        </div>`;
      return;
    }

    if (tab === 'manuals') {
      body.innerHTML = `
        <div class="ow20-card">
          <strong style="font-weight:500;">快捷操作對照</strong>
          <div class="ow20-summary-list">
            <div class="ow20-summary-item"><span>油門增減</span><strong>W / S</strong></div>
            <div class="ow20-summary-item"><span>俯仰 / 滾轉</span><strong>↑ ↓ / ← →</strong></div>
            <div class="ow20-summary-item"><span>方向舵 / 配平</span><strong>Q E / Z X</strong></div>
            <div class="ow20-summary-item"><span>起落架 / 襟翼 / 煞車</span><strong>G / F / Space / B</strong></div>
            <div class="ow20-summary-item"><span>視角 / 姿態儀 / 多人</span><strong>C / H / U / Tab</strong></div>
          </div>
        </div>
        <div class="ow20-card">
          <strong style="font-weight:500;">技術文件與資料來源</strong>
          <div style="display:flex;flex-direction:column;gap:8px;font-size:13px;">
            <a href="iphone.html" style="color:var(--ow-accent);">iPhone 相容入口</a>
            <a href="models/SOURCES.txt" target="_blank" rel="noopener" style="color:var(--ow-accent);">機模來源與授權</a>
            <a href="VISUALS.txt" target="_blank" rel="noopener" style="color:var(--ow-accent);">臺北精修覆蓋與來源</a>
            <a href="VOYAGE.txt" target="_blank" rel="noopener" style="color:var(--ow-accent);">貨運航程操作手冊</a>
            <a href="BENCHMARKS.txt" target="_blank" rel="noopener" style="color:var(--ow-accent);">機型基準驗收手冊</a>
            <a href="REGIONAL.txt" target="_blank" rel="noopener" style="color:var(--ow-accent);">區域版操作與資料來源</a>
          </div>
        </div>`;
    }
  }

  function closeDrawer() {
    parkSharedNodesSafely();
    state.drawerTab = null;
    const modal = byId('ow20SecondaryModal');
    if (modal) modal.hidden = true;
    if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
      try { state.lastFocusedEl.focus(); } catch (_) {}
      state.lastFocusedEl = null;
    }
  }

  function setMainEntry(entryId) {
    const normalized = normalizeEntryId(entryId);
    state.activeEntry = normalized;
    renderMainStage();
  }

  function setWizardStep(stepNum) {
    state.wizardStep = Math.max(1, Math.min(4, Number(stepNum) || 1));
    if (state.activeEntry === 'aviation') renderMainStage();
  }

  function syncRenderBadge() {
    const pill = byId('hqRenderBadge');
    if (!pill) return;
    const info = root.SkyboundPerf?.getRenderDisclosure?.() || {};
    const tier = info.effectiveQuality || info.tier || 'auto';
    const pathText = info.activeRenderPath || info.renderPath || 'WebGL 光柵 + PMREM 環境反射';
    pill.textContent = `${pathText} · ${tier.toUpperCase()}`;
    pill.dataset.path = tier === '2d' ? '2d' : tier;
  }

  function resumeLastSession() {
    const last = root.SkyboundSaveMigration?.getLastSession?.();
    if (!last) {
      quickFlight();
      return;
    }
    const vid = last.vehicleId || last.aircraftId || last.carId;
    const loc = last.locationId || last.departure || last.spotId;
    if (last.mode === 'driving' || last.mode === 'drive' || last.mode === 'proving_ground') {
      root.SkyboundGroundExplorer?.launchDirectDrive?.(vid || 'gt3rs', loc || 'dayuan_proving_ground');
      return;
    }
    if (vid && byId('aircraft')) {
      byId('aircraft').value = vid;
      byId('aircraft').dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (loc && byId('departure')) {
      byId('departure').value = loc;
      byId('departure').dispatchEvent(new Event('change', { bubbles: true }));
    }
    quickFlight();
  }

  function renderBottomBar() {
    const bar = byId('hqBottomBar');
    if (!bar) return;
    const last = root.SkyboundSaveMigration?.getLastSession?.();
    const lastLabel = last && (last.label || [last.locationLabel, last.vehicleName].filter(Boolean).join(' · ') || last.mode);
    if (last && lastLabel) {
      bar.innerHTML = `
        <span class="hq-bottom-hint">歡迎回到台灣陸空總部 · 上次紀錄：<strong>${lastLabel}</strong></span>
        <div class="hq-bottom-ctas">
          <button type="button" class="hq-cta-primary" id="hqResumeLastBtn">${ICONS.zap} 繼續上次</button>
          <button type="button" class="hq-cta-secondary" id="hqSecondarySwitchBtn">${ICONS.car} 切換地面試駕</button>
        </div>`;
      byId('hqResumeLastBtn')?.addEventListener('click', resumeLastSession);
      byId('hqSecondarySwitchBtn')?.addEventListener('click', () => {
        root.SkyboundGroundExplorer?.launchDirectDrive?.('gt3rs', 'dayuan_proving_ground');
      });
    } else {
      bar.innerHTML = `
        <span class="hq-bottom-hint">初次造訪：任選桃園民航起飛或大園試車場試駕，支援鍵盤與觸控</span>
        <div class="hq-bottom-ctas">
          <button type="button" class="hq-cta-primary" id="ow20QuickFlyBtn">${ICONS.plane} 開始桃園起飛</button>
          <button type="button" class="hq-cta-secondary" id="hqQuickDriveBtn">${ICONS.car} 大園封閉試駕</button>
        </div>`;
      byId('ow20QuickFlyBtn')?.addEventListener('click', quickFlight);
      byId('hqQuickDriveBtn')?.addEventListener('click', () => {
        root.SkyboundGroundExplorer?.launchDirectDrive?.('gt3rs', 'dayuan_proving_ground');
      });
    }
  }

  function mountMainMenu() {
    if (typeof document === 'undefined') return;
    const plan = byId('plan');
    if (!plan) return;
    document.body?.classList?.add('ow20-active');
    plan.classList.add('ow20-enhanced');

    if (!byId('ow20LegacySwitchBar')) {
      const legacyBar = document.createElement('div');
      legacyBar.id = 'ow20LegacySwitchBar';
      legacyBar.hidden = true;
      legacyBar.innerHTML = `
        <span>目前為舊版介面 (<code>?ui=legacy</code>) · 所有存檔與功能與新版互通</span>
        <button type="button" class="ow20-btn ow20-btn-primary" id="ow20SwitchToHqBtn">切換新版台灣陸空總部</button>`;
      plan.prepend(legacyBar);
      byId('ow20SwitchToHqBtn')?.addEventListener('click', () => setLegacyUi(false));
    }

    if (!byId('ow20MenuShell')) {
      const shell = document.createElement('div');
      shell.id = 'ow20MenuShell';
      shell.className = 'hq-shell';
      shell.innerHTML = `
        <div class="hq-topbar">
          <div class="hq-brand-wrap">
            <h1 class="hq-brand-title" style="margin:0;">SKYBOUND <b>AIR</b> · 台灣陸空總部</h1>
            <span class="hq-breadcrumb" aria-label="目前位置">總部 &rsaquo; <strong id="hqBreadcrumbCurrent">民航起飛場</strong></span>
          </div>
          <div class="hq-topbar-right">
            <span class="hq-render-pill" id="hqRenderBadge">WebGL2 PBR 光柵</span>
            <span class="ow20-career-pill" id="ow20CareerChip">Open World Flight</span>
            <button type="button" class="ow20-btn ow20-btn-ghost" id="ow20BtnSettings">${ICONS.sliders} 設定</button>
            <button type="button" class="ow20-btn ow20-btn-accent" id="hqDownloadDesktopBtn">⬇ 下載電腦版</button>
          </div>
        </div>
        <div class="hq-body">
          <aside class="hq-directory" aria-label="台灣陸空總部場館導覽">
            <div class="hq-taiwan-map-card" aria-label="台灣陸空功能地圖">
              <div class="hq-taiwan-map-head">
                <span>台灣陸空功能導覽圖</span>
                <span>點選場館座標</span>
              </div>
              <svg class="hq-taiwan-map-svg" viewBox="0 0 220 164" role="img" aria-label="台灣島與 8 座陸空場館座標">
                <path d="M116 14 L138 22 L156 44 L152 78 L138 118 L114 148 L96 144 L74 114 L68 74 L84 40 Z" fill="#17304C" stroke="#73CCF2" stroke-opacity="0.55" stroke-width="1.5"/>
                ${ENTRANCES.map((e) => `
                  <g class="hq-map-pin${e.id === state.activeEntry ? ' is-active' : ''}" data-ow20-entry="${e.id}" tabindex="0" role="button" aria-label="${e.label}">
                    <circle cx="${e.pin.x}" cy="${e.pin.y}" r="5"/>
                    <text x="${e.pin.x + (e.pin.dx || 8)}" y="${e.pin.y + 3}" text-anchor="${e.pin.anchor || 'start'}">${e.pin.label}</text>
                  </g>`).join('')}
              </svg>
            </div>
            <div class="hq-mobile-hero">
              <div class="hq-mobile-hero-title">台灣陸空總部 · 即刻起飛或試駕</div>
              <div class="hq-mobile-hero-sub">行動端以靜態總部橫幅呈現，減少主選單電力與 GPU 負擔；左右滑動下方場館卡片切換功能。</div>
            </div>
            <div class="hq-pavilion-grid" id="ow20NavList" role="tablist" aria-label="八大場館">
              ${ENTRANCES.map((e) => `
                <button type="button" class="hq-pavilion-btn" data-ow20-entry="${e.id}" role="tab" aria-selected="${e.id === state.activeEntry}">
                  <span class="hq-pavilion-title">${ICONS[e.icon]} <span>${e.label}</span></span>
                  <span class="hq-pavilion-meta">${e.meta}</span>
                </button>`).join('')}
            </div>
          </aside>
          <section class="hq-stage" id="ow20Stage" aria-live="polite"></section>
        </div>
        <div class="hq-bottom-bar" id="hqBottomBar"></div>`;

      plan.prepend(shell);

      shell.addEventListener('click', (e) => {
        const navBtn = e.target.closest('[data-ow20-entry]');
        if (navBtn) {
          setMainEntry(navBtn.dataset.ow20Entry);
          return;
        }
        const drawerBtn = e.target.closest('[data-ow20-drawer]');
        if (drawerBtn) {
          openDrawer(drawerBtn.dataset.ow20Drawer);
        }
      });

      shell.addEventListener('keydown', (e) => {
        const tag = e.target?.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
        if (e.key === 'Escape' && state.drawerTab) {
          closeDrawer();
          return;
        }
        const navBtn = e.target.closest('.hq-pavilion-btn[data-ow20-entry]');
        if (!navBtn) return;
        const buttons = [...shell.querySelectorAll('.hq-pavilion-btn[data-ow20-entry]')];
        const idx = buttons.indexOf(navBtn);
        if (idx < 0) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          const next = buttons[(idx + 1) % buttons.length];
          next.focus();
          setMainEntry(next.dataset.ow20Entry);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          const prev = buttons[(idx - 1 + buttons.length) % buttons.length];
          prev.focus();
          setMainEntry(prev.dataset.ow20Entry);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setMainEntry(navBtn.dataset.ow20Entry);
        }
      });

      byId('ow20BtnSettings')?.addEventListener('click', () => openDrawer('settings'));
      byId('hqTopLegacyBtn')?.addEventListener('click', () => setLegacyUi(true));
      byId('hqDownloadDesktopBtn')?.addEventListener('click', () => root.SkyboundDesktopApp?.openModal?.());
    }

    setLegacyUi(isLegacyUiRequested());
    syncRenderBadge();
    renderBottomBar();
    renderMainStage();
  }

  function syncCareerChip() {
    const chip = byId('ow20CareerChip');
    if (!chip) return;
    const stats = root.SkyboundCampaign?.getCareerStats?.();
    const walletEl = byId('wallet');
    if (stats) {
      chip.innerHTML = `XP <strong>${stats.xp || 0}</strong> · 勳章 <strong>${stats.medals?.length || 0}</strong>`;
    } else if (walletEl && walletEl.textContent) {
      chip.textContent = walletEl.textContent;
    }
  }

  function syncFromLegacy() {
    if (state.activeEntry === 'aviation') {
      const acSel = byId('aircraft');
      const acProxy = byId('ow20WzAc');
      if (acSel && acProxy) cloneOptionsInto(acSel, acProxy);
      const depSel = byId('departure');
      const depProxy = byId('ow20WzDep');
      if (depSel && depProxy) cloneOptionsInto(depSel, depProxy);
      const dstSel = byId('destination');
      const dstProxy = byId('ow20WzDst');
      if (dstSel && dstProxy) cloneOptionsInto(dstSel, dstProxy);
    }
    syncRenderBadge();
    renderBottomBar();
    syncCareerChip();
  }

  function init(options = {}) {
    if (options.glassReadouts) state.glassReadouts = options.glassReadouts;
    if (typeof document === 'undefined') return api;

    state.hudMode = readStorage('skybound.hudMode', 'standard');
    if (!HUD_MODES.includes(state.hudMode)) state.hudMode = 'standard';

    mountMainMenu();
    ensureHudToolbar();
    ensureCriticalAlertNode();
    ensureNonOverlappingPanels();
    setHudMode(state.hudMode);
    setVehicleContext(detectVehicleContext(root.__skyboundFlight, root.SkyboundGroundExplorer?.getMode?.()));
    syncCareerChip();
    dismissLegacyHubIfAuto();

    if (!state.initialized) {
      state.initialized = true;
      // Ensure #menu return-to-menu brings user cleanly back to OW2.0 #plan instead of legacy 15-tab hub
      const menuBtn = byId('menu');
      if (menuBtn) {
        menuBtn.addEventListener('click', () => {
          state.allowLegacyHub = false;
          setTimeout(() => {
            dismissLegacyHubIfAuto();
            syncFromLegacy();
          }, 120);
        });
      }
      // Re-run dismiss once after DOMContentLoaded in case late scripts opened #titleHub
      if (typeof setTimeout === 'function') {
        setTimeout(() => {
          dismissLegacyHubIfAuto();
          syncFromLegacy();
        }, 0);
      }
    }
    return api;
  }

  const api = {
    init,
    setMainEntry,
    setWizardStep,
    openDrawer,
    closeDrawer,
    quickFlight,
    resumeLastSession,
    launchTrainingStage,
    setHudMode,
    getHudMode: () => state.hudMode,
    setVehicleContext,
    getVehicleContext: () => state.vehicleContext,
    detectVehicleContext,
    updateFlightTelemetry,
    syncFromLegacy,
    syncRenderBadge,
    getControlMode,
    setControlMode,
    isLegacyUi: () => state.legacyUi,
    setLegacyUi,
    getState: () => ({ ...state }),
    ENTRANCES,
    HUD_MODES,
    VEHICLE_CTXS
  };

  root.SkyboundOW20UI = api;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => init());
    } else {
      init();
    }
  }

  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
