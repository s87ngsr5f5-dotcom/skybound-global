(function (root) {
  'use strict';
  // SKYBOUND GLOBAL — Taiwan Vehicles Catalog & 1:1 Sculpted Multi-Part 3D Builder
  // Provides 18 authentic Taiwan street, commercial, emergency & Central Mountain Range 4x4 vehicles,
  // a unified 1:1 sculpted beveled ExtrudeGeometry PBR 3D vehicle builder supporting all 44+ fleet vehicles,
  // dynamic vehicle effects (police strobes, brake glow, suspension pitch/bounce),
  // and sleek beveled Taiwan AI traffic variants.

  const EXTRA_TAIWAN_VEHICLES = [
    // --- 台灣日常街車 (8 everyday Taiwan cars) ---
    {
      id: 'corolla_cross', name: 'Toyota Corolla Cross 休旅神車', brand: 'Toyota', cat: '台灣國民休旅',
      group: '台灣日常街車', hp: 140, mass: 1385, zeroTo100: 10.6, topSpeed: 185, drive: 'FWD', grip: 1.04,
      offroad: false, suspensionTravel: 0.12, style: 'suv',
      length: 4.46, width: 1.825, height: 1.62, color: 0xf1f5f9, accent: 0x1e242b, caliper: 0x64748b, special: 'cuv'
    },
    {
      id: 'rav4', name: 'Toyota RAV4 Hybrid', brand: 'Toyota', cat: '進口油電休旅',
      group: '台灣日常街車', hp: 218, mass: 1650, zeroTo100: 8.1, topSpeed: 195, drive: 'AWD', grip: 1.08,
      offroad: false, suspensionTravel: 0.13, style: 'suv',
      length: 4.60, width: 1.855, height: 1.685, color: 0x475569, accent: 0x181d24, caliper: 0x2563eb, special: 'hybrid_suv'
    },
    {
      id: 'camry', name: 'Toyota Camry Hybrid', brand: 'Toyota', cat: '商務中大型房車',
      group: '台灣日常街車', hp: 218, mass: 1590, zeroTo100: 8.3, topSpeed: 210, drive: 'FWD', grip: 1.08,
      offroad: false, suspensionTravel: 0.09, style: 'sedan',
      length: 4.885, width: 1.84, height: 1.445, color: 0x111827, accent: 0x94a3b8, caliper: 0x475569, special: 'exec_sedan'
    },
    {
      id: 'yaris', name: 'Toyota Yaris 小鴨', brand: 'Toyota', cat: '靈巧都會掀背',
      group: '台灣日常街車', hp: 107, mass: 1085, zeroTo100: 11.4, topSpeed: 175, drive: 'FWD', grip: 1.02,
      offroad: false, suspensionTravel: 0.09, style: 'hatch',
      length: 4.145, width: 1.73, height: 1.50, color: 0xdc2626, accent: 0x1f2937, caliper: 0x64748b, special: 'compact_hatch'
    },
    {
      id: 'crv', name: 'Honda CR-V', brand: 'Honda', cat: '家庭休旅標竿',
      group: '台灣日常街車', hp: 193, mass: 1580, zeroTo100: 8.8, topSpeed: 200, drive: 'FWD', grip: 1.08,
      offroad: false, suspensionTravel: 0.12, style: 'suv',
      length: 4.69, width: 1.865, height: 1.68, color: 0xcbd5e1, accent: 0x1a202c, caliper: 0x64748b, special: 'family_suv'
    },
    {
      id: 'mazda3', name: 'Mazda 3 5D', brand: 'Mazda', cat: '魂動美學掀背',
      group: '台灣日常街車', hp: 165, mass: 1365, zeroTo100: 8.9, topSpeed: 210, drive: 'FWD', grip: 1.12,
      offroad: false, suspensionTravel: 0.08, style: 'hatch',
      length: 4.46, width: 1.795, height: 1.435, color: 0x991b1b, accent: 0x14171c, caliper: 0x64748b, special: 'kodo_hatch'
    },
    {
      id: 'focus_stline', name: 'Ford Focus ST-Line', brand: 'Ford', cat: '歐系操控鋼砲',
      group: '台灣日常街車', hp: 182, mass: 1360, zeroTo100: 8.2, topSpeed: 222, drive: 'FWD', grip: 1.18,
      offroad: false, suspensionTravel: 0.08, style: 'hatch',
      length: 4.39, width: 1.825, height: 1.46, color: 0x1d4ed8, accent: 0x11151c, caliper: 0xdc2626, special: 'stline_hatch'
    },
    {
      id: 'alphard', name: 'Toyota Alphard 豪華保母車', brand: 'Toyota', cat: '頂級商旅旗艦',
      group: '台灣日常街車', hp: 250, mass: 2290, zeroTo100: 8.9, topSpeed: 195, drive: 'AWD', grip: 1.00,
      offroad: false, suspensionTravel: 0.11, style: 'mpv',
      length: 5.01, width: 1.85, height: 1.95, color: 0x0f131a, accent: 0xd4d8e0, caliper: 0x64748b, special: 'luxury_mpv'
    },

    // --- 台灣特色車輛 (6 iconic Taiwan street vehicles) ---
    {
      id: 'tw_taxi', name: '台灣小黃計程車 (Wish/Altis)', brand: 'Toyota', cat: '台北街頭小黃',
      group: '台灣特色車輛', hp: 146, mass: 1410, zeroTo100: 9.8, topSpeed: 195, drive: 'FWD', grip: 1.04,
      offroad: false, suspensionTravel: 0.10, style: 'sedan',
      length: 4.65, width: 1.78, height: 1.52, color: 0xfacc15, accent: 0x181c22, caliper: 0x64748b, special: 'taxi'
    },
    {
      id: 'tw_police', name: '國道紅斑馬警車 (BMW 530i)', brand: 'BMW', cat: '國道公路警察',
      group: '台灣特色車輛', hp: 252, mass: 1680, zeroTo100: 6.2, topSpeed: 255, drive: 'RWD', grip: 1.24,
      offroad: false, suspensionTravel: 0.08, style: 'sedan',
      length: 4.96, width: 1.868, height: 1.48, color: 0xf8fafc, accent: 0xdc2626, caliper: 0x2563eb, special: 'police'
    },
    {
      id: 'veryca', name: '中華菱利 Veryca 藍色小發財車', brand: 'CMC', cat: '台灣商用神車',
      group: '台灣特色車輛', hp: 98, mass: 1120, zeroTo100: 14.5, topSpeed: 145, drive: 'RWD', grip: 0.96,
      offroad: false, suspensionTravel: 0.13, style: 'kei_truck',
      length: 4.16, width: 1.57, height: 1.84, color: 0x1d4ed8, accent: 0x262b33, caliper: 0x64748b, special: 'flatbed_truck'
    },
    {
      id: 'delica_4x4', name: '中華得利卡 Delica 4x4 登山露營車', brand: 'CMC / Mitsubishi', cat: '山林越野露營',
      group: '台灣特色車輛', hp: 133, mass: 1790, zeroTo100: 13.8, topSpeed: 155, drive: '4WD', grip: 1.12,
      offroad: true, suspensionTravel: 0.22, style: 'van_4x4',
      length: 4.68, width: 1.695, height: 2.02, color: 0x2f4f4f, accent: 0x1c1f24, caliper: 0xb91c1c, special: 'camper_4x4'
    },
    {
      id: 'taipei_bus', name: '台北低底盤公車', brand: 'Hino / KingLong', cat: '大台北公車路網',
      group: '台灣特色車輛', hp: 280, mass: 11200, zeroTo100: 18.5, topSpeed: 105, drive: 'RWD', grip: 0.95,
      offroad: false, suspensionTravel: 0.11, style: 'bus',
      length: 11.4, width: 2.50, height: 3.15, color: 0xf8fafc, accent: 0x16a34a, caliper: 0x475569, special: 'city_bus'
    },
    {
      id: 'gogoro_moto', name: '台灣街頭機車 / Gogoro 電動車', brand: 'Gogoro', cat: '台灣街頭二輪',
      group: '台灣特色車輛', hp: 14, mass: 125, zeroTo100: 9.2, topSpeed: 102, drive: 'RWD', grip: 1.16,
      offroad: false, suspensionTravel: 0.11, ev: true, style: 'scooter',
      length: 1.88, width: 0.72, height: 1.12, color: 0xe2e8f0, accent: 0x0ea5e9, caliper: 0x38bdf8, special: 'scooter'
    },

    // --- 中央山脈越野 4x4 (4 hardcore mountain off-roaders) ---
    {
      id: 'jimny', name: 'Suzuki Jimny JB74', brand: 'Suzuki', cat: '林道小山貓',
      group: '中央山脈越野 4x4', hp: 102, mass: 1110, zeroTo100: 12.2, topSpeed: 155, drive: '4WD', grip: 1.20,
      offroad: true, suspensionTravel: 0.24, style: 'offroad_suv',
      length: 3.645, width: 1.645, height: 1.72, color: 0x84a93c, accent: 0x181c20, caliper: 0x64748b, special: 'offroad_4x4'
    },
    {
      id: 'wrangler_392', name: 'Jeep Wrangler Rubicon 392', brand: 'Jeep', cat: '美式V8攀岩神獸',
      group: '中央山脈越野 4x4', hp: 470, mass: 2315, zeroTo100: 4.5, topSpeed: 180, drive: '4WD', grip: 1.24,
      offroad: true, suspensionTravel: 0.24, style: 'offroad_suv',
      length: 4.785, width: 1.894, height: 1.87, color: 0xb91c1c, accent: 0x181b20, caliper: 0xb45309, special: 'offroad_4x4'
    },
    {
      id: 'defender_110', name: 'Land Rover Defender 110', brand: 'Land Rover', cat: '英倫極地探險家',
      group: '中央山脈越野 4x4', hp: 400, mass: 2360, zeroTo100: 6.1, topSpeed: 208, drive: '4WD', grip: 1.22,
      offroad: true, suspensionTravel: 0.24, style: 'offroad_suv',
      length: 5.018, width: 2.008, height: 1.967, color: 0x4d6b57, accent: 0x1a1e24, caliper: 0xdc2626, special: 'offroad_4x4'
    },
    {
      id: 'ranger_raptor', name: 'Ford Ranger Raptor 越野皮卡', brand: 'Ford', cat: 'Baja 越野皮卡王',
      group: '中央山脈越野 4x4', hp: 397, mass: 2430, zeroTo100: 5.9, topSpeed: 185, drive: '4WD', grip: 1.25,
      offroad: true, suspensionTravel: 0.24, style: 'pickup_4x4',
      length: 5.38, width: 2.028, height: 1.922, color: 0xea580c, accent: 0x16191f, caliper: 0xdc2626, special: 'offroad_pickup'
    }
  ];

  // Texture & lightweight traffic geometry caches (guarded when document is absent)
  const texCache = new Map();
  const trafficGeoCache = new Map();

  function getCanvasCtx(w, h) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    if (!c || typeof c.getContext !== 'function') return null;
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    return g ? { canvas: c, ctx: g } : null;
  }

  function createContactShadowTexture(THREE) {
    if (typeof document === 'undefined' || !THREE || !THREE.CanvasTexture) return null;
    const key = 'vehicle_contact_shadow_v105';
    if (texCache.has(key)) return texCache.get(key);
    const canvasWrap = getCanvasCtx(256, 256);
    if (!canvasWrap) return null;
    const { canvas, ctx } = canvasWrap;
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 122);
    grad.addColorStop(0.0, 'rgba(4, 7, 12, 0.86)');
    grad.addColorStop(0.46, 'rgba(4, 7, 12, 0.66)');
    grad.addColorStop(0.74, 'rgba(4, 7, 12, 0.28)');
    grad.addColorStop(1.0, 'rgba(4, 7, 12, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    texCache.set(key, tex);
    return tex;
  }

  function addContactShadow(THREE, parent, width, length, isTraffic) {
    const tex = createContactShadowTexture(THREE);
    const mat = tex
      ? new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: isTraffic ? 0.78 : 0.90,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2
        })
      : new THREE.MeshBasicMaterial({
          color: 0x05080d,
          transparent: true,
          opacity: isTraffic ? 0.42 : 0.50,
          depthWrite: false
        });
    const shadowW = Math.max(0.7, (width || 1.82) * 1.32);
    const shadowL = Math.max(1.5, (length || 4.6) * 1.18);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(shadowW, shadowL), mat);
    mesh.name = 'VehicleContactShadow';
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, 0.035, 0);
    mesh.renderOrder = 2;
    parent.add(mesh);
    return mesh;
  }

  function createTaiwanPlateTexture(THREE, text, bgColor, fgColor, stripeColor) {
    if (typeof document === 'undefined' || !THREE || !THREE.CanvasTexture) return null;
    const key = `plate|${text}|${bgColor}|${fgColor}|${stripeColor || ''}`;
    if (texCache.has(key)) return texCache.get(key);
    const canvasWrap = getCanvasCtx(256, 128);
    if (!canvasWrap) return null;
    const { canvas, ctx } = canvasWrap;

    ctx.fillStyle = bgColor || '#f8fafc';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 120);

    // Top Taiwan plate accent strip & mounting rivets
    ctx.fillStyle = stripeColor || '#0f172a';
    ctx.fillRect(10, 10, 236, 10);
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(46, 28, 5, 0, Math.PI * 2);
    ctx.arc(210, 28, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fgColor || '#0f172a';
    ctx.font = 'bold 54px ui-monospace,"Arial Narrow",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text || 'ABC-1234', 128, 76);

    const tex = new THREE.CanvasTexture(canvas);
    texCache.set(key, tex);
    return tex;
  }

  function createTaxiSignTexture(THREE) {
    if (typeof document === 'undefined' || !THREE || !THREE.CanvasTexture) return null;
    const key = 'taxi_dome';
    if (texCache.has(key)) return texCache.get(key);
    const canvasWrap = getCanvasCtx(256, 96);
    if (!canvasWrap) return null;
    const { canvas, ctx } = canvasWrap;

    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 88);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 54px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAXI', 128, 50);

    const tex = new THREE.CanvasTexture(canvas);
    texCache.set(key, tex);
    return tex;
  }

  function createBusLedTexture(THREE, routeStr) {
    if (typeof document === 'undefined' || !THREE || !THREE.CanvasTexture) return null;
    const key = `bus_led|${routeStr}`;
    if (texCache.has(key)) return texCache.get(key);
    const canvasWrap = getCanvasCtx(512, 96);
    if (!canvasWrap) return null;
    const { canvas, ctx } = canvasWrap;

    ctx.fillStyle = '#090b0f';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 92);

    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 46px system-ui,"Noto Sans TC",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(routeStr || '235 台北車站', 256, 50);

    const tex = new THREE.CanvasTexture(canvas);
    texCache.set(key, tex);
    return tex;
  }

  function resolvePlateConfig(spec) {
    const id = spec.id || '';
    const sp = spec.special || '';
    if (id === 'tw_taxi' || sp === 'taxi') return { text: 'TDF-1688', bg: '#facc15', fg: '#111827', stripe: '#dc2626' };
    if (id === 'taipei_bus' || sp === 'city_bus') return { text: 'KKA-0235', bg: '#dc2626', fg: '#ffffff', stripe: '#16a34a' };
    if (id === 'tw_police' || sp === 'police') return { text: 'POL-0530', bg: '#f8fafc', fg: '#111827', stripe: '#dc2626' };
    if (id === 'gogoro_moto' || sp === 'scooter') return { text: 'EVG-7721', bg: '#f8fafc', fg: '#111827', stripe: '#10b981' };
    if (spec.ev) return { text: 'EVX-8801', bg: '#f8fafc', fg: '#111827', stripe: '#16a34a' };
    const codeMap = {
      corolla_cross: 'BLR-8852', rav4: 'BMT-6621', camry: 'BNA-3309', yaris: 'BKL-1024',
      crv: 'BMQ-5518', mazda3: 'BKW-3380', focus_stline: 'BLT-2048', alphard: 'VVV-9999',
      veryca: 'KEA-7712', delica_4x4: 'BLD-4404', jimny: 'JMN-0074', wrangler_392: 'JEP-0392',
      defender_110: 'LND-0110', ranger_raptor: 'RPT-8899', gt3rs: 'GT3-0992', gtr_r35: 'GTR-0035',
      sf90: 'SF9-0090', revuelto: 'LAM-1015', chiron: 'BUG-1600', ferrari_f40: 'F40-1987',
      koenigsegg_jesko: 'JES-0500', pagani_utopia: 'PAG-0864', mclaren750s: 'MCL-0750'
    };
    const code = codeMap[id] || 'ABC-1234';
    return { text: code, bg: '#f8fafc', fg: '#0f172a', stripe: '#0f172a' };
  }

  // --- Sculpted 1:1 Geometry Primitives (ExtrudeGeometry + Node VM Fallback) ---

  function addBox(THREE, parent, w, h, d, mat, x, y, z, rx, ry, rz) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x || 0, y || 0, z || 0);
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    if (rz) mesh.rotation.z = rz;
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // Builds a beveled 3D sculpted mesh from a 2D side-profile in (z, y) car coordinates.
  // Each segment in `pts` is either [z, y] (lineTo) or [cpZ, cpY, z, y] (quadraticCurveTo).
  // Extrusion depth spans X centered on 0 so total width = width (including bevelThickness on both sides).
  function createSideProfileGeo(THREE, pts, width, opts) {
    const o = opts || {};
    const bevelThick = o.bevelThickness !== undefined ? o.bevelThickness : Math.min(0.08, width * 0.06);
    const bevelSz = o.bevelSize !== undefined ? o.bevelSize : Math.min(0.05, width * 0.035);
    const bevelSegs = o.bevelSegments !== undefined ? o.bevelSegments : 3;
    const curveSegs = o.curveSegments !== undefined ? o.curveSegments : 10;

    if (THREE && typeof THREE.Shape === 'function' && typeof THREE.ExtrudeGeometry === 'function') {
      const shape = new THREE.Shape();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (i === 0) {
          shape.moveTo(p[0], p[1]);
        } else if (p.length === 4) {
          shape.quadraticCurveTo(p[0], p[1], p[2], p[3]);
        } else {
          shape.lineTo(p[0], p[1]);
        }
      }
      shape.closePath();

      const innerDepth = Math.max(0.02, width - bevelThick * 2);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: innerDepth,
        bevelEnabled: bevelThick > 0.001 && bevelSz > 0.001,
        bevelThickness: bevelThick,
        bevelSize: bevelSz,
        bevelSegments: bevelSegs,
        curveSegments: curveSegs
      });
      // Center along local Z, then rotate -90° around Y so local X -> +Z (rear) and local Z -> -X (width)
      geo.translate(0, 0, -innerDepth * 0.5);
      geo.rotateY(-Math.PI / 2);
      if (o.bodyTaper) {
        const [length, nose, tail] = o.bodyTaper;
        const position = geo.getAttribute('position');
        for (let i = 0; i < position.count; i++) {
          const z = position.getZ(i);
          const end = Math.min(1, Math.max(0, (Math.abs(z) / length - 0.31) / 0.19));
          const taper = (z < 0 ? nose : tail) * end * end * (3 - 2 * end);
          const x = position.getX(i);
          const across = Math.min(1, Math.abs(x) / (width * 0.5));
          // Crown the hood and trunk across their width, fading into the fenders.
          const crown = end * (1 - across * across) * Math.max(0, Math.min(1, position.getY(i) / width));
          position.setY(i, position.getY(i) + width * 0.045 * crown);
          position.setX(i, x * (1 - taper));
        }
        position.needsUpdate = true;
      }
      if (typeof geo.computeVertexNormals === 'function') geo.computeVertexNormals();
      return geo;
    }

    // Fallback for minimal mocked THREE environments
    let minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      const pz = p.length === 4 ? p[2] : p[0];
      const py = p.length === 4 ? p[3] : p[1];
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const geo = new THREE.BoxGeometry(width, Math.max(0.05, maxY - minY), Math.max(0.05, maxZ - minZ));
    if (typeof geo.translate === 'function') {
      geo.translate(0, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
    }
    return geo;
  }

  function addSideProfile(THREE, parent, pts, width, mat, opts) {
    const geo = createSideProfileGeo(THREE, pts, width, opts);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (opts && opts.x) mesh.position.x = opts.x;
    if (opts && opts.y) mesh.position.y = opts.y;
    if (opts && opts.z) mesh.position.z = opts.z;
    parent.add(mesh);
    return mesh;
  }

  // Helper to append a smooth wheel-well arch cutout along the bottom edge of a side profile (front-to-rear)
  function appendWheelWell(pts, wz, wellR, baseY, wheelY) {
    const archTop = Math.max(baseY + 0.14, wheelY + wellR);
    pts.push([wz - wellR, baseY]);
    pts.push([wz - wellR * 0.96, archTop * 0.88 + baseY * 0.12, wz - wellR * 0.62, archTop * 0.96 + baseY * 0.04]);
    pts.push([wz, archTop + 0.03, wz + wellR * 0.62, archTop * 0.96 + baseY * 0.04]);
    pts.push([wz + wellR * 0.96, archTop * 0.88 + baseY * 0.12, wz + wellR, baseY]);
  }

  function addLicensePlate(THREE, parent, cfg, x, y, z, ry, scale) {
    const sc = scale || 1;
    const pw = 0.42 * sc;
    const ph = 0.16 * sc;
    const tex = createTaiwanPlateTexture(THREE, cfg.text, cfg.bg, cfg.fg, cfg.stripe);
    const mat = tex
      ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.15 })
      : new THREE.MeshStandardMaterial({ color: cfg.bg, roughness: 0.4, metalness: 0.1 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.02), mat);
    plate.position.set(x, y, z);
    if (ry) plate.rotation.y = ry;
    parent.add(plate);
    return plate;
  }

  function bodyPaintFinish(spec) {
    const utility = spec.offroad || spec.style === 'bus';
    return {
      roughness: utility ? 0.36 : 0.21,
      metalness: utility ? 0.24 : 0.46,
      clearcoat: utility ? 0.62 : 1.0,
      clearcoatRoughness: utility ? 0.22 : 0.12,
      envMapIntensity: utility ? 1.02 : 1.28
    };
  }

  function createSharedMaterials(THREE, spec) {
    const isBus = spec.style === 'bus';
    const PaintCtor = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
    const GlassCtor = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;

    return {
      paint: new PaintCtor({
        color: spec.color ?? 0xe8edf2,
        ...bodyPaintFinish(spec)
      }),
      accent: new PaintCtor({
        color: spec.accent ?? 0x1e242b,
        roughness: 0.26,
        metalness: 0.56,
        clearcoat: 0.80,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.30
      }),
      matteTrim: new THREE.MeshStandardMaterial({
        color: 0x16191f,
        roughness: 0.78,
        metalness: 0.14,
        envMapIntensity: 0.65
      }),
      carbon: new THREE.MeshStandardMaterial({
        color: 0x1c2026,
        roughness: 0.28,
        metalness: 0.62,
        envMapIntensity: 1.25
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: 0xe8eef5,
        roughness: 0.10,
        metalness: 0.95,
        envMapIntensity: 1.65
      }),
      glass: new GlassCtor({
        color: 0x09131f,
        roughness: 0.04,
        metalness: 0.28,
        transparent: true,
        opacity: spec.id === 'gt3rs' || spec.id === 'model3p' ? 0.88 : 0.74,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.9
      }),
      interior: new THREE.MeshStandardMaterial({
        color: 0x181c22,
        roughness: 0.84,
        metalness: 0.06
      }),
      seat: new THREE.MeshStandardMaterial({
        color: (spec.style === 'supercar' || spec.style === 'hypercar') ? 0x3b181b : (isBus ? 0x1d4ed8 : 0x262b34),
        roughness: 0.74,
        metalness: 0.06
      }),
      dashScreen: new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.90,
        roughness: 0.18
      }),
      tire: new THREE.MeshStandardMaterial({
        color: 0x12151a,
        roughness: 0.90,
        metalness: 0.04,
        envMapIntensity: 0.45
      }),
      rim: new THREE.MeshStandardMaterial({
        color: (spec.id === 'wrangler_392' || spec.id === 'skyline_r34' || spec.id === 'gt3rs') ? 0xb59142 : (spec.id === 'civic_typer' || spec.id === 'amg_gt_bs' ? 0x2a3038 : 0x9ea8b6),
        roughness: 0.20,
        metalness: 0.85,
        envMapIntensity: 1.35
      }),
      rotor: new THREE.MeshStandardMaterial({
        color: 0x7a838f,
        roughness: 0.32,
        metalness: 0.72,
        emissive: 0xff3b00,
        emissiveIntensity: 0.0
      }),
      tailHalo: new THREE.MeshBasicMaterial({
        color: 0xff1e46,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending || 2
      }),
      caliper: new THREE.MeshStandardMaterial({
        color: spec.caliper ?? 0xdc2626,
        roughness: 0.24,
        metalness: 0.50
      }),
      head: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xeef8ff,
        emissiveIntensity: 2.4,
        roughness: 0.12
      }),
      drl: new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xdbeafe,
        emissiveIntensity: 2.0,
        roughness: 0.18
      }),
      amber: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        roughness: 0.22
      }),
      tail: new THREE.MeshStandardMaterial({
        color: 0xff1744,
        emissive: 0xff1744,
        emissiveIntensity: 1.5,
        roughness: 0.18
      }),
      redStripe: new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.22,
        metalness: 0.28
      }),
      canvasTan: new THREE.MeshStandardMaterial({
        color: 0xd6c7a9,
        roughness: 0.90,
        metalness: 0.02
      })
    };
  }

  // --- Sculpted 3D Wheel with Rounded Sidewall, Multi-Spoke Alloy Rim, Rotor & Caliper ---

  function buildDetailedWheel(THREE, opts) {
    const { wx, wy, wz, wheelR, tireW, isOffroad, isScooter, isBus, isSport, mats } = opts;
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);

    const spinner = new THREE.Group();
    const sideSign = wx < 0 ? -1 : (wx > 0 ? 1 : -1);

    // Core rubber tire barrel
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, tireW * 0.84, 26), mats.tire);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    spinner.add(tire);

    // Rounded tire sidewall shoulders (left & right Torus rings eliminate sharp flat-cylinder look)
    const rimR = wheelR * (isOffroad ? 0.56 : (isBus ? 0.54 : (isSport ? 0.72 : 0.66)));
    const swRadius = (wheelR + rimR) * 0.5;
    const swTube = Math.max(0.024, (wheelR - rimR) * 0.44);
    for (const sx of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.TorusGeometry(swRadius, swTube, 8, 22), mats.tire);
      shoulder.rotation.y = Math.PI / 2;
      shoulder.position.x = sx * (tireW * 0.34);
      spinner.add(shoulder);
    }

    // Deep-dish outer alloy rim lip
    const rimLip = new THREE.Mesh(new THREE.TorusGeometry(rimR, wheelR * 0.042, 8, 24), mats.rim);
    rimLip.rotation.y = Math.PI / 2;
    rimLip.position.x = sideSign * (tireW * 0.42);
    spinner.add(rimLip);

    // Inner dark barrel behind spokes
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.94, rimR * 0.94, tireW * 0.68, 20), mats.matteTrim);
    barrel.rotation.z = Math.PI / 2;
    spinner.add(barrel);

    // Knobby deep-tread off-road lugs
    if (isOffroad) {
      const lugCount = 18;
      for (let i = 0; i < lugCount; i++) {
        const ang = (i / lugCount) * Math.PI * 2;
        const lug = new THREE.Mesh(
          new THREE.BoxGeometry(tireW * 0.88, 0.034, wheelR * 0.14),
          mats.tire
        );
        lug.position.set(0, Math.cos(ang) * wheelR, Math.sin(ang) * wheelR);
        lug.rotation.x = ang;
        spinner.add(lug);
      }
    }

    // Ventilated brake rotor disc
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.82, rimR * 0.82, 0.036, 20), mats.rotor);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = sideSign * (tireW * 0.14);
    spinner.add(rotor);

    // Center hub cap + lug ring
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.25, rimR * 0.27, tireW * 0.86, 14), mats.rim);
    hub.rotation.z = Math.PI / 2;
    spinner.add(hub);
    const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.14, rimR * 0.14, 0.03, 12), mats.accent);
    centerCap.rotation.z = Math.PI / 2;
    centerCap.position.x = sideSign * (tireW * 0.43);
    spinner.add(centerCap);

    // Multi-spoke / Y-spoke 3D alloy spokes
    const spokeCount = isScooter ? 3 : (isBus ? 8 : (isSport ? 7 : (isOffroad ? 6 : 5)));
    const spokeFaceX = sideSign * (tireW * 0.36);
    for (let s = 0; s < spokeCount; s++) {
      const a = (s / spokeCount) * Math.PI * 2;
      if (isSport) {
        // Split twin-spoke racing alloy
        for (const off of [-0.14, 0.14]) {
          const sa = a + off;
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.032, rimR * 0.90, rimR * 0.085), mats.rim);
          sp.position.set(spokeFaceX, Math.cos(sa) * rimR * 0.48, Math.sin(sa) * rimR * 0.48);
          sp.rotation.x = sa;
          spinner.add(sp);
        }
      } else {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.036, rimR * 0.92, rimR * 0.14), mats.rim);
        spoke.position.set(spokeFaceX, Math.cos(a) * rimR * 0.48, Math.sin(a) * rimR * 0.48);
        spoke.rotation.x = a;
        spinner.add(spoke);
      }
    }

    // Brembo-style curved brake caliper (stationary on steering pivot)
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.10, wheelR * 0.34, wheelR * 0.22), mats.caliper);
    cal.position.set(sideSign * (tireW * 0.19), wheelR * 0.10, wheelR * 0.24);
    cal.rotation.x = 0.25;
    pivot.add(cal);

    pivot.add(spinner);
    return { pivot, spinner };
  }

  // Smooth contoured semicircular Torus wheel-arch flares (no boxy cube arches!)
  function addWheelArches(THREE, parent, positions, wheelR, tireW, bodyW, archMat, isOffroad) {
    const tubeR = isOffroad ? 0.068 : 0.038;
    const rArch = wheelR + (isOffroad ? 0.085 : 0.052);
    for (const [wx, wy, wz] of positions) {
      const side = wx < 0 ? -1 : 1;
      const xEdge = side * (bodyW * 0.485 + (isOffroad ? 0.045 : 0.015));
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(rArch, tubeR, 8, 18, Math.PI * 1.06),
        archMat
      );
      arch.rotation.y = Math.PI / 2;
      arch.rotation.x = -0.03 * Math.PI;
      arch.position.set(xEdge, wy - 0.02, wz);
      arch.castShadow = true;
      parent.add(arch);
    }
  }

  function addDoorHandles(THREE, parent, W, beltY, frontZ, rearZ, mat, isTwoDoor) {
    for (const sx of [-1, 1]) {
      const hx = sx * (W * 0.495);
      addBox(THREE, parent, 0.03, 0.032, 0.14, mat, hx, beltY - 0.08, frontZ);
      if (!isTwoDoor && rearZ !== null) {
        addBox(THREE, parent, 0.03, 0.032, 0.14, mat, hx, beltY - 0.08, rearZ);
      }
    }
  }

  function addCockpitInterior(THREE, parent, cfg, mats) {
    const { cabinW, floorY, cabinH, dashZ, seatZ, rearSeatZ, isBus, isTwoSeater } = cfg;

    // Dashboard console + upper binnacle hood
    addBox(THREE, parent, cabinW * 0.90, 0.22, 0.36, mats.interior, 0, floorY + 0.30, dashZ);
    addBox(THREE, parent, cabinW * 0.34, 0.10, 0.22, mats.interior, -cabinW * 0.22, floorY + 0.43, dashZ + 0.04);
    // Glowing infotainment & digital gauge cluster
    addBox(THREE, parent, cabinW * 0.34, 0.12, 0.04, mats.dashScreen, -cabinW * 0.04, floorY + 0.43, dashZ + 0.17);

    // Center console tunnel
    if (!isBus) {
      addBox(THREE, parent, cabinW * 0.16, 0.20, 0.85, mats.interior, 0, floorY + 0.16, seatZ - 0.10);
    }

    // LHD Steering column & sculpted steering wheel
    const steerX = isBus ? -cabinW * 0.34 : -cabinW * 0.24;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.28, 8), mats.matteTrim);
    col.rotation.x = 0.95;
    col.position.set(steerX, floorY + 0.39, dashZ + 0.22);
    parent.add(col);

    const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 8, 18), mats.matteTrim);
    wheelRing.rotation.x = -0.38;
    wheelRing.position.set(steerX, floorY + 0.45, dashZ + 0.32);
    parent.add(wheelRing);

    if (isBus) {
      addBox(THREE, parent, 0.48, 0.14, 0.48, mats.seat, steerX, floorY + 0.36, seatZ);
      addBox(THREE, parent, 0.46, 0.58, 0.12, mats.seat, steerX, floorY + 0.68, seatZ + 0.20, -0.1);
      for (let r = 0; r < 6; r++) {
        const rz = seatZ + 1.15 + r * 1.32;
        for (const sx of [-cabinW * 0.32, cabinW * 0.32]) {
          addBox(THREE, parent, 0.72, 0.12, 0.44, mats.seat, sx, floorY + 0.38, rz);
          addBox(THREE, parent, 0.72, 0.50, 0.10, mats.seat, sx, floorY + 0.64, rz + 0.18, -0.08);
        }
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, cabinH * 0.88, 6), mats.amber);
        pole.position.set(cabinW * 0.15, floorY + cabinH * 0.45, rz);
        parent.add(pole);
      }
      return;
    }

    // Front sculpted bucket seats + side bolsters + headrests
    const seatSpread = cabinW * 0.24;
    for (const sx of [-seatSpread, seatSpread]) {
      addBox(THREE, parent, cabinW * 0.33, 0.12, 0.44, mats.seat, sx, floorY + 0.13, seatZ);
      addBox(THREE, parent, cabinW * 0.31, 0.52, 0.11, mats.seat, sx, floorY + 0.42, seatZ + 0.20, -0.18);
      addBox(THREE, parent, cabinW * 0.17, 0.15, 0.09, mats.seat, sx, floorY + 0.72, seatZ + 0.25, -0.10);
    }

    // Rear bench seats (4/5 seaters)
    if (!isTwoSeater && rearSeatZ !== null) {
      addBox(THREE, parent, cabinW * 0.82, 0.14, 0.42, mats.seat, 0, floorY + 0.15, rearSeatZ);
      addBox(THREE, parent, cabinW * 0.82, 0.46, 0.12, mats.seat, 0, floorY + 0.42, rearSeatZ + 0.19, -0.16);
    }
  }

  function addSideMirrors(THREE, parent, xEdge, yPos, zPos, paintMat, matteMat, isBus) {
    for (const sx of [-1, 1]) {
      if (isBus) {
        addBox(THREE, parent, 0.28, 0.04, 0.05, matteMat, sx * (xEdge + 0.14), yPos + 0.10, zPos - 0.12);
        addBox(THREE, parent, 0.14, 0.34, 0.10, matteMat, sx * (xEdge + 0.26), yPos, zPos - 0.18);
      } else {
        // Angled stalk + streamlined sculpted mirror housing
        addBox(THREE, parent, 0.10, 0.036, 0.055, matteMat, sx * (xEdge + 0.035), yPos - 0.02, zPos, 0, 0, sx * 0.25);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), paintMat);
        cap.scale.set(1.25, 0.72, 0.92);
        cap.position.set(sx * (xEdge + 0.12), yPos + 0.015, zPos + 0.02);
        cap.castShadow = true;
        parent.add(cap);
      }
    }
  }

  function addHeadlightPair(THREE, parent, xPos, yPos, zFront, wBox, hBox, mats, styleMode) {
    for (const sx of [-1, 1]) {
      if (styleMode === '911_lens') {
        const housing = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), mats.matteTrim);
        housing.scale.set(0.146, 0.115, 0.095);
        housing.position.set(sx * xPos, yPos + 0.075, zFront + 0.03);
        parent.add(housing);
        for (const x of [-0.052, 0.052]) for (const y of [-0.034, 0.034]) {
          addBox(THREE, parent, 0.037, 0.025, 0.018, mats.drl, sx * xPos + x, housing.position.y + y, zFront - 0.054);
        }
        continue;
      }
      // Recessed dark bezel housing
      addBox(THREE, parent, wBox + 0.03, hBox + 0.03, 0.06, mats.matteTrim, sx * xPos, yPos, zFront + 0.015);
      if (styleMode === 'round') {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(hBox * 0.48, 0.018, 8, 18), mats.drl);
        ring.position.set(sx * xPos, yPos, zFront - 0.018);
        parent.add(ring);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(hBox * 0.36, hBox * 0.36, 0.05, 16), mats.head);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(sx * xPos, yPos, zFront - 0.012);
        parent.add(lens);
      } else if (styleMode === 'y_blade') {
        // Lamborghini Y-shaped DRL signature
        addBox(THREE, parent, wBox * 0.85, 0.026, 0.05, mats.drl, sx * xPos, yPos, zFront - 0.018, 0, 0, sx * 0.22);
        addBox(THREE, parent, wBox * 0.45, 0.026, 0.05, mats.drl, sx * (xPos + 0.06 * sx), yPos + 0.03, zFront - 0.018, 0, 0, -sx * 0.45);
        addBox(THREE, parent, wBox * 0.36, hBox * 0.45, 0.05, mats.head, sx * (xPos - 0.02 * sx), yPos - 0.01, zFront - 0.012);
      } else {
        // Multi-element projector LEDs + sculpted DRL signature blade
        addBox(THREE, parent, wBox * 0.34, hBox * 0.54, 0.05, mats.head, sx * (xPos - 0.05 * sx), yPos + 0.012, zFront - 0.012);
        addBox(THREE, parent, wBox * 0.30, hBox * 0.50, 0.05, mats.head, sx * (xPos + 0.06 * sx), yPos + 0.012, zFront - 0.012);
        addBox(THREE, parent, wBox * 0.96, 0.026, 0.05, mats.drl, sx * xPos, yPos - hBox * 0.38, zFront - 0.018);
      }
    }
  }

  function addTaillightPair(THREE, parent, xPos, yPos, zRear, wBox, hBox, mats, mode) {
    if (mode === '911_strip') {
      // 911 GT3 RS 立体熏黑贯通灯槽 + 双层发光 LED 灯带
      addBox(THREE, parent, xPos * 1.68, 0.072, 0.046, mats.matteTrim, 0, yPos, zRear - 0.012);
      addBox(THREE, parent, xPos * 1.62, 0.022, 0.032, mats.tail, 0, yPos + 0.008, zRear + 0.008);
      addBox(THREE, parent, xPos * 1.24, 0.010, 0.028, mats.tail, 0, yPos - 0.014, zRear + 0.006);
      for (const sx of [-1, 1]) {
        addBox(THREE, parent, wBox * 0.78, 0.074, 0.056, mats.matteTrim, sx * xPos * 0.98, yPos + 0.004, zRear - 0.056, 0, sx * 0.24);
        addBox(THREE, parent, wBox * 0.74, 0.030, 0.036, mats.tail, sx * xPos * 0.98, yPos + 0.012, zRear - 0.026, 0, sx * 0.24);
      }
      return;
    }
    if (mode === 'quad_round') {
      // Iconic GT-R R35 / Skyline R34 quad round afterburner taillights
      for (const sx of [-1, 1]) {
        addBox(THREE, parent, wBox + 0.06, hBox + 0.05, 0.07, mats.matteTrim, sx * xPos, yPos, zRear);
        for (const [ox, rad] of [[-0.085, hBox * 0.45], [0.085, hBox * 0.37]]) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.020, 8, 18), mats.tail);
          ring.position.set(sx * xPos + sx * ox, yPos, zRear + 0.032);
          parent.add(ring);
        }
      }
      return;
    }
    for (const sx of [-1, 1]) {
      // Bold smoked black housing bezel protruding cleanly from rear fascia
      addBox(THREE, parent, wBox + 0.05, hBox + 0.04, 0.08, mats.matteTrim, sx * xPos, yPos, zRear);
      // Primary upper LED brake signature blade
      addBox(THREE, parent, wBox * 0.94, hBox * 0.44, 0.06, mats.tail, sx * xPos, yPos + hBox * 0.18, zRear + 0.022);
      // Lower inner brake bar + amber turn signal + crisp white reverse lamp
      addBox(THREE, parent, wBox * 0.56, hBox * 0.24, 0.06, mats.tail, sx * (xPos - 0.05 * sx), yPos - hBox * 0.20, zRear + 0.022);
      addBox(THREE, parent, wBox * 0.24, hBox * 0.24, 0.06, mats.amber, sx * (xPos + 0.09 * sx), yPos - hBox * 0.20, zRear + 0.024);
      addBox(THREE, parent, wBox * 0.14, hBox * 0.22, 0.06, mats.drl, sx * (xPos - wBox * 0.36), yPos - hBox * 0.20, zRear + 0.024);
    }
    if (mode === true || mode === 'full_bar') {
      // Continuous smoked black lightbar housing + glowing full-width LED blade
      addBox(THREE, parent, xPos * 2.02, hBox * 0.58, 0.06, mats.matteTrim, 0, yPos + 0.01, zRear + 0.004);
      addBox(THREE, parent, xPos * 1.98, 0.042, 0.055, mats.tail, 0, yPos + 0.015, zRear + 0.026);
    }
    // Soft additive LED taillight bloom halo (flares dramatically under braking)
    if (mats.tailHalo) {
      for (const sx of [-1, 1]) {
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(wBox * 1.55, hBox * 1.75), mats.tailHalo);
        halo.position.set(sx * xPos, yPos + 0.01, zRear + 0.055);
        parent.add(halo);
      }
      if (mode === true || mode === 'full_bar') {
        const barHalo = new THREE.Mesh(new THREE.PlaneGeometry(xPos * 2.15, hBox * 0.95), mats.tailHalo);
        barHalo.position.set(0, yPos + 0.015, zRear + 0.058);
        parent.add(barHalo);
      }
    }
  }

  function addPoliceEquipment(THREE, parent, W, L, roofY, roofZ, bodyBaseY, lowerH, mats) {
    // 國道紅斑馬 (Red Zebra) iconic diagonal & side bold red stripes
    for (const sx of [-1, 1]) {
      addBox(THREE, parent, 0.026, lowerH * 0.24, L * 0.72, mats.redStripe, sx * (W * 0.495), bodyBaseY + lowerH * 0.56, 0);
      // Iconic diagonal zebra slashes along front & rear doors
      for (const dz of [-L * 0.16, -L * 0.02, L * 0.12]) {
        addBox(THREE, parent, 0.030, lowerH * 0.42, 0.18, mats.redStripe, sx * (W * 0.498), bodyBaseY + lowerH * 0.64, dz, 0.48);
      }
    }
    // Hood & trunk red-zebra chevrons
    addBox(THREE, parent, W * 0.62, 0.028, L * 0.22, mats.redStripe, 0, bodyBaseY + lowerH * 0.96, -L * 0.32, 0.10);
    addBox(THREE, parent, W * 0.58, 0.028, L * 0.12, mats.redStripe, 0, bodyBaseY + lowerH * 0.98, L * 0.40);

    // Slim aerodynamic roof-mounted Red/Blue/White LED strobe lightbar
    const barZ = roofZ - 0.12;
    const barY = roofY + 0.08;
    addBox(THREE, parent, W * 0.64, 0.032, 0.22, mats.matteTrim, 0, barY - 0.03, barZ);

    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1744, emissiveIntensity: 3.2, roughness: 0.12 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 0.6, roughness: 0.12 });
    const centerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.12 });

    addBox(THREE, parent, W * 0.26, 0.085, 0.20, redMat, -W * 0.20, barY + 0.02, barZ);
    addBox(THREE, parent, W * 0.26, 0.085, 0.20, blueMat, W * 0.20, barY + 0.02, barZ);
    addBox(THREE, parent, W * 0.13, 0.08, 0.18, centerMat, 0, barY + 0.02, barZ);

    return { redMat, blueMat, centerMat };
  }

  function addFullSizeSpareTire(THREE, parent, x, y, z, wheelR, mats, isOffroad) {
    const spareGrp = new THREE.Group();
    const spR = wheelR * 0.90;
    const rimR = spR * 0.56;

    // Outer rubber tire + rounded rear shoulder
    const spTire = new THREE.Mesh(new THREE.CylinderGeometry(spR, spR, 0.22, 22), mats.tire);
    spTire.rotation.x = Math.PI / 2;
    spareGrp.add(spTire);
    const swRing = new THREE.Mesh(new THREE.TorusGeometry((spR + rimR) * 0.5, (spR - rimR) * 0.42, 8, 20), mats.tire);
    swRing.position.z = 0.08;
    spareGrp.add(swRing);

    // Dark recessed inner wheel barrel behind the alloy spokes (no flat bright disc!)
    const spBarrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.96, rimR * 0.96, 0.20, 16), mats.matteTrim);
    spBarrel.rotation.x = Math.PI / 2;
    spareGrp.add(spBarrel);

    // Machined gunmetal/silver outer rim lip ring
    const spLip = new THREE.Mesh(new THREE.TorusGeometry(rimR, spR * 0.042, 8, 20), mats.rim);
    spLip.position.z = 0.11;
    spareGrp.add(spLip);

    // Center hub + 5 3D alloy spokes over dark barrel
    const spHub = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.28, rimR * 0.30, 0.16, 12), mats.rim);
    spHub.rotation.x = Math.PI / 2;
    spHub.position.z = 0.05;
    spareGrp.add(spHub);
    const spCap = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.16, rimR * 0.16, 0.04, 12), mats.accent);
    spCap.rotation.x = Math.PI / 2;
    spCap.position.z = 0.125;
    spareGrp.add(spCap);

    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(rimR * 0.18, rimR * 0.92, 0.036), mats.rim);
      sp.position.set(Math.sin(a) * rimR * 0.46, Math.cos(a) * rimR * 0.46, 0.105);
      sp.rotation.z = -a;
      spareGrp.add(sp);
    }

    if (isOffroad) {
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        const lug = new THREE.Mesh(new THREE.BoxGeometry(spR * 0.15, 0.032, 0.22), mats.tire);
        lug.position.set(Math.sin(ang) * spR, Math.cos(ang) * spR, 0);
        lug.rotation.z = -ang;
        spareGrp.add(lug);
      }
    }
    spareGrp.position.set(x, y, z);
    parent.add(spareGrp);
    return spareGrp;
  }

  function addOffroadEquipment(THREE, parent, spec, W, L, roofY, roofZ, cabinW, cabinL, wheelR, bodyBaseY, lowerH, mats) {
    // 1. Raised black air snorkel along right A-pillar
    const snkX = W * 0.49;
    addBox(THREE, parent, 0.075, 0.075, L * 0.16, mats.matteTrim, snkX, bodyBaseY + lowerH * 0.85, -L * 0.24);
    addBox(THREE, parent, 0.075, (roofY - bodyBaseY - lowerH * 0.7) + 0.14, 0.085, mats.matteTrim, snkX, (roofY + bodyBaseY + lowerH * 0.8) * 0.5, -L * 0.16, 0.28);
    addBox(THREE, parent, 0.10, 0.11, 0.13, mats.matteTrim, snkX, roofY + 0.04, -L * 0.12);

    // 2. Roof expedition rack + crossbars + LED off-road light bar
    const rackL = cabinL * 0.82;
    const rackW = cabinW * 0.90;
    const rackBaseY = spec.id === 'delica_4x4' ? roofY + 0.22 : roofY + 0.07;
    for (const sx of [-1, 1]) {
      addBox(THREE, parent, 0.055, 0.07, rackL, mats.matteTrim, sx * rackW * 0.48, rackBaseY, roofZ);
    }
    for (let i = -2; i <= 2; i++) {
      addBox(THREE, parent, rackW, 0.038, 0.052, mats.matteTrim, 0, rackBaseY + 0.02, roofZ + (i / 2) * (rackL * 0.44));
    }
    // Front LED roof bar
    addBox(THREE, parent, rackW * 0.82, 0.068, 0.075, mats.matteTrim, 0, rackBaseY + 0.02, roofZ - rackL * 0.50);
    addBox(THREE, parent, rackW * 0.76, 0.040, 0.03, mats.head, 0, rackBaseY + 0.02, roofZ - rackL * 0.54);

    // Front steel tow hooks (Wrangler, Defender, Raptor, Jimny)
    for (const sx of [-0.28, 0.28]) {
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.016, 6, 12), mats.caliper);
      hook.rotation.x = Math.PI / 2;
      hook.position.set(sx * W, bodyBaseY + 0.12, -L * 0.51);
      parent.add(hook);
    }

    // Roof gear case on Defender
    if (spec.id === 'defender_110') {
      addBox(THREE, parent, rackW * 0.44, 0.16, rackL * 0.54, mats.accent, -rackW * 0.22, rackBaseY + 0.10, roofZ + 0.05);
    }

    // 3. Rear tailgate full-size knobby alloy spare tire (SUV 4x4s & Delica)
    if (spec.style !== 'pickup_4x4') {
      const spareX = spec.id === 'delica_4x4' ? -W * 0.17 : 0;
      addFullSizeSpareTire(THREE, parent, spareX, bodyBaseY + lowerH * 0.72, L * 0.50 + 0.12, wheelR, mats, true);
    }
  }

  function addSpotBeam(THREE, parent, yPos, zFront) {
    const beam = new THREE.SpotLight(0xfff8e7, 2.2, 85, 0.52, 0.5, 1.4);
    beam.position.set(0, yPos, zFront);
    const beamTarget = new THREE.Object3D();
    beamTarget.position.set(0, 0, -28);
    parent.add(beamTarget);
    beam.target = beamTarget;
    parent.add(beam);
    return beam;
  }

  // --- 1:1 Sculpted Vehicle Family Builders ---

  function buildScooterMesh(THREE, spec, mats, plateCfg) {
    const g = new THREE.Group();
    const suspensionBody = new THREE.Group();
    g.add(suspensionBody);

    const L = spec.length || 1.88;
    const W = spec.width || 0.72;
    const wheelR = 0.255;

    // Front steerable fork + wheel
    const front = buildDetailedWheel(THREE, {
      wx: 0, wy: wheelR, wz: -L * 0.35, wheelR, tireW: 0.11,
      isOffroad: false, isScooter: true, isBus: false, isSport: false, mats
    });
    for (const sx of [-0.075, 0.075]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 10), mats.chrome);
      fork.position.set(sx, 0.22, 0.02);
      fork.rotation.x = -0.26;
      front.pivot.add(fork);
    }
    // Curved front fender
    const fender = new THREE.Mesh(new THREE.TorusGeometry(wheelR + 0.035, 0.032, 6, 14, Math.PI * 0.65), mats.paint);
    fender.rotation.y = Math.PI / 2;
    fender.rotation.x = 0.25;
    front.pivot.add(fender);
    g.add(front.pivot);

    // Rear wheel
    const rear = buildDetailedWheel(THREE, {
      wx: 0, wy: wheelR, wz: L * 0.34, wheelR, tireW: 0.125,
      isOffroad: false, isScooter: true, isBus: false, isSport: false, mats
    });
    g.add(rear.pivot);

    // Streamlined Gogoro teardrop sculpted side-profile body (ExtrudeGeometry)
    const scooterBodyPts = [
      [-L * 0.34, 0.32],
      [-L * 0.24, 0.18, -L * 0.04, 0.19],
      [L * 0.12, 0.20, L * 0.22, 0.34],
      [L * 0.36, 0.42, L * 0.46, 0.56],
      [L * 0.45, 0.66, L * 0.34, 0.68],
      [L * 0.10, 0.66],
      [-L * 0.02, 0.32, -L * 0.14, 0.32],
      [-L * 0.22, 0.52, -L * 0.26, 0.80],
      [-L * 0.34, 0.80, -L * 0.39, 0.62],
      [-L * 0.40, 0.44, -L * 0.34, 0.32]
    ];
    addSideProfile(THREE, suspensionBody, scooterBodyPts, W * 0.58, mats.paint, {
      bevelThickness: 0.065, bevelSize: 0.045, bevelSegments: 3
    });

    // Dark matte step-through floorboard mat
    addBox(THREE, suspensionBody, W * 0.46, 0.05, L * 0.34, mats.matteTrim, 0, 0.24, -L * 0.02);

    // Iconic Gogoro round halo LED headlight on front apron
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.016, 10, 20), mats.drl);
    halo.position.set(0, 0.64, -L * 0.40);
    suspensionBody.add(halo);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), mats.head);
    lens.position.set(0, 0.64, -L * 0.38);
    suspensionBody.add(lens);

    // Handlebar fairing, bars, grips, digital dash pod, mirrors
    addBox(THREE, suspensionBody, 0.10, 0.20, 0.10, mats.paint, 0, 0.87, -L * 0.23, -0.24);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, W * 0.94, 10), mats.matteTrim);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.98, -L * 0.20);
    suspensionBody.add(bar);
    for (const sx of [-1, 1]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10), mats.accent);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(sx * W * 0.40, 0.98, -L * 0.20);
      suspensionBody.add(grip);
      addBox(THREE, suspensionBody, 0.022, 0.13, 0.022, mats.chrome, sx * W * 0.33, 1.04, -L * 0.20);
      const mir = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), mats.matteTrim);
      mir.scale.set(1.2, 0.85, 0.45);
      mir.position.set(sx * W * 0.35, 1.12, -L * 0.20);
      suspensionBody.add(mir);
    }
    addBox(THREE, suspensionBody, 0.14, 0.04, 0.09, mats.dashScreen, 0, 1.00, -L * 0.24, -0.48);

    // Contoured dual-rider sculpted seat (ExtrudeGeometry)
    const seatPts = [
      [L * 0.02, 0.64],
      [L * 0.40, 0.66],
      [L * 0.42, 0.74, L * 0.34, 0.78],
      [L * 0.14, 0.77, L * 0.04, 0.73]
    ];
    addSideProfile(THREE, suspensionBody, seatPts, W * 0.44, mats.seat, {
      bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2
    });

    // Rear aluminum grab rail & twin coil shocks
    addBox(THREE, suspensionBody, W * 0.44, 0.036, 0.12, mats.chrome, 0, 0.72, L * 0.42);
    for (const sx of [-0.12, 0.12]) {
      const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8), mats.accent);
      shock.position.set(sx, 0.38, L * 0.30);
      shock.rotation.x = 0.24;
      suspensionBody.add(shock);
    }

    // Iconic Gogoro rear capsule LED taillight + mudguard + plate
    const tailRing = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 8, 16), mats.tail);
    tailRing.scale.set(1.65, 0.75, 1.0);
    tailRing.position.set(0, 0.60, L * 0.465);
    suspensionBody.add(tailRing);
    addBox(THREE, suspensionBody, 0.14, 0.20, 0.03, mats.matteTrim, 0, 0.43, L * 0.45, 0.24);
    addLicensePlate(THREE, suspensionBody, plateCfg, 0, 0.35, L * 0.48, 0, 0.62);

    const beam = addSpotBeam(THREE, suspensionBody, 0.66, -L * 0.40);

    g.userData = {
      wheelPivots: [front.pivot],
      wheelSpinners: [front.spinner, rear.spinner],
      beam,
      tailMat: mats.tail,
      policeLights: null,
      suspensionBody
    };
    return g;
  }

  function buildBusMesh(THREE, spec, mats, plateCfg) {
    const g = new THREE.Group();
    const suspensionBody = new THREE.Group();
    g.add(suspensionBody);

    const L = spec.length || 11.4;
    const W = spec.width || 2.50;
    const H = spec.height || 3.15;
    const wheelR = 0.48;
    const bodyBaseY = 0.28;
    const lowerH = H * 0.38;
    const beltY = bodyBaseY + lowerH;
    const upperH = H - beltY;

    const wheelPositions = [
      [-W * 0.46, wheelR, -L * 0.28, true],
      [W * 0.46, wheelR, -L * 0.28, true],
      [-W * 0.45, wheelR, L * 0.26, false],
      [W * 0.45, wheelR, L * 0.26, false]
    ];
    const wheelPivots = [];
    const wheelSpinners = [];
    for (const [wx, wy, wz, isFront] of wheelPositions) {
      const wObj = buildDetailedWheel(THREE, {
        wx, wy, wz, wheelR, tireW: isFront ? 0.28 : 0.36,
        isOffroad: false, isScooter: false, isBus: true, isSport: false, mats
      });
      g.add(wObj.pivot);
      wheelSpinners.push(wObj.spinner);
      if (isFront) wheelPivots.push(wObj.pivot);
    }

    // Inner dark chassis floor & wheelhouse
    addBox(THREE, suspensionBody, W * 0.72, 0.28, L * 0.94, mats.matteTrim, 0, bodyBaseY + 0.16, 0);

    // Sculpted beveled low-floor lower body with carved wheel wells
    const lowerPts = [[-L * 0.49, bodyBaseY + 0.08]];
    appendWheelWell(lowerPts, -L * 0.28, wheelR + 0.10, bodyBaseY, wheelR);
    appendWheelWell(lowerPts, L * 0.26, wheelR + 0.10, bodyBaseY, wheelR);
    lowerPts.push(
      [L * 0.49, bodyBaseY + 0.08],
      [L * 0.50, beltY],
      [-L * 0.485, beltY],
      [-L * 0.505, bodyBaseY + lowerH * 0.42, -L * 0.49, bodyBaseY + 0.08]
    );
    addSideProfile(THREE, suspensionBody, lowerPts, W, mats.paint, {
      bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 3
    });

    // Taipei Low-Floor green & sky-blue wave livery stripes
    for (const sx of [-1, 1]) {
      addBox(THREE, suspensionBody, 0.028, 0.24, L * 0.94, mats.accent, sx * (W * 0.502), bodyBaseY + lowerH * 0.42, 0);
      addBox(THREE, suspensionBody, 0.028, 0.11, L * 0.94, mats.dashScreen, sx * (W * 0.502), bodyBaseY + lowerH * 0.64, 0);
    }

    // Panoramic flush dark tinted greenhouse (ExtrudeGeometry with sloped front visor!)
    const glassPts = [
      [-L * 0.485, beltY - 0.02],
      [L * 0.49, beltY - 0.02],
      [L * 0.49, beltY + upperH * 0.88],
      [-L * 0.44, beltY + upperH * 0.88],
      [-L * 0.475, beltY + upperH * 0.48, -L * 0.485, beltY - 0.02]
    ];
    addSideProfile(THREE, suspensionBody, glassPts, W * 0.96, mats.glass, {
      bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2
    });

    // Beveled aerodynamic roof cap + curved front visor brow
    const roofPts = [
      [-L * 0.45, beltY + upperH * 0.84],
      [L * 0.49, beltY + upperH * 0.84],
      [L * 0.49, H],
      [-L * 0.42, H],
      [-L * 0.485, beltY + upperH * 0.96, -L * 0.45, beltY + upperH * 0.84]
    ];
    addSideProfile(THREE, suspensionBody, roofPts, W * 0.98, mats.paint, {
      bevelThickness: 0.08, bevelSize: 0.05, bevelSegments: 3
    });

    // Roof streamlined AC pods
    addBox(THREE, suspensionBody, W * 0.58, 0.22, L * 0.26, mats.chrome, 0, H + 0.08, -L * 0.08);
    addBox(THREE, suspensionBody, W * 0.58, 0.20, L * 0.20, mats.chrome, 0, H + 0.07, L * 0.24);

    // Structural flush window mullions & folding passenger doors
    for (const pz of [-L * 0.45, -L * 0.28, -L * 0.10, L * 0.10, L * 0.30, L * 0.47]) {
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.06, upperH * 0.86, 0.12, mats.matteTrim, sx * (W * 0.485), beltY + upperH * 0.43, pz);
      }
    }
    for (const dz of [-L * 0.36, L * 0.02]) {
      addBox(THREE, suspensionBody, 0.04, H * 0.72, 1.15, mats.matteTrim, W * 0.502, bodyBaseY + H * 0.38, dz);
    }

    addCockpitInterior(THREE, suspensionBody, {
      cabinW: W * 0.88,
      floorY: bodyBaseY + 0.18,
      cabinH: H * 0.72,
      dashZ: -L * 0.43,
      seatZ: -L * 0.38,
      rearSeatZ: null,
      isBus: true,
      isTwoSeater: false
    }, mats);

    // Bright glowing front & side LED Route Displays ("235 台北車站")
    const ledTex = createBusLedTexture(THREE, '235 台北車站');
    const ledMat = ledTex
      ? new THREE.MeshStandardMaterial({ map: ledTex, emissiveMap: ledTex, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.25 })
      : mats.amber;
    addBox(THREE, suspensionBody, W * 0.68, 0.28, 0.06, ledMat, 0, beltY + upperH * 0.78, -L * 0.472);
    addBox(THREE, suspensionBody, 0.06, 0.22, 1.35, ledMat, W * 0.495, beltY + upperH * 0.76, -L * 0.20);

    addHeadlightPair(THREE, suspensionBody, W * 0.36, bodyBaseY + 0.42, -L * 0.495, 0.34, 0.16, mats, 'default');
    addTaillightPair(THREE, suspensionBody, W * 0.38, bodyBaseY + 0.58, L * 0.495, 0.22, 0.48, mats, false);
    addSideMirrors(THREE, suspensionBody, W * 0.50, beltY + 0.22, -L * 0.47, mats.paint, mats.matteTrim, true);
    addLicensePlate(THREE, suspensionBody, plateCfg, 0, bodyBaseY + 0.24, -L * 0.505, Math.PI, 1.25);
    addLicensePlate(THREE, suspensionBody, plateCfg, 0, bodyBaseY + 0.34, L * 0.505, 0, 1.25);

    const beam = addSpotBeam(THREE, suspensionBody, bodyBaseY + 0.45, -L * 0.50);

    g.userData = {
      wheelPivots,
      wheelSpinners,
      beam,
      tailMat: mats.tail,
      policeLights: null,
      suspensionBody
    };
    return g;
  }

  function buildUtilityTruckOrVanMesh(THREE, spec, mats, plateCfg) {
    const g = new THREE.Group();
    const suspensionBody = new THREE.Group();
    g.add(suspensionBody);

    const L = spec.length;
    const W = spec.width;
    const H = spec.height;
    const isOffroad = !!spec.offroad;
    const isVeryca = spec.style === 'kei_truck';
    const isPickup = spec.style === 'pickup_4x4';
    const isDelica = spec.style === 'van_4x4';

    const wheelR = isOffroad ? 0.44 : 0.31;
    const bodyBaseY = wheelR * (isOffroad ? 0.90 : 0.72);
    const lowerH = isVeryca ? H * 0.34 : H * 0.42;
    const beltY = bodyBaseY + lowerH;

    const fWz = isVeryca ? -L * 0.32 : -L * 0.31;
    const rWz = L * 0.31;
    const wheelPositions = [
      [-W * 0.47, wheelR, fWz, true],
      [W * 0.47, wheelR, fWz, true],
      [-W * 0.47, wheelR, rWz, false],
      [W * 0.47, wheelR, rWz, false]
    ];
    const wheelPivots = [];
    const wheelSpinners = [];
    for (const [wx, wy, wz, isFront] of wheelPositions) {
      const wObj = buildDetailedWheel(THREE, {
        wx, wy, wz, wheelR, tireW: isOffroad ? 0.29 : 0.20,
        isOffroad, isScooter: false, isBus: false, isSport: false, mats
      });
      g.add(wObj.pivot);
      wheelSpinners.push(wObj.spinner);
      if (isFront) wheelPivots.push(wObj.pivot);
    }

    addWheelArches(THREE, suspensionBody, wheelPositions, wheelR, 0.24, W, mats.matteTrim, isOffroad);

    // Heavy-duty ladder frame rail / underbody tub
    addBox(THREE, suspensionBody, W * 0.68, 0.16, L * 0.92, mats.matteTrim, 0, bodyBaseY + 0.08, 0);
    // Front & rear rugged bumpers
    addBox(THREE, suspensionBody, W * 0.98, 0.17, 0.22, mats.matteTrim, 0, bodyBaseY + 0.14, -L * 0.49);
    addBox(THREE, suspensionBody, W * 0.98, 0.16, 0.20, mats.matteTrim, 0, bodyBaseY + 0.14, L * 0.49);

    if (isVeryca) {
      // 中華菱利 Veryca: Sculpted cab-over nose + curved windshield + detailed blue flatbed deck
      const cabEnd = -L * 0.12;
      const cabH = H - beltY;
      const cabLowerPts = [[-L * 0.48, bodyBaseY + 0.06]];
      appendWheelWell(cabLowerPts, fWz, wheelR + 0.07, bodyBaseY, wheelR);
      cabLowerPts.push(
        [cabEnd, bodyBaseY + 0.06],
        [cabEnd, beltY],
        [-L * 0.43, beltY],
        [-L * 0.495, bodyBaseY + lowerH * 0.56, -L * 0.48, bodyBaseY + 0.06]
      );
      addSideProfile(THREE, suspensionBody, cabLowerPts, W * 0.96, mats.paint, {
        bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 3
      });

      // Cab greenhouse glass (beveled sloped cab-over windshield)
      const cabGlassPts = [
        [-L * 0.43, beltY - 0.02],
        [cabEnd - 0.02, beltY - 0.02],
        [cabEnd - 0.02, H - 0.06],
        [-L * 0.33, H - 0.06],
        [-L * 0.40, beltY + cabH * 0.55, -L * 0.43, beltY - 0.02]
      ];
      addSideProfile(THREE, suspensionBody, cabGlassPts, W * 0.88, mats.glass, {
        bevelThickness: 0.035, bevelSize: 0.025, bevelSegments: 2
      });
      // Cab roof cap
      addBox(THREE, suspensionBody, W * 0.88, 0.07, L * 0.22, mats.paint, 0, H - 0.02, -L * 0.23);

      // A & B pillars
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.055, cabH * 0.96, 0.07, mats.paint, sx * W * 0.44, beltY + cabH * 0.46, -L * 0.38, 0.30);
        addBox(THREE, suspensionBody, 0.065, cabH * 0.94, 0.08, mats.paint, sx * W * 0.44, beltY + cabH * 0.46, cabEnd - 0.02);
      }
      addDoorHandles(THREE, suspensionBody, W * 0.96, beltY, -L * 0.22, null, mats.matteTrim, true);

      addCockpitInterior(THREE, suspensionBody, {
        cabinW: W * 0.82, floorY: bodyBaseY + lowerH * 0.35, cabinH: cabH,
        dashZ: -L * 0.39, seatZ: -L * 0.24, rearSeatZ: null,
        isBus: false, isTwoSeater: true
      }, mats);

      // Detailed blue flatbed cargo deck + folding side gates + chrome gate latches + headache rack + cargo crates
      const bedL = L * 0.58;
      const bedZ = L * 0.20;
      const bedY = bodyBaseY + lowerH * 0.58;
      addBox(THREE, suspensionBody, W * 0.98, 0.08, bedL, mats.matteTrim, 0, bedY, bedZ);
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.06, 0.36, bedL, mats.paint, sx * (W * 0.48), bedY + 0.21, bedZ);
        // Side gate reinforcement ribs & metallic side latches
        for (const lz of [-0.65, 0, 0.65]) {
          addBox(THREE, suspensionBody, 0.075, 0.07, 0.05, mats.chrome, sx * (W * 0.49), bedY + 0.08, bedZ + lz);
        }
      }
      addBox(THREE, suspensionBody, W * 0.98, 0.36, 0.06, mats.paint, 0, bedY + 0.21, bedZ + bedL * 0.48);
      // Headache rack behind cab
      addBox(THREE, suspensionBody, W * 0.92, 0.68, 0.06, mats.matteTrim, 0, bedY + 0.40, bedZ - bedL * 0.48);
      // Strapped delivery cargo crates
      addBox(THREE, suspensionBody, 0.55, 0.36, 0.55, mats.amber, -W * 0.18, bedY + 0.22, bedZ - 0.30);
      addBox(THREE, suspensionBody, 0.62, 0.32, 0.52, mats.chrome, W * 0.18, bedY + 0.20, bedZ + 0.28);

      addBox(THREE, suspensionBody, W * 0.56, 0.16, 0.05, mats.matteTrim, 0, bodyBaseY + lowerH * 0.54, -L * 0.485);
      addHeadlightPair(THREE, suspensionBody, W * 0.36, bodyBaseY + lowerH * 0.62, -L * 0.48, 0.22, 0.14, mats, 'default');
      addTaillightPair(THREE, suspensionBody, W * 0.36, bedY - 0.04, L * 0.495, 0.22, 0.10, mats, false);
      addSideMirrors(THREE, suspensionBody, W * 0.47, beltY + 0.12, -L * 0.38, mats.matteTrim, mats.matteTrim, false);
      addLicensePlate(THREE, suspensionBody, plateCfg, 0, bodyBaseY + 0.16, -L * 0.505, Math.PI, 0.95);
      addLicensePlate(THREE, suspensionBody, plateCfg, 0, bedY - 0.06, L * 0.505, 0, 0.95);
      const beam = addSpotBeam(THREE, suspensionBody, bodyBaseY + lowerH * 0.65, -L * 0.48);
      g.userData = { wheelPivots, wheelSpinners, beam, tailMat: mats.tail, policeLights: null, suspensionBody };
      return g;
    }

    if (isPickup) {
      // Ford Ranger Raptor: Sculpted Baja pickup profile + wide F-O-R-D grille + crew cab + open bed + rollbar
      const cabZ = -L * 0.03;
      const cabL = L * 0.34;
      const bedL = L * 0.34;
      const cabH = H - beltY;

      // Sculpted lower body from nose through crew cab & pickup bed sides (ExtrudeGeometry)
      const pickupLowerPts = [[-L * 0.49, bodyBaseY + 0.08]];
      appendWheelWell(pickupLowerPts, fWz, wheelR + 0.09, bodyBaseY, wheelR);
      appendWheelWell(pickupLowerPts, rWz, wheelR + 0.09, bodyBaseY, wheelR);
      pickupLowerPts.push(
        [L * 0.49, bodyBaseY + 0.10],
        [L * 0.49, beltY],
        [-L * 0.19, beltY],
        [-L * 0.23, beltY + 0.04, -L * 0.46, beltY - 0.02],
        [-L * 0.50, bodyBaseY + lowerH * 0.60, -L * 0.49, bodyBaseY + 0.08]
      );
      addSideProfile(THREE, suspensionBody, pickupLowerPts, W * 0.96, mats.paint, {
        bevelThickness: 0.075, bevelSize: 0.05, bevelSegments: 3
      });

      // Muscular hood power-dome vents
      addBox(THREE, suspensionBody, W * 0.50, 0.06, L * 0.20, mats.matteTrim, 0, beltY + 0.03, -L * 0.33);

      // Wide F-O-R-D Raptor black grille with 4 bold letter blocks + 3 amber marker lights
      addBox(THREE, suspensionBody, W * 0.70, lowerH * 0.50, 0.06, mats.matteTrim, 0, bodyBaseY + lowerH * 0.62, -L * 0.495);
      for (const lx of [-0.36, -0.12, 0.12, 0.36]) {
        addBox(THREE, suspensionBody, 0.15, 0.11, 0.04, mats.chrome, lx, bodyBaseY + lowerH * 0.62, -L * 0.515);
      }
      for (const mx of [-0.20, 0, 0.20]) {
        addBox(THREE, suspensionBody, 0.06, 0.03, 0.05, mats.amber, mx, bodyBaseY + lowerH * 0.80, -L * 0.505);
      }
      // Front steel bash skid plate
      addBox(THREE, suspensionBody, W * 0.62, 0.16, 0.20, mats.chrome, 0, bodyBaseY + 0.04, -L * 0.46, 0.42);

      // Sculpted Crew Cab Greenhouse
      const cabGlassPts = [
        [cabZ - cabL * 0.52, beltY - 0.02],
        [cabZ + cabL * 0.46, beltY - 0.02],
        [cabZ + cabL * 0.44, H - 0.04],
        [cabZ - cabL * 0.24, H - 0.04],
        [cabZ - cabL * 0.40, beltY + cabH * 0.56, cabZ - cabL * 0.52, beltY - 0.02]
      ];
      addSideProfile(THREE, suspensionBody, cabGlassPts, W * 0.86, mats.glass, {
        bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 2
      });
      // Roof cap
      addBox(THREE, suspensionBody, W * 0.86, 0.07, cabL * 0.72, mats.paint, 0, H - 0.02, cabZ + 0.08);
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.055, cabH * 0.98, 0.08, mats.paint, sx * W * 0.43, beltY + cabH * 0.46, cabZ - cabL * 0.38, 0.36);
        addBox(THREE, suspensionBody, 0.065, cabH * 0.90, 0.08, mats.matteTrim, sx * W * 0.43, beltY + cabH * 0.46, cabZ);
        addBox(THREE, suspensionBody, 0.065, cabH * 0.90, 0.10, mats.paint, sx * W * 0.43, beltY + cabH * 0.46, cabZ + cabL * 0.44);
        // Side running step boards
        addBox(THREE, suspensionBody, 0.18, 0.055, cabL * 1.15, mats.matteTrim, sx * (W * 0.52), bodyBaseY + 0.04, cabZ);
      }
      addDoorHandles(THREE, suspensionBody, W * 0.96, beltY, cabZ - 0.18, cabZ + 0.38, mats.matteTrim, false);

      addCockpitInterior(THREE, suspensionBody, {
        cabinW: W * 0.80, floorY: bodyBaseY + lowerH * 0.35, cabinH: cabH,
        dashZ: cabZ - cabL * 0.34, seatZ: cabZ - 0.08, rearSeatZ: cabZ + cabL * 0.25,
        isBus: false, isTwoSeater: false
      }, mats);

      // Recessed black pickup cargo bedliner + Baja tubular sports rollbar
      const bedZ = L * 0.31;
      addBox(THREE, suspensionBody, W * 0.78, 0.06, bedL * 0.92, mats.matteTrim, 0, beltY - 0.01, bedZ);
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.08, cabH * 0.72, 0.12, mats.matteTrim, sx * (W * 0.40), beltY + cabH * 0.36, cabZ + cabL * 0.56);
        addBox(THREE, suspensionBody, 0.07, 0.08, bedL * 0.52, mats.matteTrim, sx * (W * 0.40), beltY + cabH * 0.42, cabZ + cabL * 0.80, 0.46);
      }
      addBox(THREE, suspensionBody, W * 0.82, 0.08, 0.10, mats.matteTrim, 0, beltY + cabH * 0.72, cabZ + cabL * 0.56);

      addOffroadEquipment(THREE, suspensionBody, spec, W, L, H + 0.01, cabZ + 0.05, W * 0.86, cabL * 0.78, wheelR, bodyBaseY, lowerH, mats);
      addHeadlightPair(THREE, suspensionBody, W * 0.38, bodyBaseY + lowerH * 0.68, -L * 0.49, 0.24, 0.16, mats, 'default');
      addTaillightPair(THREE, suspensionBody, W * 0.42, bodyBaseY + lowerH * 0.68, L * 0.495, 0.14, 0.28, mats, false);
      addSideMirrors(THREE, suspensionBody, W * 0.48, beltY + 0.12, cabZ - cabL * 0.30, mats.paint, mats.matteTrim, false);
      addLicensePlate(THREE, suspensionBody, plateCfg, 0, bodyBaseY + 0.20, -L * 0.51, Math.PI, 1.0);
      addLicensePlate(THREE, suspensionBody, plateCfg, 0, bodyBaseY + 0.24, L * 0.51, 0, 1.0);
      const beam = addSpotBeam(THREE, suspensionBody, bodyBaseY + lowerH * 0.68, -L * 0.49);
      g.userData = { wheelPivots, wheelSpinners, beam, tailMat: mats.tail, policeLights: null, suspensionBody };
      return g;
    }

    // --- 中華得利卡 Delica 4x4 登山露營車 (1:1 Iconic Taiwan Mountain Camper Van!) ---
    const cabH = H - beltY;
    // Sculpted curved cab-over van lower body with sloped front nose & wheel wells
    const delicaLowerPts = [[-L * 0.48, bodyBaseY + 0.08]];
    appendWheelWell(delicaLowerPts, fWz, wheelR + 0.08, bodyBaseY, wheelR);
    appendWheelWell(delicaLowerPts, rWz, wheelR + 0.08, bodyBaseY, wheelR);
    delicaLowerPts.push(
      [L * 0.48, bodyBaseY + 0.10],
      [L * 0.49, beltY],
      [-L * 0.34, beltY],
      [-L * 0.46, beltY - 0.04, -L * 0.495, bodyBaseY + lowerH * 0.58],
      [-L * 0.50, bodyBaseY + lowerH * 0.30, -L * 0.48, bodyBaseY + 0.08]
    );
    addSideProfile(THREE, suspensionBody, delicaLowerPts, W * 0.96, mats.paint, {
      bevelThickness: 0.075, bevelSize: 0.05, bevelSegments: 3
    });

    // Two-tone dark lower adventure cladding along flanks
    for (const sx of [-1, 1]) {
      addBox(THREE, suspensionBody, 0.04, lowerH * 0.30, L * 0.46, mats.matteTrim, sx * (W * 0.482), bodyBaseY + lowerH * 0.18, 0);
    }

    // Iconic Chrome Tubular Front Bull-Bar + Skid Plate + Round Yellow Fog Lamps
    const bullY = bodyBaseY + 0.24;
    const bullZ = -L * 0.52;
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, W * 0.72, 10), mats.chrome);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, bullY + 0.16, bullZ);
    suspensionBody.add(topBar);
    const botBar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, W * 0.76, 10), mats.chrome);
    botBar.rotation.z = Math.PI / 2;
    botBar.position.set(0, bullY - 0.06, bullZ);
    suspensionBody.add(botBar);
    for (const sx of [-W * 0.24, W * 0.24]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.30, 10), mats.chrome);
      post.position.set(sx, bullY + 0.04, bullZ + 0.01);
      suspensionBody.add(post);
    }
    // Round Yellow Off-Road Fog Lamps mounted on bull-bar
    for (const fx of [-0.22, 0.22]) {
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.016, 8, 16), mats.chrome);
      bezel.position.set(fx, bullY + 0.08, bullZ - 0.02);
      suspensionBody.add(bezel);
      const fogLens = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.04, 14), mats.amber);
      fogLens.rotation.x = Math.PI / 2;
      fogLens.position.set(fx, bullY + 0.08, bullZ - 0.01);
      suspensionBody.add(fogLens);
    }
    // Front aluminum bash skid plate
    addBox(THREE, suspensionBody, W * 0.64, 0.14, 0.20, mats.chrome, 0, bodyBaseY + 0.02, -L * 0.47, 0.45);

    // Sculpted Delica Greenhouse Glass with sloped cab-over windshield
    const vanGlassPts = [
      [-L * 0.42, beltY - 0.02],
      [L * 0.47, beltY - 0.02],
      [L * 0.46, H - 0.06],
      [-L * 0.28, H - 0.06],
      [-L * 0.37, beltY + cabH * 0.56, -L * 0.42, beltY - 0.02]
    ];
    addSideProfile(THREE, suspensionBody, vanGlassPts, W * 0.88, mats.glass, {
      bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 2
    });

    const roofY = H - 0.02;
    // Main van roof cap
    addBox(THREE, suspensionBody, W * 0.90, 0.07, L * 0.78, mats.paint, 0, roofY, L * 0.08);

    // High-Roof Pop-Top Camper Shell (wedge hard-shell + tan canvas gusset walls!)
    const camperShellPts = [
      [-L * 0.28, roofY + 0.02],
      [L * 0.44, roofY + 0.02],
      [L * 0.44, roofY + 0.20],
      [-L * 0.24, roofY + 0.24],
      [-L * 0.30, roofY + 0.14, -L * 0.28, roofY + 0.02]
    ];
    addSideProfile(THREE, suspensionBody, camperShellPts, W * 0.86, mats.canvasTan, {
      bevelThickness: 0.035, bevelSize: 0.02, bevelSegments: 2
    });
    addBox(THREE, suspensionBody, W * 0.88, 0.06, L * 0.74, mats.paint, 0, roofY + 0.23, L * 0.09);

    // A/B/C/D pillars (positive rx leans +Y backward toward +Z)
    for (const [pz, tilt] of [[-L * 0.36, 0.34], [-L * 0.10, 0], [L * 0.18, 0], [L * 0.46, -0.06]]) {
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.065, cabH * 0.94, 0.09, mats.paint, sx * W * 0.44, beltY + cabH * 0.46, pz, tilt);
      }
    }

    // Side Sliding-Door Metallic Rail Track on right rear quarter panel + door handles
    addBox(THREE, suspensionBody, 0.035, 0.038, L * 0.32, mats.chrome, W * 0.486, beltY - 0.04, L * 0.24);
    addDoorHandles(THREE, suspensionBody, W * 0.96, beltY, -L * 0.20, L * 0.04, mats.matteTrim, false);

    // Heavy-duty off-road rubber mudflaps behind all 4 wheels
    for (const [wx, , wz] of wheelPositions) {
      addBox(THREE, suspensionBody, 0.24, 0.22, 0.025, mats.matteTrim, wx, wheelR * 0.42, wz + wheelR + 0.05);
    }

    // Rear Tailgate Climbing Ladder on right side (classic Delica expedition detail)
    const ladX = W * 0.26;
    const ladZ = L * 0.51;
    for (const ox of [-0.14, 0.14]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, H * 0.64, 8), mats.matteTrim);
      rail.position.set(ladX + ox, bodyBaseY + H * 0.42, ladZ);
      suspensionBody.add(rail);
    }
    for (let r = 0; r < 5; r++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.28, 8), mats.matteTrim);
      rung.rotation.z = Math.PI / 2;
      rung.position.set(ladX, bodyBaseY + 0.38 + r * 0.24, ladZ);
      suspensionBody.add(rung);
    }

    // Side camping awning tube on right roof edge
    addBox(THREE, suspensionBody, 0.12, 0.12, L * 0.58, mats.matteTrim, W * 0.47, roofY + 0.08, 0.14);

    addCockpitInterior(THREE, suspensionBody, {
      cabinW: W * 0.80, floorY: bodyBaseY + lowerH * 0.35, cabinH: cabH,
      dashZ: -L * 0.35, seatZ: -L * 0.20, rearSeatZ: L * 0.14,
      isBus: false, isTwoSeater: false
    }, mats);

    addOffroadEquipment(THREE, suspensionBody, spec, W, L, roofY, L * 0.08, W * 0.86, L * 0.72, wheelR, bodyBaseY, lowerH, mats);
    addHeadlightPair(THREE, suspensionBody, W * 0.35, bodyBaseY + lowerH * 0.64, -L * 0.485, 0.24, 0.14, mats, 'default');
    addTaillightPair(THREE, suspensionBody, W * 0.36, bodyBaseY + lowerH * 0.62, L * 0.488, 0.24, 0.14, mats, 'full_bar');
    addSideMirrors(THREE, suspensionBody, W * 0.48, beltY + 0.14, -L * 0.34, mats.matteTrim, mats.matteTrim, false);
    addLicensePlate(THREE, suspensionBody, plateCfg, 0, bodyBaseY + 0.20, -L * 0.518, Math.PI, 0.95);
    addLicensePlate(THREE, suspensionBody, plateCfg, W * 0.22, bodyBaseY + 0.26, L * 0.495, 0, 0.95);
    const beam = addSpotBeam(THREE, suspensionBody, bodyBaseY + lowerH * 0.64, -L * 0.49);
    g.userData = { wheelPivots, wheelSpinners, beam, tailMat: mats.tail, policeLights: null, suspensionBody };
    return g;
  }

  // --- Profile Generator for All Passenger, SUV, MPV, 4x4, Coupe, Supercar & Hypercar Silhouettes ---

  function computeBodyProfiles(spec, L, H, bodyBaseY, lowerH, wheelR, fWz, rWz) {
    const id = spec.id || '';
    const style = spec.style || 'sedan';
    const isOffroad = !!spec.offroad;
    const isMpv = style === 'mpv';
    const isSuv = style === 'suv' || style === 'offroad_suv';
    const isHatch = style === 'hatch';
    const isSuper = style === 'supercar' || style === 'hypercar';
    const isCoupe = style === 'coupe';

    const beltY = bodyBaseY + lowerH;
    const roofY = H - 0.03;

    // Lower body profile (front chin -> wheel wells -> rear bumper -> trunk/deck -> beltline -> hood -> nose)
    const lowerPts = [[-L * 0.49, bodyBaseY + (isSuper ? 0.03 : 0.06)]];
    const wellPad = isOffroad ? 0.09 : (isSuper ? 0.055 : 0.065);
    appendWheelWell(lowerPts, fWz, wheelR + wellPad, bodyBaseY, wheelR);
    appendWheelWell(lowerPts, rWz, wheelR + wellPad, bodyBaseY, wheelR);

    if (id === 'gt3rs' || id === 'model3p') {
      const is911 = id === 'gt3rs';
      lowerPts.push(
        [L * 0.49, bodyBaseY + 0.07],
        [L * 0.50, beltY - 0.05, L * 0.43, beltY],
        [L * 0.18, beltY + (is911 ? 0.025 : 0.065)],
        [-L * 0.20, beltY + 0.02],
        [-L * 0.41, beltY - 0.02, -L * 0.486, beltY - (is911 ? 0.23 : 0.18)],
        [-L * 0.505, bodyBaseY + 0.09, -L * 0.49, bodyBaseY + 0.06]
      );
    } else if (isSuper) {
      // Low-slung wedge / sculpted mid-engine hypercar haunch
      const noseH = bodyBaseY + lowerH * 0.44;
      const rearH = beltY + (id === 'revuelto' || id === 'koenigsegg_jesko' ? 0.08 : 0.04);
      lowerPts.push(
        [L * 0.49, bodyBaseY + 0.09],
        [L * 0.50, rearH],
        [L * 0.14, beltY + 0.02, -L * 0.14, beltY - 0.03],
        [-L * 0.34, beltY - 0.10, -L * 0.48, noseH],
        [-L * 0.505, noseH * 0.65 + bodyBaseY * 0.35, -L * 0.49, bodyBaseY + 0.03]
      );
    } else if (isCoupe) {
      // Long-hood athletic GT / JDM coupe profile
      const noseH = bodyBaseY + lowerH * 0.62;
      lowerPts.push(
        [L * 0.485, bodyBaseY + 0.08],
        [L * 0.49, beltY + 0.03],
        [L * 0.18, beltY + 0.02],
        [-L * 0.16, beltY],
        [-L * 0.38, beltY - 0.04, -L * 0.485, noseH],
        [-L * 0.50, noseH * 0.62 + bodyBaseY * 0.38, -L * 0.49, bodyBaseY + 0.05]
      );
    } else if (isMpv) {
      // Alphard luxury MPV: tall bold vertical nose + sweeping beltline
      lowerPts.push(
        [L * 0.485, bodyBaseY + 0.08],
        [L * 0.49, beltY + 0.02],
        [-L * 0.28, beltY],
        [-L * 0.45, beltY - 0.05, -L * 0.49, bodyBaseY + lowerH * 0.72],
        [-L * 0.50, bodyBaseY + lowerH * 0.38, -L * 0.49, bodyBaseY + 0.06]
      );
    } else if (isOffroad || id === 'amg_g63') {
      // Rugged 4x4 clamshell hood & muscular flat shoulders
      lowerPts.push(
        [L * 0.48, bodyBaseY + 0.10],
        [L * 0.485, beltY + 0.02],
        [-L * 0.20, beltY + 0.02],
        [-L * 0.46, beltY, -L * 0.49, bodyBaseY + lowerH * 0.78],
        [-L * 0.495, bodyBaseY + lowerH * 0.40, -L * 0.49, bodyBaseY + 0.08]
      );
    } else if (isSuv) {
      // Modern CUV/SUV (Corolla Cross, RAV4, CR-V) with sculpted nose & rising beltline
      lowerPts.push(
        [L * 0.485, bodyBaseY + 0.08],
        [L * 0.49, beltY + 0.04],
        [L * 0.10, beltY + 0.02],
        [-L * 0.22, beltY],
        [-L * 0.42, beltY - 0.04, -L * 0.49, bodyBaseY + lowerH * 0.68],
        [-L * 0.50, bodyBaseY + lowerH * 0.36, -L * 0.49, bodyBaseY + 0.06]
      );
    } else if (isHatch) {
      // 5-door hatchback (Mazda 3 Kodo, Focus ST-Line, Yaris, Civic Type R)
      lowerPts.push(
        [L * 0.48, bodyBaseY + 0.08],
        [L * 0.49, beltY + 0.04],
        [-L * 0.20, beltY],
        [-L * 0.40, beltY - 0.05, -L * 0.49, bodyBaseY + lowerH * 0.64],
        [-L * 0.50, bodyBaseY + lowerH * 0.34, -L * 0.49, bodyBaseY + 0.05]
      );
    } else {
      // Classic 3-box sculpted sedan (Altis, Camry, Taxi, BMW 530i Police, Model 3P)
      lowerPts.push(
        [L * 0.485, bodyBaseY + 0.08],
        [L * 0.495, beltY + 0.02],
        [L * 0.30, beltY + 0.02],
        [-L * 0.20, beltY],
        [-L * 0.40, beltY - 0.05, -L * 0.49, bodyBaseY + lowerH * 0.62],
        [-L * 0.50, bodyBaseY + lowerH * 0.34, -L * 0.49, bodyBaseY + 0.05]
      );
    }

    // Upper greenhouse glass & roof profiles (tailored to every single silhouette!)
    let wsBaseZ, roofFrontZ, roofRearZ, rwBaseZ;
    if (id === 'gt3rs') {
      wsBaseZ = -L * 0.24;
      roofFrontZ = -L * 0.095;
      roofRearZ = L * 0.085;
      rwBaseZ = L * 0.43;
    } else if (id === 'model3p') {
      wsBaseZ = -L * 0.25;
      roofFrontZ = -L * 0.083;
      roofRearZ = L * 0.18;
      rwBaseZ = L * 0.39;
    } else if (isSuper) {
      wsBaseZ = -L * 0.24;
      roofFrontZ = -L * 0.06;
      roofRearZ = L * 0.14;
      rwBaseZ = id === 'gt3rs' ? L * 0.42 : L * 0.34;
    } else if (isCoupe) {
      wsBaseZ = -L * 0.19;
      roofFrontZ = -L * 0.02;
      roofRearZ = L * 0.18;
      rwBaseZ = L * 0.39;
    } else if (isMpv) {
      wsBaseZ = -L * 0.34;
      roofFrontZ = -L * 0.14;
      roofRearZ = L * 0.44;
      rwBaseZ = L * 0.48;
    } else if (isOffroad || id === 'amg_g63') {
      wsBaseZ = -L * 0.18;
      roofFrontZ = -L * 0.08;
      roofRearZ = L * 0.43;
      rwBaseZ = L * 0.47;
    } else if (isSuv) {
      wsBaseZ = -L * 0.22;
      roofFrontZ = -L * 0.06;
      roofRearZ = L * 0.33;
      rwBaseZ = L * 0.46;
    } else if (isHatch) {
      wsBaseZ = -L * 0.22;
      roofFrontZ = -L * 0.04;
      roofRearZ = L * 0.28;
      rwBaseZ = L * 0.45;
    } else {
      // Sedan
      wsBaseZ = -L * 0.21;
      roofFrontZ = -L * 0.05;
      roofRearZ = L * 0.19;
      rwBaseZ = L * 0.36;
    }

    const glassPts = [
      [wsBaseZ, beltY - 0.02],
      [rwBaseZ, beltY - 0.02],
      [roofRearZ + (rwBaseZ - roofRearZ) * 0.32, (beltY + roofY) * 0.54, roofRearZ, roofY - 0.03],
      [(roofFrontZ + roofRearZ) * 0.5, roofY + 0.01, roofFrontZ, roofY - 0.03],
      [wsBaseZ + (roofFrontZ - wsBaseZ) * 0.45, (beltY + roofY) * 0.55, wsBaseZ, beltY - 0.02]
    ];

    const roofPts = [
      [roofFrontZ - 0.04, roofY - 0.05],
      [roofRearZ + 0.04, roofY - 0.05],
      [roofRearZ, roofY + 0.02],
      [(roofFrontZ + roofRearZ) * 0.5, roofY + 0.04, roofFrontZ, roofY + 0.02]
    ];

    return {
      lowerPts,
      glassPts,
      roofPts,
      wsBaseZ,
      roofFrontZ,
      roofRearZ,
      rwBaseZ,
      beltY,
      roofY
    };
  }

  function addBrandGrilleAndFascia(THREE, parent, spec, W, L, bodyBaseY, lowerH, mats) {
    const id = spec.id || '';
    const grY = bodyBaseY + lowerH * 0.52;
    const grZ = -L * 0.494;

    if (id === 'alphard') {
      // Massive Toyota Alphard chrome armor waterfall grille
      addBox(THREE, parent, W * 0.68, lowerH * 0.72, 0.06, mats.matteTrim, 0, grY + 0.03, grZ);
      for (let gx = -3; gx <= 3; gx++) {
        addBox(THREE, parent, 0.045, lowerH * 0.66, 0.07, mats.chrome, gx * 0.14, grY + 0.03, grZ - 0.012);
      }
      for (let gy = -2; gy <= 2; gy++) {
        addBox(THREE, parent, W * 0.66, 0.024, 0.068, mats.chrome, 0, grY + 0.03 + gy * 0.085, grZ - 0.01);
      }
    } else if (id === 'wrangler_392' || id === 'jimny') {
      // Iconic 7-slot Jeep / 5-slot Suzuki vertical grille
      const slots = id === 'wrangler_392' ? 7 : 5;
      addBox(THREE, parent, W * 0.64, lowerH * 0.52, 0.05, id === 'jimny' ? mats.matteTrim : mats.paint, 0, grY + 0.08, grZ);
      for (let s = 0; s < slots; s++) {
        const sx = ((s / (slots - 1)) - 0.5) * (W * 0.44);
        addBox(THREE, parent, 0.046, lowerH * 0.36, 0.065, id === 'jimny' ? mats.accent : mats.matteTrim, sx, grY + 0.08, grZ - 0.012);
      }
    } else if (id === 'tw_police' || id === 'm4comp') {
      // Iconic BMW Twin-Kidney Grille with chrome/gloss surrounds
      const kh = id === 'm4comp' ? lowerH * 0.58 : lowerH * 0.36;
      const kw = id === 'm4comp' ? 0.21 : 0.24;
      for (const sx of [-0.15, 0.15]) {
        addBox(THREE, parent, kw + 0.04, kh + 0.04, 0.05, mats.chrome, sx, grY + 0.04, grZ + 0.004);
        addBox(THREE, parent, kw, kh, 0.06, mats.matteTrim, sx, grY + 0.04, grZ - 0.008);
      }
    } else if (id === 'amg_g63' || id === 'amg_gt_bs') {
      // Mercedes-AMG Panamericana vertical-slat chrome grille
      addBox(THREE, parent, W * 0.54, lowerH * 0.42, 0.05, mats.matteTrim, 0, grY + 0.02, grZ);
      for (let gx = -4; gx <= 4; gx++) {
        addBox(THREE, parent, 0.022, lowerH * 0.38, 0.06, mats.chrome, gx * 0.08, grY + 0.02, grZ - 0.01);
      }
    } else if (id === 'chiron') {
      // Bugatti iconic horseshoe grille
      const hs = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.026, 8, 18, Math.PI * 1.45), mats.chrome);
      hs.rotation.z = -Math.PI * 0.22;
      hs.position.set(0, grY - 0.04, grZ - 0.01);
      parent.add(hs);
      addBox(THREE, parent, 0.30, 0.28, 0.05, mats.matteTrim, 0, grY - 0.04, grZ);
    } else if (id === 'mazda3') {
      // Mazda Kodo pentagonal shield grille + chrome signature wing
      addBox(THREE, parent, W * 0.52, lowerH * 0.46, 0.05, mats.matteTrim, 0, grY - 0.02, grZ);
      addBox(THREE, parent, W * 0.62, 0.032, 0.06, mats.chrome, 0, grY - lowerH * 0.22, grZ - 0.01);
    } else if (id === 'focus_stline') {
      // Ford hexagonal honeycomb grille
      addBox(THREE, parent, W * 0.56, lowerH * 0.42, 0.05, mats.matteTrim, 0, grY, grZ);
      addBox(THREE, parent, W * 0.60, 0.028, 0.06, mats.accent, 0, grY + lowerH * 0.20, grZ - 0.01);
    } else if (id === 'audi_r8_v10') {
      // Audi hexagonal Singleframe grille
      addBox(THREE, parent, W * 0.58, lowerH * 0.46, 0.05, mats.matteTrim, 0, grY - 0.04, grZ);
      addBox(THREE, parent, W * 0.60, 0.024, 0.055, mats.chrome, 0, grY + lowerH * 0.18, grZ - 0.008);
    } else if (id === 'defender_110') {
      // Land Rover horizontal 3-bar expedition grille
      addBox(THREE, parent, W * 0.56, lowerH * 0.36, 0.05, mats.matteTrim, 0, grY + 0.08, grZ);
      for (const gy of [-0.07, 0, 0.07]) {
        addBox(THREE, parent, W * 0.52, 0.028, 0.06, mats.chrome, 0, grY + 0.08 + gy, grZ - 0.01);
      }
    } else if (id === 'model3p' || id === 'taycan_turbo_gt') {
      // Clean aerodynamic EV nose with lower cooling intake only
      addBox(THREE, parent, W * 0.48, lowerH * 0.20, 0.05, mats.matteTrim, 0, bodyBaseY + 0.14, grZ);
    } else if (spec.brand === 'Toyota') {
      // Toyota trapezoidal wide lower grille + slim upper bar
      addBox(THREE, parent, W * 0.64, lowerH * 0.44, 0.05, mats.matteTrim, 0, grY - 0.06, grZ);
      addBox(THREE, parent, W * 0.56, 0.032, 0.06, mats.chrome, 0, grY + lowerH * 0.18, grZ - 0.008);
    } else {
      // Sporty wide intake grille
      addBox(THREE, parent, W * 0.58, lowerH * 0.36, 0.05, mats.matteTrim, 0, grY - 0.04, grZ);
    }
  }

  function buildPassengerOrOffroadCarMesh(THREE, spec, mats, plateCfg) {
    const g = new THREE.Group();
    const suspensionBody = new THREE.Group();
    g.add(suspensionBody);

    const id = spec.id || '';
    const L = spec.length || 4.6;
    const W = spec.width || 1.82;
    const H = spec.height || 1.46;
    const style = spec.style || 'sedan';
    const isOffroad = !!spec.offroad;
    const isSuv = style === 'suv' || style === 'offroad_suv' || style === 'mpv';
    const isSport = style === 'supercar' || style === 'hypercar' || style === 'coupe';
    const isSuper = style === 'supercar' || style === 'hypercar';

    const wheelR = isOffroad ? 0.43 : (style === 'suv' || style === 'mpv' ? 0.39 : (isSuper ? 0.35 : 0.33));
    const tireW = isOffroad ? 0.29 : (isSuper ? 0.30 : 0.24);
    const bodyBaseY = wheelR * (isOffroad ? 0.92 : (isSuper ? 0.56 : 0.68));
    const lowerH = isSuv ? H * 0.44 : (isSuper ? H * 0.46 : H * 0.42);

    const fWz = spec.frontOverhang ? spec.frontOverhang - L * 0.5 : -(spec.wheelbase || L * 0.60) * 0.5;
    const rWz = fWz + (spec.wheelbase || L * 0.60);
    const frontTrack = spec.frontTrack || W * 0.94;
    const rearTrack = spec.rearTrack || W * 0.94;
    const wheelPositions = [
      [-frontTrack * 0.5, wheelR, fWz, true],
      [frontTrack * 0.5, wheelR, fWz, true],
      [-rearTrack * 0.5, wheelR, rWz, false],
      [rearTrack * 0.5, wheelR, rWz, false]
    ];
    const wheelPivots = [];
    const wheelSpinners = [];
    for (const [wx, wy, wz, isFront] of wheelPositions) {
      const wObj = buildDetailedWheel(THREE, {
        wx, wy, wz, wheelR, tireW, isOffroad, isScooter: false, isBus: false, isSport, mats
      });
      g.add(wObj.pivot);
      wheelSpinners.push(wObj.spinner);
      if (isFront) wheelPivots.push(wObj.pivot);
    }

    // Smooth contoured Torus wheel-arch flares
    addWheelArches(THREE, suspensionBody, wheelPositions, wheelR, tireW, W, isOffroad ? mats.matteTrim : mats.accent, isOffroad);

    // Dark matte inner underbody chassis & wheelhouse tub (prevents see-through wheel wells)
    addBox(THREE, suspensionBody, W * 0.68, lowerH * 0.72, L * 0.90, mats.matteTrim, 0, bodyBaseY + lowerH * 0.36, 0);

    // Compute exact 1:1 beveled ExtrudeGeometry side profiles
    const prof = computeBodyProfiles(spec, L, H, bodyBaseY, lowerH, wheelR, fWz, rWz);

    // 1. Sculpted 1:1 Lower Bodywork (ExtrudeGeometry with clearcoat bevels & carved wheel wells!)
    const bodyTaper = isOffroad ? [L, 0.03, 0.025] : [L, isSport ? 0.15 : 0.12, isSuv ? 0.06 : 0.10];
    const bodyMesh = addSideProfile(THREE, suspensionBody, prof.lowerPts, W, mats.paint, {
      bevelThickness: isOffroad ? 0.065 : (isSuper ? 0.095 : 0.08),
      bevelSize: isOffroad ? 0.045 : 0.055,
      bevelSegments: 3,
      bodyTaper,
    });
    bodyMesh.name = 'Sculpted_Body';

    // Side rocker skirts / SUV cladding / Off-road rock sliders
    for (const sx of [-1, 1]) {
      addBox(THREE, suspensionBody, 0.075, isSuv ? 0.13 : 0.07, L * 0.46, isSport ? mats.carbon : mats.matteTrim, sx * (W * 0.475), bodyBaseY + 0.045, 0);
    }

    // Front aero splitter & rich sculpted dark lower rear bumper / diffuser valence
    const zRearFace = L * 0.50 + 0.036;
    addBox(THREE, suspensionBody, W * (0.97 - bodyTaper[1]), 0.06, isSuper ? 0.36 : 0.26, isSport ? mats.carbon : mats.accent, 0, bodyBaseY + 0.03, -L * 0.485);
    addBox(THREE, suspensionBody, W * (0.97 - bodyTaper[2]), isSuper ? 0.22 : 0.18, 0.14, isSport ? mats.carbon : mats.matteTrim, 0, bodyBaseY + (isSuper ? 0.11 : 0.09), zRearFace - 0.02);
    // Diffuser vertical aero strakes (on sport/supercars & sedans)
    for (const fx of (isSport ? [-0.34, -0.17, 0, 0.17, 0.34] : [-0.28, 0, 0.28])) {
      addBox(THREE, suspensionBody, 0.024, isSuper ? 0.18 : 0.12, 0.14, mats.matteTrim, fx * W, bodyBaseY + (isSuper ? 0.09 : 0.07), zRearFace + 0.015);
    }
    // Lower rear bumper red safety reflectors + corner brake cooling vents
    for (const sx of [-1, 1]) {
      addBox(THREE, suspensionBody, 0.18, 0.032, 0.04, mats.redStripe, sx * (W * 0.38), bodyBaseY + 0.22, zRearFace + 0.008);
      if (isSport) {
        addBox(THREE, suspensionBody, 0.16, 0.14, 0.05, mats.matteTrim, sx * (W * 0.38), bodyBaseY + lowerH * 0.42, zRearFace + 0.004);
      }
    }
    // Recessed dark rear license-plate cove + metallic trunk lip trim garnish
    addBox(THREE, suspensionBody, 0.56, 0.24, 0.045, mats.matteTrim, 0, bodyBaseY + lowerH * 0.42, zRearFace + 0.002);
    addBox(THREE, suspensionBody, W * 0.54, 0.026, 0.04, isSport ? mats.carbon : mats.chrome, 0, bodyBaseY + lowerH * 0.58, zRearFace + 0.008);
    // Subtle sculpted trunk ducktail lip crease on sedans (breaks up flat rear slab!)
    if (style === 'sedan') {
      addBox(THREE, suspensionBody, W * 0.88, 0.042, 0.10, mats.accent, 0, prof.beltY + 0.03, L * 0.47, 0.18);
    }

    // 2. Sculpted Greenhouse Glass Core (ExtrudeGeometry with authentic tumblehome taper!)
    const cabinW = W * (isSuv ? 0.86 : (isSuper ? 0.76 : 0.80));
    addSideProfile(THREE, suspensionBody, prof.glassPts, cabinW, mats.glass, {
      bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 2
    });

    // 3. Sculpted Painted Roof Cap (ExtrudeGeometry)
    const roofMat = (id === 'nsx_na2' || id === 'model3p' || id === 'taycan_turbo_gt') ? mats.accent : mats.paint;
    addSideProfile(THREE, suspensionBody, prof.roofPts, cabinW * 0.94, roofMat, {
      bevelThickness: 0.05, bevelSize: 0.03, bevelSegments: 2
    });

    // Structural flush A / B / C (and D) pillars matched to exact windshield & rear window slope
    // Note: rotating a vertical box around +X maps +Y -> +Z*sin(rx), so A-pillar uses +aAngle and C-pillar uses -cAngle.
    const cabinH = Math.max(0.34, prof.roofY - prof.beltY);
    const aLen = Math.hypot(prof.roofFrontZ - prof.wsBaseZ, cabinH);
    const aAngle = Math.atan2(prof.roofFrontZ - prof.wsBaseZ, cabinH);
    const cLen = Math.hypot(prof.rwBaseZ - prof.roofRearZ, cabinH);
    const cAngle = Math.atan2(prof.rwBaseZ - prof.roofRearZ, cabinH);
    const cabinMidZ = (prof.roofFrontZ + prof.roofRearZ) * 0.5;
    const cabinL = prof.rwBaseZ - prof.wsBaseZ;

    for (const sx of [-1, 1]) {
      const px = sx * (cabinW * 0.475);
      const py = prof.beltY + cabinH * 0.48;
      // A-pillar (leans backward toward +Z as Y increases -> +aAngle)
      addBox(THREE, suspensionBody, 0.05, aLen, 0.065, mats.matteTrim, px, py, (prof.wsBaseZ + prof.roofFrontZ) * 0.5, aAngle);
      // B-pillar
      addBox(THREE, suspensionBody, 0.05, cabinH * 0.94, 0.08, mats.matteTrim, px, py, cabinMidZ - 0.06);
      // C-pillar (leans forward toward -Z as Y increases -> -cAngle)
      addBox(THREE, suspensionBody, 0.06, cLen, 0.10, mats.paint, px, py, (prof.roofRearZ + prof.rwBaseZ) * 0.5, -cAngle);
      if (isSuv) {
        addBox(THREE, suspensionBody, 0.055, cabinH * 0.92, 0.08, mats.matteTrim, px, py, prof.roofRearZ - 0.35);
      }
    }

    // Door handles
    const isTwoDoor = isSport || id === 'jimny';
    addDoorHandles(THREE, suspensionBody, W * 0.97, prof.beltY, cabinMidZ - 0.14, cabinMidZ + 0.58, id === 'alphard' ? mats.chrome : mats.accent, isTwoDoor);

    // 4. Visible Cockpit Interior (Dashboard, Infotainment, LHD Steering Wheel, Bucket/Bench Seats)
    addCockpitInterior(THREE, suspensionBody, {
      cabinW: cabinW * 0.94,
      floorY: bodyBaseY + lowerH * 0.34,
      cabinH,
      dashZ: prof.wsBaseZ + 0.24,
      seatZ: cabinMidZ - 0.06,
      rearSeatZ: isSuper ? null : (cabinMidZ + 0.58),
      isBus: false,
      isTwoSeater: isSuper
    }, mats);

    // 5. Brand-Specific Front Grille & Fascia
    addBrandGrilleAndFascia(THREE, suspensionBody, spec, W, L, bodyBaseY, lowerH, mats);

    // 6. Recessed Multi-Element LED Headlights & Taillights
    const headStyle = (id === 'jimny' || id === 'wrangler_392' || id === 'amg_g63' || id === 'gt3rs')
      ? (id === 'gt3rs' ? '911_lens' : 'round')
      : ((id === 'revuelto' || id === 'huracan_sto') ? 'y_blade' : 'default');
    const headY = isSuper ? bodyBaseY + lowerH * 0.56 : bodyBaseY + lowerH * 0.68;
    addHeadlightPair(THREE, suspensionBody, W * 0.34, headY, -L * 0.492, W * 0.22, 0.115, mats, headStyle);

    const tailMode = id === 'gt3rs' ? '911_strip' : (id === 'gtr_r35' || id === 'skyline_r34')
      ? 'quad_round'
      : (((isSport && id !== 'ferrari_f40') || id === 'alphard' || id === 'taycan_turbo_gt') ? 'full_bar' : false);
    addTaillightPair(THREE, suspensionBody, W * 0.33, bodyBaseY + lowerH * 0.72, zRearFace, W * 0.30, 0.145, mats, tailMode);

    // 7. Side Wing Mirrors
    addSideMirrors(THREE, suspensionBody, W * 0.47, prof.beltY + 0.08, prof.wsBaseZ + 0.24, mats.paint, mats.matteTrim, false);

    // 8. Brand & Model-Specific 1:1 Sculptural Signatures
    // Bugatti Chiron iconic chrome C-line side arch
    if (id === 'chiron') {
      for (const sx of [-1, 1]) {
        const cLine = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 8, 20, Math.PI * 1.15), mats.chrome);
        cLine.rotation.y = Math.PI / 2;
        cLine.rotation.x = Math.PI * 0.45;
        cLine.position.set(sx * (W * 0.485), prof.beltY + 0.02, 0.05);
        suspensionBody.add(cLine);
      }
    }

    // Audi R8 contrasting carbon vertical sideblades
    if (id === 'audi_r8_v10') {
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.05, lowerH * 0.92 + cabinH * 0.6, 0.36, mats.carbon, sx * (W * 0.475), prof.beltY + 0.06, L * 0.12);
      }
    }

    // Land Rover Defender 110 iconic alpine skylight roof windows
    if (id === 'defender_110') {
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.06, 0.09, 0.56, mats.glass, sx * (cabinW * 0.44), prof.roofY - 0.04, L * 0.24, 0, 0, sx * 0.45);
      }
    }

    // Mercedes-AMG G63 iconic hood turn-signal pods, side-exit dual exhausts & rear hard spare cover
    if (id === 'amg_g63') {
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.06, 0.06, 0.14, mats.amber, sx * (W * 0.40), prof.beltY + 0.06, -L * 0.36);
        for (const ez of [0.10, 0.26]) {
          const sideTip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 8), mats.chrome);
          sideTip.rotation.z = Math.PI / 2;
          sideTip.position.set(sx * (W * 0.50), bodyBaseY + 0.04, ez);
          suspensionBody.add(sideTip);
        }
      }
      const spareCover = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.22, 20), mats.accent);
      spareCover.rotation.x = Math.PI / 2;
      spareCover.position.set(0, bodyBaseY + lowerH * 0.68, L * 0.51);
      suspensionBody.add(spareCover);
      const spareRing = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.025, 8, 20), mats.chrome);
      spareRing.position.set(0, bodyBaseY + lowerH * 0.68, L * 0.52);
      suspensionBody.add(spareRing);
    }

    // Supercar mid-engine side intakes, louvered engine decklid, rear wings & exhausts
    if (isSuper) {
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.10, lowerH * 0.54, L * 0.26, mats.carbon, sx * (W * 0.48), bodyBaseY + lowerH * 0.55, L * 0.08);
      }
      addBox(THREE, suspensionBody, cabinW * 0.72, 0.06, L * 0.24, mats.carbon, 0, prof.beltY + 0.04, L * 0.28, -0.14);
      // Huracan STO roof scoop
      if (id === 'huracan_sto') {
        addBox(THREE, suspensionBody, 0.24, 0.12, 0.52, mats.carbon, 0, prof.roofY + 0.06, L * 0.06);
      }
    }

    // Aerodynamic Rear Wings (Swan-Neck GT, F40 Integrated, Lip/GT Spoilers)
    const hasWing = isSport || id === 'civic_typer' || id === 'focus_stline';
    if (hasWing) {
      const isSwan = spec.wingType === 'swan_neck' || id === 'gt3rs' || id === 'civic_typer' || id === 'koenigsegg_jesko';
      const isF40 = spec.wingType === 'f40' || id === 'ferrari_f40';
      const wingH = id === 'gt3rs' ? prof.roofY - prof.beltY + 0.075 : (isF40 ? 0.42 : (isSwan ? 0.34 : (id === 'focus_stline' ? 0.10 : 0.16)));
      const wingW = isF40 ? W * 0.96 : W * 0.88;
      const wingMat = isF40 ? mats.paint : mats.carbon;
      const wingZ = id === 'focus_stline' ? L * 0.42 : L * 0.45;
      const wingBaseY = id === 'focus_stline' ? prof.roofY - 0.02 : prof.beltY + 0.02;

      addBox(THREE, suspensionBody, wingW, 0.045, isSwan ? 0.30 : 0.22, wingMat, 0, wingBaseY + wingH, wingZ, 0.08);
      // Wing endplates
      if (isSwan || isF40) {
        for (const sx of [-1, 1]) {
          addBox(THREE, suspensionBody, 0.03, isF40 ? wingH : 0.20, 0.34, wingMat, sx * wingW * 0.50, wingBaseY + (isF40 ? wingH * 0.5 : wingH), wingZ);
        }
      }
      // Swan-neck or vertical pylons
      if (!isF40 && id !== 'focus_stline') {
        for (const sx of [-0.28, 0.28]) {
          addBox(THREE, suspensionBody, 0.045, wingH, 0.14, mats.matteTrim, sx * W * 0.5, wingBaseY + wingH * 0.5, wingZ - 0.02, isSwan ? -0.18 : 0);
        }
      }
    }

    // Authentic Exhaust Configurations (clearly visible past rear diffuser with dark inner bore!)
    const addExhaustTip = (ex, ey, rad) => {
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.16, 12), mats.chrome);
      outer.rotation.x = Math.PI / 2;
      outer.position.set(ex, ey, zRearFace + 0.025);
      suspensionBody.add(outer);
      const bore = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.72, rad * 0.72, 0.04, 10), mats.matteTrim);
      bore.rotation.x = Math.PI / 2;
      bore.position.set(ex, ey, zRearFace + 0.095);
      suspensionBody.add(bore);
    };
    if (!spec.ev && !isOffroad && id !== 'amg_g63') {
      if (id === 'pagani_utopia') {
        for (const [ex, ey] of [[-0.06, 0.06], [0.06, 0.06], [-0.06, -0.06], [0.06, -0.06]]) {
          addExhaustTip(ex, bodyBaseY + 0.28 + ey, 0.040);
        }
      } else if (id === 'lexus_lfa' || id === 'ferrari_f40' || id === 'civic_typer') {
        for (const ex of [-0.09, 0, 0.09]) {
          addExhaustTip(ex, bodyBaseY + 0.14, 0.042);
        }
      } else if (id === 'gt3rs') {
        for (const ex of [-0.09, 0.09]) {
          addExhaustTip(ex, bodyBaseY + 0.13, 0.048);
        }
      } else if (isSport || id === 'focus_stline') {
        for (const ex of [-W * 0.25, -W * 0.16, W * 0.16, W * 0.25]) {
          addExhaustTip(ex, bodyBaseY + 0.12, 0.044);
        }
      } else {
        for (const ex of [-W * 0.28, W * 0.28]) {
          addExhaustTip(ex, bodyBaseY + 0.12, 0.042);
        }
      }
    }

    // Roof rails on normal Taiwan SUVs (Corolla Cross, RAV4, CR-V)
    if (style === 'suv' && !isOffroad && id !== 'amg_g63') {
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.045, 0.055, cabinL * 0.68, mats.chrome, sx * cabinW * 0.40, prof.roofY + 0.045, cabinMidZ);
      }
    }

    // Special Taiwan Taxi Roof Dome ("TAXI") + Side Rub Strips
    if (id === 'tw_taxi' || spec.special === 'taxi') {
      const taxiTex = createTaxiSignTexture(THREE);
      const domeMat = taxiTex
        ? new THREE.MeshStandardMaterial({ map: taxiTex, emissiveMap: taxiTex, emissive: 0xfef08a, emissiveIntensity: 1.6, roughness: 0.18 })
        : new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 1.8 });
      const domePts = [[-0.10, 0], [0.10, 0], [0.07, 0.15], [-0.07, 0.15]];
      addSideProfile(THREE, suspensionBody, domePts, 0.46, domeMat, {
        bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 2, y: prof.roofY + 0.02, z: cabinMidZ - 0.10
      });
      for (const sx of [-1, 1]) {
        addBox(THREE, suspensionBody, 0.024, 0.055, L * 0.60, mats.matteTrim, sx * (W * 0.488), bodyBaseY + lowerH * 0.56, 0);
      }
    }

    // Special Taiwan Highway Police ("國道紅斑馬") livery & strobe bar
    let policeLights = null;
    if (id === 'tw_police' || spec.special === 'police') {
      policeLights = addPoliceEquipment(THREE, suspensionBody, W, L, prof.roofY, cabinMidZ, bodyBaseY, lowerH, mats);
    }

    // Hardcore Central Mountain Range 4x4 off-road equipment (snorkel, roof rack, tow hooks, spare)
    if (isOffroad) {
      addOffroadEquipment(THREE, suspensionBody, spec, W, L, prof.roofY, cabinMidZ, cabinW, cabinL, wheelR, bodyBaseY, lowerH, mats);
    }

    // Taiwan License Plates (front & rear — seated cleanly inside recessed rear cove)
    addLicensePlate(THREE, suspensionBody, plateCfg, 0, bodyBaseY + 0.18, -L * 0.50 - 0.04, Math.PI, 0.95);
    addLicensePlate(THREE, suspensionBody, plateCfg, 0, bodyBaseY + lowerH * 0.42, zRearFace + 0.028, 0, 0.95);

    const beam = addSpotBeam(THREE, suspensionBody, headY, -L * 0.49);

    g.userData = {
      wheelPivots,
      wheelSpinners,
      beam,
      tailMat: mats.tail,
      policeLights,
      suspensionBody
    };
    return g;
  }

  // Dedicated 1:1 Blender PBR GLB Models for All 44 SKYBOUND Vehicles (`blender-pipeline/build_all_vehicles_glb.py`)
  const BLENDER_44_VEHICLE_IDS = new Set([
    'altis', 'civic_typer', 'supra', 'model3p', 'm4comp', 'amg_g63', 'gtr_r35', 'gt3rs',
    'mclaren750s', 'sf90', 'revuelto', 'chiron', 'rx7_fd', 'nsx_na2', 'skyline_r34', 'lexus_lfa',
    'aston_vantage', 'audi_r8_v10', 'corvette_z06', 'amg_gt_bs', 'ferrari_f40', 'ferrari_296',
    'huracan_sto', 'taycan_turbo_gt', 'pagani_utopia', 'koenigsegg_jesko',
    'corolla_cross', 'rav4', 'camry', 'yaris', 'crv', 'mazda3', 'focus_stline', 'alphard',
    'tw_taxi', 'tw_police', 'veryca', 'delica_4x4', 'taipei_bus', 'gogoro_moto',
    'jimny', 'wrangler_392', 'defender_110', 'ranger_raptor'
  ]);

  // Fallback Multi-Class Open-Source PBR GLB Vehicle Resource Pack
  const GLB_VEHICLE_PACK = {
    ferrari: { path: 'models/vehicles/ferrari.glb', rotY: 0, tint: /body|paint/i, tail: /taillight/i, wheel: /wheel/i },
    hypercar: { path: 'models/vehicles/hypercar.glb', rotY: Math.PI, tint: /paint/i, tail: /light_red/i, wheel: /_wheel_/i },
    streamliner: { path: 'models/vehicles/streamliner.glb', rotY: Math.PI, tint: /liquidgraphite|paint/i, tail: /brightring|light_red/i, wheel: /_wheel_/i },
    endurance: { path: 'models/vehicles/endurance.glb', rotY: Math.PI, tint: /paint/i, tail: /light_red/i, wheel: /_wheel_/i },
    wedge: { path: 'models/vehicles/wedge.glb', rotY: Math.PI, tint: /paint/i, tail: /light_red/i, wheel: /_wheel_/i },
    rally: { path: 'models/vehicles/rally.glb', rotY: Math.PI, tint: /paint/i, tail: /light_red/i, wheel: /_wheel_/i },
    coupe: { path: 'models/vehicles/coupe_fogareiro.glb', rotY: Math.PI, tint: /carroceria/i, tail: /lanterna/i, wheel: /^roda_/i },
    sedan: { path: 'models/vehicles/sedan_candeia.glb', rotY: Math.PI, tint: /carroceria/i, tail: /lanterna/i, wheel: /^roda_/i },
    hatch: { path: 'models/vehicles/hatch_rojao.glb', rotY: Math.PI, tint: /carroceria/i, tail: /lanterna/i, wheel: /^roda_/i },
    suv: { path: 'models/vehicles/suv_pamonha.glb', rotY: Math.PI, tint: /carroceria/i, tail: /lanterna/i, wheel: /^roda_/i },
    mpv: { path: 'models/vehicles/mpv_vereda.glb', rotY: Math.PI, tint: /carroceria/i, tail: /lanterna/i, wheel: /^roda_/i },
    pickup: { path: 'models/vehicles/pickup_tabuleiro.glb', rotY: Math.PI, tint: /carroceria/i, tail: /lanterna/i, wheel: /^roda_/i },
    van: { path: 'models/vehicles/van_chuvarada.glb', rotY: Math.PI, tint: /carroceria/i, tail: /lanterna/i, wheel: /^roda_/i },
    moto: { path: 'models/vehicles/motorcycle.glb', rotY: Math.PI, tint: null, tail: null, wheel: /^wheel-/i }
  };
  const VEHICLE_TO_GLB_KEY = {
    ferrari_296: 'ferrari', sf90: 'ferrari',
    revuelto: 'hypercar', chiron: 'hypercar', pagani_utopia: 'hypercar', koenigsegg_jesko: 'hypercar', mclaren750s: 'hypercar', corvette_z06: 'hypercar',
    taycan_turbo_gt: 'streamliner',
    amg_gt_bs: 'endurance', audi_r8_v10: 'endurance', huracan_sto: 'endurance', lexus_lfa: 'endurance',
    ferrari_f40: 'wedge', nsx_na2: 'wedge', rx7_fd: 'wedge',
    ranger_raptor: 'rally', defender_110: 'rally', wrangler_392: 'rally', amg_g63: 'rally',
    supra: 'coupe', m4comp: 'coupe', gtr_r35: 'coupe', skyline_r34: 'coupe', aston_vantage: 'coupe',
    altis: 'sedan', camry: 'sedan', tw_taxi: 'sedan', tw_police: 'sedan',
    civic_typer: 'hatch', mazda3: 'hatch', focus_stline: 'hatch', yaris: 'hatch',
    corolla_cross: 'suv', rav4: 'suv', crv: 'suv', jimny: 'suv',
    alphard: 'mpv',
    veryca: 'pickup',
    delica_4x4: 'van',
    gogoro_moto: 'moto'
  };
  const glbPackPromises = new Map();
  let sharedDracoLoader = null;
  function loadGlbPackTemplate(T, packKey, overridePath) {
    const cfg = overridePath ? { path: overridePath } : GLB_VEHICLE_PACK[packKey];
    if (!cfg || typeof window === 'undefined' || !T || typeof T.GLTFLoader !== 'function') return null;
    if (glbPackPromises.has(packKey)) return glbPackPromises.get(packKey);
    const p = new Promise((resolve) => {
      try {
        const loader = new T.GLTFLoader();
        if (typeof T.DRACOLoader === 'function') {
          if (!sharedDracoLoader) {
            sharedDracoLoader = new T.DRACOLoader();
            sharedDracoLoader.setDecoderPath('draco/');
          }
          loader.setDRACOLoader(sharedDracoLoader);
        }
        loader.load(
          overridePath ? cfg.path + "?wheel=4" : cfg.path,
          (gltf) => resolve(gltf && gltf.scene ? gltf.scene : null),
          undefined,
          () => resolve(null)
        );
      } catch (_) {
        resolve(null);
      }
    });
    glbPackPromises.set(packKey, p);
    p.then(template=>{
      if(!template && glbPackPromises.get(packKey)===p)glbPackPromises.delete(packKey);
      // Evict template references only. Active clones still share the geometry.
      while(glbPackPromises.size>8)glbPackPromises.delete(glbPackPromises.keys().next().value);
    });
    return p;
  }

  function attachGlbSupercarUpgrade(T, group, safeSpec) {
    const isDedicatedBlender = !!(safeSpec && BLENDER_44_VEHICLE_IDS.has(safeSpec.id));
    const packKey = isDedicatedBlender ? ('blender_' + safeSpec.id) : VEHICLE_TO_GLB_KEY[safeSpec.id];
    const cfg = isDedicatedBlender
      ? {
          path: 'models/vehicles/' + safeSpec.id + '.glb',
          rotY: 0,
          tint: /body_paint|body|paint/i,
          tail: /taillight/i,
          wheel: /^wheel_(fl|fr|rl|rr|f|r)$/i,
          isDedicatedBlender: true
        }
      : (packKey ? GLB_VEHICLE_PACK[packKey] : null);
    if (!cfg) return;
    const p = loadGlbPackTemplate(T, packKey, isDedicatedBlender ? cfg.path : null);
    if (!p) return;
    p.then((template) => {
      if (!template || !group || group.userData?.retiredStudioCar) return;
      try {
        const model = template.clone(true);
        const liveHex = (group.userData && group.userData.livePaintColor) || safeSpec.color || 0xd50000;
        const targetColor = new T.Color(liveHex);
        const accentColor = new T.Color(safeSpec.accent || 0x181c22);
        const glbWheels = [];
        const glbTailMats = [];
        const glbPaintMats = [];
        const glbPoliceMats = {};
        const clonedMatMap = new Map();
        const flipWheels = Math.abs(cfg.rotY || 0) > 1.0;

        model.traverse((obj) => {
          if (!obj) return;
          const nm = String(obj.name || '').toLowerCase();
          const mat0Name = obj.material ? String(obj.material.name || '').toLowerCase() : '';
          if (nm.includes('sombra') || mat0Name.includes('sombra')) {
            obj.visible = false;
            return;
          }
          if (cfg.wheel && cfg.wheel.test(nm) && !nm.includes('disc') && !nm.includes('brake') && !nm.includes('axle')) {
            if (!obj.userData) obj.userData = {};
            if (flipWheels) obj.userData.spinFlip = true;
            glbWheels.push(obj);
          }
          if (obj.isMesh && obj.material) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            const applyClone = (srcMat) => {
              if (!srcMat) return srcMat;
              if (clonedMatMap.has(srcMat)) return clonedMatMap.get(srcMat);
              const mat = srcMat.clone();
              clonedMatMap.set(srcMat, mat);
              const mName = String(mat.name || '').toLowerCase();
              if (cfg.tint && cfg.tint.test(mName) && !mName.includes('accent') && !mName.includes('stripe')) {
                mat.color.copy(targetColor);
                const finish = bodyPaintFinish(safeSpec);
                for (const [key, value] of Object.entries(finish)) {
                  if (key in mat) mat[key] = value;
                }
                glbPaintMats.push(mat);
              } else if (mName.includes('police_red')) {
                glbPoliceMats.redMat = mat;
              } else if (mName.includes('police_blue')) {
                glbPoliceMats.blueMat = mat;
              } else if (mName.includes('trim') || mName.includes('carbon') || mName.includes('body_accent')) {
                if (!mName.includes('chrome')) mat.color.copy(accentColor);
              } else if ((mName.includes('glass') || mName.includes('vidro')) && !(cfg.tail && cfg.tail.test(mName))) {
                mat.transparent = true;
                mat.opacity = 0.68;
                mat.roughness = 0.05;
                if ('envMapIntensity' in mat) mat.envMapIntensity = 1.85;
              } else if (cfg.tail && cfg.tail.test(mName)) {
                if (mat.emissive) mat.emissive.setHex(0xff1424);
                mat.emissiveIntensity = 1.25;
                glbTailMats.push(mat);
              } else if (mName.includes('farol') || mName.includes('light_white') || mName.includes('headlight')) {
                if (mat.emissive) mat.emissive.setHex(0xfff6dc);
                mat.emissiveIntensity = 1.4;
                if (safeSpec.id === 'tw_police' && !glbPoliceMats.centerMat) glbPoliceMats.centerMat = mat;
              }
              return mat;
            };
            obj.material = Array.isArray(obj.material) ? obj.material.map(applyClone) : applyClone(obj.material);
          }
        });

        // GLB wheels are axle-local. Keep brakes on the steering knuckle
        // instead of rolling them with the tyre, even for a single front wheel.
        if (cfg.isDedicatedBlender && glbWheels.length) {
          const pivots = [];
          for (const wheel of glbWheels) {
            if (!/^wheel_f[lr]?$/i.test(wheel.name)) continue;
            const pivot = new T.Group();
            pivot.name = 'Steer_' + wheel.name;
            pivot.position.copy(wheel.position);
            wheel.parent.add(pivot);
            pivot.attach(wheel);
            for (const suffix of ['_BrakeDisc','_BrakeCaliper']) {
              const brake = model.getObjectByName(wheel.name + suffix);
              if (brake) pivot.attach(brake);
            }
            pivots.push(pivot);
          }
          group.userData.wheelPivots = pivots;
          const size = new T.Box3().setFromObject(glbWheels[0]).getSize(new T.Vector3());
          if (size.y > .2 && size.y < 2) group.userData.tyreRadius = size.y / 2;
        }
        const rotHolder = new T.Group();
        model.rotation.y = cfg.rotY || 0;
        rotHolder.add(model);
        rotHolder.updateMatrixWorld(true);

        const box = new T.Box3().setFromObject(rotHolder);
        const sz = new T.Vector3();
        box.getSize(sz);
        if (!cfg.isDedicatedBlender && sz.x > 0.3 && sz.y > 0.3 && sz.z > 0.3) {
          const sZ = (safeSpec.length || sz.z) / sz.z;
          const clampAsp = (sTarget) => Math.max(sZ * 0.84, Math.min(sZ * 1.16, sTarget));
          rotHolder.scale.set(
            clampAsp((safeSpec.width || sz.x) / sz.x),
            clampAsp((safeSpec.height || sz.y) / sz.y),
            sZ
          );
          rotHolder.updateMatrixWorld(true);
        }
        const box2 = new T.Box3().setFromObject(rotHolder);
        const center2 = new T.Vector3();
        box2.getCenter(center2);
        rotHolder.position.y -= box2.min.y;
        rotHolder.position.x -= center2.x;
        rotHolder.position.z -= center2.z;

        for (const ch of group.children) {
          if (ch && ch !== group.userData?.beam && ch !== group.userData?.beam?.target && ch !== group.userData?.contactShadow) {
            ch.visible = false;
          }
        }
        const wrap = new T.Group();
        wrap.name = 'GLB_Vehicle_' + (safeSpec.id || 'car');
        wrap.add(rotHolder);

        const roofBox = new T.Box3().setFromObject(rotHolder);
        const roofTopY = roofBox.max.y;
        const bodyW = safeSpec.width || 1.85;
        if (safeSpec.id === 'tw_police') {
          if (cfg.isDedicatedBlender && glbPoliceMats.redMat && glbPoliceMats.blueMat) {
            group.userData.policeLights = {
              redMat: glbPoliceMats.redMat,
              blueMat: glbPoliceMats.blueMat,
              centerMat: glbPoliceMats.centerMat || glbPoliceMats.redMat
            };
          } else {
            const redMat = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1744, emissiveIntensity: 3.2, roughness: 0.12 });
            const blueMat = new T.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 0.6, roughness: 0.12 });
            const centerMat = new T.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.12 });
            const baseMat = new T.MeshStandardMaterial({ color: 0x181b20, roughness: 0.5 });
            addBox(T, wrap, bodyW * 0.60, 0.032, 0.22, baseMat, 0, roofTopY + 0.015, 0.08);
            addBox(T, wrap, bodyW * 0.24, 0.085, 0.20, redMat, -bodyW * 0.19, roofTopY + 0.06, 0.08);
            addBox(T, wrap, bodyW * 0.24, 0.085, 0.20, blueMat, bodyW * 0.19, roofTopY + 0.06, 0.08);
            addBox(T, wrap, bodyW * 0.12, 0.08, 0.18, centerMat, 0, roofTopY + 0.06, 0.08);
            group.userData.policeLights = { redMat, blueMat, centerMat };
          }
        } else if (safeSpec.id === 'tw_taxi' && !cfg.isDedicatedBlender) {
          const taxiMat = new T.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfbbf24, emissiveIntensity: 1.8, roughness: 0.2 });
          addBox(T, wrap, 0.48, 0.14, 0.22, taxiMat, 0, roofTopY + 0.06, -0.05);
        }

        group.add(wrap);
        group.userData.glbLoaded = true;
        group.userData.glbPack = packKey;
        group.userData.glbPaintMats = glbPaintMats;
        group.userData.suspensionBody = wrap;
        group.userData.suspensionIncludesWheels = true;
        if (glbWheels.length) group.userData.wheelSpinners = glbWheels;
        if (glbTailMats.length) group.userData.glbTailMats = glbTailMats;
      } catch (_) {}
    });
  }

  function buildDetailedVehicle(THREElib, spec) {
    const T = THREElib || (typeof THREE !== 'undefined' ? THREE : null);
    if (!T) throw new Error('SkyboundVehicles.buildDetailedVehicle requires THREE');
    const safeSpec = spec || EXTRA_TAIWAN_VEHICLES[0];
    const mats = createSharedMaterials(T, safeSpec);
    const plateCfg = resolvePlateConfig(safeSpec);

    let group;
    if (safeSpec.style === 'scooter') {
      group = buildScooterMesh(T, safeSpec, mats, plateCfg);
    } else if (safeSpec.style === 'bus') {
      group = buildBusMesh(T, safeSpec, mats, plateCfg);
    } else if (['kei_truck', 'van_4x4', 'pickup_4x4'].includes(safeSpec.style)) {
      group = buildUtilityTruckOrVanMesh(T, safeSpec, mats, plateCfg);
    } else {
      group = buildPassengerOrOffroadCarMesh(T, safeSpec, mats, plateCfg);
    }

    // Grounded soft radial AO contact shadow directly underneath every player vehicle
    const contactShadow = addContactShadow(T, group, safeSpec.width || 1.82, safeSpec.length || 4.6, false);
    if (!group.userData) group.userData = {};
    group.userData.contactShadow = contactShadow;
    group.userData.rotorMat = mats.rotor;
    group.userData.tailHaloMat = mats.tailHalo;
    group.userData.brakeHeat = 0;

    attachGlbSupercarUpgrade(T, group, safeSpec);
    group.name = 'RealCar_' + (safeSpec.id || 'custom');
    group.group = group;
    return group;
  }

  function updateVehicleEffects(mesh, dt, isBraking, speed, bounceY) {
    if (!mesh) return;
    const root = mesh.group ? mesh.group : mesh;
    const ud = root.userData || {};
    const safeDt = Math.min(0.1, Math.max(0.001, dt || 0.016));
    const absSpeed = Math.abs(speed || 0);

    // 1. Brake light emissive glow + additive LED bloom halo + GLB taillight pulse
    if (ud.tailMat) {
      const targetIntensity = isBraking ? 4.4 : 1.45;
      ud.tailMat.emissiveIntensity += (targetIntensity - ud.tailMat.emissiveIntensity) * Math.min(1, safeDt * 18);
    }
    if (ud.glbTailMats) {
      const glbTarget = isBraking ? 4.2 : 1.15;
      const alpha = Math.min(1, safeDt * 18);
      for (let i = 0; i < ud.glbTailMats.length; i++) {
        ud.glbTailMats[i].emissiveIntensity += (glbTarget - ud.glbTailMats[i].emissiveIntensity) * alpha;
      }
    }
    if (ud.wheelSpinners) {
      for (let i = 0; i < ud.wheelSpinners.length; i++) {
        const ws = ud.wheelSpinners[i];
        if (ws?.userData?.spinFlip) ws.rotation.x = -ws.rotation.x;
      }
    }
    if (ud.tailHaloMat) {
      const targetHalo = isBraking ? 0.56 : 0.16;
      ud.tailHaloMat.opacity += (targetHalo - ud.tailHaloMat.opacity) * Math.min(1, safeDt * 18);
    }
    // 1b. Glowing heated brake rotors under hard high-speed braking
    if (ud.rotorMat) {
      const heating = isBraking && absSpeed > 8;
      const prevHeat = ud.brakeHeat || 0;
      ud.brakeHeat = heating
        ? Math.min(1.0, prevHeat + safeDt * Math.min(1.8, absSpeed / 22))
        : Math.max(0.0, prevHeat - safeDt * 0.45);
      ud.rotorMat.emissiveIntensity = ud.brakeHeat * ud.brakeHeat * 2.6;
    }

    // 2. Highway Police Red/Blue Strobe Bar Animation
    if (ud.policeLights) {
      ud.policePhase = ((ud.policePhase || 0) + safeDt * 12.0) % (Math.PI * 2);
      const p = ud.policePhase;
      const redPulse = (Math.sin(p) > 0.15 && Math.sin(p * 3) > -0.25) ? 1 : 0.06;
      const bluePulse = (Math.sin(p) < -0.15 && Math.sin(p * 3) < 0.25) ? 1 : 0.06;
      if (ud.policeLights.redMat) ud.policeLights.redMat.emissiveIntensity = 0.4 + redPulse * 4.2;
      if (ud.policeLights.blueMat) ud.policeLights.blueMat.emissiveIntensity = 0.4 + bluePulse * 4.2;
      if (ud.policeLights.centerMat) {
        ud.policeLights.centerMat.emissiveIntensity = 0.6 + (Math.abs(Math.sin(p * 2)) > 0.72 ? 2.5 : 0.2);
      }
    }

    // 3. Suspension Body Pitch & Vertical Bounce (never push whole-vehicle GLB wheels below road deck)
    if (ud.suspensionBody) {
      const minBounce = ud.suspensionIncludesWheels ? 0 : -0.045;
      const clampedBounce = Math.max(minBounce, Math.min(0.22, bounceY || 0));
      ud.suspensionBody.position.y += (clampedBounce - ud.suspensionBody.position.y) * Math.min(1, safeDt * 14);
      const targetPitch = (isBraking && absSpeed > 1.2) ? -0.022 : (absSpeed > 4 ? Math.min(0.010, absSpeed * 0.0003) : 0);
      ud.suspensionBody.rotation.x += (targetPitch - ud.suspensionBody.rotation.x) * Math.min(1, safeDt * 10);
    }
  }

  // Sleek Beveled AI Freeway Traffic Variants (cached ExtrudeGeometry silhouettes)
  function getCachedTrafficGeo(T, key, pts, width, bevelThick, bevelSize, bodyTaper) {
    const fullKey = `${key}|${width.toFixed(2)}`;
    if (trafficGeoCache.has(fullKey)) return trafficGeoCache.get(fullKey);
    const geo = createSideProfileGeo(T, pts, width, {
      bevelThickness: bevelThick,
      bevelSize: bevelSize,
      bevelSegments: 2,
      curveSegments: 6,
      bodyTaper,
    });
    trafficGeoCache.set(fullKey, geo);
    return geo;
  }

  function buildTrafficVariant(THREElib, index) {
    const T = THREElib || (typeof THREE !== 'undefined' ? THREE : null);
    if (!T) throw new Error('SkyboundVehicles.buildTrafficVariant requires THREE');
    const idx = Math.abs(Math.floor(index || 0)) % 7;

    const grp = new T.Group();
    const headMat = new T.MeshBasicMaterial({ color: 0xfef9c3 });
    const tailCruiseMat = new T.MeshBasicMaterial({ color: 0xb91c1c });
    const tailBrakeMat = new T.MeshBasicMaterial({ color: 0xff2a4b });
    const glassMat = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.28 });
    const wheelMat = new T.MeshStandardMaterial({ color: 0x181c22, roughness: 0.85 });

    const configs = [
      { kind: 'taxi', color: 0xfacc15, w: 1.78, h: 0.62, l: 4.55, cabH: 0.48, style: 'sedan', baseSpeedKmh: 108, preferredLane: 1 },
      { kind: 'rav4', color: 0xf1f5f9, w: 1.86, h: 0.74, l: 4.60, cabH: 0.54, style: 'suv', baseSpeedKmh: 106, preferredLane: 1 },
      { kind: 'altis', color: 0xcbd5e1, w: 1.78, h: 0.60, l: 4.60, cabH: 0.46, style: 'sedan', baseSpeedKmh: 112, preferredLane: 0 },
      { kind: 'veryca', color: 0x1d4ed8, w: 1.58, h: 0.56, l: 4.15, cabH: 0.66, style: 'truck', baseSpeedKmh: 86, preferredLane: 2 },
      { kind: 'police', color: 0xf8fafc, w: 1.86, h: 0.62, l: 4.85, cabH: 0.48, style: 'sedan', baseSpeedKmh: 118, preferredLane: 0 },
      { kind: 'suv', color: 0x475569, w: 1.88, h: 0.76, l: 4.70, cabH: 0.56, style: 'suv', baseSpeedKmh: 104, preferredLane: 1 },
      { kind: 'bus', color: 0xf8fafc, w: 2.42, h: 1.50, l: 10.6, cabH: 1.20, style: 'bus', baseSpeedKmh: 90, preferredLane: 2 }
    ];
    const c = configs[idx];
    grp.name = 'Traffic_' + c.kind;

    const BodyMatCtor = T.MeshPhysicalMaterial || T.MeshStandardMaterial;
    const bodyMat = new BodyMatCtor({
      color: c.color, roughness: 0.24, metalness: 0.38, clearcoat: 0.84, clearcoatRoughness: 0.14, envMapIntensity: 1.1
    });

    // Grounded soft radial AO contact shadow under every AI freeway traffic vehicle
    addContactShadow(T, grp, c.w, c.l, true);

    const baseY = 0.28;
    const beltY = baseY + c.h;
    const roofY = beltY + c.cabH;

    if (c.style === 'bus') {
      const busPts = [
        [-c.l * 0.49, baseY], [c.l * 0.49, baseY],
        [c.l * 0.49, roofY - 0.12], [c.l * 0.45, roofY],
        [-c.l * 0.45, roofY], [-c.l * 0.49, roofY - 0.18]
      ];
      const busGeo = getCachedTrafficGeo(T, 'tr_bus_body', busPts, c.w, 0.06, 0.04);
      const busMesh = new T.Mesh(busGeo, bodyMat);
      grp.add(busMesh);
      const greenStripeMat = new T.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 });
      addBox(T, grp, c.w + 0.02, 0.32, c.l * 0.94, greenStripeMat, 0, baseY + 0.46, 0);
      addBox(T, grp, c.w + 0.03, 0.92, c.l * 0.84, glassMat, 0, baseY + 1.55, 0.12);
      addBox(T, grp, c.w * 0.92, 1.05, 0.08, glassMat, 0, baseY + 1.60, -c.l * 0.492);
    } else if (c.style === 'truck') {
      // Sculpted cab-over Veryca traffic truck
      const cabPts = [
        [-c.l * 0.48, baseY], [-c.l * 0.12, baseY], [-c.l * 0.12, roofY],
        [-c.l * 0.34, roofY], [-c.l * 0.46, beltY], [-c.l * 0.49, baseY + c.h * 0.45]
      ];
      const cabGeo = getCachedTrafficGeo(T, 'tr_veryca_cab', cabPts, c.w * 0.96, 0.05, 0.035);
      const cabMesh = new T.Mesh(cabGeo, bodyMat);
      grp.add(cabMesh);
      addBox(T, grp, c.w * 0.88, c.cabH * 0.76, c.l * 0.28, glassMat, 0, beltY + c.cabH * 0.44, -c.l * 0.28);
      addBox(T, grp, c.w, 0.14, c.l * 0.56, wheelMat, 0, 0.52, c.l * 0.20);
      for (const sx of [-1, 1]) {
        addBox(T, grp, 0.06, 0.30, c.l * 0.56, bodyMat, sx * (c.w * 0.48), 0.72, c.l * 0.20);
      }
      addBox(T, grp, c.w, 0.30, 0.06, bodyMat, 0, 0.72, c.l * 0.47);
    } else {
      const isSuvT = c.style === 'suv';
      const bodyPts = [
        [-c.l * 0.49, baseY + 0.04], [c.l * 0.48, baseY + 0.06],
        [c.l * 0.50, beltY - 0.03, c.l * 0.43, beltY],
        [-c.l * 0.22, beltY],
        [-c.l * 0.46, beltY - 0.08, -c.l * 0.495, baseY + c.h * 0.48]
      ];
      const bodyGeo = getCachedTrafficGeo(T, `tr_body_${c.kind}`, bodyPts, c.w, 0.07, 0.045, [c.l, 0.13, isSuvT ? 0.04 : 0.10]);
      const bodyMesh = new T.Mesh(bodyGeo, bodyMat);
      bodyMesh.castShadow = false;
      grp.add(bodyMesh);

      const glassPts = [
        [-c.l * 0.21, beltY - 0.01],
        [isSuvT ? c.l * 0.44 : c.l * 0.34, beltY - 0.01],
        [isSuvT ? c.l * 0.39 : c.l * 0.25, roofY - 0.06, isSuvT ? c.l * 0.34 : c.l * 0.19, roofY - 0.03],
        [-c.l * 0.04, roofY + 0.02, -c.l * 0.08, roofY - 0.06]
      ];
      const glassGeo = getCachedTrafficGeo(T, `tr_glass_${c.kind}`, glassPts, c.w * 0.88, 0.03, 0.02);
      grp.add(new T.Mesh(glassGeo, glassMat));
      addBox(T, grp, c.w * 0.81, 0.035, c.l * (isSuvT ? 0.33 : 0.19), bodyMat,
        0, roofY - 0.017, c.l * (isSuvT ? 0.14 : 0.055));
    }

    // Close-range trim is grouped so distant traffic keeps its existing draw budget.
    const detail = new T.Group();
    detail.name = 'Traffic_Near_Trim';
    detail.visible = false;
    grp.add(detail);
    if (c.style === 'bus' || c.style === 'sedan' || c.style === 'suv') {
      const bus = c.style === 'bus';
      const pillarZ = bus ? [-0.32, -0.21, -0.10, 0.01, 0.12, 0.23, 0.34] : [0.06];
      const h = bus ? 0.94 : c.cabH * 0.86;
      const pillars = new T.InstancedMesh(new T.BoxGeometry(0.035, h, bus ? 0.065 : 0.085), wheelMat, pillarZ.length * 2);
      let index = 0;
      for (const side of [-1, 1]) {
        for (const z of pillarZ) {
          const x = side * (bus ? (c.w + 0.03) * 0.5 : c.w * 0.44);
          pillars.setMatrixAt(index++, new T.Matrix4().makeTranslation(x, bus ? baseY + 1.55 : beltY + h * 0.5, c.l * z));
        }
      }
      detail.add(pillars);
    }

    // Four alloy wheel centres share one close-range draw call.
    const wRadius = c.style === 'bus' ? 0.46 : 0.31;
    const wheelGeo = new T.CylinderGeometry(wRadius, wRadius, 0.20, 16);
    const rimGeo = new T.CylinderGeometry(wRadius * 0.60, wRadius * 0.60, 0.025, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const rims = new T.InstancedMesh(rimGeo, new T.MeshStandardMaterial({ color: 0x92969b, roughness: 0.38, metalness: 0.65 }), 4);
    let rimIndex = 0;
    detail.add(rims);
    for (const [wx, wz] of [[-c.w * 0.46, -c.l * 0.30], [c.w * 0.46, -c.l * 0.30], [-c.w * 0.46, c.l * 0.30], [c.w * 0.46, c.l * 0.30]]) {
      const wMesh = new T.Mesh(wheelGeo, wheelMat);
      rims.setMatrixAt(rimIndex++, new T.Matrix4().makeTranslation(wx + Math.sign(wx) * 0.106, wRadius, wz));
      wMesh.rotation.z = Math.PI / 2;
      wMesh.position.set(wx, wRadius, wz);
      grp.add(wMesh);
    }

    // Active dual Headlights & Taillights (brake-reactive via tailMeshes)
    const hlGeo = new T.BoxGeometry(0.32, 0.11, 0.08);
    const tlGeo = new T.BoxGeometry(0.36, 0.11, 0.08);
    const tailMeshes = [];
    for (const lx of [-c.w * 0.34, c.w * 0.34]) {
      const hl = new T.Mesh(hlGeo, headMat);
      hl.position.set(lx, c.style === 'bus' ? 0.72 : 0.56, -c.l * 0.495);
      grp.add(hl);
      const tl = new T.Mesh(tlGeo, tailCruiseMat);
      tl.position.set(lx, c.style === 'bus' ? 0.82 : 0.58, c.l * 0.495);
      grp.add(tl);
      tailMeshes.push(tl);
    }

    // Special Taiwan taxi roof dome / Red Zebra police stripe + lightbar
    if (c.kind === 'taxi') {
      const domeMat = new T.MeshBasicMaterial({ color: 0xfef08a });
      addBox(T, grp, 0.42, 0.13, 0.18, domeMat, 0, roofY + 0.06, 0.05);
    } else if (c.kind === 'police') {
      const redMat = new T.MeshBasicMaterial({ color: 0xef4444 });
      const blueMat = new T.MeshBasicMaterial({ color: 0x3b82f6 });
      for (const sx of [-1, 1]) {
        addBox(T, grp, 0.03, 0.22, c.l * 0.72, redMat, sx * (c.w * 0.502), 0.64, 0);
      }
      addBox(T, grp, 0.48, 0.09, 0.18, redMat, -0.26, roofY + 0.05, 0.05);
      addBox(T, grp, 0.48, 0.09, 0.18, blueMat, 0.26, roofY + 0.05, 0.05);
    }

    grp.userData.trafficMeta = {
      detail,
      kind: c.kind,
      style: c.style,
      length: c.l,
      width: c.w,
      baseSpeedKmh: c.baseSpeedKmh,
      preferredLane: c.preferredLane,
      tailMeshes,
      tailCruiseMat,
      tailBrakeMat
    };

    return grp;
  }

  const api = {
    EXTRA_TAIWAN_VEHICLES,
    BLENDER_44_VEHICLE_IDS,
    buildDetailedVehicle,
    attachGlbSupercarUpgrade,
    updateVehicleEffects,
    buildTrafficVariant
  };

  if (typeof module !== 'undefined') module.exports = api;
  if (typeof root !== 'undefined') root.SkyboundVehicles = api;
})(typeof window !== 'undefined' ? window : global);
