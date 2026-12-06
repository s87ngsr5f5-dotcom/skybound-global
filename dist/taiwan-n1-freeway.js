(function (root) {
  'use strict';
  // SKYBOUND GLOBAL — Taiwan National Freeway No. 1 (國道一號 · 中山高速公路)
  // Full 373 km North-South Corridor from Keelung (0K) to Kaohsiung End (372.7K)
  // Features smooth Catmull-Rom 3D alignment, elevated Wuyang & Yuanshan viaducts,
  // 6-lane divided concrete barrier, green overhead gantry signs, ETC toll arches & live AI traffic.

  const N1_WAYPOINTS = [
    { km: 0.0,   lat: 25.1282, lon: 121.7418, name: '基隆端 (0K 起點)', elevatedH: 0.45 },
    { km: 2.6,   lat: 25.1078, lon: 121.7245, name: '八堵交流道', elevatedH: 1.5 },
    { km: 6.8,   lat: 25.0912, lon: 121.6938, name: '五堵交流道', elevatedH: 0.5 },
    { km: 10.5,  lat: 25.0726, lon: 121.6625, name: '汐止系統', elevatedH: 4.5 },
    { km: 15.2,  lat: 25.0688, lon: 121.6152, name: '東湖交流道', elevatedH: 2.0 },
    { km: 17.5,  lat: 25.0695, lon: 121.5845, name: '內湖交流道', elevatedH: 2.5 },
    { km: 20.4,  lat: 25.0715, lon: 121.5558, name: '濱江高架段', elevatedH: 10.5 },
    { km: 23.2,  lat: 25.0736, lon: 121.5295, name: '圓山交流道 (高架)', elevatedH: 11.5 },
    { km: 25.1,  lat: 25.0762, lon: 121.5138, name: '台北重慶北路', elevatedH: 9.5 },
    { km: 27.1,  lat: 25.0725, lon: 121.4882, name: '三重交流道', elevatedH: 4.5 },
    { km: 32.9,  lat: 25.0718, lon: 121.4485, name: '五股系統 (五楊起點)', elevatedH: 10.5 },
    { km: 35.8,  lat: 25.0652, lon: 121.4180, name: '泰山五楊高架', elevatedH: 13.5 },
    { km: 41.2,  lat: 25.0698, lon: 121.3712, name: '林口五楊高架', elevatedH: 12.0 },
    { km: 49.1,  lat: 25.0492, lon: 121.2985, name: '南崁交流道', elevatedH: 10.5 },
    { km: 52.4,  lat: 25.0365, lon: 121.2752, name: '機場系統 (國2)', elevatedH: 10.5 },
    { km: 57.2,  lat: 24.9912, lon: 121.2480, name: '內壢交流道', elevatedH: 9.5 },
    { km: 62.1,  lat: 24.9592, lon: 121.2115, name: '中壢五楊高架', elevatedH: 10.5 },
    { km: 69.2,  lat: 24.9188, lon: 121.1582, name: '楊梅交流道', elevatedH: 2.5 },
    { km: 76.5,  lat: 24.8925, lon: 121.0920, name: '校前路 / 湖口路段', elevatedH: 0.45 },
    { km: 83.8,  lat: 24.8648, lon: 121.0458, name: '湖口服務區', elevatedH: 0.45 },
    { km: 91.0,  lat: 24.8285, lon: 121.0155, name: '竹北交流道', elevatedH: 0.5 },
    { km: 95.6,  lat: 24.7962, lon: 121.0068, name: '新竹科學園區', elevatedH: 0.5 },
    { km: 100.2, lat: 24.7568, lon: 120.9922, name: '新竹系統 (國3)', elevatedH: 1.5 },
    { km: 110.4, lat: 24.6775, lon: 120.9225, name: '頭份交流道', elevatedH: 0.45 },
    { km: 125.0, lat: 24.5882, lon: 120.8480, name: '頭屋 / 造橋路段', elevatedH: 0.45 },
    { km: 132.4, lat: 24.5458, lon: 120.8385, name: '苗栗交流道', elevatedH: 0.45 },
    { km: 140.5, lat: 24.4782, lon: 120.7995, name: '銅鑼科學園區', elevatedH: 0.5 },
    { km: 150.2, lat: 24.4045, lon: 120.7685, name: '三義交流道', elevatedH: 0.5 },
    { km: 160.6, lat: 24.3168, lon: 120.7185, name: '后里 / 泰安服務區', elevatedH: 0.45 },
    { km: 168.0, lat: 24.2525, lon: 120.6922, name: '豐原交流道', elevatedH: 0.45 },
    { km: 174.2, lat: 24.2125, lon: 120.6542, name: '大雅交流道', elevatedH: 0.45 },
    { km: 178.6, lat: 24.1788, lon: 120.6352, name: '台中中港交流道', elevatedH: 0.5 },
    { km: 181.8, lat: 24.1482, lon: 120.6258, name: '南屯交流道', elevatedH: 0.45 },
    { km: 189.4, lat: 24.1012, lon: 120.5885, name: '王田交流道', elevatedH: 0.5 },
    { km: 198.4, lat: 24.0642, lon: 120.5175, name: '彰化交流道', elevatedH: 0.45 },
    { km: 211.0, lat: 23.9518, lon: 120.5162, name: '員林交流道', elevatedH: 0.45 },
    { km: 220.4, lat: 23.8768, lon: 120.4912, name: '北斗 / 埤頭', elevatedH: 0.45 },
    { km: 230.5, lat: 23.7885, lon: 120.4648, name: '西螺服務區', elevatedH: 0.45 },
    { km: 240.6, lat: 23.6925, lon: 120.4622, name: '斗南交流道', elevatedH: 0.45 },
    { km: 250.3, lat: 23.6068, lon: 120.4492, name: '大林交流道', elevatedH: 0.45 },
    { km: 264.3, lat: 23.4892, lon: 120.4108, name: '嘉義交流道', elevatedH: 0.45 },
    { km: 270.4, lat: 23.4375, lon: 120.3862, name: '水上交流道', elevatedH: 0.45 },
    { km: 288.4, lat: 23.3105, lon: 120.2952, name: '新營交流道', elevatedH: 0.45 },
    { km: 303.7, lat: 23.1842, lon: 120.2442, name: '麻豆交流道', elevatedH: 0.45 },
    { km: 311.1, lat: 23.1225, lon: 120.2285, name: '安定交流道', elevatedH: 0.45 },
    { km: 319.6, lat: 23.0418, lon: 120.2452, name: '永康交流道', elevatedH: 0.45 },
    { km: 327.4, lat: 22.9718, lon: 120.2492, name: '台南仁德交流道', elevatedH: 0.45 },
    { km: 338.2, lat: 22.8758, lon: 120.2648, name: '路竹科學園區', elevatedH: 0.45 },
    { km: 349.1, lat: 22.7905, lon: 120.3112, name: '岡山交流道', elevatedH: 0.45 },
    { km: 356.2, lat: 22.7288, lon: 120.3268, name: '楠梓交流道', elevatedH: 0.45 },
    { km: 362.4, lat: 22.6715, lon: 120.3265, name: '鼎金系統 (國10)', elevatedH: 2.2 },
    { km: 367.4, lat: 22.6265, lon: 120.3335, name: '高雄中正交流道', elevatedH: 0.45 },
    { km: 370.2, lat: 22.5998, lon: 120.3328, name: '五甲系統', elevatedH: 0.8 },
    { km: 372.7, lat: 22.5835, lon: 120.3248, name: '高雄端 (372.7K 終點)', elevatedH: 0.45 }
  ];

  const ROAD_HALF_W = 17.25; // 34.5m wide divided 6-lane freeway deck
  const STREAM_RADIUS = 3400;
  const REBUILD_MOVE_M = 450;
  const TRAFFIC_COUNT = 24;
  const LANE_CENTERS = [3.025, 6.775, 10.525]; // Inner fast, middle, outer slow/truck/bus lanes
  const MEDIAN_HALF_WIDTH = 0.475;
  const RAIL_OFFSET = ROAD_HALF_W - 0.15;
  const RAIL_HALF_WIDTH = 0.12;
  const TRAFFIC_ACTIVE_RADIUS_M = 1150;
  const TRAFFIC_SPAWN_MIN_M = 170;
  const TRAFFIC_SPAWN_MAX_M = 940;

  let nodes = [];
  let segments = [];
  let spatialBuckets = new Map();
  let streamGroup = null;
  let pendingStream = null;
  let trafficGroup = null;
  let lastBuildPos = { x: 1e9, z: 1e9 };
  let lastBuildGroundY = -1e9;
  let lastRenderedGround = null;
  let lastDrawnSegments = 0;
  let built = false;
  let sharedMats = null;
  const signTexCache = new Map();
  const trafficCars = [];

  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (
      (2 * p1) +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3
    );
  }

  function bucketKey(bx, bz) {
    return `${bx}_${bz}`;
  }

  function addSegToBuckets(seg) {
    const BUCKET = 500;
    const minBx = Math.floor(Math.min(seg.ax, seg.bx) / BUCKET);
    const maxBx = Math.floor(Math.max(seg.ax, seg.bx) / BUCKET);
    const minBz = Math.floor(Math.min(seg.az, seg.bz) / BUCKET);
    const maxBz = Math.floor(Math.max(seg.az, seg.bz) / BUCKET);
    for (let bx = minBx; bx <= maxBx; bx++) {
      for (let bz = minBz; bz <= maxBz; bz++) {
        const key = bucketKey(bx, bz);
        let list = spatialBuckets.get(key);
        if (!list) {
          list = [];
          spatialBuckets.set(key, list);
        }
        list.push(seg);
      }
    }
  }

  function syncSegmentFromNodes(seg) {
    const na = nodes[seg.nodeA];
    const nb = nodes[seg.nodeB];
    if (!na || !nb) return;
    seg.ya = na.smoothY;
    seg.yb = nb.smoothY;
    seg.groundMid = (na.groundY + nb.groundY) * 0.5;
    seg.my = (seg.ya + seg.yb) * 0.5;
    seg.slope = Math.atan2(seg.yb - seg.ya, seg.len || 1);
    seg.elevSampled = true;
  }

  // Sample terrain across [startNode..endNode] (with generous smoothing pad) and apply 10-pass
  // parabolic vertical-curve smoothing so hill crests, dips, and viaduct ramps form real highway arcs
  // with ZERO sharp angular grade breaks.
  function smoothNodeElevations(startNode, endNode, renderedGround) {
    if (!nodes.length) return;
    const nLen = nodes.length;
    const lo = Math.max(0, startNode - 16);
    const hi = Math.min(nLen - 1, endNode + 16);
    const count = hi - lo + 1;
    if (count <= 0) return;

    const yBuf = new Float64Array(count);
    const tmp = new Float64Array(count);
    const hasGround = typeof renderedGround === 'function';

    for (let k = 0; k < count; k++) {
      const nd = nodes[lo + k];
      let baseG = hasGround ? renderedGround(nd.x, nd.z) : nd.groundY;
      if (!Number.isFinite(baseG)) baseG = 10;
      if (hasGround) {
        const gL = renderedGround(nd.x - nd.rx * (ROAD_HALF_W + 0.8), nd.z - nd.rz * (ROAD_HALF_W + 0.8));
        const gR = renderedGround(nd.x + nd.rx * (ROAD_HALF_W + 0.8), nd.z + nd.rz * (ROAD_HALF_W + 0.8));
        if (Number.isFinite(gL) && gL > baseG) baseG = gL;
        if (Number.isFinite(gR) && gR > baseG) baseG = gR;
      }
      nd.groundY = baseG;
      yBuf[k] = baseG + nd.elevatedH;
    }

    // 10 passes of parabolic [0.25, 0.5, 0.25] smoothing for silky real-world vertical crest/sag curves
    for (let pass = 0; pass < 10; pass++) {
      tmp[0] = yBuf[0];
      tmp[count - 1] = yBuf[count - 1];
      for (let k = 1; k < count - 1; k++) {
        tmp[k] = 0.25 * yBuf[k - 1] + 0.5 * yBuf[k] + 0.25 * yBuf[k + 1];
      }
      for (let k = 0; k < count; k++) {
        const nd = nodes[lo + k];
        // Keep road deck safely above terrain & cross-slopes
        if (pass < 4 && nd.elevatedH < 2.0) {
          yBuf[k] = Math.max(tmp[k], nd.groundY + 0.34);
        } else {
          yBuf[k] = Math.max(tmp[k], nd.groundY + 0.22);
        }
      }
    }

    // Convex ridge chord clearance across shoulders so mid-segments never clip hills
    if (hasGround && count >= 2) {
      for (let k = 0; k < count - 1; k++) {
        const nA = nodes[lo + k], nB = nodes[lo + k + 1];
        const rxM = (nA.rx + nB.rx) * 0.5, rzM = (nA.rz + nB.rz) * 0.5;
        let maxDef = 0;
        for (const t of [0.33, 0.67]) {
          const px = nA.x + (nB.x - nA.x) * t, pz = nA.z + (nB.z - nA.z) * t;
          const gC = renderedGround(px, pz);
          const gL = renderedGround(px - rxM * ROAD_HALF_W, pz - rzM * ROAD_HALF_W);
          const gR = renderedGround(px + rxM * ROAD_HALF_W, pz + rzM * ROAD_HALF_W);
          const req = Math.max(Number.isFinite(gC) ? gC : -1e9, Number.isFinite(gL) ? gL : -1e9, Number.isFinite(gR) ? gR : -1e9) + 0.24;
          const def = req - (yBuf[k] + (yBuf[k + 1] - yBuf[k]) * t);
          if (def > maxDef) maxDef = def;
        }
        if (maxDef > 0) {
          yBuf[k] += maxDef + 0.06;
          yBuf[k + 1] += maxDef + 0.06;
        }
      }
    }

    for (let k = 0; k < count; k++) {
      const nd = nodes[lo + k];
      nd.smoothY = yBuf[k];
      nd.groundSampled = hasGround;
    }

    const segLo = Math.max(0, lo);
    const segHi = Math.min(segments.length - 1, hi);
    for (let i = segLo; i <= segHi; i++) {
      syncSegmentFromNodes(segments[i]);
    }
  }

  function ensureBuilt(lonLatToWorld, renderedGround) {
    if (typeof renderedGround === 'function') lastRenderedGround = renderedGround;
    if (built && segments.length > 0) return true;
    const proj = typeof lonLatToWorld === 'function'
      ? lonLatToWorld
      : (typeof root !== 'undefined' && typeof root.geoPoint === 'function'
        ? (lon, lat) => root.geoPoint(lat, lon)
        : null);
    if (typeof proj !== 'function') return false;

    const worldPts = N1_WAYPOINTS.map((w) => {
      const p = proj(w.lon, w.lat);
      return {
        km: w.km,
        x: p.x,
        z: p.z,
        name: w.name,
        elevatedH: w.elevatedH || 0.45
      };
    });

    // Intermediate shaping points preserve interchange positions while varying curve radius.
    const bends = [[36.9, 0.23, 55], [38.7, 0.54, -48], [40.0, 0.79, -105]];
    const start = worldPts.findIndex(p => p.km === 35.8);
    const a = worldPts[start], b = worldPts[start + 1];
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz) || 1;
    worldPts.splice(start + 1, 0, ...bends.map(([km, t, offset]) => ({
      km, x: a.x + dx * t + dz / length * offset, z: a.z + dz * t - dx / length * offset,
      elevatedH: a.elevatedH + (b.elevatedH - a.elevatedH) * t, name: a.name, shaping: true
    })));
    const dense = [];
    for (let i = 0; i < worldPts.length - 1; i++) {
      const p0 = worldPts[Math.max(0, i - 1)];
      const p1 = worldPts[i];
      const p2 = worldPts[i + 1];
      const p3 = worldPts[Math.min(worldPts.length - 1, i + 2)];
      const dist = Math.hypot(p2.x - p1.x, p2.z - p1.z);
      // High-density ~24m spline subdivision for smooth real-world highway horizontal arcs (zero polygonal kinks)
      const subSteps = Math.max(12, Math.round(dist / 24));
      for (let s = 0; s < subSteps; s++) {
        const t = s / subSteps;
        dense.push({
          x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
          z: catmullRom(p0.z, p1.z, p2.z, p3.z, t),
          km: p1.km + (p2.km - p1.km) * t,
          elevatedH: Math.max(0.4, catmullRom(p0.elevatedH, p1.elevatedH, p2.elevatedH, p3.elevatedH, t)),
          interchange: t < 0.25 ? p1.name : (t > 0.75 ? p2.name : `${p1.name} – ${p2.name}`),
          isInterchangeNode: s === 0 && !p1.shaping
        });
      }
    }
    const lastW = worldPts[worldPts.length - 1];
    dense.push({
      x: lastW.x, z: lastW.z, km: lastW.km, elevatedH: Math.max(0.4, lastW.elevatedH),
      interchange: lastW.name, isInterchangeNode: true
    });

    // Build shared polyline nodes (filter degenerate zero-length duplicates)
    nodes = [];
    for (let i = 0; i < dense.length; i++) {
      const pt = dense[i];
      if (nodes.length > 0) {
        const prev = nodes[nodes.length - 1];
        if (Math.hypot(pt.x - prev.x, pt.z - prev.z) < 1.0) continue;
      }
      nodes.push({
        x: pt.x,
        z: pt.z,
        km: pt.km,
        elevatedH: pt.elevatedH,
        groundY: 10,
        smoothY: 10 + pt.elevatedH,
        groundSampled: false,
        rx: 1,
        rz: 0,
        interchange: pt.interchange,
        isInterchangeNode: pt.isInterchangeNode
      });
    }

    // Compute smooth averaged right-hand normal (rx, rz) at every node so adjacent segments share exact vertices
    for (let i = 0; i < nodes.length; i++) {
      let rx = 0;
      let rz = 0;
      if (i > 0) {
        const dx = nodes[i].x - nodes[i - 1].x;
        const dz = nodes[i].z - nodes[i - 1].z;
        const l = Math.hypot(dx, dz) || 1;
        rx += dz / l;
        rz += -dx / l;
      }
      if (i < nodes.length - 1) {
        const dx = nodes[i + 1].x - nodes[i].x;
        const dz = nodes[i + 1].z - nodes[i].z;
        const l = Math.hypot(dx, dz) || 1;
        rx += dz / l;
        rz += -dx / l;
      }
      const rl = Math.hypot(rx, rz);
      if (rl > 0.05) {
        nodes[i].rx = rx / rl;
        nodes[i].rz = rz / rl;
      } else if (i < nodes.length - 1) {
        const dx = nodes[i + 1].x - nodes[i].x;
        const dz = nodes[i + 1].z - nodes[i].z;
        const l = Math.hypot(dx, dz) || 1;
        nodes[i].rx = dz / l;
        nodes[i].rz = -dx / l;
      }
    }

    segments = [];
    spatialBuckets.clear();
    let totalDistM = 0;

    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 1) continue;
      const mx = (a.x + b.x) * 0.5;
      const mz = (a.z + b.z) * 0.5;
      const elevOffset = Math.max(0.4, (a.elevatedH + b.elevatedH) * 0.5);
      const yaw = Math.atan2(dx, dz);

      const seg = {
        idx: segments.length,
        nodeA: i,
        nodeB: i + 1,
        ax: a.x, az: a.z, bx: b.x, bz: b.z,
        mx, my: a.smoothY, mz, groundMid: 10,
        ya: a.smoothY, yb: b.smoothY,
        elevA: a.elevatedH, elevB: b.elevatedH,
        elevSampled: false,
        len, cumDistM: totalDistM, dx, dz,
        yaw, slope: 0,
        elevOffset,
        km: (a.km + b.km) * 0.5,
        interchange: a.interchange,
        isInterchangeNode: a.isInterchangeNode,
        southHdg: Math.atan2(-dx, -dz),
        northHdg: Math.atan2(dx, dz)
      };
      totalDistM += len;
      segments.push(seg);
      addSegToBuckets(seg);
    }

    if (lastRenderedGround && nodes.length > 0) {
      smoothNodeElevations(0, nodes.length - 1, lastRenderedGround);
    }

    built = segments.length > 0;
    return built;
  }

  function findNearestSegment(x, z, maxDist = 28) {
    if (!built && typeof root !== 'undefined' && typeof root.geoPoint === 'function') {
      ensureBuilt(null, lastRenderedGround);
    }
    if (!built || segments.length === 0) return null;
    const BUCKET = 500;
    const bRad = Math.max(1, Math.ceil(maxDist / BUCKET));
    const bkx = Math.floor(x / BUCKET);
    const bkz = Math.floor(z / BUCKET);
    let best = null;
    let bestD2 = maxDist * maxDist;
    let bestAlong = 0.5;
    let bestLat = 0;

    for (let ox = -bRad; ox <= bRad; ox++) {
      for (let oz = -bRad; oz <= bRad; oz++) {
        const list = spatialBuckets.get(bucketKey(bkx + ox, bkz + oz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const seg = list[i];
          const apx = x - seg.ax;
          const apz = z - seg.az;
          const l2 = seg.dx * seg.dx + seg.dz * seg.dz;
          const t = Math.max(0, Math.min(1, (apx * seg.dx + apz * seg.dz) / (l2 || 1)));
          const px = seg.ax + seg.dx * t;
          const pz = seg.az + seg.dz * t;
          const rx = x - px;
          const rz = z - pz;
          const d2 = rx * rx + rz * rz;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = seg;
            bestAlong = t;
            bestLat = (rx * seg.dz - rz * seg.dx) / (seg.len || 1);
          }
        }
      }
    }
    if (!best) return null;
    return { seg: best, dist: Math.sqrt(bestD2), t: bestAlong, lateral: bestLat };
  }

  function isNearRoad(x, z, extraMarginM = 16) {
    if (!built && typeof root !== 'undefined' && typeof root.geoPoint === 'function') {
      ensureBuilt(null, lastRenderedGround);
    }
    if (!built || segments.length === 0) return false;
    const margin = Number.isFinite(extraMarginM) ? extraMarginM : 16;
    const maxDist = ROAD_HALF_W + margin;
    if (maxDist <= 0) return false;
    const maxD2 = maxDist * maxDist;
    const BUCKET = 500;
    const bRad = Math.max(1, Math.ceil(maxDist / BUCKET));
    const bkx = Math.floor(x / BUCKET);
    const bkz = Math.floor(z / BUCKET);

    for (let ox = -bRad; ox <= bRad; ox++) {
      for (let oz = -bRad; oz <= bRad; oz++) {
        const list = spatialBuckets.get(bucketKey(bkx + ox, bkz + oz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const seg = list[i];
          const apx = x - seg.ax;
          const apz = z - seg.az;
          const l2 = seg.dx * seg.dx + seg.dz * seg.dz;
          const t = Math.max(0, Math.min(1, (apx * seg.dx + apz * seg.dz) / (l2 || 1)));
          const rx = x - (seg.ax + seg.dx * t);
          const rz = z - (seg.az + seg.dz * t);
          if (rx * rx + rz * rz <= maxD2) return true;
        }
      }
    }
    return false;
  }

  function sampleRoadSurface(x, z) {
    const hit = findNearestSegment(x, z, ROAD_HALF_W + 3.0);
    if (!hit || Math.abs(hit.lateral) > ROAD_HALF_W) return { onRoad: false, deckY: -1e6, km: 0, directionHint: '', interchange: '', elevatedH: 0, halfW: ROAD_HALF_W };
    const { seg, lateral, t } = hit;
    if (lastRenderedGround && (!seg.elevSampled || !nodes[seg.nodeA]?.groundSampled)) {
      smoothNodeElevations(seg.nodeA, seg.nodeB, lastRenderedGround);
    }
    const interpY = Number.isFinite(seg.ya) ? (seg.ya + (seg.yb - seg.ya) * t) : seg.my;
    const elevNow = Math.max(seg.elevOffset || 0, Number.isFinite(seg.groundMid) ? (interpY - seg.groundMid) : 0);
    return {
      onRoad: true,
      deckY: interpY + 0.14,
      km: Number(seg.km.toFixed(1)),
      directionHint: lateral < 0 ? '南下' : '北上',
      interchange: seg.interchange,
      segIdx: seg.idx,
      elevatedH: elevNow,
      halfW: ROAD_HALF_W,
      lateral,
      seg
    };
  }

  function getGantrySignTexture(THREE, title, subtitle) {
    const key = title + '|' + subtitle;
    if (signTexCache.has(key)) return signTexCache.get(key);
    if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;

    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d');
    if (!g) return null;

    // Taiwan Highway Bureau green gantry panel
    g.fillStyle = '#046a38';
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.strokeRect(6, 6, 500, 116);

    // National Freeway No. 1 Plum Blossom Emblem (梅花1)
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k * 2 * Math.PI) / 5 - Math.PI / 2;
      g.arc(62 + Math.cos(a) * 14, 64 + Math.sin(a) * 14, 15, 0, Math.PI * 2);
    }
    g.fill();
    g.fillStyle = '#046a38';
    g.font = 'bold 28px system-ui,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('1', 62, 65);

    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.font = 'bold 34px system-ui,"Noto Sans TC",sans-serif';
    g.fillText(title.slice(0, 14), 112, 48);
    g.fillStyle = '#fde047';
    g.font = 'bold 22px ui-monospace,system-ui,sans-serif';
    g.fillText(subtitle.slice(0, 26), 112, 90);

    const tex = new THREE.CanvasTexture(c);
    signTexCache.set(key, tex);
    return tex;
  }

  function createPhotorealAsphaltPBR(THREE) {
    if (typeof document === 'undefined' || !THREE.CanvasTexture) {
      return { map: null, bumpMap: null, roughnessMap: null };
    }
    const size = 512;
    const albedoC = document.createElement('canvas');
    const bumpC = document.createElement('canvas');
    const roughC = document.createElement('canvas');
    albedoC.width = bumpC.width = roughC.width = size;
    albedoC.height = bumpC.height = roughC.height = size;
    const gA = albedoC.getContext('2d');
    const gB = bumpC.getContext('2d');
    const gR = roughC.getContext('2d');
    if (!gA || !gB || !gR) return { map: null, bumpMap: null, roughnessMap: null };

    // Deterministic fast LCG for repeatable fine granite/bitumen aggregate micro-grain
    let seed = 0x51a7c93d;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const imgA = typeof gA.createImageData === 'function' ? gA.createImageData(size, size) : null;
    const imgB = typeof gB.createImageData === 'function' ? gB.createImageData(size, size) : null;
    const imgR = typeof gR.createImageData === 'function' ? gR.createImageData(size, size) : null;
    if (imgA && imgA.data && imgB && imgB.data && imgR && imgR.data && typeof gA.putImageData === 'function') {
      const dA = imgA.data, dB = imgB.data, dR = imgR.data;

      // Precompute subtle horizontal weathering & 6-lane tire-wear profile across 26m deck
      const laneCenters = [0.10, 0.23, 0.36, 0.64, 0.77, 0.90];
      const wearProfile = new Float32Array(size);
      const shoulderProfile = new Float32Array(size);
      for (let x = 0; x < size; x++) {
        const u = x / size;
        let wear = 0;
        for (let l = 0; l < laneCenters.length; l++) {
          const lc = laneCenters[l];
          // Twin rubber tire wheel-paths inside each lane
          const dL = (u - (lc - 0.022)) / 0.017;
          const dR = (u - (lc + 0.022)) / 0.017;
          wear += Math.exp(-dL * dL) + Math.exp(-dR * dR);
        }
        wearProfile[x] = Math.min(1, wear * 0.92);
        // Subtle darker road-grime AO along central median & outer shoulders
        const medD = Math.abs(u - 0.5) / 0.055;
        const edgeD = Math.min(u, 1 - u) / 0.055;
        shoulderProfile[x] = Math.exp(-medD * medD) * 0.6 + Math.exp(-edgeD * edgeD) * 0.55;
      }

      for (let y = 0; y < size; y++) {
        const yWave = Math.sin(y * 0.02454) * 4.5 + Math.cos(y * 0.07363) * 2.5;
        const rowOff = y * size * 4;
        for (let x = 0; x < size; x++) {
          const r1 = rand();
          const r2 = rand();
          const wear = wearProfile[x];
          const grime = shoulderProfile[x];
          // Fine granite & basalt mineral speckle grain
          let grain = (r1 - 0.5) * 24 + (r2 - 0.5) * 14;
          if (r1 > 0.965) grain += 26; // pale quartz aggregate fleck
          else if (r1 < 0.04) grain -= 18; // dark bitumen pocket
          const patch = Math.sin(x * 0.04908 + y * 0.03681) * 5.0 + yWave;

          // Albedo: weathered charcoal asphalt (#30343b) darkened along rubber tire tracks & shoulder grime
          const baseLum = 52 + patch + grain * 0.72 - wear * 12.5 - grime * 9.0;
          const idx = rowOff + x * 4;
          dA[idx] = Math.max(16, Math.min(125, baseLum * 0.96));
          dA[idx + 1] = Math.max(18, Math.min(128, baseLum * 0.99));
          dA[idx + 2] = Math.max(20, Math.min(134, baseLum * 1.05));
          dA[idx + 3] = 255;

          // Bump: fine tactile aggregate height (slightly smoothed in heavy tire-wear tracks)
          const bumpV = Math.max(0, Math.min(255, 128 + grain * (2.6 - wear * 0.7) + patch * 1.4));
          dB[idx] = dB[idx + 1] = dB[idx + 2] = bumpV;
          dB[idx + 3] = 255;

          // Roughness: polished tire tracks reflect golden-hour sun (~0.52), shoulders rougher (~0.88)
          const roughV = Math.max(70, Math.min(242, 188 - wear * 54 + grime * 26 + (r2 - 0.5) * 28));
          dR[idx] = dR[idx + 1] = dR[idx + 2] = roughV;
          dR[idx + 3] = 255;
        }
      }
      gA.putImageData(imgA, 0, 0);
      gB.putImageData(imgB, 0, 0);
      gR.putImageData(imgR, 0, 0);
    } else {
      gA.fillStyle = '#2d3138'; gA.fillRect(0, 0, size, size);
      gB.fillStyle = '#808080'; gB.fillRect(0, 0, size, size);
      gR.fillStyle = '#b4b4b4'; gR.fillRect(0, 0, size, size);
    }

    // Subtle longitudinal paving seams & faint tar-sealed micro-cracks
    const drawTarCrack = (sx, sy, steps, stepLen, baseAng) => {
      let cx = sx, cy = sy, ang = baseAng;
      const pts = [[cx, cy]];
      for (let k = 0; k < steps; k++) {
        ang += (rand() - 0.5) * 0.65;
        cx += Math.cos(ang) * stepLen;
        cy += Math.sin(ang) * stepLen;
        pts.push([cx, cy]);
      }
      const strokePath = (ctx, color, lw) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
        ctx.stroke();
      };
      strokePath(gA, 'rgba(14, 16, 20, 0.58)', 1.4);
      strokePath(gB, 'rgba(42, 42, 42, 0.72)', 1.5);
      strokePath(gR, 'rgba(82, 82, 82, 0.68)', 1.8); // Glossy bitumen tar seal catches sunlight
    };
    for (let c = 0; c < 14; c++) {
      drawTarCrack(rand() * size, rand() * size, 8 + Math.floor(rand() * 8), 7 + rand() * 8, (rand() - 0.5) * 1.4 + (c % 2 ? Math.PI * 0.5 : 0));
    }
    // Faint transverse expansion joint seams
    for (const jy of [128, 384]) {
      gA.fillStyle = 'rgba(18, 20, 24, 0.34)'; gA.fillRect(0, jy, size, 1.5);
      gB.fillStyle = 'rgba(65, 65, 65, 0.55)'; gB.fillRect(0, jy, size, 1.5);
      gR.fillStyle = 'rgba(100, 100, 100, 0.45)'; gR.fillRect(0, jy, size, 2);
    }

    const prepTex = (canvas, isColor) => {
      const t = new THREE.CanvasTexture(canvas);
      if (THREE.RepeatWrapping) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (isColor && 'SRGBColorSpace' in THREE) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    return {
      map: prepTex(albedoC, true),
      bumpMap: prepTex(bumpC, false),
      roughnessMap: prepTex(roughC, false)
    };
  }

  function createWeatheredConcretePBR(THREE, isBarrier) {
    if (typeof document === 'undefined' || !THREE.CanvasTexture) {
      return { map: null, bumpMap: null };
    }
    const size = 256;
    const cA = document.createElement('canvas');
    const cB = document.createElement('canvas');
    cA.width = cB.width = size;
    cA.height = cB.height = size;
    const gA = cA.getContext('2d');
    const gB = cB.getContext('2d');
    if (!gA || !gB) return { map: null, bumpMap: null };

    const baseHex = isBarrier ? '#8f9397' : '#7c8186';
    gA.fillStyle = baseHex;
    gA.fillRect(0, 0, size, size);
    gB.fillStyle = '#808080';
    gB.fillRect(0, 0, size, size);

    let seed = isBarrier ? 0x2c4e8a11 : 0x77b3d109;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Weathered concrete aggregate blotches & rain streaks
    for (let i = 0; i < 220; i++) {
      const px = rand() * size, py = rand() * size;
      const rw = 3 + rand() * 17, rh = 2 + rand() * 12;
      const dark = rand() < 0.55;
      gA.fillStyle = dark ? `rgba(54,56,58,${(0.05 + rand() * 0.09).toFixed(3)})` : `rgba(176,178,176,${(0.04 + rand() * 0.07).toFixed(3)})`;
      gA.fillRect(px, py, rw, rh);
      gB.fillStyle = dark ? 'rgba(95,95,95,0.18)' : 'rgba(165,165,165,0.16)';
      gB.fillRect(px, py, rw, rh);
    }
    // Vertical rain-wash streaks & formwork seams
    for (let s = 0; s < 24; s++) {
      const sx = rand() * size;
      gA.fillStyle = `rgba(42,45,48,${(0.06 + rand() * 0.11).toFixed(3)})`;
      gA.fillRect(sx, 0, 1.5 + rand() * 3, size * (0.4 + rand() * 0.6));
    }
    for (const seam of [64, 128, 192]) {
      gA.fillStyle = 'rgba(34,36,40,0.28)'; gA.fillRect(0, seam, size, 1.5);
      gB.fillStyle = 'rgba(55,55,55,0.6)'; gB.fillRect(0, seam, size, 1.5);
    }
    // Base ambient-occlusion road-spray grime along lower & edge strips
    const aoGrad = typeof gA.createLinearGradient === 'function' ? gA.createLinearGradient(0, 0, size, 0) : null;
    if (aoGrad && typeof aoGrad.addColorStop === 'function') {
      aoGrad.addColorStop(0, 'rgba(26, 28, 30, 0.44)');
      aoGrad.addColorStop(0.18, 'rgba(26, 28, 30, 0.10)');
      aoGrad.addColorStop(0.82, 'rgba(26, 28, 30, 0.10)');
      aoGrad.addColorStop(1, 'rgba(26, 28, 30, 0.44)');
      gA.fillStyle = aoGrad;
      gA.fillRect(0, 0, size, size);
    }

    const prep = (cv, isColor) => {
      const t = new THREE.CanvasTexture(cv);
      if (THREE.RepeatWrapping) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (isColor && 'SRGBColorSpace' in THREE) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    return { map: prep(cA, true), bumpMap: prep(cB, false) };
  }

  function getSharedMaterials(THREE) {
    if (sharedMats) return sharedMats;
    const asphaltPbr = createPhotorealAsphaltPBR(THREE);
    const concretePbr = createWeatheredConcretePBR(THREE, false);
    const barrierPbr = createWeatheredConcretePBR(THREE, true);
    sharedMats = {
      asphalt: new THREE.MeshStandardMaterial({
        color: asphaltPbr.map ? 0xffffff : 0x2a2e35,
        map: asphaltPbr.map,
        bumpMap: asphaltPbr.bumpMap,
        bumpScale: 0.08,
        roughnessMap: asphaltPbr.roughnessMap,
        roughness: 0.62,
        metalness: 0.08,
        envMapIntensity: 0.95,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -3
      }),
      concrete: new THREE.MeshStandardMaterial({
        color: concretePbr.map ? 0xffffff : 0x7c8186,
        map: concretePbr.map,
        bumpMap: concretePbr.bumpMap,
        bumpScale: 0.06,
        roughness: 0.86,
        metalness: 0.04,
        envMapIntensity: 0.55
      }),
      barrier: new THREE.MeshStandardMaterial({
        color: barrierPbr.map ? 0xffffff : 0x909498,
        map: barrierPbr.map,
        bumpMap: barrierPbr.bumpMap,
        bumpScale: 0.05,
        roughness: 0.78,
        metalness: 0.05,
        envMapIntensity: 0.60
      }),
      yellowLine: new THREE.MeshStandardMaterial({ color: 0xe6b52e, roughness: 0.52, metalness: 0.04, envMapIntensity: 0.72, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 }),
      whiteLine: new THREE.MeshStandardMaterial({ color: 0xe2e6eb, roughness: 0.54, metalness: 0.04, envMapIntensity: 0.72, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 }),
      steel: new THREE.MeshStandardMaterial({ color: 0x838e9a, roughness: 0.42, metalness: 0.68, envMapIntensity: 0.95 }),
      lampHead: new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc145, emissiveIntensity: 1.6, roughness: 0.25 }),
      etcBanner: new THREE.MeshStandardMaterial({ color: 0x059669, emissive: 0x10b981, emissiveIntensity: 0.35, roughness: 0.3 }),
      etcLed: new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    };
    return sharedMats;
  }

  function createRibbonBuffers() {
    return { pos: [], nrm: [], uv: [] };
  }

  function pushQuad(buf, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, u0, v0, u1, v1) {
    buf.pos.push(
      ax, ay, az, bx, by, bz, cx, cy, cz,
      ax, ay, az, cx, cy, cz, dx, dy, dz
    );
    for (let k = 0; k < 6; k++) buf.nrm.push(nx, ny, nz);
    buf.uv.push(u0, v0, u0, v1, u1, v1, u0, v0, u1, v1, u1, v0);
  }

  // Emit continuous flat ribbon strip (top face +Y) along shared nodes [nA -> nB]
  function emitTopStrip(buf, nA, nB, offL, offR, dyTop, v0, v1) {
    const alx = nA.x + nA.rx * offL, alz = nA.z + nA.rz * offL;
    const arx = nA.x + nA.rx * offR, arz = nA.z + nA.rz * offR;
    const blx = nB.x + nB.rx * offL, blz = nB.z + nB.rz * offL;
    const brx = nB.x + nB.rx * offR, brz = nB.z + nB.rz * offR;
    const yA = nA.smoothY + dyTop;
    const yB = nB.smoothY + dyTop;
    pushQuad(buf, alx, yA, alz, blx, yB, blz, brx, yB, brz, arx, yA, arz, 0, 1, 0, 0, v0, 1, v1);
  }

  // Emit continuous 3D extruded prism ribbon (top + left side + right side, optional underside)
  function emitExtrudedRibbon(buf, nA, nB, offL, offR, dyBot, dyTop, v0, v1, withBottom = false) {
    const alx = nA.x + nA.rx * offL, alz = nA.z + nA.rz * offL;
    const arx = nA.x + nA.rx * offR, arz = nA.z + nA.rz * offR;
    const blx = nB.x + nB.rx * offL, blz = nB.z + nB.rz * offL;
    const brx = nB.x + nB.rx * offR, brz = nB.z + nB.rz * offR;
    const yAT = nA.smoothY + dyTop, yAB = nA.smoothY + dyBot;
    const yBT = nB.smoothY + dyTop, yBB = nB.smoothY + dyBot;
    const rxMid = (nA.rx + nB.rx) * 0.5;
    const rzMid = (nA.rz + nB.rz) * 0.5;
    const rLen = Math.hypot(rxMid, rzMid) || 1;
    const rnx = rxMid / rLen, rnz = rzMid / rLen;

    // Top face (+Y)
    pushQuad(buf, alx, yAT, alz, blx, yBT, blz, brx, yBT, brz, arx, yAT, arz, 0, 1, 0, 0, v0, 1, v1);
    // Right outer side (+R)
    pushQuad(buf, arx, yAB, arz, arx, yAT, arz, brx, yBT, brz, brx, yBB, brz, rnx, 0, rnz, 0, v0, 1, v1);
    // Left outer side (-R)
    pushQuad(buf, alx, yAB, alz, blx, yBB, blz, blx, yBT, blz, alx, yAT, alz, -rnx, 0, -rnz, 0, v0, 1, v1);
    if (withBottom) {
      pushQuad(buf, alx, yAB, alz, arx, yAB, arz, brx, yBB, brz, blx, yBB, blz, 0, -1, 0, 0, v0, 1, v1);
    }
  }

  // Emit flush dashed lane marking centered along segment [nA -> nB] (t0..t1)
  function emitDashStrip(buf, nA, nB, centerOff, halfW, dyTop, t0, t1) {
    const x0 = nA.x + (nB.x - nA.x) * t0;
    const z0 = nA.z + (nB.z - nA.z) * t0;
    const y0 = nA.smoothY + (nB.smoothY - nA.smoothY) * t0 + dyTop;
    const rx0 = nA.rx + (nB.rx - nA.rx) * t0;
    const rz0 = nA.rz + (nB.rz - nA.rz) * t0;
    const rl0 = Math.hypot(rx0, rz0) || 1;

    const x1 = nA.x + (nB.x - nA.x) * t1;
    const z1 = nA.z + (nB.z - nA.z) * t1;
    const y1 = nA.smoothY + (nB.smoothY - nA.smoothY) * t1 + dyTop;
    const rx1 = nA.rx + (nB.rx - nA.rx) * t1;
    const rz1 = nA.rz + (nB.rz - nA.rz) * t1;
    const rl1 = Math.hypot(rx1, rz1) || 1;

    const offL = centerOff - halfW;
    const offR = centerOff + halfW;
    pushQuad(
      buf,
      x0 + (rx0 / rl0) * offL, y0, z0 + (rz0 / rl0) * offL,
      x1 + (rx1 / rl1) * offL, y1, z1 + (rz1 / rl1) * offL,
      x1 + (rx1 / rl1) * offR, y1, z1 + (rz1 / rl1) * offR,
      x0 + (rx0 / rl0) * offR, y0, z0 + (rz0 / rl0) * offR,
      0, 1, 0, 0, 0, 1, 1
    );
  }

  function addRibbonMesh(THREE, grp, buf, mat, name) {
    if (!buf.pos.length) return null;
    const geo = new THREE.BufferGeometry();
    const BA = THREE.Float32BufferAttribute || THREE.BufferAttribute;
    if (THREE.Float32BufferAttribute) {
      geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.nrm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
    } else {
      geo.setAttribute('position', new BA(new Float32Array(buf.pos), 3));
      geo.setAttribute('normal', new BA(new Float32Array(buf.nrm), 3));
      geo.setAttribute('uv', new BA(new Float32Array(buf.uv), 2));
    }
    if (typeof geo.computeBoundingSphere === 'function') geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.receiveShadow = true;
    grp.add(mesh);
    return mesh;
  }

  function disposeStream(group) {
    group.parent?.remove(group);
    group.traverse((object) => {
      if (!object.userData?.sharedGeo) object.geometry?.dispose?.();
    });
  }

  function showStream(scene, group, drawn, cx, cz) {
    if (streamGroup) disposeStream(streamGroup);
    scene.add(group);
    streamGroup = group;
    lastDrawnSegments = drawn;
    ensureTrafficCluster(scene, cx, cz);
  }

  function refreshNear(scene, cx, cz, lonLatToWorld, renderedGround, prepareGroup = null) {
    if (typeof renderedGround === 'function') lastRenderedGround = renderedGround;
    if (!scene || typeof THREE === 'undefined') return 0;
    if (!ensureBuilt(lonLatToWorld, lastRenderedGround)) return 0;
    if (pendingStream) {
      pendingStream.viewerX = cx;
      pendingStream.viewerZ = cz;
      return lastDrawnSegments;
    }

    const curGroundY = typeof lastRenderedGround === 'function'
      ? (lastRenderedGround(cx, cz) || 0) + (lastRenderedGround(cx + 800, cz) || 0) * 0.25 + (lastRenderedGround(cx, cz + 800) || 0) * 0.25
      : 0;
    const groundChanged = Math.abs(curGroundY - lastBuildGroundY) > 0.35;
    if (!groundChanged && Math.hypot(cx - lastBuildPos.x, cz - lastBuildPos.z) < REBUILD_MOVE_M && streamGroup) {
      return lastDrawnSegments;
    }
    lastBuildPos = { x: cx, z: cz };
    lastBuildGroundY = curGroundY;

    const mats = getSharedMaterials(THREE);
    const grp = new THREE.Group();
    grp.name = 'Taiwan_N1_SunYatSen_Freeway_3D';

    const BUCKET = 500;
    const bRad = Math.ceil(STREAM_RADIUS / BUCKET) + 1;
    const bkx = Math.floor(cx / BUCKET);
    const bkz = Math.floor(cz / BUCKET);
    const r2Max = STREAM_RADIUS * STREAM_RADIUS;

    // Collect unique nearby segments sorted sequentially by idx so contiguous runs share exact vertices
    const seen = new Set();
    const nearbySegs = [];
    for (let ox = -bRad; ox <= bRad; ox++) {
      for (let oz = -bRad; oz <= bRad; oz++) {
        const list = spatialBuckets.get(bucketKey(bkx + ox, bkz + oz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          if (seen.has(s.idx)) continue;
          const dx = s.mx - cx;
          const dz = s.mz - cz;
          if (dx * dx + dz * dz > r2Max) continue;
          seen.add(s.idx);
          nearbySegs.push(s);
        }
      }
    }

    if (nearbySegs.length === 0) {
      showStream(scene, grp, 0, cx, cz);
      return 0;
    }

    nearbySegs.sort((a, b) => a.idx - b.idx);

    // Group into contiguous index runs and 2-pass smooth node elevations across each run
    const runs = [];
    let curRun = [nearbySegs[0]];
    for (let i = 1; i < nearbySegs.length; i++) {
      if (nearbySegs[i].idx === nearbySegs[i - 1].idx + 1) {
        curRun.push(nearbySegs[i]);
      } else {
        runs.push(curRun);
        curRun = [nearbySegs[i]];
      }
    }
    runs.push(curRun);

    for (let r = 0; r < runs.length; r++) {
      const run = runs[r];
      const startNode = run[0].nodeA;
      const endNode = run[run.length - 1].nodeB;
      if (lastRenderedGround) {
        smoothNodeElevations(startNode, endNode, lastRenderedGround);
      }
    }

    // Continuous shared-vertex BufferGeometry accumulators (ZERO jagged disconnected BoxGeometry planks!)
    const deckBuf = createRibbonBuffers();
    const medianBuf = createRibbonBuffers();
    const yellowBuf = createRibbonBuffers();
    const whiteBuf = createRibbonBuffers();
    const railBuf = createRibbonBuffers();
    const girderBuf = createRibbonBuffers();

    const useInst = typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
    const postH = 7.4;
    const archH = 6.8;
    const structGeos = useInst ? (refreshNear._geos || (refreshNear._geos = {
      pier: new THREE.CylinderGeometry(1.05, 1.25, 1, 8),
      pole: new THREE.CylinderGeometry(0.12, 0.18, 9.2, 6),
      arm: new THREE.BoxGeometry(5.6, 0.16, 0.16),
      bulb: new THREE.BoxGeometry(0.75, 0.18, 0.38),
      railPost: new THREE.BoxGeometry(0.14, 0.74, 0.11),
      gantryPost: new THREE.CylinderGeometry(0.24, 0.28, postH, 6),
      gantryBeam: new THREE.BoxGeometry(ROAD_HALF_W * 2 + 1.4, 0.45, 0.45),
      etcCol: new THREE.BoxGeometry(0.55, archH, 0.55),
      etcTruss: new THREE.BoxGeometry(ROAD_HALF_W * 2 + 1.2, 1.35, 0.9),
      etcSensor: new THREE.BoxGeometry(1.1, 0.28, 0.35),
      board: new THREE.BoxGeometry(11.5, 2.8, 0.25)
    })) : null;
    const batches = useInst ? {
      pier: [], pole: [], arm: [], bulb: [], railPost: [],
      gantryPost: [], gantryBeam: [],
      etcCol: [], etcTruss: [], etcSensor: []
    } : null;
    const _up = useInst ? new THREE.Vector3(0, 1, 0) : null;
    const _idQ = useInst ? new THREE.Quaternion() : null;
    const _q = useInst ? new THREE.Quaternion() : null;
    const _p = useInst ? new THREE.Vector3() : null;
    const _off = useInst ? new THREE.Vector3() : null;
    const _sc = useInst ? new THREE.Vector3(1, 1, 1) : null;
    const _scUnit = useInst ? new THREE.Vector3(1, 1, 1) : null;
    const pushBatch = (arr, mx, my, mz, yaw, lx, ly, lz, sy = 1) => {
      const m = new THREE.Matrix4();
      _q.setFromAxisAngle(_up, yaw);
      _off.set(lx, ly, lz).applyQuaternion(_q);
      _p.set(mx + _off.x, my + _off.y, mz + _off.z);
      if (sy === 1) m.compose(_p, _q, _scUnit);
      else {
        _sc.set(1, sy, 1);
        m.compose(_p, yaw === 0 ? _idQ : _q, _sc);
      }
      arr.push(m);
    };

    let drawn = 0;
    for (let r = 0; r < runs.length; r++) {
      const run = runs[r];
      let cumDist = 0;
      for (let i = 0; i < run.length; i++) {
        const s = run[i];
        const nA = nodes[s.nodeA];
        const nB = nodes[s.nodeB];
        if (!nA || !nB) continue;

        const v0 = cumDist / 28;
        const v1 = (cumDist + s.len) / 28;
        cumDist += s.len;

        // 1. 26m Wide Continuous 6-Lane Asphalt Deck Ribbon (top exactly at smoothY + 0.14 matching sampleRoadSurface)
        emitExtrudedRibbon(deckBuf, nA, nB, -ROAD_HALF_W, ROAD_HALF_W, s.elevOffset > 3.0 ? -0.35 : -0.95, 0.14, v0, v1, false);

        // 2. Continuous Central New Jersey Concrete Median Barrier
        emitExtrudedRibbon(medianBuf, nA, nB, -MEDIAN_HALF_WIDTH, MEDIAN_HALF_WIDTH, 0.14, 0.98, v0, v1, false);

        // 3. Continuous Double Yellow Inner Lines, Outer White Shoulder Lines, W-Beam Guardrails & Flush Lane Dashes
        for (const side of [-1, 1]) {
          const yCenter = side * 1.15;
          emitTopStrip(yellowBuf, nA, nB, yCenter - 0.09, yCenter + 0.09, 0.175, v0, v1);

          const eCenter = side * 12.4;
          emitTopStrip(whiteBuf, nA, nB, eCenter - 0.11, eCenter + 0.11, 0.175, v0, v1);

          const railCenter = side * RAIL_OFFSET;
          // Raised steel rail with rolled edges, backed by posts in the near view.
          emitExtrudedRibbon(railBuf, nA, nB, railCenter - 0.067, railCenter + 0.067, 0.53, 0.86, v0, v1, false);
          for (const y of [0.56, 0.79]) {
            emitExtrudedRibbon(railBuf, nA, nB, railCenter - RAIL_HALF_WIDTH, railCenter + RAIL_HALF_WIDTH, y, y + 0.035, v0, v1, false);
          }
          if (useInst && Math.hypot(s.mx - cx, s.mz - cz) < 710) {
            const end = s.cumDistM + s.len;
            for (let d = Math.ceil(s.cumDistM / 6) * 6; d < end; d += 6) {
              const t = (d - s.cumDistM) / s.len;
              const offset = railCenter + side * 0.045;
              const x = nA.x + (nB.x - nA.x) * t + (nA.rx + (nB.rx - nA.rx) * t) * offset;
              const z = nA.z + (nB.z - nA.z) * t + (nA.rz + (nB.rz - nA.rz) * t) * offset;
              pushBatch(batches.railPost, x, nA.smoothY + (nB.smoothY - nA.smoothY) * t, z, s.yaw, 0, 0.49, 0);
            }
          }

          for (const laneOff of [4.9, 8.65]) {
            emitDashStrip(whiteBuf, nA, nB, side * laneOff, 0.08, 0.175, 0.24, 0.76);
          }
        }

        // 4. Continuous Elevated Viaduct Concrete Box Girder + Plumb Twin Piers (五楊高架 / 圓山高架 / 汐止高架)
        if (s.elevOffset > 3.0) {
          emitExtrudedRibbon(girderBuf, nA, nB, -ROAD_HALF_W * 0.825, ROAD_HALF_W * 0.825, -2.35, -0.30, v0, v1, true);

          if (s.idx % 2 === 0) {
            const pierH = s.elevOffset + 8.0;
            const rnx = (nA.rx + nB.rx) * 0.5;
            const rnz = (nA.rz + nB.rz) * 0.5;
            const rLen = Math.hypot(rnx, rnz) || 1;
            const ux = rnx / rLen, uz = rnz / rLen;
            for (const sx of [-6.2, 6.2]) {
              if (useInst) {
                pushBatch(batches.pier, s.mx + ux * sx, s.my - 2.0 - pierH * 0.5, s.mz + uz * sx, 0, 0, 0, 0, pierH);
              } else {
                const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, pierH, 8), mats.concrete);
                pier.position.set(s.mx + ux * sx, s.my - 2.0 - pierH * 0.5, s.mz + uz * sx);
                grp.add(pier);
              }
            }
          }
        }

        // 5. Median Double-Arm Streetlight Poles every 2 segments (plumb vertical)
        if (s.idx % 2 === 0) {
          if (useInst) {
            const baseY = s.my + 0.14;
            pushBatch(batches.pole, s.mx, baseY, s.mz, s.yaw, 0, 4.6, 0);
            pushBatch(batches.arm, s.mx, baseY, s.mz, s.yaw, 0, 9.0, 0);
            pushBatch(batches.bulb, s.mx, baseY, s.mz, s.yaw, -2.7, 8.85, 0);
            pushBatch(batches.bulb, s.mx, baseY, s.mz, s.yaw, 2.7, 8.85, 0);
          } else {
            const poleGrp = new THREE.Group();
            poleGrp.position.set(s.mx, s.my + 0.14, s.mz);
            poleGrp.rotation.y = s.yaw;
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 9.2, 6), mats.steel);
            pole.position.set(0, 4.6, 0);
            poleGrp.add(pole);
            const arm = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.16), mats.steel);
            arm.position.set(0, 9.0, 0);
            poleGrp.add(arm);
            for (const lx of [-2.7, 2.7]) {
              const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.38), mats.lampHead);
              bulb.position.set(lx, 8.85, 0);
              poleGrp.add(bulb);
            }
            grp.add(poleGrp);
          }
        }

        // 6. Authentic Green Overhead Interchange Gantry Sign
        if (s.isInterchangeNode) {
          const cleanTitle = s.interchange.split(' ')[0];
          const signTex = getGantrySignTexture(THREE, cleanTitle, `國道1號 中山高 · ${s.km.toFixed(0)}K`);
          const baseY = s.my + 0.14;
          if (useInst) {
            pushBatch(batches.gantryPost, s.mx, baseY, s.mz, s.yaw, -ROAD_HALF_W - 0.5, postH * 0.5, 0);
            pushBatch(batches.gantryPost, s.mx, baseY, s.mz, s.yaw, ROAD_HALF_W + 0.5, postH * 0.5, 0);
            pushBatch(batches.gantryBeam, s.mx, baseY, s.mz, s.yaw, 0, postH, 0);
            if (signTex) {
              const signMat = new THREE.MeshStandardMaterial({
                map: signTex,
                emissiveMap: signTex,
                emissive: 0xffffff,
                emissiveIntensity: 0.35,
                roughness: 0.4
              });
              const board = new THREE.Mesh(structGeos.board, signMat);
              board.userData.sharedGeo = true;
              _q.setFromAxisAngle(_up, s.yaw);
              _off.set(0, postH - 0.1, 0.35).applyQuaternion(_q);
              board.position.set(s.mx + _off.x, baseY + _off.y, s.mz + _off.z);
              board.rotation.y = s.yaw;
              grp.add(board);
            }
          } else {
            const signGrp = new THREE.Group();
            signGrp.position.set(s.mx, baseY, s.mz);
            signGrp.rotation.y = s.yaw;
            for (const px of [-ROAD_HALF_W - 0.5, ROAD_HALF_W + 0.5]) {
              const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, postH, 6), mats.steel);
              post.position.set(px, postH * 0.5, 0);
              signGrp.add(post);
            }
            const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 2 + 1.4, 0.45, 0.45), mats.steel);
            beam.position.set(0, postH, 0);
            signGrp.add(beam);

            if (signTex) {
              const signMat = new THREE.MeshStandardMaterial({
                map: signTex,
                emissiveMap: signTex,
                emissive: 0xffffff,
                emissiveIntensity: 0.35,
                roughness: 0.4
              });
              const board = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.8, 0.25), signMat);
              board.position.set(0, postH - 0.1, 0.35);
              signGrp.add(board);
            }
            grp.add(signGrp);
          }
        } else if (s.idx % 160 === 40) {
          // 7. Taiwan eTag ETC Electronic Toll Gantry Arch
          const baseY = s.my + 0.14;
          if (useInst) {
            pushBatch(batches.etcCol, s.mx, baseY, s.mz, s.yaw, -ROAD_HALF_W - 0.4, archH * 0.5, 0);
            pushBatch(batches.etcCol, s.mx, baseY, s.mz, s.yaw, ROAD_HALF_W + 0.4, archH * 0.5, 0);
            pushBatch(batches.etcTruss, s.mx, baseY, s.mz, s.yaw, 0, archH, 0);
            for (const lx of [-8.0, -4.5, 4.5, 8.0]) {
              pushBatch(batches.etcSensor, s.mx, baseY, s.mz, s.yaw, lx, archH - 0.85, 0);
            }
          } else {
            const etcGrp = new THREE.Group();
            etcGrp.position.set(s.mx, baseY, s.mz);
            etcGrp.rotation.y = s.yaw;
            for (const px of [-ROAD_HALF_W - 0.4, ROAD_HALF_W + 0.4]) {
              const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, archH, 0.55), mats.steel);
              col.position.set(px, archH * 0.5, 0);
              etcGrp.add(col);
            }
            const truss = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 2 + 1.2, 1.35, 0.9), mats.etcBanner);
            truss.position.set(0, archH, 0);
            etcGrp.add(truss);
            for (const lx of [-8.0, -4.5, 4.5, 8.0]) {
              const sensor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.35), mats.etcLed);
              sensor.position.set(lx, archH - 0.85, 0);
              etcGrp.add(sensor);
            }
            grp.add(etcGrp);
          }
        }

        drawn++;
      }
    }

    if (useInst) {
      const flushInst = (arr, geo, mat, name) => {
        if (!arr || !arr.length) return;
        const inst = new THREE.InstancedMesh(geo, mat, arr.length);
        inst.name = name;
        inst.userData.sharedGeo = true;
        for (let k = 0; k < arr.length; k++) inst.setMatrixAt(k, arr[k]);
        inst.instanceMatrix.needsUpdate = true;
        if (typeof inst.computeBoundingSphere === 'function') inst.computeBoundingSphere();
        grp.add(inst);
      };
      flushInst(batches.pier, structGeos.pier, mats.concrete, 'N1_Piers_Instanced');
      flushInst(batches.pole, structGeos.pole, mats.steel, 'N1_Poles_Instanced');
      flushInst(batches.arm, structGeos.arm, mats.steel, 'N1_Arms_Instanced');
      flushInst(batches.bulb, structGeos.bulb, mats.lampHead, 'N1_Bulbs_Instanced');
      flushInst(batches.railPost, structGeos.railPost, mats.steel, 'N1_Guardrail_Posts_Instanced');
      flushInst(batches.gantryPost, structGeos.gantryPost, mats.steel, 'N1_GantryPosts_Instanced');
      flushInst(batches.gantryBeam, structGeos.gantryBeam, mats.steel, 'N1_GantryBeams_Instanced');
      flushInst(batches.etcCol, structGeos.etcCol, mats.steel, 'N1_ETCCols_Instanced');
      flushInst(batches.etcTruss, structGeos.etcTruss, mats.etcBanner, 'N1_ETCTrusses_Instanced');
      flushInst(batches.etcSensor, structGeos.etcSensor, mats.etcLed, 'N1_ETCSensors_Instanced');
    }

    addRibbonMesh(THREE, grp, deckBuf, mats.asphalt, 'N1_Asphalt_Deck_Ribbon');
    addRibbonMesh(THREE, grp, medianBuf, mats.barrier, 'N1_Median_Barrier_Ribbon');
    addRibbonMesh(THREE, grp, yellowBuf, mats.yellowLine, 'N1_Yellow_Lines_Ribbon');
    addRibbonMesh(THREE, grp, whiteBuf, mats.whiteLine, 'N1_White_Lines_Ribbon');
    addRibbonMesh(THREE, grp, railBuf, mats.steel, 'N1_Guardrails_Ribbon');
    addRibbonMesh(THREE, grp, girderBuf, mats.concrete, 'N1_Viaduct_Girder_Ribbon');

    const preparation = prepareGroup?.(grp);
    if (preparation) {
      // Keep the existing road in view while compiling the replacement.
      const request = { viewerX: cx, viewerZ: cz };
      pendingStream = request;
      const complete = () => {
        pendingStream = null;
        if (Math.hypot(request.viewerX - cx, request.viewerZ - cz) >= STREAM_RADIUS) {
          disposeStream(grp);
          return;
        }
        showStream(scene, grp, drawn, request.viewerX, request.viewerZ);
      };
      preparation.then(complete, complete);
      return lastDrawnSegments;
    }
    showStream(scene, grp, drawn, cx, cz);
    return drawn;
  }

  function getRoadBarriers(seg) {
    const a = nodes[seg.nodeA], b = nodes[seg.nodeB];
    if (!a || !b) return [];
    return [
      { a, b, offset: -RAIL_OFFSET, halfWidth: RAIL_HALF_WIDTH },
      { a, b, offset: 0, halfWidth: MEDIAN_HALF_WIDTH },
      { a, b, offset: RAIL_OFFSET, halfWidth: RAIL_HALF_WIDTH },
    ];
  }

  function getNearbyTraffic(x, y, z, reach) {
    if (!trafficGroup?.visible) return [];
    return trafficCars.filter(({ mesh }) => mesh.visible &&
      Math.abs(mesh.position.y - y) < 1.8 &&
      Math.hypot(mesh.position.x - x, mesh.position.z - z) < reach);
  }

  function setCarDistM(tc, targetDistM) {
    const lastSeg = segments[segments.length - 1];
    const maxDistM = lastSeg ? (lastSeg.cumDistM + lastSeg.len) : 1;
    let d = targetDistM;
    if (d < 0) d = maxDistM + (d % maxDistM);
    else if (d >= maxDistM) d = d % maxDistM;

    // Binary search segment containing d
    let lo = 0;
    let hi = segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segments[mid].cumDistM <= d) lo = mid;
      else hi = mid - 1;
    }
    const seg = segments[lo];
    tc.segIdx = lo;
    tc.t = Math.max(0, Math.min(1, (d - seg.cumDistM) / (seg.len || 1)));
    tc.distM = d;
  }

  function hasClearanceInLane(candidateDistM, dir, laneIdx, excludeCar) {
    for (let i = 0; i < trafficCars.length; i++) {
      const other = trafficCars[i];
      if (other === excludeCar || !other.spawned || other.dir !== dir ||
          (other.laneIdx !== laneIdx && other.laneChange?.from !== laneIdx)) continue;
      if (Math.abs(other.distM - candidateDistM) < 48) return false;
    }
    return true;
  }

  function placeCarNearBase(tc, baseDistM, slotIdx) {
    const dir = tc.dir;
    const laneIdx = tc.preferredLane;
    const lastSeg = segments[segments.length - 1];
    const routeEnd = lastSeg.cumDistM + lastSeg.len;
    // Spread across ahead/behind slots in the active window without overlapping
    for (let attempt = 0; attempt < 10; attempt++) {
      const span = TRAFFIC_SPAWN_MIN_M + (((slotIdx * 137 + attempt * 89) % 1000) / 1000) * (TRAFFIC_SPAWN_MAX_M - TRAFFIC_SPAWN_MIN_M);
      const sign = ((slotIdx + attempt) % 2 === 0) ? 1 : -1;
      const cand = baseDistM + sign * span;
      if (cand >= 0 && cand < routeEnd && hasClearanceInLane(cand, dir, laneIdx, tc)) {
        setCarDistM(tc, cand);
        tc.laneIdx = laneIdx;
        tc.laneOffset = -dir * LANE_CENTERS[laneIdx];
        tc.laneChange = null;
        tc.nextLaneChange = trafficClock + 2 + (slotIdx % 6);
        tc.currentSpeed = tc.baseSpeedMps;
        tc.braking = false;
        tc.spawned = true;
        return;
      }
    }
    tc.spawned = false;
    tc.mesh.visible = false;
  }

  function buildFallbackTrafficCar(paletteMats, headMat, tailCruiseMat, tailBrakeMat, cabinMat, tireMat, wheelGeo, i) {
    const car = new THREE.Group();
    const bodyMat = paletteMats[i % paletteMats.length];
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.72, 4.45), bodyMat);
    body.position.y = 0.64;
    car.add(body);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.42, 1.95), cabinMat);
    glass.position.set(0, 1.14, 0.12);
    car.add(glass);
    for (const wx of [-0.84, 0.84]) {
      for (const wz of [-1.32, 1.32]) {
        const wh = new THREE.Mesh(wheelGeo, tireMat);
        wh.position.set(wx, 0.32, wz);
        car.add(wh);
      }
    }
    const hlGeo = new THREE.BoxGeometry(0.34, 0.11, 0.08);
    const tlGeo = new THREE.BoxGeometry(0.38, 0.11, 0.08);
    const tailMeshes = [];
    for (const lx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(hlGeo, headMat);
      hl.position.set(lx, 0.58, -2.24);
      const tl = new THREE.Mesh(tlGeo, tailCruiseMat);
      tl.position.set(lx, 0.62, 2.24);
      car.add(hl, tl);
      tailMeshes.push(tl);
    }
    car.userData.trafficMeta = {
      kind: 'sedan',
      style: 'sedan',
      length: 4.5,
      width: 1.86,
      baseSpeedKmh: 106,
      preferredLane: i % 2,
      tailMeshes,
      tailCruiseMat,
      tailBrakeMat
    };
    return car;
  }

  function ensureTrafficCluster(scene, cx, cz) {
    if (!scene || typeof THREE === 'undefined' || segments.length < 10) return;
    if (!trafficGroup) {
      trafficGroup = new THREE.Group();
      trafficGroup.name = 'Taiwan_N1_Live_Traffic';
      scene.add(trafficGroup);

      const useCatalog = typeof root !== 'undefined' && root.SkyboundVehicles && typeof root.SkyboundVehicles.buildTrafficVariant === 'function';
      const palette = [0xe8edf2, 0x1e293b, 0x991b1b, 0x1d4ed8, 0x64748b, 0x334155, 0x0f766e];
      const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6cc });
      const tailCruiseMat = new THREE.MeshBasicMaterial({ color: 0xb91c1c });
      const tailBrakeMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b });
      const cabinMat = new THREE.MeshStandardMaterial({ color: 0x0c1320, roughness: 0.14, metalness: 0.72 });
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.88, metalness: 0.05 });
      const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10);
      wheelGeo.rotateZ(Math.PI * 0.5);
      const PaintCtor = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
      const paletteMats = palette.map((c) => new PaintCtor({ color: c, roughness: 0.22, metalness: 0.68, clearcoat: 0.9, clearcoatRoughness: 0.1 }));

      for (let i = 0; i < TRAFFIC_COUNT; i++) {
        const car = useCatalog
          ? root.SkyboundVehicles.buildTrafficVariant(THREE, i)
          : buildFallbackTrafficCar(paletteMats, headMat, tailCruiseMat, tailBrakeMat, cabinMat, tireMat, wheelGeo, i);
        car.visible = false;
        trafficGroup.add(car);

        const meta = car.userData?.trafficMeta || {};
        const dir = i % 2 === 0 ? 1 : -1; // 1 = Southbound, -1 = Northbound
        const laneIdx = Number.isFinite(meta.preferredLane) ? meta.preferredLane : (i % LANE_CENTERS.length);
        // Taiwan Right-Hand Traffic: (rx, rz) = (dz/len, -dx/len) points LEFT of Southbound, RIGHT of Northbound
        const laneOffset = (dir > 0 ? -1 : 1) * LANE_CENTERS[laneIdx];
        const baseKmh = (meta.baseSpeedKmh || 105) + ((i % 3) - 1) * 4;
        const baseSpeedMps = baseKmh / 3.6;

        trafficCars.push({
          mesh: car,
          segIdx: 0,
          t: 0,
          distM: 0,
          dir,
          laneIdx,
          preferredLane: laneIdx,
          spawned: false,
          laneOffset,
          length: meta.length || 4.6,
          width: meta.width || 1.86,
          baseSpeedMps,
          currentSpeed: baseSpeedMps,
          phase: i * 1.17,
          braking: false,
          wasBraking: false,
          meta
        });
      }
    }

    const nearest = findNearestSegment(cx, cz, 2400);
    if (nearest) {
      const baseDistM = nearest.seg.cumDistM + nearest.t * nearest.seg.len;
      for (let i = 0; i < trafficCars.length; i++) {
        const tc = trafficCars[i];
        if (!tc.spawned || Math.abs(tc.distM - baseDistM) > TRAFFIC_ACTIVE_RADIUS_M + 200) {
          placeCarNearBase(tc, baseDistM, i);
        }
      }
    }
  }

  let trafficClock = 0;

  function considerLaneChange(tc, gap, aheadSpeed, player) {
    if (tc.laneChange || trafficClock < tc.nextLaneChange || tc.meta.style === 'bus' || tc.meta.style === 'truck') return;
    const closing = tc.baseSpeedMps - aheadSpeed;
    const passing = tc.laneIdx > 0 && closing > 3 && gap < 14 + tc.currentSpeed * 2.5;
    const movingRight = tc.laneIdx < tc.preferredLane && gap > 65;
    if (!passing && !movingRight) return;
    const lane = tc.laneIdx + (passing ? -1 : 1);
    const offset = -tc.dir * LANE_CENTERS[lane];
    if (player && Math.abs(player.lateral - offset) < (player.width + tc.width) * 0.5 + 0.5 &&
        Math.abs(player.distM - tc.distM) < 45 + Math.abs(player.speed) * 1.7) return;

    for (const other of trafficCars) {
      if (!other.spawned || other.dir !== tc.dir ||
          (other.laneIdx !== lane && other.laneChange?.from !== lane)) continue;
      const ahead = (other.distM - tc.distM) * tc.dir;
      const gapNeeded = (ahead >= 0 ? tc.currentSpeed : other.currentSpeed) * 1.8 + (other.length + tc.length) * 0.5 + 10;
      if (Math.abs(ahead) < gapNeeded) return;
    }
    tc.laneChange = { from: tc.laneIdx, start: trafficClock, initialOffset: tc.laneOffset, offset };
    tc.laneIdx = lane;
  }

  function updateTraffic(dt, cx, cz, player) {
    if (!built || trafficCars.length === 0 || segments.length === 0) return;
    const nearest = findNearestSegment(cx, cz, 2400);
    if (!nearest) {
      if (trafficGroup) trafficGroup.visible = false;
      return;
    }
    if (trafficGroup) trafficGroup.visible = true;

    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    trafficClock += safeDt;
    const baseDistM = nearest.seg.cumDistM + nearest.t * nearest.seg.len;
    const deckY = nearest.seg.ya + (nearest.seg.yb - nearest.seg.ya) * nearest.t + 0.14;
    const playerOnDeck = player && Math.abs(player.y - deckY) < 1.8;
    const playerDx = playerOnDeck ? -Math.sin(player.heading) : 0;
    const playerDz = playerOnDeck ? -Math.cos(player.heading) : 0;
    const playerAlong = (playerDx * nearest.seg.dx + playerDz * nearest.seg.dz) / nearest.seg.len;
    const playerLength = playerOnDeck ? Math.abs(playerAlong) * player.length + Math.sqrt(Math.max(0, 1 - playerAlong * playerAlong)) * player.width : 0;
    const playerWidth = playerOnDeck ? Math.abs(playerAlong) * player.width + Math.sqrt(Math.max(0, 1 - playerAlong * playerAlong)) * player.length : 0;
    const playerObstacle = playerOnDeck ? { lateral: nearest.lateral, width: playerWidth, distM: baseDistM, speed: player.speed } : null;
    const plannedTravel = [];

    // 1. Respawn any cars outside the active corridor around the player
    for (let i = 0; i < trafficCars.length; i++) {
      const tc = trafficCars[i];
      if (!tc.spawned || Math.abs(tc.distM - baseDistM) > TRAFFIC_ACTIVE_RADIUS_M + 250) {
        placeCarNearBase(tc, baseDistM, i);
      }
    }

    // 2. Car-following spacing, speed modulation & braking per (dir, laneIdx)
    for (let i = 0; i < trafficCars.length; i++) {
      const tc = trafficCars[i];
      if (!tc.spawned) continue;
      const wave = Math.sin(trafficClock * 0.23 + tc.phase) * 0.65;
      let targetSpeed = tc.baseSpeedMps + wave;
      let minGapAhead = 1e9;
      let aheadSpeed = targetSpeed;

      for (let j = 0; j < trafficCars.length; j++) {
        if (i === j) continue;
        const other = trafficCars[j];
        if (!other.spawned || other.dir !== tc.dir ||
            (other.laneIdx !== tc.laneIdx && other.laneChange?.from !== tc.laneIdx && other.laneIdx !== tc.laneChange?.from)) continue;
        const rawDelta = (other.distM - tc.distM) * tc.dir;
        if (rawDelta > 0 && rawDelta < 140) {
          const bumperGap = rawDelta - (tc.length + other.length) * 0.5;
          if (bumperGap < minGapAhead) {
            minGapAhead = bumperGap;
            aheadSpeed = other.currentSpeed;
          }
        }
      }

      if (playerOnDeck && Math.abs(nearest.lateral - tc.laneOffset) < (playerWidth + tc.width) * 0.5 + 0.35) {
        const distance = (baseDistM - tc.distM) * tc.dir;
        const gap = distance - (playerLength + tc.length) * 0.5;
        if (distance >= 0 && gap < minGapAhead) {
          minGapAhead = gap;
          aheadSpeed = Math.max(0, player.speed * playerAlong * tc.dir);
        }
      }

      considerLaneChange(tc, minGapAhead, aheadSpeed, playerObstacle);

      const safeGap = 5.5 + tc.currentSpeed * 1.15;
      let isBraking = false;
      if (minGapAhead < safeGap) {
        const urgency = Math.max(0, 1 - minGapAhead / safeGap);
        targetSpeed = Math.min(targetSpeed, Math.max(0, aheadSpeed * (1 - urgency * 0.45)));
        if (minGapAhead < 4.5) targetSpeed = 0;
        if (tc.currentSpeed > aheadSpeed + 1.2 || minGapAhead < safeGap * 0.65) {
          isBraking = true;
        }
      }

      const accelRate = targetSpeed < tc.currentSpeed ? (isBraking ? 8.2 : 3.5) : 2.4;
      const dv = targetSpeed - tc.currentSpeed;
      const step = Math.sign(dv) * Math.min(Math.abs(dv), accelRate * safeDt);
      const nextSpeed = Math.max(0, tc.currentSpeed + step);
      // Keep a physical bumper gap if the normal braking distance is unavailable.
      const travel = Math.min(nextSpeed * safeDt, Math.max(0, minGapAhead - 1.2) + aheadSpeed * safeDt);
      plannedTravel[i] = travel;
      tc.braking = isBraking || (travel / safeDt < tc.currentSpeed - 1.6 * safeDt);

      // Toggle shared cruise/brake taillight material only on state change
      if (tc.braking !== tc.wasBraking && tc.meta?.tailMeshes) {
        tc.wasBraking = tc.braking;
        const nextMat = tc.braking ? tc.meta.tailBrakeMat : tc.meta.tailCruiseMat;
        if (nextMat) {
          for (let m = 0; m < tc.meta.tailMeshes.length; m++) {
            tc.meta.tailMeshes[m].material = nextMat;
          }
        }
      }

    }

    for (let i = 0; i < trafficCars.length; i++) {
      const tc = trafficCars[i];
      if (!tc.spawned) continue;
      tc.currentSpeed = plannedTravel[i] / safeDt;
      setCarDistM(tc, tc.distM + tc.dir * plannedTravel[i]);
      const previousOffset = tc.laneOffset;
      if (tc.laneChange) {
        const change = tc.laneChange;
        const t = Math.min(1, (trafficClock - change.start) / 4);
        tc.laneOffset = change.initialOffset + (change.offset - change.initialOffset) * t * t * (3 - 2 * t);
        if (t === 1) {
          tc.laneChange = null;
          tc.nextLaneChange = trafficClock + 6;
        }
      }

      const cur = segments[tc.segIdx];
      if (!cur) continue;

      // Smooth C1-continuous normal & tangent interpolation across segment nodes
      const nA = nodes[cur.nodeA];
      const nB = nodes[cur.nodeB];
      let rx = nA ? (nA.rx + (nB.rx - nA.rx) * tc.t) : (cur.dz / cur.len);
      let rz = nA ? (nA.rz + (nB.rz - nA.rz) * tc.t) : (-cur.dx / cur.len);
      const rLen = Math.hypot(rx, rz) || 1;
      rx /= rLen;
      rz /= rLen;

      const px = cur.ax + cur.dx * tc.t + rx * tc.laneOffset;
      const pz = cur.az + cur.dz * tc.t + rz * tc.laneOffset;
      const distSq = (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
      const isVisible = distSq <= TRAFFIC_ACTIVE_RADIUS_M * TRAFFIC_ACTIVE_RADIUS_M;
      if (tc.meta.detail) tc.meta.detail.visible = distSq < (tc.meta.detail.visible ? 115 : 95) ** 2;
      tc.mesh.visible = isVisible;
      if (!isVisible) continue;

      if (lastRenderedGround && !cur.elevSampled) {
        smoothNodeElevations(cur.nodeA, cur.nodeB, lastRenderedGround);
      }
      const trafficY = Number.isFinite(cur.ya) ? (cur.ya + (cur.yb - cur.ya) * tc.t) : cur.my;
      tc.mesh.position.set(px, trafficY + 0.14, pz);
      tc.mesh.rotation.order = 'YXZ';
      const lateralSpeed = (tc.laneOffset - previousOffset) / safeDt;
      tc.mesh.rotation.y = Math.atan2(rz * tc.dir - rx * lateralSpeed / Math.max(6, tc.currentSpeed),
        -rx * tc.dir - rz * lateralSpeed / Math.max(6, tc.currentSpeed));
      tc.mesh.rotation.x = tc.dir * (cur.slope || 0);
    }
  }

  const api = {
    N1_WAYPOINTS,
    ROAD_HALF_W,
    ensureBuilt,
    refreshNear,
    sampleRoadSurface,
    findNearestSegment,
    isNearRoad,
    getRoadBarriers,
    getNearbyTraffic,
    updateTraffic,
    getSegmentCount: () => segments.length
  };

  if (typeof module !== 'undefined') module.exports = api;
  if (typeof root !== 'undefined') root.SkyboundTaiwanN1Freeway = api;
})(typeof window !== 'undefined' ? window : global);
