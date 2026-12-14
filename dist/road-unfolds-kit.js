'use strict';
/**
 * SKYBOUND AIR — 路境風格台灣公路漫遊套件 (`SkyboundRoadUnfolds`)
 * 整合四大模組：
 *   1. 陸空雙層地表與風格化台灣垂直植被（InstancedMesh，低空/駕駛流式顯示，高空零開銷）
 *   2. 三條台灣經典精修公路（合歡山武嶺台14甲、九份山城老街、台東太麻里海岸大道）與輕量地標
 *   3. 四套電影級台灣光影氛圍預設（太麻里日出、武嶺黃昏、星空銀河雲海、九份雨夜濕路面）
 *   4. 純淨漫遊模式（一鍵隱藏冗餘 HUD、電影鏡頭循環、地名字幕條與快速傳送）
 */
(function (root) {
  const ROUTE_DEFS = Object.freeze([
    {
      id: 'wuling_14a',
      name: '合歡山・武嶺台14甲',
      subtitle: 'WULING · 合歡山・武嶺 3275m',
      region: '南投仁愛 · 台灣公路最高點',
      lat: 24.1370,
      lon: 121.2757,
      roadWidth: 9.6,
      recommendedAtmosphere: 'wuling_dusk',
      style: 'alpine',
      // 局部公尺座標 (x: 東, z: 南) 構成約 1.7 km 蜿蜒盤山段
      waypoints: Object.freeze([
        { x: -520, z: 360 },
        { x: -390, z: 260 },
        { x: -245, z: 185 },
        { x: -120, z: 120 },
        { x: -35, z: 45 },
        { x: 0, z: 0 },
        { x: 65, z: -55 },
        { x: 170, z: -85 },
        { x: 295, z: -45 },
        { x: 420, z: -125 },
        { x: 545, z: -245 },
        { x: 680, z: -310 }
      ])
    },
    {
      id: 'jiufen_coastal',
      name: '九份老街・山城夜雨',
      subtitle: 'JIUFEN · 九份老街・山城夜色',
      region: '新北瑞芳 · 紅燈籠濕潤山道',
      lat: 25.1098,
      lon: 121.8452,
      roadWidth: 8.8,
      recommendedAtmosphere: 'jiufen_rain_night',
      style: 'jiufen',
      waypoints: Object.freeze([
        { x: -460, z: 220 },
        { x: -320, z: 140 },
        { x: -185, z: 92 },
        { x: -75, z: 38 },
        { x: 0, z: 0 },
        { x: 88, z: -28 },
        { x: 185, z: -15 },
        { x: 290, z: -65 },
        { x: 405, z: -145 },
        { x: 525, z: -195 }
      ])
    },
    {
      id: 'taimali_kenting',
      name: '台東太麻里・海岸日出大道',
      subtitle: 'TAIMALI · 台東太麻里・太平洋日出',
      region: '台東太麻里 · 臨海景觀公路',
      lat: 22.6155,
      lon: 121.0068,
      roadWidth: 10.4,
      recommendedAtmosphere: 'taimali_sunrise',
      style: 'coastal',
      waypoints: Object.freeze([
        { x: -560, z: -180 },
        { x: -410, z: -115 },
        { x: -265, z: -62 },
        { x: -125, z: -24 },
        { x: 0, z: 0 },
        { x: 145, z: 22 },
        { x: 295, z: 48 },
        { x: 455, z: 88 },
        { x: 610, z: 140 }
      ])
    }
  ]);

  const ATMOSPHERE_PRESETS = Object.freeze({
    taimali_sunrise: {
      id: 'taimali_sunrise',
      label: '太麻里日出',
      icon: '🌅',
      gtaPreset: 'golden_hour',
      hour: 6.15,
      weather: '0',
      wetness: 0.15,
      stylizeBoost: 1.0,
      starAlpha: 0.0,
      seaOfCloudsAlpha: 0.28,
      lanternsOn: false,
      skyLanterns: false
    },
    wuling_dusk: {
      id: 'wuling_dusk',
      label: '武嶺黃昏',
      icon: '🌇',
      gtaPreset: 'dusk',
      hour: 17.55,
      weather: 'clouds',
      wetness: 0.12,
      stylizeBoost: 1.0,
      starAlpha: 0.25,
      seaOfCloudsAlpha: 0.72,
      lanternsOn: true,
      skyLanterns: false
    },
    starry_clouds: {
      id: 'starry_clouds',
      label: '星空雲海',
      icon: '🌌',
      gtaPreset: 'night',
      hour: 22.5,
      weather: '0',
      wetness: 0.18,
      stylizeBoost: 0.92,
      starAlpha: 1.0,
      seaOfCloudsAlpha: 0.92,
      lanternsOn: true,
      skyLanterns: true
    },
    jiufen_rain_night: {
      id: 'jiufen_rain_night',
      label: '九份雨夜',
      icon: '🏮',
      gtaPreset: 'night',
      hour: 20.8,
      weather: 'wet',
      wetness: 1.0,
      stylizeBoost: 0.96,
      starAlpha: 0.35,
      seaOfCloudsAlpha: 0.40,
      lanternsOn: true,
      skyLanterns: true
    }
  });

  const ATMOSPHERE_ORDER = Object.freeze([
    'taimali_sunrise',
    'wuling_dusk',
    'starry_clouds',
    'jiufen_rain_night'
  ]);

  const CAMERA_MODES = Object.freeze([
    { id: 'off', label: '標準追尾' },
    { id: 'aerial_chase', label: '高角航拍' },
    { id: 'front_quarter', label: '前 3/4 追蹤' },
    { id: 'low_wheel', label: '低位貼地' }
  ]);

  // 內部執行狀態
  const state = {
    THREE: null,
    scene: null,
    ctx: null,
    initialized: false,
    rootGroup: null,
    routesGroup: null,
    floraGroup: null,
    fxGroup: null,
    builtRoutes: [],
    activeRouteId: null,
    activeAtmosphere: null,
    pureRoam: false,
    cameraIdx: 0,
    lastFloraX: 1e9,
    lastFloraZ: 1e9,
    floraBuilt: false,
    starField: null,
    cloudSeaMesh: null,
    skyLanternMesh: null,
    skyLanternSeeds: [],
    wetRoadMats: [],
    lanternMats: [],
    uiBarEl: null,
    uiSubtitleEl: null,
    uiSubtitleTimer: 0,
    elapsed: 0
  };

  function hash2D(ix, iz) {
    let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function sampleTerrainHeight(x, z) {
    if (state.ctx && typeof state.ctx.renderedGround === 'function') {
      const h = state.ctx.renderedGround(x, z);
      if (Number.isFinite(h)) return h;
    }
    if (typeof root !== 'undefined' && typeof root.groundHeight === 'function') {
      const h = root.groundHeight(x, z);
      if (Number.isFinite(h)) return h;
    }
    return 0;
  }

  function lonLatToWorld(lon, lat) {
    if (state.ctx && typeof state.ctx.lonLatToWorld === 'function') {
      return state.ctx.lonLatToWorld(lon, lat);
    }
    return { x: 0, z: 0 };
  }

  /**
   * 使用 Catmull-Rom 樣條將控制點插值為高密度平滑道路節點
   */
  function subdivideSpline(points, subdivisionsPerSeg) {
    const out = [];
    const n = points.length;
    if (n < 2) return points.slice();
    const steps = Math.max(2, subdivisionsPerSeg || 6);
    for (let i = 0; i < n - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(n - 1, i + 2)];
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const t2 = t * t;
        const t3 = t2 * t;
        const x = 0.5 * (
          (2 * p1.x) +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
        );
        const z = 0.5 * (
          (2 * p1.z) +
          (-p0.z + p2.z) * t +
          (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
          (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3
        );
        out.push({ x, z });
      }
    }
    out.push({ x: points[n - 1].x, z: points[n - 1].z });
    return out;
  }

  /**
   * 為平滑節點計算貼地高程並做 3-pass 縱向平滑，避免山路出現鋸齒或輪胎下沉
   */
  function buildRouteSegments(def) {
    const origin = lonLatToWorld(def.lon, def.lat);
    const rawPts = def.waypoints.map((wp) => ({
      x: origin.x + wp.x,
      z: origin.z + wp.z
    }));
    const dense = subdivideSpline(rawPts, 7);
    const heights = dense.map((p) => sampleTerrainHeight(p.x, p.z) + 0.36);

    // 3 次輕量平滑同時保證永遠不低於實際地形 + 0.24m
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < heights.length - 1; i++) {
        const smoothed = heights[i - 1] * 0.25 + heights[i] * 0.5 + heights[i + 1] * 0.25;
        const floorH = sampleTerrainHeight(dense[i].x, dense[i].z) + 0.24;
        heights[i] = Math.max(floorH, smoothed);
      }
    }

    const segments = [];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < dense.length - 1; i++) {
      const a = dense[i];
      const b = dense[i + 1];
      const ya = heights[i];
      const yb = heights[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const ux = dx / len;
      const uz = dz / len;
      minX = Math.min(minX, a.x, b.x);
      maxX = Math.max(maxX, a.x, b.x);
      minZ = Math.min(minZ, a.z, b.z);
      maxZ = Math.max(maxZ, a.z, b.z);
      segments.push({
        ax: a.x, ay: ya, az: a.z,
        bx: b.x, by: yb, bz: b.z,
        ux, uz,
        nx: -uz, nz: ux,
        len
      });
    }

    const pad = def.roadWidth + 16;
    const midIdx = Math.floor(segments.length * 0.42);
    const spawnSeg = segments[midIdx] || segments[0];
    const spawnHeadingDeg = spawnSeg
      ? (Math.atan2(spawnSeg.ux, -spawnSeg.uz) * 180) / Math.PI
      : 0;

    return {
      def,
      origin,
      halfW: def.roadWidth * 0.5,
      segments,
      bounds: { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad },
      spawn: spawnSeg
        ? { x: spawnSeg.ax, y: spawnSeg.ay, z: spawnSeg.az, headingDeg: spawnHeadingDeg }
        : { x: origin.x, y: sampleTerrainHeight(origin.x, origin.z) + 0.4, z: origin.z, headingDeg: 0 },
      meshGroup: null
    };
  }

  /**
   * 查詢世界座標是否位於任一條台灣經典精修公路上（供 ground-explorer.js 防止車輪沉地）
   */
  function sampleSurface(worldX, worldZ) {
    if (!state.builtRoutes.length) return null;
    for (let r = 0; r < state.builtRoutes.length; r++) {
      const route = state.builtRoutes[r];
      const b = route.bounds;
      if (worldX < b.minX || worldX > b.maxX || worldZ < b.minZ || worldZ > b.maxZ) continue;
      let bestDist2 = Infinity;
      let bestHit = null;
      const segs = route.segments;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const px = worldX - s.ax;
        const pz = worldZ - s.az;
        const proj = Math.max(0, Math.min(s.len, px * s.ux + pz * s.uz));
        const cx = s.ax + s.ux * proj;
        const cz = s.az + s.uz * proj;
        const ddx = worldX - cx;
        const ddz = worldZ - cz;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 < bestDist2) {
          bestDist2 = d2;
          const t = proj / s.len;
          const deckY = s.ay + (s.by - s.ay) * t;
          const lateral = px * s.nx + pz * s.nz;
          bestHit = {
            dist: Math.sqrt(d2),
            deckY,
            lateral,
            seg: s
          };
        }
      }
      if (bestHit && bestHit.dist <= route.halfW + 1.35) {
        const isWet = state.activeAtmosphere === 'jiufen_rain_night';
        return {
          onRoad: true,
          deckY: bestHit.deckY + 0.08,
          halfW: route.halfW,
          lateral: bestHit.lateral,
          surfaceType: 'asphalt',
          gripMul: isWet ? 0.92 : 1.05,
          roadName: route.def.name,
          routeId: route.def.id,
          subtitle: route.def.subtitle
        };
      }
    }
    return null;
  }

  /**
   * 建構高質感 3D 經典公路網格（柏油路面 + 雙黃線 + 白邊線 + 護欄 + 路堤裙邊 + 景點地標）
   */
  function buildRoute3DMesh(route) {
    const THREE = state.THREE;
    if (!THREE || !route || !route.segments.length) return null;

    const group = new THREE.Group();
    group.name = 'roadUnfolds_' + route.def.id;

    const isJiufen = route.def.style === 'jiufen';
    const roadMat = new THREE.MeshStandardMaterial({
      color: isJiufen ? 0x22262e : 0x2c3038,
      roughness: isJiufen ? 0.28 : 0.72,
      metalness: isJiufen ? 0.18 : 0.04
    });
    state.wetRoadMats.push(roadMat);

    const embMat = new THREE.MeshStandardMaterial({
      color: route.def.style === 'alpine' ? 0x5c5b54 : 0x4b4c47,
      roughness: 0.92,
      metalness: 0.0
    });
    const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xf6c343 });
    const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xedf2f7 });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xdce4ec,
      roughness: 0.35,
      metalness: 0.55
    });

    const segs = route.segments;
    const hw = route.halfW;

    // 合併路面、路堤與標線幾何（極低 Draw Call，手機也流暢）
    const roadPos = [];
    const roadNorm = [];
    const embPos = [];
    const embNorm = [];
    const yelPos = [];
    const whtPos = [];

    function pushQuad(arr, normArr, p0, p1, p2, p3, nx, ny, nz) {
      arr.push(
        p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2],
        p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]
      );
      if (normArr) {
        for (let k = 0; k < 6; k++) normArr.push(nx, ny, nz);
      }
    }

    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const lx0 = s.ax - s.nx * hw, lz0 = s.az - s.nz * hw;
      const rx0 = s.ax + s.nx * hw, rz0 = s.az + s.nz * hw;
      const lx1 = s.bx - s.nx * hw, lz1 = s.bz - s.nz * hw;
      const rx1 = s.bx + s.nx * hw, rz1 = s.bz + s.nz * hw;

      // 主柏油路面
      pushQuad(
        roadPos, roadNorm,
        [lx0, s.ay + 0.06, lz0],
        [rx0, s.ay + 0.06, rz0],
        [rx1, s.by + 0.06, rz1],
        [lx1, s.by + 0.06, lz1],
        0, 1, 0
      );

      // 左右切坡路堤裙邊（深入地形 4.5m，徹底杜絕任何懸空縫隙）
      const skirtOut = 2.6;
      const skirtDrop = 4.5;
      pushQuad(
        embPos, embNorm,
        [lx0, s.ay + 0.04, lz0],
        [lx0 - s.nx * skirtOut, s.ay - skirtDrop, lz0 - s.nz * skirtOut],
        [lx1 - s.nx * skirtOut, s.by - skirtDrop, lz1 - s.nz * skirtOut],
        [lx1, s.by + 0.04, lz1],
        -s.nx, 0.35, -s.nz
      );
      pushQuad(
        embPos, embNorm,
        [rx0, s.ay + 0.04, rz0],
        [rx1, s.by + 0.04, rz1],
        [rx1 + s.nx * skirtOut, s.by - skirtDrop, rz1 + s.nz * skirtOut],
        [rx0 + s.nx * skirtOut, s.ay - skirtDrop, rz0 + s.nz * skirtOut],
        s.nx, 0.35, s.nz
      );

      // 雙黃中心線
      const yOffsets = [-0.16, 0.16];
      for (let yo = 0; yo < yOffsets.length; yo++) {
        const c0 = yOffsets[yo] - 0.055;
        const c1 = yOffsets[yo] + 0.055;
        pushQuad(
          yelPos, null,
          [s.ax + s.nx * c0, s.ay + 0.095, s.az + s.nz * c0],
          [s.ax + s.nx * c1, s.ay + 0.095, s.az + s.nz * c1],
          [s.bx + s.nx * c1, s.by + 0.095, s.bz + s.nz * c1],
          [s.bx + s.nx * c0, s.by + 0.095, s.bz + s.nz * c0]
        );
      }

      // 左右白色實邊線
      const edgeOff = hw - 0.42;
      const wSides = [-edgeOff, edgeOff];
      for (let ws = 0; ws < wSides.length; ws++) {
        const c0 = wSides[ws] - 0.07;
        const c1 = wSides[ws] + 0.07;
        pushQuad(
          whtPos, null,
          [s.ax + s.nx * c0, s.ay + 0.095, s.az + s.nz * c0],
          [s.ax + s.nx * c1, s.ay + 0.095, s.az + s.nz * c1],
          [s.bx + s.nx * c1, s.by + 0.095, s.bz + s.nz * c1],
          [s.bx + s.nx * c0, s.by + 0.095, s.bz + s.nz * c0]
        );
      }
    }

    function addBufferMesh(posArr, normArr, mat, castShadow, receiveShadow) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      if (normArr) {
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
      } else {
        geo.computeVertexNormals();
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = Boolean(castShadow);
      mesh.receiveShadow = Boolean(receiveShadow);
      group.add(mesh);
      return mesh;
    }

    addBufferMesh(roadPos, roadNorm, roadMat, false, true);
    addBufferMesh(embPos, embNorm, embMat, false, true);
    addBufferMesh(yelPos, null, yellowLineMat, false, false);
    addBufferMesh(whtPos, null, whiteLineMat, false, false);

    // 白色金屬護欄（使用 InstancedMesh 批次繪製）
    const railCount = segs.length * 2;
    const railGeo = new THREE.BoxGeometry(0.16, 0.42, 1.0);
    const railInst = new THREE.InstancedMesh(railGeo, railMat, railCount);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const mx = (s.ax + s.bx) * 0.5;
      const my = (s.ay + s.by) * 0.5 + 0.56;
      const mz = (s.az + s.bz) * 0.5;
      const yaw = Math.atan2(s.ux, s.uz);
      const sides = [-1, 1];
      for (let si = 0; si < 2; si++) {
        const side = sides[si];
        dummy.position.set(mx + s.nx * side * (hw + 0.18), my, mz + s.nz * side * (hw + 0.18));
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, s.len + 0.35);
        dummy.updateMatrix();
        railInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    railInst.instanceMatrix.needsUpdate = true;
    group.add(railInst);

    // 景點特色輕量 3D 地標與街景裝飾
    buildRouteLandmarkProps(group, route, dummy);

    return group;
  }

  /**
   * 建構各條路線專屬的輕量台灣地標（武嶺 3275m 石碑與涼亭、九份紅燈籠老街、太麻里海岸電線桿）
   */
  function buildRouteLandmarkProps(group, route, dummy) {
    const THREE = state.THREE;
    const segs = route.segments;
    const midSeg = segs[Math.floor(segs.length * 0.5)] || segs[0];
    if (!midSeg) return;
    const yaw = Math.atan2(midSeg.ux, midSeg.uz);
    const sideOff = route.halfW + 6.5;

    if (route.def.style === 'alpine') {
      // 合歡山・武嶺 3275m 地標觀景台與石碑
      const plaza = new THREE.Group();
      plaza.position.set(
        midSeg.ax + midSeg.nx * sideOff,
        midSeg.ay + 0.05,
        midSeg.az + midSeg.nz * sideOff
      );
      plaza.rotation.y = yaw;

      const deckMat = new THREE.MeshStandardMaterial({ color: 0x8b867d, roughness: 0.88 });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b472d, roughness: 0.82 });
      const steleMat = new THREE.MeshStandardMaterial({ color: 0x45494e, roughness: 0.65 });
      const goldTextMat = new THREE.MeshStandardMaterial({ color: 0xf4c553, emissive: 0x553b08, roughness: 0.35 });

      // 石階與觀景平台
      const base = new THREE.Mesh(new THREE.BoxGeometry(11, 1.4, 15), deckMat);
      base.position.set(2.5, 0.5, 0);
      plaza.add(base);

      // 武嶺 3275m 標誌石碑
      const stele = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 2.2), steleMat);
      stele.position.set(-1.2, 2.5, -2.5);
      plaza.add(stele);

      const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.8, 1.2), goldTextMat);
      plaque.position.set(-1.2, 2.6, -2.5);
      plaza.add(plaque);

      // 觀景木構涼亭
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.8, 6), woodMat);
      roof.position.set(3.2, 4.9, 2.8);
      plaza.add(roof);
      for (let p = 0; p < 4; p++) {
        const ang = (p * Math.PI) / 2 + Math.PI / 4;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 6), woodMat);
        pillar.position.set(3.2 + Math.cos(ang) * 2.4, 2.7, 2.8 + Math.sin(ang) * 2.4);
        plaza.add(pillar);
      }

      group.add(plaza);
    } else if (route.def.style === 'jiufen') {
      // 九份老街紅燈籠串與暖光店面街景
      const lanternMat = new THREE.MeshStandardMaterial({
        color: 0xff3b2f,
        emissive: 0xff2a1a,
        emissiveIntensity: 1.9,
        roughness: 0.35
      });
      state.lanternMats.push(lanternMat);

      const shopWallMat = new THREE.MeshStandardMaterial({ color: 0x2c2724, roughness: 0.85 });
      const warmWinMat = new THREE.MeshStandardMaterial({
        color: 0xffd599,
        emissive: 0xff9f40,
        emissiveIntensity: 1.35,
        roughness: 0.4
      });
      state.lanternMats.push(warmWinMat);

      const lanternGeo = new THREE.SphereGeometry(0.38, 8, 6);
      const lanternPositions = [];

      const startI = Math.max(2, Math.floor(segs.length * 0.25));
      const endI = Math.min(segs.length - 2, Math.floor(segs.length * 0.78));
      for (let i = startI; i < endI; i += 2) {
        const s = segs[i];
        const sYaw = Math.atan2(s.ux, s.uz);
        // 橫跨山道的紅燈籠串
        for (let k = -3; k <= 3; k++) {
          const frac = k / 3;
          const sag = (1 - frac * frac) * 0.85;
          lanternPositions.push({
            x: s.ax + s.nx * (frac * (route.halfW + 0.4)),
            y: s.ay + 5.6 - sag,
            z: s.az + s.nz * (frac * (route.halfW + 0.4))
          });
        }
        // 路旁傳統老街茶樓剪影
        if (i % 4 === 0) {
          const side = i % 8 === 0 ? 1 : -1;
          const shop = new THREE.Group();
          shop.position.set(
            s.ax + s.nx * side * (route.halfW + 4.4),
            s.ay + 2.8,
            s.az + s.nz * side * (route.halfW + 4.4)
          );
          shop.rotation.y = sYaw;
          const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 6.2, 7.6), shopWallMat);
          const win = new THREE.Mesh(new THREE.BoxGeometry(5.32, 1.5, 5.2), warmWinMat);
          win.position.y = -0.7;
          shop.add(body, win);
          group.add(shop);
        }
      }

      if (lanternPositions.length) {
        const inst = new THREE.InstancedMesh(lanternGeo, lanternMat, lanternPositions.length);
        for (let i = 0; i < lanternPositions.length; i++) {
          const lp = lanternPositions[i];
          dummy.position.set(lp.x, lp.y, lp.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.85, 1.15, 0.85);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        group.add(inst);
      }
    } else if (route.def.style === 'coastal') {
      // 台東太麻里海岸電線桿與橘色反光導標
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b727a, roughness: 0.78 });
      const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 8.2, 6);
      const poleCoords = [];
      for (let i = 2; i < segs.length - 1; i += 3) {
        const s = segs[i];
        poleCoords.push({
          x: s.ax - s.nx * (route.halfW + 1.4),
          y: s.ay + 4.1,
          z: s.az - s.nz * (route.halfW + 1.4)
        });
      }
      if (poleCoords.length) {
        const inst = new THREE.InstancedMesh(poleGeo, poleMat, poleCoords.length);
        for (let i = 0; i < poleCoords.length; i++) {
          dummy.position.set(poleCoords[i].x, poleCoords[i].y, poleCoords[i].z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        group.add(inst);
      }
    }
  }

  /**
   * Step 1：低空/駕駛專用風格化台灣山坡植被（圓冠闊葉樹 + 杉木圓錐樹 + 高山箭竹灌木）
   * 採 InstancedMesh，單次更新 < 2ms，高空自動隱藏零開銷。
   */
  function rebuildStylizedFlora(centerX, centerZ) {
    const THREE = state.THREE;
    if (!THREE || !state.floraGroup) return;

    while (state.floraGroup.children.length) {
      const ch = state.floraGroup.children.pop();
      ch.geometry?.dispose?.();
      ch.material?.dispose?.();
    }

    const radius = 380;
    const cell = 24;
    const gx0 = Math.floor((centerX - radius) / cell);
    const gx1 = Math.floor((centerX + radius) / cell);
    const gz0 = Math.floor((centerZ - radius) / cell);
    const gz1 = Math.floor((centerZ + radius) / cell);

    const broadList = [];
    const pineList = [];
    const bushList = [];

    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const r0 = hash2D(gx, gz);
        if (r0 > 0.42) continue;
        const wx = (gx + 0.15 + hash2D(gx + 17, gz - 11) * 0.7) * cell;
        const wz = (gz + 0.15 + hash2D(gx - 23, gz + 31) * 0.7) * cell;
        const dist = Math.hypot(wx - centerX, wz - centerZ);
        if (dist > radius || dist < 14) continue;

        const y = sampleTerrainHeight(wx, wz);
        if (y < 3.5) continue; // 避開海面與沙灘水線

        // 避開經典公路與一般道路
        if (sampleSurface(wx, wz)) continue;
        if (typeof root !== 'undefined' && root.SkyboundGroundExplorer?.getSurfaceInfo) {
          const surf = root.SkyboundGroundExplorer.getSurfaceInfo(wx, wz);
          if (surf && surf.onRoad) continue;
        }

        const scale = 0.72 + hash2D(gx + 53, gz + 7) * 0.75;
        if (y > 2150) {
          // 高海拔箭竹草叢與低矮圓柏
          bushList.push({ x: wx, y, z: wz, s: scale });
        } else if (y > 750) {
          // 中海拔針葉林/台灣檜木
          pineList.push({ x: wx, y, z: wz, s: scale });
        } else {
          // 低海拔圓冠闊葉樹
          broadList.push({ x: wx, y, z: wz, s: scale });
        }
      }
    }

    const dummy = new THREE.Object3D();

    if (broadList.length) {
      const geo = new THREE.DodecahedronGeometry(3.2, 1);
      const mat = new THREE.MeshStandardMaterial({ color: 0x3b6e34, roughness: 0.9, metalness: 0.0 });
      const inst = new THREE.InstancedMesh(geo, mat, broadList.length);
      for (let i = 0; i < broadList.length; i++) {
        const it = broadList[i];
        dummy.position.set(it.x, it.y + 2.8 * it.s, it.z);
        dummy.rotation.set(0, hash2D(i, 13) * Math.PI * 2, 0);
        dummy.scale.set(it.s * 1.15, it.s * 0.92, it.s * 1.15);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      state.floraGroup.add(inst);
    }

    if (pineList.length) {
      const geo = new THREE.ConeGeometry(2.4, 9.6, 7);
      const mat = new THREE.MeshStandardMaterial({ color: 0x224c2a, roughness: 0.92, metalness: 0.0 });
      const inst = new THREE.InstancedMesh(geo, mat, pineList.length);
      for (let i = 0; i < pineList.length; i++) {
        const it = pineList[i];
        dummy.position.set(it.x, it.y + 4.4 * it.s, it.z);
        dummy.rotation.set(0, hash2D(i, 29) * Math.PI * 2, 0);
        dummy.scale.set(it.s, it.s * 1.15, it.s);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      state.floraGroup.add(inst);
    }

    if (bushList.length) {
      const geo = new THREE.DodecahedronGeometry(1.45, 0);
      const mat = new THREE.MeshStandardMaterial({ color: 0x6b7c37, roughness: 0.94, metalness: 0.0 });
      const inst = new THREE.InstancedMesh(geo, mat, bushList.length);
      for (let i = 0; i < bushList.length; i++) {
        const it = bushList[i];
        dummy.position.set(it.x, it.y + 0.7 * it.s, it.z);
        dummy.rotation.set(0, hash2D(i, 41) * Math.PI * 2, 0);
        dummy.scale.set(it.s * 1.3, it.s * 0.65, it.s * 1.3);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      state.floraGroup.add(inst);
    }

    state.lastFloraX = centerX;
    state.lastFloraZ = centerZ;
    state.floraBuilt = true;
  }

  /**
   * Step 3：星空穹頂、月光雲海與十分天燈粒子系統
   */
  function buildAtmosphereFX() {
    const THREE = state.THREE;
    if (!THREE || !state.fxGroup) return;

    // 1. 星空銀河穹頂粒子
    const starCount = 650;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = hash2D(i, 101) * Math.PI * 2;
      const phi = Math.acos(0.12 + hash2D(i, 203) * 0.88);
      const r = 1400;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe6f1ff,
      size: 3.4,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      fog: false
    });
    state.starField = new THREE.Points(starGeo, starMat);
    state.starField.visible = false;
    state.fxGroup.add(state.starField);

    // 2. 高山月光雲海層
    const cloudGeo = new THREE.PlaneGeometry(5200, 5200, 1, 1);
    cloudGeo.rotateX(-Math.PI / 2);
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xd8e4f2,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    state.cloudSeaMesh = new THREE.Mesh(cloudGeo, cloudMat);
    state.cloudSeaMesh.visible = false;
    state.fxGroup.add(state.cloudSeaMesh);

    // 3. 十分天燈緩升粒子群（夜空與雨夜專屬）
    const lanternCount = 36;
    const lanternGeo = new THREE.CylinderGeometry(0.55, 0.35, 1.1, 6);
    const lanternMat = new THREE.MeshBasicMaterial({
      color: 0xffa63d,
      transparent: true,
      opacity: 0.92
    });
    state.skyLanternMesh = new THREE.InstancedMesh(lanternGeo, lanternMat, lanternCount);
    state.skyLanternMesh.visible = false;
    state.skyLanternSeeds = [];
    for (let i = 0; i < lanternCount; i++) {
      state.skyLanternSeeds.push({
        angle: hash2D(i, 71) * Math.PI * 2,
        radius: 35 + hash2D(i, 89) * 240,
        baseH: 14 + hash2D(i, 97) * 140,
        speed: 1.8 + hash2D(i, 107) * 2.6,
        swayPhase: hash2D(i, 113) * Math.PI * 2
      });
    }
    state.fxGroup.add(state.skyLanternMesh);
  }

  /**
   * 套用四套電影級台灣光影氛圍預設
   */
  function applyAtmospherePreset(presetId) {
    const preset = ATMOSPHERE_PRESETS[presetId];
    if (!preset) return null;
    state.activeAtmosphere = preset.id;

    // 1. 連動 GTA6 視覺系統與時間/天氣輸入
    if (typeof document !== 'undefined') {
      const timeEl = document.getElementById('time');
      if (timeEl) {
        const hh = Math.floor(preset.hour);
        const mm = Math.round((preset.hour - hh) * 60);
        timeEl.value = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
        timeEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const weatherEl = document.getElementById('weather');
      if (weatherEl) {
        weatherEl.value = preset.weather;
        weatherEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    if (typeof root !== 'undefined' && root.SkyboundGTA6Visuals?.setPreset) {
      root.SkyboundGTA6Visuals.setPreset(preset.gtaPreset);
    }

    // 2. 連動陸空雙層地表濕潤與風格化權重
    if (typeof root !== 'undefined' && root.TerrainMicroDetail?.setGroundStyle) {
      root.TerrainMicroDetail.setGroundStyle(preset.stylizeBoost, preset.wetness);
    }

    // 3. 更新精修公路柏油濕潤反射與紅燈籠發光強度
    for (let i = 0; i < state.wetRoadMats.length; i++) {
      const mat = state.wetRoadMats[i];
      mat.roughness = preset.wetness > 0.5 ? 0.20 : 0.68;
      mat.metalness = preset.wetness > 0.5 ? 0.24 : 0.05;
      mat.needsUpdate = true;
    }
    for (let i = 0; i < state.lanternMats.length; i++) {
      state.lanternMats[i].emissiveIntensity = preset.lanternsOn ? 2.1 : 0.15;
    }

    // 4. 更新星空與雲海粒子可見度
    if (state.starField) {
      state.starField.material.opacity = preset.starAlpha;
      state.starField.visible = preset.starAlpha > 0.05;
    }
    if (state.cloudSeaMesh) {
      state.cloudSeaMesh.material.opacity = preset.seaOfCloudsAlpha * 0.42;
      state.cloudSeaMesh.visible = preset.seaOfCloudsAlpha > 0.1;
    }
    if (state.skyLanternMesh) {
      state.skyLanternMesh.visible = Boolean(preset.skyLanterns);
    }

    updatePureRoamUiState();
    return preset;
  }

  function cycleAtmospherePreset() {
    const curIdx = ATMOSPHERE_ORDER.indexOf(state.activeAtmosphere);
    const nextId = ATMOSPHERE_ORDER[(curIdx + 1) % ATMOSPHERE_ORDER.length];
    return applyAtmospherePreset(nextId);
  }

  /**
   * 傳送到任一條台灣經典精修公路並套用推薦光影氛圍
   */
  function teleportToClassicRoute(routeId, options = {}) {
    const def = ROUTE_DEFS.find((r) => r.id === routeId) || ROUTE_DEFS[0];
    if (!def) return false;
    state.activeRouteId = def.id;

    // 確保目標區域高程已載入並重建對應精修路段
    if (state.ctx?.syncExplorerFocus) {
      const origin = lonLatToWorld(def.lon, def.lat);
      state.ctx.syncExplorerFocus(origin.x, 0, origin.z);
    }
    rebuildSingleRoute(def.id);

    const built = state.builtRoutes.find((r) => r.def.id === def.id);
    const ge = typeof root !== 'undefined' ? root.SkyboundGroundExplorer : null;
    if (ge) {
      const headingDeg = built?.spawn?.headingDeg || 0;
      const target = {
        lat: def.lat,
        lon: def.lon,
        headingDeg,
        label: def.name
      };
      if (ge.getMode?.() !== 'drive' && typeof ge.launchDirectDriveAt === 'function') {
        ge.launchDirectDriveAt(options.carId || null, target);
      } else if (typeof ge.teleportToCoords === 'function') {
        ge.teleportToCoords(target, 32);
      }
    }

    if (options.applyAtmosphere !== false) {
      applyAtmospherePreset(def.recommendedAtmosphere);
    }

    showLocationSubtitle(def.subtitle, def.region);
    if (options.pureRoam) {
      setPureRoam(true);
    }
    return true;
  }

  function rebuildSingleRoute(routeId) {
    if (!state.THREE || !state.routesGroup) return;
    const idx = state.builtRoutes.findIndex((r) => r.def.id === routeId);
    const def = ROUTE_DEFS.find((r) => r.id === routeId);
    if (!def) return;
    if (idx >= 0 && state.builtRoutes[idx].meshGroup) {
      state.routesGroup.remove(state.builtRoutes[idx].meshGroup);
    }
    const built = buildRouteSegments(def);
    built.meshGroup = buildRoute3DMesh(built);
    if (built.meshGroup) state.routesGroup.add(built.meshGroup);
    if (idx >= 0) state.builtRoutes[idx] = built;
    else state.builtRoutes.push(built);
  }

  /**
   * Step 4：純淨漫遊模式（一鍵隱藏多餘 HUD、電影鏡頭切換、底部極簡地名字幕）
   */
  function setPureRoam(enabled) {
    state.pureRoam = Boolean(enabled);
    const ge = typeof root !== 'undefined' ? root.SkyboundGroundExplorer : null;

    if (ge && typeof ge.setCleanHud === 'function') {
      ge.setCleanHud(state.pureRoam);
    }

    if (typeof document !== 'undefined') {
      document.body.classList.toggle('road-unfolds-pure', state.pureRoam);
      const hideSelectors = [
        '#hud', '#quickControls', '#touchFlight', '#mobileExtras',
        '#ow20Hud', '#skyboundTutorialCard', '#hangarControls'
      ];
      hideSelectors.forEach((sel) => {
        const el = document.querySelector(sel);
        if (!el) return;
        if (state.pureRoam) {
          el.dataset.prevRoamDisplay = el.style.display || '';
          el.style.display = 'none';
        } else if ('prevRoamDisplay' in el.dataset) {
          el.style.display = el.dataset.prevRoamDisplay;
          delete el.dataset.prevRoamDisplay;
        }
      });
      ensurePureRoamUI();
      if (state.uiBarEl) {
        state.uiBarEl.hidden = !state.pureRoam;
      }
      if (state.pureRoam && state.activeRouteId) {
        const def = ROUTE_DEFS.find((r) => r.id === state.activeRouteId);
        if (def) showLocationSubtitle(def.subtitle, def.region);
      }
    }
    updatePureRoamUiState();
    return state.pureRoam;
  }

  function togglePureRoam() {
    return setPureRoam(!state.pureRoam);
  }

  function cycleRoamCamera() {
    state.cameraIdx = (state.cameraIdx + 1) % CAMERA_MODES.length;
    const cam = CAMERA_MODES[state.cameraIdx];
    const ge = typeof root !== 'undefined' ? root.SkyboundGroundExplorer : null;
    if (ge && typeof ge.setCinemaCamera === 'function') {
      ge.setCinemaCamera({ mode: cam.id });
    }
    updatePureRoamUiState();
    return cam;
  }

  function showLocationSubtitle(title, sub) {
    if (typeof document === 'undefined') return;
    ensurePureRoamUI();
    if (!state.uiSubtitleEl) return;
    state.uiSubtitleEl.innerHTML =
      '<div class="ru-sub-line">— ' + title + '</div>' +
      (sub ? '<div class="ru-sub-meta">' + sub + '</div>' : '');
    state.uiSubtitleEl.classList.add('visible');
    state.uiSubtitleTimer = 6.5;
  }

  function ensurePureRoamUI() {
    if (typeof document === 'undefined' || state.uiBarEl) return;

    if (!document.getElementById('roadUnfoldsStyles')) {
      const style = document.createElement('style');
      style.id = 'roadUnfoldsStyles';
      style.textContent = [
        '.ru-pure-bar{position:fixed;top:14px;right:14px;z-index:2600;display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:6px 10px;border-radius:999px;background:rgba(10,16,26,0.58);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.16);color:#eef4fa;font:600 12px/1.2 system-ui,-apple-system,sans-serif;}',
        '.ru-pure-bar[hidden]{display:none !important;}',
        '.ru-pure-btn{appearance:none;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.08);color:#f3f7fb;border-radius:999px;padding:5px 10px;font:600 12px/1 system-ui,sans-serif;cursor:pointer;transition:background .15s ease;}',
        '.ru-pure-btn:hover{background:rgba(255,255,255,0.22);}',
        '.ru-pure-btn.accent{background:rgba(246,195,67,0.24);border-color:rgba(246,195,67,0.55);color:#ffe49b;}',
        '.ru-subtitle{position:fixed;left:28px;bottom:28px;z-index:2500;pointer-events:none;opacity:0;transform:translateY(8px);transition:opacity .5s ease,transform .5s ease;color:#f7f5ef;text-shadow:0 2px 12px rgba(0,0,0,0.75);font-family:system-ui,-apple-system,sans-serif;}',
        '.ru-subtitle.visible{opacity:1;transform:translateY(0);}',
        '.ru-sub-line{font-size:16px;font-weight:600;letter-spacing:0.12em;color:#f6d992;}',
        '.ru-sub-meta{font-size:12px;margin-top:4px;letter-spacing:0.06em;color:rgba(240,245,250,0.84);}'
      ].join('');
      document.head.appendChild(style);
    }

    const bar = document.createElement('div');
    bar.id = 'roadUnfoldsPureBar';
    bar.className = 'ru-pure-bar';
    bar.hidden = true;
    bar.innerHTML = [
      '<button type="button" class="ru-pure-btn" data-ru="cam">🎥 鏡頭：標準追尾</button>',
      '<button type="button" class="ru-pure-btn" data-ru="atmo">🌅 光影：預設</button>',
      '<button type="button" class="ru-pure-btn" data-ru="route-wuling_14a">⛰ 武嶺</button>',
      '<button type="button" class="ru-pure-btn" data-ru="route-jiufen_coastal">🏮 九份</button>',
      '<button type="button" class="ru-pure-btn" data-ru="route-taimali_kenting">🌊 太麻里</button>',
      '<button type="button" class="ru-pure-btn accent" data-ru="exit">✕ 退出純淨漫遊 (V)</button>'
    ].join('');

    bar.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ru]');
      if (!btn) return;
      const act = btn.dataset.ru;
      if (act === 'cam') cycleRoamCamera();
      else if (act === 'atmo') cycleAtmospherePreset();
      else if (act === 'exit') setPureRoam(false);
      else if (act.startsWith('route-')) {
        teleportToClassicRoute(act.slice(6), { pureRoam: true });
      }
    });

    const sub = document.createElement('div');
    sub.id = 'roadUnfoldsSubtitle';
    sub.className = 'ru-subtitle';

    document.body.appendChild(bar);
    document.body.appendChild(sub);
    state.uiBarEl = bar;
    state.uiSubtitleEl = sub;
  }

  function updatePureRoamUiState() {
    if (!state.uiBarEl) return;
    const camBtn = state.uiBarEl.querySelector('[data-ru="cam"]');
    if (camBtn) {
      const cam = CAMERA_MODES[state.cameraIdx] || CAMERA_MODES[0];
      camBtn.textContent = '🎥 鏡頭：' + cam.label;
    }
    const atmoBtn = state.uiBarEl.querySelector('[data-ru="atmo"]');
    if (atmoBtn) {
      const p = ATMOSPHERE_PRESETS[state.activeAtmosphere];
      atmoBtn.textContent = p ? (p.icon + ' 光影：' + p.label) : '🌅 切換光影';
    }
  }

  /**
   * 初始化套件（在 flight.js 建立場景後呼叫一次）
   */
  function init(options) {
    if (state.initialized) return api;
    state.THREE = options?.THREE || (typeof root !== 'undefined' ? root.THREE : null);
    state.scene = options?.scene || null;
    state.ctx = options?.ctx || null;

    if (state.THREE && state.scene) {
      state.rootGroup = new state.THREE.Group();
      state.rootGroup.name = 'SkyboundRoadUnfoldsRoot';
      state.routesGroup = new state.THREE.Group();
      state.floraGroup = new state.THREE.Group();
      state.fxGroup = new state.THREE.Group();
      state.rootGroup.add(state.routesGroup, state.floraGroup, state.fxGroup);
      state.scene.add(state.rootGroup);

      // 預建 3 條經典精修公路資料與 3D 網格
      for (let i = 0; i < ROUTE_DEFS.length; i++) {
        const built = buildRouteSegments(ROUTE_DEFS[i]);
        built.meshGroup = buildRoute3DMesh(built);
        if (built.meshGroup) state.routesGroup.add(built.meshGroup);
        state.builtRoutes.push(built);
      }

      buildAtmosphereFX();
    }

    // 快捷鍵 V 切換純淨漫遊（避免在輸入框內誤觸）
    if (typeof root !== 'undefined' && typeof root.addEventListener === 'function') {
      root.addEventListener('keydown', (e) => {
        if (!e || e.code !== 'KeyV' || e.ctrlKey || e.metaKey || e.altKey) return;
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        const geMode = root.SkyboundGroundExplorer?.getMode?.();
        if (geMode === 'drive' || geMode === 'walk') {
          e.preventDefault();
          togglePureRoam();
        }
      });
    }

    state.initialized = true;
    return api;
  }

  /**
   * 每幀更新：驅動陸空雙層地表平滑切換、風格化植被流式更新、星空/雲海/天燈動畫
   */
  function update(frame) {
    if (!state.initialized || !frame) return;
    const dt = Math.min(0.1, Math.max(0, Number(frame.dt) || 0.016));
    state.elapsed += dt;

    const geActive = Boolean(frame.geActive);
    const agl = Math.max(0, Number(frame.agl) || 0);
    const viewerX = Number(frame.viewerX) || 0;
    const viewerY = Number(frame.viewerY) || 0;
    const viewerZ = Number(frame.viewerZ) || 0;

    // 1. 陸空雙層地表混合權重：駕駛/步行=1.0；低空(<220m)=0.68；高空(>950m)=0.0（純衛星圖）
    let targetStylize = 0.0;
    if (geActive) {
      targetStylize = 1.0;
    } else if (agl < 950) {
      const t = Math.max(0, Math.min(1, (950 - agl) / 730));
      targetStylize = t * 0.68;
    }

    const preset = ATMOSPHERE_PRESETS[state.activeAtmosphere];
    const targetWet = preset
      ? preset.wetness
      : (frame.weather === 'wet' || frame.weather === 'storm' ? 0.85 : 0.0);

    if (typeof root !== 'undefined' && root.TerrainMicroDetail?.setGroundStyle) {
      const cur = root.TerrainMicroDetail.getGroundStyle?.() || { stylizeBlend: 0, wetness: 0 };
      const lerpRate = Math.min(1, dt * 3.5);
      const nextStylize = cur.stylizeBlend + (targetStylize - cur.stylizeBlend) * lerpRate;
      const nextWet = cur.wetness + (targetWet - cur.wetness) * lerpRate;
      root.TerrainMicroDetail.setGroundStyle(nextStylize, nextWet);
    }

    // 2. 低空/駕駛風格化植被流式更新（移動超過 160m 才重建，高空直接隱藏）
    if (state.floraGroup) {
      const showFlora = geActive || agl < 360;
      state.floraGroup.visible = showFlora;
      if (showFlora && Math.hypot(viewerX - state.lastFloraX, viewerZ - state.lastFloraZ) > 160) {
        rebuildStylizedFlora(viewerX, viewerZ);
      }
    }

    // 3. 星空穹頂與高山雲海跟隨相機
    if (state.starField && state.starField.visible) {
      state.starField.position.set(viewerX, viewerY, viewerZ);
    }
    if (state.cloudSeaMesh && state.cloudSeaMesh.visible) {
      const seaY = Math.max(450, viewerY - 260);
      state.cloudSeaMesh.position.set(viewerX, seaY, viewerZ);
    }

    // 4. 十分天燈緩升動畫
    if (state.skyLanternMesh && state.skyLanternMesh.visible && state.THREE) {
      const dummy = new state.THREE.Object3D();
      const seeds = state.skyLanternSeeds;
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        const rise = (s.baseH + state.elapsed * s.speed) % 180;
        const sway = Math.sin(state.elapsed * 0.7 + s.swayPhase) * 4.5;
        dummy.position.set(
          viewerX + Math.cos(s.angle) * s.radius + sway,
          viewerY + rise - 10,
          viewerZ + Math.sin(s.angle) * s.radius
        );
        dummy.rotation.set(0, s.swayPhase + state.elapsed * 0.2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        state.skyLanternMesh.setMatrixAt(i, dummy.matrix);
      }
      state.skyLanternMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. 地名字幕自動淡出
    if (state.uiSubtitleTimer > 0 && state.uiSubtitleEl) {
      state.uiSubtitleTimer -= dt;
      if (state.uiSubtitleTimer <= 0) {
        state.uiSubtitleEl.classList.remove('visible');
      }
    }
  }

  const api = {
    VERSION: '1.0.0',
    ROUTE_DEFS,
    ATMOSPHERE_PRESETS,
    ATMOSPHERE_ORDER,
    CAMERA_MODES,
    init,
    update,
    sampleSurface,
    applyAtmospherePreset,
    cycleAtmospherePreset,
    teleportToClassicRoute,
    setPureRoam,
    togglePureRoam,
    cycleRoamCamera,
    showLocationSubtitle,
    getState: () => ({
      initialized: state.initialized,
      activeRouteId: state.activeRouteId,
      activeAtmosphere: state.activeAtmosphere,
      pureRoam: state.pureRoam,
      cameraMode: CAMERA_MODES[state.cameraIdx]?.id || 'off',
      routeCount: state.builtRoutes.length
    })
  };

  if (typeof root !== 'undefined' && root) {
    root.SkyboundRoadUnfolds = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
