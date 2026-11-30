'use strict';

function makeGlassReadouts(canvas) {
  const ink = canvas.getContext('2d');
  const inkPrimary = '#f8fafc';
  const inkSecondary = '#a1a9b8';
  const cyan = '#38bdf8';
  const amber = '#f59e0b';
  const emerald = '#4cc38a';
  const danger = '#e5484d';
  const glass = 'rgba(13, 16, 22, 0.78)';
  const hairline = 'rgba(248, 250, 252, 0.16)';
  const halo = 'rgba(8, 10, 14, 0.86)';
  const cardinal = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };

  let width = 0;
  let height = 0;
  let dpr = 0;
  let unit = 1;
  let displayMode = 'standard'; // 'immersive' | 'standard' | 'full'
  let vehicleContext = null;    // null (auto) | 'airliner' | 'tactical' | 'helicopter' | 'ground'

  function toKmh(mps) {
    if (typeof displayKmh === 'function') return displayKmh(mps);
    return Math.round((Number(mps) || 0) * 3.6);
  }

  function resolveMode() {
    const bodyMode = typeof document !== 'undefined' ? document.body?.dataset?.hudMode : '';
    if (bodyMode === 'immersive' || bodyMode === 'standard' || bodyMode === 'full') return bodyMode;
    return displayMode;
  }

  function resolveContext(f) {
    if (vehicleContext) return vehicleContext;
    const bodyCtx = typeof document !== 'undefined' ? document.body?.dataset?.vehicleHud : '';
    if (bodyCtx === 'ground' || bodyCtx === 'helicopter' || bodyCtx === 'tactical' || bodyCtx === 'airliner') {
      return bodyCtx;
    }
    if (f?.aircraft?.helicopter) return 'helicopter';
    if (f?.aircraft?.role === 'fighter' || f?.tactical) return 'tactical';
    return 'airliner';
  }

  function label(text, x, y, size = 12, align = 'center', color = inkPrimary, weight = '500') {
    ink.font = `${weight} ${Math.round(size * unit * 10) / 10}px "Inter", system-ui, monospace`;
    ink.textAlign = align;
    ink.textBaseline = 'middle';
    ink.strokeStyle = halo;
    ink.lineWidth = 2.6 * unit;
    ink.strokeText(text, x, y);
    ink.fillStyle = color;
    ink.fillText(text, x, y);
  }

  function capsule(text, x, y, accent = cyan, sub = '', wScale = 1) {
    const w = 64 * unit * wScale;
    const h = 23 * unit;
    const r = 6 * unit;
    ink.beginPath();
    if (ink.roundRect) ink.roundRect(x - w / 2, y - h / 2, w, h, r);
    else ink.rect(x - w / 2, y - h / 2, w, h);
    ink.fillStyle = glass;
    ink.fill();
    ink.strokeStyle = hairline;
    ink.lineWidth = 1 * unit;
    ink.stroke();
    ink.fillStyle = accent;
    ink.fillRect(x - w / 2 + 2 * unit, y - h / 2 + 4 * unit, 2 * unit, h - 8 * unit);
    label(text, x + 2 * unit, y, 12.5, 'center', inkPrimary, '600');
    if (sub) label(sub, x, y - h / 2 - 8 * unit, 9, 'center', inkSecondary, '500');
  }

  function scaleRail(value, step, x, y, side, title, accent, railSpan) {
    const span = railSpan || height * 0.22;
    const gap = span * 0.34;
    const lowerSpan = side > 0 && typeof innerWidth !== 'undefined' && innerWidth > innerHeight && height < 320 ? span * 0.62 : span;
    const curveX = (t) => x - side * Math.pow(Math.abs(t) / span, 1.8) * 6 * unit;

    ink.beginPath();
    const first = Math.floor(value / step) * step - 4 * step;
    for (let tick = first; tick <= first + 8 * step; tick += step) {
      if (tick < 0) continue;
      const dy = ((value - tick) / step) * gap;
      if (dy < -span || dy > lowerSpan) continue;
      const markY = y + dy;
      const rx = curveX(dy);
      ink.moveTo(rx, markY);
      ink.lineTo(rx + side * 7 * unit, markY);
      if (Math.abs(dy) > 34 * unit) {
        label(String(tick), rx + side * 11 * unit, markY, 9.5, side < 0 ? 'right' : 'left', 'rgba(248, 250, 252, 0.72)');
      }
    }
    for (let i = -12; i <= 12; i++) {
      const dy = (i * gap) / 4;
      if (dy >= -span && dy <= lowerSpan) {
        const rx = curveX(dy);
        ink.moveTo(rx, y + dy);
        ink.lineTo(rx + side * 3 * unit, y + dy);
      }
    }
    ink.strokeStyle = 'rgba(248, 250, 252, 0.36)';
    ink.lineWidth = 1.1 * unit;
    ink.stroke();

    const anchor = x + side * 38 * unit;
    capsule(String(Math.round(value)), anchor, y, accent, title);
  }

  function drawHorizonReference(f, cx, cy, isTactical) {
    const pitchRad = Number(f?.pitch) || 0;
    const bankRad = Number(f?.bank) || 0;
    const pxPerRad = 150 * unit;
    const yShift = Math.max(-44 * unit, Math.min(44 * unit, pitchRad * pxPerRad));

    ink.save();
    ink.translate(cx, cy);
    ink.rotate(-bankRad);
    ink.beginPath();
    const halfBar = (isTactical ? 48 : 36) * unit;
    const gap = 14 * unit;
    ink.moveTo(-halfBar, yShift);
    ink.lineTo(-gap, yShift);
    ink.moveTo(gap, yShift);
    ink.lineTo(halfBar, yShift);
    ink.strokeStyle = isTactical ? 'rgba(76, 195, 138, 0.65)' : 'rgba(248, 250, 252, 0.42)';
    ink.lineWidth = 1.2 * unit;
    ink.stroke();
    ink.restore();

    // Subtle fixed boresight chevron — leaves center unobstructed
    ink.beginPath();
    ink.moveTo(cx - 8 * unit, cy + 3 * unit);
    ink.lineTo(cx, cy);
    ink.lineTo(cx + 8 * unit, cy + 3 * unit);
    ink.strokeStyle = isTactical ? 'rgba(76, 195, 138, 0.78)' : 'rgba(245, 158, 11, 0.72)';
    ink.lineWidth = 1.3 * unit;
    ink.stroke();
  }

  function drawCriticalAlertBanner(f, speeds, cx, topY) {
    if (!f || f.ended) return;
    let alertText = '';
    let alertColor = danger;

    const stallKts = f.aircraft?.stall || 0;
    const iasKts = (speeds?.ias || 0) * 1.94384;
    if (!f.ground && !f.aircraft?.helicopter && stallKts > 0 && iasKts < stallKts * 0.96 && f.y > 15) {
      alertText = 'STALL · 失速警告';
    } else if (!f.ground && f.y < 140 && f.vy < -9.5 && !f.gear) {
      alertText = 'TERRAIN · 拉高警戒';
    } else if (f.windshearWarning) {
      alertText = 'WINDSHEAR · 風切變警戒';
    } else if (!f.ground && f.y < 180 && f.vy < -12) {
      alertText = 'SINK RATE · 下沉率過高';
      alertColor = amber;
    }

    if (!alertText) return;
    const w = 154 * unit;
    const h = 22 * unit;
    ink.beginPath();
    if (ink.roundRect) ink.roundRect(cx - w / 2, topY - h / 2, w, h, 6 * unit);
    else ink.rect(cx - w / 2, topY - h / 2, w, h);
    ink.fillStyle = alertColor === danger ? 'rgba(127, 29, 29, 0.88)' : 'rgba(120, 53, 15, 0.88)';
    ink.fill();
    ink.strokeStyle = alertColor;
    ink.lineWidth = 1.2 * unit;
    ink.stroke();
    label(alertText, cx, topY, 10.5, 'center', '#fef2f2', '600');
  }

  function draw(f, speeds, view) {
    if (!ink || !f || !speeds) return;
    const ctx = resolveContext(f);
    if (ctx === 'ground') {
      ink.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const pixels = Math.min((typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1) || 1, 2);
    if (!w || !h) return;
    if (w !== width || h !== height || pixels !== dpr) {
      width = w;
      height = h;
      dpr = pixels;
      canvas.width = Math.round(w * pixels);
      canvas.height = Math.round(h * pixels);
      unit = Math.max(0.77, Math.min(1.5, Math.min(w / 430, h / 250)));
    }
    ink.setTransform(dpr, 0, 0, dpr, 0, 0);
    ink.clearRect(0, 0, width, height);

    const mode = resolveMode();
    const isMobile = typeof document !== 'undefined' && document.body?.classList?.contains('mobile-mode');
    const center = width / 2;
    const degrees = (((f.heading * 180) / Math.PI) % 360 + 360) % 360;

    if (isMobile) {
      unit = width < 500 ? 0.9 : 1;
      const y = height * 0.46;
      const offset = width * 0.115;
      const ias = toKmh(speeds.ias);
      const span = Math.min(92, height * 0.22);

      scaleRail(ias, ias > 1100 ? 100 : 50, center - offset, y, -1, 'IAS km/h', cyan, span);
      scaleRail(f.y, f.y > 5000 ? 100 : 50, center + offset, y, 1, 'ALT m', amber, span);

      const gap = Math.min(34, Math.max(22, width * 0.075));
      const topY = 11 * unit;
      const start = Math.floor(degrees / 10) * 10 - 40;
      ink.beginPath();
      for (let tick = start; tick <= start + 80; tick += 5) {
        const x = center + ((tick - degrees) / 10) * gap;
        if (Math.abs(x - center) > gap * 3.6) continue;
        const major = tick % 10 === 0;
        const fade = 1 - Math.pow(Math.abs(x - center) / (gap * 3.6), 2) * 0.7;
        ink.moveTo(x, topY + 9 * unit);
        ink.lineTo(x, topY + (major ? 17 : 13) * unit);
        const hd = (tick + 360) % 360;
        if (major) {
          label(
            cardinal[hd] || String(hd / 10).padStart(2, '0'),
            x,
            topY,
            9,
            'center',
            cardinal[hd] ? `rgba(245, 158, 11, ${fade})` : `rgba(248, 250, 252, ${0.85 * fade})`
          );
        }
      }
      ink.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ink.lineWidth = 1.1 * unit;
      ink.stroke();
      ink.beginPath();
      ink.moveTo(center, topY + 19 * unit);
      ink.lineTo(center - 3.5 * unit, topY + 24.5 * unit);
      ink.lineTo(center + 3.5 * unit, topY + 24.5 * unit);
      ink.closePath();
      ink.fillStyle = amber;
      ink.fill();
      label(`${String(Math.round(degrees) % 360).padStart(3, '0')}°`, center, topY + 33 * unit, 10, 'center', amber, '600');
      drawCriticalAlertBanner(f, speeds, center, topY + 52 * unit);
      return;
    }

    const y = height * 0.56;
    const compassY = 14 * unit;
    const headingGap = height * 0.092;
    const first = Math.floor(degrees / 10) * 10 - 30;
    ink.beginPath();
    for (let tick = first; tick <= first + 70; tick += 5) {
      const x = center + ((tick - degrees) / 10) * headingGap;
      if (Math.abs(x - center) > headingGap * 3.4) continue;
      const major = tick % 10 === 0;
      const arcDip = Math.pow((x - center) / (headingGap * 3.4), 2) * 4 * unit;
      ink.moveTo(x, compassY + 10 * unit + arcDip);
      ink.lineTo(x, compassY + (major ? 18 : 14) * unit + arcDip);
      const heading = (tick + 360) % 360;
      if (major) {
        label(
          cardinal[heading] || String(heading / 10).padStart(2, '0'),
          x,
          compassY + arcDip,
          10,
          'center',
          cardinal[heading] ? amber : 'rgba(248, 250, 252, 0.82)'
        );
      }
    }
    ink.strokeStyle = 'rgba(248, 250, 252, 0.42)';
    ink.lineWidth = 1.15 * unit;
    ink.stroke();

    ink.beginPath();
    ink.moveTo(center, compassY + 20 * unit);
    ink.lineTo(center - 4 * unit, compassY + 25 * unit);
    ink.lineTo(center + 4 * unit, compassY + 25 * unit);
    ink.closePath();
    ink.fillStyle = amber;
    ink.fill();
    capsule(`${String(Math.round(degrees) % 360).padStart(3, '0')}°`, center, compassY + 38 * unit, amber);

    drawCriticalAlertBanner(f, speeds, center, compassY + 62 * unit);

    if (mode !== 'immersive') {
      drawHorizonReference(f, center, y, ctx === 'tactical');
    }

    const cockpit = view === '駕駛艙';
    const tapeOffset = cockpit
      ? Math.max(16 * unit, width * 0.5 - 78 * unit)
      : Math.min(width * 0.22, height * 0.38, Math.max(36 * unit, width * 0.5 - 76 * unit));
    const ias = toKmh(speeds.ias);
    const speedAccent = ctx === 'tactical' ? emerald : cyan;
    scaleRail(ias, ias > 1100 ? 100 : 50, center - tapeOffset, y, -1, 'IAS km/h', speedAccent);
    scaleRail(f.y, f.y > 5000 ? 100 : 50, center + tapeOffset, y, 1, ctx === 'helicopter' ? 'ALT AGL m' : 'ALT m', amber);

    if (mode === 'immersive') return;

    const rising = f.vy >= 0;
    const vertical = `${rising ? '+' : '-'}${Math.abs(f.vy).toFixed(1)} m/s`;
    const tas = `TAS ${toKmh(speeds.tas)}`;
    const gs = `GS ${toKmh(speeds.gs)}`;
    const mach = `M ${speeds.mach.toFixed(2)}`;
    const power = `${ctx === 'helicopter' ? 'COLL ' : 'THR '}${Math.round(f.power * 100)}%`;
    const gText = f.gForce !== undefined ? `${f.gForce >= 0 ? '+' : ''}${f.gForce.toFixed(1)}G` : '';
    const geText = f.groundEffect?.active ? ' · GE' : '';

    if (cockpit) {
      const statusY = Math.min(height - 10 * unit, y + height * 0.23 + 15 * unit);
      label(power, center - tapeOffset - 36 * unit, statusY, 10, 'center', inkPrimary);
      label(vertical, center + tapeOffset + 36 * unit, statusY, 10, 'center', inkPrimary);
      return;
    }

    const hasLandscapeRoom = width >= 320 && typeof innerWidth !== 'undefined' && typeof innerHeight !== 'undefined' && innerWidth > innerHeight;
    if (hasLandscapeRoom) {
      const leftCol = Math.max(46 * unit, center - tapeOffset - 86 * unit);
      const rightCol = Math.min(width - 46 * unit, center + tapeOffset + 86 * unit);

      if (ctx === 'helicopter') {
        const nrText = `NR ${Math.round((f.rotorRPM ?? 0) * 100)}%`;
        const hoverText = f.hover ? 'HOVER ON' : 'MANUAL';
        label(power, leftCol, y, 10, 'center', amber);
        label(nrText, rightCol, y - 12 * unit, 10, 'center', emerald);
        label(vertical, rightCol, y, 9.5, 'center', inkPrimary);
        label(hoverText, rightCol, y + 12 * unit, 9.5, 'center', f.hover ? emerald : inkSecondary);
        if (mode === 'full') {
          label(gs, leftCol, y - 14 * unit, 9.5, 'center', inkSecondary);
          if (gText) label(gText + geText, leftCol, y + 14 * unit, 9.5, 'center', cyan);
        }
      } else if (ctx === 'tactical') {
        const gearText = f.gear ? 'GEAR DN' : 'GEAR UP';
        const armText = f.tactical?.armed ? 'ARMED' : f.boost && f.power > 0.89 ? 'AFTERBURNER' : 'MIL THR';
        label(power, leftCol, y, 10, 'center', emerald);
        if (gText) label(gText, leftCol, y + 14 * unit, 9.5, 'center', (f.gForce > 5.0 || f.gForce < 0.2) ? danger : cyan);
        label(vertical, rightCol, y - 12 * unit, 9.5, 'center', inkPrimary);
        label(gearText, rightCol, y, 9.5, 'center', f.gear ? emerald : inkSecondary);
        label(armText, rightCol, y + 12 * unit, 9.5, 'center', f.tactical?.armed ? amber : inkSecondary);
        if (mode === 'full') {
          [tas, gs, mach].forEach((text, i) => label(text, leftCol, y + (-42 + i * 12) * unit, 9.5, 'center', inkSecondary));
        }
      } else {
        const gearText = f.gear ? 'GEAR DN' : 'GEAR UP';
        const apText = f.hold ? 'AP ENGAGED' : 'MANUAL';
        label(power, leftCol, y, 10, 'center', amber);
        label(vertical, rightCol, y - 12 * unit, 9.5, 'center', inkPrimary);
        label(gearText, rightCol, y, 9.5, 'center', f.gear ? emerald : inkSecondary);
        label(apText, rightCol, y + 12 * unit, 9.5, 'center', f.hold ? cyan : inkSecondary);
        if (mode === 'full') {
          [tas, gs, mach].forEach((text, i) => label(text, leftCol, y + (-42 + i * 12) * unit, 9.5, 'center', inkSecondary));
          if (gText) label(gText + geText, leftCol, y + 14 * unit, 9.5, 'center', (f.gForce > 3.0 || f.gForce < 0.2) ? danger : cyan);
          if (view) label(view, rightCol, y + 24 * unit, 9.5, 'center', inkSecondary);
        }
      }
    } else {
      label(`${tas} · ${gs} · ${mach}${gText ? ` · ${gText}` : ''}`, center, height - 22 * unit, 10, 'center', inkSecondary);
      label(`${vertical} · ${power} · ${f.hold ? 'AP ON' : 'MANUAL'}${geText}`, center, height - 8 * unit, 10, 'center', amber);
    }
  }

  function setDisplayMode(nextMode) {
    if (nextMode === 'immersive' || nextMode === 'standard' || nextMode === 'full') {
      displayMode = nextMode;
    }
    return displayMode;
  }

  function setVehicleContext(nextCtx) {
    if (nextCtx === null || nextCtx === 'airliner' || nextCtx === 'tactical' || nextCtx === 'helicopter' || nextCtx === 'ground') {
      vehicleContext = nextCtx;
    }
    return vehicleContext;
  }

  function getState() {
    return {
      displayMode: resolveMode(),
      vehicleContext
    };
  }

  return { draw, setDisplayMode, setVehicleContext, getState };
}

if (typeof module !== 'undefined') module.exports = { makeGlassReadouts };
