(function () {
  'use strict';

  function enhanceMobileCleanUi() {
    if (typeof document === 'undefined') return;
    const hud = document.getElementById('hud');
    const extras = document.getElementById('mobileExtras');
    const touchQuick = document.getElementById('touchQuick');
    if (!hud || !extras) return;

    function closeMobileDrawer() {
      const closeBtn = extras.querySelector('.flight-panel-close');
      if (closeBtn) closeBtn.click();
      else {
        hud.dataset.mobilePanel = '';
        document.body.classList.remove('flight-panel-open');
      }
    }

    function syncDrawerModeButtons() {
      const ge = window.SkyboundGroundExplorer;
      const curMode = ge && typeof ge.getMode === 'function' ? ge.getMode() : 'flight';
      const isGround = curMode !== 'flight';
      const titleEl = extras.querySelector('.mob-drawer-header strong');
      if (titleEl) titleEl.textContent = isGround ? '陸空探索選單' : '飛行控制選單';
      const exitBtn = document.getElementById('menu');
      if (exitBtn) exitBtn.textContent = isGround ? '返回地圖' : '結束飛行';
      extras.querySelectorAll('[data-mob-ge-mode]').forEach((btn) => {
        const active = btn.dataset.mobGeMode === curMode;
        btn.classList.toggle('mob-mode-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      const curHudMode = window.SkyboundOW20UI?.getHudMode?.() || document.body?.dataset?.hudMode || 'standard';
      extras.querySelectorAll('[data-mob-hud-mode]').forEach((btn) => {
        const active = btn.dataset.mobHudMode === curHudMode;
        btn.classList.toggle('mob-mode-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }

    // 1. Group #mobileExtras into crisp scannable section cards (moving existing buttons without cloning)
    if (!extras.dataset.cleanGrouped) {
      extras.dataset.cleanGrouped = '1';

      const closeBtn = extras.querySelector('.flight-panel-close');
      const headerRow = document.createElement('div');
      headerRow.className = 'mob-drawer-header';
      const titleEl = document.createElement('strong');
      titleEl.textContent = '飛行控制選單';
      headerRow.appendChild(titleEl);
      if (closeBtn) headerRow.appendChild(closeBtn);

      const mobileHelpP = extras.querySelector('p.mobile-only');
      const motionStatus = document.getElementById('motionStatus');
      const oldActions = extras.querySelector('.glass-actions');
      const timeControls = document.getElementById('flightTimeControls');

      // Card 1: Land / Air Mode Switch
      const modeCard = document.createElement('div');
      modeCard.className = 'mob-drawer-section';
      modeCard.innerHTML = '<div class="mob-drawer-title">模式切換</div><div class="mob-drawer-grid"></div>';
      const modeGrid = modeCard.querySelector('.mob-drawer-grid');
      const modeDefs = [
        { key: 'flight', label: '飛行', action: () => window.SkyboundGroundExplorer?.setMode?.('flight') },
        { key: 'drive', label: '開車', action: () => window.SkyboundGroundExplorer?.setMode?.('drive') },
        { key: 'walk', label: '走路', action: () => window.SkyboundGroundExplorer?.setMode?.('walk') },
        { key: 'terminal', label: '航廈', action: () => window.SkyboundGroundExplorer?.enterAirportTerminal?.() }
      ];
      for (const m of modeDefs) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = m.label;
        b.dataset.mobGeMode = m.key;
        b.addEventListener('click', () => {
          m.action();
          syncDrawerModeButtons();
          closeMobileDrawer();
        });
        modeGrid.appendChild(b);
      }

      // Card 1b: HUD Display Mode (immersive / standard / full)
      const hudModeCard = document.createElement('div');
      hudModeCard.className = 'mob-drawer-section';
      hudModeCard.innerHTML = '<div class="mob-drawer-title">HUD 顯示模式</div><div class="mob-drawer-grid cols-3"></div>';
      const hudModeGrid = hudModeCard.querySelector('.mob-drawer-grid');
      const hudModeDefs = [
        { key: 'immersive', label: '沉浸' },
        { key: 'standard', label: '標準' },
        { key: 'full', label: '完整' }
      ];
      for (const hm of hudModeDefs) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = hm.label;
        b.dataset.mobHudMode = hm.key;
        b.addEventListener('click', () => {
          window.SkyboundOW20UI?.setHudMode?.(hm.key);
          if (document.body) document.body.dataset.hudMode = hm.key;
          syncDrawerModeButtons();
        });
        hudModeGrid.appendChild(b);
      }

      // Card 2: Flight Controls & Instruments
      const flightCard = document.createElement('div');
      flightCard.className = 'mob-drawer-section';
      flightCard.innerHTML = '<div class="mob-drawer-title">飛行操控與儀表</div><div class="mob-drawer-grid cols-3"></div>';
      const flightGrid = flightCard.querySelector('.mob-drawer-grid');

      const toggleRadarBtn = document.createElement('button');
      toggleRadarBtn.type = 'button';
      toggleRadarBtn.id = 'mobileToggleRadar';
      const updateRadarBtnText = () => {
        const hidden = document.body.classList.contains('mobile-hide-mini-radar');
        toggleRadarBtn.textContent = hidden ? '顯示雷達' : '隱藏雷達';
        toggleRadarBtn.setAttribute('aria-pressed', String(!hidden));
      };
      updateRadarBtnText();
      toggleRadarBtn.addEventListener('click', () => {
        document.body.classList.toggle('mobile-hide-mini-radar');
        updateRadarBtnText();
      });

      const moveByIdOrSel = (target, container) => {
        const el = typeof target === 'string'
          ? (extras.querySelector(target) || document.getElementById(target.replace(/^#/, '')))
          : target;
        if (el) container.appendChild(el);
      };

      for (const sel of ['#helpGlide', '[data-panel="systems"]', '#helpInstruments', '#helpCenter', '#touchHook', '#touchWipers']) {
        moveByIdOrSel(sel, flightGrid);
      }
      flightGrid.appendChild(toggleRadarBtn);

      // Card 3: Multiplayer & Tactical
      const netCard = document.createElement('div');
      netCard.className = 'mob-drawer-section';
      netCard.innerHTML = '<div class="mob-drawer-title">連線與戰術</div><div class="mob-drawer-grid"></div>';
      const netGrid = netCard.querySelector('.mob-drawer-grid');
      for (const sel of ['#mobileMultiplayer', '#touchRadio', '#openFlightRadar']) {
        moveByIdOrSel(sel, netGrid);
      }

      // Card 4: System & Time Scale
      const sysCard = document.createElement('div');
      sysCard.className = 'mob-drawer-section';
      sysCard.innerHTML = '<div class="mob-drawer-title">系統與節奏</div><div class="mob-drawer-grid"></div>';
      const sysGrid = sysCard.querySelector('.mob-drawer-grid');
      for (const sel of ['#touchSettings', '#mobileSound', '#mobilePause', '#helpRetry']) {
        moveByIdOrSel(sel, sysGrid);
      }
      if (timeControls) sysCard.appendChild(timeControls);

      // Move any leftover custom buttons into flightGrid before removing empty wrapper
      if (oldActions) {
        while (oldActions.firstElementChild) {
          flightGrid.appendChild(oldActions.firstElementChild);
        }
        oldActions.remove();
      }

      // Wrap help text in collapsed accordion
      let helpAccordion = null;
      if (mobileHelpP) {
        helpAccordion = document.createElement('details');
        helpAccordion.className = 'mob-help-accordion';
        const sum = document.createElement('summary');
        sum.textContent = '手機操控說明';
        helpAccordion.appendChild(sum);
        helpAccordion.appendChild(mobileHelpP);
      }

      // Re-assemble extras cleanly
      extras.prepend(headerRow);
      headerRow.after(modeCard, hudModeCard, flightCard, netCard, sysCard);
      if (motionStatus) sysCard.after(motionStatus);
      if (helpAccordion) extras.appendChild(helpAccordion);

      // Keep active mode synced whenever menu button toggles drawer open
      const moreBtn = document.querySelector('#flightBar [data-panel="more"]');
      if (moreBtn) {
        moreBtn.addEventListener('click', () => setTimeout(syncDrawerModeButtons, 0));
      }
      syncDrawerModeButtons();
    }

    // 2. Add compact Expand/Collapse button ("更多" / "收合") to #touchQuick
    if (touchQuick && !document.getElementById('touchQuickMoreBtn')) {
      const moreQuickBtn = document.createElement('button');
      moreQuickBtn.type = 'button';
      moreQuickBtn.id = 'touchQuickMoreBtn';
      moreQuickBtn.textContent = '更多';
      moreQuickBtn.setAttribute('aria-expanded', 'false');
      moreQuickBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const expanded = touchQuick.classList.toggle('expanded');
        moreQuickBtn.textContent = expanded ? '收合' : '更多';
        moreQuickBtn.setAttribute('aria-expanded', String(expanded));
      });
      const combatBar = document.getElementById('touchCombatBar');
      if (combatBar && combatBar.parentNode === touchQuick) {
        touchQuick.insertBefore(moreQuickBtn, combatBar);
      } else {
        touchQuick.appendChild(moreQuickBtn);
      }
    }

    // 3. Tap empty look surface outside drawer to dismiss active panel
    const lookSurface = document.getElementById('flightLookSurface');
    if (lookSurface && !lookSurface.dataset.cleanCloseBound) {
      lookSurface.dataset.cleanCloseBound = '1';
      lookSurface.addEventListener('click', () => {
        if (hud.dataset.mobilePanel) closeMobileDrawer();
      });
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', enhanceMobileCleanUi);
    } else {
      enhanceMobileCleanUi();
    }
  }

  if (typeof module !== 'undefined') module.exports = { enhanceMobileCleanUi };
})();
