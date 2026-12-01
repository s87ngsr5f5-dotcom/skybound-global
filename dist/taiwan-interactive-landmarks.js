'use strict';
// SKYBOUND GLOBAL — 1:1 Walkable & Interactive Taiwan Landmarks & Cultural Heritage
// Authentic architectural replicas grounded on 5-corner-sampled foundation plinths with
// smooth walkable staircases/interiors (getFloorY), scenery exclusion (isInsideLandmark),
// lazy distance streaming (refreshNear), and interactive E-key tour guide UI.
(function initSkyboundInteractiveLandmarks(globalScope) {
  const LOAD_DIST = 2600;
  const UNLOAD_DIST = 3200;
  const INTERACT_DIST = 180;

  const LANDMARKS = [
    {
      id: 'cksmh',
      name: '中正紀念堂與自由廣場園區',
      shortName: '中正紀念堂',
      label: '🏛️ 台北市 · 中正紀念堂與自由廣場（可登89階參觀）',
      lat: 25.0347,
      lon: 121.5218,
      hdg: 90,
      clearRadius: 210,
      group: '台灣在地實景地標（可參觀互動）',
      desc: '坐落於台北中正區，園區由西側 30 公尺高的五間六柱「自由廣場」牌樓展開，沿寬闊的民主大道直通 70 公尺高的白色大理石主堂體，南北兩側對稱矗立國家戲劇院與國家音樂廳。主堂體採雙層八角青琉璃瓦頂與 89 階花崗岩大階梯，堂內設有銅像、青天白日藻井與三軍儀隊禮台，全程可徒步攀登參觀。',
      highlights: ['自由廣場牌樓 (30m)', '民主大道石板廣場', '89階可步行大階梯', '雙層八角青琉璃瓦頂 (70m)', '主堂銅像與藻井國徽', '國家戲劇院 & 國家音樂廳'],
      tourStops: [
        { label: '🚪 自由廣場牌樓前', dx: -148, dy: 0.32, dz: 0, yaw: -Math.PI / 2 },
        { label: '🏛️ 民主大道中央', dx: -35, dy: 0.32, dz: 0, yaw: -Math.PI / 2 },
        { label: '🪜 89 階花崗岩階梯前', dx: 42, dy: 0.32, dz: 0, yaw: -Math.PI / 2 },
        { label: '👑 登上 89 階主堂大廳', dx: 84, dy: 14.55, dz: 0, yaw: -Math.PI / 2 },
        { label: '🎭 國家戲劇院前', dx: -35, dy: 0.32, dz: -46, yaw: 0 },
        { label: '🎵 國家音樂廳前', dx: -35, dy: 0.32, dz: 46, yaw: Math.PI },
      ],
    },
    {
      id: 'taipei101_plaza',
      name: '台北 101 景觀廣場與大廳入口',
      shortName: '台北 101 廣場',
      label: '🏙️ 台北市 · 台北 101 景觀廣場與 89F 觀景台入口',
      lat: 25.0339,
      lon: 121.5645,
      hdg: 0,
      clearRadius: 95,
      group: '台灣在地實景地標（可參觀互動）',
      desc: '位於信義計畫區核心的台北 101 迎賓廣場，以花崗岩放射狀鋪面串聯經典紅色 LOVE 公共藝術雕塑、香檳金 101 地標、挑高玻璃帷幕迎賓雨遮與 89F 觀景台導覽大廳，館內展示 660 噸黃金調質風阻尼球模型。',
      highlights: ['經典紅色 LOVE 雕塑', '玻璃帷幕迎賓大廳', '89F 觀景台導覽台', '660 噸風阻尼球展示'],
      tourStops: [
        { label: '❤️ LOVE 雕塑廣場前', dx: -22, dy: 0.30, dz: 36, yaw: 0 },
        { label: '✨ 101 迎賓大道', dx: 0, dy: 0.30, dz: 30, yaw: 0 },
        { label: '🔭 進入玻璃大廳與 89F 導覽台', dx: 0, dy: 0.45, dz: -12, yaw: 0 },
      ],
    },
    {
      id: 'npm_taipei',
      name: '國立故宮博物院',
      shortName: '故宮博物院',
      label: '🏺 台北市 · 國立故宮博物院（翠玉白菜／肉形石）',
      lat: 25.1024,
      lon: 121.5485,
      hdg: 0,
      clearRadius: 140,
      group: '台灣在地實景地標（可參觀互動）',
      desc: '依偎外雙溪翠綠山麓的北方宮殿式建築群，入口矗立「天下為公」白石牌樓，拾級而上白色大理石欄杆大階梯即可抵達米黃牆面、翠綠琉璃瓦頂的博物院正館大廳，近距離欣賞鎮院三寶「翠玉白菜」、「肉形石」與「毛公鼎」特展展櫃。',
      highlights: ['天下為公牌樓', '白玉欄杆可步行大階梯', '翠綠琉璃瓦宮殿屋頂', '翠玉白菜 / 肉形石 / 毛公鼎展櫃'],
      tourStops: [
        { label: '⛩️ 天下為公牌樓前', dx: 0, dy: 0.30, dz: 94, yaw: 0 },
        { label: '🪜 白玉大階梯入口', dx: 0, dy: 0.30, dz: 40, yaw: 0 },
        { label: '🏺 登上正館大廳（鎮院三寶）', dx: 0, dy: 9.05, dz: -2, yaw: 0 },
      ],
    },
    {
      id: 'longshan_temple',
      name: '萬華龍山寺',
      shortName: '萬華龍山寺',
      label: '🏮 台北市 · 萬華艋舺龍山寺（百年古蹟）',
      lat: 25.0372,
      lon: 121.4999,
      hdg: 0,
      clearRadius: 85,
      group: '台灣在地實景地標（可參觀互動）',
      desc: '始建於清乾隆三年（1738年）的國定古蹟，採台灣傳統三進四合院宮殿式格局。前有淨心瀑布廣場，步入華麗的燕尾翹脊山門與三川殿，可見精緻紅金蟠龍柱、中庭青銅天公爐、滿廊紅燈籠與莊嚴的圓通寶殿。',
      highlights: ['閩南燕尾翹脊屋頂', '紅金蟠龍石柱', '中庭青銅天公爐', '滿廊紅燈籠與圓通寶殿'],
      tourStops: [
        { label: '🏮 龍山寺山門廣場', dx: 0, dy: 0.30, dz: 46, yaw: 0 },
        { label: '🔥 中庭青銅天公爐前', dx: 0, dy: 0.48, dz: 14, yaw: 0 },
        { label: '🙏 圓通寶殿正殿', dx: 0, dy: 1.65, dz: -12, yaw: 0 },
      ],
    },
    {
      id: 'chihkan_tower',
      name: '台南赤崁樓',
      shortName: '台南赤崁樓',
      label: '🏯 台南市 · 赤崁樓（普羅民遮城與海神廟）',
      lat: 22.9975,
      lon: 120.2025,
      hdg: 0,
      clearRadius: 85,
      group: '台灣在地實景地標（可參觀互動）',
      desc: '台南最具代表性的歷史古蹟，結合 1653 年荷蘭紅磚普羅民遮城基座與清代飛簷歇山頂建築「海神廟」、「文昌閣」。庭園內排列九座清代御製贔屭石龜馱碑與碧綠錦鯉魚池，可循紅磚階梯登上樓閣俯瞰府城古韻。',
      highlights: ['荷蘭紅磚普羅民遮城基座', '海神廟 & 文昌閣雙層樓閣', '九座御製贔屭石龜碑', '庭園錦鯉魚池'],
      tourStops: [
        { label: '🧱 赤崁樓庭園入口', dx: 0, dy: 0.30, dz: 42, yaw: 0 },
        { label: '🐢 九座贔屭石龜碑前', dx: 0, dy: 0.30, dz: 22, yaw: 0 },
        { label: '🏯 登上紅磚城台海神廟', dx: 0, dy: 5.25, dz: 4, yaw: 0 },
      ],
    },
    {
      id: 'kaohsiung_music',
      name: '高雄流行音樂中心與亞灣海濱',
      shortName: '高雄流行音樂中心',
      label: '🌊 高雄市 · 高雄流行音樂中心與亞灣海濱步道',
      lat: 22.6186,
      lon: 120.2878,
      hdg: 180,
      clearRadius: 130,
      group: '台灣在地實景地標（可參觀互動）',
      desc: '矗立於高雄愛河灣與亞洲新灣區的海洋建築地標，以珊瑚礁、海浪與鯨魚意象打造六角蜂巢幾何玻璃高塔與海音館量體。沿親水海濱木棧道漫步或登上高架觀景步道，即可飽覽高雄港灣的壯麗海景。',
      highlights: ['六角蜂巢玻璃高塔群', '珊瑚礁意象海音館', '愛河灣親水木棧道', '亞灣海景觀景步道'],
      tourStops: [
        { label: '🌊 愛河灣海濱木棧道', dx: 0, dy: 0.38, dz: 46, yaw: 0 },
        { label: '🔭 登上亞灣海景觀景台', dx: 0, dy: 5.85, dz: 10, yaw: Math.PI },
        { label: '🎵 六角蜂巢高塔廣場', dx: -16, dy: 0.38, dz: 20, yaw: 0 },
      ],
    },
  ];

  // Runtime state per landmark
  const stateById = new Map();
  let cachedLonLatToWorld = null;
  let sharedMats = null;
  let lastNearbyId = null;
  let modalOpen = false;
  let activeModalLandmarkId = null;
  let lastTeleportFn = null;
  let uiInjected = false;

  function ensureState(lm) {
    let st = stateById.get(lm.id);
    if (!st) {
      st = {
        lm,
        wx: null,
        wz: null,
        baseY: null,
        group: null,
        floorZones: [],
      };
      stateById.set(lm.id, st);
    }
    return st;
  }

  function ensureCoords(lonLatToWorld) {
    const fn = lonLatToWorld || cachedLonLatToWorld || (typeof globalScope !== 'undefined' && globalScope.lonLatToWorld);
    if (typeof fn !== 'function') return false;
    cachedLonLatToWorld = fn;
    for (const lm of LANDMARKS) {
      const st = ensureState(lm);
      if (st.wx === null || st.wz === null) {
        const p = fn(lm.lon, lm.lat);
        if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) {
          st.wx = p.x;
          st.wz = p.z;
        }
      }
    }
    return true;
  }

  // --- Procedural Canvas Textures (headless-safe) ---
  function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
    if (typeof document === 'undefined' || typeof THREE === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) drawFn(g, w, h);
    const tex = new THREE.CanvasTexture(c);
    if (repeatX !== 1 || repeatY !== 1) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    tex.anisotropy = 4;
    return tex;
  }

  function makePlaqueTex(text, bg = '#0f2447', fg = '#ffd76a', border = '#e8b948', fontPx = 72) {
    return makeCanvasTex(512, 160, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = border;
      g.lineWidth = 8;
      g.strokeRect(8, 8, w - 16, h - 16);
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 2;
      g.strokeRect(18, 18, w - 36, h - 36);
      g.fillStyle = fg;
      g.font = `bold ${fontPx}px "Noto Serif TC", "PMingLiU", serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2 + 2);
    });
  }

  function makeTileRoofTex(baseHex, ribHex, hiHex, rx = 12, ry = 6) {
    return makeCanvasTex(256, 256, (g, w, h) => {
      g.fillStyle = baseHex;
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        g.fillStyle = ribHex;
        g.fillRect(x, 0, 5, h);
        g.fillStyle = hiHex;
        g.fillRect(x + 5, 0, 3, h);
      }
      for (let y = 0; y < h; y += 32) {
        g.fillStyle = 'rgba(0,0,0,0.16)';
        g.fillRect(0, y, w, 3);
      }
    }, rx, ry);
  }

  function makePlazaStoneTex(base1 = '#d8dce0', base2 = '#cfd5db', rx = 24, ry = 24) {
    return makeCanvasTex(256, 256, (g, w, h) => {
      g.fillStyle = base1;
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) {
        for (let x = 0; x < w; x += 64) {
          g.fillStyle = ((x + y) / 64) % 2 === 0 ? base1 : base2;
          g.fillRect(x + 1, y + 1, 62, 62);
          g.strokeStyle = 'rgba(80,92,104,0.22)';
          g.strokeRect(x, y, 64, 64);
        }
      }
    }, rx, ry);
  }

  function makeRedBrickTex(rx = 10, ry = 4) {
    return makeCanvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#c8bfb4';
      g.fillRect(0, 0, w, h);
      const bh = 16, bw = 42;
      for (let row = 0; row < h / bh; row++) {
        const off = (row % 2) * (bw / 2);
        for (let col = -1; col < w / bw + 1; col++) {
          g.fillStyle = (row + col) % 3 === 0 ? '#9c3a28' : ((row + col) % 2 === 0 ? '#a84330' : '#8d3222');
          g.fillRect(col * bw + off + 1, row * bh + 1, bw - 2, bh - 2);
        }
      }
    }, rx, ry);
  }

  function makeHoneycombTex() {
    return makeCanvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#0f2c3f';
      g.fillRect(0, 0, w, h);
      const r = 24;
      const dx = r * 1.5;
      const dy = r * Math.sqrt(3);
      for (let row = -1; row < 10; row++) {
        for (let col = -1; col < 10; col++) {
          const cx = col * dx;
          const cy = row * dy + (col % 2 ? dy / 2 : 0);
          g.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i;
            const px = cx + Math.cos(a) * (r - 2);
            const py = cy + Math.sin(a) * (r - 2);
            if (i === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          }
          g.closePath();
          g.fillStyle = (row + col) % 3 === 0 ? '#1b5575' : '#14415c';
          g.fill();
          g.strokeStyle = '#7ce8ff';
          g.lineWidth = 2.4;
          g.stroke();
        }
      }
    }, 4, 5);
  }

  function makeCofferedCeilingTex() {
    return makeCanvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#3b2416';
      g.fillRect(0, 0, w, h);
      // Concentric coffer rings
      for (let i = 0; i < 4; i++) {
        g.strokeStyle = i % 2 === 0 ? '#c99b3b' : '#5e3a22';
        g.lineWidth = 10;
        g.strokeRect(18 + i * 28, 18 + i * 28, w - 36 - i * 56, h - 36 - i * 56);
      }
      // Cobalt blue central disk
      g.beginPath();
      g.arc(w / 2, h / 2, 130, 0, Math.PI * 2);
      g.fillStyle = '#0c2c6b';
      g.fill();
      g.strokeStyle = '#e5bd56';
      g.lineWidth = 8;
      g.stroke();
      // 12-rayed white sun emblem
      g.fillStyle = '#ffffff';
      g.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12 - Math.PI / 2;
        const rad = i % 2 === 0 ? 102 : 52;
        const px = w / 2 + Math.cos(a) * rad;
        const py = h / 2 + Math.sin(a) * rad;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
      g.beginPath();
      g.arc(w / 2, h / 2, 46, 0, Math.PI * 2);
      g.fillStyle = '#0c2c6b';
      g.fill();
      g.beginPath();
      g.arc(w / 2, h / 2, 40, 0, Math.PI * 2);
      g.fillStyle = '#ffffff';
      g.fill();
    });
  }

  function getMaterials() {
    if (sharedMats || typeof THREE === 'undefined') return sharedMats;
    sharedMats = {
      whiteMarble: new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.34, metalness: 0.06 }),
      warmMarble: new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.38, metalness: 0.05 }),
      graniteStep: new THREE.MeshStandardMaterial({ color: 0xd0d4d9, roughness: 0.55, metalness: 0.04 }),
      plinthStone: new THREE.MeshStandardMaterial({ color: 0x6c737c, roughness: 0.82, metalness: 0.05 }),
      plazaStone: new THREE.MeshStandardMaterial({ map: makePlazaStoneTex('#d9dde2', '#cfd4da', 24, 24), roughness: 0.65, metalness: 0.04 }),
      avenueStone: new THREE.MeshStandardMaterial({ map: makePlazaStoneTex('#e7eaee', '#dde2e8', 16, 6), roughness: 0.52, metalness: 0.05 }),
      cobaltRoof: new THREE.MeshStandardMaterial({ map: makeTileRoofTex('#133a7c', '#0b2452', '#2658ab', 10, 5), roughness: 0.28, metalness: 0.18 }),
      imperialYellowRoof: new THREE.MeshStandardMaterial({ map: makeTileRoofTex('#d49b1a', '#9c6c0c', '#f2c44e', 10, 5), roughness: 0.30, metalness: 0.22 }),
      emeraldRoof: new THREE.MeshStandardMaterial({ map: makeTileRoofTex('#1b6b46', '#10472e', '#2d9163', 10, 5), roughness: 0.28, metalness: 0.18 }),
      terracottaRoof: new THREE.MeshStandardMaterial({ map: makeTileRoofTex('#a84225', '#782c16', '#c95c3c', 10, 5), roughness: 0.42, metalness: 0.10 }),
      vermilion: new THREE.MeshStandardMaterial({ color: 0xb0231b, roughness: 0.42, metalness: 0.08 }),
      palaceYellow: new THREE.MeshStandardMaterial({ color: 0xefe3be, roughness: 0.52, metalness: 0.04 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xe6b83c, roughness: 0.26, metalness: 0.78 }),
      bronze: new THREE.MeshStandardMaterial({ color: 0x4d3a27, roughness: 0.36, metalness: 0.72 }),
      darkGranite: new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.45, metalness: 0.12 }),
      redCarpet: new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85, metalness: 0.02 }),
      loveRed: new THREE.MeshStandardMaterial({ color: 0xdc1f26, roughness: 0.32, metalness: 0.16 }),
      redBrick: new THREE.MeshStandardMaterial({ map: makeRedBrickTex(10, 4), roughness: 0.78, metalness: 0.04 }),
      lawnGreen: new THREE.MeshStandardMaterial({ color: 0x3b7a3e, roughness: 0.88, metalness: 0.02 }),
      hedgeGreen: new THREE.MeshStandardMaterial({ color: 0x265c2c, roughness: 0.85, metalness: 0.02 }),
      waterPool: new THREE.MeshStandardMaterial({ color: 0x1e788a, roughness: 0.14, metalness: 0.25 }),
      woodDeck: new THREE.MeshStandardMaterial({ color: 0x946a42, roughness: 0.72, metalness: 0.05 }),
      glassCurtain: new THREE.MeshPhysicalMaterial({ color: 0xaad8f5, roughness: 0.10, metalness: 0.12, transparent: true, opacity: 0.36, side: THREE.DoubleSide }),
      honeycombGlass: new THREE.MeshStandardMaterial({ map: makeHoneycombTex(), roughness: 0.22, metalness: 0.48 }),
      steelFrame: new THREE.MeshStandardMaterial({ color: 0xd0d8e0, roughness: 0.32, metalness: 0.75 }),
      lanternGlow: new THREE.MeshStandardMaterial({ color: 0xff3b2f, emissive: 0xff4d24, emissiveIntensity: 1.2, roughness: 0.4 }),
      warmLamp: new THREE.MeshStandardMaterial({ color: 0xfff3d1, emissive: 0xffdf99, emissiveIntensity: 1.3, roughness: 0.3 }),
      jadeGreen: new THREE.MeshStandardMaterial({ color: 0x3fa862, roughness: 0.20, metalness: 0.10 }),
      jasperBrown: new THREE.MeshStandardMaterial({ color: 0x8b4a2b, roughness: 0.28, metalness: 0.08 }),
      stoneStele: new THREE.MeshStandardMaterial({ color: 0xb5b1a4, roughness: 0.72, metalness: 0.04 }),
      cofferCeiling: new THREE.MeshBasicMaterial({ map: makeCofferedCeilingTex() }),
    };
    return sharedMats;
  }

  // Helper to sample 5+ footprint corners so sloped terrain NEVER clips through plaza
  function computeGroundedBaseY(wx, wz, halfW, halfD, renderedGround) {
    const sample = (x, z) => {
      if (typeof renderedGround !== 'function') return 0;
      const v = renderedGround(x, z);
      return Number.isFinite(v) ? v : 0;
    };
    let maxY = sample(wx, wz);
    const pts = [
      [-halfW, -halfD], [halfW, -halfD], [-halfW, halfD], [halfW, halfD],
      [0, -halfD], [0, halfD], [-halfW, 0], [halfW, 0],
    ];
    for (const [dx, dz] of pts) {
      const y = sample(wx + dx, wz + dz);
      if (y > maxY) maxY = y;
    }
    return maxY + 0.15;
  }

  function addBox(root, w, h, d, x, y, z, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    root.add(m);
    return m;
  }

  function addCyl(root, rt, rb, h, seg, x, y, z, mat) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    root.add(m);
    return m;
  }

  function addPlaque(root, text, w, h, x, y, z, rotY, bg, fg, fontPx = 72) {
    const tex = makePlaqueTex(text, bg, fg, fg, fontPx);
    const mat = tex
      ? new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
      : getMaterials().gold;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    root.add(m);
    return m;
  }

  function addChineseRoof(root, w, d, h, x, y, z, roofMat, ridgeMat) {
    // Hip-and-gable inspired sloped pyramid roof with upturned eaves + golden ridge
    const base = addBox(root, w + 2.4, 0.8, d + 2.4, x, y + 0.4, z, roofMat);
    const mid = addBox(root, w * 0.84, h * 0.45, d * 0.82, x, y + 0.8 + h * 0.225, z, roofMat);
    const top = addBox(root, w * 0.64, h * 0.42, d * 0.56, x, y + 0.8 + h * 0.45 + h * 0.21, z, roofMat);
    // Ridge beam & upturned corner finials
    addBox(root, w * 0.66, 0.7, 0.7, x, y + 0.8 + h * 0.88, z, ridgeMat);
    const cx = w * 0.5 + 1.1;
    const cz = d * 0.5 + 1.1;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const eave = addBox(root, 1.8, 0.55, 1.8, x + sx * cx, y + 1.1, z + sz * cz, ridgeMat);
        eave.rotation.z = -sx * 0.35;
        eave.rotation.x = sz * 0.35;
      }
    }
    return [base, mid, top];
  }

  // =========================================================================
  // 1. 中正紀念堂與自由廣場園區 (CKS Memorial Hall & Liberty Square)
  // =========================================================================
  function buildCksmh(st) {
    const M = getMaterials();
    const root = new THREE.Group();
    root.name = 'Landmark_CKSMH';
    const zones = st.floorZones;

    // 1. Solid foundation plinth (296m x 226m) & main walkable stone plaza
    addBox(root, 298, 14.0, 228, -5, -7.0, 0, M.plinthStone);
    addBox(root, 296, 0.28, 224, -5, 0.14, 0, M.plazaStone);
    zones.push({ minX: -154, maxX: 144, minZ: -112, maxZ: 112, yFn: () => 0.28 });

    // Central Democracy Boulevard stone inlay axis (West Arch to Main Hall steps)
    addBox(root, 194, 0.05, 36, -42, 0.30, 0, M.avenueStone);
    // Landscaped low hedge strips on far North/South edges (zero sightline obstruction)
    for (const sz of [-1, 1]) {
      addBox(root, 120, 0.18, 26, -98, 0.34, sz * 88, M.lawnGreen);
      addBox(root, 118, 0.9, 1.6, -98, 0.75, sz * 74, M.hedgeGreen);
      addBox(root, 64, 0.18, 24, 98, 0.34, sz * 88, M.lawnGreen);
    }
    // Palace plaza lamp posts along Democracy Boulevard
    for (let lx = -115; lx <= 35; lx += 25) {
      for (const sz of [-1, 1]) {
        addCyl(root, 0.16, 0.24, 6.2, 8, lx, 3.3, sz * 21, M.whiteMarble);
        addBox(root, 0.85, 1.1, 0.85, lx, 6.8, sz * 21, M.warmLamp);
        addBox(root, 1.35, 0.3, 1.35, lx, 7.5, sz * 21, M.cobaltRoof);
      }
    }

    // 2. 自由廣場牌樓 (Liberty Square Arch) at lx = -135, 30m tall, 5 arches (6 pillars)
    const archX = -135;
    const pillarZs = [-28, -19, -8, 8, 19, 28];
    const pillarHs = [12.5, 17.5, 22.5, 22.5, 17.5, 12.5];
    pillarZs.forEach((pz, i) => {
      const ph = pillarHs[i];
      addBox(root, 3.2, 2.2, 3.2, archX, 1.3, pz, M.whiteMarble);
      addBox(root, 2.2, ph, 2.2, archX, 2.2 + ph / 2, pz, M.whiteMarble);
      addBox(root, 2.5, 0.9, 2.5, archX, 2.2 + ph, pz, M.vermilion);
    });
    // Crossbeams & 5 cobalt-blue curved glazed roofs
    const bays = [
      { z: 0, w: 16.5, y: 23.2, rh: 5.8 },
      { z: -13.5, w: 11.2, y: 18.2, rh: 4.4 },
      { z: 13.5, w: 11.2, y: 18.2, rh: 4.4 },
      { z: -23.5, w: 9.2, y: 13.2, rh: 3.6 },
      { z: 23.5, w: 9.2, y: 13.2, rh: 3.6 },
    ];
    for (const b of bays) {
      addBox(root, 2.6, 2.4, b.w, archX, b.y - 1.2, b.z, M.whiteMarble);
      addBox(root, 2.9, 0.8, b.w, archX, b.y - 2.6, b.z, M.vermilion);
      addChineseRoof(root, 5.4, b.w + 1.8, b.rh, archX, b.y, b.z, M.cobaltRoof, M.gold);
    }
    // Glowing calligraphy plaques "自由廣場" on both West & East sides
    addPlaque(root, '自由廣場', 9.2, 2.7, archX - 1.55, 21.8, 0, -Math.PI / 2, '#0b2254', '#ffd76a', 82);
    addPlaque(root, '自由廣場', 9.2, 2.7, archX + 1.55, 21.8, 0, Math.PI / 2, '#0b2254', '#ffd76a', 82);

    // 3. 國家戲劇院 (North, lz = -78) & 國家音樂廳 (South, lz = +78)
    const buildPalaceHall = (cx, cz, title) => {
      // White marble stepped base
      addBox(root, 56, 3.0, 36, cx, 1.75, cz, M.whiteMarble);
      // Vermilion inner hall wall
      addBox(root, 46, 13.0, 26, cx, 9.75, cz, M.palaceYellow);
      addBox(root, 46.6, 2.2, 26.6, cx, 15.6, cz, M.vermilion);
      // Vermilion colonnade pillars around perimeter
      for (let px = -24; px <= 24; px += 6) {
        addCyl(root, 0.55, 0.62, 13.0, 10, cx + px, 9.75, cz - 15.5, M.vermilion);
        addCyl(root, 0.55, 0.62, 13.0, 10, cx + px, 9.75, cz + 15.5, M.vermilion);
      }
      for (let pz = -10; pz <= 10; pz += 5) {
        addCyl(root, 0.55, 0.62, 13.0, 10, cx - 24, 9.75, cz + pz, M.vermilion);
        addCyl(root, 0.55, 0.62, 13.0, 10, cx + 24, 9.75, cz + pz, M.vermilion);
      }
      // Double-eave imperial golden-yellow glazed roof
      addChineseRoof(root, 56, 36, 5.2, cx, 16.3, cz, M.imperialYellowRoof, M.gold);
      addChineseRoof(root, 40, 24, 6.2, cx, 21.2, cz, M.imperialYellowRoof, M.gold);
      // Plaque facing Democracy Boulevard
      const facingZ = cz < 0 ? cz + 16.4 : cz - 16.4;
      const rotY = cz < 0 ? 0 : Math.PI;
      addPlaque(root, title, 8.6, 2.2, cx, 14.2, facingZ, rotY, '#5c1212', '#ffd76a', 68);
    };
    buildPalaceHall(-35, -78, '國家戲劇院');
    buildPalaceHall(-35, 78, '國家音樂廳');

    // 4. 中正紀念堂主堂體 (70m tall, East side lx = +50 to +136)
    // Lower white marble terrace (dy = 0.28 -> 6.5) & Upper terrace (dy = 6.5 -> 14.5)
    addBox(root, 84, 6.5, 112, 95, 3.25, 0, M.whiteMarble);
    addBox(root, 64, 8.0, 88, 101, 10.5, 0, M.whiteMarble);
    // Upper terrace walkable perimeter deck
    zones.push({ minX: 69, maxX: 133, minZ: -44, maxZ: 44, yFn: () => 14.5 });

    // Walkable 89-step Grand Granite Staircase (lx = 48 -> 76, lz = -14 -> +14, dy = 0.28 -> 14.5)
    const stepStart = 48;
    const stepEnd = 76;
    const stepCount = 30; // clean visual risers matching smooth 89-step ramp
    const stepRun = (stepEnd - stepStart) / stepCount;
    const stepRise = (14.5 - 0.28) / stepCount;
    for (let i = 0; i < stepCount; i++) {
      const sx = stepStart + (i + 0.5) * stepRun;
      const sh = 0.28 + (i + 1) * stepRise;
      addBox(root, stepRun + 0.15, sh, 28, sx, sh / 2, 0, M.graniteStep);
    }
    // Central carved white-marble Imperial Way relief strip (御路石)
    const rampLen = Math.hypot(stepEnd - stepStart, 14.5 - 0.28);
    const rampAngle = Math.atan2(14.5 - 0.28, stepEnd - stepStart);
    const centerStrip = addBox(root, rampLen, 0.35, 3.6, (stepStart + stepEnd) / 2, 7.55, 0, M.whiteMarble);
    centerStrip.rotation.z = rampAngle;
    // Flanking sloped white-marble balustrades
    for (const sz of [-14.6, 14.6]) {
      const rail = addBox(root, rampLen, 1.5, 1.2, (stepStart + stepEnd) / 2, 8.2, sz, M.whiteMarble);
      rail.rotation.z = rampAngle;
    }
    // Smooth sloped walkable ramp in getFloorY so Walk Mode climbs 89 steps effortlessly!
    zones.push({
      minX: stepStart - 1.0,
      maxX: stepEnd + 0.5,
      minZ: -14.5,
      maxZ: 14.5,
      yFn: (lx) => {
        const t = Math.max(0, Math.min(1, (lx - stepStart) / (stepEnd - stepStart)));
        return 0.28 + t * (14.5 - 0.28);
      },
    });

    // Main Hall Outer White Marble Walls (lx = 76 to 126, lz = -26 to +26, y = 14.5 to 38.5)
    const hallFloor = 14.5;
    const hallH = 24.0;
    const hallTop = hallFloor + hallH; // 38.5
    // Back wall (East, lx = 126)
    addBox(root, 2.2, hallH, 52, 126, hallFloor + hallH / 2, 0, M.whiteMarble);
    // North & South walls
    addBox(root, 50, hallH, 2.2, 101, hallFloor + hallH / 2, -26, M.whiteMarble);
    addBox(root, 50, hallH, 2.2, 101, hallFloor + hallH / 2, 26, M.whiteMarble);
    // West entrance facade with 16m-wide x 16m-tall open bronze portal!
    addBox(root, 2.2, hallH, 18, 76, hallFloor + hallH / 2, -17, M.whiteMarble);
    addBox(root, 2.2, hallH, 18, 76, hallFloor + hallH / 2, 17, M.whiteMarble);
    addBox(root, 2.4, hallH - 16, 16, 76, hallFloor + 16 + (hallH - 16) / 2, 0, M.whiteMarble);
    // Towering Open Double Bronze Doors (銅門) angled outward so player walks right in
    const doorL = addBox(root, 0.5, 15.8, 7.6, 74.2, hallFloor + 7.9, -10.8, M.bronze);
    doorL.rotation.y = 0.45;
    const doorR = addBox(root, 0.5, 15.8, 7.6, 74.2, hallFloor + 7.9, 10.8, M.bronze);
    doorR.rotation.y = -0.45;
    // Main Hall Exterior Plaque "中正紀念堂"
    addPlaque(root, '中正紀念堂', 11.0, 3.0, 74.6, hallFloor + 19.6, 0, -Math.PI / 2, '#0b2254', '#ffd76a', 76);

    // Walkable Main Hall Interior Details (lx = 77 to 125, lz = -24 to +24)
    addBox(root, 48, 0.12, 48, 101, hallFloor + 0.06, 0, M.warmMarble);
    // Ceremonial red carpet runner from entrance to honor guard platform
    addBox(root, 24, 0.04, 7.2, 87, hallFloor + 0.14, 0, M.redCarpet);
    // Honor Guard Platform & Brass Viewing Rails
    addBox(root, 6.5, 0.35, 22, 98, hallFloor + 0.22, 0, M.warmMarble);
    for (let rz = -10; rz <= 10; rz += 2.5) {
      addCyl(root, 0.06, 0.08, 1.1, 8, 94.6, hallFloor + 0.65, rz, M.gold);
    }
    addBox(root, 0.08, 0.08, 20, 94.6, hallFloor + 1.15, 0, M.gold);
    // Stylized Honor Guard figures on left & right of platform
    for (const gz of [-6.5, 6.5]) {
      addBox(root, 0.55, 1.05, 0.4, 98, hallFloor + 1.05, gz, M.whiteMarble);
      addCyl(root, 0.18, 0.18, 0.32, 8, 98, hallFloor + 1.78, gz, M.warmMarble);
      addCyl(root, 0.22, 0.20, 0.16, 10, 98, hallFloor + 1.98, gz, M.gold); // chromed helmet
    }
    // Marble Pedestal + Seated Bronze Statue (lx = 113, lz = 0)
    addBox(root, 12, 1.6, 14, 113, hallFloor + 0.8, 0, M.darkGranite);
    addBox(root, 9.6, 4.4, 11.2, 113, hallFloor + 3.8, 0, M.warmMarble);
    addPlaque(root, '倫理 · 民主 · 科學', 7.2, 1.6, 108.1, hallFloor + 3.8, 0, -Math.PI / 2, '#2a2f36', '#e6b83c', 52);
    // Sculpted Seated Bronze Statue
    addBox(root, 4.8, 3.8, 5.4, 113.5, hallFloor + 7.9, 0, M.bronze); // chair & lower body
    addBox(root, 3.6, 4.4, 4.2, 114.2, hallFloor + 11.4, 0, M.bronze); // torso
    addCyl(root, 1.15, 1.05, 2.2, 12, 113.8, hallFloor + 14.5, 0, M.bronze); // head
    // Coffered Ceiling with National Emblem Motif (藻井與青天白日國徽)
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), M.cofferCeiling);
    ceiling.position.set(101, hallTop - 0.35, 0);
    ceiling.rotation.x = Math.PI / 2;
    root.add(ceiling);
    // Warm interior hall light
    const hallLight = new THREE.PointLight(0xfff1d6, 1.3, 65, 1.4);
    hallLight.position.set(101, hallTop - 4.0, 0);
    root.add(hallLight);

    // 5. Iconic Double-Eave Octagonal Cobalt-Blue Glazed Tile Roof (雙層八角琉璃瓦頂, y = 38.5 -> 71.5m!)
    const roofCX = 101;
    // Lower octagonal eaves
    const lowerRoof = addCyl(root, 25.5, 37.5, 9.2, 8, roofCX, hallTop + 4.6, 0, M.cobaltRoof);
    lowerRoof.rotation.y = Math.PI / 8;
    // White marble octagonal clerestory drum
    const drum = addCyl(root, 24.5, 24.5, 4.0, 8, roofCX, hallTop + 11.2, 0, M.whiteMarble);
    drum.rotation.y = Math.PI / 8;
    // Upper octagonal pyramid roof
    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(28.5, 15.8, 8), M.cobaltRoof);
    upperRoof.position.set(roofCX, hallTop + 21.1, 0);
    upperRoof.rotation.y = Math.PI / 8;
    root.add(upperRoof);
    // Golden Finial (金色寶頂) at 71.5m!
    addCyl(root, 1.4, 2.8, 2.2, 8, roofCX, hallTop + 29.4, 0, M.gold);
    addCyl(root, 0.15, 1.1, 3.6, 8, roofCX, hallTop + 32.0, 0, M.gold);

    return root;
  }

  // =========================================================================
  // 2. 台北 101 景觀廣場與大廳入口 (Taipei 101 Plaza & Entrance Atrium)
  // =========================================================================
  function buildTaipei101Plaza(st) {
    const M = getMaterials();
    const root = new THREE.Group();
    root.name = 'Landmark_Taipei101Plaza';
    const zones = st.floorZones;

    // Solid plinth & polished marble/granite walkable plaza (110m x 110m)
    addBox(root, 114, 14.0, 114, 0, -7.0, 0, M.plinthStone);
    addBox(root, 110, 0.28, 110, 0, 0.14, 0, M.avenueStone);
    zones.push({ minX: -55, maxX: 55, minZ: -55, maxZ: 55, yFn: () => 0.28 });

    // Radial decorative granite circle at plaza center
    addCyl(root, 16, 16, 0.06, 28, 0, 0.30, 18, M.warmMarble);
    addCyl(root, 11, 11, 0.07, 28, 0, 0.31, 18, M.plazaStone);

    // Iconic Red LOVE Sculptural Monument (lx = -22, lz = +26)
    addBox(root, 5.2, 0.7, 2.4, -22, 0.63, 26, M.darkGranite);
    // L (top-left), O (top-right tilted), V (bottom-left), E (bottom-right)
    addBox(root, 1.6, 2.0, 0.85, -23.1, 4.1, 26, M.loveRed);
    const oMesh = addCyl(root, 0.95, 0.95, 0.85, 14, -20.8, 4.1, 26, M.loveRed);
    oMesh.rotation.x = Math.PI / 2;
    oMesh.rotation.z = -0.35;
    addBox(root, 1.6, 2.0, 0.85, -23.1, 2.0, 26, M.loveRed);
    addBox(root, 1.6, 2.0, 0.85, -20.8, 2.0, 26, M.loveRed);
    addPlaque(root, 'LOVE', 4.4, 3.6, -22, 3.05, 26.46, 0, '#dc1f26', '#ffffff', 96);

    // Sculptural 101 Gold Monument (lx = +22, lz = +26)
    addBox(root, 5.6, 0.7, 2.0, 22, 0.63, 26, M.darkGranite);
    addBox(root, 0.9, 4.4, 0.7, 20.1, 3.1, 26, M.gold);
    addCyl(root, 1.2, 1.2, 0.7, 16, 22.0, 3.1, 26, M.gold);
    addBox(root, 0.9, 4.4, 0.7, 23.9, 3.1, 26, M.gold);
    addPlaque(root, 'TAIPEI 101', 5.2, 1.4, 22, 0.65, 27.04, 0, '#141a24', '#ffd76a', 54);

    // Grand Glass Atrium Canopy & Walkable Entrance Vestibule (lx = -22..+22, lz = -32..-4)
    addBox(root, 44, 0.45, 28, 0, 0.22, -18, M.warmMarble);
    zones.push({ minX: -22, maxX: 22, minZ: -32, maxZ: -4, yFn: () => 0.44 });
    // Steel ribs & glass canopy roof
    addBox(root, 46, 0.35, 30, 0, 12.2, -18, M.glassCurtain);
    for (let sx = -20; sx <= 20; sx += 8) {
      addBox(root, 0.45, 12.2, 0.55, sx, 6.1, -4.5, M.steelFrame);
      addBox(root, 0.45, 12.2, 0.55, sx, 6.1, -31.5, M.steelFrame);
      addBox(root, 0.4, 0.55, 28, sx, 12.0, -18, M.steelFrame);
    }
    // Side glass walls (open front entry at lz = -4)
    addBox(root, 0.25, 12.0, 27, -22, 6.0, -18, M.glassCurtain);
    addBox(root, 0.25, 12.0, 27, 22, 6.0, -18, M.glassCurtain);
    addBox(root, 44, 12.0, 0.5, 0, 6.0, -32, M.darkGranite);
    // Entrance Header Sign
    addPlaque(root, 'TAIPEI 101 · 89F 觀景台大廳', 15.0, 2.4, 0, 10.6, -4.1, 0, '#0a192f', '#ffd76a', 52);

    // Interactive 89F Observatory Tour Kiosk (inside atrium, lx = +8, lz = -16)
    addBox(root, 5.2, 1.15, 1.8, 8, 1.0, -16, M.whiteMarble);
    addBox(root, 3.8, 2.4, 0.25, 8, 2.8, -16.8, M.darkGranite);
    addPlaque(root, '89F 觀景台 · 508m', 3.6, 2.1, 8, 2.8, -16.65, 0, '#0c2340', '#7ce8ff', 44);

    // 660-Ton Golden Wind Damper Display Model (lx = -9, lz = -18)
    const damper = new THREE.Mesh(new THREE.SphereGeometry(2.6, 20, 16), M.gold);
    damper.position.set(-9, 5.4, -18);
    root.add(damper);
    for (const dx of [-1.8, 1.8]) {
      addCyl(root, 0.08, 0.08, 4.4, 6, -9 + dx, 9.4, -18, M.steelFrame);
    }
    addCyl(root, 3.6, 3.8, 0.5, 18, -9, 0.68, -18, M.darkGranite);
    addPlaque(root, '660 噸黃金風阻尼球', 4.2, 1.1, -9, 1.45, -14.2, 0, '#1b1f29', '#ffd76a', 42);

    // Neat perimeter planters
    for (const sx of [-42, 42]) {
      addBox(root, 4.0, 0.8, 48, sx, 0.68, 16, M.whiteMarble);
      addBox(root, 3.2, 0.9, 46, sx, 1.35, 16, M.hedgeGreen);
    }

    return root;
  }

  // =========================================================================
  // 3. 國立故宮博物院 (National Palace Museum)
  // =========================================================================
  function buildNpmTaipei(st) {
    const M = getMaterials();
    const root = new THREE.Group();
    root.name = 'Landmark_NPM_Taipei';
    const zones = st.floorZones;

    // Solid deep embankment plinth (handles Waishuangxi hillside slope cleanly!)
    addBox(root, 154, 16.0, 210, 0, -8.0, 24, M.plinthStone);
    addBox(root, 150, 0.28, 206, 0, 0.14, 24, M.plazaStone);
    zones.push({ minX: -75, maxX: 75, minZ: -78, maxZ: 126, yFn: () => 0.28 });

    // Front Ceremonial Archway "天下為公" (lz = +84)
    const archZ = 84;
    for (const px of [-16, -9.5, -3.8, 3.8, 9.5, 16]) {
      const h = Math.abs(px) < 5 ? 11.5 : (Math.abs(px) < 11 ? 9.2 : 7.4);
      addBox(root, 1.3, h, 1.3, px, h / 2 + 0.28, archZ, M.whiteMarble);
    }
    addChineseRoof(root, 9.2, 3.4, 2.8, 0, 11.6, archZ, M.emeraldRoof, M.gold);
    addChineseRoof(root, 6.4, 3.0, 2.2, -6.6, 9.4, archZ, M.emeraldRoof, M.gold);
    addChineseRoof(root, 6.4, 3.0, 2.2, 6.6, 9.4, archZ, M.emeraldRoof, M.gold);
    addChineseRoof(root, 5.8, 2.8, 1.8, -12.8, 7.6, archZ, M.emeraldRoof, M.gold);
    addChineseRoof(root, 5.8, 2.8, 1.8, 12.8, 7.6, archZ, M.emeraldRoof, M.gold);
    addPlaque(root, '天下為公', 6.4, 1.8, 0, 10.6, archZ + 1.0, 0, '#103b28', '#ffd76a', 72);
    addPlaque(root, '天下為公', 6.4, 1.8, 0, 10.6, archZ - 1.0, Math.PI, '#103b28', '#ffd76a', 72);

    // Central stone promenade from Arch to Grand Stairs
    addBox(root, 24, 0.05, 52, 0, 0.30, 58, M.avenueStone);
    for (const sx of [-38, 38]) {
      addBox(root, 34, 0.16, 46, sx, 0.32, 58, M.lawnGreen);
    }

    // Elevated Palace Terrace (lz = -52 to +2, dy = 9.0m)
    const terraceY = 9.0;
    addBox(root, 126, terraceY, 56, 0, terraceY / 2, -26, M.whiteMarble);
    zones.push({ minX: -63, maxX: 63, minZ: -54, maxZ: 2, yFn: () => terraceY });

    // Walkable White Marble Balustrade Grand Stairway (lz = +34 -> +2, dy = 0.28 -> 9.0m)
    const stStart = 34;
    const stEnd = 2;
    const steps = 24;
    const run = (stStart - stEnd) / steps;
    const rise = (terraceY - 0.28) / steps;
    for (let i = 0; i < steps; i++) {
      const sz = stStart - (i + 0.5) * run;
      const sh = 0.28 + (i + 1) * rise;
      addBox(root, 22, sh, run + 0.12, 0, sh / 2, sz, M.graniteStep);
    }
    const stairLen = Math.hypot(stStart - stEnd, terraceY - 0.28);
    const stairAng = Math.atan2(terraceY - 0.28, stStart - stEnd);
    for (const sx of [-11.5, 11.5]) {
      const bal = addBox(root, 1.0, 1.35, stairLen, sx, 5.2, (stStart + stEnd) / 2, M.whiteMarble);
      bal.rotation.x = stairAng;
    }
    zones.push({
      minX: -11.5,
      maxX: 11.5,
      minZ: stEnd - 0.5,
      maxZ: stStart + 1.0,
      yFn: (lx, lz) => {
        const t = Math.max(0, Math.min(1, (stStart - lz) / (stStart - stEnd)));
        return 0.28 + t * (terraceY - 0.28);
      },
    });

    // Main Palace Exhibition Building (pale yellow walls + emerald-green glazed roofs)
    addBox(root, 92, 14.0, 34, 0, terraceY + 7.0, -28, M.palaceYellow);
    // Open walkable entrance foyer recess at center front (lx = -16..+16, lz = -16..+1)
    addBox(root, 32, 0.14, 18, 0, terraceY + 0.07, -7, M.warmMarble);
    // White marble front balustrade along terrace edge
    for (const sx of [-36, 36]) {
      addBox(root, 48, 1.15, 0.6, sx, terraceY + 0.58, 1.6, M.whiteMarble);
    }
    // Flanking palace wings & iconic multi-tier emerald-green glazed roofs
    addChineseRoof(root, 96, 38, 6.0, 0, terraceY + 14.0, -28, M.emeraldRoof, M.gold);
    addBox(root, 38, 7.5, 24, 0, terraceY + 23.0, -28, M.palaceYellow);
    addChineseRoof(root, 44, 28, 7.2, 0, terraceY + 26.8, -28, M.emeraldRoof, M.gold);
    addPlaque(root, '國立故宮博物院', 11.5, 2.6, 0, terraceY + 12.2, -10.8, 0, '#103b28', '#ffd76a', 68);

    // 3 Interactive Exhibition Display Vitrines right on the walkable foyer terrace!
    const exhibits = [
      { x: -10, title: '翠玉白菜 · Jadeite Cabbage', colorMat: M.jadeGreen, shape: 'cabbage' },
      { x: 0, title: '肉形石 · Meat-Shaped Stone', colorMat: M.jasperBrown, shape: 'stone' },
      { x: 10, title: '毛公鼎 · Mao Gong Ding', colorMat: M.bronze, shape: 'ding' },
    ];
    for (const ex of exhibits) {
      addBox(root, 3.2, 1.1, 2.2, ex.x, terraceY + 0.55, -7.5, M.darkGranite);
      addBox(root, 2.8, 2.2, 1.8, ex.x, terraceY + 2.2, -7.5, M.glassCurtain);
      if (ex.shape === 'cabbage') {
        addCyl(root, 0.32, 0.48, 1.1, 10, ex.x, terraceY + 1.65, -7.5, ex.colorMat);
      } else if (ex.shape === 'stone') {
        addBox(root, 0.85, 0.95, 0.65, ex.x, terraceY + 1.58, -7.5, ex.colorMat);
        addBox(root, 0.86, 0.18, 0.66, ex.x, terraceY + 1.85, -7.5, M.warmMarble);
      } else {
        addCyl(root, 0.58, 0.45, 0.72, 12, ex.x, terraceY + 1.75, -7.5, ex.colorMat);
        addCyl(root, 0.1, 0.1, 0.45, 6, ex.x - 0.3, terraceY + 1.3, -7.5, ex.colorMat);
        addCyl(root, 0.1, 0.1, 0.45, 6, ex.x + 0.3, terraceY + 1.3, -7.5, ex.colorMat);
      }
      addPlaque(root, ex.title, 3.4, 0.85, ex.x, terraceY + 0.58, -6.36, 0, '#141a24', '#ffd76a', 30);
    }

    return root;
  }

  // =========================================================================
  // 4. 萬華龍山寺 (Mengjia Longshan Temple)
  // =========================================================================
  function buildLongshanTemple(st) {
    const M = getMaterials();
    const root = new THREE.Group();
    root.name = 'Landmark_LongshanTemple';
    const zones = st.floorZones;

    // Solid plinth & courtyard ground (104m x 116m)
    addBox(root, 106, 14.0, 118, 0, -7.0, 4, M.plinthStone);
    addBox(root, 104, 0.28, 116, 0, 0.14, 4, M.plazaStone);
    zones.push({ minX: -52, maxX: 52, minZ: -54, maxZ: 62, yFn: () => 0.28 });

    // Front Waterfall Garden feature (淨心瀑布, east front corner)
    addBox(root, 14, 0.5, 10, 26, 0.52, 42, M.waterPool);
    addBox(root, 10, 4.2, 3.5, 26, 2.35, 38, M.stoneStele);

    // 山門 & 三川殿 (Front Gate Hall, lz = +28) with Taiwanese swallowtail roofs
    for (const sx of [-16, 16]) {
      addBox(root, 18, 7.2, 10, sx, 3.88, 28, M.vermilion);
    }
    // Open central doorway flanked by red-and-gold Dragon Pillars (蟠龍柱)
    for (const px of [-5.2, -2.6, 2.6, 5.2]) {
      addCyl(root, 0.42, 0.46, 7.2, 12, px, 3.88, 32.2, M.vermilion);
      addCyl(root, 0.48, 0.48, 0.5, 12, px, 5.4, 32.2, M.gold);
      addCyl(root, 0.48, 0.48, 0.5, 12, px, 2.6, 32.2, M.gold);
    }
    addBox(root, 14, 2.4, 10, 0, 6.4, 28, M.vermilion);
    addChineseRoof(root, 48, 14, 4.5, 0, 7.6, 28, M.terracottaRoof, M.gold);
    addChineseRoof(root, 18, 12, 3.8, 0, 11.4, 28, M.terracottaRoof, M.gold);
    addPlaque(root, '艋舺龍山寺', 7.4, 2.1, 0, 6.6, 33.2, 0, '#141414', '#ffd76a', 72);

    // Central Courtyard (中庭, lz = -6 to +22, dy = 0.45)
    addBox(root, 44, 0.18, 28, 0, 0.36, 8, M.avenueStone);
    zones.push({ minX: -22, maxX: 22, minZ: -6, maxZ: 22, yFn: () => 0.45 });

    // Bronze Incense Cauldron (青銅天公爐) at center courtyard
    addCyl(root, 2.4, 2.8, 0.6, 16, 0, 0.75, 8, M.stoneStele);
    addCyl(root, 1.5, 1.2, 1.5, 14, 0, 1.75, 8, M.bronze);
    addCyl(root, 1.2, 1.2, 0.25, 12, 0, 2.55, 8, M.lanternGlow);

    // East & West Corridors (護龍) lined with glowing red lanterns!
    for (const sx of [-24, 24]) {
      addBox(root, 6.5, 6.2, 46, sx, 3.38, 4, M.vermilion);
      addChineseRoof(root, 8.5, 48, 3.0, sx, 6.5, 4, M.terracottaRoof, M.gold);
      for (let lz = -14; lz <= 18; lz += 6.4) {
        const lanX = sx > 0 ? sx - 4.2 : sx + 4.2;
        addCyl(root, 0.42, 0.42, 0.75, 10, lanX, 5.2, lz, M.lanternGlow);
      }
    }

    // Main Hall (圓通寶殿, lz = -22, elevated plinth dy = 1.6m with walkable steps)
    addBox(root, 36, 1.6, 22, 0, 0.8, -20, M.whiteMarble);
    zones.push({ minX: -18, maxX: 18, minZ: -31, maxZ: -9, yFn: () => 1.6 });
    // Walkable front steps (lz = -6 to -10)
    zones.push({
      minX: -8, maxX: 8, minZ: -10, maxZ: -6,
      yFn: (lx, lz) => 0.45 + Math.max(0, Math.min(1, (-6 - lz) / 4)) * (1.6 - 0.45),
    });
    for (let i = 0; i < 4; i++) {
      addBox(root, 14, 0.3 * (i + 1) + 0.45, 1.0, 0, (0.3 * (i + 1) + 0.45) / 2, -6.5 - i, M.graniteStep);
    }
    // Main hall pillars, golden altar & double-eave swallowtail roof
    for (const px of [-12, -6, 6, 12]) {
      addCyl(root, 0.46, 0.50, 8.6, 10, px, 1.6 + 4.3, -11, M.vermilion);
    }
    addBox(root, 26, 8.6, 12, 0, 1.6 + 4.3, -24, M.vermilion);
    addBox(root, 10, 4.2, 2.4, 0, 1.6 + 2.1, -17.5, M.gold); // Golden altar shrine
    addChineseRoof(root, 38, 24, 5.2, 0, 10.2, -20, M.terracottaRoof, M.gold);
    addChineseRoof(root, 24, 15, 4.8, 0, 14.8, -20, M.terracottaRoof, M.gold);
    addPlaque(root, '圓通寶殿', 6.8, 1.9, 0, 9.2, -10.4, 0, '#141414', '#ffd76a', 68);

    const templeLight = new THREE.PointLight(0xffb870, 1.1, 55, 1.4);
    templeLight.position.set(0, 7.5, -14);
    root.add(templeLight);

    return root;
  }

  // =========================================================================
  // 5. 台南赤崁樓 (Chihkan Tower / Fort Provintia)
  // =========================================================================
  function buildChihkanTower(st) {
    const M = getMaterials();
    const root = new THREE.Group();
    root.name = 'Landmark_ChihkanTower';
    const zones = st.floorZones;

    // Solid plinth & historic garden courtyard (100m x 104m)
    addBox(root, 102, 14.0, 106, 0, -7.0, 4, M.plinthStone);
    addBox(root, 100, 0.28, 104, 0, 0.14, 4, M.plazaStone);
    zones.push({ minX: -50, maxX: 50, minZ: -48, maxZ: 56, yFn: () => 0.28 });

    // Red-brick garden perimeter wall with open South arched gateway
    addBox(root, 38, 3.2, 0.8, -30, 1.88, 52, M.redBrick);
    addBox(root, 38, 3.2, 0.8, 30, 1.88, 52, M.redBrick);
    addBox(root, 22, 1.4, 1.1, 0, 4.4, 52, M.redBrick);
    addChineseRoof(root, 24, 3.2, 1.8, 0, 5.1, 52, M.terracottaRoof, M.gold);
    addPlaque(root, '赤崁樓', 5.2, 1.5, 0, 4.4, 52.6, 0, '#6e1912', '#ffd76a', 68);

    // Koi Pond Courtyards (錦鯉魚池) on West & East of front garden
    for (const sx of [-26, 26]) {
      addBox(root, 22, 0.55, 16, sx, 0.42, 32, M.stoneStele);
      addBox(root, 20, 0.58, 14, sx, 0.46, 32, M.waterPool);
      // Bright koi fish dots & stone stepping accents
      for (let k = -6; k <= 6; k += 4) {
        addBox(root, 0.7, 0.08, 0.3, sx + k, 0.78, 31 + (k % 3), M.lanternGlow);
      }
    }

    // 9 Stone Turtle Steles (九座御製贔屭碑) lined along the south base of Fort Provintia
    for (let i = 0; i < 9; i++) {
      const sx = -18 + i * 4.5;
      addBox(root, 1.6, 0.75, 2.2, sx, 0.65, 17.5, M.stoneStele); // turtle base (贔屭)
      addBox(root, 1.1, 3.2, 0.35, sx, 2.55, 17.5, M.stoneStele); // inscribed tablet
    }

    // Red-Brick Fort Provintia Base (普羅民遮城紅磚基座, dy = 5.2m)
    const fortY = 5.2;
    addBox(root, 50, fortY, 38, 0, fortY / 2, -10, M.redBrick);
    zones.push({ minX: -25, maxX: 25, minZ: -29, maxZ: 9, yFn: () => fortY });

    // Walkable Red-Brick Staircase up onto Fort Provintia (lz = +15 -> +7, dy = 0.28 -> 5.2m)
    const sStart = 15, sEnd = 7;
    for (let i = 0; i < 12; i++) {
      const sz = sStart - (i + 0.5) * ((sStart - sEnd) / 12);
      const sh = 0.28 + (i + 1) * ((fortY - 0.28) / 12);
      addBox(root, 9.0, sh, 0.8, 0, sh / 2, sz, M.redBrick);
    }
    zones.push({
      minX: -4.8, maxX: 4.8, minZ: sEnd - 0.5, maxZ: sStart + 0.5,
      yFn: (lx, lz) => 0.28 + Math.max(0, Math.min(1, (sStart - lz) / (sStart - sEnd))) * (fortY - 0.28),
    });

    // Double-eave Chinese Pavilions on top: 海神廟 (front, lz = -2) & 文昌閣 (rear, lz = -19)
    const buildPavilion = (pz, title) => {
      addBox(root, 20, 6.8, 12, 0, fortY + 3.4, pz, M.vermilion);
      for (const px of [-9.5, -4.5, 4.5, 9.5]) {
        addCyl(root, 0.34, 0.38, 6.8, 8, px, fortY + 3.4, pz + 6.4, M.vermilion);
      }
      addChineseRoof(root, 24, 15, 3.6, 0, fortY + 6.8, pz, M.terracottaRoof, M.gold);
      addBox(root, 14, 4.4, 8.5, 0, fortY + 11.4, pz, M.vermilion);
      addChineseRoof(root, 18, 11.5, 3.8, 0, fortY + 13.6, pz, M.terracottaRoof, M.gold);
      addPlaque(root, title, 5.2, 1.5, 0, fortY + 6.0, pz + 6.7, 0, '#141414', '#ffd76a', 64);
    };
    buildPavilion(-2, '海神廟');
    buildPavilion(-19, '文昌閣');

    return root;
  }

  // =========================================================================
  // 6. 高雄流行音樂中心與亞灣海濱 (Kaohsiung Music Center)
  // =========================================================================
  function buildKaohsiungMusic(st) {
    const M = getMaterials();
    const root = new THREE.Group();
    root.name = 'Landmark_KaohsiungMusic';
    const zones = st.floorZones;

    // Solid plinth & modern waterfront plaza (164m x 116m)
    addBox(root, 166, 14.0, 118, 0, -7.0, 4, M.plinthStone);
    addBox(root, 162, 0.32, 100, 0, 0.16, -2, M.avenueStone);
    // Waterfront timber boardwalk along harbor edge (lz = +38 to +56)
    addBox(root, 162, 0.36, 18, 0, 0.18, 47, M.woodDeck);
    // Glass harbor safety railing along boardwalk edge
    addBox(root, 160, 1.15, 0.16, 0, 0.92, 55.6, M.glassCurtain);
    for (let rx = -76; rx <= 76; rx += 12) {
      addCyl(root, 0.08, 0.10, 1.25, 6, rx, 0.96, 55.6, M.steelFrame);
      addCyl(root, 0.14, 0.18, 3.2, 8, rx, 1.9, 39.5, M.steelFrame);
      addBox(root, 0.35, 0.55, 0.35, rx, 3.7, 39.5, M.warmLamp);
    }
    zones.push({ minX: -81, maxX: 81, minZ: -52, maxZ: 56, yFn: () => 0.36 });

    // Iconic Hexagonal Honeycomb Glass Towers (海音館高塔與高低塔群)
    const towers = [
      { x: -34, z: -16, r: 13.5, h: 46 }, // Main High Tower
      { x: -12, z: -24, r: 10.5, h: 30 }, // Mid Tower 1
      { x: -54, z: -6, r: 9.5, h: 22 },   // Low Tower 2
      { x: 26, z: -16, r: 16.5, h: 24 },  // Coral-Reef Wave Hall (海音館)
      { x: 52, z: -8, r: 11.5, h: 18 },   // East Reef Pavilion
    ];
    for (const t of towers) {
      const mesh = addCyl(root, t.r, t.r * 1.06, t.h, 6, t.x, t.h / 2 + 0.32, t.z, M.honeycombGlass);
      mesh.rotation.y = Math.PI / 6;
      // Glowing cyan hexagonal crown ring
      const crown = addCyl(root, t.r * 1.02, t.r * 1.02, 0.75, 6, t.x, t.h + 0.55, t.z, M.steelFrame);
      crown.rotation.y = Math.PI / 6;
    }
    // Sweeping hexagonal canopy connecting High Tower & Wave Hall
    addBox(root, 58, 1.6, 16, 0, 12.5, -18, M.steelFrame);
    addPlaque(root, '高雄流行音樂中心 · KAOHSIUNG MUSIC CENTER', 18.0, 2.6, 0, 12.6, -9.8, 0, '#092438', '#7ce8ff', 42);

    // Walkable Elevated Harbor Skywalk Ramp & Viewpoint Deck (lz = +34 -> +8, dy = 0.36 -> 5.8m)
    const deckY = 5.8;
    addBox(root, 34, 0.55, 16, 0, deckY - 0.28, 8, M.steelFrame);
    addBox(root, 34, 1.1, 0.16, 0, deckY + 0.55, 15.8, M.glassCurtain);
    for (const px of [-14, 0, 14]) {
      addCyl(root, 0.45, 0.55, deckY, 8, px, deckY / 2, 8, M.steelFrame);
    }
    zones.push({ minX: -17, maxX: 17, minZ: 0, maxZ: 16, yFn: () => deckY });

    // Sloped walkable skywalk ramp (lz = +34 -> +16, lx = -5..+5)
    const rStart = 34, rEnd = 16;
    const rLen = Math.hypot(rStart - rEnd, deckY - 0.36);
    const rAng = Math.atan2(deckY - 0.36, rStart - rEnd);
    const ramp = addBox(root, 10, 0.45, rLen, 0, (deckY + 0.36) / 2, (rStart + rEnd) / 2, M.woodDeck);
    ramp.rotation.x = rAng;
    zones.push({
      minX: -5.2, maxX: 5.2, minZ: rEnd - 0.4, maxZ: rStart + 0.6,
      yFn: (lx, lz) => 0.36 + Math.max(0, Math.min(1, (rStart - lz) / (rStart - rEnd))) * (deckY - 0.36),
    });

    return root;
  }

  function buildLandmarkMesh(st, renderedGround) {
    if (typeof THREE === 'undefined') return null;
    st.floorZones = [];
    const halfSpan = Math.min(st.lm.clearRadius * 0.65, 110);
    st.baseY = computeGroundedBaseY(st.wx, st.wz, halfSpan, halfSpan, renderedGround);

    let root = null;
    switch (st.lm.id) {
      case 'cksmh': root = buildCksmh(st); break;
      case 'taipei101_plaza': root = buildTaipei101Plaza(st); break;
      case 'npm_taipei': root = buildNpmTaipei(st); break;
      case 'longshan_temple': root = buildLongshanTemple(st); break;
      case 'chihkan_tower': root = buildChihkanTower(st); break;
      case 'kaohsiung_music': root = buildKaohsiungMusic(st); break;
      default: return null;
    }
    if (root) {
      root.position.set(st.wx, st.baseY, st.wz);
      root.rotation.y = 0;
      if (typeof THREE.BufferGeometry === 'function' && typeof THREE.BufferAttribute === 'function') {
        const buckets = new Map();
        const listChildren = root.children.slice();
        for (const ch of listChildren) {
          if (!ch.isMesh || !ch.geometry || !ch.material || Array.isArray(ch.material) || ch.userData?.dynamic) continue;
          ch.updateMatrix();
          const rawG = ch.geometry.index ? ch.geometry.toNonIndexed() : ch.geometry;
          const pos = rawG.getAttribute('position');
          if (!pos) continue;
          let b = buckets.get(ch.material);
          if (!b) { b = []; buckets.set(ch.material, b); }
          b.push({ mesh: ch, rawG, mat: ch.matrix.clone(), castShadow: ch.castShadow, receiveShadow: ch.receiveShadow });
        }
        for (const [mat, list] of buckets.entries()) {
          if (list.length < 3) {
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
            const g = it.rawG, p = g.getAttribute('position');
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
            root.remove(it.mesh);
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
          root.add(mMesh);
        }
      }
    }
    return root;
  }

  function disposeLandmark(st) {
    if (!st.group) return;
    if (st.group.parent) st.group.parent.remove(st.group);
    st.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose?.();
    });
    st.group = null;
  }

  // --- Public API Methods ---
  function refreshNear(scene, cx, cz, lonLatToWorld, renderedGround) {
    if (!ensureCoords(lonLatToWorld)) return;
    if (!scene || typeof THREE === 'undefined') return;
    for (const lm of LANDMARKS) {
      const st = ensureState(lm);
      if (st.wx === null || st.wz === null) continue;
      const dist = Math.hypot(cx - st.wx, cz - st.wz);
      if (dist <= LOAD_DIST) {
        if (!st.group) {
          st.group = buildLandmarkMesh(st, renderedGround);
          if (st.group) scene.add(st.group);
        } else {
          st.group.visible = true;
        }
      } else if (dist > UNLOAD_DIST && st.group) {
        disposeLandmark(st);
      }
    }
  }

  function isInsideLandmark(x, z, margin = 0) {
    ensureCoords(null);
    for (const lm of LANDMARKS) {
      const st = stateById.get(lm.id);
      if (!st || st.wx === null || st.wz === null) continue;
      const r = (lm.clearRadius || 90) + (margin || 0);
      const dx = x - st.wx;
      const dz = z - st.wz;
      if (dx * dx + dz * dz <= r * r) return true;
    }
    return false;
  }

  function getFloorY(x, z) {
    for (const lm of LANDMARKS) {
      const st = stateById.get(lm.id);
      if (!st || !st.group || st.baseY === null || !st.floorZones.length) continue;
      const lx = x - st.wx;
      const lz = z - st.wz;
      const maxR = (lm.clearRadius || 120) + 12;
      if (lx * lx + lz * lz > maxR * maxR) continue;
      let bestY = null;
      for (const zone of st.floorZones) {
        if (lx >= zone.minX && lx <= zone.maxX && lz >= zone.minZ && lz <= zone.maxZ) {
          const y = st.baseY + zone.yFn(lx, lz);
          if (bestY === null || y > bestY) bestY = y;
        }
      }
      if (bestY !== null) return bestY;
    }
    return null;
  }

  function getNearbyLandmark(x, z, maxDist = INTERACT_DIST) {
    ensureCoords(null);
    let best = null;
    for (const lm of LANDMARKS) {
      const st = stateById.get(lm.id);
      if (!st || st.wx === null || st.wz === null) continue;
      const dist = Math.hypot(x - st.wx, z - st.wz);
      const effectiveMax = Math.max(maxDist, (lm.clearRadius || 0) + 35);
      if (dist <= effectiveMax && (!best || dist < best.dist)) {
        best = { landmark: lm, state: st, dist };
      }
    }
    return best;
  }

  // --- Sleek Glassmorphic Interactive Tour UI (headless-safe) ---
  function ensureUI() {
    if (uiInjected || typeof document === 'undefined' || !document.head || !document.body) return false;
    uiInjected = true;

    const style = document.createElement('style');
    style.id = 'skybound-landmarks-style';
    style.textContent = `
      #landmarkInteractPill {
        position: fixed;
        right: 18px;
        bottom: 92px;
        z-index: 2600;
        display: none;
        align-items: center;
        gap: 10px;
        padding: 10px 16px;
        border-radius: 999px;
        background: rgba(10, 20, 36, 0.82);
        border: 1px solid rgba(255, 215, 106, 0.55);
        box-shadow: 0 8px 28px rgba(0, 0, 0, 0.42);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        color: #f4f7fb;
        font: 600 14px/1.25 system-ui, -apple-system, "Noto Sans TC", sans-serif;
        cursor: pointer;
        user-select: none;
        transition: transform 0.16s ease, border-color 0.16s ease;
      }
      #landmarkInteractPill:hover {
        transform: translateY(-2px);
        border-color: #ffd76a;
      }
      #landmarkInteractPill .lm-key {
        display: inline-block;
        padding: 2px 7px;
        border-radius: 6px;
        background: rgba(255, 215, 106, 0.22);
        border: 1px solid rgba(255, 215, 106, 0.7);
        color: #ffd76a;
        font-size: 12px;
      }
      #landmarkTourModal {
        position: fixed;
        right: 18px;
        bottom: 144px;
        width: min(390px, calc(100vw - 32px));
        max-height: min(72vh, 540px);
        overflow-y: auto;
        z-index: 2650;
        display: none;
        padding: 18px 18px 16px;
        border-radius: 18px;
        background: rgba(9, 18, 34, 0.90);
        border: 1px solid rgba(124, 232, 255, 0.35);
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.58);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        color: #eef4fb;
        font-family: system-ui, -apple-system, "Noto Sans TC", sans-serif;
      }
      #landmarkTourModal .lm-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 10px;
      }
      #landmarkTourModal .lm-title {
        font-size: 17px;
        font-weight: 700;
        color: #ffd76a;
        margin: 0;
      }
      #landmarkTourModal .lm-close {
        background: rgba(255,255,255,0.08);
        border: 1px solid rgba(255,255,255,0.2);
        color: #dbe7f5;
        border-radius: 8px;
        padding: 4px 9px;
        cursor: pointer;
        font-size: 12px;
      }
      #landmarkTourModal .lm-desc {
        font-size: 13px;
        line-height: 1.55;
        color: #d4e0ee;
        margin: 0 0 12px;
      }
      #landmarkTourModal .lm-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 14px;
      }
      #landmarkTourModal .lm-tag {
        font-size: 11px;
        padding: 3px 8px;
        border-radius: 999px;
        background: rgba(124, 232, 255, 0.14);
        border: 1px solid rgba(124, 232, 255, 0.35);
        color: #9beeff;
      }
      #landmarkTourModal .lm-stops-label {
        font-size: 12px;
        font-weight: 600;
        color: #9bb1c9;
        margin-bottom: 8px;
      }
      #landmarkTourModal .lm-stops {
        display: grid;
        grid-template-columns: 1fr;
        gap: 7px;
      }
      #landmarkTourModal .lm-stop-btn {
        width: 100%;
        text-align: left;
        padding: 9px 12px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 215, 106, 0.32);
        color: #f7fafc;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease;
      }
      #landmarkTourModal .lm-stop-btn:hover {
        background: rgba(255, 215, 106, 0.18);
        border-color: #ffd76a;
      }
    `;
    document.head.appendChild(style);

    const pill = document.createElement('button');
    pill.id = 'landmarkInteractPill';
    pill.type = 'button';
    pill.addEventListener('click', () => triggerInteract());
    document.body.appendChild(pill);

    const modal = document.createElement('div');
    modal.id = 'landmarkTourModal';
    document.body.appendChild(modal);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalOpen) {
        modalOpen = false;
        modal.style.display = 'none';
      }
    });
    return true;
  }

  function renderTourModal(lm, st) {
    if (typeof document === 'undefined') return;
    const modal = document.getElementById('landmarkTourModal');
    if (!modal || !lm || !st) return;

    modal.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'lm-head';
    const title = document.createElement('h3');
    title.className = 'lm-title';
    title.textContent = `🏛️ ${lm.name}`;
    const closeBtn = document.createElement('button');
    closeBtn.className = 'lm-close';
    closeBtn.type = 'button';
    closeBtn.textContent = '✕ 關閉 (E)';
    closeBtn.addEventListener('click', () => {
      modalOpen = false;
      modal.style.display = 'none';
    });
    head.appendChild(title);
    head.appendChild(closeBtn);
    modal.appendChild(head);

    const desc = document.createElement('p');
    desc.className = 'lm-desc';
    desc.textContent = lm.desc;
    modal.appendChild(desc);

    const tags = document.createElement('div');
    tags.className = 'lm-tags';
    for (const h of lm.highlights || []) {
      const span = document.createElement('span');
      span.className = 'lm-tag';
      span.textContent = h;
      tags.appendChild(span);
    }
    modal.appendChild(tags);

    const stopsLbl = document.createElement('div');
    stopsLbl.className = 'lm-stops-label';
    stopsLbl.textContent = '🚶 一鍵徒步導覽傳送點（Walk Mode）：';
    modal.appendChild(stopsLbl);

    const stopsBox = document.createElement('div');
    stopsBox.className = 'lm-stops';
    for (const stop of lm.tourStops || []) {
      const btn = document.createElement('button');
      btn.className = 'lm-stop-btn';
      btn.type = 'button';
      btn.textContent = stop.label;
      btn.addEventListener('click', () => {
        const wx = (st.wx || 0) + (stop.dx || 0);
        const wz = (st.wz || 0) + (stop.dz || 0);
        const wy = (st.baseY !== null ? st.baseY : 0) + (stop.dy || 0.3);
        const yaw = Number.isFinite(stop.yaw) ? stop.yaw : 0;
        if (typeof lastTeleportFn === 'function') {
          lastTeleportFn(wx, wy, wz, yaw, lm, stop);
        }
        modalOpen = false;
        modal.style.display = 'none';
      });
      stopsBox.appendChild(btn);
    }
    modal.appendChild(stopsBox);
  }

  function updateInteractionUI(x, y, z, onTeleportWalk) {
    if (typeof onTeleportWalk === 'function') lastTeleportFn = onTeleportWalk;
    if (typeof document === 'undefined') return null;
    ensureUI();

    const pill = document.getElementById('landmarkInteractPill');
    const modal = document.getElementById('landmarkTourModal');
    const near = getNearbyLandmark(x, z, INTERACT_DIST);

    if (!near) {
      lastNearbyId = null;
      if (pill) pill.style.display = 'none';
      if (modalOpen && modal) {
        modalOpen = false;
        modal.style.display = 'none';
      }
      return null;
    }

    lastNearbyId = near.landmark.id;
    if (pill) {
      pill.innerHTML = `<span>🏛️ ${near.landmark.shortName}</span><span class="lm-key">按 E 參觀導覽</span>`;
      pill.style.display = 'inline-flex';
    }
    if (modalOpen && activeModalLandmarkId !== near.landmark.id) {
      activeModalLandmarkId = near.landmark.id;
      renderTourModal(near.landmark, near.state);
    }
    return near;
  }

  function triggerInteract() {
    if (typeof document === 'undefined') return false;
    ensureUI();
    const modal = document.getElementById('landmarkTourModal');
    if (!modal || !lastNearbyId) return false;

    const st = stateById.get(lastNearbyId);
    if (!st) return false;

    if (modalOpen && activeModalLandmarkId === lastNearbyId) {
      modalOpen = false;
      modal.style.display = 'none';
      return false;
    }

    activeModalLandmarkId = lastNearbyId;
    renderTourModal(st.lm, st);
    modalOpen = true;
    modal.style.display = 'block';
    return true;
  }

  const api = {
    LANDMARKS,
    refreshNear,
    isInsideLandmark,
    getFloorY,
    getNearbyLandmark,
    updateInteractionUI,
    triggerInteract,
    ensureCoords,
  };

  if (typeof globalScope !== 'undefined') {
    globalScope.SkyboundInteractiveLandmarks = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
