(function (root) {
  'use strict';

  // Real-World Global Bridges Catalog (27 iconic bridges worldwide at true lat/lon, heading, span & height)
  // Types: 'suspension', 'cable_stayed', 'arch'
  const WORLD_BRIDGES = [
    // --- Taiwan (台灣真實大橋) ---
    { id: 'danjiang', name: '淡江大橋 Danjiang Bridge', lat: 25.1686, lon: 121.4250, headingDeg: 38, length: 920, width: 44, deckH: 22, towerH: 200, type: 'cable_stayed', towers: 1, color: 0xeceff1, cableColor: 0xcfd8dc },
    { id: 'guandu', name: '關渡大橋 Guandu Bridge', lat: 25.1258, lon: 121.4573, headingDeg: 78, length: 539, width: 22, deckH: 15, towerH: 52, type: 'arch', towers: 3, color: 0xc62828, cableColor: 0xb71c1c },
    { id: 'newtaipei', name: '新北大橋 New Taipei Bridge', lat: 25.0528, lon: 121.4820, headingDeg: 22, length: 1075, width: 32, deckH: 18, towerH: 135, type: 'cable_stayed', towers: 1, color: 0xf5f7fa, cableColor: 0xdce4ea },
    { id: 'chongyang', name: '重陽大橋 Chongyang Bridge', lat: 25.0853, lon: 121.5050, headingDeg: 68, length: 905, width: 24, deckH: 16, towerH: 68, type: 'cable_stayed', towers: 2, color: 0xd32f2f, cableColor: 0xe57373 },
    { id: 'taipei_br', name: '台北大橋 Taipei Bridge', lat: 25.0632, lon: 121.5052, headingDeg: 85, length: 482, width: 28, deckH: 14, towerH: 32, type: 'arch', towers: 2, color: 0x78909c, cableColor: 0x90a4ae },
    { id: 'dazhi', name: '大直橋 Dazhi Bridge', lat: 25.0757, lon: 121.5468, headingDeg: 18, length: 835, width: 26, deckH: 14, towerH: 58, type: 'cable_stayed', towers: 1, color: 0xd84315, cableColor: 0xffab91 },
    { id: 'shezi', name: '社子大橋 Shezi Bridge', lat: 25.1069, lon: 121.5015, headingDeg: 46, length: 435, width: 30, deckH: 15, towerH: 105, type: 'cable_stayed', towers: 1, color: 0xfafafa, cableColor: 0xe0e0e0 },
    { id: 'gaoping', name: '高屏溪斜張橋 Gaoping Bridge', lat: 22.7712, lon: 120.4535, headingDeg: 102, length: 2200, width: 34, deckH: 24, towerH: 183, type: 'cable_stayed', towers: 1, color: 0xeceff1, cableColor: 0xb0bec5 },
    { id: 'penghu', name: '澎湖跨海大橋 Penghu Great Bridge', lat: 23.6500, lon: 119.5465, headingDeg: 14, length: 2494, width: 16, deckH: 14, towerH: 26, type: 'arch', towers: 2, color: 0xe0e6ea, cableColor: 0x90a4ae },

    // --- East Asia (Japan, Korea, Hong Kong, China) ---
    { id: 'rainbow_tokyo', name: 'Rainbow Bridge Tokyo', lat: 35.6366, lon: 139.7631, headingDeg: 126, length: 798, width: 30, deckH: 52, towerH: 126, type: 'suspension', towers: 2, color: 0xf4f6f8, cableColor: 0xd5dde2 },
    { id: 'tokyo_gate', name: 'Tokyo Gate Bridge', lat: 35.6108, lon: 139.8266, headingDeg: 58, length: 1618, width: 24, deckH: 54, towerH: 88, type: 'arch', towers: 2, color: 0x607d8b, cableColor: 0x90a4ae },
    { id: 'akashi', name: 'Akashi Kaikyo Bridge 明石海峽大橋', lat: 34.6175, lon: 135.0217, headingDeg: 145, length: 3911, width: 35, deckH: 65, towerH: 298, type: 'suspension', towers: 2, color: 0xb0bec5, cableColor: 0xcfd8dc },
    { id: 'incheon', name: 'Incheon Bridge 仁川大橋', lat: 37.4139, lon: 126.5653, headingDeg: 108, length: 2400, width: 33, deckH: 74, towerH: 238, type: 'cable_stayed', towers: 2, color: 0xeceff1, cableColor: 0xcfd8dc },
    { id: 'tsing_ma', name: 'Tsing Ma Bridge 青馬大橋', lat: 22.3514, lon: 114.0740, headingDeg: 78, length: 2160, width: 41, deckH: 62, towerH: 206, type: 'suspension', towers: 2, color: 0x9ea7ad, cableColor: 0xcfd8dc },
    { id: 'hzmb', name: 'Hong Kong-Zhuhai-Macau Bridge 港珠澳大橋', lat: 22.2830, lon: 113.8050, headingDeg: 84, length: 3200, width: 33, deckH: 42, towerH: 163, type: 'cable_stayed', towers: 2, color: 0xf0f4f8, cableColor: 0xcfd8dc },
    { id: 'yangpu', name: 'Yangpu Bridge 楊浦大橋', lat: 31.2580, lon: 121.5425, headingDeg: 124, length: 1172, width: 30, deckH: 48, towerH: 208, type: 'cable_stayed', towers: 2, color: 0xe8edf2, cableColor: 0xcfd8dc },

    // --- North America ---
    { id: 'golden_gate', name: 'Golden Gate Bridge', lat: 37.8199, lon: -122.4783, headingDeg: 168, length: 2737, width: 27, deckH: 67, towerH: 227, type: 'suspension', towers: 2, color: 0xc0362c, cableColor: 0xc94236 },
    { id: 'sf_bay', name: 'San Francisco-Oakland Bay Bridge', lat: 37.7983, lon: -122.3778, headingDeg: 54, length: 3100, width: 36, deckH: 64, towerH: 160, type: 'suspension', towers: 2, color: 0xcfd8dc, cableColor: 0xeceff1 },
    { id: 'brooklyn', name: 'Brooklyn Bridge', lat: 40.7061, lon: -73.9969, headingDeg: 128, length: 1825, width: 26, deckH: 41, towerH: 84, type: 'suspension', towers: 2, color: 0x9e9589, cableColor: 0xb0bec5 },
    { id: 'verrazzano', name: 'Verrazzano-Narrows Bridge', lat: 40.6066, lon: -74.0447, headingDeg: 85, length: 2980, width: 31, deckH: 69, towerH: 211, type: 'suspension', towers: 2, color: 0x78909c, cableColor: 0xb0bec5 },
    { id: 'lions_gate', name: 'Lions Gate Bridge', lat: 49.3150, lon: -123.1380, headingDeg: 162, length: 1823, width: 16, deckH: 61, towerH: 111, type: 'suspension', towers: 2, color: 0x4f7a65, cableColor: 0x80a894 },

    // --- Europe & Middle East ---
    { id: 'tower_bridge', name: 'Tower Bridge London', lat: 51.5055, lon: -0.0754, headingDeg: 28, length: 244, width: 18, deckH: 14, towerH: 65, type: 'suspension', towers: 2, color: 0xccb89d, cableColor: 0x3b82b8 },
    { id: 'ponte_25', name: 'Ponte 25 de Abril Lisbon', lat: 38.6897, lon: -9.1770, headingDeg: 170, length: 2277, width: 26, deckH: 70, towerH: 190, type: 'suspension', towers: 2, color: 0xc0392b, cableColor: 0xd35400 },
    { id: 'bosphorus', name: 'Bosphorus Bridge Istanbul', lat: 41.0458, lon: 29.0342, headingDeg: 112, length: 1560, width: 33, deckH: 64, towerH: 165, type: 'suspension', towers: 2, color: 0xeceff1, cableColor: 0xb0bec5 },
    { id: 'oresund', name: 'Oresund Bridge', lat: 55.5700, lon: 12.8300, headingDeg: 116, length: 2800, width: 24, deckH: 57, towerH: 204, type: 'cable_stayed', towers: 2, color: 0xdce2e8, cableColor: 0xb0bec5 },

    // --- Oceania & South America ---
    { id: 'sydney_harbour', name: 'Sydney Harbour Bridge', lat: -33.8523, lon: 151.2108, headingDeg: 26, length: 1149, width: 49, deckH: 49, towerH: 134, type: 'arch', towers: 1, color: 0x6f7b82, cableColor: 0x8d99a0 },
    { id: 'octavio_frias', name: 'Octavio Frias Cable-Stayed Bridge', lat: -23.6129, lon: -46.6991, headingDeg: 128, length: 900, width: 26, deckH: 20, towerH: 138, type: 'cable_stayed', towers: 1, color: 0xeceff1, cableColor: 0xcfd8dc }
  ];

  let rootGroup = null;
  const bridgeNodes = [];
  const nightGlowMats = [];
  let lastNight = null;

  function buildBridgeMesh(THREE, b, x, z, baseElev) {
    const group = new THREE.Group();
    group.name = 'WorldBridge_' + b.id;
    const deckY = Math.max(baseElev, 0) + b.deckH;
    const L = b.length;
    const W = b.width;
    const H = b.towerH;

    const structMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.42, metalness: 0.38 });
    const cableMat = new THREE.MeshStandardMaterial({ color: b.cableColor || 0xcfd8dc, roughness: 0.35, metalness: 0.65 });
    const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.88, metalness: 0.05 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.82, metalness: 0.05 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe4a8, emissive: 0xffc864, emissiveIntensity: 0.25, roughness: 0.3 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2233 });
    nightGlowMats.push(lampMat);

    // 1. Road Deck + Side Girder Fascia + Center Divider
    const deck = new THREE.Mesh(new THREE.BoxGeometry(W, 2.6, L), asphaltMat);
    deck.position.y = deckY;
    group.add(deck);

    const girder = new THREE.Mesh(new THREE.BoxGeometry(W + 1.4, 2.2, L), structMat);
    girder.position.y = deckY - 1.8;
    group.add(girder);

    // Guardrails on both edges
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, L), structMat);
      rail.position.set(side * (W * 0.5 - 0.3), deckY + 1.6, 0);
      group.add(rail);
    }

    // 2. Concrete Foundation Piers into Water/Ground
    const pierCount = Math.max(4, Math.min(14, Math.round(L / 220)));
    const pierH = deckY + 18;
    for (let i = 0; i <= pierCount; i++) {
      const pz = -L * 0.46 + (i / pierCount) * (L * 0.92);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(W * 0.72, pierH, Math.max(4.5, W * 0.16)), concreteMat);
      pier.position.set(0, deckY - 2 - pierH * 0.5, pz);
      group.add(pier);
    }

    // 3. Superstructure by Bridge Type
    const towerZList = b.towers === 1 ? [0] : b.towers === 3 ? [-L * 0.28, 0, L * 0.28] : [-L * 0.24, L * 0.24];

    if (b.type === 'suspension') {
      const legW = Math.max(3.2, W * 0.12);
      const totalTowerH = H + 14;
      for (const tz of towerZList) {
        for (const side of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, totalTowerH, legW * 1.15), structMat);
          leg.position.set(side * (W * 0.52), totalTowerH * 0.5 - 12, tz);
          group.add(leg);
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 6, 6), beaconMat);
          beacon.position.set(side * (W * 0.52), totalTowerH - 11.2, tz);
          group.add(beacon);
        }
        // Horizontal crossbeams
        for (const frac of [0.55, 0.78, 0.95]) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(W * 1.06, legW * 0.9, legW * 0.9), structMat);
          beam.position.set(0, H * frac, tz);
          group.add(beam);
        }
      }
      // Parabolic main suspension cables + vertical hangers
      const segs = 24;
      const zMin = -L * 0.48, zMax = L * 0.48;
      const t1 = towerZList[0], t2 = towerZList[towerZList.length - 1];
      const sag = Math.max(12, (H - deckY) * 0.78);
      const cableY = (zVal) => {
        if (zVal >= t1 && zVal <= t2) {
          const u = (zVal - (t1 + t2) * 0.5) / ((t2 - t1) * 0.5 || 1);
          return H - sag * (1 - u * u);
        }
        const tNear = zVal < t1 ? t1 : t2;
        const zEnd = zVal < t1 ? zMin : zMax;
        const u = Math.min(1, Math.abs(zVal - tNear) / Math.max(1, Math.abs(zEnd - tNear)));
        return H - (H - deckY - 2) * (u * 0.75 + u * u * 0.25);
      };
      for (const side of [-1, 1]) {
        const cx = side * (W * 0.52);
        for (let i = 0; i < segs; i++) {
          const za = zMin + (i / segs) * (zMax - zMin);
          const zb = zMin + ((i + 1) / segs) * (zMax - zMin);
          const ya = cableY(za), yb = cableY(zb);
          const dz = zb - za, dy = yb - ya;
          const segLen = Math.hypot(dz, dy);
          const segMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, segLen, 5), cableMat);
          segMesh.position.set(cx, (ya + yb) * 0.5, (za + zb) * 0.5);
          segMesh.rotation.x = Math.atan2(dz, dy);
          group.add(segMesh);
          if (i % 2 === 1 && ya > deckY + 4) {
            const hangerH = ya - deckY;
            const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, hangerH, 4), cableMat);
            hanger.position.set(cx, deckY + hangerH * 0.5, za);
            group.add(hanger);
          }
        }
      }
    } else if (b.type === 'cable_stayed') {
      const legW = Math.max(3.4, W * 0.13);
      const totalTowerH = H + 12;
      const fanReach = b.towers === 1 ? L * 0.44 : L * 0.24;
      for (const tz of towerZList) {
        // A-frame or Twin Pylon
        for (const side of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, totalTowerH, legW * 1.2), structMat);
          leg.position.set(side * (W * 0.34), totalTowerH * 0.5 - 10, tz);
          leg.rotation.z = side * 0.065;
          group.add(leg);
        }
        const cap = new THREE.Mesh(new THREE.BoxGeometry(W * 0.45, legW * 1.4, legW * 1.3), structMat);
        cap.position.set(0, H, tz);
        group.add(cap);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.15, 6, 6), beaconMat);
        beacon.position.set(0, H + 2.5, tz);
        group.add(beacon);

        // Fan stay cables
        const pairs = 7;
        for (let k = 1; k <= pairs; k++) {
          const f = k / pairs;
          const topY = deckY + (H - deckY) * (0.48 + 0.48 * f);
          const reach = fanReach * f;
          for (const dir of [-1, 1]) {
            const targetZ = tz + dir * reach;
            if (Math.abs(targetZ) > L * 0.49) continue;
            for (const side of [-1, 1]) {
              const ax = side * (W * 0.18), bx = side * (W * 0.48);
              const dx = bx - ax, dy = deckY - topY, dz = targetZ - tz;
              const cLen = Math.hypot(dx, dy, dz);
              const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, cLen, 4), cableMat);
              stay.position.set((ax + bx) * 0.5, (topY + deckY) * 0.5, (tz + targetZ) * 0.5);
              stay.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
              group.add(stay);
            }
          }
        }
      }
    } else {
      // Steel Through-Arch Bridge (Guandu, Sydney Harbour, Tokyo Gate, etc.)
      const archCount = b.towers || 1;
      const archSpan = (L * 0.78) / archCount;
      const archRise = Math.max(18, H - deckY);
      const segs = 14;
      for (let a = 0; a < archCount; a++) {
        const zCenter = -L * 0.39 + (a + 0.5) * archSpan;
        for (const side of [-1, 1]) {
          const ax = side * (W * 0.48);
          for (let i = 0; i < segs; i++) {
            const u0 = -1 + (2 * i) / segs;
            const u1 = -1 + (2 * (i + 1)) / segs;
            const z0 = zCenter + u0 * archSpan * 0.48;
            const z1 = zCenter + u1 * archSpan * 0.48;
            const y0 = deckY + archRise * (1 - u0 * u0);
            const y1 = deckY + archRise * (1 - u1 * u1);
            const dz = z1 - z0, dy = y1 - y0;
            const sLen = Math.hypot(dz, dy);
            const rib = new THREE.Mesh(new THREE.BoxGeometry(Math.max(1.8, W * 0.08), sLen + 0.6, Math.max(2.0, W * 0.09)), structMat);
            rib.position.set(ax, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
            rib.rotation.x = Math.atan2(dz, dy);
            group.add(rib);
            if (i % 2 === 1 && y0 > deckY + 3) {
              const hH = y0 - deckY;
              const susp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, hH, 4), cableMat);
              susp.position.set(ax, deckY + hH * 0.5, z0);
              group.add(susp);
            }
          }
        }
        // Top arch cross-bracing
        const topBrace = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 1.8, 2.2), structMat);
        topBrace.position.set(0, deckY + archRise, zCenter);
        group.add(topBrace);
      }
    }

    // 4. Illuminated Streetlight Strip Along Bridge Deck (Instanced-style lightweight bars)
    const lampStep = Math.max(55, L / 24);
    const lampCount = Math.max(4, Math.floor(L / lampStep));
    for (let i = 0; i <= lampCount; i++) {
      const lz = -L * 0.46 + (i / lampCount) * (L * 0.92);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.45, 1.1), lampMat);
      lamp.position.set(0, deckY + 4.8, lz);
      group.add(lamp);
    }

    group.position.set(x, 0, z);
    group.rotation.y = -(b.headingDeg || 0) * Math.PI / 180;
    group.userData = { id: b.id, name: b.name, x, z, radius: L * 0.6 };

    // Merge static bridge components per material so each bridge renders in ~4-5 draw calls instead of 40-70!
    if (typeof THREE.BufferGeometry === 'function' && typeof THREE.BufferAttribute === 'function') {
      const buckets = new Map();
      const children = group.children.slice();
      for (const ch of children) {
        if (!ch.isMesh || !ch.geometry || !ch.material || Array.isArray(ch.material)) continue;
        ch.updateMatrix();
        const rawG = ch.geometry.index ? ch.geometry.toNonIndexed() : ch.geometry;
        const pos = rawG.getAttribute('position');
        if (!pos) continue;
        let bList = buckets.get(ch.material);
        if (!bList) { bList = []; buckets.set(ch.material, bList); }
        bList.push({ mesh: ch, rawG, mat: ch.matrix.clone(), castShadow: ch.castShadow, receiveShadow: ch.receiveShadow });
      }
      for (const [mat, list] of buckets.entries()) {
        if (list.length < 2) {
          for (const it of list) { if (it.rawG !== it.mesh.geometry) it.rawG.dispose(); }
          continue;
        }
        let totalVerts = 0, hasUv = true, hasNrm = true;
        for (const it of list) {
          const p = it.rawG.getAttribute('position');
          totalVerts += p.count;
          if (!it.rawG.getAttribute('normal')) hasNrm = false;
          if (!it.rawG.getAttribute('uv')) hasUv = false;
        }
        const posArr = new Float32Array(totalVerts * 3);
        const nrmArr = hasNrm ? new Float32Array(totalVerts * 3) : null;
        const uvArr = hasUv ? new Float32Array(totalVerts * 2) : null;
        const v3 = new THREE.Vector3(), n3 = new THREE.Vector3(), nMat = new THREE.Matrix3();
        let off3 = 0, off2 = 0, anyCast = false, anyRecv = false;
        for (const it of list) {
          const g = it.rawG;
          const p = g.getAttribute('position');
          const n = hasNrm ? g.getAttribute('normal') : null;
          const u = hasUv ? g.getAttribute('uv') : null;
          nMat.getNormalMatrix(it.mat);
          anyCast = anyCast || it.castShadow;
          anyRecv = anyRecv || it.receiveShadow;
          for (let vi = 0; vi < p.count; vi++) {
            v3.fromBufferAttribute(p, vi).applyMatrix4(it.mat);
            posArr[off3] = v3.x; posArr[off3 + 1] = v3.y; posArr[off3 + 2] = v3.z;
            if (nrmArr && n) {
              n3.fromBufferAttribute(n, vi).applyMatrix3(nMat).normalize();
              nrmArr[off3] = n3.x; nrmArr[off3 + 1] = n3.y; nrmArr[off3 + 2] = n3.z;
            }
            if (uvArr && u) {
              uvArr[off2] = u.getX(vi); uvArr[off2 + 1] = u.getY(vi);
            }
            off3 += 3; off2 += 2;
          }
          group.remove(it.mesh);
          it.mesh.geometry.dispose();
          if (it.rawG !== it.mesh.geometry) it.rawG.dispose();
        }
        const merged = new THREE.BufferGeometry();
        merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        if (nrmArr) merged.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
        if (uvArr) merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
        const mMesh = new THREE.Mesh(merged, mat);
        mMesh.castShadow = anyCast;
        mMesh.receiveShadow = anyRecv;
        group.add(mMesh);
      }
    }
    return group;
  }

  function init(scene, THREE, geoPointFn, groundHeightFn) {
    if (!scene || !THREE || typeof geoPointFn !== 'function') return null;
    if (rootGroup) {
      scene.remove(rootGroup);
      rootGroup = null;
    }
    bridgeNodes.length = 0;
    nightGlowMats.length = 0;
    lastNight = null;

    rootGroup = new THREE.Group();
    rootGroup.name = 'World_Real_3D_Bridges';

    for (const b of WORLD_BRIDGES) {
      const pt = geoPointFn(b.lat, b.lon);
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.z)) continue;
      let baseElev = 0;
      if (typeof groundHeightFn === 'function') {
        try {
          const g = groundHeightFn(pt.x, pt.z);
          if (Number.isFinite(g) && g > 0 && g < 3500) baseElev = Math.min(g, 25);
        } catch (_) {}
      }
      const mesh = buildBridgeMesh(THREE, b, pt.x, pt.z, baseElev);
      rootGroup.add(mesh);
      bridgeNodes.push(mesh);
    }

    scene.add(rootGroup);
    return rootGroup;
  }

  function update(cameraPos, isNight, visible = true) {
    if (!rootGroup) return;
    rootGroup.visible = visible;
    if (!visible || !cameraPos) return;

    const maxDistSq = 12000 * 12000;
    for (let i = 0; i < bridgeNodes.length; i++) {
      const b = bridgeNodes[i];
      const dx = b.position.x - cameraPos.x;
      const dz = b.position.z - cameraPos.z;
      b.visible = (dx * dx + dz * dz) < maxDistSq;
    }
    if (lastNight !== isNight) {
      lastNight = isNight;
      const emissiveI = isNight ? 1.35 : 0.18;
      for (let i = 0; i < nightGlowMats.length; i++) {
        nightGlowMats[i].emissiveIntensity = emissiveI;
      }
    }
  }

  const api = {
    WORLD_BRIDGES,
    init,
    update,
    count: WORLD_BRIDGES.length
  };

  if (typeof module !== 'undefined') module.exports = api;
  if (typeof root !== 'undefined') root.SkyboundWorldBridges = api;
})(typeof window !== 'undefined' ? window : global);
