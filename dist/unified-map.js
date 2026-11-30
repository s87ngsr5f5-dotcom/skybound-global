'use strict';
/**
 * SKYBOUND 2.0 — Unified Map System (`window.SkyboundUnifiedMap`)
 * Unifies Flight Minimap, Global Vector Map, Google/Sentinel Satellite Map, and Taiwan Overview
 * into one non-destructive controller supporting layer switch, zoom, pan, aircraft lock,
 * flight plan route line, airport search, and click-to-add waypoint.
 * INVARIANT: Never mutates flight physics, aircraft state, controls, or render loop state.
 */
(function (root) {
  const LAYERS = [
    { id: 'minimap', label: '飛行小地圖', icon: '🧭', defaultZoom: 10 },
    { id: 'vector', label: '全球向量圖', icon: '🗺️', defaultZoom: 3 },
    { id: 'satellite', label: '衛星圖', icon: '🛰️', defaultZoom: 7 },
    { id: 'taiwan', label: '台灣全覽', icon: '🇹🇼', defaultZoom: 7.5 }
  ];

  const TILE_SIZE = 256;
  const RAD = Math.PI / 180;
  const MAX_LAT = 85.05112878;

  function clampLat(lat) {
    return Math.max(-MAX_LAT, Math.min(MAX_LAT, Number(lat) || 0));
  }

  function wrapLon(lon) {
    let v = ((Number(lon) || 0) + 180) % 360;
    if (v < 0) v += 360;
    return v - 180;
  }

  function latLonToWorldPx(lat, lon, zoom) {
    const z = Math.max(1, Math.min(16, zoom));
    const scale = TILE_SIZE * Math.pow(2, z);
    const clampedLat = clampLat(lat) * RAD;
    const x = ((wrapLon(lon) + 180) / 360) * scale;
    const y = (0.5 - Math.log(Math.tan(Math.PI / 4 + clampedLat / 2)) / (2 * Math.PI)) * scale;
    return { x, y };
  }

  function worldPxToLatLon(wx, wy, zoom) {
    const z = Math.max(1, Math.min(16, zoom));
    const scale = TILE_SIZE * Math.pow(2, z);
    const lon = wrapLon((wx / scale) * 360 - 180);
    const n = Math.PI - (2 * Math.PI * wy) / scale;
    const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    return { lat: clampLat(lat), lon };
  }

  function resolveLatLon(pt) {
    if (!pt) return null;
    if (Number.isFinite(pt.lat) && Number.isFinite(pt.lon)) {
      return { lat: pt.lat, lon: pt.lon };
    }
    if (Number.isFinite(pt.x) && Number.isFinite(pt.z) && typeof root.latLon === 'function') {
      return root.latLon(pt.x, pt.z);
    }
    return null;
  }

  function toSimPoint(lat, lon) {
    if (typeof root.geoPoint === 'function') {
      return root.geoPoint(lat, lon);
    }
    return { x: (lon - 121.5525) * 100800, z: (25.0696 - lat) * 110772 };
  }

  function createUnifiedMap() {
    const tileCache = new Map();
    const state = {
      isOpen: false,
      layer: 'satellite', // 'minimap' | 'vector' | 'satellite' | 'taiwan'
      centerLat: 24.1,
      centerLon: 121.0,
      zoom: 7.5,
      followAircraft: true,
      clickAddWaypoint: true,
      departure: null,
      destination: null,
      waypoints: [],
      lastFlightSnapshot: null,
      panelEl: null,
      canvasEl: null,
      attachedCanvas: null,
      listeners: new Set(),
      callbacks: {
        onWaypointsChange: null,
        onSelectAirport: null,
        onLayerChange: null
      },
      drag: null,
      lastFlightDrawAt: 0,
      drawTimer: null
    };

    function notify(event, payload) {
      for (const fn of state.listeners) {
        try { fn(event, payload); } catch {}
      }
    }

    function getAirports() {
      if (typeof root.allAirports !== 'undefined' && Array.isArray(root.allAirports)) {
        return root.allAirports.filter(a => a && a.code && !a.carrier && Number.isFinite(a.lat) && Number.isFinite(a.lon));
      }
      return [];
    }

    function searchAirports(query, limit = 12) {
      const q = String(query || '').trim().toLowerCase();
      const list = getAirports();
      if (!q) return list.slice(0, limit);
      const scored = [];
      for (const a of list) {
        const code = String(a.code || '').toLowerCase();
        const name = String(a.name || '').toLowerCase();
        const city = String(a.city || '').toLowerCase();
        const region = String(a.region || '').toLowerCase();
        let score = 0;
        if (code === q) score = 100;
        else if (code.startsWith(q)) score = 80;
        else if (code.includes(q)) score = 60;
        else if (name.includes(q) || city.includes(q)) score = 45;
        else if (region.includes(q)) score = 20;
        if (score > 0) scored.push({ airport: a, score });
      }
      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, limit).map(s => s.airport);
    }

    function getTile(z, x, y, onReady) {
      if (typeof Image === 'undefined') return null;
      const intZ = Math.max(1, Math.min(15, Math.round(z)));
      const n = 1 << intZ;
      if (y < 0 || y >= n) return null;
      const tx = ((x % n) + n) % n;
      const key = `${intZ}/${tx}/${y}`;
      let entry = tileCache.get(key);
      if (entry) {
        tileCache.delete(key);
        tileCache.set(key, entry);
        if (entry.state === 'loading' && onReady) entry.waiters.add(onReady);
        return entry;
      }
      const img = new Image();
      entry = { img, state: 'loading', waiters: new Set(onReady ? [onReady] : []), z: intZ, x: tx, y };
      tileCache.set(key, entry);
      const finish = st => {
        entry.state = st;
        for (const fn of entry.waiters) { try { fn(); } catch {} }
        entry.waiters.clear();
      };
      img.onload = () => finish('ready');
      img.onerror = () => {
        if (!entry.triedFallback) {
          entry.triedFallback = true;
          img.src = `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${intZ}/${y}/${tx}`;
        } else {
          finish('error');
        }
      };
      img.referrerPolicy = 'no-referrer';
      const srv = (tx + y) & 3;
      img.src = `https://mt${srv}.google.com/vt/lyrs=y&hl=zh-TW&x=${tx}&y=${y}&z=${intZ}`;
      while (tileCache.size > 220) {
        const oldestKey = tileCache.keys().next().value;
        const old = tileCache.get(oldestKey);
        if (old?.waiters) old.waiters.clear();
        tileCache.delete(oldestKey);
      }
      return entry;
    }

    function setLayer(layerId) {
      const def = LAYERS.find(l => l.id === layerId);
      if (!def) return state.layer;
      state.layer = def.id;
      if (def.id === 'taiwan') {
        state.followAircraft = false;
        state.centerLat = 23.85;
        state.centerLon = 120.95;
        state.zoom = 7.4;
      } else if (def.id === 'minimap') {
        state.followAircraft = true;
        state.zoom = Math.max(state.zoom, 9.5);
      } else if (def.id === 'vector') {
        state.zoom = Math.min(state.zoom, 6.5);
      }
      if (typeof state.callbacks.onLayerChange === 'function') {
        try { state.callbacks.onLayerChange(def.id); } catch {}
      }
      notify('layer_change', { layer: def.id });
      draw();
      return def.id;
    }

    function setZoom(z) {
      state.zoom = Math.max(1.8, Math.min(15.0, Number(z) || 7.5));
      notify('view_change', getState());
      draw();
      return state.zoom;
    }

    function zoomIn(factor = 1.25) {
      return setZoom(state.zoom + Math.log2(factor));
    }

    function zoomOut(factor = 1.25) {
      return setZoom(state.zoom - Math.log2(factor));
    }

    function centerOn(lat, lon, zoom) {
      if (Number.isFinite(lat)) state.centerLat = clampLat(lat);
      if (Number.isFinite(lon)) state.centerLon = wrapLon(lon);
      if (Number.isFinite(zoom)) state.zoom = Math.max(1.8, Math.min(15.0, zoom));
      notify('view_change', getState());
      draw();
    }

    function panBy(dxPx, dyPx) {
      if (!Number.isFinite(dxPx) || !Number.isFinite(dyPx)) return;
      state.followAircraft = false;
      const c = latLonToWorldPx(state.centerLat, state.centerLon, state.zoom);
      const next = worldPxToLatLon(c.x - dxPx, c.y - dyPx, state.zoom);
      state.centerLat = next.lat;
      state.centerLon = next.lon;
      draw();
    }

    function setFollowAircraft(enabled) {
      state.followAircraft = Boolean(enabled);
      if (state.followAircraft && state.lastFlightSnapshot) {
        const ll = resolveLatLon(state.lastFlightSnapshot);
        if (ll) {
          state.centerLat = ll.lat;
          state.centerLon = ll.lon;
        }
      }
      notify('follow_change', { followAircraft: state.followAircraft });
      draw();
      return state.followAircraft;
    }

    function toggleFollowAircraft() {
      return setFollowAircraft(!state.followAircraft);
    }

    function setRoute(departure, destination, waypoints = []) {
      state.departure = departure || null;
      state.destination = destination || null;
      if (Array.isArray(waypoints)) {
        state.waypoints = waypoints.map((wp, idx) => {
          const ll = resolveLatLon(wp);
          const sim = ll ? toSimPoint(ll.lat, ll.lon) : { x: wp.x || 0, z: wp.z || 0 };
          return {
            name: wp.name || `WP${idx + 1}`,
            lat: ll ? ll.lat : 0,
            lon: ll ? ll.lon : 0,
            x: sim.x,
            z: sim.z
          };
        });
      }
      draw();
    }

    function syncTextarea() {
      if (typeof document === 'undefined') return;
      const ta = document.getElementById('waypoints');
      if (ta) {
        ta.value = state.waypoints.map(w => `${w.lat.toFixed(4)},${w.lon.toFixed(4)}`).join('\n');
      }
    }

    function addWaypoint(lat, lon, label) {
      const cLat = clampLat(lat);
      const cLon = wrapLon(lon);
      const sim = toSimPoint(cLat, cLon);
      const wp = {
        name: label || `WP${state.waypoints.length + 1}`,
        lat: Number(cLat.toFixed(5)),
        lon: Number(cLon.toFixed(5)),
        x: sim.x,
        z: sim.z
      };
      state.waypoints.push(wp);
      syncTextarea();
      if (typeof state.callbacks.onWaypointsChange === 'function') {
        try { state.callbacks.onWaypointsChange([...state.waypoints]); } catch {}
      }
      notify('waypoint_added', wp);
      draw();
      return wp;
    }

    function clearWaypoints() {
      state.waypoints = [];
      syncTextarea();
      if (typeof state.callbacks.onWaypointsChange === 'function') {
        try { state.callbacks.onWaypointsChange([]); } catch {}
      }
      notify('waypoints_cleared', {});
      draw();
    }

    function canvasPointToLatLon(canvas, offsetX, offsetY) {
      const w = canvas.clientWidth || canvas.width || 640;
      const h = canvas.clientHeight || canvas.height || 400;
      const cWorld = latLonToWorldPx(state.centerLat, state.centerLon, state.zoom);
      const wx = cWorld.x - w / 2 + offsetX;
      const wy = cWorld.y - h / 2 + offsetY;
      return worldPxToLatLon(wx, wy, state.zoom);
    }

    function updateFlight(flight) {
      if (!flight) return;
      // Read-only snapshot; NEVER mutates `flight`
      state.lastFlightSnapshot = {
        x: flight.x,
        y: flight.y,
        z: flight.z,
        heading: flight.heading || 0,
        speed: flight.speed || 0,
        route: flight.route,
        departure: flight.departure,
        destination: flight.destination
      };
      if (state.followAircraft) {
        const ll = resolveLatLon(state.lastFlightSnapshot);
        if (ll) {
          state.centerLat = ll.lat;
          state.centerLon = ll.lon;
        }
      }
      if (state.isOpen || state.attachedCanvas) {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - state.lastFlightDrawAt >= 100) {
          state.lastFlightDrawAt = now;
          draw();
        }
      }
    }

    function scheduleDraw() {
      if (state.drawTimer || (!state.isOpen && !state.attachedCanvas)) return;
      state.drawTimer = setTimeout(() => {
        state.drawTimer = null;
        if (state.isOpen || state.attachedCanvas) draw();
      }, 100);
    }

    function drawOnCanvas(canvas) {
      if (!canvas || typeof canvas.getContext !== 'function') return;
      if (!state.isOpen && canvas === state.canvasEl) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cssW = Math.max(240, Math.round(canvas.clientWidth || canvas.width || 640));
      const cssH = Math.max(180, Math.round(canvas.clientHeight || canvas.height || 400));
      const dpr = Math.min(root.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = state.layer === 'vector' ? '#091826' : '#0b2236';
      ctx.fillRect(0, 0, cssW, cssH);

      const cWorld = latLonToWorldPx(state.centerLat, state.centerLon, state.zoom);
      const left = cWorld.x - cssW / 2;
      const top = cWorld.y - cssH / 2;

      const projectLL = (lat, lon) => {
        const p = latLonToWorldPx(lat, lon, state.zoom);
        return [p.x - left, p.y - top];
      };

      // Layer rendering
      if (state.layer === 'satellite' || state.layer === 'taiwan') {
        const tileZ = Math.max(1, Math.min(15, Math.round(state.zoom)));
        const factor = Math.pow(2, tileZ - state.zoom);
        const tileScreenSize = TILE_SIZE / factor;
        const cTileWorld = latLonToWorldPx(state.centerLat, state.centerLon, tileZ);
        const tLeft = cTileWorld.x - (cssW / 2) * factor;
        const tTop = cTileWorld.y - (cssH / 2) * factor;
        const minTX = Math.floor(tLeft / TILE_SIZE);
        const maxTX = Math.floor((tLeft + cssW * factor) / TILE_SIZE);
        const minTY = Math.floor(tTop / TILE_SIZE);
        const maxTY = Math.floor((tTop + cssH * factor) / TILE_SIZE);

        for (let ty = minTY; ty <= maxTY; ty++) {
          for (let tx = minTX; tx <= maxTX; tx++) {
            const entry = getTile(tileZ, tx, ty, scheduleDraw);
            if (entry && entry.state === 'ready') {
              const dx = (tx * TILE_SIZE - tLeft) / factor;
              const dy = (ty * TILE_SIZE - tTop) / factor;
              ctx.drawImage(entry.img, dx, dy, tileScreenSize + 0.5, tileScreenSize + 0.5);
            }
          }
        }
      }

      // Vector / grid fallback & overlay
      if (state.layer === 'vector' || state.layer === 'minimap' || state.layer === 'taiwan') {
        ctx.strokeStyle = 'rgba(100, 185, 230, 0.14)';
        ctx.lineWidth = 1;
        for (let gx = 48; gx < cssW; gx += 64) {
          ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, cssH); ctx.stroke();
        }
        for (let gy = 48; gy < cssH; gy += 64) {
          ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(cssW, gy); ctx.stroke();
        }
        if (typeof root.WorldAtlas !== 'undefined' && typeof root.WorldAtlas.drawVectorWorld === 'function') {
          const nw = worldPxToLatLon(left, top, state.zoom);
          const se = worldPxToLatLon(left + cssW, top + cssH, state.zoom);
          root.WorldAtlas.drawVectorWorld(ctx, (lon, lat) => projectLL(lat, lon), cssW, cssH, {
            showLabels: state.zoom <= 5.5,
            boundsLonLat: { minLon: nw.lon, maxLon: se.lon, minLat: se.lat, maxLat: nw.lat }
          });
        }
      }

      // Airports
      const airports = getAirports();
      ctx.font = 'bold 11px system-ui, sans-serif';
      for (const a of airports) {
        const [ax, ay] = projectLL(a.lat, a.lon);
        if (ax < -20 || ax > cssW + 20 || ay < -20 || ay > cssH + 20) continue;
        const isDep = state.departure?.code === a.code;
        const isDst = state.destination?.code === a.code;
        ctx.fillStyle = isDep ? '#4ade80' : isDst ? '#fbbf24' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(ax, ay, isDep || isDst ? 5.5 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        if (state.zoom >= 5 || isDep || isDst) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(a.code, ax + 7, ay + 4);
        }
      }

      // Route line: Departure -> Waypoints -> Destination
      const routePts = [
        ...(state.departure ? [{ ...state.departure, kind: 'dep' }] : []),
        ...state.waypoints.map((w, i) => ({ ...w, kind: 'wp', index: i + 1 })),
        ...(state.destination ? [{ ...state.destination, kind: 'dst' }] : [])
      ];
      const routeCoords = routePts.map(p => resolveLatLon(p)).filter(Boolean);
      if (routeCoords.length >= 2) {
        ctx.beginPath();
        routeCoords.forEach((ll, i) => {
          const [px, py] = projectLL(ll.lat, ll.lon);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.strokeStyle = '#082f49';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      // Waypoint pins
      state.waypoints.forEach((wp, idx) => {
        const [wx, wy] = projectLL(wp.lat, wp.lon);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(wx, wy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(idx + 1), wx, wy);
      });
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      // Live Aircraft Marker
      if (state.lastFlightSnapshot) {
        const acLL = resolveLatLon(state.lastFlightSnapshot);
        if (acLL) {
          const [ax, ay] = projectLL(acLL.lat, acLL.lon);
          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(state.lastFlightSnapshot.heading || 0);
          ctx.fillStyle = '#4ade80';
          ctx.strokeStyle = '#052e16';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(7, 7);
          ctx.lineTo(0, 3);
          ctx.lineTo(-7, 7);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
    }

    function bindCanvasEvents(canvas) {
      if (!canvas || canvas.dataset.unifiedMapBound) return;
      canvas.dataset.unifiedMapBound = '1';
      canvas.addEventListener('wheel', e => {
        e.preventDefault();
        if (e.deltaY < 0) zoomIn(1.18);
        else zoomOut(1.18);
      }, { passive: false });

      canvas.addEventListener('pointerdown', e => {
        state.drag = {
          id: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          moved: false
        };
        canvas.setPointerCapture?.(e.pointerId);
      });

      canvas.addEventListener('pointermove', e => {
        if (!state.drag || state.drag.id !== e.pointerId) return;
        const dx = e.clientX - state.drag.lastX;
        const dy = e.clientY - state.drag.lastY;
        if (Math.hypot(e.clientX - state.drag.startX, e.clientY - state.drag.startY) > 4) {
          state.drag.moved = true;
        }
        state.drag.lastX = e.clientX;
        state.drag.lastY = e.clientY;
        if (state.drag.moved) panBy(dx, dy);
      });

      canvas.addEventListener('pointerup', e => {
        if (!state.drag || state.drag.id !== e.pointerId) return;
        const wasMoved = state.drag.moved;
        state.drag = null;
        if (!wasMoved && state.clickAddWaypoint) {
          const rect = canvas.getBoundingClientRect();
          const ll = canvasPointToLatLon(canvas, e.clientX - rect.left, e.clientY - rect.top);
          addWaypoint(ll.lat, ll.lon);
        }
      });

      canvas.addEventListener('pointercancel', () => { state.drag = null; });
    }

    function ensureStyles() {
      if (typeof document === 'undefined' || document.getElementById('skyboundUnifiedMapStyles')) return;
      const style = document.createElement('style');
      style.id = 'skyboundUnifiedMapStyles';
      style.textContent = `
        #unifiedMapOverlay{position:fixed;inset:56px 14px 14px;z-index:1500;background:rgba(10,18,28,0.96);border:1px solid rgba(101,220,255,0.35);border-radius:14px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,0.72);color:#e2e8f0;font:13px system-ui,-apple-system,sans-serif}
        #unifiedMapOverlay[hidden]{display:none!important}
        .umap-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;padding:8px 12px;background:rgba(15,28,42,0.95);border-bottom:1px solid rgba(148,163,184,0.2)}
        .umap-layers,.umap-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
        .umap-bar button{padding:5px 10px;border-radius:7px;border:1px solid rgba(125,211,252,0.28);background:#132f46;color:#e2e8f0;cursor:pointer;font-size:12px;font-weight:600}
        .umap-bar button.active{background:#0284c7;border-color:#7dd3fc;color:#fff}
        .umap-search-wrap{position:relative}
        .umap-search-wrap input{padding:5px 9px;border-radius:7px;border:1px solid rgba(125,211,252,0.3);background:#091724;color:#f8fafc;width:180px;font-size:12px}
        .umap-search-results{position:absolute;top:100%;left:0;width:240px;max-height:220px;overflow:auto;background:#0c1c2c;border:1px solid rgba(125,211,252,0.35);border-radius:8px;z-index:10;margin-top:4px}
        .umap-search-results button{display:block;width:100%;text-align:left;border:none;border-bottom:1px solid rgba(148,163,184,0.12);border-radius:0;background:transparent;padding:6px 10px}
        .umap-search-results button:hover{background:#163854}
        .umap-stage{position:relative;flex:1;min-height:240px}
        .umap-stage canvas{display:block;width:100%;height:100%;touch-action:none;cursor:crosshair}
        .umap-status{padding:6px 12px;font-size:11.5px;color:#94a3b8;background:#08121c;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
      `;
      (document.head || document.documentElement).appendChild(style);
    }

    function ensureOverlay() {
      if (typeof document === 'undefined') return null;
      if (state.panelEl && document.body?.contains(state.panelEl)) return state.panelEl;
      ensureStyles();
      const el = document.createElement('section');
      el.id = 'unifiedMapOverlay';
      el.hidden = !state.isOpen;
      el.setAttribute('aria-label', '統一航圖系統');
      el.innerHTML = `
        <div class="umap-bar">
          <div class="umap-layers">
            ${LAYERS.map(l => `<button type="button" data-umap-layer="${l.id}">${l.icon} ${l.label}</button>`).join('')}
          </div>
          <div class="umap-tools">
            <div class="umap-search-wrap">
              <input type="search" id="umapAirportSearch" placeholder="搜尋機場 (RCTP/東京)">
              <div id="umapSearchResults" class="umap-search-results" hidden></div>
            </div>
            <button type="button" id="umapFollowBtn">🎯 鎖定飛機</button>
            <button type="button" id="umapWpToggleBtn">📍 點擊加航點</button>
            <button type="button" id="umapClearWpBtn">清除航點</button>
            <button type="button" id="umapZoomIn">+</button>
            <button type="button" id="umapZoomOut">−</button>
            <button type="button" id="umapCloseBtn">✕ 關閉</button>
          </div>
        </div>
        <div class="umap-stage"><canvas id="unifiedMapCanvas"></canvas></div>
        <div class="umap-status">
          <span id="umapCoordText">Lat 24.10, Lon 121.00 · Z 7.5</span>
          <span id="umapRouteSummary">點擊地圖可新增航點（不中斷飛行）</span>
        </div>
      `;
      document.body?.appendChild(el);
      state.panelEl = el;
      state.canvasEl = el.querySelector('#unifiedMapCanvas');
      bindCanvasEvents(state.canvasEl);

      el.querySelectorAll('[data-umap-layer]').forEach(btn => {
        btn.onclick = () => {
          setLayer(btn.dataset.umapLayer);
          syncOverlayControls();
        };
      });
      el.querySelector('#umapFollowBtn').onclick = () => {
        toggleFollowAircraft();
        syncOverlayControls();
      };
      el.querySelector('#umapWpToggleBtn').onclick = () => {
        state.clickAddWaypoint = !state.clickAddWaypoint;
        syncOverlayControls();
      };
      el.querySelector('#umapClearWpBtn').onclick = () => clearWaypoints();
      el.querySelector('#umapZoomIn').onclick = () => zoomIn();
      el.querySelector('#umapZoomOut').onclick = () => zoomOut();
      el.querySelector('#umapCloseBtn').onclick = () => close();

      const searchInput = el.querySelector('#umapAirportSearch');
      const resultsEl = el.querySelector('#umapSearchResults');
      searchInput.oninput = () => {
        const q = searchInput.value.trim();
        if (!q) { resultsEl.hidden = true; return; }
        const matches = searchAirports(q, 8);
        resultsEl.replaceChildren();
        if (!matches.length) { resultsEl.hidden = true; return; }
        matches.forEach(a => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = `${a.code} · ${a.name}`;
          btn.onclick = () => {
            state.followAircraft = false;
            centerOn(a.lat, a.lon, Math.max(state.zoom, 9));
            resultsEl.hidden = true;
            if (typeof state.callbacks.onSelectAirport === 'function') {
              try { state.callbacks.onSelectAirport(a); } catch {}
            }
            syncOverlayControls();
          };
          resultsEl.appendChild(btn);
        });
        resultsEl.hidden = false;
      };

      syncOverlayControls();
      return el;
    }

    function syncOverlayControls() {
      if (!state.panelEl) return;
      state.panelEl.querySelectorAll('[data-umap-layer]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.umapLayer === state.layer);
      });
      const followBtn = state.panelEl.querySelector('#umapFollowBtn');
      if (followBtn) followBtn.classList.toggle('active', state.followAircraft);
      const wpBtn = state.panelEl.querySelector('#umapWpToggleBtn');
      if (wpBtn) wpBtn.classList.toggle('active', state.clickAddWaypoint);
      const coord = state.panelEl.querySelector('#umapCoordText');
      const nextCoord = `Lat ${state.centerLat.toFixed(2)}, Lon ${state.centerLon.toFixed(2)} · Z ${state.zoom.toFixed(1)}`;
      if (coord && coord.textContent !== nextCoord) coord.textContent = nextCoord;
      const routeSum = state.panelEl.querySelector('#umapRouteSummary');
      if (routeSum) {
        const dep = state.departure?.code || '--';
        const dst = state.destination?.code || '--';
        const nextRoute = `航線 ${dep} → ${dst} · 自訂航點 ${state.waypoints.length} 個（切換圖層不中斷飛行）`;
        if (routeSum.textContent !== nextRoute) routeSum.textContent = nextRoute;
      }
    }

    function draw() {
      if (state.isOpen && state.canvasEl) {
        drawOnCanvas(state.canvasEl);
        syncOverlayControls();
      }
      if (state.attachedCanvas && state.attachedCanvas !== state.canvasEl) {
        drawOnCanvas(state.attachedCanvas);
      }
    }

    function open(layerId) {
      if (layerId) setLayer(layerId);
      const el = ensureOverlay();
      state.isOpen = true;
      if (el) el.hidden = false;
      draw();
      notify('open', getState());
      return true;
    }

    function close() {
      state.isOpen = false;
      if (state.drawTimer) {
        clearTimeout(state.drawTimer);
        state.drawTimer = null;
      }
      if (state.panelEl) state.panelEl.hidden = true;
      notify('close', getState());
      return false;
    }

    function toggle(layerId) {
      return state.isOpen ? close() : open(layerId);
    }

    function attachCanvas(canvas, options = {}) {
      state.attachedCanvas = canvas;
      if (options.onWaypointsChange) state.callbacks.onWaypointsChange = options.onWaypointsChange;
      if (options.onSelectAirport) state.callbacks.onSelectAirport = options.onSelectAirport;
      if (options.onLayerChange) state.callbacks.onLayerChange = options.onLayerChange;
      bindCanvasEvents(canvas);
      draw();
    }

    function setCallbacks(callbacks = {}) {
      Object.assign(state.callbacks, callbacks);
    }

    function getState() {
      return {
        isOpen: state.isOpen,
        layer: state.layer,
        centerLat: state.centerLat,
        centerLon: state.centerLon,
        zoom: state.zoom,
        followAircraft: state.followAircraft,
        clickAddWaypoint: state.clickAddWaypoint,
        waypoints: state.waypoints.map(w => ({ ...w })),
        departureCode: state.departure?.code || null,
        destinationCode: state.destination?.code || null
      };
    }

    function addListener(fn) {
      if (typeof fn === 'function') state.listeners.add(fn);
      return () => state.listeners.delete(fn);
    }

    function destroy() {
      if (state.drawTimer) {
        clearTimeout(state.drawTimer);
        state.drawTimer = null;
      }
      state.panelEl?.remove?.();
      state.panelEl = null;
      state.canvasEl = null;
      state.attachedCanvas = null;
      state.listeners.clear();
      tileCache.clear();
    }

    return {
      LAYERS,
      open,
      close,
      toggle,
      setLayer,
      zoomIn,
      zoomOut,
      setZoom,
      centerOn,
      panBy,
      setFollowAircraft,
      toggleFollowAircraft,
      setRoute,
      addWaypoint,
      clearWaypoints,
      getWaypoints: () => state.waypoints.map(w => ({ ...w })),
      searchAirports,
      updateFlight,
      attachCanvas,
      setCallbacks,
      draw,
      getState,
      addListener,
      destroy,
      latLonToWorldPx,
      worldPxToLatLon
    };
  }

  const instance = createUnifiedMap();
  root.SkyboundUnifiedMap = instance;
  if (typeof module !== 'undefined') module.exports = instance;
})(typeof window !== 'undefined' ? window : globalThis);
