'use strict';
// SKYBOUND OPEN WORLD 1.0 — Full-Screen Interactive Map-First Entry (Google Satellite/Terrain/Street + ArcGIS + Vector Fallback)
(function (root) {
  const DEFAULT_VIEW = { lat: 23.85, lon: 120.95, zoom: 8.0 };
  const MIN_ZOOM = 2.2;
  const MAX_ZOOM = 15.5;
  const TILE_SIZE = 256;
  const MAX_TILE_CACHE = 240;

  const REGION_PRESETS = {
    tw: { lat: 23.85, lon: 120.95, zoom: 8.0, label: '🇹🇼 台灣' },
    asia: { lat: 27.5, lon: 122.0, zoom: 4.3, label: '🌏 亞洲' },
    global: { lat: 22.0, lon: 20.0, zoom: 2.4, label: '🌍 全球' }
  };

  const LAYERS = [
    { id: 'y', label: '🛰 衛星' },
    { id: 'p', label: '⛰ 地形' },
    { id: 'm', label: '🗺 街道' }
  ];

  // Fallback Taiwan coastline polygon when offline or before tiles load
  const TAIWAN_FALLBACK_POLY = [
    [121.53, 25.30], [121.92, 25.13], [122.00, 25.01], [121.84, 24.85], [121.86, 24.58],
    [121.66, 24.14], [121.57, 23.82], [121.40, 23.16], [121.15, 22.75], [120.90, 22.25],
    [120.85, 21.90], [120.70, 21.93], [120.66, 22.20], [120.42, 22.48], [120.26, 22.62],
    [120.16, 22.99], [120.04, 23.14], [120.12, 23.56], [120.24, 23.95], [120.49, 24.28],
    [120.72, 24.56], [120.95, 24.82], [121.22, 25.08], [121.41, 25.18]
  ];

  const CAR_GROUPS = ['台灣日常街車', '台灣特色車輛', '中央山脈越野 4x4', '經典跑車與超跑'];

  // Web Mercator projection helpers
  function clampLat(lat) {
    return Math.max(-85.0511, Math.min(85.0511, lat));
  }

  function wrapLon(lon) {
    let v = ((lon + 180) % 360 + 360) % 360 - 180;
    if (v === -180 && lon > 0) v = 180;
    return v;
  }

  function lonToNormX(lon) {
    return (lon + 180) / 360;
  }

  function latToNormY(lat) {
    const rad = clampLat(lat) * Math.PI / 180;
    const sin = Math.sin(rad);
    return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
  }

  function normXToLon(nx) {
    return wrapLon(nx * 360 - 180);
  }

  function normYToLat(ny) {
    const clamped = Math.max(0.0001, Math.min(0.9999, ny));
    const y2 = Math.PI * (1 - 2 * clamped);
    return Math.atan(Math.sinh(y2)) * 180 / Math.PI;
  }

  function formatCoord(lat, lon) {
    const ns = lat >= 0 ? 'N' : 'S';
    const ew = lon >= 0 ? 'E' : 'W';
    return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lon).toFixed(2)}°${ew}`;
  }

  function collectVehicles() {
    const map = new Map();
    const base = root.SkyboundGroundExplorer?.REAL_CARS || [];
    const extra = root.SkyboundVehicles?.EXTRA_TAIWAN_VEHICLES || [];
    for (const c of base) if (c && c.id) map.set(c.id, c);
    for (const c of extra) if (c && c.id) map.set(c.id, { ...(map.get(c.id) || {}), ...c });
    if (!map.size) {
      map.set('tw_police', { id: 'tw_police', name: '國道紅斑馬警車 (BMW 530i)', group: '台灣特色車輛', hp: 252 });
      map.set('ranger_raptor', { id: 'ranger_raptor', name: 'Ford Ranger Raptor 越野皮卡', group: '中央山脈越野 4x4', hp: 397, offroad: true });
      map.set('gt3rs', { id: 'gt3rs', name: 'Porsche 911 GT3 RS (992)', group: '經典跑車與超跑', hp: 525 });
    }
    return [...map.values()];
  }

  function collectSpots() {
    const map = new Map();
    const base = root.SkyboundGroundExplorer?.DRIVE_SPOTS || [];
    const extra = root.SkyboundTaiwanRoads?.SCENIC_DRIVE_SPOTS || [];
    const landmarks = root.SkyboundInteractiveLandmarks?.LANDMARKS || [];
    for (const s of base) if (s && s.id && !s.dynamic && Number.isFinite(s.lat) && Number.isFinite(s.lon)) map.set(s.id, s);
    for (const s of extra) if (s && s.id && !s.dynamic && Number.isFinite(s.lat) && Number.isFinite(s.lon)) map.set(s.id, { ...(map.get(s.id) || {}), ...s });
    for (const lm of landmarks) {
      if (!lm || !lm.id || !Number.isFinite(lm.lat) || !Number.isFinite(lm.lon)) continue;
      map.set(lm.id, {
        ...(map.get(lm.id) || {}),
        id: lm.id,
        label: lm.label || `🏛️ ${lm.name || lm.shortName || lm.id}`,
        shortName: lm.shortName || lm.name,
        lat: lm.lat,
        lon: lm.lon,
        hdg: Number.isFinite(lm.hdg) ? lm.hdg : 0,
        highway: lm.desc || lm.name || '台灣在地實景地標（可參觀互動）',
        group: lm.group || '台灣在地實景地標（可參觀互動）',
        isLandmark: true
      });
    }
    if (!map.size) {
      map.set('tw_n1_wuyang', { id: 'tw_n1_wuyang', label: '🛣️ 國道1號 五楊高架 · 泰山/林口 38K', lat: 25.0675, lon: 121.3945, hdg: 264, highway: '國道1號 五楊高架 (38K)', n1: true });
      map.set('tw_14a_wuling', { id: 'tw_14a_wuling', label: '🏔️ 台14甲 · 合歡山武嶺 3275m', lat: 24.1370, lon: 121.2757, hdg: 45, highway: '台14甲線 合歡山武嶺 3275m' });
      map.set('tw_offroad_danda', { id: 'tw_offroad_danda', label: '🚙 丹大林道越野 (孫海橋→七彩湖)', lat: 23.7765, lon: 121.1155, hdg: 85, highway: '丹大林道越野 (4x4)', offroad: true });
    }
    return [...map.values()];
  }

  function collectAirports() {
    const list = typeof root.allAirports !== 'undefined' && Array.isArray(root.allAirports) ? root.allAirports : [];
    return list.filter(a => a && a.code && Number.isFinite(a.lat) && Number.isFinite(a.lon));
  }

  function collectAircraft() {
    const list = typeof root.fleet !== 'undefined' && Array.isArray(root.fleet) ? root.fleet : [];
    return list;
  }

  function isAircraftUnlockedSafe(plane) {
    if (typeof root.aircraftUnlocked === 'function') {
      try { return Boolean(root.aircraftUnlocked(plane)); } catch (_) {}
    }
    return true;
  }

  function smartDefaultCarForTarget(target) {
    if (!target) return 'tw_police';
    if (target.offroad) return 'ranger_raptor';
    if (target.isHighway || (target.spotId && /^tw_n[135]_/.test(target.spotId))) return 'tw_police';
    if (target.spotId && target.spotId.startsWith('city_')) return 'gt3rs';
    if (target.spotId && (target.spotId.includes('wuling') || target.spotId.includes('taroko') || target.spotId.includes('yakou'))) return 'ranger_raptor';
    return 'tw_police';
  }

  function buildVehicleOptionsHtml(selectedId) {
    const vehicles = collectVehicles();
    const byGroup = new Map(CAR_GROUPS.map(g => [g, []]));
    for (const c of vehicles) {
      const grp = byGroup.has(c.group) ? c.group : '經典跑車與超跑';
      byGroup.get(grp).push(c);
    }
    return CAR_GROUPS.map(grp => {
      const items = byGroup.get(grp);
      if (!items || !items.length) return '';
      return `<optgroup label="${grp} (${items.length})">${items.map(c => {
        const tag = c.offroad ? ' · 4x4' : '';
        return `<option value="${c.id}"${c.id === selectedId ? ' selected' : ''}>${c.name}${c.hp ? ` (${c.hp}hp${tag})` : ''}</option>`;
      }).join('')}</optgroup>`;
    }).join('');
  }

  function buildAircraftOptionsHtml(selectedId) {
    const planes = collectAircraft();
    const cats = typeof root.fleetCategories !== 'undefined' ? root.fleetCategories : null;
    const matchFn = typeof root.fleetMatches === 'function' ? root.fleetMatches : null;
    if (planes.length && cats && matchFn) {
      const order = ['tw_fleet', 'airliner_wide', 'airliner_narrow', 'cargo', 'fighter_stealth', 'fighter_multi', 'business', 'prop', 'trainer', 'helicopter'];
      const used = new Set();
      let html = '';
      for (const key of order) {
        if (!cats[key]) continue;
        const items = planes.filter(p => !used.has(p.id) && matchFn(p, key));
        if (!items.length) continue;
        items.forEach(p => used.add(p.id));
        html += `<optgroup label="${cats[key]} (${items.length})">${items.map(p => {
          const ok = isAircraftUnlockedSafe(p);
          return `<option value="${p.id}"${p.id === selectedId ? ' selected' : ''}${ok ? '' : ' disabled'}>${p.name}${ok ? '' : ' 🔒'}</option>`;
        }).join('')}</optgroup>`;
      }
      const rest = planes.filter(p => !used.has(p.id));
      if (rest.length) {
        html += `<optgroup label="其他機型 (${rest.length})">${rest.map(p => {
          const ok = isAircraftUnlockedSafe(p);
          return `<option value="${p.id}"${p.id === selectedId ? ' selected' : ''}${ok ? '' : ' disabled'}>${p.name}${ok ? '' : ' 🔒'}</option>`;
        }).join('')}</optgroup>`;
      }
      if (html) return html;
    }
    if (planes.length) {
      return planes.map(p => {
        const ok = isAircraftUnlockedSafe(p);
        return `<option value="${p.id}"${p.id === selectedId ? ' selected' : ''}${ok ? '' : ' disabled'}>${p.name}${ok ? '' : ' 🔒'}</option>`;
      }).join('');
    }
    return `<option value="a223" selected>Airbus A220-300</option><option value="c172s">Cessna 172S</option><option value="sf16">F-16V Fighting Falcon</option>`;
  }

  // Persistent tile cache across mounts
  const tileCache = new Map();

  function pruneTileCache() {
    while (tileCache.size > MAX_TILE_CACHE) {
      const oldestKey = tileCache.keys().next().value;
      tileCache.delete(oldestKey);
    }
  }

  function requestTile(layer, z, tx, ty, onLoad) {
    const n = 1 << z;
    if (ty < 0 || ty >= n) return null;
    const wx = ((tx % n) + n) % n;
    const key = `${layer}/${z}/${wx}/${ty}`;
    const cached = tileCache.get(key);
    if (cached) {
      // Touch LRU
      tileCache.delete(key);
      tileCache.set(key, cached);
      return cached;
    }
    if (typeof Image === 'undefined') return null;

    const entry = { img: null, ready: false, failed: false, fallbackTried: false };
    tileCache.set(key, entry);
    pruneTileCache();

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    entry.img = img;
    img.onload = () => {
      entry.ready = true;
      entry.failed = false;
      onLoad();
    };
    img.onerror = () => {
      if (!entry.fallbackTried) {
        entry.fallbackTried = true;
        img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${wx}`;
      } else {
        entry.failed = true;
      }
    };
    const sub = (wx + ty) & 3;
    img.src = `https://mt${sub}.google.com/vt/lyrs=${layer}&hl=zh-TW&x=${wx}&y=${ty}&z=${z}`;
    return entry;
  }

  // Active instance state
  let activeInstance = null;

  function createPinList() {
    const pins = [];
    const airports = collectAirports();
    for (const a of airports) {
      pins.push({
        id: `ap_${a.code}`,
        kind: 'airport',
        lat: a.lat,
        lon: a.lon,
        spotId: null,
        airportCode: a.code,
        label: `✈️ ${a.name} (${a.code})`,
        shortLabel: a.code,
        subtitle: `跑道 ${a.designator || '01'} · ${Math.round(a.length || 2600)}m · ${formatCoord(a.lat, a.lon)}`,
        headingDeg: Number.isFinite(a.heading) ? a.heading : 0,
        isAirport: true,
        offroad: false,
        isHighway: false,
        priority: (a.region === 'tw' || ['RCSS', 'RCTP', 'RCKH', 'RJTT', 'VHHH', 'WSSS', 'KJFK', 'LFPG', 'EGLL', 'OMDB'].includes(a.code)) ? 2 : 1
      });
    }
    const spots = collectSpots();
    for (const s of spots) {
      const isLandmark = Boolean(s.isLandmark || s.group === '台灣在地實景地標（可參觀互動）');
      const isOffroad = Boolean(s.offroad || s.group === '中央山脈越野林道');
      const isHighway = Boolean(s.n1 || /^tw_n[135]_/.test(s.id));
      const cleanName = String(s.label || s.highway || s.id);
      const short = (s.shortName ? String(s.shortName) : cleanName)
        .replace(/^[^\u4e00-\u9fffA-Za-z0-9]+/, '')
        .replace(/^國道1號 中山高 · /, '國1 ')
        .replace(/^國道1號 五楊高架 · /, '五楊高架 ')
        .replace(/^台\d+[甲乙]?線? ?(中橫|蘇花|新中橫|花東縱谷|北橫)? ?· ?/, '')
        .split(' (')[0]
        .slice(0, 14);
      pins.push({
        id: s.id,
        kind: isLandmark ? 'landmark' : (isOffroad ? 'offroad' : 'road'),
        lat: s.lat,
        lon: s.lon,
        spotId: s.id,
        airportCode: null,
        label: cleanName,
        shortLabel: short,
        subtitle: `${s.highway || (isLandmark ? '台灣1:1實景地標（可參觀互動）' : (isOffroad ? '中央山脈越野林道' : '台灣開放世界道路'))} · ${formatCoord(s.lat, s.lon)}`,
        headingDeg: Number.isFinite(s.hdg) ? s.hdg : 0,
        isAirport: false,
        isLandmark,
        offroad: isOffroad,
        isHighway,
        priority: isLandmark ? 4 : (isOffroad || ['tw_14a_wuling', 'tw_n1_wuyang', 'tw_n1_yuanshan', 'tw_8_taroko', 'tw_9_qingshui', 'tw_18_alishan', 'tw_21_sunmoon', 'city_taipei101', 'city_tokyo', 'city_paris', 'city_nyc'].includes(s.id) ? 3 : 2)
      });
    }
    return pins;
  }

  function unmount() {
    if (!activeInstance) return;
    activeInstance.destroy();
    activeInstance = null;
  }

  function mount(container, options = {}) {
    unmount();
    if (!container) return null;

    const pins = createPinList();
    const state = {
      lat: options.lat ?? DEFAULT_VIEW.lat,
      lon: options.lon ?? DEFAULT_VIEW.lon,
      zoom: options.zoom ?? DEFAULT_VIEW.zoom,
      layerIdx: 0,
      mode: 'drive', // 'drive' | 'fly' | 'walk'
      carId: 'tw_police',
      carUserPicked: false,
      aircraftId: document.getElementById('aircraft')?.value || 'a223',
      selectedTarget: null,
      hoveredPin: null,
      anim: null,
      rafId: 0,
      pulseStart: (typeof performance !== 'undefined' ? performance.now() : Date.now()),
      hasInteracted: false,
      width: 960,
      height: 600,
      dpr: 1,
      screenPins: [],
      destroyed: false
    };

    // Default initial pin: 五楊高架 (or 武嶺 / first road pin)
    const defaultPin = pins.find(p => p.id === 'tw_n1_wuyang') || pins.find(p => p.id === 'tw_14a_wuling') || pins[0];
    if (defaultPin) {
      state.selectedTarget = {
        lat: defaultPin.lat,
        lon: defaultPin.lon,
        spotId: defaultPin.spotId,
        airportCode: defaultPin.airportCode,
        label: defaultPin.label,
        subtitle: defaultPin.subtitle,
        headingDeg: defaultPin.headingDeg,
        isAirport: defaultPin.isAirport,
        offroad: defaultPin.offroad,
        isHighway: defaultPin.isHighway,
        isCustom: false
      };
      state.mode = defaultPin.isAirport ? 'fly' : 'drive';
      state.carId = smartDefaultCarForTarget(state.selectedTarget);
    }

    container.innerHTML = `
      <div class="ow-map-root" id="owMapEntryRoot">
        <canvas class="ow-map-canvas" id="owMapEntryCanvas" aria-label="互動式世界與台灣衛星地圖，點擊任一地標或空地設定出發點"></canvas>

        <div class="ow-map-top-left" role="toolbar" aria-label="地圖區域與圖層控制">
          <div class="ow-map-pill-group">
            <button type="button" class="ow-map-btn active" data-map-region="tw">🇹🇼 台灣</button>
            <button type="button" class="ow-map-btn" data-map-region="asia">🌏 亞洲</button>
            <button type="button" class="ow-map-btn" data-map-region="global">🌍 全球</button>
          </div>
          <button type="button" class="ow-map-btn" id="mapLayerBtn" title="切換衛星／地形／街道圖層">🛰 衛星</button>
          <div class="ow-map-pill-group ow-map-zoom-group">
            <button type="button" class="ow-map-btn ow-map-icon-btn" id="mapZoomInBtn" aria-label="放大地圖">＋</button>
            <button type="button" class="ow-map-btn ow-map-icon-btn" id="mapZoomOutBtn" aria-label="縮小地圖">－</button>
          </div>
        </div>

        <div class="ow-map-top-right">
          <button type="button" class="ow-map-btn ow-map-menu-btn" id="mapMoreMenuBtn" aria-expanded="false">☰ 更多選單</button>
        </div>

        <div class="ow-map-hint" id="owMapTapHint">👆 點擊地圖任一地標或空地，即可從該處開車／起飛／漫步</div>

        <div class="ow-map-legend" aria-hidden="true">
          <span><i style="background:#f43f5e;display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px"></i>1:1實景地標</span>
          <span><i class="dot-road"></i>國道/省道</span>
          <span><i class="dot-offroad"></i>中央山脈越野</span>
          <span><i class="dot-airport"></i>全球機場</span>
        </div>

        <section class="ow-map-dock" id="mapStartDock" aria-label="出發設定面板">
          <div class="ow-dock-head">
            <div class="ow-dock-place">
              <strong id="mapDockTitle"></strong>
              <small id="mapDockSub"></small>
            </div>
            <div class="ow-dock-modes" role="tablist" aria-label="出發交通方式">
              <button type="button" class="ow-mode-pill" data-map-mode="drive">🚗 開車</button>
              <button type="button" class="ow-mode-pill" data-map-mode="fly">✈️ 開飛機</button>
              <button type="button" class="ow-mode-pill" data-map-mode="walk">🚶 走路</button>
            </div>
          </div>
          <div class="ow-dock-foot">
            <div class="ow-dock-picker" id="mapDockPicker"></div>
            <button type="button" class="ow-dock-go" id="mapStartGoBtn">▶ 從這裡開始 →</button>
          </div>
        </section>
      </div>
    `;

    const rootEl = container.querySelector('#owMapEntryRoot');
    const canvas = container.querySelector('#owMapEntryCanvas');
    const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    const titleEl = container.querySelector('#mapDockTitle');
    const subEl = container.querySelector('#mapDockSub');
    const pickerEl = container.querySelector('#mapDockPicker');
    const layerBtn = container.querySelector('#mapLayerBtn');
    const hintEl = container.querySelector('#owMapTapHint');

    function worldSizeForZoom(z) {
      return TILE_SIZE * Math.pow(2, z);
    }

    function latLonToScreen(lat, lon) {
      const ws = worldSizeForZoom(state.zoom);
      const cx = lonToNormX(state.lon) * ws;
      const cy = latToNormY(state.lat) * ws;
      let dx = lonToNormX(lon) * ws - cx;
      if (dx > ws * 0.5) dx -= ws;
      if (dx < -ws * 0.5) dx += ws;
      const dy = latToNormY(lat) * ws - cy;
      return [state.width * 0.5 + dx, state.height * 0.5 + dy];
    }

    function screenToLatLon(sx, sy) {
      const ws = worldSizeForZoom(state.zoom);
      const cx = lonToNormX(state.lon) * ws;
      const cy = latToNormY(state.lat) * ws;
      const nx = (cx + (sx - state.width * 0.5)) / ws;
      const ny = (cy + (sy - state.height * 0.5)) / ws;
      return {
        lat: clampLat(normYToLat(ny)),
        lon: normXToLon(nx)
      };
    }

    function resizeCanvas() {
      if (!rootEl || !canvas) return;
      const rect = rootEl.getBoundingClientRect ? rootEl.getBoundingClientRect() : { width: 960, height: 600 };
      const w = Math.max(280, Math.round(rect.width || rootEl.clientWidth || 960));
      const h = Math.max(240, Math.round(rect.height || rootEl.clientHeight || 600));
      const dpr = Math.min((typeof root.devicePixelRatio === 'number' ? root.devicePixelRatio : 1), 2);
      state.width = w;
      state.height = h;
      state.dpr = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      scheduleDraw();
    }

    function updateDockUI() {
      const t = state.selectedTarget;
      if (titleEl && t) titleEl.textContent = t.label || '📍 開放世界起點';
      if (subEl && t) subEl.textContent = t.subtitle || formatCoord(t.lat, t.lon);
      if (rootEl) {
        rootEl.querySelectorAll('[data-map-mode]').forEach(btn => {
          const active = btn.dataset.mapMode === state.mode;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-selected', String(active));
        });
      }
      if (!pickerEl) return;
      if (state.mode === 'drive') {
        pickerEl.innerHTML = `<select id="mapVehicleSelect" aria-label="選擇駕駛車輛">${buildVehicleOptionsHtml(state.carId)}</select>`;
        const sel = pickerEl.querySelector('#mapVehicleSelect');
        if (sel) {
          sel.value = state.carId;
          sel.onchange = () => {
            state.carId = sel.value;
            state.carUserPicked = true;
          };
        }
      } else if (state.mode === 'fly') {
        pickerEl.innerHTML = `<select id="mapAircraftSelect" aria-label="選擇執飛機型">${buildAircraftOptionsHtml(state.aircraftId)}</select>`;
        const sel = pickerEl.querySelector('#mapAircraftSelect');
        if (sel) {
          if ([...sel.options].some(o => o.value === state.aircraftId && !o.disabled)) sel.value = state.aircraftId;
          else if (sel.options.length) state.aircraftId = sel.value;
          sel.onchange = () => { state.aircraftId = sel.value; };
        }
      } else {
        const walkText = t?.isAirport
          ? `🏢 將直接進入 ${t.airportCode} 機場航廈大廳漫步`
          : (t?.isLandmark
            ? '🏛️ 1:1 實景地標漫步模式（抵達後按 E 開啟歷史導覽與傳送點，隨時切換開車或飛行）'
            : '🚶 第一人稱徒步探索（滑鼠／搖桿自由漫步，隨時切換開車或開飛機）');
        pickerEl.innerHTML = `<div class="ow-dock-walk-badge">${walkText}</div>`;
      }
    }

    function selectPin(pin) {
      if (!pin) return;
      state.selectedTarget = {
        lat: pin.lat,
        lon: pin.lon,
        spotId: pin.spotId,
        airportCode: pin.airportCode,
        label: pin.label,
        subtitle: pin.subtitle,
        headingDeg: pin.headingDeg || 0,
        isAirport: Boolean(pin.isAirport),
        isLandmark: Boolean(pin.isLandmark),
        offroad: Boolean(pin.offroad),
        isHighway: Boolean(pin.isHighway),
        isCustom: false
      };
      state.mode = pin.isAirport ? 'fly' : (pin.isLandmark ? 'walk' : 'drive');
      if (!state.carUserPicked) {
        state.carId = smartDefaultCarForTarget(state.selectedTarget);
      }
      state.hasInteracted = true;
      if (hintEl) hintEl.classList.add('faded');
      updateDockUI();
      scheduleDraw();
    }

    function selectCoord(lat, lon, customLabel) {
      const cLat = clampLat(lat);
      const cLon = wrapLon(lon);
      const coordStr = formatCoord(cLat, cLon);
      state.selectedTarget = {
        lat: cLat,
        lon: cLon,
        spotId: null,
        airportCode: null,
        label: customLabel || `📍 自訂起點 · ${coordStr}`,
        subtitle: `自訂地圖座標 · ${coordStr}`,
        headingDeg: 0,
        isAirport: false,
        offroad: false,
        isHighway: false,
        isCustom: true
      };
      if (!state.carUserPicked) {
        state.carId = smartDefaultCarForTarget(state.selectedTarget);
      }
      state.hasInteracted = true;
      if (hintEl) hintEl.classList.add('faded');
      updateDockUI();
      scheduleDraw();
    }

    function flyTo(lat, lon, zoom) {
      state.anim = {
        startLat: state.lat,
        startLon: state.lon,
        startZoom: state.zoom,
        targetLat: clampLat(lat),
        targetLon: wrapLon(lon),
        targetZoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom)),
        startTime: performance.now(),
        duration: 420
      };
      scheduleDraw();
    }

    function drawVectorBackdrop() {
      const w = state.width, h = state.height;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#071728');
      grad.addColorStop(0.5, '#091f35');
      grad.addColorStop(1, '#06121f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle lat/lon grid
      ctx.strokeStyle = 'rgba(101, 220, 255, 0.07)';
      ctx.lineWidth = 1;
      const step = state.zoom >= 7 ? 1 : state.zoom >= 4 ? 10 : 30;
      const topLeft = screenToLatLon(0, 0);
      const botRight = screenToLatLon(w, h);
      const minLat = Math.floor(Math.min(topLeft.lat, botRight.lat) / step) * step;
      const maxLat = Math.ceil(Math.max(topLeft.lat, botRight.lat) / step) * step;
      for (let la = minLat; la <= maxLat; la += step) {
        const [, sy] = latLonToScreen(la, state.lon);
        ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(w, sy); ctx.stroke();
      }

      // Draw WorldAtlas coastlines if available, else Taiwan silhouette
      const countries = (typeof root.WorldAtlas !== 'undefined' && Array.isArray(root.WorldAtlas.COUNTRIES))
        ? root.WorldAtlas.COUNTRIES
        : [{ poly: TAIWAN_FALLBACK_POLY }];
      ctx.fillStyle = '#112a3d';
      ctx.strokeStyle = 'rgba(110, 205, 245, 0.28)';
      ctx.lineWidth = 1.2;
      for (const c of countries) {
        if (!c.poly || c.poly.length < 3) continue;
        ctx.beginPath();
        let prevX = null;
        for (let i = 0; i < c.poly.length; i++) {
          const [sx, sy] = latLonToScreen(c.poly[i][1], c.poly[i][0]);
          if (i === 0 || (prevX !== null && Math.abs(sx - prevX) > w * 0.6)) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
          prevX = sx;
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    function drawTiles() {
      const layer = LAYERS[state.layerIdx].id;
      const tileZ = Math.max(2, Math.min(16, Math.floor(state.zoom)));
      const n = 1 << tileZ;
      const scale = Math.pow(2, state.zoom - tileZ);
      const drawSize = TILE_SIZE * scale;
      const ws = worldSizeForZoom(state.zoom);
      const cx = lonToNormX(state.lon) * ws;
      const cy = latToNormY(state.lat) * ws;
      const leftPx = cx - state.width * 0.5;
      const topPx = cy - state.height * 0.5;

      const minTx = Math.floor(leftPx / drawSize) - 1;
      const maxTx = Math.floor((leftPx + state.width) / drawSize) + 1;
      const minTy = Math.max(0, Math.floor(topPx / drawSize) - 1);
      const maxTy = Math.min(n - 1, Math.floor((topPx + state.height) / drawSize) + 1);

      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          const dx = tx * drawSize - leftPx;
          const dy = ty * drawSize - topPx;
          const entry = requestTile(layer, tileZ, tx, ty, scheduleDraw);
          if (entry && entry.ready && entry.img) {
            ctx.drawImage(entry.img, dx, dy, drawSize + 0.6, drawSize + 0.6);
          } else {
            // Try parent tile from cache so zooming stays crisp without flashing
            let drawnParent = false;
            for (let dz = 1; dz <= 2 && tileZ - dz >= 2; dz++) {
              const pz = tileZ - dz;
              const pn = 1 << pz;
              const pwx = ((((tx >> dz) % pn) + pn) % pn);
              const pty = ty >> dz;
              const parent = tileCache.get(`${layer}/${pz}/${pwx}/${pty}`);
              if (parent && parent.ready && parent.img) {
                const factor = 1 << dz;
                const subX = ((tx % factor) + factor) % factor;
                const subY = ((ty % factor) + factor) % factor;
                const srcStep = TILE_SIZE / factor;
                ctx.drawImage(
                  parent.img,
                  subX * srcStep, subY * srcStep, srcStep, srcStep,
                  dx, dy, drawSize + 0.6, drawSize + 0.6
                );
                drawnParent = true;
                break;
              }
            }
            if (!drawnParent) {
              // Subtle dark tile tint
              ctx.fillStyle = 'rgba(7, 20, 34, 0.2)';
              ctx.fillRect(dx, dy, drawSize, drawSize);
            }
          }
        }
      }
    }

    function drawRoutePolyline(points, color, width, dashed) {
      if (!points || points.length < 2) return;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      // Dark outer halo for contrast over satellite imagery
      ctx.beginPath();
      for (let i = 0; i < points.length; i++) {
        const [sx, sy] = latLonToScreen(points[i].lat, points[i].lon);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = 'rgba(4, 14, 24, 0.72)';
      ctx.lineWidth = width + 2.6;
      if (dashed) ctx.setLineDash([7, 5]);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.restore();
    }

    function drawTaiwanRoutes() {
      if (state.zoom < 6.0) return;
      const n1Pts = root.SkyboundTaiwanN1Freeway?.N1_WAYPOINTS;
      if (Array.isArray(n1Pts) && n1Pts.length > 1) {
        drawRoutePolyline(n1Pts, 'rgba(52, 211, 153, 0.92)', state.zoom >= 9 ? 3.2 : 2.3, false);
      }
      const scenicRoutes = root.SkyboundTaiwanRoads?.TAIWAN_SCENIC_ROUTES;
      if (Array.isArray(scenicRoutes)) {
        for (const r of scenicRoutes) {
          if (!r || !Array.isArray(r.waypoints) || r.waypoints.length < 2) continue;
          if (r.offroad) {
            drawRoutePolyline(r.waypoints, 'rgba(251, 191, 36, 0.9)', state.zoom >= 9 ? 2.6 : 1.9, true);
          } else {
            drawRoutePolyline(r.waypoints, 'rgba(56, 189, 248, 0.78)', state.zoom >= 9 ? 2.4 : 1.7, false);
          }
        }
      }
    }

    function drawPins(nowMs) {
      const w = state.width, h = state.height;
      const sel = state.selectedTarget;
      const placedLabels = [];
      state.screenPins = [];

      const overlapsLabel = (rx, ry, rw, rh) => {
        for (const b of placedLabels) {
          if (rx < b.x + b.w + 4 && rx + rw + 4 > b.x && ry < b.y + b.h + 3 && ry + rh + 3 > b.y) return true;
        }
        return false;
      };

      // Sort so high-priority pins render on top
      const ordered = [...pins].sort((a, b) => (a.priority || 1) - (b.priority || 1));

      for (const pin of ordered) {
        const [sx, sy] = latLonToScreen(pin.lat, pin.lon);
        if (sx < -36 || sx > w + 36 || sy < -36 || sy > h + 36) continue;

        const isSel = sel && !sel.isCustom && (
          (pin.spotId && sel.spotId === pin.spotId) ||
          (pin.airportCode && sel.airportCode === pin.airportCode)
        );
        const isHov = state.hoveredPin && state.hoveredPin.id === pin.id;

        // Declutter dense low-zoom views slightly while keeping Taiwan landmarks & global hubs visible
        if (state.zoom < 5.5 && pin.kind !== 'airport' && pin.kind !== 'landmark' && !pin.spotId?.startsWith('city_') && pin.id !== 'tw_14a_wuling' && pin.id !== 'tw_n1_wuyang' && !isSel) {
          continue;
        }

        const color = pin.kind === 'landmark' ? '#f43f5e' : (pin.kind === 'airport' ? '#38bdf8' : (pin.kind === 'offroad' ? '#f59e0b' : '#10b981'));
        const radius = isSel ? 11 : isHov ? 9.5 : (pin.kind === 'landmark' ? (state.zoom >= 7.5 ? 8.5 : 6.5) : (state.zoom >= 7.5 ? 7.5 : 5.5));

        state.screenPins.push({ pin, sx, sy, r: Math.max(18, radius + 12) });

        // Pin outer glow & body
        ctx.save();
        ctx.beginPath();
        ctx.arc(sx, sy, radius + 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(5, 14, 24, 0.85)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.strokeStyle = isSel ? '#ffffff' : 'rgba(255,255,255,0.85)';
        ctx.stroke();

        // Crisp glyph inside larger pins
        if (radius >= 7) {
          ctx.fillStyle = pin.kind === 'landmark' ? '#ffffff' : '#041320';
          ctx.font = `bold ${isSel ? 11 : 9}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const glyph = pin.kind === 'landmark' ? '★' : (pin.kind === 'airport' ? '✈' : (pin.kind === 'offroad' ? '▲' : '●'));
          ctx.fillText(glyph, sx, sy + 0.5);
        }

        // Smart non-overlapping pill label
        const showLabel = isSel || isHov || (pin.kind === 'landmark' && state.zoom >= 6.4) || (state.zoom >= 7.6 && pin.priority >= 2) || (state.zoom >= 9.4) || (state.zoom >= 4.2 && pin.kind === 'airport' && pin.priority >= 2);
        if (showLabel && !isSel) {
          const txt = pin.shortLabel || pin.label;
          ctx.font = '700 11px "Segoe UI","Microsoft JhengHei",system-ui,sans-serif';
          const tw = ctx.measureText(txt).width;
          const bw = tw + 12, bh = 19;
          const bx = sx + radius + 5;
          const by = sy - bh * 0.5;
          if (!overlapsLabel(bx, by, bw, bh) && bx + bw < w - 10 && by > 56 && by + bh < h - 135) {
            placedLabels.push({ x: bx, y: by, w: bw, h: bh });
            ctx.fillStyle = 'rgba(7, 20, 34, 0.84)';
            ctx.strokeStyle = isHov ? '#ffffff' : color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 999);
            else ctx.rect(bx, by, bw, bh);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#f0f9ff';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(txt, bx + 6, by + bh * 0.5 + 0.5);
          }
        }
        ctx.restore();
      }

      // Draw active selected marker with animated pulsing beacon on top of everything
      if (sel) {
        const [sx, sy] = latLonToScreen(sel.lat, sel.lon);
        const pulse = ((nowMs - state.pulseStart) % 1600) / 1600;
        const ringR = 14 + pulse * 24;
        const ringAlpha = (1 - pulse) * 0.72;
        const accent = (sel.isCustom || sel.isLandmark) ? '#f43f5e' : (sel.isAirport ? '#38bdf8' : (sel.offroad ? '#fbbf24' : '#34d399'));

        ctx.save();
        ctx.beginPath();
        ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = ringAlpha;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Teardrop / beacon pin
        ctx.beginPath();
        ctx.arc(sx, sy, 12.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(4, 14, 24, 0.92)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx, sy, 10, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = sel.isLandmark ? '#ffffff' : '#04121e';
        ctx.font = '900 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sel.isLandmark ? '🏛' : (sel.isCustom ? '★' : (sel.isAirport ? '✈' : '🚗')), sx, sy + 0.5);

        // Prominent floating callout chip above selected pin
        const chipTxt = sel.label.length > 24 ? sel.label.slice(0, 23) + '…' : sel.label;
        ctx.font = '800 12px "Segoe UI","Microsoft JhengHei",system-ui,sans-serif';
        const tw = ctx.measureText(chipTxt).width;
        const bw = tw + 18, bh = 25;
        const bx = Math.max(10, Math.min(w - bw - 10, sx - bw * 0.5));
        const by = Math.max(58, sy - 42);
        ctx.fillStyle = 'rgba(7, 20, 35, 0.94)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 999);
        else ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(chipTxt, bx + bw * 0.5, by + bh * 0.5 + 0.5);
        ctx.restore();
      }
    }

    function render(nowMs) {
      state.rafId = 0;
      if (state.destroyed || !ctx) return;

      // Smooth flyTo animation
      let animating = false;
      if (state.anim) {
        const elapsed = nowMs - state.anim.startTime;
        const t = Math.min(1, elapsed / state.anim.duration);
        const ease = 1 - Math.pow(1 - t, 3);
        state.lat = state.anim.startLat + (state.anim.targetLat - state.anim.startLat) * ease;
        let dLon = state.anim.targetLon - state.anim.startLon;
        if (dLon > 180) dLon -= 360;
        if (dLon < -180) dLon += 360;
        state.lon = wrapLon(state.anim.startLon + dLon * ease);
        state.zoom = state.anim.startZoom + (state.anim.targetZoom - state.anim.startZoom) * ease;
        if (t < 1) animating = true;
        else state.anim = null;
      }

      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      drawVectorBackdrop();
      drawTiles();
      drawTaiwanRoutes();
      drawPins(nowMs);

      // Keep subtle pulse alive while mounted
      if (!state.destroyed && typeof root.requestAnimationFrame === 'function') {
        if (animating) {
          state.rafId = root.requestAnimationFrame(render);
        } else {
          state.pulseTimer = setTimeout(() => {
            if (!state.destroyed && !state.rafId) scheduleDraw();
          }, 55);
        }
      }
    }

    function scheduleDraw() {
      if (state.destroyed || state.rafId) return;
      if (typeof root.requestAnimationFrame === 'function') {
        state.rafId = root.requestAnimationFrame(render);
      }
    }

    function hitTestPin(sx, sy) {
      let best = null;
      let bestD2 = Infinity;
      for (const sp of state.screenPins) {
        const dx = sx - sp.sx;
        const dy = sy - sp.sy;
        const d2 = dx * dx + dy * dy;
        const hitR = sp.r;
        if (d2 <= hitR * hitR && d2 < bestD2) {
          bestD2 = d2;
          best = sp.pin;
        }
      }
      return best;
    }

    // Pointer pan + tap + two-finger pinch zoom
    const pointers = new Map();
    let dragOrigin = null;
    let movedDist = 0;
    let pinchBase = null;

    function getCanvasXY(ev) {
      const rect = canvas.getBoundingClientRect();
      return [ev.clientX - rect.left, ev.clientY - rect.top];
    }

    function onPointerDown(ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      state.anim = null;
      const [sx, sy] = getCanvasXY(ev);
      pointers.set(ev.pointerId, { sx, sy });
      try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}

      if (pointers.size === 1) {
        dragOrigin = { sx, sy, lat: state.lat, lon: state.lon };
        movedDist = 0;
        pinchBase = null;
        canvas.classList.add('dragging');
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        const dist = Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy);
        const mx = (pts[0].sx + pts[1].sx) * 0.5;
        const my = (pts[0].sy + pts[1].sy) * 0.5;
        pinchBase = { dist: Math.max(10, dist), zoom: state.zoom, anchor: screenToLatLon(mx, my) };
        dragOrigin = null;
      }
    }

    function onPointerMove(ev) {
      const [sx, sy] = getCanvasXY(ev);
      if (!pointers.has(ev.pointerId)) {
        // Hover cursor update
        const hit = hitTestPin(sx, sy);
        if (hit !== state.hoveredPin) {
          state.hoveredPin = hit;
          canvas.style.cursor = hit ? 'pointer' : 'grab';
          scheduleDraw();
        }
        return;
      }
      pointers.set(ev.pointerId, { sx, sy });

      if (pointers.size === 1 && dragOrigin) {
        const dx = sx - dragOrigin.sx;
        const dy = sy - dragOrigin.sy;
        movedDist = Math.max(movedDist, Math.hypot(dx, dy));
        const ws = worldSizeForZoom(state.zoom);
        const nx = lonToNormX(dragOrigin.lon) - dx / ws;
        const ny = latToNormY(dragOrigin.lat) - dy / ws;
        state.lon = normXToLon(nx);
        state.lat = clampLat(normYToLat(ny));
        scheduleDraw();
      } else if (pointers.size === 2 && pinchBase) {
        const pts = [...pointers.values()];
        const dist = Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy);
        const mx = (pts[0].sx + pts[1].sx) * 0.5;
        const my = (pts[0].sy + pts[1].sy) * 0.5;
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinchBase.zoom + Math.log2(Math.max(10, dist) / pinchBase.dist)));
        state.zoom = nextZoom;
        const ws = worldSizeForZoom(state.zoom);
        const ax = lonToNormX(pinchBase.anchor.lon) * ws;
        const ay = latToNormY(pinchBase.anchor.lat) * ws;
        state.lon = normXToLon((ax - (mx - state.width * 0.5)) / ws);
        state.lat = clampLat(normYToLat((ay - (my - state.height * 0.5)) / ws));
        movedDist = 99;
        scheduleDraw();
      }
    }

    function onPointerUp(ev) {
      const [sx, sy] = getCanvasXY(ev);
      const wasSingle = pointers.size === 1;
      pointers.delete(ev.pointerId);
      try { canvas.releasePointerCapture(ev.pointerId); } catch (_) {}

      if (pointers.size === 0) {
        canvas.classList.remove('dragging');
        if (wasSingle && movedDist < 7) {
          const hit = hitTestPin(sx, sy);
          if (hit) {
            selectPin(hit);
          } else {
            const coord = screenToLatLon(sx, sy);
            selectCoord(coord.lat, coord.lon);
          }
        }
        dragOrigin = null;
        pinchBase = null;
      }
    }

    function onWheel(ev) {
      ev.preventDefault();
      state.anim = null;
      const [sx, sy] = getCanvasXY(ev);
      const anchor = screenToLatLon(sx, sy);
      const delta = -Math.sign(ev.deltaY) * (Math.abs(ev.deltaY) > 60 ? 0.65 : 0.42);
      state.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, state.zoom + delta));
      const ws = worldSizeForZoom(state.zoom);
      const ax = lonToNormX(anchor.lon) * ws;
      const ay = latToNormY(anchor.lat) * ws;
      state.lon = normXToLon((ax - (sx - state.width * 0.5)) / ws);
      state.lat = clampLat(normYToLat((ay - (sy - state.height * 0.5)) / ws));
      scheduleDraw();
    }

    function onRootClick(ev) {
      const regBtn = ev.target.closest('[data-map-region]');
      if (regBtn) {
        const key = regBtn.dataset.mapRegion;
        const p = REGION_PRESETS[key];
        if (p) {
          rootEl.querySelectorAll('[data-map-region]').forEach(b => b.classList.toggle('active', b === regBtn));
          flyTo(p.lat, p.lon, p.zoom);
        }
        return;
      }
      if (ev.target.closest('#mapLayerBtn')) {
        state.layerIdx = (state.layerIdx + 1) % LAYERS.length;
        if (layerBtn) layerBtn.textContent = LAYERS[state.layerIdx].label;
        scheduleDraw();
        return;
      }
      if (ev.target.closest('#mapZoomInBtn')) {
        flyTo(state.lat, state.lon, state.zoom + 1.0);
        return;
      }
      if (ev.target.closest('#mapZoomOutBtn')) {
        flyTo(state.lat, state.lon, state.zoom - 1.0);
        return;
      }
      if (ev.target.closest('#mapMoreMenuBtn')) {
        if (typeof options.onToggleMenu === 'function') options.onToggleMenu();
        return;
      }
      const modeBtn = ev.target.closest('[data-map-mode]');
      if (modeBtn) {
        state.mode = modeBtn.dataset.mapMode || 'drive';
        updateDockUI();
        return;
      }
      if (ev.target.closest('#mapStartGoBtn')) {
        launchFromSelected();
        return;
      }
    }

    function launchFromSelected() {
      const target = state.selectedTarget || {
        lat: DEFAULT_VIEW.lat,
        lon: DEFAULT_VIEW.lon,
        spotId: 'tw_n1_wuyang',
        airportCode: null,
        label: '🛣️ 國道1號 五楊高架',
        headingDeg: 264,
        isAirport: false,
        offroad: false,
        isHighway: true,
        isCustom: false
      };
      const ge = root.SkyboundGroundExplorer;
      if (state.mode === 'drive') {
        if (ge && typeof ge.launchDirectDriveAt === 'function') {
          ge.launchDirectDriveAt(state.carId, target);
          return;
        }
        if (ge && typeof ge.launchDirectDrive === 'function') {
          ge.launchDirectDrive(state.carId, target.spotId || 'tw_n1_wuyang');
          return;
        }
      } else if (state.mode === 'fly') {
        if (ge && typeof ge.launchDirectFlightAt === 'function') {
          ge.launchDirectFlightAt(state.aircraftId, target);
          return;
        }
        const acSel = document.getElementById('aircraft');
        if (acSel && state.aircraftId) acSel.value = state.aircraftId;
        const depSel = document.getElementById('departure');
        if (depSel && target.airportCode) depSel.value = target.airportCode;
        options.onCloseHub?.();
        document.getElementById('fly')?.click();
        return;
      } else if (state.mode === 'walk') {
        if (ge && typeof ge.launchDirectWalkAt === 'function') {
          ge.launchDirectWalkAt(target);
          return;
        }
        if (ge && typeof ge.launchDirectWalk === 'function') {
          ge.launchDirectWalk(target.isAirport ? 'terminal' : (target.spotId || 'tw_14a_wuling'));
          return;
        }
      }
      options.onCloseHub?.();
      document.getElementById('fly')?.click();
    }

    if (canvas) {
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerUp);
      canvas.addEventListener('wheel', onWheel, { passive: false });
    }
    if (rootEl) rootEl.addEventListener('click', onRootClick);

    let ro = null;
    if (typeof root.ResizeObserver === 'function' && rootEl) {
      ro = new root.ResizeObserver(() => resizeCanvas());
      ro.observe(rootEl);
    }
    const onWinResize = () => resizeCanvas();
    root.addEventListener?.('resize', onWinResize);

    updateDockUI();
    resizeCanvas();

    activeInstance = {
      getSelectedTarget: () => state.selectedTarget ? { ...state.selectedTarget } : null,
      selectPinById: (id) => {
        const found = pins.find(p => p.id === id || p.spotId === id || p.airportCode === id);
        if (found) { selectPin(found); return true; }
        return false;
      },
      selectCoord,
      setMode: (m) => { if (['drive', 'fly', 'walk'].includes(m)) { state.mode = m; updateDockUI(); } },
      setRegion: (key) => { const p = REGION_PRESETS[key]; if (p) flyTo(p.lat, p.lon, p.zoom); },
      setLayer: (id) => {
        const idx = LAYERS.findIndex(l => l.id === id);
        if (idx >= 0) { state.layerIdx = idx; if (layerBtn) layerBtn.textContent = LAYERS[idx].label; scheduleDraw(); }
      },
      launch: launchFromSelected,
      destroy: () => {
        state.destroyed = true;
        if (state.rafId && typeof root.cancelAnimationFrame === 'function') root.cancelAnimationFrame(state.rafId);
        if (state.pulseTimer) clearTimeout(state.pulseTimer);
        if (ro) ro.disconnect();
        root.removeEventListener?.('resize', onWinResize);
        if (canvas) {
          canvas.removeEventListener('pointerdown', onPointerDown);
          canvas.removeEventListener('pointermove', onPointerMove);
          canvas.removeEventListener('pointerup', onPointerUp);
          canvas.removeEventListener('pointercancel', onPointerUp);
          canvas.removeEventListener('wheel', onWheel);
        }
        if (rootEl) rootEl.removeEventListener('click', onRootClick);
      }
    };

    return activeInstance;
  }

  const api = {
    mount,
    unmount,
    getSelectedTarget: () => activeInstance ? activeInstance.getSelectedTarget() : null,
    selectPinById: (id) => activeInstance ? activeInstance.selectPinById(id) : false,
    selectCoord: (lat, lon, label) => activeInstance?.selectCoord?.(lat, lon, label),
    setMode: (m) => activeInstance?.setMode?.(m),
    setRegion: (r) => activeInstance?.setRegion?.(r),
    setLayer: (l) => activeInstance?.setLayer?.(l),
    launch: () => activeInstance?.launch?.()
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof root !== 'undefined') root.SkyboundMapEntry = api;
})(typeof window !== 'undefined' ? window : globalThis);
