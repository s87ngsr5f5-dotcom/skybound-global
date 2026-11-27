(function (root) {
  'use strict';
  // SKYBOUND GLOBAL — Taiwan Scenic Mountain Flora, Iconic Landmarks, Sea of Clouds & Off-Road VFX
  // Stratified Taiwan mountain flora (Lowlands -> Mid-elevation Bamboo/Broadleaf -> Subalpine Cypress -> Alpine Yushan Dwarf Bamboo),
  // 7 handcrafted 3D iconic Taiwan landmarks, drifting alpine 雲海 (Sea of Clouds), off-road trail markers/boulders,
  // and real-time rear-wheel dust & gravel spray particle effects.

  const STREAM_RADIUS_M = 2500;
  const REBUILD_MOVE_M = 500;
  const LANDMARK_CLEAR_R = 26;

  const LANDMARKS = [
    {
      id: 'wuling',
      name: '合歡山武嶺亭觀景台與「武嶺 3275M」石碑',
      nameEn: 'Hehuanshan Wuling Pavilion & 3275M Stele',
      region: '南投仁愛 · 台14甲線',
      elevationM: 3275,
      lat: 24.1370,
      lon: 121.2757,
      radius: 36,
      description: '台灣公路最高點 3,275 公尺武嶺觀景台、木構涼亭與花崗岩地標石碑'
    },
    {
      id: 'taroko_changchun',
      name: '太魯閣峽谷大理石峭壁與長春祠',
      nameEn: 'Taroko Gorge Marble Cliffs & Eternal Spring Shrine',
      region: '花蓮秀林 · 台8線中橫',
      elevationM: 135,
      lat: 24.1620,
      lon: 121.6020,
      radius: 58,
      description: '立霧溪大理石峽谷絕壁、唐式飛簷長春祠與長春飛瀑'
    },
    {
      id: 'qingshui_cliff',
      name: '蘇花清水斷崖觀景平台與護欄',
      nameEn: 'Qingshui Cliff Scenic Overlook',
      region: '花蓮秀林 · 台9線蘇花公路',
      elevationM: 185,
      lat: 24.2225,
      lon: 121.6930,
      radius: 48,
      description: '臨太平洋垂直大理岩斷崖、懸臂觀景木棧平台與安全護欄'
    },
    {
      id: 'sunmoon_ita_thao',
      name: '日月潭伊達邵湖畔木棧碼頭與涼亭',
      nameEn: 'Sun Moon Lake Ita Thao Pier & Pavilion',
      region: '南投魚池 · 台21甲線',
      elevationM: 748,
      lat: 23.8665,
      lon: 120.9155,
      radius: 52,
      description: '伊達邵親水木棧碼頭、邵族意象湖畔涼亭與碧綠潭面泊船'
    },
    {
      id: 'alishan_sacred_tree',
      name: '阿里山神木區紅檜巨木與棧道',
      nameEn: 'Alishan Giant Red Cypress & Forest Boardwalk',
      region: '嘉義阿里山 · 台18線',
      elevationM: 2195,
      lat: 23.5112,
      lon: 120.8065,
      radius: 44,
      description: '千年台灣紅檜巨木群、高架杉木森林棧道與解說牌'
    },
    {
      id: 'yushan_tataka',
      name: '玉山塔塔加高山紀念碑',
      nameEn: 'Yushan Tataka Alpine Monument',
      region: '南投信義 / 嘉義 · 台21/18線',
      elevationM: 2610,
      lat: 23.4870,
      lon: 120.8895,
      radius: 38,
      description: '塔塔加鞍部高山花崗岩紀念碑、登山木屋亭與里程指示牌'
    },
    {
      id: 'yangmingshan_xiaoyoukeng',
      name: '陽明山小油坑地熱噴氣石區',
      nameEn: 'Yangmingshan Xiaoyoukeng Fumarole Area',
      region: '台北北投 · 陽金公路',
      elevationM: 805,
      lat: 25.1765,
      lon: 121.5475,
      radius: 45,
      description: '七星山硫磺結晶火山噴氣孔、木棧觀景步道與地熱白煙'
    }
  ];

  // Per-landmark roadside shoulder placement so 3D structures never obstruct highway centerlines
  const LANDMARK_SHOULDER_LAYOUT = {
    wuling: {
      routeId: 'tw_14a_wuling',
      offsetDist: 20,
      side: -1,
      faceRoad: true,
      fallbackPrev: [24.1325, 121.2672],
      fallbackNext: [24.1422, 121.2845]
    },
    taroko_changchun: {
      routeId: 'tw_8_taroko',
      offsetDist: 28,
      side: 1,
      faceRoad: true,
      fallbackPrev: [24.1585, 121.6228],
      fallbackNext: [24.1685, 121.5630]
    },
    qingshui_cliff: {
      routeId: 'tw_9_suhua_huadong',
      offsetDist: 21,
      side: -1, // East / Pacific Ocean side of SSW-heading coastal highway
      faceRoad: false,
      fallbackPrev: [24.3120, 121.7510],
      fallbackNext: [24.1650, 121.6535]
    },
    sunmoon_ita_thao: {
      routeId: 'tw_21_xinzhongheng',
      offsetDist: 18,
      side: 1, // West / lakefront side
      faceRoad: false,
      fallbackPrev: [23.8520, 120.9020],
      fallbackNext: [23.8115, 120.8548]
    },
    alishan_sacred_tree: {
      routeId: 'tw_18_alishan',
      offsetDist: 22,
      side: 1,
      faceRoad: true,
      fallbackPrev: [23.4885, 120.7528],
      fallbackNext: [23.4885, 120.8442]
    },
    yushan_tataka: {
      routeId: 'tw_18_alishan',
      offsetDist: 18,
      side: -1,
      faceRoad: true,
      fallbackPrev: [23.4885, 120.8442],
      fallbackNext: [23.5115, 120.8745]
    },
    yangmingshan_xiaoyoukeng: {
      routeId: 'tw_2a_yangjin',
      offsetDist: 18,
      side: 1,
      faceRoad: true,
      fallbackPrev: [25.1545, 121.5468],
      fallbackNext: [25.1825, 121.5685]
    }
  };

  // Central Mountain Range & Scenic Off-Road Trail Corridors for timber trail markers & boulders
  const TRAIL_CORRIDORS = [
    { name: '丹大林道', pts: [[23.782, 121.028], [23.776, 121.095], [23.770, 121.158]] },
    { name: '郡大林道', pts: [[23.662, 120.902], [23.628, 120.935], [23.595, 120.968]] },
    { name: '能高越嶺', pts: [[24.035, 121.195], [24.042, 121.258], [24.048, 121.312]] },
    { name: '力行產業道路', pts: [[24.165, 121.182], [24.122, 121.164], [24.068, 121.154]] },
    { name: '浸水營古道', pts: [[22.412, 120.695], [22.408, 120.758], [22.398, 120.818]] },
    { name: '大雪山林道', pts: [[24.242, 120.938], [24.252, 120.985], [24.262, 121.022]] },
    { name: '台14甲武嶺段', pts: [[24.106, 121.215], [24.1370, 121.2757], [24.152, 121.305]] }
  ];

  // Instance pool capacities
  const MAX_PALM = 650;
  const MAX_BANYAN = 750;
  const MAX_STREET = 700;
  const MAX_BROADLEAF = 1400;
  const MAX_BAMBOO = 1100;
  const MAX_CONIFER = 1400;
  const MAX_CLIFF_ROCK = 550;
  const MAX_DWARF_BAMBOO = 950;
  const MAX_GRANITE = 500;
  const MAX_TRUNKS = MAX_PALM + MAX_BANYAN + MAX_STREET + MAX_BROADLEAF + MAX_CONIFER;
  const MAX_TRAIL_MARKER = 240;
  const MAX_TRAIL_BOULDER = 480;
  const MAX_CLOUD_PLANES = 72;
  const MAX_DUST = 180;
  const MAX_GRAVEL = 140;

  let activeScene = null;
  let floraGroup = null;
  let landmarkRoot = null;
  let cloudGroup = null;
  let particleGroup = null;

  let floraMeshes = null;
  let cloudMesh = null;
  let dustMesh = null;
  let gravelMesh = null;

  const builtLandmarkCache = new Map();
  const landmarkWorldPos = new Map();
  const waterfallShaders = [];
  const steamVents = [];
  const nightEmissives = [];
  const cloudStates = [];
  const dustParticles = [];
  const gravelParticles = [];
  const texCache = new Map();

  let sharedMats = null;
  let sharedGeos = null;
  let lastBuildPos = { x: 1e9, z: 1e9 };
  let lastRoadStateKey = '';
  let hasBuiltOnce = false;
  let lastIsNight = false;
  let dustEmitAccum = 0;
  let gravelEmitAccum = 0;
  let dustCursor = 0;
  let gravelCursor = 0;
  let animClock = 0;
  let taiwanBoundsCache = null;

  let stats = {
    landmarkCount: LANDMARKS.length,
    builtLandmarks: 0,
    visibleLandmarks: 0,
    floraInstances: 0,
    cloudCount: 0,
    trailMarkerCount: 0,
    trailBoulderCount: 0,
    activeDustParticles: 0,
    activeGravelParticles: 0,
    lastCenter: { x: 0, z: 0 },
    isNight: false
  };

  function hash2(ix, iz, salt) {
    let n = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul(salt | 0, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function isInsideTaiwan(cx, cz, lonLatToWorld) {
    if (typeof lonLatToWorld === 'function') {
      if (!taiwanBoundsCache) {
        const sw = lonLatToWorld(119.8, 21.75);
        const ne = lonLatToWorld(122.25, 25.45);
        if (sw && ne && Number.isFinite(sw.x) && Number.isFinite(ne.x)) {
          taiwanBoundsCache = {
            minX: Math.min(sw.x, ne.x) - 25000,
            maxX: Math.max(sw.x, ne.x) + 25000,
            minZ: Math.min(sw.z, ne.z) - 25000,
            maxZ: Math.max(sw.z, ne.z) + 25000
          };
        }
      }
      if (taiwanBoundsCache) {
        return (
          cx >= taiwanBoundsCache.minX && cx <= taiwanBoundsCache.maxX &&
          cz >= taiwanBoundsCache.minZ && cz <= taiwanBoundsCache.maxZ
        );
      }
    }
    return Math.abs(cx) < 320000 && Math.abs(cz) < 420000;
  }

  // Merge non-indexed or indexed BufferGeometries into a single BufferGeometry
  function mergeGeometries(THREE, geos) {
    const parts = geos.map((g) => (g.index && typeof g.toNonIndexed === 'function' ? g.toNonIndexed() : g));
    let totalVerts = 0;
    for (let i = 0; i < parts.length; i++) {
      totalVerts += parts[i].attributes.position.count;
    }
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    let offset = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i].attributes.position;
      const n = parts[i].attributes.normal;
      const u = parts[i].attributes.uv;
      pos.set(p.array, offset * 3);
      if (n) norm.set(n.array, offset * 3);
      if (u) uv.set(u.array, offset * 2);
      offset += p.count;
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (!parts[0]?.attributes?.normal) merged.computeVertexNormals();
    merged.computeBoundingSphere();
    return merged;
  }

  function getCanvasTexture(THREE, key, w, h, drawFn) {
    if (texCache.has(key)) return texCache.get(key);
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    if ('SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    texCache.set(key, tex);
    return tex;
  }

  function makePlaqueTexture(THREE, key, bgColor, borderColor, title, subtitle, accentColor) {
    return getCanvasTexture(THREE, key, 512, 256, (ctx, w, h) => {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = accentColor || '#ffd54f';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 58px "Noto Sans TC",system-ui,sans-serif';
      ctx.fillText(title, w * 0.5, h * 0.40);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 34px ui-monospace,"Noto Sans TC",system-ui,sans-serif';
      ctx.fillText(subtitle, w * 0.5, h * 0.72);
    });
  }

  function makeCloudTexture(THREE) {
    return getCanvasTexture(THREE, 'cloud_soft_puff', 256, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const puffs = [
        [128, 128, 118, 0.48],
        [88, 118, 76, 0.36],
        [168, 134, 78, 0.34],
        [126, 86, 68, 0.28],
        [134, 166, 66, 0.26]
      ];
      for (let i = 0; i < puffs.length; i++) {
        const [px, py, r, a] = puffs[i];
        const g = ctx.createRadialGradient(px, py, r * 0.08, px, py, r);
        g.addColorStop(0, `rgba(255,255,255,${a})`);
        g.addColorStop(0.5, `rgba(242,247,255,${a * 0.55})`);
        g.addColorStop(1, 'rgba(235,243,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function makeMarbleTexture(THREE) {
    return getCanvasTexture(THREE, 'taroko_marble', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#cfd4d8';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 24; i++) {
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(245,248,250,0.65)' : 'rgba(95,105,115,0.35)';
        ctx.lineWidth = 1.5 + (i % 4);
        ctx.beginPath();
        let x = 0;
        let y = (i / 24) * h;
        ctx.moveTo(x, y);
        for (let s = 1; s <= 6; s++) {
          x = (s / 6) * w;
          y += Math.sin(i * 1.9 + s * 1.4) * 18;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    });
  }

  function makeBarkTexture(THREE) {
    return getCanvasTexture(THREE, 'cypress_bark', 128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#3b2d22';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 6) {
        ctx.fillStyle = x % 12 === 0 ? '#2a1f17' : '#473629';
        ctx.fillRect(x, 0, 3, h);
      }
      ctx.fillStyle = 'rgba(31, 51, 30, 0.32)';
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
    });
  }

  function makeWaterfallTexture(THREE) {
    const tex = getCanvasTexture(THREE, 'waterfall_foam', 128, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(215,245,255,0.85)');
      grad.addColorStop(0.5, 'rgba(175,230,248,0.65)');
      grad.addColorStop(1, 'rgba(240,252,255,0.92)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 28; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.65)' : 'rgba(120,210,235,0.35)';
        const sx = (i * 29) % w;
        const sy = (i * 47) % h;
        ctx.fillRect(sx, sy, 4 + (i % 5), 24 + (i % 30));
      }
    });
    if (tex) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    return tex;
  }

  function buildFloraGeometries(THREE) {
    if (sharedGeos) return sharedGeos;

    // 1. Trunk unit cylinder (base at y=0, height=1)
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.0, 6);
    trunkGeo.translate(0, 0.5, 0);

    // 2. Palm crown: 6 arching fronds merged into one rosette
    const palmFronds = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.ConeGeometry(0.32, 1.65, 4);
      frond.rotateX(Math.PI * 0.44);
      frond.translate(0, 0.05, 0.72);
      frond.rotateY(a);
      palmFronds.push(frond);
    }
    const palmCrownGeo = mergeGeometries(THREE, palmFronds);

    // 3. Banyan umbrella crown: broad flat dome + two side lobes
    const banyanMain = new THREE.IcosahedronGeometry(1.0, 1);
    banyanMain.scale(1.25, 0.58, 1.2);
    const banyanLobeA = new THREE.IcosahedronGeometry(0.72, 1);
    banyanLobeA.scale(1.1, 0.55, 1.0);
    banyanLobeA.translate(0.75, -0.1, 0.35);
    const banyanLobeB = new THREE.IcosahedronGeometry(0.68, 1);
    banyanLobeB.scale(1.0, 0.55, 1.1);
    banyanLobeB.translate(-0.72, -0.12, -0.3);
    const banyanCrownGeo = mergeGeometries(THREE, [banyanMain, banyanLobeA, banyanLobeB]);

    // 4. Street / Broadleaf rounded multi-lobe crown
    const blA = new THREE.IcosahedronGeometry(0.95, 1);
    blA.scale(1.0, 0.88, 1.0);
    const blB = new THREE.IcosahedronGeometry(0.68, 1);
    blB.translate(0.45, 0.18, 0.32);
    const blC = new THREE.IcosahedronGeometry(0.64, 1);
    blC.translate(-0.42, 0.12, -0.35);
    const broadleafGeo = mergeGeometries(THREE, [blA, blB, blC]);

    // 5. Taiwan Bamboo Grove cluster: 5 tall slender culms + airy top foliage tufts
    const bambooParts = [];
    const offsets = [
      [0, 0, 0],
      [0.42, 0.25, 0.06],
      [-0.38, 0.31, -0.05],
      [0.24, -0.38, 0.08],
      [-0.28, 0.40, -0.06]
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [ox, oz, tilt] = offsets[i];
      const h = 0.88 + (i % 3) * 0.10;
      const stalk = new THREE.CylinderGeometry(0.032, 0.048, h, 5);
      stalk.translate(0, h * 0.5, 0);
      stalk.rotateZ(tilt);
      stalk.translate(ox, 0, oz);
      bambooParts.push(stalk);

      const tuft = new THREE.ConeGeometry(0.32, 0.28, 5);
      tuft.translate(ox - Math.sin(tilt) * h * 0.6, h * 0.92, oz);
      bambooParts.push(tuft);
    }
    const bambooGeo = mergeGeometries(THREE, bambooParts);

    // 6. Formosan Cypress / Cedar tiered conifer crown (3 stacked cones)
    const c1 = new THREE.ConeGeometry(1.05, 0.62, 7);
    c1.translate(0, 0.31, 0);
    const c2 = new THREE.ConeGeometry(0.80, 0.56, 7);
    c2.translate(0, 0.64, 0);
    const c3 = new THREE.ConeGeometry(0.50, 0.50, 7);
    c3.translate(0, 0.96, 0);
    const coniferCrownGeo = mergeGeometries(THREE, [c1, c2, c3]);

    // 7. Yushan Dwarf Bamboo cushion mound (3 low overlapping tufts)
    const db1 = new THREE.DodecahedronGeometry(0.85, 0);
    db1.scale(1.2, 0.45, 1.15);
    db1.translate(0, 0.22, 0);
    const db2 = new THREE.DodecahedronGeometry(0.65, 0);
    db2.scale(1.1, 0.42, 1.0);
    db2.translate(0.52, 0.16, 0.35);
    const dwarfBambooGeo = mergeGeometries(THREE, [db1, db2]);

    // 8. Faceted alpine boulder / cliff outcrop
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    rockGeo.scale(1.15, 0.78, 0.95);

    // 9. Timber trail marker post (post + top reflective cap)
    const postStem = new THREE.BoxGeometry(0.16, 1.05, 0.16);
    postStem.translate(0, 0.525, 0);
    const postCap = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    postCap.translate(0, 1.12, 0);
    const postGeo = mergeGeometries(THREE, [postStem, postCap]);

    // 10. Cloud puff plane
    const cloudGeo = new THREE.PlaneGeometry(1, 1);
    cloudGeo.rotateX(-Math.PI * 0.5);

    // 11. Particle geometries
    const dustGeo = new THREE.IcosahedronGeometry(0.5, 0);
    const gravelGeo = new THREE.OctahedronGeometry(0.12, 0);

    sharedGeos = {
      trunkGeo,
      palmCrownGeo,
      banyanCrownGeo,
      broadleafGeo,
      bambooGeo,
      coniferCrownGeo,
      dwarfBambooGeo,
      rockGeo,
      postGeo,
      cloudGeo,
      dustGeo,
      gravelGeo
    };
    return sharedGeos;
  }

  function getSharedMaterials(THREE) {
    if (sharedMats) return sharedMats;
    const cloudTex = makeCloudTexture(THREE);
    sharedMats = {
      bark: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.01, envMapIntensity: 0.36 }),
      foliage: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0.0, envMapIntensity: 0.38 }),
      bamboo: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.02, envMapIntensity: 0.42 }),
      rock: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.04, envMapIntensity: 0.46 }),
      trailMarker: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.74, metalness: 0.06, envMapIntensity: 0.50 }),
      cloud: new THREE.MeshBasicMaterial({
        map: cloudTex || null,
        color: 0xf4f8ff,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        side: THREE.DoubleSide
      }),
      dust: new THREE.MeshStandardMaterial({
        color: 0xc29e70,
        roughness: 0.98,
        metalness: 0.0,
        transparent: true,
        opacity: 0.58,
        depthWrite: false
      }),
      gravel: new THREE.MeshStandardMaterial({
        color: 0x6b5c4d,
        roughness: 0.92,
        metalness: 0.06
      })
    };
    return sharedMats;
  }

  function ensureSceneContainers(scene, THREE) {
    if (!scene || typeof THREE === 'undefined') return false;
    const geos = buildFloraGeometries(THREE);
    const mats = getSharedMaterials(THREE);

    if (activeScene !== scene) {
      activeScene = scene;
      hasBuiltOnce = false;
      floraGroup = null;
      landmarkRoot = null;
      cloudGroup = null;
      particleGroup = null;
      floraMeshes = null;
      cloudMesh = null;
      dustMesh = null;
      gravelMesh = null;
      builtLandmarkCache.clear();
      waterfallShaders.length = 0;
      steamVents.length = 0;
      nightEmissives.length = 0;
      cloudStates.length = 0;
    }

    if (!floraGroup) {
      floraGroup = new THREE.Group();
      floraGroup.name = 'TaiwanScenic_Flora_Instanced';
      scene.add(floraGroup);

      const makeBatch = (name, geo, mat, cap) => {
        const m = new THREE.InstancedMesh(geo, mat, cap);
        m.name = name;
        m.count = 0;
        m.frustumCulled = false;
        if (m.instanceMatrix?.setUsage) m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        floraGroup.add(m);
        return m;
      };

      floraMeshes = {
        trunks: makeBatch('TaiwanFlora_Trunks', geos.trunkGeo, mats.bark, MAX_TRUNKS),
        palms: makeBatch('TaiwanFlora_Palms', geos.palmCrownGeo, mats.foliage, MAX_PALM),
        banyans: makeBatch('TaiwanFlora_Banyans', geos.banyanCrownGeo, mats.foliage, MAX_BANYAN),
        street: makeBatch('TaiwanFlora_Street', geos.broadleafGeo, mats.foliage, MAX_STREET),
        broadleaf: makeBatch('TaiwanFlora_Broadleaf', geos.broadleafGeo, mats.foliage, MAX_BROADLEAF),
        bamboo: makeBatch('TaiwanFlora_Bamboo', geos.bambooGeo, mats.bamboo, MAX_BAMBOO),
        conifers: makeBatch('TaiwanFlora_Conifers', geos.coniferCrownGeo, mats.foliage, MAX_CONIFER),
        cliffRocks: makeBatch('TaiwanFlora_CliffRocks', geos.rockGeo, mats.rock, MAX_CLIFF_ROCK),
        dwarfBamboo: makeBatch('TaiwanFlora_YushanDwarfBamboo', geos.dwarfBambooGeo, mats.foliage, MAX_DWARF_BAMBOO),
        granite: makeBatch('TaiwanFlora_AlpineGranite', geos.rockGeo, mats.rock, MAX_GRANITE),
        trailMarkers: makeBatch('TaiwanTrail_TimberMarkers', geos.postGeo, mats.trailMarker, MAX_TRAIL_MARKER),
        trailBoulders: makeBatch('TaiwanTrail_Boulders', geos.rockGeo, mats.rock, MAX_TRAIL_BOULDER)
      };
    }

    if (!landmarkRoot) {
      landmarkRoot = new THREE.Group();
      landmarkRoot.name = 'TaiwanScenic_IconicLandmarks';
      scene.add(landmarkRoot);
    }

    if (!cloudGroup) {
      cloudGroup = new THREE.Group();
      cloudGroup.name = 'TaiwanScenic_SeaOfClouds';
      scene.add(cloudGroup);
      cloudMesh = new THREE.InstancedMesh(geos.cloudGeo, mats.cloud, MAX_CLOUD_PLANES);
      cloudMesh.name = 'TaiwanCloudSea_Instanced';
      cloudMesh.count = 0;
      cloudMesh.frustumCulled = false;
      cloudGroup.add(cloudMesh);
    }

    if (!particleGroup) {
      particleGroup = new THREE.Group();
      particleGroup.name = 'TaiwanOffroad_Particles';
      scene.add(particleGroup);

      dustMesh = new THREE.InstancedMesh(geos.dustGeo, mats.dust, MAX_DUST);
      dustMesh.name = 'TaiwanOffroad_Dust';
      dustMesh.count = 0;
      dustMesh.frustumCulled = false;
      particleGroup.add(dustMesh);

      gravelMesh = new THREE.InstancedMesh(geos.gravelGeo, mats.gravel, MAX_GRAVEL);
      gravelMesh.name = 'TaiwanOffroad_Gravel';
      gravelMesh.count = 0;
      gravelMesh.frustumCulled = false;
      particleGroup.add(gravelMesh);
    }

    return true;
  }

  // Handcrafted 3D Landmark Builders
  function buildWulingLandmark(THREE) {
    const g = new THREE.Group();
    g.name = 'Landmark_Wuling_3275M';

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7a828c, roughness: 0.92 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ab, roughness: 0.85 });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x7c3f23, roughness: 0.78 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x9b2c2c, roughness: 0.62 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.45, metalness: 0.6 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a0, emissive: 0xffb347, emissiveIntensity: 0.3, roughness: 0.35
    });
    nightEmissives.push({ mat: lanternMat, day: 0.25, night: 2.4 });

    // Deep retaining terrace plinth so it never floats on steep ridge
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(16, 10, 12), stoneMat);
    plinth.position.set(0, -4.6, 0);
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.6, 12.6), deckMat);
    terrace.position.set(0, 0.3, 0);
    g.add(plinth, terrace);

    // Timber & steel perimeter viewing guardrails
    for (const zSide of [-6.0, 6.0]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.12, 0.14), timberMat);
      rail.position.set(0, 1.45, zSide);
      g.add(rail);
      for (let x = -7.5; x <= 7.5; x += 2.5) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.16), steelMat);
        post.position.set(x, 1.0, zSide);
        g.add(post);
      }
    }

    // 武嶺亭觀景台 (Wuling Pavilion)
    const pavX = -3.4;
    const pavBase = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 7.2), stoneMat);
    pavBase.position.set(pavX, 0.8, 0);
    g.add(pavBase);
    for (const px of [-2.8, 2.8]) {
      for (const pz of [-2.8, 2.8]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 3.6, 8), timberMat);
        col.position.set(pavX + px, 2.7, pz);
        g.add(col);
      }
    }
    const roofLower = new THREE.Mesh(new THREE.ConeGeometry(5.6, 1.9, 4), roofMat);
    roofLower.rotation.y = Math.PI * 0.25;
    roofLower.position.set(pavX, 5.2, 0);
    const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.4, 4), roofMat);
    roofUpper.rotation.y = Math.PI * 0.25;
    roofUpper.position.set(pavX, 6.3, 0);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lanternMat);
    finial.position.set(pavX, 7.15, 0);
    g.add(roofLower, roofUpper, finial);

    // 「武嶺 3275M」花崗岩石碑 (Iconic Wuling 3275M Granite Stele)
    const steleX = 4.2;
    const steleBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.8, 2.2), stoneMat);
    steleBase.position.set(steleX, 1.0, 0.6);
    const steleBody = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.3, 0.75), deckMat);
    steleBody.position.set(steleX, 2.9, 0.6);
    g.add(steleBase, steleBody);

    const plaqueTex = makePlaqueTexture(THREE, 'wuling_3275m', '#2e343b', '#d4af37', '武嶺  WULING', '海拔 3275M · 台14甲線', '#ffd54f');
    const plaqueMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: plaqueTex || null,
      emissive: 0xffd54f,
      emissiveMap: plaqueTex || null,
      emissiveIntensity: 0.25,
      roughness: 0.45
    });
    nightEmissives.push({ mat: plaqueMat, day: 0.22, night: 1.35 });
    const plaqueFront = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.35), plaqueMat);
    plaqueFront.position.set(steleX, 3.35, 1.0);
    const plaqueBack = plaqueFront.clone();
    plaqueBack.rotation.y = Math.PI;
    plaqueBack.position.z = 0.2;
    g.add(plaqueFront, plaqueBack);

    // Night bollard lanterns
    for (const lx of [-7.2, 0.4, 7.2]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 0.32), lanternMat);
      lamp.position.set(lx, 1.75, 5.8);
      g.add(lamp);
    }

    return g;
  }

  function buildTarokoChangchunLandmark(THREE) {
    const g = new THREE.Group();
    g.name = 'Landmark_Taroko_Changchun';

    const marbleTex = makeMarbleTexture(THREE);
    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0xe2e6ea,
      map: marbleTex || null,
      roughness: 0.86,
      metalness: 0.04
    });
    const darkMarbleMat = new THREE.MeshStandardMaterial({ color: 0x707882, roughness: 0.92 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.52 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.38, metalness: 0.5 });
    const poolMat = new THREE.MeshStandardMaterial({
      color: 0x14b8a6, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.86
    });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5, emissive: 0xff7849, emissiveIntensity: 0.3, roughness: 0.3
    });
    nightEmissives.push({ mat: lanternMat, day: 0.25, night: 2.5 });

    // Towering Taroko Marble Canyon Cliff Faces
    const cliffSpecs = [
      [-14, 14, -12, 18, 36, 16, 0.15],
      [2, 18, -15, 22, 42, 14, -0.08],
      [17, 13, -10, 16, 32, 16, -0.18],
      [-22, 9, 4, 12, 24, 18, 0.22]
    ];
    for (let i = 0; i < cliffSpecs.length; i++) {
      const [cx, cy, cz, sx, sy, sz, rotY] = cliffSpecs[i];
      const cliff = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), i % 2 === 0 ? marbleMat : darkMarbleMat);
      cliff.position.set(cx, cy - 6, cz);
      cliff.rotation.y = rotY;
      g.add(cliff);
    }

    // Ledge terrace & stone foundation for 長春祠
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(13, 12, 9), darkMarbleMat);
    ledge.position.set(0, 1.0, -4.5);
    g.add(ledge);

    // Traditional 長春祠 Shrine Pavilion perched at y = 7.0
    const sy = 7.0;
    const shrineBase = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.8, 7.5), marbleMat);
    shrineBase.position.set(0, sy, -4.5);
    g.add(shrineBase);
    for (const px of [-3.8, -1.3, 1.3, 3.8]) {
      for (const pz of [-7.2, -1.8]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 3.8, 8), pillarMat);
        col.position.set(px, sy + 2.2, pz);
        g.add(col);
      }
    }
    const wall = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.4, 4.2), new THREE.MeshStandardMaterial({ color: 0xfaf5ee, roughness: 0.7 }));
    wall.position.set(0, sy + 2.0, -4.8);
    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.2, 4), roofMat);
    roof1.rotation.y = Math.PI * 0.25;
    roof1.position.set(0, sy + 4.9, -4.5);
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.6, 4), roofMat);
    roof2.rotation.y = Math.PI * 0.25;
    roof2.position.set(0, sy + 6.3, -4.5);
    const ridge = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), goldMat);
    ridge.position.set(0, sy + 7.2, -4.5);
    g.add(wall, roof1, roof2, ridge);

    // Stone arch bridge + plaque
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(10, 0.7, 2.8), marbleMat);
    bridge.position.set(9.5, 4.2, -2.5);
    bridge.rotation.z = -0.18;
    g.add(bridge);

    const signTex = makePlaqueTexture(THREE, 'taroko_sign', '#1e293b', '#94a3b8', '太魯閣 · 長春祠', '立霧溪大理石峽谷', '#38bdf8');
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.5, 0.22),
      new THREE.MeshStandardMaterial({ map: signTex || null, color: 0xffffff, roughness: 0.5 })
    );
    signBoard.position.set(8.5, 2.2, 4.5);
    g.add(signBoard);

    // Eternal Spring Waterfall (長春飛瀑) + Shimmering Pool
    const wfTex = makeWaterfallTexture(THREE);
    const wfMat = new THREE.MeshBasicMaterial({
      map: wfTex || null,
      color: 0xe0f7ff,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide
    });
    const wfMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 9.5), wfMat);
    wfMesh.position.set(0, 2.2, 0.35);
    wfMesh.rotation.x = -0.16;
    g.add(wfMesh);
    waterfallShaders.push({ mat: wfMat, tex: wfTex, mesh: wfMesh, baseY: 2.2 });

    const pool = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.35, 16), poolMat);
    pool.position.set(0, -2.2, 4.5);
    g.add(pool);

    for (const lx of [-4.2, 4.2]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), lanternMat);
      lamp.position.set(lx, sy + 3.4, -1.6);
      g.add(lamp);
    }

    return g;
  }

  function buildQingshuiCliffLandmark(THREE) {
    const g = new THREE.Group();
    g.name = 'Landmark_Qingshui_Cliff';

    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x646b73, roughness: 0.94 });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.80 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.65 });
    const seaMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7, roughness: 0.22, metalness: 0.12, transparent: true, opacity: 0.85
    });

    // Dramatic vertical cliff buttress descending below the overlook
    const cliffBody = new THREE.Mesh(new THREE.BoxGeometry(24, 34, 16), cliffMat);
    cliffBody.position.set(0, -16.5, -2);
    const cliffSpire = new THREE.Mesh(new THREE.BoxGeometry(14, 28, 12), cliffMat);
    cliffSpire.position.set(-14, -4, -6);
    cliffSpire.rotation.y = 0.25;
    g.add(cliffBody, cliffSpire);

    // Cantilevered wooden overlook deck (清水斷崖觀景平台)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.45, 7.5), timberMat);
    deck.position.set(0, 0.55, 4.2);
    g.add(deck);
    for (const bx of [-5.5, 0, 5.5]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 6.2), railMat);
      strut.position.set(bx, -1.1, 3.2);
      strut.rotation.x = 0.55;
      g.add(strut);
    }

    // Safety guardrails along front & side edges
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.12, 0.14), railMat);
    frontRail.position.set(0, 1.65, 7.85);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.08, 0.1), railMat);
    midRail.position.set(0, 1.2, 7.85);
    g.add(frontRail, midRail);
    for (let x = -6.5; x <= 6.5; x += 2.6) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 6), railMat);
      post.position.set(x, 1.15, 7.85);
      g.add(post);
    }

    // Monument stone & plaque
    const plaqueTex = makePlaqueTexture(THREE, 'qingshui_sign', '#0f172a', '#38bdf8', '清水斷崖 · 台灣十景', '蘇花公路臨海絕壁觀景台', '#facc15');
    const stele = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 0.5), cliffMat);
    stele.position.set(-4.5, 1.6, 2.0);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 1.4),
      new THREE.MeshStandardMaterial({ map: plaqueTex || null, color: 0xffffff, roughness: 0.45 })
    );
    face.position.set(-4.5, 1.85, 2.28);
    g.add(stele, face);

    // Pacific turquoise shimmer strip below cliff
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(60, 32), seaMat);
    sea.rotation.x = -Math.PI * 0.5;
    sea.position.set(0, -24, 24);
    g.add(sea);

    return g;
  }

  function buildSunMoonItaThaoLandmark(THREE) {
    const g = new THREE.Group();
    g.name = 'Landmark_SunMoon_ItaThao';

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8c5530, roughness: 0.78 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x54321c, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.58 });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0d9488, roughness: 0.14, metalness: 0.18, transparent: true, opacity: 0.84
    });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.35, roughness: 0.3
    });
    nightEmissives.push({ mat: lanternMat, day: 0.3, night: 2.6 });

    // Wooden shoreline boardwalk + pier extending over lake
    const shoreDeck = new THREE.Mesh(new THREE.BoxGeometry(16, 0.45, 7), woodMat);
    shoreDeck.position.set(0, 0.65, 0);
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.38, 18), woodMat);
    pierDeck.position.set(0, 0.55, 12);
    g.add(shoreDeck, pierDeck);

    // Timber pilings supporting pier
    for (let z = 4; z <= 20; z += 4) {
      for (const px of [-2.0, 2.0]) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 5.5, 6), darkWoodMat);
        pile.position.set(px, -1.8, z);
        g.add(pile);
        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.28), lanternMat);
        lantern.position.set(px, 1.35, z);
        g.add(lantern);
      }
    }

    // Lakeside hexagonal pavilion (伊達邵涼亭)
    const pavX = -4.2;
    const pavFloor = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.2, 0.5, 6), darkWoodMat);
    pavFloor.position.set(pavX, 0.9, -0.5);
    g.add(pavFloor);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.2, 6), redMat);
      col.position.set(pavX + Math.cos(a) * 3.1, 2.6, -0.5 + Math.sin(a) * 3.1);
      g.add(col);
    }
    const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 1.9, 6), roofMat);
    pavRoof.position.set(pavX, 4.9, -0.5);
    g.add(pavRoof);

    // Moored sightseeing boat silhouette next to pier
    const boatHull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 6.4), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
    boatHull.position.set(4.0, 0.3, 15.5);
    const boatCabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 3.5), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 }));
    boatCabin.position.set(4.0, 1.15, 15.5);
    g.add(boatHull, boatCabin);

    // Emerald Sun Moon Lake water surface plane
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(54, 42), waterMat);
    lake.rotation.x = -Math.PI * 0.5;
    lake.position.set(0, -0.15, 22);
    g.add(lake);

    const signTex = makePlaqueTexture(THREE, 'itathao_sign', '#115e59', '#fde047', '日月潭 · 伊達邵碼頭', 'Sun Moon Lake Ita Thao', '#fef08a');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 1.4, 0.22),
      new THREE.MeshStandardMaterial({ map: signTex || null, color: 0xffffff, roughness: 0.45 })
    );
    sign.position.set(4.5, 1.9, 1.8);
    g.add(sign);

    return g;
  }

  function buildAlishanSacredTreeLandmark(THREE) {
    const g = new THREE.Group();
    g.name = 'Landmark_Alishan_SacredTree';

    const barkTex = makeBarkTexture(THREE);
    const cypressMat = new THREE.MeshStandardMaterial({
      color: 0x8b4a2f,
      map: barkTex || null,
      roughness: 0.94
    });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.86 });
    const boardwalkMat = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.82 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.88 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.95 });

    // Giant Formosan Red Cypress (阿里山紅檜神木) — massive buttressed trunk & multi-tier boughs
    const baseSkirt = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.4, 4.5, 10), cypressMat);
    baseSkirt.position.set(0, 0.5, 0);
    const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 2.25, 28, 10), cypressMat);
    mainTrunk.position.set(0, 15.5, 0);
    g.add(baseSkirt, mainTrunk);

    // Root flares
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const root = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 2.4), cypressMat);
      root.position.set(Math.cos(a) * 2.1, 0.8, Math.sin(a) * 2.1);
      root.rotation.y = -a;
      g.add(root);
    }

    // Layered majestic cypress boughs
    const boughs = [
      [0, 21, 0, 6.2, 5.2],
      [2.6, 25, 1.8, 5.2, 4.5],
      [-2.4, 27, -1.6, 4.8, 4.4],
      [0.3, 31, 0.2, 4.5, 5.4]
    ];
    for (let i = 0; i < boughs.length; i++) {
      const [bx, by, bz, r, h] = boughs[i];
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), foliageMat);
      cone.position.set(bx, by, bz);
      g.add(cone);
    }

    // Elevated Cedar Forest Boardwalk (森林棧道) circling the sacred tree
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 2.6), boardwalkMat);
      seg.position.set(Math.cos(a) * 6.8, 1.15, Math.sin(a) * 6.8);
      seg.rotation.y = -a + Math.PI * 0.5;
      g.add(seg);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.6, 6), postMat);
      post.position.set(Math.cos(a) * 8.0, 0.6, Math.sin(a) * 8.0);
      g.add(post);
    }

    // Secondary companion cypress + mossy boulders + sign
    const companion = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 22, 8), cypressMat);
    companion.position.set(-10.5, 10, -7.5);
    const compCrown = new THREE.Mesh(new THREE.ConeGeometry(4.2, 6.5, 7), foliageMat);
    compCrown.position.set(-10.5, 21, -7.5);
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 0), stoneMat);
    boulder.position.set(6.5, 0.4, 6.0);
    g.add(companion, compCrown, boulder);

    const signTex = makePlaqueTexture(THREE, 'alishan_sign', '#3f2e21', '#86efac', '阿里山神木 · 紅檜', '2300年巨木森林棧道', '#fde047');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 1.45, 0.2),
      new THREE.MeshStandardMaterial({ map: signTex || null, color: 0xffffff, roughness: 0.55 })
    );
    sign.position.set(0, 2.1, 8.6);
    g.add(sign);

    return g;
  }

  function buildYushanTatakaLandmark(THREE) {
    const g = new THREE.Group();
    g.name = 'Landmark_Yushan_Tataka';

    const graniteMat = new THREE.MeshStandardMaterial({ color: 0x8d959e, roughness: 0.90 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.94 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.80 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.6 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0.25, roughness: 0.3
    });
    nightEmissives.push({ mat: lanternMat, day: 0.2, night: 2.2 });

    // Stone trailhead plaza
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(14, 8, 12), darkStoneMat);
    plinth.position.set(0, -3.7, 0);
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.5, 12.6), graniteMat);
    plaza.position.set(0, 0.4, 0);
    g.add(plinth, plaza);

    // Tall tapered alpine granite monument (塔塔加紀念碑)
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 3.4), darkStoneMat);
    pedestal.position.set(0, 1.1, 0);
    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.25, 5.4, 4), graniteMat);
    obelisk.rotation.y = Math.PI * 0.25;
    obelisk.position.set(0, 4.3, 0);
    const peakTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), lanternMat);
    peakTip.position.set(0, 7.3, 0);
    g.add(pedestal, obelisk, peakTip);

    const plaqueTex = makePlaqueTexture(THREE, 'tataka_sign', '#1f2937', '#e5e7eb', '塔塔加 · 玉山國家公園', 'Tataka 2610M · 玉山登山口', '#fbbf24');
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 1.2),
      new THREE.MeshStandardMaterial({ map: plaqueTex || null, color: 0xffffff, roughness: 0.45 })
    );
    plaque.position.set(0, 2.3, 1.25);
    g.add(plaque);

    // Timber alpine trailhead shelter
    const shelterX = -4.8;
    for (const px of [-1.4, 1.4]) {
      for (const pz of [-1.4, 1.4]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), woodMat);
        post.position.set(shelterX + px, 1.8, pz - 2.0);
        g.add(post);
      }
    }
    const shelterRoof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.2, 4), roofMat);
    shelterRoof.rotation.y = Math.PI * 0.25;
    shelterRoof.position.set(shelterX, 3.6, -2.0);
    g.add(shelterRoof);

    return g;
  }

  function buildXiaoyoukengLandmark(THREE) {
    const g = new THREE.Group();
    g.name = 'Landmark_Yangmingshan_Xiaoyoukeng';

    const andesiteMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.96 });
    const sulfurMat = new THREE.MeshStandardMaterial({ color: 0xd9c23b, roughness: 0.88 });
    const ochreMat = new THREE.MeshStandardMaterial({ color: 0xa17c3a, roughness: 0.92 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x785032, roughness: 0.82 });
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.34,
      depthWrite: false
    });

    // Volcanic crater amphitheater boulders & bright sulfur-encrusted fumarole mounds
    const rockDefs = [
      [-5.5, 1.8, -5.0, 4.2, 3.6, 3.8, 0],
      [0.2, 2.4, -7.2, 5.5, 4.8, 4.2, 1],
      [6.2, 1.5, -4.5, 3.8, 3.2, 3.6, 2],
      [-2.5, 0.8, -2.2, 2.2, 1.6, 2.0, 1],
      [3.1, 0.9, -2.6, 2.4, 1.7, 2.1, 1]
    ];
    for (let i = 0; i < rockDefs.length; i++) {
      const [rx, ry, rz, sx, sy, sz, mIdx] = rockDefs[i];
      const mat = mIdx === 1 ? sulfurMat : (mIdx === 2 ? ochreMat : andesiteMat);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 0), mat);
      rock.scale.set(sx, sy, sz);
      rock.position.set(rx, ry - 0.5, rz);
      g.add(rock);
    }

    // Timber observation boardwalk & guardrail
    const walkDeck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.4, 3.2), woodMat);
    walkDeck.position.set(0, 0.5, 4.5);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(14, 0.12, 0.14), woodMat);
    rail.position.set(0, 1.45, 3.0);
    g.add(walkDeck, rail);
    for (let x = -6; x <= 6; x += 3) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.16), woodMat);
      p.position.set(x, 0.95, 3.0);
      g.add(p);
    }

    const signTex = makePlaqueTexture(THREE, 'xiaoyoukeng_sign', '#292524', '#eab308', '陽明山 · 小油坑', '地熱硫磺噴氣孔 805M', '#fde047');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 1.4, 0.2),
      new THREE.MeshStandardMaterial({ map: signTex || null, color: 0xffffff, roughness: 0.5 })
    );
    sign.position.set(-5.2, 1.8, 5.8);
    g.add(sign);

    // Animated Geothermal Steam Plumes from 3 vents
    const ventPositions = [
      [-2.3, 2.1, -2.2],
      [0.4, 4.2, -5.8],
      [3.0, 2.2, -2.5]
    ];
    for (let v = 0; v < ventPositions.length; v++) {
      const [vx, vy, vz] = ventPositions[v];
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), steamMat);
        puff.position.set(vx, vy + p * 1.8, vz);
        g.add(puff);
        steamVents.push({
          mesh: puff,
          parentGroup: g,
          baseX: vx,
          baseY: vy,
          baseZ: vz,
          phase: v * 1.7 + p * 0.33
        });
      }
    }

    return g;
  }

  function getOrBuildLandmark(THREE, lm) {
    if (builtLandmarkCache.has(lm.id)) return builtLandmarkCache.get(lm.id);
    let grp = null;
    if (lm.id === 'wuling') grp = buildWulingLandmark(THREE);
    else if (lm.id === 'taroko_changchun') grp = buildTarokoChangchunLandmark(THREE);
    else if (lm.id === 'qingshui_cliff') grp = buildQingshuiCliffLandmark(THREE);
    else if (lm.id === 'sunmoon_ita_thao') grp = buildSunMoonItaThaoLandmark(THREE);
    else if (lm.id === 'alishan_sacred_tree') grp = buildAlishanSacredTreeLandmark(THREE);
    else if (lm.id === 'yushan_tataka') grp = buildYushanTatakaLandmark(THREE);
    else if (lm.id === 'yangmingshan_xiaoyoukeng') grp = buildXiaoyoukengLandmark(THREE);

    if (grp) {
      builtLandmarkCache.set(lm.id, grp);
      if (landmarkRoot) landmarkRoot.add(grp);
    }
    return grp;
  }

  function updateNightMode(isNight) {
    const night = Boolean(isNight);
    for (let i = 0; i < nightEmissives.length; i++) {
      const item = nightEmissives[i];
      if (item && item.mat) {
        item.mat.emissiveIntensity = night ? item.night : item.day;
      }
    }
    if (sharedMats?.cloud) {
      sharedMats.cloud.color.setHex(night ? 0x94a3b8 : 0xf4f8ff);
      sharedMats.cloud.opacity = night ? 0.24 : 0.44;
    }
  }

  function isNearLandmark(x, z) {
    for (const [, pos] of landmarkWorldPos) {
      const dx = x - pos.x;
      const dz = z - pos.z;
      if (dx * dx + dz * dz < LANDMARK_CLEAR_R * LANDMARK_CLEAR_R) return true;
    }
    return false;
  }

  function isOnMappedRoad(x, z, marginM = 20) {
    const margin = Number.isFinite(marginM) ? marginM : 20;
    if (typeof root !== 'undefined' && root.SkyboundAirportInterior?.isInside?.(x, z, margin + 28)) {
      return true;
    }
    if (typeof root !== 'undefined' && root.SkyboundInteractiveLandmarks?.isInsideLandmark?.(x, z, Math.max(16, margin))) {
      return true;
    }
    const aps = typeof root !== 'undefined' && Array.isArray(root.allAirports) ? root.allAirports : null;
    if (aps) {
      for (let i = 0; i < aps.length; i++) {
        const a = aps[i];
        if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.z)) continue;
        const reach = (a.length || 2400) * 0.55 + 420;
        if (Math.abs(x - a.x) < reach && Math.abs(z - a.z) < reach) return true;
      }
    }
    const n1 = typeof root !== 'undefined' ? root.SkyboundTaiwanN1Freeway : null;
    if (n1) {
      if (typeof n1.isNearRoad === 'function') {
        if (n1.isNearRoad(x, z, Math.max(26, margin + 8))) return true;
      } else if (typeof n1.sampleRoadSurface === 'function') {
        const hit = n1.sampleRoadSurface(x, z);
        if (hit && hit.onRoad) return true;
      }
    }
    const tw = typeof root !== 'undefined' ? root.SkyboundTaiwanRoads : null;
    if (tw) {
      if (typeof tw.isNearRoad === 'function') {
        if (tw.isNearRoad(x, z, Math.max(18, margin))) return true;
      } else if (typeof tw.sampleRoadSurface === 'function') {
        const hit = tw.sampleRoadSurface(x, z);
        if (hit && hit.onRoad) return true;
      }
    }
    return false;
  }

  function getRoadStateKey() {
    const n1 = typeof root !== 'undefined' ? root.SkyboundTaiwanN1Freeway : null;
    const tw = typeof root !== 'undefined' ? root.SkyboundTaiwanRoads : null;
    const n1Count = n1 && typeof n1.getSegmentCount === 'function' ? n1.getSegmentCount() : 0;
    const twStats = tw && typeof tw.getStats === 'function' ? tw.getStats() : null;
    const sc = twStats ? (twStats.scenicSegments || 0) : 0;
    const nl = twStats ? (twStats.nlscSegments || 0) : 0;
    return `${n1Count}:${sc}:${nl}`;
  }

  function resolveLandmarkPlacement(lm, lonLatToWorld) {
    const base = lonLatToWorld(lm.lon, lm.lat);
    if (!base || !Number.isFinite(base.x) || !Number.isFinite(base.z)) return null;

    const layout = LANDMARK_SHOULDER_LAYOUT[lm.id];
    if (!layout) return { x: base.x, z: base.z, rotY: 0 };

    let tx = 0;
    let tz = -1;
    let foundTangent = false;

    const tw = typeof root !== 'undefined' ? root.SkyboundTaiwanRoads : null;
    const routes = tw && Array.isArray(tw.TAIWAN_SCENIC_ROUTES) ? tw.TAIWAN_SCENIC_ROUTES : null;
    if (routes) {
      const route = routes.find((r) => r.id === layout.routeId);
      if (route && Array.isArray(route.waypoints) && route.waypoints.length >= 2) {
        let bestIdx = 0;
        let bestD2 = Infinity;
        for (let i = 0; i < route.waypoints.length; i++) {
          const wp = route.waypoints[i];
          const d2 = (wp.lat - lm.lat) ** 2 + (wp.lon - lm.lon) ** 2;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestIdx = i;
          }
        }
        const prevWp = route.waypoints[Math.max(0, bestIdx - 1)];
        const nextWp = route.waypoints[Math.min(route.waypoints.length - 1, bestIdx + 1)];
        const pa = lonLatToWorld(prevWp.lon, prevWp.lat);
        const pb = lonLatToWorld(nextWp.lon, nextWp.lat);
        if (pa && pb) {
          const len = Math.hypot(pb.x - pa.x, pb.z - pa.z);
          if (len > 1) {
            tx = (pb.x - pa.x) / len;
            tz = (pb.z - pa.z) / len;
            foundTangent = true;
          }
        }
      }
    }

    if (!foundTangent && layout.fallbackPrev && layout.fallbackNext) {
      const pa = lonLatToWorld(layout.fallbackPrev[1], layout.fallbackPrev[0]);
      const pb = lonLatToWorld(layout.fallbackNext[1], layout.fallbackNext[0]);
      if (pa && pb) {
        const len = Math.hypot(pb.x - pa.x, pb.z - pa.z);
        if (len > 1) {
          tx = (pb.x - pa.x) / len;
          tz = (pb.z - pa.z) / len;
        }
      }
    }

    // Right-hand perpendicular normal to road tangent
    const nx = -tz;
    const nz = tx;
    const side = layout.side || 1;
    let dist = layout.offsetDist || 18;
    let px = base.x + nx * side * dist;
    let pz = base.z + nz * side * dist;

    // Ensure shoulder spot itself is clear of any road surface
    if (isOnMappedRoad(px, pz, 8)) {
      const altPx = base.x - nx * side * dist;
      const altPz = base.z - nz * side * dist;
      if (!isOnMappedRoad(altPx, altPz, 8)) {
        px = altPx;
        pz = altPz;
      } else {
        dist += 10;
        px = base.x + nx * side * dist;
        pz = base.z + nz * side * dist;
      }
    }

    const dirToRoadX = base.x - px;
    const dirToRoadZ = base.z - pz;
    const rotY = layout.faceRoad
      ? Math.atan2(dirToRoadX, dirToRoadZ)
      : Math.atan2(-dirToRoadX, -dirToRoadZ);

    return { x: px, z: pz, rotY };
  }

  function refreshNear(scene, cx, cz, lonLatToWorld, renderedGround, isNight) {
    if (!scene || typeof THREE === 'undefined') return 0;
    if (!ensureSceneContainers(scene, THREE)) return 0;

    const night = Boolean(isNight);
    if (night !== lastIsNight) {
      lastIsNight = night;
      updateNightMode(night);
    }

    const roadStateKey = getRoadStateKey();
    const moved = Math.hypot(cx - lastBuildPos.x, cz - lastBuildPos.z);
    if (hasBuiltOnce && moved < REBUILD_MOVE_M && roadStateKey === lastRoadStateKey && floraMeshes) {
      return stats.floraInstances;
    }
    hasBuiltOnce = true;
    lastBuildPos = { x: cx, z: cz };
    lastRoadStateKey = roadStateKey;
    stats.lastCenter = { x: cx, z: cz };
    stats.isNight = night;

    // Cache landmark shoulder world coordinates once lonLatToWorld is available
    if (typeof lonLatToWorld === 'function') {
      for (let i = 0; i < LANDMARKS.length; i++) {
        const lm = LANDMARKS[i];
        if (!landmarkWorldPos.has(lm.id)) {
          const placed = resolveLandmarkPlacement(lm, lonLatToWorld);
          if (placed) {
            landmarkWorldPos.set(lm.id, placed);
          }
        }
      }
    }

    const inTaiwan = isInsideTaiwan(cx, cz, lonLatToWorld);
    const groundFn = typeof renderedGround === 'function' ? renderedGround : (() => 0);

    // 1. Update Landmarks within 2.5 km (+ margin)
    let visibleLmCount = 0;
    for (let i = 0; i < LANDMARKS.length; i++) {
      const lm = LANDMARKS[i];
      const pos = landmarkWorldPos.get(lm.id);
      const dist = pos ? Math.hypot(pos.x - cx, pos.z - cz) : 1e9;
      if (inTaiwan && pos && dist <= STREAM_RADIUS_M + 200) {
        const grp = getOrBuildLandmark(THREE, lm);
        if (grp) {
          grp.position.set(pos.x, groundFn(pos.x, pos.z), pos.z);
          grp.rotation.y = pos.rotY || 0;
          grp.visible = true;
          visibleLmCount++;
        }
      } else if (builtLandmarkCache.has(lm.id)) {
        builtLandmarkCache.get(lm.id).visible = false;
      }
    }
    stats.builtLandmarks = builtLandmarkCache.size;
    stats.visibleLandmarks = visibleLmCount;

    // Reset instanced counts
    const meshList = Object.values(floraMeshes);
    for (let i = 0; i < meshList.length; i++) meshList[i].count = 0;
    cloudStates.length = 0;
    if (cloudMesh) cloudMesh.count = 0;

    if (!inTaiwan) {
      for (let i = 0; i < meshList.length; i++) meshList[i].visible = false;
      if (cloudMesh) cloudMesh.visible = false;
      stats.floraInstances = 0;
      stats.cloudCount = 0;
      stats.trailMarkerCount = 0;
      stats.trailBoulderCount = 0;
      return 0;
    }

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const setColorHex = (hex, lShift = 0) => {
      color.setHex(hex);
      if (lShift !== 0) color.offsetHSL(0, 0, lShift);
    };
    const pushInst = (mesh, maxCap, x, y, z, sx, sy, sz, yaw, tiltX = 0, tiltZ = 0) => {
      if (!mesh || mesh.count >= maxCap) return false;
      dummy.position.set(x, y, z);
      dummy.rotation.set(tiltX, yaw, tiltZ);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      const idx = mesh.count;
      mesh.setMatrixAt(idx, dummy.matrix);
      mesh.setColorAt(idx, color);
      mesh.count = idx + 1;
      return true;
    };

    // 2. Stratified Mountain Flora within 2.5 km
    // Inner dense ring (0..1100m, grid 48m) + outer mid-density ring (1100..2500m, grid 92m)
    const rings = [
      { grid: 48, minR: 0, maxR: 1100, densityBias: 0.78 },
      { grid: 92, minR: 1100, maxR: STREAM_RADIUS_M, densityBias: 0.62 }
    ];

    for (let rIdx = 0; rIdx < rings.length; rIdx++) {
      const { grid, minR, maxR, densityBias } = rings[rIdx];
      const minIx = Math.floor((cx - maxR) / grid);
      const maxIx = Math.floor((cx + maxR) / grid);
      const minIz = Math.floor((cz - maxR) / grid);
      const maxIz = Math.floor((cz + maxR) / grid);

      for (let iz = minIz; iz <= maxIz; iz++) {
        for (let ix = minIx; ix <= maxIx; ix++) {
          const jx = hash2(ix, iz, 11 + rIdx * 7);
          const jz = hash2(ix, iz, 23 + rIdx * 7);
          const tx = (ix + 0.14 + jx * 0.72) * grid;
          const tz = (iz + 0.14 + jz * 0.72) * grid;

          const dist = Math.hypot(tx - cx, tz - cz);
          if (dist < minR || dist > maxR) continue;

          const pick = hash2(ix, iz, 37);
          if (pick > densityBias) continue;

          const alt = groundFn(tx, tz);
          if (alt < 2.0 || alt > 3960) continue;

          if (isNearLandmark(tx, tz)) continue;
          // Enforce strict 15m road clearance across the ENTIRE 2500m scatter radius
          if (isOnMappedRoad(tx, tz, 15)) continue;

          const sizeRand = hash2(ix, iz, 53);
          const yaw = hash2(ix, iz, 67) * Math.PI * 2;
          const shade = (hash2(ix, iz, 79) - 0.5) * 0.08;
          const variant = hash2(ix, iz, 91);

          if (alt < 600) {
            // LOWLANDS (< 600m): Natural subtropical palms, banyan trees, roadside street trees
            if (variant < 0.34) {
              const h = 7.5 + sizeRand * 5.5;
              setColorHex(0x3b2d22, shade * 0.7);
              pushInst(floraMeshes.trunks, MAX_TRUNKS, tx, alt - 0.3, tz, 0.9, h, 0.9, yaw, 0.06, -0.04);
              setColorHex(0x283d25, shade * 0.8);
              pushInst(floraMeshes.palms, MAX_PALM, tx, alt + h - 0.5, tz, 2.1 + sizeRand * 0.7, 1.5, 2.1 + sizeRand * 0.7, yaw);
            } else if (variant < 0.68) {
              const h = 8.5 + sizeRand * 6.0;
              const cw = 5.4 + sizeRand * 3.2;
              setColorHex(0x36281e, shade * 0.7);
              pushInst(floraMeshes.trunks, MAX_TRUNKS, tx, alt - 0.3, tz, 2.1, h * 0.55, 2.1, yaw);
              setColorHex(0x1f331e, shade * 0.8);
              pushInst(floraMeshes.banyans, MAX_BANYAN, tx, alt + h * 0.62, tz, cw, h * 0.45, cw, yaw);
            } else {
              const h = 6.5 + sizeRand * 4.5;
              const cw = 3.2 + sizeRand * 1.8;
              setColorHex(0x3d2f24, shade * 0.7);
              pushInst(floraMeshes.trunks, MAX_TRUNKS, tx, alt - 0.2, tz, 1.0, h * 0.52, 1.0, yaw);
              setColorHex(0x334a2c, shade * 0.8);
              pushInst(floraMeshes.street, MAX_STREET, tx, alt + h * 0.68, tz, cw, h * 0.42, cw, yaw);
            }
          } else if (alt < 1600) {
            // MID-ELEVATION (600 - 1600m): Deep subtropical broadleaf forest & natural olive Taiwan bamboo groves
            if (variant < 0.46) {
              const h = 11.0 + sizeRand * 7.5;
              const cw = 3.6 + sizeRand * 1.8;
              setColorHex(0x334a2c, shade * 0.7);
              pushInst(floraMeshes.bamboo, MAX_BAMBOO, tx, alt - 0.2, tz, cw, h, cw, yaw);
            } else {
              const h = 10.5 + sizeRand * 7.5;
              const cw = 4.6 + sizeRand * 2.6;
              setColorHex(0x35281e, shade * 0.7);
              pushInst(floraMeshes.trunks, MAX_TRUNKS, tx, alt - 0.3, tz, 1.4, h * 0.52, 1.4, yaw);
              setColorHex(0x283d25, shade * 0.8);
              pushInst(floraMeshes.broadleaf, MAX_BROADLEAF, tx, alt + h * 0.66, tz, cw, h * 0.44, cw, yaw);
            }
          } else if (alt < 3000) {
            // SUBALPINE (1600 - 3000m): Tall Formosan Cypress / Cedar conifers & rocky cliff outcrops
            if (variant < 0.78) {
              const h = 14.0 + sizeRand * 11.0;
              const cw = 3.4 + sizeRand * 1.9;
              setColorHex(0x3b2d22, shade * 0.7);
              pushInst(floraMeshes.trunks, MAX_TRUNKS, tx, alt - 0.35, tz, 1.5, h * 0.58, 1.5, yaw);
              setColorHex(0x1f331e, shade * 0.75);
              pushInst(floraMeshes.conifers, MAX_CONIFER, tx, alt + h * 0.36, tz, cw, h * 0.68, cw, yaw);
            } else {
              const rw = 3.2 + sizeRand * 4.5;
              const rh = 2.6 + sizeRand * 3.8;
              setColorHex(0x5d6268, shade);
              pushInst(floraMeshes.cliffRocks, MAX_CLIFF_ROCK, tx, alt - 0.4, tz, rw, rh, rw * 0.85, yaw, 0.12, -0.08);
            }
          } else {
            // ALPINE PEAK (>= 3000m): Natural earthy Yushan dwarf bamboo clusters & rugged alpine granite boulders
            if (variant < 0.64) {
              const cw = 2.6 + sizeRand * 2.4;
              const ch = 1.1 + sizeRand * 0.9;
              setColorHex(0x3e5232, shade * 0.8);
              pushInst(floraMeshes.dwarfBamboo, MAX_DWARF_BAMBOO, tx, alt - 0.15, tz, cw, ch, cw, yaw);
            } else {
              const rw = 2.0 + sizeRand * 3.6;
              const rh = 1.4 + sizeRand * 2.4;
              setColorHex(0x73787f, shade);
              pushInst(floraMeshes.granite, MAX_GRANITE, tx, alt - 0.3, tz, rw, rh, rw * 0.9, yaw, (sizeRand - 0.5) * 0.3, 0.1);
            }
          }
        }
      }
    }

    // 3. Scattered Off-Road Trail Boulders & Timber Trail Markers along Central Mountain trails
    let markerCount = 0;
    let boulderCount = 0;
    if (typeof lonLatToWorld === 'function') {
      for (let tIdx = 0; tIdx < TRAIL_CORRIDORS.length; tIdx++) {
        const pts = TRAIL_CORRIDORS[tIdx].pts;
        for (let s = 0; s < pts.length - 1; s++) {
          const a = lonLatToWorld(pts[s][1], pts[s][0]);
          const b = lonLatToWorld(pts[s + 1][1], pts[s + 1][0]);
          if (!a || !b) continue;
          const segLen = Math.hypot(b.x - a.x, b.z - a.z);
          if (segLen < 10) continue;
          const steps = Math.min(36, Math.max(4, Math.floor(segLen / 180)));
          const nx = -(b.z - a.z) / segLen;
          const nz = (b.x - a.x) / segLen;
          const yaw = Math.atan2(b.x - a.x, b.z - a.z);

          for (let k = 0; k <= steps; k++) {
            const u = k / steps;
            const px = a.x + (b.x - a.x) * u;
            const pz = a.z + (b.z - a.z) * u;
            if (Math.hypot(px - cx, pz - cz) > STREAM_RADIUS_M) continue;

            const sideSign = k % 2 === 0 ? 1 : -1;
            let mx = px + nx * sideSign * 6.5;
            let mz = pz + nz * sideSign * 6.5;
            if (isOnMappedRoad(mx, mz, 3)) {
              mx = px + nx * sideSign * 14.5;
              mz = pz + nz * sideSign * 14.5;
            }
            if (!isOnMappedRoad(mx, mz, 2)) {
              const my = groundFn(mx, mz);
              // Timber trail marker post with bright orange/amber trail cap
              setColorHex(k % 3 === 0 ? 0xea580c : 0x8a5a36, 0);
              if (pushInst(floraMeshes.trailMarkers, MAX_TRAIL_MARKER, mx, my - 0.1, mz, 1.0, 1.0, 1.0, yaw)) {
                markerCount++;
              }
            }

            // Scattered off-road trail edge boulders (strictly clear of all roads)
            for (let bSide = -1; bSide <= 1; bSide += 2) {
              const j = hash2(tIdx * 100 + k, bSide + 2, 131);
              if (j < 0.35) continue;
              const bx = px + nx * bSide * (18.5 + j * 9.5);
              const bz = pz + nz * bSide * (18.5 + j * 9.5);
              if (isOnMappedRoad(bx, bz, 15)) continue;
              const by = groundFn(bx, bz);
              const bs = 0.65 + j * 1.15;
              setColorHex(0x78746e, (j - 0.5) * 0.08);
              if (pushInst(floraMeshes.trailBoulders, MAX_TRAIL_BOULDER, bx, by - 0.15, bz, bs * 1.2, bs * 0.72, bs, j * Math.PI * 2)) {
                boulderCount++;
              }
            }
          }
        }
      }
    }

    // Also scatter subtle alpine trail boulders when driving high mountain terrain (> 1400m)
    const bGrid = 110;
    const minBx = Math.floor((cx - 1200) / bGrid);
    const maxBx = Math.floor((cx + 1200) / bGrid);
    const minBz = Math.floor((cz - 1200) / bGrid);
    const maxBz = Math.floor((cz + 1200) / bGrid);
    for (let iz = minBz; iz <= maxBz; iz++) {
      for (let ix = minBx; ix <= maxBx; ix++) {
        const j = hash2(ix, iz, 211);
        if (j < 0.74) continue;
        const bx = (ix + 0.2 + hash2(ix, iz, 223) * 0.6) * bGrid;
        const bz = (iz + 0.2 + hash2(ix, iz, 227) * 0.6) * bGrid;
        const by = groundFn(bx, bz);
        if (by < 1400 || isNearLandmark(bx, bz) || isOnMappedRoad(bx, bz, 15)) continue;
        const bs = 0.7 + j * 1.4;
        setColorHex(0x6d7278, (j - 0.74) * 0.15);
        if (pushInst(floraMeshes.trailBoulders, MAX_TRAIL_BOULDER, bx, by - 0.2, bz, bs * 1.25, bs * 0.75, bs, j * 6.28)) {
          boulderCount++;
        }
      }
    }

    // Commit flora instanced buffers
    let totalFlora = 0;
    for (let i = 0; i < meshList.length; i++) {
      const m = meshList[i];
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      if (typeof m.computeBoundingSphere === 'function') m.computeBoundingSphere();
      totalFlora += m.count;
    }

    // 4. Drifting Alpine Sea of Clouds (雲海) around 1900 - 2550m in Central Mountain Range
    const centerAlt = groundFn(cx, cz);
    const nearHighMountains = centerAlt > 1100 || visibleLmCount > 0;
    if (cloudMesh && nearHighMountains) {
      for (let i = 0; i < MAX_CLOUD_PLANES; i++) {
        const a = hash2(i, 1, 307) * Math.PI * 2;
        const rad = 250 + hash2(i, 2, 311) * (STREAM_RADIUS_M + 400);
        const px = cx + Math.cos(a) * rad;
        const pz = cz + Math.sin(a) * rad;
        const cloudY = 1900 + hash2(i, 3, 313) * 650; // 1900m - 2550m
        const w = 360 + hash2(i, 4, 317) * 520;
        const d = 280 + hash2(i, 5, 331) * 440;
        const yaw = hash2(i, 6, 337) * Math.PI * 2;
        cloudStates.push({
          anchorX: cx,
          anchorZ: cz,
          x: px,
          y: cloudY,
          z: pz,
          w,
          d,
          yaw,
          vx: 4.5 + hash2(i, 7, 347) * 5.0,
          vz: 1.5 + (hash2(i, 8, 349) - 0.5) * 3.5,
          phase: i * 0.41
        });
        dummy.position.set(px, cloudY, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(w, 1, d);
        dummy.updateMatrix();
        cloudMesh.setMatrixAt(i, dummy.matrix);
      }
      cloudMesh.count = cloudStates.length;
      cloudMesh.visible = true;
      cloudMesh.instanceMatrix.needsUpdate = true;
      if (typeof cloudMesh.computeBoundingSphere === 'function') cloudMesh.computeBoundingSphere();
    } else if (cloudMesh) {
      cloudMesh.count = 0;
      cloudMesh.visible = false;
    }

    stats.floraInstances = totalFlora;
    stats.cloudCount = cloudStates.length;
    stats.trailMarkerCount = markerCount;
    stats.trailBoulderCount = boulderCount;
    return totalFlora;
  }

  function spawnRearWheelParticles(carState, dt) {
    if (!carState || typeof THREE === 'undefined') return;
    const speed = Number(carState.speed) || 0;
    const isOffroad = Boolean(carState.onDirt) || carState.surfaceType === 'gravel_offroad';
    if (!isOffroad || Math.abs(speed) <= 3.0) return;

    const absSpeed = Math.abs(speed);
    const hdg = Number(carState.heading) || 0;
    const fx = -Math.sin(hdg);
    const fz = -Math.cos(hdg);
    const rx = Math.cos(hdg);
    const rz = -Math.sin(hdg);
    const cx = Number(carState.x) || 0;
    const cy = Number(carState.y) || 0;
    const cz = Number(carState.z) || 0;

    // Speed-scaled emission rate
    const rateScale = clamp((absSpeed - 3.0) / 14.0, 0.25, 1.8);
    dustEmitAccum += dt * 42 * rateScale;
    gravelEmitAccum += dt * 30 * rateScale;

    while (dustEmitAccum >= 1.0) {
      dustEmitAccum -= 1.0;
      const side = (dustCursor % 2 === 0) ? -0.82 : 0.82;
      const jitter = ((dustCursor * 37) % 100) / 100 - 0.5;
      const px = cx - fx * 1.55 + rx * side + jitter * 0.28;
      const py = cy + 0.14;
      const pz = cz - fz * 1.55 + rz * side + jitter * 0.28;
      const p = {
        x: px,
        y: py,
        z: pz,
        vx: -fx * (1.5 + absSpeed * 0.16) + jitter * 1.4,
        vy: 0.75 + Math.abs(jitter) * 1.2 + rateScale * 0.4,
        vz: -fz * (1.5 + absSpeed * 0.16) - jitter * 1.4,
        life: 0,
        maxLife: 0.75 + Math.abs(jitter) * 0.5,
        startScale: 0.35 + rateScale * 0.16
      };
      if (dustParticles.length < MAX_DUST) dustParticles.push(p);
      else dustParticles[dustCursor % MAX_DUST] = p;
      dustCursor++;
    }

    while (gravelEmitAccum >= 1.0) {
      gravelEmitAccum -= 1.0;
      const side = (gravelCursor % 2 === 0) ? -0.80 : 0.80;
      const jitter = ((gravelCursor * 53) % 100) / 100 - 0.5;
      const px = cx - fx * 1.45 + rx * side;
      const py = cy + 0.10;
      const pz = cz - fz * 1.45 + rz * side;
      const g = {
        x: px,
        y: py,
        z: pz,
        vx: -fx * (2.6 + absSpeed * 0.32) + jitter * 2.4,
        vy: 1.8 + Math.abs(jitter) * 2.2 + rateScale * 0.8,
        vz: -fz * (2.6 + absSpeed * 0.32) - jitter * 2.4,
        rot: jitter * 6.0,
        life: 0,
        maxLife: 0.48 + Math.abs(jitter) * 0.28,
        scale: 0.65 + Math.abs(jitter) * 0.9
      };
      if (gravelParticles.length < MAX_GRAVEL) gravelParticles.push(g);
      else gravelParticles[gravelCursor % MAX_GRAVEL] = g;
      gravelCursor++;
    }
  }

  function updateEffects(dt, carState) {
    if (typeof THREE === 'undefined') return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    animClock += safeDt;

    // 1. Drifting Sea of Clouds (雲海)
    if (cloudMesh && cloudStates.length > 0) {
      const dummy = new THREE.Object3D();
      const wrapR = STREAM_RADIUS_M + 450;
      for (let i = 0; i < cloudStates.length; i++) {
        const c = cloudStates[i];
        c.x += c.vx * safeDt;
        c.z += c.vz * safeDt;
        if (c.x - c.anchorX > wrapR) c.x -= wrapR * 2;
        if (c.x - c.anchorX < -wrapR) c.x += wrapR * 2;
        if (c.z - c.anchorZ > wrapR) c.z -= wrapR * 2;
        if (c.z - c.anchorZ < -wrapR) c.z += wrapR * 2;

        const bobY = c.y + Math.sin(animClock * 0.45 + c.phase) * 8.0;
        dummy.position.set(c.x, bobY, c.z);
        dummy.rotation.set(0, c.yaw + Math.sin(animClock * 0.1 + c.phase) * 0.05, 0);
        dummy.scale.set(c.w, 1, c.d);
        dummy.updateMatrix();
        cloudMesh.setMatrixAt(i, dummy.matrix);
      }
      cloudMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Waterfall Shimmer (太魯閣長春祠飛瀑)
    for (let i = 0; i < waterfallShaders.length; i++) {
      const wf = waterfallShaders[i];
      if (wf.tex && wf.tex.offset) {
        wf.tex.offset.y = (wf.tex.offset.y - safeDt * 1.45) % 1;
      }
      if (wf.mat) {
        wf.mat.opacity = 0.72 + Math.sin(animClock * 6.0 + i) * 0.10;
      }
    }

    // 3. Geothermal Steam Plumes (陽明山小油坑噴氣)
    for (let i = 0; i < steamVents.length; i++) {
      const sv = steamVents[i];
      if (!sv.parentGroup || !sv.parentGroup.visible) continue;
      const cycle = (animClock * 0.38 + sv.phase) % 1;
      sv.mesh.position.set(
        sv.baseX + Math.sin(animClock * 1.4 + sv.phase) * 0.45 + cycle * 0.9,
        sv.baseY + cycle * 6.5,
        sv.baseZ + Math.cos(animClock * 1.1 + sv.phase) * 0.35
      );
      const s = 0.65 + cycle * 2.1;
      sv.mesh.scale.set(s, s * 1.15, s);
    }

    // 4. Off-road Dust & Gravel Spray behind Rear Wheels
    if (carState) {
      spawnRearWheelParticles(carState, safeDt);
    }

    if (dustMesh) {
      const dummy = new THREE.Object3D();
      let activeDust = 0;
      for (let i = dustParticles.length - 1; i >= 0; i--) {
        const p = dustParticles[i];
        p.life += safeDt;
        if (p.life >= p.maxLife) {
          dustParticles.splice(i, 1);
          continue;
        }
        const t = p.life / p.maxLife;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;
        p.vx *= Math.exp(-safeDt * 2.2);
        p.vz *= Math.exp(-safeDt * 2.2);
        p.vy *= Math.exp(-safeDt * 0.8);

        const s = p.startScale * (1.0 + t * 2.8) * (1.0 - t * 0.45);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(t * 2.0, t * 1.5, 0);
        dummy.scale.set(s, s * 0.82, s);
        dummy.updateMatrix();
        dustMesh.setMatrixAt(activeDust++, dummy.matrix);
      }
      dustMesh.count = activeDust;
      dustMesh.visible = activeDust > 0;
      if (activeDust > 0) dustMesh.instanceMatrix.needsUpdate = true;
      stats.activeDustParticles = activeDust;
    }

    if (gravelMesh) {
      const dummy = new THREE.Object3D();
      let activeGravel = 0;
      for (let i = gravelParticles.length - 1; i >= 0; i--) {
        const p = gravelParticles[i];
        p.life += safeDt;
        if (p.life >= p.maxLife) {
          gravelParticles.splice(i, 1);
          continue;
        }
        p.vy -= 9.8 * safeDt;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        const t = p.life / p.maxLife;
        const s = p.scale * (1.0 - t * 0.4);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rot + p.life * 8, p.rot * 0.5 + p.life * 6, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        gravelMesh.setMatrixAt(activeGravel++, dummy.matrix);
      }
      gravelMesh.count = activeGravel;
      gravelMesh.visible = activeGravel > 0;
      if (activeGravel > 0) gravelMesh.instanceMatrix.needsUpdate = true;
      stats.activeGravelParticles = activeGravel;
    }
  }

  function getStats() {
    return {
      landmarkCount: stats.landmarkCount,
      builtLandmarks: stats.builtLandmarks,
      visibleLandmarks: stats.visibleLandmarks,
      floraInstances: stats.floraInstances,
      cloudCount: stats.cloudCount,
      trailMarkerCount: stats.trailMarkerCount,
      trailBoulderCount: stats.trailBoulderCount,
      activeDustParticles: stats.activeDustParticles,
      activeGravelParticles: stats.activeGravelParticles,
      lastCenter: { x: stats.lastCenter.x, z: stats.lastCenter.z },
      isNight: stats.isNight
    };
  }

  const api = {
    LANDMARKS,
    refreshNear,
    updateEffects,
    getStats
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof root !== 'undefined') root.SkyboundTaiwanScenic = api;
})(typeof window !== 'undefined' ? window : globalThis);
