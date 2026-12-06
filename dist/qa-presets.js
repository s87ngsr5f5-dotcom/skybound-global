'use strict';
/**
 * SKYBOUND AIR — Developer QA Presets (`window.SkyboundQAPresets`)
 * Supports `?qaPreset=<id>` URL auto-run and `Ctrl+Shift+Q` quick-jump bar
 * for deterministic visual regression and Before/After verification.
 */
(function (root) {
  const PRESETS = Object.freeze({
    hq_home: {
      id: 'hq_home',
      label: '1. 台灣陸空總部首頁',
      run: () => {
        root.SkyboundOW20UI?.setLegacyUi?.(false);
        root.SkyboundOW20UI?.setMainEntry?.('aviation');
      }
    },
    hangar_a223: {
      id: 'hangar_a223',
      label: '2. 3D 機庫近景 (A220-300)',
      run: () => {
        const ac = document.getElementById('aircraft');
        if (ac) {
          ac.value = 'a223';
          ac.dispatchEvent(new Event('change', { bubbles: true }));
        }
        document.getElementById('openHangar')?.click();
      }
    },
    studio_garage: {
      id: 'studio_garage',
      label: '3. 3D 汽車攝影棚車庫',
      run: () => {
        root.SkyboundStudioGarage?.open?.({ carId: 'gt3rs' });
      }
    },
    runway_rctp_c172s: {
      id: 'runway_rctp_c172s',
      label: '4. 桃園跑道待命 (SB-172 陰影)',
      run: () => {
        const ac = document.getElementById('aircraft');
        const dep = document.getElementById('departure');
        const tm = document.getElementById('time');
        if (ac) { ac.value = 'c172s'; ac.dispatchEvent(new Event('change', { bubbles: true })); }
        if (dep) { dep.value = 'RCTP'; dep.dispatchEvent(new Event('change', { bubbles: true })); }
        if (tm) { tm.value = '16:30'; tm.dispatchEvent(new Event('change', { bubbles: true })); }
        document.getElementById('fly')?.click();
      }
    },
    taipei_drive_day: {
      id: 'taipei_drive_day',
      label: '5. 台北都會通勤試駕',
      run: () => {
        root.SkyboundGroundExplorer?.launchDirectDrive?.('tw_police', 'route_taipei_commute');
      }
    },
    proving_ground_dayuan: {
      id: 'proving_ground_dayuan',
      label: '6. 桃園大園封閉試車場',
      run: () => {
        root.SkyboundGroundExplorer?.launchDirectDrive?.('gt3rs', 'dayuan_proving_ground');
      }
    },
    photo_pathtrace: {
      id: 'photo_pathtrace',
      label: '7. 實驗性路徑追蹤拍照',
      run: () => {
        root.SkyboundPhotoMode?.open?.({ mode: 'pathtrace', subject: 'aircraft' });
      }
    },
    fallback_2d: {
      id: 'fallback_2d',
      label: '8. 2D 相容跑道模式',
      run: () => {
        document.getElementById('start2D')?.click();
      }
    }
  });

  function runPreset(id) {
    const p = PRESETS[id];
    if (!p) return false;
    try {
      p.run();
      return true;
    } catch (_) {
      return false;
    }
  }

  function checkUrlAutoRun() {
    try {
      const qs = new URLSearchParams(root.location?.search || '');
      const preset = qs.get('qaPreset');
      if (preset && PRESETS[preset]) {
        setTimeout(() => runPreset(preset), 450);
        return preset;
      }
    } catch (_) {}
    return null;
  }

  function toggleOverlay() {
    if (typeof document === 'undefined') return;
    let bar = document.getElementById('skyboundQaPresetBar');
    if (bar) {
      bar.hidden = !bar.hidden;
      return;
    }
    bar = document.createElement('div');
    bar.id = 'skyboundQaPresetBar';
    bar.style.cssText = 'position:fixed;bottom:16px;left:16px;z-index:9700;background:#101B2B;border:1px solid #73CCF2;border-radius:12px;padding:10px;display:flex;flex-wrap:wrap;gap:6px;max-width:520px;box-shadow:0 12px 32px rgba(0,0,0,0.6);font-family:"Noto Sans TC",system-ui,sans-serif;';
    bar.innerHTML = Object.values(PRESETS).map((p) =>
      `<button type="button" data-qa-preset="${p.id}" style="padding:5px 9px;border-radius:6px;border:1px solid #263549;background:#080E18;color:#EDF3FA;font-size:12px;cursor:pointer;">${p.label}</button>`
    ).join('');
    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-qa-preset]');
      if (btn) runPreset(btn.dataset.qaPreset);
    });
    document.body.appendChild(bar);
  }

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && (e.code === 'KeyQ' || e.key === 'Q')) {
        e.preventDefault();
        toggleOverlay();
      }
    });
  }

  const api = {
    PRESETS,
    runPreset,
    checkUrlAutoRun,
    toggleOverlay,
    list: () => Object.keys(PRESETS)
  };

  root.SkyboundQAPresets = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
