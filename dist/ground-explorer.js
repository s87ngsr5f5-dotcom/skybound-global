'use strict';
// SKYBOUND GLOBAL — Ground Explorer: 26 Real-World Cars & Supercars + Full 373km 中山高速公路 (國道1號) + Walk Mode
// Seamless transition between Flight, Real-World Sports/Supercar Driving (26 vehicles tuned to
// authentic specs), Taiwan National Freeway No. 1 (0K 基隆 – 372.7K 高雄), and Walking.
window.SkyboundGroundExplorer = (() => {
  // 26 real-world production vehicles, sports cars & hypercars tuned to authentic published specs
  const REAL_CARS = [
    {
      id: 'altis', name: 'Toyota Corolla Altis', brand: 'Toyota', cat: '日常國民車',
      hp: 140, mass: 1320, zeroTo100: 10.2, topSpeed: 195, drive: 'FWD', grip: 1.02,
      style: 'sedan', length: 4.63, width: 1.78, height: 1.43, color: 0xe8edf2, accent: 0x222933, caliper: 0x606b75
    },
    {
      id: 'civic_typer', name: 'Honda Civic Type R (FL5)', brand: 'Honda', cat: '性能鋼砲',
      hp: 330, mass: 1430, zeroTo100: 5.4, topSpeed: 275, drive: 'FWD', grip: 1.24,
      style: 'hatch', length: 4.59, width: 1.89, height: 1.41, color: 0xf4f5f0, accent: 0xc62828, caliper: 0xd32f2f
    },
    {
      id: 'supra', name: 'Toyota GR Supra 3.0', brand: 'Toyota', cat: '雙門跑車',
      hp: 387, mass: 1520, zeroTo100: 4.1, topSpeed: 250, drive: 'RWD', grip: 1.20,
      style: 'coupe', length: 4.38, width: 1.85, height: 1.29, color: 0xd32f2f, accent: 0x1a1e24, caliper: 0xe53935
    },
    {
      id: 'model3p', name: 'Tesla Model 3 Performance', brand: 'Tesla', cat: '純電性能',
      hp: 510, mass: 1851, zeroTo100: 3.1, topSpeed: 262, drive: 'AWD', grip: 1.26, ev: true,
      style: 'sedan', length: 4.724, width: 1.850, height: 1.431, wheelbase: 2.875,
      frontOverhang: 0.872, frontTrack: 1.582, rearTrack: 1.560, color: 0x263238, accent: 0x11161b, caliper: 0xd50000
    },
    {
      id: 'm4comp', name: 'BMW M4 Competition', brand: 'BMW', cat: '德系性能',
      hp: 510, mass: 1775, zeroTo100: 3.5, topSpeed: 290, drive: 'AWD', grip: 1.28,
      style: 'coupe', length: 4.79, width: 1.89, height: 1.39, color: 0x1b5e43, accent: 0x12161b, caliper: 0xfbc02d
    },
    {
      id: 'amg_g63', name: 'Mercedes-AMG G 63', brand: 'Mercedes-AMG', cat: '豪華越野',
      hp: 585, mass: 2560, zeroTo100: 4.5, topSpeed: 240, drive: 'AWD', grip: 1.08,
      style: 'suv', length: 4.87, width: 1.98, height: 1.97, color: 0x1c2026, accent: 0x9aa4b0, caliper: 0xd32f2f
    },
    {
      id: 'gtr_r35', name: 'Nissan GT-R Nismo (R35)', brand: 'Nissan', cat: '東瀛戰神',
      hp: 600, mass: 1725, zeroTo100: 2.7, topSpeed: 315, drive: 'AWD', grip: 1.36,
      style: 'coupe', length: 4.69, width: 1.89, height: 1.37, color: 0xcfd8dc, accent: 0xc62828, caliper: 0xf9a825
    },
    {
      id: 'gt3rs', name: 'Porsche 911 GT3 RS (992)', brand: 'Porsche', cat: '賽道旗艦',
      hp: 525, mass: 1450, zeroTo100: 3.2, topSpeed: 296, drive: 'RWD', grip: 1.46,
      style: 'supercar', length: 4.572, width: 1.900, height: 1.322, wheelbase: 2.457,
      frontTrack: 1.630, rearTrack: 1.582, color: 0xf5f7fa, accent: 0xd32f2f, caliper: 0xffd600
    },
    {
      id: 'mclaren750s', name: 'McLaren 750S', brand: 'McLaren', cat: '英倫超跑',
      hp: 750, mass: 1389, zeroTo100: 2.8, topSpeed: 332, drive: 'RWD', grip: 1.42,
      style: 'supercar', length: 4.57, width: 1.93, height: 1.20, color: 0xff6d00, accent: 0x16191e, caliper: 0xff9100
    },
    {
      id: 'sf90', name: 'Ferrari SF90 Stradale', brand: 'Ferrari', cat: '義大利超跑',
      hp: 1000, mass: 1570, zeroTo100: 2.5, topSpeed: 340, drive: 'AWD', grip: 1.48,
      style: 'supercar', length: 4.71, width: 1.97, height: 1.19, color: 0xd50000, accent: 0x15181c, caliper: 0xffd600
    },
    {
      id: 'revuelto', name: 'Lamborghini Revuelto', brand: 'Lamborghini', cat: 'V12 旗艦超跑',
      hp: 1015, mass: 1772, zeroTo100: 2.5, topSpeed: 350, drive: 'AWD', grip: 1.46,
      style: 'hypercar', length: 4.95, width: 2.03, height: 1.16, color: 0xffb300, accent: 0x14171c, caliper: 0xff6f00
    },
    {
      id: 'chiron', name: 'Bugatti Chiron Super Sport', brand: 'Bugatti', cat: '極速王者',
      hp: 1600, mass: 1995, zeroTo100: 2.4, topSpeed: 440, drive: 'AWD', grip: 1.50,
      style: 'hypercar', length: 4.79, width: 2.04, height: 1.21, color: 0x0d47a1, accent: 0x11151c, caliper: 0x29b6f6
    },
    // --- 14 Iconic Sports Cars, JDM Legends & Hypercars ---
    {
      id: 'rx7_fd', name: 'Mazda RX-7 Spirit R (FD3S)', brand: 'Mazda', cat: '經典轉子跑車',
      hp: 280, mass: 1270, zeroTo100: 4.9, topSpeed: 255, drive: 'RWD', grip: 1.26,
      style: 'coupe', length: 4.28, width: 1.76, height: 1.23, color: 0x1565c0, accent: 0x12161b, caliper: 0xd32f2f
    },
    {
      id: 'nsx_na2', name: 'Honda NSX-R (NA2)', brand: 'Honda', cat: '東瀛法拉利',
      hp: 290, mass: 1270, zeroTo100: 4.8, topSpeed: 270, drive: 'RWD', grip: 1.32,
      style: 'supercar', length: 4.43, width: 1.81, height: 1.17, color: 0xf6f4ee, accent: 0x15181c, caliper: 0xb71c1c
    },
    {
      id: 'skyline_r34', name: 'Nissan Skyline GT-R V-Spec II (R34)', brand: 'Nissan', cat: '經典戰神',
      hp: 330, mass: 1560, zeroTo100: 4.7, topSpeed: 265, drive: 'AWD', grip: 1.34,
      style: 'coupe', length: 4.60, width: 1.78, height: 1.36, color: 0x1e66c8, accent: 0x12161b, caliper: 0xd4a017
    },
    {
      id: 'lexus_lfa', name: 'Lexus LFA Nürburgring', brand: 'Lexus', cat: 'V10 天籟跑車',
      hp: 562, mass: 1480, zeroTo100: 3.7, topSpeed: 325, drive: 'RWD', grip: 1.40,
      style: 'supercar', length: 4.50, width: 1.89, height: 1.22, color: 0xf97316, accent: 0x14171c, caliper: 0xdc2626
    },
    {
      id: 'aston_vantage', name: 'Aston Martin Vantage F1', brand: 'Aston Martin', cat: '英倫GT跑車',
      hp: 535, mass: 1570, zeroTo100: 3.5, topSpeed: 314, drive: 'RWD', grip: 1.35,
      style: 'coupe', wingType: 'swan_neck', length: 4.46, width: 1.94, height: 1.27, color: 0x0f4c3a, accent: 0x161a1f, caliper: 0xd9f99d
    },
    {
      id: 'audi_r8_v10', name: 'Audi R8 V10 Performance', brand: 'Audi', cat: '德系V10超跑',
      hp: 620, mass: 1595, zeroTo100: 3.1, topSpeed: 331, drive: 'AWD', grip: 1.42,
      style: 'supercar', length: 4.43, width: 1.94, height: 1.24, color: 0x64748b, accent: 0x11151b, caliper: 0xef4444
    },
    {
      id: 'corvette_z06', name: 'Chevrolet Corvette Z06 (C8)', brand: 'Chevrolet', cat: '美式V8超跑',
      hp: 670, mass: 1561, zeroTo100: 2.6, topSpeed: 312, drive: 'RWD', grip: 1.44,
      style: 'supercar', wingType: 'swan_neck', length: 4.69, width: 2.02, height: 1.23, color: 0xeab308, accent: 0x14171c, caliper: 0xea580c
    },
    {
      id: 'amg_gt_bs', name: 'Mercedes-AMG GT Black Series', brand: 'Mercedes-AMG', cat: '紐柏林戰神',
      hp: 730, mass: 1540, zeroTo100: 3.1, topSpeed: 325, drive: 'RWD', grip: 1.47,
      style: 'supercar', wingType: 'swan_neck', length: 4.54, width: 1.99, height: 1.26, color: 0xf97316, accent: 0x111419, caliper: 0xfacc15
    },
    {
      id: 'ferrari_f40', name: 'Ferrari F40', brand: 'Ferrari', cat: '傳奇經典超跑',
      hp: 478, mass: 1254, zeroTo100: 3.8, topSpeed: 324, drive: 'RWD', grip: 1.36,
      style: 'supercar', wingType: 'f40', length: 4.36, width: 1.97, height: 1.12, color: 0xdc0000, accent: 0x151515, caliper: 0xb91c1c
    },
    {
      id: 'ferrari_296', name: 'Ferrari 296 GTB', brand: 'Ferrari', cat: '義式油電超跑',
      hp: 830, mass: 1470, zeroTo100: 2.9, topSpeed: 330, drive: 'RWD', grip: 1.46,
      style: 'supercar', length: 4.56, width: 1.96, height: 1.19, color: 0xb91c1c, accent: 0xfacc15, caliper: 0xfbbf24
    },
    {
      id: 'huracan_sto', name: 'Lamborghini Huracán STO', brand: 'Lamborghini', cat: '場地競技超跑',
      hp: 640, mass: 1339, zeroTo100: 3.0, topSpeed: 310, drive: 'RWD', grip: 1.48,
      style: 'supercar', wingType: 'swan_neck', length: 4.55, width: 1.94, height: 1.22, color: 0x0284c7, accent: 0xf97316, caliper: 0xf97316
    },
    {
      id: 'taycan_turbo_gt', name: 'Porsche Taycan Turbo GT', brand: 'Porsche', cat: '純電紐柏林王',
      hp: 1034, mass: 2220, zeroTo100: 2.2, topSpeed: 305, drive: 'AWD', grip: 1.42, ev: true,
      style: 'coupe', wingType: 'swan_neck', length: 4.97, width: 1.99, height: 1.38, color: 0x6d28d9, accent: 0x14171c, caliper: 0x22c55e
    },
    {
      id: 'pagani_utopia', name: 'Pagani Utopia', brand: 'Pagani', cat: '義式藝術神獸',
      hp: 864, mass: 1280, zeroTo100: 2.8, topSpeed: 355, drive: 'RWD', grip: 1.48,
      style: 'hypercar', length: 4.67, width: 2.04, height: 1.16, color: 0xd6d3d1, accent: 0x1c1917, caliper: 0xef4444
    },
    {
      id: 'koenigsegg_jesko', name: 'Koenigsegg Jesko Absolut', brand: 'Koenigsegg', cat: '500km/h 神獸',
      hp: 1600, mass: 1320, zeroTo100: 2.5, topSpeed: 500, drive: 'RWD', grip: 1.52,
      style: 'hypercar', wingType: 'swan_neck', length: 4.61, width: 2.03, height: 1.21, color: 0x334155, accent: 0xf97316, caliper: 0xf97316
    },
  ];

  // Taiwan National Freeway No. 1 (中山高速公路 0K–372.7K) & Global City Presets
  const DRIVE_SPOTS = [
    { id: 'current_ap', label: '✈️ 目前機場航廈外', dynamic: true },
    { id: 'route_taipei_commute', label: '🛣️ 示範線 · 台北都會通勤線（信義 101 → 圓山高架）', lat: 25.0339, lon: 121.5645, hdg: 90, highway: '台北都會通勤示範線（自由巡航）' },
    { id: 'route_coast_mountain', label: '🛣️ 示範線 · 東北角山海景觀線（台2線瑞芳海岸）', lat: 25.1268, lon: 121.8442, hdg: 112, highway: '東北角山海景觀示範線（自由巡航）' },
    { id: 'dayuan_proving_ground', label: '🏁 桃園大園封閉試車場（4檢查點計時環道）', lat: 25.0715, lon: 121.2015, hdg: 0, highway: '桃園大園封閉試車場', provingGround: true },
    { id: 'tw_n1_keelung', label: '🛣️ 國道1號 中山高 · 基隆端 0K 起點', lat: 25.1282, lon: 121.7418, hdg: 222, highway: '國道1號 中山高速公路 (0K)', n1: true },
    { id: 'tw_n1_neihu', label: '🛣️ 國道1號 中山高 · 內湖 17K', lat: 25.0695, lon: 121.5845, hdg: 274, highway: '國道1號 中山高速公路 (17.5K)', n1: true },
    { id: 'tw_n1_yuanshan', label: '🛣️ 國道1號 中山高 · 圓山高架 23K (台北)', lat: 25.0736, lon: 121.5295, hdg: 278, highway: '國道1號 中山高速公路 (23.2K)', n1: true },
    { id: 'tw_n1_wuyang', label: '🛣️ 國道1號 五楊高架 · 泰山/林口 38K', lat: 25.0675, lon: 121.3945, hdg: 264, highway: '國道1號 五楊高架 (38K)', n1: true },
    { id: 'tw_n1_linkou', label: '🛣️ 國道1號 中山高 · 林口 41K', lat: 25.0698, lon: 121.3712, hdg: 245, highway: '國道1號 中山高速公路 (41.2K)', n1: true },
    { id: 'tw_n1_airport', label: '🛣️ 國道1號 中山高 · 桃園機場系統 52K', lat: 25.0365, lon: 121.2752, hdg: 215, highway: '國道1號 中山高速公路 (52.4K)', n1: true },
    { id: 'tw_n1_hsinchu', label: '🛣️ 國道1號 中山高 · 新竹科學園區 95K', lat: 24.7962, lon: 121.0068, hdg: 196, highway: '國道1號 中山高速公路 (95.6K)', n1: true },
    { id: 'tw_n1_sanyi', label: '🛣️ 國道1號 中山高 · 苗栗三義山坡段 150K', lat: 24.4045, lon: 120.7685, hdg: 204, highway: '國道1號 中山高速公路 (150.2K)', n1: true },
    { id: 'tw_n1_taichung', label: '🛣️ 國道1號 中山高 · 台中中港 178K', lat: 24.1788, lon: 120.6352, hdg: 198, highway: '國道1號 中山高速公路 (178.6K)', n1: true },
    { id: 'tw_n1_chiayi', label: '🛣️ 國道1號 中山高 · 嘉義嘉南平原 264K', lat: 23.4892, lon: 120.4108, hdg: 200, highway: '國道1號 中山高速公路 (264.3K)', n1: true },
    { id: 'tw_n1_tainan', label: '🛣️ 國道1號 中山高 · 台南仁德 327K', lat: 22.9718, lon: 120.2492, hdg: 170, highway: '國道1號 中山高速公路 (327.4K)', n1: true },
    { id: 'tw_n1_kaohsiung', label: '🛣️ 國道1號 中山高 · 高雄鼎金系統 362K', lat: 22.6715, lon: 120.3265, hdg: 175, highway: '國道1號 中山高速公路 (362.4K)', n1: true },
    { id: 'tw_n1_kaohsiung_end', label: '🛣️ 國道1號 中山高 · 高雄端終點 372.7K', lat: 22.5835, lon: 120.3248, hdg: 205, highway: '國道1號 中山高速公路 (372.7K 終點)', n1: true },
    { id: 'tw_n3_muzha', label: '🛣️ 國道3號 · 木柵/新店交流道', lat: 24.9852, lon: 121.5840, hdg: 215, highway: '國道3號 福爾摩沙高速公路' },
    { id: 'tw_n5_yilan', label: '🛣️ 國道5號 · 頭城/宜蘭平原段', lat: 24.8325, lon: 121.7920, hdg: 185, highway: '國道5號 蔣渭水高速公路' },
    { id: 'city_taipei101', label: '🏙️ 台北市 · 信義區 (台北101)', lat: 25.0339, lon: 121.5645, hdg: 90, highway: '台北市信義路五段' },
    { id: 'city_tokyo', label: '🏙️ 東京 · 澀谷 / 銀座大道', lat: 35.6712, lon: 139.7649, hdg: 35, highway: '東京都中央通' },
    { id: 'city_london_centre', label: '🏙️ 倫敦 · 市中心', lat: 51.5074, lon: -0.1278, hdg: 0, highway: 'Central London' },
    { id: 'city_paris_centre', label: '🏙️ 巴黎 · 西堤島周邊', lat: 48.8566, lon: 2.3522, hdg: 0, highway: 'Paris Centre' },
    { id: 'city_paris', label: '🏙️ 巴黎 · 香榭麗舍大道', lat: 48.8698, lon: 2.3075, hdg: 295, highway: 'Champs-Élysées' },
    { id: 'city_nyc', label: '🏙️ 紐約 · 曼哈頓第五大道', lat: 40.75822, lon: -73.97744, hdg: 29, highway: 'Manhattan 5th Ave' },
  ];

  const CAR_GROUPS = ['台灣日常街車', '台灣特色車輛', '中央山脈越野 4x4', '經典跑車與超跑'];
  const SPOT_GROUPS = ['台灣在地實景地標（可參觀互動）', '國道1號 中山高速公路', '台灣風景省道與公路', '中央山脈越野林道', '全球都市'];

  function syncExternalCatalogs() {
    const extraCars = (typeof window !== 'undefined' && window.SkyboundVehicles?.EXTRA_TAIWAN_VEHICLES) || [];
    for (const v of extraCars) {
      if (!v || !v.id) continue;
      const idx = REAL_CARS.findIndex((c) => c.id === v.id);
      if (idx >= 0) REAL_CARS[idx] = { ...REAL_CARS[idx], ...v };
      else REAL_CARS.push(v);
    }
    const extraSpots = (typeof window !== 'undefined' && window.SkyboundTaiwanRoads?.SCENIC_DRIVE_SPOTS) || [];
    for (const s of extraSpots) {
      if (!s || !s.id) continue;
      const idx = DRIVE_SPOTS.findIndex((d) => d.id === s.id);
      if (idx >= 0) DRIVE_SPOTS[idx] = { ...DRIVE_SPOTS[idx], ...s };
      else DRIVE_SPOTS.push(s);
    }
    const extraLandmarks = (typeof window !== 'undefined' && window.SkyboundInteractiveLandmarks?.LANDMARKS) || [];
    for (const lm of extraLandmarks) {
      if (!lm || !lm.id || !Number.isFinite(lm.lat) || !Number.isFinite(lm.lon)) continue;
      const spotObj = {
        id: lm.id,
        label: lm.label || `🏛️ ${lm.name || lm.shortName || lm.id}`,
        lat: lm.lat,
        lon: lm.lon,
        hdg: Number.isFinite(lm.hdg) ? lm.hdg : 0,
        highway: lm.highway || lm.name || '台灣在地實景地標',
        group: lm.group || '台灣在地實景地標（可參觀互動）',
        isLandmark: true,
        clearRadius: lm.clearRadius || 120,
        tourStop0: Array.isArray(lm.tourStops) && lm.tourStops.length ? lm.tourStops[0] : null,
        desc: lm.desc || ''
      };
      const idx = DRIVE_SPOTS.findIndex((d) => d.id === spotObj.id);
      if (idx >= 0) DRIVE_SPOTS[idx] = { ...DRIVE_SPOTS[idx], ...spotObj };
      else DRIVE_SPOTS.push(spotObj);
    }
  }
  syncExternalCatalogs();

  let ctx = null;
  let mode = 'flight'; // 'flight' | 'drive' | 'walk'
  let carId = 'gt3rs';
  let carMesh = null;
  let walkerMesh = null;
  let hudEl = null;
  // 电影拍摄导演模式状态（默认关闭，对普通玩家零影响）
  const cinemaState = {
    mode: 'off', // 'off' | 'front34' | 'low_wheel' | 'orbit_drive' | 'flyby'
    t: 0,
    cruiseSpeedKmh: 0,
    laneKeep: false,
    cleanHud: false,
    flybyPos: null,
    sideSign: 1
  };
  let modeBarEl = null;
  let roadPillEl = null;
  let touchPadEl = null;
  let lastHudUpdateMs = 0;
  let forceHudRefresh = true;
  let lastHudSnapshot = { speed: '', gear: '', road: '', gVal: '', rpmOffset: '', rpmColor: '' };

  // Vehicle state
  const car = {
    x: 0, y: 0, z: 0,
    vx: 0, vz: 0,
    speed: 0, // signed forward m/s
    heading: 0,
    steer: 0,
    rpm: 900,
    gear: 1,
    pitch: 0,
    roll: 0,
    wheelSpin: 0,
    bounceY: 0,
    bounceVy: 0,
    prevGroundY: 0,
    bumpPhase: 0,
    headlights: true,
    camView: 0, // 0=GTA Low Chase, 1=Classic Chase, 2=Hood/Cockpit
    camLagYaw: 0,
    camVibePhase: 0,
    savedFlightFov: null,
    latG: 0,
    lonG: 0,
    prevSpeed: 0,
    prevGear: 1,
    backfireTimer: 0,
    skidCooldown: 0,
    smokeCooldown: 0,
    roadLabel: '',
    baseSpotLabel: '',
  };

  // Pooled zero-GC GTA 6 / Forza Horizon Racing VFX (tire smoke, skidmarks, exhaust backfire flames)
  const vfx = {
    inited: false,
    group: null,
    smokePool: [],
    smokeCursor: 0,
    skidPool: [],
    skidCursor: 0,
    flameGroup: null,
    flameOuterL: null,
    flameOuterR: null,
    flameInnerL: null,
    flameInnerR: null,
  };

  function ensureRacingVfx() {
    if (vfx.inited || !ctx?.scene || typeof THREE === 'undefined') return;
    vfx.inited = true;
    const grp = new THREE.Group();
    grp.name = 'GroundExplorer_RacingVFX';

    // 1. Rear-tire drift / braking smoke pool (36 zero-GC puffs)
    const smokeGeo = new THREE.SphereGeometry(0.32, 8, 6);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xd8dee6,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.visible = false;
      grp.add(mesh);
      vfx.smokePool.push({ mesh, mat, life: 0, maxLife: 0.75, vx: 0, vy: 0, vz: 0, baseScale: 1 });
    }

    // 2. Persistent dark rubber skidmark ring buffer (80 asphalt strips)
    const skidGeo = new THREE.PlaneGeometry(0.28, 1.35);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b0d11,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });
    for (let i = 0; i < 80; i++) {
      const m = new THREE.Mesh(skidGeo, skidMat);
      m.rotation.order = 'YXZ';
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      m.renderOrder = 1;
      grp.add(m);
      vfx.skidPool.push(m);
    }

    // 3. Blue-orange exhaust backfire flame flashes (twin tips)
    const flameGroup = new THREE.Group();
    const outerGeo = new THREE.ConeGeometry(0.085, 0.52, 8);
    outerGeo.rotateX(Math.PI / 2);
    const innerGeo = new THREE.ConeGeometry(0.048, 0.34, 8);
    innerGeo.rotateX(Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff6a00,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending || 2
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending || 2
    });
    vfx.flameOuterL = new THREE.Mesh(outerGeo, outerMat);
    vfx.flameOuterR = new THREE.Mesh(outerGeo, outerMat);
    vfx.flameInnerL = new THREE.Mesh(innerGeo, innerMat);
    vfx.flameInnerR = new THREE.Mesh(innerGeo, innerMat);
    flameGroup.add(vfx.flameOuterL, vfx.flameOuterR, vfx.flameInnerL, vfx.flameInnerR);
    flameGroup.visible = false;
    grp.add(flameGroup);

    vfx.flameGroup = flameGroup;
    vfx.group = grp;
    ctx.scene.add(grp);
  }

  function clearRacingVfx() {
    if (!vfx.inited) return;
    for (const p of vfx.smokePool) { p.life = 0; p.mesh.visible = false; }
    for (const s of vfx.skidPool) { s.visible = false; }
    if (vfx.flameGroup) vfx.flameGroup.visible = false;
    car.backfireTimer = 0;
  }

  function spawnTireSmoke(x, y, z, vx, vz, intensity) {
    const p = vfx.smokePool[vfx.smokeCursor];
    vfx.smokeCursor = (vfx.smokeCursor + 1) % vfx.smokePool.length;
    p.life = 0.001;
    p.maxLife = 0.55 + Math.random() * 0.38;
    p.vx = vx * 0.16 + (Math.random() - 0.5) * 1.4;
    p.vy = 0.75 + Math.random() * 0.85;
    p.vz = vz * 0.16 + (Math.random() - 0.5) * 1.4;
    p.baseScale = 0.65 + intensity * 0.65;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(p.baseScale);
    p.mat.opacity = Math.min(0.48, 0.22 + intensity * 0.26);
    p.mesh.visible = true;
  }

  function spawnSkidPair(cx, groundY, cz, heading, halfTrack, rearOff, lenScale) {
    const rx = Math.cos(heading), rz = -Math.sin(heading);
    const fx = -Math.sin(heading), fz = -Math.cos(heading);
    const baseZ = cz - fz * rearOff;
    const baseX = cx - fx * rearOff;
    for (const side of [-1, 1]) {
      const m = vfx.skidPool[vfx.skidCursor];
      vfx.skidCursor = (vfx.skidCursor + 1) % vfx.skidPool.length;
      m.position.set(baseX + rx * halfTrack * side, groundY + 0.045, baseZ + rz * halfTrack * side);
      m.rotation.set(-Math.PI / 2, heading, 0, 'YXZ');
      m.scale.set(1, Math.max(0.8, Math.min(2.4, lenScale)), 1);
      m.visible = true;
    }
  }

  function updateRacingVfx(dt, spec, postCenter, slipRatio, isBraking, speedAbs, isUnpaved, fx, fz) {
    ensureRacingVfx();
    if (!vfx.inited) return;

    // 1. Update active tire smoke puffs
    for (let i = 0; i < vfx.smokePool.length; i++) {
      const p = vfx.smokePool[i];
      if (p.life <= 0) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.life = 0;
        p.mesh.visible = false;
        continue;
      }
      const t = p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const sc = p.baseScale * (1 + t * 2.6);
      p.mesh.scale.setScalar(sc);
      p.mat.opacity = (1 - t) * (1 - t) * 0.42;
    }

    // 2. Emit rear-tire smoke & persistent asphalt skidmarks during drift or hard braking
    const drifting = slipRatio > 0.22 && speedAbs > 8.0;
    const hardBrake = isBraking && speedAbs > 15.0;
    const intensity = Math.max(drifting ? slipRatio : 0, hardBrake ? Math.min(1, speedAbs / 38) : 0);
    const halfTrack = (spec.width || 1.82) * 0.44;
    const rearOff = (spec.length || 4.6) * 0.30;
    const rx = Math.cos(car.heading), rz = -Math.sin(car.heading);

    car.smokeCooldown = Math.max(0, car.smokeCooldown - dt);
    car.skidCooldown = Math.max(0, car.skidCooldown - dt);
    if (intensity > 0.15 && spec.style !== 'scooter') {
      if (car.smokeCooldown <= 0) {
        car.smokeCooldown = 0.032;
        const bx = car.x - fx * rearOff, bz = car.z - fz * rearOff;
        spawnTireSmoke(bx - rx * halfTrack, postCenter + 0.24, bz - rz * halfTrack, fx * car.speed, fz * car.speed, intensity);
        spawnTireSmoke(bx + rx * halfTrack, postCenter + 0.24, bz + rz * halfTrack, fx * car.speed, fz * car.speed, intensity);
      }
      if (!isUnpaved && car.skidCooldown <= 0) {
        car.skidCooldown = Math.max(0.024, 0.85 / Math.max(10, speedAbs));
        spawnSkidPair(car.x, postCenter, car.z, car.heading, halfTrack, rearOff, speedAbs * 0.045);
      }
    }

    // 3. Exhaust backfire blue-orange flame flash on high-RPM shift or Shift boost
    if (car.backfireTimer > 0 && !spec.ev && spec.style !== 'scooter' && spec.style !== 'bus') {
      car.backfireTimer = Math.max(0, car.backfireTimer - dt);
      const pulse = 0.75 + Math.random() * 0.55;
      const rearDist = (spec.length || 4.6) * 0.54;
      const exSpread = (spec.id === 'gt3rs' || spec.id === 'pagani_utopia') ? 0.10 : (spec.width || 1.82) * 0.22;
      const ey = car.y + 0.34;
      vfx.flameGroup.visible = true;
      vfx.flameGroup.position.set(car.x - fx * rearDist, ey, car.z - fz * rearDist);
      vfx.flameGroup.rotation.set(car.pitch, car.heading, car.roll, 'YXZ');
      vfx.flameOuterL.position.set(-exSpread, 0, 0.18 * pulse);
      vfx.flameOuterR.position.set(exSpread, 0, 0.18 * pulse);
      vfx.flameInnerL.position.set(-exSpread, 0, 0.10 * pulse);
      vfx.flameInnerR.position.set(exSpread, 0, 0.10 * pulse);
      vfx.flameOuterL.scale.set(pulse, pulse, pulse * 1.15);
      vfx.flameOuterR.scale.set(pulse, pulse, pulse * 1.15);
      vfx.flameInnerL.scale.set(pulse, pulse, pulse);
      vfx.flameInnerR.scale.set(pulse, pulse, pulse);
    } else if (vfx.flameGroup) {
      vfx.flameGroup.visible = false;
    }
  }

  // Walker state
  const walker = {
    x: 0, y: 0, z: 0,
    vy: 0,
    yaw: 0,
    pitch: -0.05,
    onGround: true,
    bobPhase: 0,
    thirdPerson: false,
  };

  let pendingRoadSpawn = null;

  // Input state
  const input = {
    fwd: false, back: false, left: false, right: false,
    brake: false, boost: false,
    dragLook: false, lastPointerX: 0, lastPointerY: 0,
    orbitYaw: 0, orbitPitch: 0.14,
  };

  function getCarSpec(id) {
    return REAL_CARS.find((c) => c.id === id) || REAL_CARS[0];
  }

  function buildCarModel(spec) {
    if (typeof window !== 'undefined' && window.SkyboundVehicles?.buildDetailedVehicle) {
      const detailed = window.SkyboundVehicles.buildDetailedVehicle(THREE, spec);
      if (detailed) return detailed.group || detailed;
    }
    const g = new THREE.Group();
    g.name = 'RealCar_' + spec.id;
    const L = spec.length, W = spec.width, H = spec.height;
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: spec.color,
      roughness: 0.16,
      metalness: 0.55,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const accentMat = new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.35, metalness: 0.45 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x101c28, roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.82 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.85, metalness: 0.05 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e0, roughness: 0.22, metalness: 0.88 });
    const caliperMat = new THREE.MeshStandardMaterial({ color: spec.caliper, roughness: 0.3, metalness: 0.4 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef8ff, emissiveIntensity: 2.2 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 1.6 });

    const wheelR = spec.style === 'suv' ? 0.42 : (spec.style === 'supercar' || spec.style === 'hypercar' ? 0.35 : 0.33);
    const bodyBaseY = wheelR * 0.72;
    const lowerH = spec.style === 'suv' ? H * 0.48 : (spec.style === 'supercar' || spec.style === 'hypercar' ? H * 0.44 : H * 0.42);

    // Lower body chassis
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, lowerH, L), paintMat);
    body.position.set(0, bodyBaseY + lowerH * 0.5, 0);
    body.castShadow = true;
    g.add(body);

    // Front aero splitter & rear diffuser
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(W * 0.96, 0.08, 0.35), accentMat);
    splitter.position.set(0, bodyBaseY + 0.04, -L * 0.49);
    g.add(splitter);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.14, 0.32), accentMat);
    diffuser.position.set(0, bodyBaseY + 0.08, L * 0.49);
    g.add(diffuser);

    // Cabin greenhouse tailored to style
    const cabinW = W * (spec.style === 'suv' ? 0.90 : 0.80);
    const cabinH = Math.max(0.38, H - bodyBaseY - lowerH);
    const cabinL = L * (spec.style === 'suv' ? 0.66 : spec.style === 'hatch' ? 0.56 : spec.style === 'sedan' ? 0.50 : 0.42);
    const cabinZ = spec.style === 'suv' ? L * 0.09 : (spec.style === 'supercar' || spec.style === 'hypercar' ? L * 0.02 : L * 0.05);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(cabinW, cabinH, cabinL), glassMat);
    cabin.position.set(0, bodyBaseY + lowerH + cabinH * 0.48, cabinZ);
    g.add(cabin);

    // Roof cap
    const roof = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.94, 0.07, cabinL * 0.78), paintMat);
    roof.position.set(0, bodyBaseY + lowerH + cabinH * 0.96, cabinZ);
    g.add(roof);

    // Rear GT wing / spoiler + Swan-neck track wings for sports & supercars
    if (['supercar', 'hypercar', 'hatch', 'coupe'].includes(spec.style)) {
      const wingH = (spec.wingType === 'swan_neck' || spec.id === 'gt3rs' || spec.id === 'civic_typer') ? 0.34 : (spec.wingType === 'f40' ? 0.42 : 0.16);
      const wingW = spec.wingType === 'f40' ? W * 0.96 : W * 0.90;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.055, spec.wingType === 'swan_neck' ? 0.34 : 0.28), spec.wingType === 'f40' ? paintMat : accentMat);
      wing.position.set(0, bodyBaseY + lowerH + wingH, L * 0.44);
      g.add(wing);
      for (const sx of (spec.wingType === 'f40' ? [-0.92, 0.92] : [-0.42, 0.42])) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, wingH, 0.18), spec.wingType === 'f40' ? paintMat : accentMat);
        strut.position.set(sx * W * 0.5, bodyBaseY + lowerH + wingH * 0.5, L * 0.43);
        g.add(strut);
      }
    }
    // Supercar aerodynamic sloped nose cone, side air-intake blades, rear louver engine cover & exhausts
    if (['coupe', 'supercar', 'hypercar'].includes(spec.style)) {
      const nose = new THREE.Mesh(new THREE.BoxGeometry(W * 0.88, lowerH * 0.48, L * 0.26), paintMat);
      nose.position.set(0, bodyBaseY + lowerH * 0.38, -L * 0.41);
      nose.rotation.x = 0.18;
      g.add(nose);
      if (spec.style === 'supercar' || spec.style === 'hypercar') {
        for (const sx of [-1, 1]) {
          const intake = new THREE.Mesh(new THREE.BoxGeometry(0.10, lowerH * 0.55, L * 0.28), accentMat);
          intake.position.set(sx * (W * 0.48), bodyBaseY + lowerH * 0.55, L * 0.08);
          g.add(intake);
        }
        const deckLid = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.72, 0.08, L * 0.24), accentMat);
        deckLid.position.set(0, bodyBaseY + lowerH + 0.05, L * 0.27);
        deckLid.rotation.x = -0.14;
        g.add(deckLid);
      }
      if (!spec.ev) {
        for (const ex of [-W * 0.22, -W * 0.12, W * 0.12, W * 0.22]) {
          const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 8), rimMat);
          tip.rotation.x = Math.PI / 2;
          tip.position.set(ex, bodyBaseY + 0.14, L * 0.505);
          g.add(tip);
        }
      }
    }
    // Full-width LED rear lightbar on modern supercars
    if (['supercar', 'hypercar', 'coupe'].includes(spec.style) && spec.id !== 'ferrari_f40') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.78, 0.04, 0.06), tailMat);
      bar.position.set(0, bodyBaseY + lowerH * 0.68, L * 0.502);
      g.add(bar);
    }
    // Spare wheel on back for AMG G63
    if (spec.style === 'suv') {
      const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 20), accentMat);
      spare.rotation.x = Math.PI / 2;
      spare.position.set(0, bodyBaseY + lowerH * 0.65, L * 0.52);
      g.add(spare);
    }

    // LED Headlights & Taillights
    const hlY = bodyBaseY + lowerH * 0.68;
    for (const sx of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(W * 0.22, 0.11, 0.08), headMat);
      hl.position.set(sx * W * 0.34, hlY, -L * 0.50);
      g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(W * 0.26, 0.10, 0.08), tailMat);
      tl.position.set(sx * W * 0.32, hlY, L * 0.50);
      g.add(tl);
    }
    // Headlight spotlight beam
    const beam = new THREE.SpotLight(0xfff8e7, 2.2, 85, 0.52, 0.5, 1.4);
    beam.position.set(0, hlY + 0.1, -L * 0.48);
    const beamTarget = new THREE.Object3D();
    beamTarget.position.set(0, 0, -28);
    g.add(beamTarget);
    beam.target = beamTarget;
    g.add(beam);

    // 4 Wheels with steering pivots & brake calipers
    const wheelPivots = [];
    const wheelSpinners = [];
    const wheelPositions = [
      [-W * 0.47, wheelR, -L * 0.30, true],
      [W * 0.47, wheelR, -L * 0.30, true],
      [-W * 0.47, wheelR, L * 0.30, false],
      [W * 0.47, wheelR, L * 0.30, false],
    ];
    for (const [wx, wy, wz, isFront] of wheelPositions) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wy, wz);
      const spinner = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.26, 20), tireMat);
      tire.rotation.z = Math.PI / 2;
      spinner.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.66, wheelR * 0.66, 0.275, 12), rimMat);
      rim.rotation.z = Math.PI / 2;
      spinner.add(rim);
      const cal = new THREE.Mesh(new THREE.BoxGeometry(0.14, wheelR * 0.45, wheelR * 0.32), caliperMat);
      cal.position.set(wx < 0 ? 0.04 : -0.04, 0.04, 0.10);
      pivot.add(cal);
      pivot.add(spinner);
      g.add(pivot);
      wheelSpinners.push(spinner);
      if (isFront) wheelPivots.push(pivot);
    }

    g.userData = { wheelPivots, wheelSpinners, beam, tailMat };
    return g;
  }

  function buildWalkerAvatar() {
    const g = new THREE.Group();
    g.name = 'PilotWalkerAvatar';
    const suit = new THREE.MeshStandardMaterial({ color: 0x162438, roughness: 0.7 });
    const shirt = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.6 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe6be9a, roughness: 0.7 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xf5c542, roughness: 0.3, metalness: 0.7 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.24), shirt);
    torso.position.y = 1.18;
    g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), skin);
    head.position.y = 1.64;
    g.add(head);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.08, 12), suit);
    cap.position.y = 1.75;
    g.add(cap);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.03), gold);
    badge.position.set(0, 1.75, -0.14);
    g.add(badge);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.84, 0.18), suit);
    legL.position.set(-0.12, 0.42, 0);
    const legR = legL.clone();
    legR.position.x = 0.12;
    g.add(legL, legR);
    g.userData = { legL, legR };
    return g;
  }

  // Unified road/terrain surface query (大園試車場 + 中山高 + 台灣省道/林道/NLSC路網 + 實景地標 + 開放山野地形)
  function getSurfaceInfo(x, z) {
    const baseG = ctx ? ctx.renderedGround(x, z) : 0;
    const pgHit = (typeof window !== 'undefined' && window.SkyboundProvingGround?.sampleSurface?.(x, z)) || null;
    if (pgHit && pgHit.onRoad) {
      const deckY = Math.max(baseG, pgHit.deckY);
      return {
        onRoad: true,
        deckY,
        groundY: baseG,
        elevatedH: Math.max(0, deckY - baseG),
        halfW: pgHit.halfW || 7.25,
        lateral: pgHit.lateral || 0,
        seg: null,
        surfaceType: 'asphalt',
        gripMul: pgHit.gripMul || 1.06,
        roadName: pgHit.roadName || '桃園大園封閉試車場',
        isN1: false,
        isProvingGround: true
      };
    }
    const ruHit = (typeof window !== 'undefined' && window.SkyboundRoadUnfolds?.sampleSurface?.(x, z)) || null;
    if (ruHit && ruHit.onRoad) {
      const deckY = Math.max(baseG, ruHit.deckY);
      return {
        onRoad: true,
        deckY,
        groundY: baseG,
        elevatedH: Math.max(0, deckY - baseG),
        halfW: ruHit.halfW || 4.8,
        lateral: ruHit.lateral || 0,
        seg: null,
        surfaceType: 'asphalt',
        gripMul: ruHit.gripMul || 1.04,
        roadName: ruHit.roadName || '台灣經典景觀公路',
        isN1: false,
        isRoadUnfolds: true
      };
    }
    const n1Hit = (typeof window !== 'undefined' && window.SkyboundTaiwanN1Freeway?.sampleRoadSurface?.(x, z)) || null;
    const twHit = (typeof window !== 'undefined' && window.SkyboundTaiwanRoads?.sampleRoadSurface?.(x, z)) || null;

    // Give 國道1號 strict priority whenever on the N1 freeway deck so perpendicular connector ramps never hijack N1!
    if (n1Hit && n1Hit.onRoad) {
      const deckY = Math.max(baseG, n1Hit.deckY);
      const elevH = Math.max(n1Hit.elevatedH || 0, deckY - baseG);
      return {
        onRoad: true,
        deckY,
        groundY: baseG,
        elevatedH: elevH,
        halfW: n1Hit.halfW || window.SkyboundTaiwanN1Freeway?.ROAD_HALF_W || 15.25,
        lateral: n1Hit.lateral || 0,
        seg: n1Hit.seg || null,
        surfaceType: 'asphalt',
        gripMul: 1.0,
        roadName: `國道1號 中山高 · ${n1Hit.directionHint} ${n1Hit.km}K · ${n1Hit.interchange}`,
        isN1: true,
      };
    }
    if (twHit && twHit.onRoad) {
      const st = twHit.surfaceType || 'asphalt';
      const defaultGrip = st === 'gravel_offroad' ? 0.78 : (st === 'mountain_pass' ? 0.92 : (st === 'offroad' ? 0.65 : 1.0));
      const deckY = Math.max(baseG, twHit.deckY);
      const elevH = Math.max(twHit.elevatedH || 0, deckY - baseG);
      return {
        onRoad: true,
        deckY,
        groundY: baseG,
        elevatedH: elevH,
        halfW: twHit.halfW || 6.0,
        lateral: twHit.lateral || 0,
        seg: twHit.seg || null,
        surfaceType: st,
        gripMul: twHit.gripMul ?? defaultGrip,
        roadName: twHit.roadName || '',
        isN1: false,
      };
    }
    const lmFloorY = (typeof window !== 'undefined' && window.SkyboundInteractiveLandmarks?.getFloorY?.(x, z));
    if (lmFloorY !== null && lmFloorY !== undefined && Number.isFinite(lmFloorY)) {
      const lmNear = window.SkyboundInteractiveLandmarks?.getNearbyLandmark?.(x, z, 260);
      const lmObj = lmNear?.landmark || lmNear;
      return {
        onRoad: true,
        deckY: Math.max(baseG, lmFloorY),
        groundY: baseG,
        elevatedH: Math.max(0, lmFloorY - baseG),
        halfW: 0,
        lateral: 0,
        seg: null,
        surfaceType: 'asphalt',
        gripMul: 0.96,
        roadName: lmObj?.name || lmObj?.shortName ? `${lmObj.name || lmObj.shortName}` : '台灣實景地標廣場',
        isN1: false,
        isLandmark: true,
      };
    }
    const worldRoad = (typeof window !== 'undefined' && window.__SKYBOUND_WORLD_CITY?.findLoadedRoad?.(x, z));
    if (worldRoad) {
      const deckY = Math.max(baseG, worldRoad.deckY);
      return {
        ...worldRoad, onRoad: true, deckY, groundY: baseG,
        elevatedH: deckY-baseG, seg: null, surfaceType: 'asphalt', gripMul: 1,
        roadName: '城市道路', isN1: false
      };
    }
    return {
      onRoad: false,
      deckY: baseG,
      groundY: baseG,
      elevatedH: 0,
      halfW: 0,
      lateral: 0,
      seg: null,
      surfaceType: 'offroad',
      gripMul: 0.65,
      roadName: '',
      isN1: false,
    };
  }

  // Real 3D Raycast Ground Floor Guard: prevents tires from ever sinking beneath visible road/track/terrain meshes
  let groundRaycaster = null;
  let groundRayOrigin = null;
  let groundRayDown = null;
  let lastRaySampleX = NaN;
  let lastRaySampleZ = NaN;
  let lastRayFloorY = -Infinity;

  function sampleRenderedMeshFloorY(x, z, approxY) {
    if (!ctx?.scene || typeof THREE === 'undefined' || typeof THREE.Raycaster !== 'function') return approxY;
    if (Math.hypot(x - lastRaySampleX, z - lastRaySampleZ) < 0.35 && Number.isFinite(lastRayFloorY)) {
      return lastRayFloorY;
    }
    try {
      if (!groundRaycaster) {
        groundRaycaster = new THREE.Raycaster();
        groundRayOrigin = new THREE.Vector3();
        groundRayDown = new THREE.Vector3(0, -1, 0);
      }
      const startY = approxY + 2.4;
      groundRayOrigin.set(x, startY, z);
      groundRaycaster.set(groundRayOrigin, groundRayDown);
      groundRaycaster.near = 0.05;
      groundRaycaster.far = 4.6;

      const targets = [];
      const sceneChildren = ctx.scene.children || [];
      for (let i = 0; i < sceneChildren.length; i++) {
        const obj = sceneChildren[i];
        if (!obj || !obj.visible || obj === carMesh || obj === walkerMesh) continue;
        const nm = String(obj.name || '');
        if (/car|vehicle|traffic|tree|cloud|sky|plane|aircraft|fx|smoke/i.test(nm)) continue;
        if (obj.userData?.isRoadSurface || /ProvingGround|Freeway|Road|Terrain|Ground|Pavement|City|Airport|Landmark/i.test(nm) || obj.isMesh) {
          targets.push(obj);
        }
      }
      let bestY = approxY;
      if (targets.length > 0) {
        const hits = groundRaycaster.intersectObjects(targets, true);
        for (let i = 0; i < hits.length; i++) {
          const h = hits[i];
          if (!h || !h.point) continue;
          // Ignore vertical walls / steep sides (require upward-facing road/ground normal)
          if (h.face && h.face.normal && h.object?.matrixWorld) {
            const worldNy = h.face.normal.y;
            if (Math.abs(worldNy) < 0.45 && !h.object.userData?.isRoadSurface) continue;
          }
          const hy = h.point.y;
          // Only accept surfaces within reasonable road/curb band [-0.6m, +1.4m] around approxY
          if (hy >= approxY - 0.6 && hy <= approxY + 1.4 && hy > bestY) {
            bestY = hy;
          }
        }
      }
      lastRaySampleX = x;
      lastRaySampleZ = z;
      lastRayFloorY = bestY;
      return bestY;
    } catch (_) {
      return approxY;
    }
  }

  function getSurfaceY(x, z) {
    return getSurfaceInfo(x, z).deckY;
  }

  function getWalkFloorY(x, z) {
    const lmY = typeof window !== 'undefined' ? window.SkyboundInteractiveLandmarks?.getFloorY?.(x, z) : null;
    if (lmY !== null && lmY !== undefined && Number.isFinite(lmY)) return lmY;
    const interiorY = typeof window !== 'undefined' ? window.SkyboundAirportInterior?.getFloorY?.(x, z) : null;
    if (interiorY !== null && interiorY !== undefined && Number.isFinite(interiorY)) return interiorY;
    return getSurfaceY(x, z);
  }

  function formatRoadBadge(surf, elevM, spec) {
    const alt = Math.max(0, Math.round(elevM || 0)).toLocaleString('en-US');
    const st = surf?.surfaceType || 'offroad';
    const is4x4 = Boolean(spec?.offroad);
    let icon = '🌲';
    let surfaceTag = is4x4 ? '越野4x4' : '山野泥土';
    if (surf?.isLandmark) {
      icon = '🏛️';
      surfaceTag = '實景地標廣場';
    } else if (surf?.isN1) {
      icon = '🛣️';
      surfaceTag = '國道柏油';
    } else if (st === 'gravel_offroad') {
      icon = '🚙';
      surfaceTag = is4x4 ? '越野4x4 · 碎石林道' : '碎石林道';
    } else if (st === 'mountain_pass') {
      icon = '🏔️';
      surfaceTag = is4x4 ? '高山公路 · 越野4x4' : '高山彎道';
    } else if (st === 'asphalt' && surf?.onRoad) {
      icon = '🛣️';
      surfaceTag = is4x4 ? '柏油 · 4x4' : '柏油公路';
    } else if (elevM >= 1500) {
      icon = '🏔️';
    }
    const name = (surf?.onRoad && surf.roadName)
      ? surf.roadName
      : (car.baseSpotLabel || (elevM >= 800 ? '中央山脈高山越野' : '自由探索路線'));
    return `${icon} ${name} · 海拔 ${alt}m · ${surfaceTag}`;
  }

  // Stream high-detail 373km 中山高, full Taiwan NLSC/scenic/off-road network, mountain flora, and 1:1 interactive landmarks
  function refreshLocalHighwayDeck(cx, cz) {
    if (!ctx || !ctx.scene) return;
    window.SkyboundTaiwanN1Freeway?.refreshNear?.(ctx.scene, cx, cz, ctx.lonLatToWorld, ctx.renderedGround);
    if (window.SkyboundTaiwanRoads) {
      window.SkyboundTaiwanRoads.ensureNlscLoaded?.(ctx.lonLatToWorld, ctx.renderedGround);
      window.SkyboundTaiwanRoads.refreshNear?.(ctx.scene, cx, cz, ctx.lonLatToWorld, ctx.renderedGround);
    }
    window.SkyboundTaiwanScenic?.refreshNear?.(ctx.scene, cx, cz, ctx.lonLatToWorld, ctx.renderedGround, ctx.isNight?.() ?? false);
    window.SkyboundInteractiveLandmarks?.refreshNear?.(ctx.scene, cx, cz, ctx.lonLatToWorld, ctx.renderedGround);
  }

  function swapCarModel(id) {
    carId = id;
    const spec = getCarSpec(id);
    if (carMesh && carMesh.parent) {
      carMesh.parent.remove(carMesh);
    }
    carMesh = buildCarModel(spec);
    carMesh.visible = (mode === 'drive');
    if (carMesh?.userData?.beam) carMesh.userData.beam.visible = car.headlights;
    if (ctx?.scene) ctx.scene.add(carMesh);
    if (hudEl) {
      const sel = hudEl.querySelector('#geCarSelect');
      if (sel && sel.value !== id) sel.value = id;
    }
    updateHudDom();
  }

  function resetSuspension(groundY) {
    car.bounceY = 0;
    car.bounceVy = 0;
    car.prevGroundY = groundY;
    car.bumpPhase = 0;
  }

  function snapSpawnToTopRoadDeck(tx, tz, thdg, preferN1, searchRadiusM = 60) {
    // 1. Snap onto N1 Freeway top deck when N1 spot or within corridor
    if (typeof window !== 'undefined' && window.SkyboundTaiwanN1Freeway?.findNearestSegment) {
      const n1Radius = preferN1 ? 260 : searchRadiusM;
      const n1Hit = window.SkyboundTaiwanN1Freeway.findNearestSegment(tx, tz, n1Radius);
      if (n1Hit && n1Hit.seg) {
        const s = n1Hit.seg;
        const t = Math.max(0, Math.min(1, Number.isFinite(n1Hit.t) ? n1Hit.t : 0.5));
        const px = s.ax + s.dx * t;
        const pz = s.az + s.dz * t;
        const rx = s.dz / (s.len || 1);
        const rz = -s.dx / (s.len || 1);
        // Taiwan right-hand traffic: (rx, rz) points left of Southbound, so Southbound middle lane is -6.775m
        return {
          x: px - rx * 6.775,
          z: pz - rz * 6.775,
          hdg: s.southHdg
        };
      }
    }
    // 2. Snap onto Taiwan scenic / expressway / off-road top deck when nearby
    if (typeof window !== 'undefined' && window.SkyboundTaiwanRoads?.findNearestScenicSegment) {
      const twHit = window.SkyboundTaiwanRoads.findNearestScenicSegment(tx, tz, searchRadiusM);
      if (twHit && twHit.seg) {
        const s = twHit.seg;
        const t = Math.max(0, Math.min(1, Number.isFinite(twHit.t) ? twHit.t : 0.5));
        const px = s.ax + s.dx * t;
        const pz = s.az + s.dz * t;
        const rx = s.dz / (s.len || 1);
        const rz = -s.dx / (s.len || 1);
        const laneOff = s.divided ? Math.min(5.2, (s.halfW || 10) * 0.45) : 0;
        const fwdHdg = s.southHdg;
        const revHdg = Math.atan2(s.dx, s.dz);
        const diffFwd = Math.abs(Math.atan2(Math.sin(fwdHdg - thdg), Math.cos(fwdHdg - thdg)));
        const diffRev = Math.abs(Math.atan2(Math.sin(revHdg - thdg), Math.cos(revHdg - thdg)));
        const useRev = (!s.divided || s.divided) && diffRev < diffFwd;
        const alignedHdg = useRev ? revHdg : fwdHdg;
        const signedLane = useRev ? laneOff : -laneOff;
        return {
          x: px + rx * signedLane,
          z: pz + rz * signedLane,
          hdg: alignedHdg
        };
      }
    }
    const worldRoad = (typeof window !== 'undefined' && window.__SKYBOUND_WORLD_CITY?.findLoadedRoad?.(tx, tz, searchRadiusM));
    if (worldRoad) {
      const diff = Math.atan2(Math.sin(worldRoad.hdg-thdg),Math.cos(worldRoad.hdg-thdg));
      const hdg = Math.abs(diff) > Math.PI/2 ? worldRoad.hdg+Math.PI : worldRoad.hdg;
      return {x:worldRoad.x,z:worldRoad.z,hdg};
    }
    return { x: tx, z: tz, hdg: thdg };
  }

  function teleportToSpot(spotId) {
    pendingRoadSpawn = null;
    syncExternalCatalogs();
    const spot = DRIVE_SPOTS.find((s) => s.id === spotId);
    if (!spot || !ctx) return;
    if (mode === 'drive' && !spot.dynamic && !spot.isLandmark && !spot.provingGround &&
        window.__SKYBOUND_WORLD_CITY?.inside?.(spot.lat, spot.lon)) {
      window.SkyboundProvingGround?.stopSession?.();
      return teleportToCoords({ ...spot, label: spot.highway || spot.label }, 90);
    }
    let tx, tz, thdg;
    if (spot.dynamic) {
      const ap = ctx.getCurrentAirport?.();
      const ac = ctx.getAircraftPos?.();
      tx = (ac ? ac.x : (ap?.x || 0)) + 26;
      tz = (ac ? ac.z : (ap?.z || 0)) + 18;
      thdg = ap?.axis || 0;
      car.baseSpotLabel = ap ? `${ap.code} 機場聯絡道` : '機場聯絡道';
    } else if (ctx.lonLatToWorld) {
      const p = ctx.lonLatToWorld(spot.lon, spot.lat);
      tx = p.x;
      tz = p.z;
      thdg = (spot.hdg || 0) * Math.PI / 180;
      if (spot.isLandmark && spot.tourStop0) {
        tx += spot.tourStop0.dx || 0;
        tz += spot.tourStop0.dz || 0;
        if (Number.isFinite(spot.tourStop0.yaw)) thdg = spot.tourStop0.yaw;
      }
      car.baseSpotLabel = spot.highway || spot.label;
    } else {
      return;
    }
    // Sync terrain chunks at full resolution and build nearby road decks BEFORE snapping onto top deck
    ctx.syncExplorerFocus?.(tx, 0, tz);
    refreshLocalHighwayDeck(tx, tz);

    const snapped = (spot.dynamic || spot.isLandmark || spot.provingGround)
      ? { x: tx, z: tz, hdg: thdg }
      : snapSpawnToTopRoadDeck(tx, tz, thdg, Boolean(spot.n1), spot.n1 ? 260 : 90);
    car.x = snapped.x;
    car.z = snapped.z;
    car.heading = snapped.hdg;
    car.speed = 0; car.vx = 0; car.vz = 0; car.steer = 0;
    car.reverseEngaged = false; car.reverseHoldS = 0;
    if (spot.provingGround) {
      window.SkyboundProvingGround?.startSession?.({
        THREE: window.THREE,
        scene: ctx?.scene,
        originX: snapped.x,
        originY: getSurfaceInfo(snapped.x, snapped.z).deckY,
        originZ: snapped.z,
        sampleGround: (gx, gz) => (ctx ? ctx.renderedGround(gx, gz) : 0),
        carId,
        onRetry: () => teleportToSpot('dayuan_proving_ground')
      });
    } else {
      window.SkyboundProvingGround?.stopSession?.();
    }
    window.SkyboundSaveMigration?.recordLastSession?.({
      mode: spot.provingGround ? 'proving_ground' : 'driving',
      carId,
      spotId,
      label: spot.provingGround ? `大園試車場 · ${carId}` : `${spot.highway || spot.label}`
    });

    // Refresh road deck centered on snapped lane position so elevations & ribbons match 1:1
    refreshLocalHighwayDeck(car.x, car.z);
    lastRaySampleX = NaN;
    const postSurf = getSurfaceInfo(car.x, car.z);
    const safeFloorY = sampleRenderedMeshFloorY(car.x, car.z, postSurf.deckY);
    car.y = Math.max(postSurf.deckY, safeFloorY) + 0.04;
    resetSuspension(car.y);
    walker.x = spot.isLandmark ? car.x : (car.x + 3.2);
    walker.z = car.z;
    walker.y = getWalkFloorY(walker.x, walker.z);
    walker.yaw = car.heading;
    car.roadLabel = formatRoadBadge(postSurf, postSurf.deckY, getCarSpec(carId));
    // Also sync flight reference position so scenery/LOD/satellite streams around the car!
    ctx.syncExplorerFocus?.(car.x, postSurf.deckY, car.z);
    if (hudEl) {
      const spotSel = hudEl.querySelector('#geSpotSelect');
      if (spotSel && spotSel.value !== spotId) spotSel.value = spotId;
    }
    updateHudDom();
  }

  function enterAirportTerminal() {
    if (!ctx) return;
    const ap = ctx.getCurrentAirport?.();
    if (!ap || !window.SkyboundAirportInterior) return;
    // Sync high-res terrain chunks around the airport FIRST so terminal floor elevation matches 1:1
    ctx.syncExplorerFocus?.(ap.x, ap.elevation || 0, ap.z);
    const entry = window.SkyboundAirportInterior.ensureForAirport(ctx.scene, ap, ctx.renderedGround, true);
    if (!entry) return;
    setMode('walk');
    walker.x = entry.x;
    walker.y = entry.y;
    walker.z = entry.z;
    walker.yaw = entry.heading;
    walker.pitch = 0;
    car.roadLabel = `${ap.code} 航廈大廳內部`;
    ctx.syncExplorerFocus?.(walker.x, walker.y, walker.z);
    updateHudDom();
  }

  function syncExitButtonLabel(isGroundActive) {
    if (typeof document === 'undefined') return;
    for (const id of ['menu', 'exitBtn', 'endFlightBtn']) {
      const btn = document.getElementById(id);
      if (btn) btn.textContent = isGroundActive ? '返回地圖' : '結束飛行';
    }
  }

  function updateTerminalBtnVisibility(px, pz) {
    if (!modeBarEl) return;
    const termBtn = modeBarEl.querySelector('#geEnterTerminalBtn');
    if (!termBtn) return;
    if (mode === 'walk') {
      termBtn.hidden = false;
      return;
    }
    const ap = ctx?.getCurrentAirport?.();
    if (!ap || !Number.isFinite(ap.x) || !Number.isFinite(ap.z)) {
      termBtn.hidden = true;
      return;
    }
    const x = Number.isFinite(px) ? px : (mode === 'drive' ? car.x : (ctx?.getAircraftPos?.()?.x ?? 0));
    const z = Number.isFinite(pz) ? pz : (mode === 'drive' ? car.z : (ctx?.getAircraftPos?.()?.z ?? 0));
    termBtn.hidden = Math.hypot(x - ap.x, z - ap.z) > 2500;
  }

  function dismissConflictingFlightOverlays() {
    if (typeof document === 'undefined') return;
    // Close 3D Hangar panel if still open when transitioning directly into Driving / Walking
    const exitInsp = document.getElementById('exitInspection');
    const hc = document.getElementById('hangarControls');
    if ((exitInsp && !exitInsp.hidden) || (hc && !hc.hidden) || document.body?.classList?.contains('hangar-active')) {
      exitInsp?.click?.();
      document.body?.classList?.remove('hangar-active');
    }
    for (const id of ['hangar', 'hangarControls', 'exitInspection', 'hangarTopDock', 'hangarPanel', 'ow20HangarPanel', 'skyboundTutorialCard', 'skyboundTutorialOverlay', 'tutPanel', 'tutorialPanel']) {
      const el = document.getElementById(id);
      if (el && !el.hidden) el.hidden = true;
    }
    // Pause/stop active flight tutorial so Stage 1 card never covers driving HUD / proving ground HUD
    try {
      if (window.SkyboundTutorial?.isActive?.() || document.getElementById('skyboundTutorialCard')) {
        window.SkyboundTutorial?.stop?.();
      }
    } catch (_) {}
  }

  function setMode(nextMode) {
    if (!ctx) return;
    const prev = mode;
    mode = nextMode;
    if (mode !== 'drive') pendingRoadSpawn = null;
    if (mode === 'drive' || mode === 'walk') {
      dismissConflictingFlightOverlays();
    }
    const ap = ctx.getCurrentAirport?.();
    if (ap && window.SkyboundAirportInterior) {
      window.SkyboundAirportInterior.ensureForAirport(ctx.scene, ap, ctx.renderedGround);
    }

    if (mode === 'flight') {
      if (carMesh) carMesh.visible = false;
      if (walkerMesh) walkerMesh.visible = false;
      clearRacingVfx();
      if (ctx.camera && car.savedFlightFov !== null && Math.abs(ctx.camera.fov - car.savedFlightFov) > 0.05) {
        ctx.camera.fov = car.savedFlightFov;
        ctx.camera.updateProjectionMatrix?.();
      }
      window.SkyboundInteractiveLandmarks?.updateInteractionUI?.(1e9, 0, 1e9, null);
      ctx.setFlightPaused?.(false);
    } else if (mode === 'drive') {
      if (ctx.camera && car.savedFlightFov === null) {
        car.savedFlightFov = ctx.camera.fov || 60;
      }
      if (!carMesh) swapCarModel(carId);
      if (prev === 'flight') {
        const ac = ctx.getAircraftPos?.();
        car.x = (ac?.x ?? 0) + 22;
        car.z = (ac?.z ?? 0) + 14;
        car.heading = ac?.heading ?? 0;
        car.speed = 0;
        car.baseSpotLabel = ap ? `${ap.code} 機場聯絡道` : '市區道路';
      } else if (prev === 'walk') {
        car.x = walker.x;
        car.z = walker.z;
        car.heading = walker.yaw;
        car.speed = 0;
      }
      refreshLocalHighwayDeck(car.x, car.z);
      const surf = getSurfaceInfo(car.x, car.z);
      car.y = surf.deckY + 0.05;
      resetSuspension(surf.deckY);
      car.roadLabel = formatRoadBadge(surf, surf.deckY, getCarSpec(carId));
      carMesh.visible = true;
      if (walkerMesh) walkerMesh.visible = false;
      ctx.setFlightPaused?.(true);
    } else if (mode === 'walk') {
      clearRacingVfx();
      if (ctx.camera && car.savedFlightFov !== null && Math.abs(ctx.camera.fov - car.savedFlightFov) > 0.05) {
        ctx.camera.fov = car.savedFlightFov;
        ctx.camera.updateProjectionMatrix?.();
      }
      if (!walkerMesh) {
        walkerMesh = buildWalkerAvatar();
        ctx.scene.add(walkerMesh);
      }
      if (prev === 'flight') {
        const ac = ctx.getAircraftPos?.();
        walker.x = (ac?.x ?? 0) + 16;
        walker.z = (ac?.z ?? 0) + 8;
        walker.y = getWalkFloorY(walker.x, walker.z);
        walker.yaw = ac?.heading ?? 0;
      } else if (prev === 'drive') {
        walker.x = car.x + Math.cos(car.heading) * 2.8;
        walker.z = car.z - Math.sin(car.heading) * 2.8;
        walker.y = getWalkFloorY(walker.x, walker.z);
        walker.yaw = car.heading;
      }
      walker.vy = 0;
      walker.onGround = true;
      walkerMesh.visible = walker.thirdPerson;
      ctx.setFlightPaused?.(true);
    }
    const isGround = mode !== 'flight';
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('ge-ground-active', isGround);
    }
    syncExitButtonLabel(isGround);
    if (mode === 'drive') {
      window.SkyboundVehicleAudio?.unlockAudio?.();
    }
    window.SkyboundVehicleAudio?.setActive?.(mode === 'drive');
    forceHudRefresh = true;
    updateTerminalBtnVisibility();
    updateHudDom();
  }

  function buildCarOptionsHtml() {
    syncExternalCatalogs();
    const byGroup = new Map(CAR_GROUPS.map((g) => [g, []]));
    for (const c of REAL_CARS) {
      const grp = byGroup.has(c.group) ? c.group : '經典跑車與超跑';
      byGroup.get(grp).push(c);
    }
    return CAR_GROUPS.map((grp) => {
      const items = byGroup.get(grp);
      if (!items || !items.length) return '';
      const opts = items.map((c) => {
        const tag = c.offroad ? ' · 4x4' : '';
        return `<option value="${c.id}" ${c.id === carId ? 'selected' : ''}>${c.name} (${c.hp}hp${tag})</option>`;
      }).join('');
      return `<optgroup label="${grp}">${opts}</optgroup>`;
    }).join('');
  }

  function classifySpotGroup(s) {
    if (s.group === '台灣在地實景地標（可參觀互動）' || s.isLandmark) return '台灣在地實景地標（可參觀互動）';
    if (s.n1 || s.group === '國道1號 中山高速公路') return '國道1號 中山高速公路';
    if (s.group === '中央山脈越野林道' || s.offroad) return '中央山脈越野林道';
    if (s.group === '台灣風景省道與公路' || (s.id && s.id.startsWith('tw_'))) return '台灣風景省道與公路';
    return '全球都市';
  }

  function buildSpotOptionsHtml() {
    syncExternalCatalogs();
    const dynamicOpts = DRIVE_SPOTS.filter((s) => s.dynamic)
      .map((s) => `<option value="${s.id}">${s.label}</option>`).join('');
    const byGroup = new Map(SPOT_GROUPS.map((g) => [g, []]));
    for (const s of DRIVE_SPOTS) {
      if (s.dynamic) continue;
      byGroup.get(classifySpotGroup(s)).push(s);
    }
    const groupedHtml = SPOT_GROUPS.map((grp) => {
      const items = byGroup.get(grp);
      if (!items || !items.length) return '';
      const opts = items.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');
      return `<optgroup label="${grp}">${opts}</optgroup>`;
    }).join('');
    return dynamicOpts + groupedHtml;
  }

  function createUi() {
    if (typeof document === 'undefined' || modeBarEl) return;
    syncExternalCatalogs();
    const style = document.createElement('style');
    style.textContent = `
      #geModeBar{position:fixed;top:46px;left:50%;transform:translateX(-50%);z-index:42;display:flex;padding:3px;background:#151b1bf2;color:white;font:700 12px system-ui}
      #geModeBar[hidden],#geModeBar button[hidden]{display:none!important}
      #geModeBar button{border:0;border-radius:0;padding:6px 12px;background:transparent;color:#dfe7e2;font:inherit;cursor:pointer}
      #geModeBar button.active{color:#131a16;background:#66daf3}
      #geRoadPill{position:fixed;top:83px;left:50%;transform:translateX(-50%);z-index:41;max-width:min(90vw,540px);padding:5px 12px;background:#141b19dd;border-bottom:2px solid #c2dc69;color:#f5f7ee;font:600 12px system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
      #geRoadPill[hidden]{display:none!important}
      #geHud{position:fixed;left:50%;transform:translateX(-50%);bottom:max(14px,env(safe-area-inset-bottom));width:min(340px,92vw);box-sizing:border-box;z-index:42;color:white;background:linear-gradient(105deg,#0e1e30f5,#182535ed);border-top:2px solid #60d7f0;padding:10px 12px;font:600 12px system-ui}
      #geHud[hidden],#geHud [hidden]{display:none!important}
      .ge-rev-track{width:100%;height:6px;display:block}
      .ge-telem{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0}
      .ge-speed{font:700 clamp(38px,5vw,58px)/1 system-ui;font-variant-numeric:tabular-nums}
      .ge-unit,.ge-gval{color:#c5ceca;font:700 10px monospace}
      .ge-gear{display:grid;place-items:center;min-width:29px;height:30px;background:#66daf3;color:#151a15;font:800 21px monospace}
      .ge-g-cluster{text-align:center}.ge-gmeter{position:relative;margin:auto;width:23px;height:23px;border:1px solid #929e97;border-radius:50%}
      .ge-gdot{position:absolute;left:50%;top:50%;width:5px;height:5px;border-radius:50%;background:#daef8f}
      .ge-controls{display:flex;border-top:1px solid #56615a;padding-top:5px;gap:5px}
      #geHud button,#geHud select{border:0;border-radius:2px;background:#25384c;color:white;padding:6px;font:600 12px system-ui;cursor:pointer}
      #geHud button{flex:1}#geHud button:hover{background:#37546c}
      .ge-picker-row{display:none;position:absolute;bottom:calc(100% + 6px);right:0;width:min(280px,85vw);padding:10px;background:#17201e;gap:8px}
      .ge-pickers-open .ge-picker-row{display:grid}.ge-drawer-spec{line-height:1.45;color:#dce4dd}
      #geTouchPad{display:none;position:fixed;inset:0;pointer-events:none;z-index:41}
      #geTouchPad[hidden]{display:none!important}
      #geTouchPad .ge-touch-left{position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));display:flex;gap:8px;pointer-events:auto}
      #geTouchPad .ge-touch-right{position:fixed;right:max(12px,env(safe-area-inset-right,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));display:flex;gap:6px;pointer-events:auto}
      #geTouchPad button{min-width:52px;min-height:46px;padding:8px 13px;border-radius:3px;background:rgba(20,28,24,.82);border:1px solid rgba(125,211,252,.34);color:#f0f9ff;font:800 14px/1 system-ui;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 4px 16px rgba(0,0,0,.32);user-select:none;-webkit-user-select:none;touch-action:none;cursor:pointer}
      #geTouchPad button:active{background:rgba(14,165,233,.72);border-color:#7dd3fc}
      #geTouchPad button[data-ge-hold="fwd"]{background:rgba(76,95,35,.88);border-color:rgba(52,211,153,.55)}
      #geTouchPad button[data-ge-hold="brake"]{background:rgba(129,57,41,.88);border-color:rgba(248,113,113,.5)}
      body.ge-ground-active #flightAircraft,body.ge-ground-active #aircraftBadge,body.ge-ground-active #fmaBar,body.ge-ground-active #apFmaWrap,body.ge-ground-active .ap-mcp-wrap,body.ge-ground-active .approach-coach-ribbon,body.ge-ground-active #glassReadouts,body.ge-ground-active #attitudePanel,body.ge-ground-active #desktopControlDeck,body.ge-ground-active #reticle,body.ge-ground-active #waypointChip,body.ge-ground-active #flightGuide,body.ge-ground-active #gateGuide,body.ge-ground-active #tacticalGuide,body.ge-ground-active #stats,body.ge-ground-active .keys{display:none!important}
      @media (pointer:coarse){#geHud{bottom:calc(max(14px,env(safe-area-inset-bottom)) + 54px);width:min(300px,90vw)} #geTouchPad button{min-width:44px;padding:6px} body.ge-ground-active #geTouchPad:not([hidden]){display:block}}
    `;
    document.head.appendChild(style);

    modeBarEl = document.createElement('div');
    modeBarEl.id = 'geModeBar';
    modeBarEl.hidden = true;
    modeBarEl.innerHTML = `
      <button type="button" data-ge-mode="flight" class="active">飛行</button>
      <button type="button" data-ge-mode="drive">駕駛</button>
      <button type="button" data-ge-mode="walk">步行</button>
      <button type="button" id="geEnterTerminalBtn" title="直接進入目前機場航廈大廳" hidden>🏢 航廈內部</button>
    `;
    document.body.appendChild(modeBarEl);

    roadPillEl = document.createElement('div');
    roadPillEl.id = 'geRoadPill';
    roadPillEl.hidden = true;
    roadPillEl.innerHTML = `<span id="geRoadName"></span>`;
    document.body.appendChild(roadPillEl);

    modeBarEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ge-mode]');
      if (btn) { setMode(btn.dataset.geMode); return; }
      if (e.target.closest('#geEnterTerminalBtn')) enterAirportTerminal();
    });

    hudEl = document.createElement('div');
    hudEl.id = 'geHud';
    hudEl.hidden = true;
    hudEl.innerHTML = `
      <div class="ge-picker-row" id="gePickerRow">
        <select id="geCarSelect" aria-label="選擇實車">${buildCarOptionsHtml()}</select>
        <select id="geSpotSelect" aria-label="快速傳送公路與城市">${buildSpotOptionsHtml()}</select>
        <div class="ge-drawer-spec" id="geSpecText"></div>
      </div>
      <div class="ge-top">
        <svg class="ge-rev-track" viewBox="0 0 180 8" preserveAspectRatio="none" aria-label="RPM">
          <path d="M0 4H180" stroke="#36403c" stroke-width="6"/>
          <path id="geRpmArc" d="M0 4H180" pathLength="84" stroke="#66daf3" stroke-width="6" stroke-dasharray="84" stroke-dashoffset="84"/>
        </svg>
        <div class="ge-telem">
          <div class="ge-arc-wrap" id="geArcWrap" title="RPM & Gear">

            <span class="ge-gear" id="geGear">1</span>
          </div>
          <div class="ge-speed-block">
            <span class="ge-speed" id="geSpeed">0</span><span class="ge-unit" id="geUnit">km/h</span>
          </div>
          <div class="ge-g-cluster" id="geGMeterWrap">
            <div class="ge-gmeter" id="geGMeter" title="Live Lat/Lon G-Force"><span class="ge-gdot" id="geGDot"></span></div>
            <span class="ge-gval" id="geGVal">0.0G</span>
          </div>
        </div>
        <div class="ge-controls">
          <button type="button" id="gePickerToggle">車庫與路線</button>
          <button type="button" id="geCamToggle">視角</button>
          <button type="button" id="geAtmoToggle" title="切換台灣光影氛圍（太麻里日出／武嶺黃昏／星空雲海／九份雨夜）">🌅 光影</button>
          <button type="button" id="gePureRoamToggle" title="純淨漫遊模式（隱藏介面，快捷鍵 V）">🎬 純淨漫遊</button>
        </div>
      </div>
    `;
    document.body.appendChild(hudEl);

    touchPadEl = document.createElement('div');
    touchPadEl.id = 'geTouchPad';
    touchPadEl.hidden = true;
    touchPadEl.innerHTML = `
      <div class="ge-touch-left">
        <button type="button" data-ge-hold="left" aria-label="向左轉">◀</button>
        <button type="button" data-ge-hold="right" aria-label="向右轉">▶</button>
      </div>
      <div class="ge-touch-right">
        <button type="button" data-ge-hold="brake">煞車</button>
        <button type="button" data-ge-hold="back">倒車</button>
        <button type="button" data-ge-hold="fwd">油門</button>
      </div>
    `;
    document.body.appendChild(touchPadEl);

    hudEl.querySelector('#geCarSelect').addEventListener('change', (e) => { swapCarModel(e.target.value); hudEl.classList.remove('ge-pickers-open'); });
    hudEl.querySelector('#geSpotSelect').addEventListener('change', (e) => { teleportToSpot(e.target.value); hudEl.classList.remove('ge-pickers-open'); });
    hudEl.querySelector('#gePickerToggle').addEventListener('click', () => hudEl.classList.toggle('ge-pickers-open'));
    hudEl.querySelector('#geAtmoToggle')?.addEventListener('click', () => {
      const next = window.SkyboundRoadUnfolds?.cycleAtmospherePreset?.();
      const btn = hudEl.querySelector('#geAtmoToggle');
      if (btn && next) btn.textContent = `${next.icon} ${next.label}`;
    });
    hudEl.querySelector('#gePureRoamToggle')?.addEventListener('click', () => {
      window.SkyboundRoadUnfolds?.togglePureRoam?.();
    });
    hudEl.querySelector('#geCamToggle').addEventListener('click', () => {
      if (mode === 'drive') {
        car.camView = (car.camView + 1) % 3;
        const camLabels = ['低角', '經典', '車頭'];
        const btn = hudEl.querySelector('#geCamToggle');
        if (btn) btn.textContent = camLabels[car.camView] || '視角';
      } else if (mode === 'walk') {
        walker.thirdPerson = !walker.thirdPerson;
        if (walkerMesh) walkerMesh.visible = walker.thirdPerson;
      }
    });

    touchPadEl.querySelectorAll('[data-ge-hold]').forEach((btn) => {
      const k = btn.dataset.geHold;
      const set = (v) => (e) => { e.preventDefault(); input[k] = v; };
      btn.addEventListener('pointerdown', set(true));
      btn.addEventListener('pointerup', set(false));
      btn.addEventListener('pointerleave', set(false));
      btn.addEventListener('pointercancel', set(false));
    });

    // Keyboard & pointer look handlers when in drive/walk mode
    window.addEventListener('keydown', (e) => {
      if (mode === 'flight') return;
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (mode === 'drive') window.SkyboundVehicleAudio?.unlockAudio?.();
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') { input.fwd = true; e.preventDefault(); }
      else if (code === 'KeyS' || code === 'ArrowDown') { input.back = true; e.preventDefault(); }
      else if (code === 'KeyA' || code === 'ArrowLeft') { input.left = true; e.preventDefault(); }
      else if (code === 'KeyD' || code === 'ArrowRight') { input.right = true; e.preventDefault(); }
      else if (code === 'Space') { input.brake = true; e.preventDefault(); }
      else if (code === 'ShiftLeft' || code === 'ShiftRight') input.boost = true;
      else if (code === 'KeyC') {
        if (mode === 'drive') {
          car.camView = (car.camView + 1) % 4;
          const camLabels = ['低角追尾', '標準追尾', '引擎蓋', '前保桿'];
          const btn = hudEl?.querySelector('#geCamToggle');
          if (btn) btn.textContent = camLabels[car.camView] || '視角';
        } else { walker.thirdPerson = !walker.thirdPerson; if (walkerMesh) walkerMesh.visible = walker.thirdPerson; }
      } else if (code === 'KeyR' && mode === 'drive') {
        // 1-key camera recenter
        car.camYawOffset = 0;
        car.camPitchOffset = 0;
      } else if (code === 'KeyP' && mode === 'drive') {
        const mpActive = Boolean(window.SkyboundMultiplayer?.isConnected?.());
        if (mpActive) {
          car.roadLabel = '多人連線中無法暫停物理時間';
          updateHudDom();
        } else {
          drivePaused = !drivePaused;
          if (drivePaused) resetAllInputs();
        }
      } else if (code === 'KeyE') {
        if (window.SkyboundInteractiveLandmarks?.triggerInteract?.()) {
          e.preventDefault();
        }
      } else if (code === 'KeyH' && mode === 'drive') {
        car.headlights = !car.headlights;
        if (carMesh?.userData?.beam) carMesh.userData.beam.visible = car.headlights;
      }
    });
    window.addEventListener('keyup', (e) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') input.fwd = false;
      else if (code === 'KeyS' || code === 'ArrowDown') input.back = false;
      else if (code === 'KeyA' || code === 'ArrowLeft') input.left = false;
      else if (code === 'KeyD' || code === 'ArrowRight') input.right = false;
      else if (code === 'Space') input.brake = false;
      else if (code === 'ShiftLeft' || code === 'ShiftRight') input.boost = false;
    });
    window?.addEventListener?.('blur', resetAllInputs);
    document?.addEventListener?.('visibilitychange', () => {
      if (document.hidden) resetAllInputs();
    });
    window.addEventListener('pointerdown', (e) => {
      if (mode === 'flight') return;
      if (mode === 'drive') window.SkyboundVehicleAudio?.unlockAudio?.();
      if (e.target.closest('#geHud,#geModeBar,#geTouchPad,header')) return;
      if (hudEl?.classList.contains('ge-pickers-open')) hudEl.classList.remove('ge-pickers-open');
      input.dragLook = true;
      input.lastPointerX = e.clientX;
      input.lastPointerY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!input.dragLook || mode === 'flight') return;
      const dx = e.clientX - input.lastPointerX;
      const dy = e.clientY - input.lastPointerY;
      input.lastPointerX = e.clientX;
      input.lastPointerY = e.clientY;
      if (mode === 'walk') {
        walker.yaw -= dx * 0.0045;
        walker.pitch = Math.max(-1.15, Math.min(1.15, walker.pitch - dy * 0.0045));
      } else {
        input.orbitYaw -= dx * 0.005;
        input.orbitPitch = Math.max(0.04, Math.min(0.85, input.orbitPitch + dy * 0.004));
      }
    });
    window.addEventListener('pointerup', () => { input.dragLook = false; });
  }

  function setRoadNameText(text) {
    const val = text || '';
    if (lastHudSnapshot.road === val && !forceHudRefresh) return;
    lastHudSnapshot.road = val;
    const roadEl = roadPillEl?.querySelector('#geRoadName') || document.getElementById('geRoadName');
    if (roadEl) roadEl.textContent = val;
  }

  function updateHudDom() {
    if (!modeBarEl || !hudEl) return;
    modeBarEl.querySelectorAll('[data-ge-mode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.geMode === mode);
    });
    const isFlight = mode === 'flight';
    hudEl.hidden = isFlight;
    if (roadPillEl) roadPillEl.hidden = isFlight;
    if (touchPadEl) touchPadEl.hidden = isFlight;
    if (isFlight) {
      hudEl.classList.remove('ge-pickers-open');
      return;
    }
    const isDrive = mode === 'drive';
    const spec = getCarSpec(carId);
    const carSel = hudEl.querySelector('#geCarSelect');
    if (carSel) carSel.hidden = !isDrive;
    const gearEl = hudEl.querySelector('#geGear');
    if (gearEl) gearEl.hidden = !isDrive;
    const arcWrap = hudEl.querySelector('#geArcWrap');
    if (arcWrap) arcWrap.hidden = !isDrive;
    const gWrap = hudEl.querySelector('#geGMeterWrap');
    if (gWrap) gWrap.hidden = !isDrive;
    const unitEl = hudEl.querySelector('#geUnit');
    if (unitEl) unitEl.textContent = isDrive ? 'km/h' : 'm/s';
    const specEl = hudEl.querySelector('#geSpecText');
    if (specEl) {
      specEl.textContent = isDrive
        ? `${spec.name} · ${spec.hp} hp · 0-100 ${spec.zeroTo100}s · 極速 ${spec.topSpeed} km/h · ${spec.drive}`
        : '🚶 步行探索模式 · 走進航廈大廳或台灣實景地標（按 E 導覽）';
    }
    forceHudRefresh = true;
    setRoadNameText(car.roadLabel || '');
    updateTerminalBtnVisibility();
  }

  // Continuous separating-axis test for two oriented XZ footprints moving during one frame.
  function sweepVehicle(body, dx, dz, other, otherDx = 0, otherDz = 0) {
    const axes = [body, { fx: body.fz, fz: -body.fx }, other, { fx: other.fz, fz: -other.fx }];
    let entry = -Infinity, exit = 1;
    let normal = null, overlapAxis = null;
    let leastOverlap = Infinity;
    for (const { fx, fz } of axes) {
      const extent = Math.abs(fx * body.fx + fz * body.fz) * body.halfLength +
        Math.abs(fx * body.fz - fz * body.fx) * body.halfWidth +
        Math.abs(fx * other.fx + fz * other.fz) * other.halfLength +
        Math.abs(fx * other.fz - fz * other.fx) * other.halfWidth;
      const offset = (body.x - other.x) * fx + (body.z - other.z) * fz;
      const delta = (dx - otherDx) * fx + (dz - otherDz) * fz;
      const overlap = extent - Math.abs(offset);
      if (overlap < leastOverlap) {
        leastOverlap = overlap;
        overlapAxis = { nx: fx * Math.sign(offset), nz: fz * Math.sign(offset), separating: offset * delta >= 0 };
      }
      if (Math.abs(delta) < 1e-7) {
        if (overlap < 0) return null;
        continue;
      }
      const near = (-Math.sign(delta) * extent - offset) / delta;
      const far = (Math.sign(delta) * extent - offset) / delta;
      if (near > entry) {
        entry = near;
        normal = { nx: -Math.sign(delta) * fx, nz: -Math.sign(delta) * fz };
      }
      exit = Math.min(exit, far);
      if (entry > exit) return null;
    }
    if (entry >= 0 && exit >= entry && normal) return { t: entry, ...normal };
    if (leastOverlap >= 0 && !overlapAxis.separating) return { t: 0, ...overlapAxis };
    return null;
  }

  function moveCarOnRoad(spec, dx, dz, surf, dt) {
    const next = getSurfaceInfo(car.x + dx, car.z + dz);
    const freeway = window.SkyboundTaiwanN1Freeway;
    const body = {
      x: car.x, z: car.z,
      fx: -Math.sin(car.heading), fz: -Math.cos(car.heading),
      halfLength: spec.length * 0.5, halfWidth: spec.width * 0.5,
    };
    let impact = null;
    const surfaces = surf.seg === next.seg ? [surf] : [surf, next];
    for (const road of surfaces) {
      if (!road.seg || Math.abs(road.deckY - surf.deckY) > 1.4) continue;
      const network = road.isN1 ? freeway : window.SkyboundTaiwanRoads;
      for (const { a, b, offset, halfWidth } of network?.getRoadBarriers?.(road.seg) || []) {
        const ax = a.x + a.rx * offset, az = a.z + a.rz * offset;
        const bx = b.x + b.rx * offset, bz = b.z + b.rz * offset;
        const length = Math.hypot(bx - ax, bz - az);
        if (length < 0.05) continue;
        const rail = { x: (ax + bx) * 0.5, z: (az + bz) * 0.5, fx: (bx - ax) / length,
          fz: (bz - az) / length, halfLength: length * 0.5, halfWidth };
        const hit = sweepVehicle(body, dx, dz, rail);
        if (hit && (!impact || hit.t < impact.t)) impact = { ...hit, rail: true };
      }
    }

    for (const other of freeway?.getNearbyTraffic?.(car.x, surf.deckY, car.z, 12 + body.halfLength + Math.hypot(dx, dz)) || []) {
      const { position, rotation } = other.mesh;
      const fx = -Math.sin(rotation.y), fz = -Math.cos(rotation.y);
      const traffic = { x: position.x, z: position.z, fx, fz, halfLength: other.length * 0.5, halfWidth: other.width * 0.5 };
      const otherDx = fx * other.currentSpeed * dt, otherDz = fz * other.currentSpeed * dt;
      const hit = sweepVehicle(body, dx, dz, traffic, otherDx, otherDz);
      if (hit && (!impact || hit.t < impact.t)) impact = { ...hit, otherDx, otherDz };
    }

    const collision=window.BuildingCollision;
    if(collision?.sweep && Number.isFinite(surf.deckY)){
      const r=body.halfWidth;
      const reach=Math.max(0,body.halfLength-r);
      const count=Math.max(1,Math.ceil(2*reach/Math.max(.3,r)));
      for(let i=0;i<=count;i++){
        const along=reach*(2*i/count-1);
        const x=car.x+along*body.fx, z=car.z+along*body.fz;
        const hit=collision.sweep(x,surf.deckY+r,z,dx,0,dz,r);
        if(!hit || (impact && impact.t<=hit.t))continue;
        // Permit backing away if a building streamed in over the vehicle.
        if(hit.t===0 && !collision.test(x+dx,surf.deckY+r,z+dz,r))continue;
        const travel=Math.max(0,hit.t-r/Math.max(.01,Math.hypot(dx,dz)));
        car.x+=dx*travel;car.z+=dz*travel;car.speed=0;
        return getSurfaceInfo(car.x,car.z);
      }
    }
    if (!impact) {
      car.x += dx;
      car.z += dz;
      return next;
    }

    const { nx, nz, rail, otherDx = 0, otherDz = 0 } = impact;
    const closing = Math.max(0, -((dx - otherDx) * nx + (dz - otherDz) * nz));
    const travel = Math.max(0, impact.t - 0.015 / Math.max(0.05, Math.hypot(dx, dz)));
    car.x += dx * travel;
    car.z += dz * travel;
    if (rail) {
      const slide = (1 - travel) * 0.8;
      car.x += (dx + nx * closing) * slide;
      car.z += (dz + nz * closing) * slide;
    }
    const lostSpeed = Math.min(Math.abs(car.speed), closing / dt * (rail ? 1.05 : 1.4));
    car.speed -= Math.sign(car.speed) * lostSpeed;
    return getSurfaceInfo(car.x, car.z);
  }

  function updateCarPhysics(dt) {
    const spec = getCarSpec(carId);
    const maxV = spec.topSpeed / 3.6;
    // Calibrate launch acceleration to authentic 0-100 km/h (27.78 m/s)
    const launchAccel = Math.min(14.5, (27.78 / spec.zeroTo100) * 1.12);
    const powerW = spec.hp * 745.7;
    const speedAbs = Math.abs(car.speed);
    const fx = -Math.sin(car.heading), fz = -Math.cos(car.heading);

    // Query road/terrain surface before acceleration & grip calculation (5-point 4-wheel envelope)
    const surf = getSurfaceInfo(car.x, car.z);
    const gCenter = surf.deckY;
    const halfWB = (spec.wheelbase || spec.length * 0.60) * 0.5;
    const halfTR = spec.width * 0.44;
    const gFrontL = getSurfaceY(car.x + fx * halfWB + fz * halfTR, car.z + fz * halfWB - fx * halfTR);
    const gFrontR = getSurfaceY(car.x + fx * halfWB - fz * halfTR, car.z + fz * halfWB + fx * halfTR);
    const gRearL = getSurfaceY(car.x - fx * halfWB + fz * halfTR, car.z - fz * halfWB - fx * halfTR);
    const gRearR = getSurfaceY(car.x - fx * halfWB - fz * halfTR, car.z - fz * halfWB + fx * halfTR);
    const gFront = (gFrontL + gFrontR) * 0.5;
    const gRear = (gRearL + gRearR) * 0.5;
    const gRight = (gFrontR + gRearR) * 0.5;
    const slopeAngle = Math.atan2(gFront - gRear, Math.max(1.5, halfWB * 2));
    const sinSlope = Math.sin(slopeAngle);

    // Surface-dependent grip (asphalt 1.0, mountain_pass 0.92, gravel_offroad 0.78, open offroad 0.65 — boosted for 4x4s)
    let surfGripMul = surf.gripMul;
    if (spec.offroad) {
      if (surf.surfaceType === 'gravel_offroad') surfGripMul = Math.min(1.12, surfGripMul + 0.26);
      else if (surf.surfaceType === 'offroad') surfGripMul = Math.min(1.04, surfGripMul + 0.30);
      else if (surf.surfaceType === 'mountain_pass') surfGripMul = 1.0;
    }
    const effectiveGrip = spec.grip * surfGripMul;
    const isUnpaved = surf.surfaceType === 'gravel_offroad' || surf.surfaceType === 'offroad';

    // 4x4 Low-Range hill-climb torque boost on steep Central Mountain Range slopes (climbs 35°+ peaks smoothly)
    const offroad4L = Boolean(spec.offroad && (sinSlope > 0.04 || isUnpaved));
    const lowRangeMul = offroad4L ? (1.0 + Math.min(2.8, Math.max(0.35, sinSlope * 4.5))) : 1.0;

    // Progressive pedal + Gamepad polling + Brake-to-zero before engaging Reverse (R)
    const gp = pollGamepad();
    const rawThrottle = Math.max(input.fwd ? 1 : 0, gp.throttle);
    const rawBrakeOrRev = Math.max(input.back ? 1 : 0, gp.brake);
    const rawHandbrake = input.brake ? 1 : 0;
    pedalState.throttle += (rawThrottle - pedalState.throttle) * Math.min(1, dt * 8.5);
    pedalState.brake += (Math.max(rawBrakeOrRev, rawHandbrake) - pedalState.brake) * Math.min(1, dt * 11.0);

    let accel = 0;
    let isBraking = false;
    if (pedalState.throttle > 0.02 && !rawHandbrake) {
      car.reverseEngaged = false;
      car.reverseHoldS = 0;
      const powerAccel = (powerW * lowRangeMul) / (spec.mass * Math.max(6.5, speedAbs));
      const accelCap = Math.min(15.5, launchAccel * lowRangeMul);
      let tcsScale = 1.0;
      if (drivingAssists.tcs && isUnpaved && !spec.offroad) tcsScale = 0.86;
      accel = Math.min(accelCap, powerAccel) * Math.min(1.15, surfGripMul) * pedalState.throttle * tcsScale;
      if (input.boost) accel *= 1.12;
    } else if (rawBrakeOrRev > 0.02 && !rawHandbrake) {
      if (car.speed > 0.35) {
        // Must brake to zero before engaging R reverse
        isBraking = true;
        car.reverseEngaged = false;
        car.reverseHoldS = 0;
        const decel = 9.81 * effectiveGrip * Math.max(0.35, pedalState.brake);
        if (car.speed <= decel * dt) car.speed = 0;
        else car.speed -= decel * dt;
      } else {
        car.reverseHoldS = (car.reverseHoldS || 0) + dt;
        if (car.speed <= 0.05 || car.reverseHoldS >= 0.12 || car.reverseEngaged) {
          car.reverseEngaged = true;
          const revBoost = spec.offroad ? 1.35 : 1.0;
          accel = -6.2 * revBoost * Math.min(1.1, surfGripMul) * rawBrakeOrRev;
        } else {
          car.speed = 0;
          isBraking = true;
        }
      }
    } else {
      car.reverseHoldS = 0;
      if (Math.abs(car.speed) < 0.15) car.reverseEngaged = false;
    }
    if (rawHandbrake) {
      isBraking = true;
      const decel = 9.81 * effectiveGrip;
      if (Math.abs(car.speed) < decel * dt) car.speed = 0;
      else car.speed -= Math.sign(car.speed) * decel * dt;
    }

    // Slope gravity along travel axis (with static hill-hold when stopped on steep slopes)
    const hillHold = Math.abs(car.speed) < 0.08 && (input.brake || (!input.fwd && !input.back && Math.abs(sinSlope) < 0.02));
    const slopeGravity = hillHold ? 0 : 9.81 * sinSlope;

    // Aerodynamic drag + surface rolling resistance
    const dragK = (powerW / (spec.mass * maxV * maxV * maxV)) * 0.92;
    const rollResist = 0.22 + (isUnpaved ? (spec.offroad ? 0.32 : 1.15) : 0);
    const dragDecel = dragK * car.speed * Math.abs(car.speed) + Math.sign(car.speed) * rollResist;
    const offroadTopScale = (isUnpaved && !spec.offroad) ? 0.62 : 1.0;
    // Rolling resistance opposes existing motion and cannot reverse a stopped car.
    const resistedSpeed = Math.sign(car.speed) * Math.max(0, Math.abs(car.speed) - Math.abs(dragDecel) * dt);
    car.speed = resistedSpeed + (accel - slopeGravity) * dt;
    car.speed = Math.max(-16, Math.min(maxV * 1.02 * offroadTopScale, car.speed));
    if (hillHold && !input.fwd && !input.back) car.speed = 0;

    // Realistic Bicycle-Model + Tire Friction-Circle High-Speed Steering
    // Enforces physical lateral G-force ceiling (~0.95G street / ~1.15G 4x4 / ~1.45G GT3/hypercar)
    // so high-speed lane changes & corners feel grounded instead of arcade 20G snapping.
    const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const maxSteer = 0.56 / (1 + Math.pow(speedAbs / 12.5, 1.55));
    const steerRate = targetSteer !== 0 ? (speedAbs > 18 ? 4.2 : 7.2) : 9.8;
    car.steer += (targetSteer * maxSteer - car.steer) * -Math.expm1(-dt * steerRate);

    const turnGrip = Math.min(1.08, 0.45 + 0.55 * surfGripMul);
    const wheelbase = spec.wheelbase || Math.max(2.35, spec.length * 0.62);
    const kinematicTurn = (car.speed / wheelbase) * Math.tan(car.steer) * turnGrip;
    const isTrackCar = spec.style === 'supercar' || spec.style === 'hypercar';
    const maxLatAccel = effectiveGrip * 9.81 * (isTrackCar ? 1.04 : (spec.offroad ? 0.88 : 0.92));
    // Understeer & tire friction-circle ceiling: |v * omega| <= a_lat_max
    const physMaxTurn = maxLatAccel / Math.max(4.5, speedAbs);
    const longitudinalG = isBraking ? 0.88 : Math.min(0.92, Math.abs(accel) / Math.max(1, effectiveGrip * 9.81));
    const brakeUndersteer = Math.sqrt(1 - longitudinalG * longitudinalG);
    const clampedAbsTurn = Math.min(Math.abs(kinematicTurn), physMaxTurn * brakeUndersteer);
    const turnRate = Math.sign(kinematicTurn) * clampedAbsTurn;
    car.heading += turnRate * dt;

    // Cornering tire-scrub drag when pushing near or past the lateral friction limit
    const latDemand = Math.abs(kinematicTurn) * speedAbs;
    const slipRatio = Math.max(0, Math.min(1, (latDemand - maxLatAccel * 0.62) / Math.max(2.5, maxLatAccel)));
    if (slipRatio > 0 && speedAbs > 6) {
      car.speed -= Math.sign(car.speed) * slipRatio * (isUnpaved ? 5.6 : 3.8) * dt;
    }

    // 电影拍摄高速巡航与真实车道居中辅助（使用 segHit.seg 真实中心线与切线，100% 贴合弯道零撞墙）
    if (cinemaState.cruiseSpeedKmh > 0) {
      const targetMs = cinemaState.cruiseSpeedKmh / 3.6;
      car.speed += (targetMs - car.speed) * Math.min(1, dt * 4.5);
      if (cinemaState.laneKeep) {
        const n1Hit = window.SkyboundTaiwanN1Freeway?.findNearestSegment?.(car.x, car.z, 90);
        const twHit = !n1Hit ? window.SkyboundTaiwanRoads?.findNearestScenicSegment?.(car.x, car.z, 90) : null;
        const segHit = n1Hit || twHit;
        if (segHit && segHit.seg) {
          const s = segHit.seg;
          const len = Math.max(0.01, s.len || Math.hypot(s.dx || 0, s.dz || 0));
          const t = Math.max(0, Math.min(1, Number.isFinite(segHit.t) ? segHit.t : 0.5));
          const px = s.ax + s.dx * t;
          const pz = s.az + s.dz * t;
          const rx = s.dz / len;
          const rz = -s.dx / len;
          // 高速双向分隔路走右车道中央，普通山路走道路正中绝不擦护栏
          const laneOff = n1Hit ? 6.4 : (s.divided ? Math.min(4.2, (s.halfW || 8) * 0.36) : 0);
          let segHdg = Math.atan2(-s.dx, -s.dz);
          let hDiff = segHdg - car.heading;
          while (hDiff > Math.PI) hDiff -= Math.PI * 2;
          while (hDiff < -Math.PI) hDiff += Math.PI * 2;
          let dirSign = 1;
          if (Math.abs(hDiff) > Math.PI * 0.5) {
            dirSign = -1;
            segHdg = Math.atan2(s.dx, s.dz);
            hDiff = segHdg - car.heading;
            while (hDiff > Math.PI) hDiff -= Math.PI * 2;
            while (hDiff < -Math.PI) hDiff += Math.PI * 2;
          }
          car.heading += hDiff * Math.min(1, dt * 8.5);
          const targetX = px - rx * laneOff * dirSign;
          const targetZ = pz - rz * laneOff * dirSign;
          const pull = Math.min(0.65, dt * 7.5);
          car.x += (targetX - car.x) * pull;
          car.z += (targetZ - car.z) * pull;
        }
      }
    }

    // Move car in world XZ with subtle slip-angle feel at the limit (heading 0 = -Z forward)
    const slipAngle = Math.max(-0.14, Math.min(0.14, -Math.sign(turnRate) * slipRatio * (isUnpaved ? 0.13 : 0.065)));
    const travelHeading = car.heading + slipAngle;
    const fx2 = -Math.sin(travelHeading), fz2 = -Math.cos(travelHeading);
    const postSurf = moveCarOnRoad(spec, fx2 * car.speed * dt, fz2 * car.speed * dt, surf, dt);
    const postCenter = postSurf.deckY;
    const postFrontL = getSurfaceY(car.x + fx2 * halfWB + fz2 * halfTR, car.z + fz2 * halfWB - fx2 * halfTR);
    const postFrontR = getSurfaceY(car.x + fx2 * halfWB - fz2 * halfTR, car.z + fz2 * halfWB + fx2 * halfTR);
    const postRearL = getSurfaceY(car.x - fx2 * halfWB + fz2 * halfTR, car.z - fz2 * halfWB - fx2 * halfTR);
    const postRearR = getSurfaceY(car.x - fx2 * halfWB - fz2 * halfTR, car.z - fz2 * halfWB + fx2 * halfTR);
    const postFront = (postFrontL + postFrontR) * 0.5;
    const postRight = (postFrontR + postRearR) * 0.5;
    const wheelMaxFloor = Math.max(postCenter, postFrontL, postFrontR, postRearL, postRearR);
    const meshFloorY = sampleRenderedMeshFloorY(car.x, car.z, wheelMaxFloor);
    car.y = Math.max(wheelMaxFloor, meshFloorY) + 0.03;

    const roughAmp = postSurf.surfaceType === 'offroad' ? 0.105
      : postSurf.surfaceType === 'gravel_offroad' ? 0.062
      : postSurf.surfaceType === 'mountain_pass' ? 0.014 : 0.004;
    car.bumpPhase += speedAbs * dt * 2.4;
    const bumpTarget = (roughAmp > 0.01 && speedAbs > 0.8)
      ? (Math.sin(car.bumpPhase * 3.1) * 0.55 + Math.sin(car.bumpPhase * 7.3) * 0.45) * roughAmp * Math.min(1.4, speedAbs / 10)
      : 0;
    const dGround = Math.max(-0.4, Math.min(0.4, postCenter - car.prevGroundY));
    car.prevGroundY = postCenter;
    car.bounceVy -= dGround * 3.2;

    const travel = spec.suspensionTravel || (spec.offroad ? 0.24 : 0.10);
    const springK = spec.offroad ? 72 : 110;
    const damperC = spec.offroad ? 9.5 : 14.0;
    const springForce = -springK * (car.bounceY - bumpTarget) - damperC * car.bounceVy;
    car.bounceVy += springForce * dt;
    car.bounceY = Math.max(-travel, Math.min(travel, car.bounceY + car.bounceVy * dt));

    const bumpRoll = isUnpaved && speedAbs > 1.2 ? Math.sin(car.bumpPhase * 4.7) * roughAmp * 0.35 : 0;
    const latAccelNow = turnRate * car.speed; // m/s^2, bounded to physical tire G
    const rollStiff = isTrackCar ? 0.0038 : (spec.style === 'bus' || spec.style === 'van_4x4' || spec.style === 'suv' || spec.style === 'offroad_suv' ? 0.0072 : 0.0052);
    const maxRollRad = isTrackCar ? 0.055 : 0.11;
    const cornerRoll = Math.max(-maxRollRad, Math.min(maxRollRad, -latAccelNow * rollStiff));
    const targetPitch = Math.atan2(postFront - postCenter, 2.2) + Math.max(-0.045, Math.min(0.045, accel * 0.0022));
    const targetRoll = -Math.atan2(postRight - postCenter, 1.0) + cornerRoll + bumpRoll;
    car.pitch += (targetPitch - car.pitch) * Math.min(1, dt * 10);
    car.roll += (targetRoll - car.roll) * Math.min(1, dt * 9);

    // Gear & RPM calculation + exhaust backfire detection on high-RPM shift / boost
    const prevGear = car.prevGear;
    const kmh = Math.abs(car.speed) * 3.6;
    if (car.speed < -0.3) {
      car.gear = 'R';
      car.rpm = 1200 + kmh * 65;
    } else if (spec.ev) {
      car.gear = 'D';
      car.rpm = 1000 + (kmh / spec.topSpeed) * 7500;
    } else {
      const gears = [0, 58, 102, 148, 198, 255, 320, 460];
      let gNum = 1;
      while (gNum < 7 && kmh > gears[gNum] * (spec.topSpeed / 310)) gNum++;
      car.gear = gNum;
      const gMax = gears[gNum] * (spec.topSpeed / 310);
      const gMin = gears[gNum - 1] * (spec.topSpeed / 310);
      car.rpm = 1100 + Math.max(0, Math.min(1, (kmh - gMin * 0.55) / Math.max(20, gMax - gMin * 0.55))) * 7100;
    }
    if (!spec.ev && typeof car.gear === 'number' && typeof prevGear === 'number' && car.gear !== prevGear && speedAbs > 14) {
      car.backfireTimer = 0.16;
    } else if (!spec.ev && input.boost && input.fwd && car.rpm > 6200 && Math.random() < dt * 5.0) {
      car.backfireTimer = 0.11;
    }
    car.prevGear = car.gear;

    // Smooth live Lat G & Lon G telemetry (in multiples of 9.81 m/s²)
    const rawLonG = ((car.speed - car.prevSpeed) / Math.max(0.008, dt)) / 9.81;
    car.prevSpeed = car.speed;
    const rawLatG = latAccelNow / 9.81;
    car.latG += (Math.max(-2.0, Math.min(2.0, rawLatG)) - car.latG) * Math.min(1, dt * 10);
    car.lonG += (Math.max(-2.0, Math.min(2.0, rawLonG)) - car.lonG) * Math.min(1, dt * 10);

    // Update 3D car mesh + detailed vehicle effects (police strobes, brake glow, rotor heat, suspension bounce)
    car.wheelSpin += (car.speed / (carMesh?.userData?.tyreRadius || 0.35)) * dt;
    if (carMesh) {
      const fallbackBounce = carMesh.userData?.suspensionBody ? 0 : Math.max(0, car.bounceY * 0.45);
      carMesh.position.set(car.x, car.y + fallbackBounce, car.z);
      carMesh.rotation.order = 'YXZ';
      carMesh.rotation.y = car.heading;
      carMesh.rotation.x = car.pitch;
      carMesh.rotation.z = car.roll;
      carMesh.userData.wheelPivots?.forEach((p) => { p.rotation.y = car.steer; });
      carMesh.userData.wheelSpinners?.forEach((s) => { s.rotation.x = -car.wheelSpin; });
      if (window.SkyboundVehicles?.updateVehicleEffects) {
        window.SkyboundVehicles.updateVehicleEffects(carMesh, dt, isBraking, car.speed, car.bounceY);
      } else if (carMesh.userData.tailMat) {
        carMesh.userData.tailMat.emissiveIntensity = isBraking ? 3.8 : 1.4;
      }
    }

    // Update pooled GTA 6 / Forza racing VFX (rear-tire smoke, skidmarks, exhaust backfire flames)
    updateRacingVfx(dt, spec, postCenter, slipRatio, isBraking, speedAbs, isUnpaved, fx2, fz2);

    // Stream Taiwan roads, mountain scenery, live AI traffic & off-road dust/gravel VFX
    refreshLocalHighwayDeck(car.x, car.z);
    window.SkyboundTaiwanN1Freeway?.updateTraffic?.(dt, car.x, car.z, {
      y: car.y, heading: car.heading, speed: car.speed, length: spec.length, width: spec.width,
    });
    window.SkyboundTaiwanScenic?.updateEffects?.(dt, {
      x: car.x,
      y: car.y,
      z: car.z,
      heading: car.heading,
      speed: car.speed,
      onDirt: postSurf.surfaceType === 'gravel_offroad' || postSurf.surfaceType === 'offroad',
      surfaceType: postSurf.surfaceType,
    });
    car.roadLabel = formatRoadBadge(postSurf, postCenter, spec);
    ctx.syncExplorerFocus?.(car.x, car.y, car.z);
    window.SkyboundInteractiveLandmarks?.updateInteractionUI?.(car.x, car.y, car.z, teleportWalkerToLandmarkStop);

    // GTA 6 / Forza Horizon Dynamic Racing Camera (Speed-reactive FOV 58° -> 74°, lateral lag, apex look-ahead, subtle vibration)
    const cam = ctx.camera;
    const speedNorm = Math.max(0, Math.min(1, kmh / 280));
    const targetFov = 58 + speedNorm * 16 + (input.boost && input.fwd ? 2.2 : 0);
    if (cam && Number.isFinite(cam.fov)) {
      const nextFov = cam.fov + (targetFov - cam.fov) * Math.min(1, dt * 6.5);
      if (Math.abs(nextFov - cam.fov) > 0.04) {
        cam.fov = nextFov;
        cam.updateProjectionMatrix?.();
      }
    }
    // Subtle high-speed asphalt vibration above 130 km/h
    car.camVibePhase += dt * (28 + speedNorm * 34);
    const vibeAmp = kmh > 130 ? Math.min(0.022, ((kmh - 130) / 180) * 0.018) : 0;
    const vibeY = Math.sin(car.camVibePhase) * vibeAmp;
    const vibeX = Math.cos(car.camVibePhase * 1.37) * vibeAmp * 0.6;

    // Cornering lateral lag yaw (smoothly trails car heading in turns so side profile shines)
    const targetLagYaw = Math.max(-0.22, Math.min(0.22, -car.latG * 0.095));
    car.camLagYaw += (targetLagYaw - car.camLagYaw) * Math.min(1, dt * 5.2);

    if (cinemaState.mode !== 'off') {
      // 电影导演多机位外部运镜（front34 / low_wheel / orbit_drive / flyby）
      cinemaState.t += dt;
      const rxCam = Math.cos(car.heading), rzCam = -Math.sin(car.heading);
      const s = cinemaState.sideSign || 1;
      if (cinemaState.mode === 'front34' || cinemaState.mode === 'front_quarter') {
        // 车头 45° 低机位逆向跟拍，背景高速倒退
        const sway = Math.sin(cinemaState.t * 0.85) * 0.55;
        const fwdD = 5.45;
        const sideD = (2.65 + sway) * s;
        const cx = car.x + fx2 * fwdD + rxCam * sideD;
        const cz = car.z + fz2 * fwdD + rzCam * sideD;
        const gY = Math.max(car.y, ctx.renderedGround(cx, cz));
        cam.position.set(cx, gY + 1.12 + vibeY, cz);
        cam.lookAt(car.x - fx2 * 0.6, car.y + 0.68, car.z - fz2 * 0.6);
      } else if (cinemaState.mode === 'aerial_chase') {
        // 路境高角斜俯航拍追尾（適合山脈髮夾彎、海岸懸崖與跨海大橋）
        const backD = 19.5;
        const sideD = 6.2 * s;
        const cx = car.x - fx2 * backD + rxCam * sideD;
        const cz = car.z - fz2 * backD + rzCam * sideD;
        const gY = Math.max(car.y, ctx.renderedGround(cx, cz));
        cam.position.set(cx, Math.max(car.y + 11.8, gY + 8.5), cz);
        cam.lookAt(car.x + fx2 * 9.0, car.y + 1.2, car.z + fz2 * 9.0);
      } else if (cinemaState.mode === 'low_wheel') {
        // 贴地轮拱侧面超低机位，拉满贴地速度感
        const fwdD = 1.9 + Math.sin(cinemaState.t * 0.9) * 0.8;
        const sideD = 2.55 * s;
        const cx = car.x + fx2 * fwdD + rxCam * sideD;
        const cz = car.z + fz2 * fwdD + rzCam * sideD;
        const gY = Math.max(car.y, ctx.renderedGround(cx, cz));
        cam.position.set(cx, gY + 0.68 + vibeY * 1.4, cz);
        cam.lookAt(car.x - fx2 * 1.1, car.y + 0.52, car.z - fz2 * 1.1);
      } else if (cinemaState.mode === 'orbit_drive') {
        // 电影动态环绕大景跟拍（从斜前平滑绕至斜后高广角）
        const ang = -0.85 * s + cinemaState.t * 0.42 * s;
        const dist = 6.8 + Math.sin(cinemaState.t * 0.6) * 0.8;
        const orbitYaw = car.heading + Math.PI + ang;
        const ox = -Math.sin(orbitYaw), oz = -Math.cos(orbitYaw);
        const cx = car.x - ox * dist;
        const cz = car.z - oz * dist;
        const gY = Math.max(car.y, ctx.renderedGround(cx, cz));
        const h = 1.65 + Math.min(1.6, cinemaState.t * 0.25);
        cam.position.set(cx, Math.max(car.y + h, gY + 1.1), cz);
        cam.lookAt(car.x + fx2 * 1.6, car.y + 0.72, car.z + fz2 * 1.6);
      } else if (cinemaState.mode === 'flyby') {
        // 路边固定低机位高速呼啸而过 + 摇拍追踪
        if (!cinemaState.flybyPos) {
          const lead = Math.max(26, Math.min(62, speedAbs * 1.15));
          const fxPos = car.x + fx2 * lead + rxCam * (3.6 * s);
          const fzPos = car.z + fz2 * lead + rzCam * (3.6 * s);
          const fgY = Math.max(car.y, ctx.renderedGround(fxPos, fzPos));
          cinemaState.flybyPos = { x: fxPos, y: fgY + 1.18, z: fzPos };
        }
        cam.position.set(cinemaState.flybyPos.x, cinemaState.flybyPos.y, cinemaState.flybyPos.z);
        cam.lookAt(car.x, car.y + 0.72, car.z);
      }
    } else if (car.camView === 2) {
      // View 2: Hood / Cockpit racing view
      cam.position.set(car.x + fx2 * 0.35 + vibeX, car.y + spec.height * 0.86 + vibeY, car.z + fz2 * 0.35);
      cam.lookAt(car.x + fx2 * 35, car.y + spec.height * 0.78 + Math.sin(car.pitch) * 35, car.z + fz2 * 35);
    } else if (car.camView === 3) {
      // View 3: Low front bumper road-level speed view
      cam.position.set(car.x + fx2 * (spec.length * 0.48) + vibeX, car.y + 0.62 + vibeY, car.z + fz2 * (spec.length * 0.48));
      cam.lookAt(car.x + fx2 * 40, car.y + 0.58 + Math.sin(car.pitch) * 40, car.z + fz2 * 40);
    } else {
      // View 0 = Balanced Hero Chase (full car + all 4 tires on road visible), View 1 = Wide Classic Chase
      const isLowChase = car.camView === 0;
      if (!input.dragLook) input.orbitYaw *= Math.exp(-dt * 4.5);
      const camYaw = car.heading + input.orbitYaw + car.camLagYaw;
      const cfx = -Math.sin(camYaw), cfz = -Math.cos(camYaw);
      const baseDist = (spec.style === 'bus' ? 13.4 : (isLowChase ? 7.4 : 9.4)) + Math.min(isLowChase ? 1.8 : 2.4, speedAbs * 0.032);
      const backGroundY = ctx.renderedGround(car.x - cfx * baseDist, car.z - cfz * baseDist);
      const dist = backGroundY > car.y + 2.8 ? baseDist * 0.78 : baseDist;
      const nearBackGroundY = dist === baseDist ? backGroundY : ctx.renderedGround(car.x - cfx * dist, car.z - cfz * dist);
      const baseHeight = spec.style === 'bus' ? 3.8 : (isLowChase ? 2.15 : 2.75);
      const idealCamY = car.y + baseHeight + Math.sin(input.orbitPitch) * dist * (isLowChase ? 0.38 : 0.52);
      const camY = Math.min(car.y + 5.2, Math.max(nearBackGroundY + 1.15, idealCamY)) + vibeY;
      // Apex look-ahead into the corner
      const rxCam = Math.cos(car.heading), rzCam = -Math.sin(car.heading);
      const apexShift = -car.latG * (isLowChase ? 0.85 : 0.55);
      cam.position.set(car.x - cfx * dist + vibeX, camY, car.z - cfz * dist);
      cam.lookAt(car.x + fx2 * 5.6 + rxCam * apexShift, car.y + (isLowChase ? 0.88 : 0.72), car.z + fz2 * 5.6 + rzCam * apexShift);
    }

    // Update real multi-cylinder Web Audio engine sound (RPM, gear-shift pop/BOV, tire squeal)
    window.SkyboundVehicleAudio?.update?.({
      spec,
      rpm: car.rpm,
      speedKmh: kmh,
      throttle: input.fwd ? 1 : (input.back ? 0.55 : 0),
      braking: isBraking,
      gear: car.gear,
      slipRatio,
      boost: Boolean(input.boost)
    });

    // Update HUD numbers + Forza SVG RPM Arc & G-Force Meter throttled to ~15 Hz (>= 65ms)
    const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (hudEl && (forceHudRefresh || (nowMs - lastHudUpdateMs) >= 65)) {
      lastHudUpdateMs = nowMs;
      const rpmPct = Math.max(0, Math.min(1, car.rpm / 8500));
      const spdStr = String(Math.round(kmh));
      if (lastHudSnapshot.speed !== spdStr || forceHudRefresh) {
        lastHudSnapshot.speed = spdStr;
        const spdEl = hudEl.querySelector('#geSpeed');
        if (spdEl) spdEl.textContent = spdStr;
      }
      const gearStr = String(car.gear);
      if (lastHudSnapshot.gear !== gearStr || forceHudRefresh) {
        lastHudSnapshot.gear = gearStr;
        const gearEl = hudEl.querySelector('#geGear');
        if (gearEl) gearEl.textContent = gearStr;
      }
      setRoadNameText(car.roadLabel || '');
      const rpmArc = hudEl.querySelector('#geRpmArc');
      if (rpmArc) {
        const dashOffset = (84 * (1 - rpmPct)).toFixed(1);
        if (lastHudSnapshot.rpmOffset !== dashOffset || forceHudRefresh) {
          lastHudSnapshot.rpmOffset = dashOffset;
          rpmArc.setAttribute?.('stroke-dashoffset', dashOffset);
        }
        const arcColor = rpmPct > 0.84 ? '#ef4444' : (rpmPct > 0.65 ? '#facc15' : '#66daf3');
        if (lastHudSnapshot.rpmColor !== arcColor || forceHudRefresh) {
          lastHudSnapshot.rpmColor = arcColor;
          rpmArc.setAttribute?.('stroke', arcColor);
        }
      }
      const gDot = hudEl.querySelector('#geGDot');
      if (gDot && gDot.style) {
        const gx = Math.max(-9, Math.min(9, -car.latG * 6.5));
        const gy = Math.max(-9, Math.min(9, -car.lonG * 6.5));
        gDot.style.transform = `translate(calc(-50% + ${gx.toFixed(1)}px), calc(-50% + ${gy.toFixed(1)}px))`;
        const totalG = Math.hypot(car.latG, car.lonG);
        gDot.style.background = totalG > 1.05 ? '#f97316' : '#38bdf8';
        const gStr = `${totalG.toFixed(1)}G`;
        if (lastHudSnapshot.gVal !== gStr || forceHudRefresh) {
          lastHudSnapshot.gVal = gStr;
          const gValEl = hudEl.querySelector('#geGVal');
          if (gValEl) gValEl.textContent = gStr;
        }
      }
      updateTerminalBtnVisibility(car.x, car.z);
      forceHudRefresh = false;
    }
  }

  function teleportWalkerToLandmarkStop(a, b, c, d) {
    if (!ctx) return;
    let tx, ty, tz, tyaw;
    if (a && typeof a === 'object') {
      tx = Number(a.x); ty = Number(a.y); tz = Number(a.z);
      tyaw = Number.isFinite(a.yaw) ? a.yaw : (Number.isFinite(a.heading) ? a.heading : walker.yaw);
    } else {
      tx = Number(a); ty = Number(b); tz = Number(c);
      tyaw = Number.isFinite(d) ? d : walker.yaw;
    }
    if (!Number.isFinite(tx) || !Number.isFinite(tz)) return;
    if (mode !== 'walk') setMode('walk');
    walker.x = tx;
    walker.z = tz;
    refreshLocalHighwayDeck(walker.x, walker.z);
    const floorY = getWalkFloorY(tx, tz);
    walker.y = Number.isFinite(ty) ? Math.max(ty, floorY) : floorY;
    walker.yaw = tyaw;
    walker.vy = 0;
    walker.onGround = true;
    ctx.syncExplorerFocus?.(walker.x, walker.y, walker.z);
    updateHudDom();
  }

  function updateWalkPhysics(dt) {
    const turnSpeed = 2.0;
    if (input.left) walker.yaw += turnSpeed * dt;
    if (input.right) walker.yaw -= turnSpeed * dt;

    const moveSpeed = input.boost ? 6.2 : 2.1;
    const fx = -Math.sin(walker.yaw), fz = -Math.cos(walker.yaw);
    let moving = 0;
    if (input.fwd && !input.brake) { walker.x += fx * moveSpeed * dt; walker.z += fz * moveSpeed * dt; moving = 1; }
    if (input.back) { walker.x -= fx * moveSpeed * 0.7 * dt; walker.z -= fz * moveSpeed * 0.7 * dt; moving = 1; }

    // Floor height: check 1:1 interactive landmark steps/floors, then airport interior floor, then road/terrain surface
    const groundY = getWalkFloorY(walker.x, walker.z);
    const wasOnGround = walker.onGround;

    if (input.brake && walker.onGround) {
      walker.vy = 4.6;
      walker.onGround = false;
    }
    walker.vy -= 12.0 * dt;
    walker.y += walker.vy * dt;
    if (walker.y <= groundY) {
      walker.y = groundY;
      walker.vy = 0;
      walker.onGround = true;
    } else if (wasOnGround && walker.vy <= 0 && (walker.y - groundY) <= 0.65) {
      // Smoothly follow descending landmark staircases without bouncing
      walker.y = groundY;
      walker.vy = 0;
      walker.onGround = true;
    }

    if (moving && walker.onGround) walker.bobPhase += dt * (input.boost ? 12 : 7.5);
    const bob = moving && walker.onGround ? Math.sin(walker.bobPhase) * 0.055 : 0;

    if (walkerMesh) {
      walkerMesh.position.set(walker.x, walker.y, walker.z);
      walkerMesh.rotation.y = walker.yaw;
      if (walkerMesh.userData.legL) {
        const swing = moving ? Math.sin(walker.bobPhase) * 0.45 : 0;
        walkerMesh.userData.legL.rotation.x = swing;
        walkerMesh.userData.legR.rotation.x = -swing;
      }
    }

    refreshLocalHighwayDeck(walker.x, walker.z);
    window.SkyboundTaiwanScenic?.updateEffects?.(dt, null);
    ctx.syncExplorerFocus?.(walker.x, walker.y, walker.z);
    window.SkyboundInteractiveLandmarks?.updateInteractionUI?.(walker.x, walker.y, walker.z, teleportWalkerToLandmarkStop);
    const nearLm = window.SkyboundInteractiveLandmarks?.getNearbyLandmark?.(walker.x, walker.z, 180);
    const nearObj = nearLm?.landmark || nearLm;
    if (nearObj && (nearObj.name || nearObj.shortName)) {
      car.roadLabel = `🏛️ ${nearObj.name || nearObj.shortName} · 按 E 開啟導覽`;
    }

    const cam = ctx.camera;
    const eyeY = walker.y + 1.72 + bob;
    if (walker.thirdPerson) {
      cam.position.set(walker.x - fx * 3.8, eyeY + 0.85, walker.z - fz * 3.8);
      cam.lookAt(walker.x + fx * 6, eyeY + Math.sin(walker.pitch) * 6, walker.z + fz * 6);
    } else {
      cam.position.set(walker.x, eyeY, walker.z);
      cam.lookAt(walker.x + fx * 15, eyeY + Math.sin(walker.pitch) * 15, walker.z + fz * 15);
    }

    const walkNowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (hudEl && (forceHudRefresh || (walkNowMs - lastHudUpdateMs) >= 65)) {
      lastHudUpdateMs = walkNowMs;
      const spdStr = (moving ? moveSpeed : 0).toFixed(1);
      if (lastHudSnapshot.speed !== spdStr || forceHudRefresh) {
        lastHudSnapshot.speed = spdStr;
        const spdEl = hudEl.querySelector('#geSpeed');
        if (spdEl) spdEl.textContent = spdStr;
      }
      if (car.roadLabel) setRoadNameText(car.roadLabel);
      forceHudRefresh = false;
    }
  }

  function ensureWorldStarted(onReady, opts) {
    if (typeof window !== 'undefined') window.SkyboundCampaign?.closeHub?.();
    if (typeof document !== 'undefined') {
      const hub = document.getElementById('titleHub');
      if (hub) hub.hidden = true;
      document.body?.classList?.remove('title-hub-open');
      document.body?.classList?.remove('map-entry-mode');
      document.body?.classList?.remove('map-drawer-open');
    }
    if (!ctx?.getFlight?.() || opts?.forceRestart) {
      if (ctx?.startWorld) {
        ctx.startWorld(opts);
      } else if (typeof document !== 'undefined') {
        const startType = document.getElementById('startType');
        if (startType) startType.value = opts?.startType || 'runway';
        document.getElementById('fly')?.click();
      }
    }
    if (ctx?.getFlight?.() || ctx?.startWorld) {
      onReady();
      setVisibleBar(true);
    } else if (typeof setTimeout !== 'undefined') {
      setTimeout(() => {
        onReady();
        setVisibleBar(true);
      }, 60);
    }
  }

  function teleportToCoords(target, roadRadius = 45) {
    pendingRoadSpawn = null;
    if (!ctx || !ctx.lonLatToWorld || !target) return false;
    const lat = Number(target.lat), lon = Number(target.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
    const p = ctx.lonLatToWorld(lon, lat);
    let tx = p.x, tz = p.z;
    let thdg = (Number.isFinite(target.headingDeg) ? target.headingDeg : (Number.isFinite(target.hdg) ? target.hdg : 0)) * Math.PI / 180;

    // Build terrain at full resolution synchronously first so road & ground heights match 1:1
    ctx.syncExplorerFocus?.(tx, 0, tz);
    refreshLocalHighwayDeck(tx, tz);

    // Snap cleanly onto top continuous road deck if within 45m of N1 or scenic highway (unless targeting a landmark plaza)
    const inLandmarkPlaza = Boolean(target.isLandmark || (typeof window !== 'undefined' && window.SkyboundInteractiveLandmarks?.isInsideLandmark?.(tx, tz, 15)));
    const snapped = inLandmarkPlaza ? { x: tx, z: tz, hdg: thdg } : snapSpawnToTopRoadDeck(tx, tz, thdg, false, roadRadius);
    tx = snapped.x;
    tz = snapped.z;
    thdg = snapped.hdg;
    refreshLocalHighwayDeck(tx, tz);

    const postSurf = getSurfaceInfo(tx, tz);
    if (!postSurf.onRoad && !inLandmarkPlaza && mode === 'drive' &&
        window.__SKYBOUND_WORLD_CITY?.inside?.(lat, lon)) {
      pendingRoadSpawn = { target: { ...target }, x: tx, z: tz, remaining: 20, roadRadius };
    }
    car.x = tx;
    car.z = tz;
    car.y = postSurf.deckY + (postSurf.onRoad ? 0.05 : 0.18);
    car.heading = thdg;
    car.speed = 0;
    car.vx = 0;
    car.vz = 0;
    car.steer = 0;
    resetSuspension(postSurf.deckY);

    walker.x = inLandmarkPlaza ? tx : (tx + 3.2);
    walker.z = tz;
    walker.y = getWalkFloorY(walker.x, walker.z);
    walker.yaw = thdg;
    walker.vy = 0;
    walker.onGround = true;

    car.baseSpotLabel = target.label || '開放世界自訂地點';
    car.roadLabel = formatRoadBadge(postSurf, postSurf.deckY, getCarSpec(carId));
    ctx.syncExplorerFocus?.(car.x, postSurf.deckY, car.z);
    updateHudDom();
    return true;
  }

  function launchDirectDrive(targetCarId, targetSpotId) {
    if (!ctx) return false;
    syncExternalCatalogs();
    ensureWorldStarted(() => {
      swapCarModel(targetCarId || carId);
      setMode('drive');
      teleportToSpot(targetSpotId || 'tw_n1_wuyang');
      setVisibleBar(true);
    });
    return true;
  }

  function launchDirectDriveAt(targetCarId, target) {
    if (!ctx) return false;
    syncExternalCatalogs();
    const t = typeof target === 'string' ? { spotId: target } : (target || {});
    ensureWorldStarted(() => {
      swapCarModel(targetCarId || carId);
      setMode('drive');
      if (t.spotId && DRIVE_SPOTS.some((s) => s.id === t.spotId)) {
        teleportToSpot(t.spotId);
      } else if (Number.isFinite(Number(t.lat)) && Number.isFinite(Number(t.lon))) {
        teleportToCoords(t);
      } else {
        teleportToSpot('tw_n1_wuyang');
      }
      setVisibleBar(true);
    }, { airportCode: t.airportCode });
    return true;
  }

  function launchDirectWalk(target) {
    if (!ctx) return false;
    syncExternalCatalogs();
    ensureWorldStarted(() => {
      if (target === 'terminal') {
        enterAirportTerminal();
      } else {
        setMode('walk');
        if (target) {
          teleportToSpot(target);
          walker.y = getWalkFloorY(walker.x, walker.z);
          car.roadLabel = formatRoadBadge(getSurfaceInfo(walker.x, walker.z), walker.y, { offroad: false });
          updateHudDom();
        }
      }
      setVisibleBar(true);
    });
    return true;
  }

  function launchDirectWalkAt(target) {
    if (!ctx) return false;
    syncExternalCatalogs();
    if (target === 'terminal') return launchDirectWalk('terminal');
    const t = typeof target === 'string' ? { spotId: target } : (target || {});
    const wantAirportTerminal = Boolean(t.isAirport || (t.airportCode && !t.spotId));
    ensureWorldStarted(() => {
      if (wantAirportTerminal) {
        enterAirportTerminal();
      } else {
        setMode('walk');
        if (t.spotId && DRIVE_SPOTS.some((s) => s.id === t.spotId)) {
          teleportToSpot(t.spotId);
        } else if (Number.isFinite(Number(t.lat)) && Number.isFinite(Number(t.lon))) {
          teleportToCoords(t);
        }
        walker.y = getWalkFloorY(walker.x, walker.z);
        walker.vy = 0;
        walker.onGround = true;
        car.roadLabel = formatRoadBadge(getSurfaceInfo(walker.x, walker.z), walker.y, { offroad: false });
        updateHudDom();
      }
      setVisibleBar(true);
    }, { airportCode: t.airportCode, forceRestart: Boolean(wantAirportTerminal && t.airportCode) });
    return true;
  }

  function launchDirectFlightAt(aircraftId, target) {
    if (!ctx) return false;
    const t = target || {};
    if (typeof window !== 'undefined') window.SkyboundCampaign?.closeHub?.();
    if (typeof document !== 'undefined') {
      const hub = document.getElementById('titleHub');
      if (hub) hub.hidden = true;
      document.body?.classList?.remove('title-hub-open');
      document.body?.classList?.remove('map-entry-mode');
      document.body?.classList?.remove('map-drawer-open');
    }
    if (mode !== 'flight') setMode('flight');
    if (ctx.startFlightAt) {
      ctx.startFlightAt(aircraftId, t);
    } else if (ctx.startWorld) {
      ctx.startWorld({ aircraftId, airportCode: t.airportCode, startType: t.airportCode ? 'runway' : 'air', forceRestart: true });
    } else if (typeof document !== 'undefined') {
      if (aircraftId && document.getElementById('aircraft')) document.getElementById('aircraft').value = aircraftId;
      if (t.airportCode && document.getElementById('departure')) document.getElementById('departure').value = t.airportCode;
      if (document.getElementById('startType')) document.getElementById('startType').value = t.airportCode ? 'runway' : 'air';
      document.getElementById('fly')?.click();
    }
    setVisibleBar(true);
    return true;
  }

  function init(options) {
    ctx = options;
    if (ctx?.lonLatToWorld && typeof window !== 'undefined') {
      window.SkyboundInteractiveLandmarks?.ensureCoords?.(ctx.lonLatToWorld);
    }
    syncExternalCatalogs();
    createUi();
  }

  function setVisibleBar(show) {
    if (modeBarEl) modeBarEl.hidden = !show;
    if (!show && roadPillEl) roadPillEl.hidden = true;
    if (!show && touchPadEl) touchPadEl.hidden = true;
    if (!show && mode !== 'flight') setMode('flight');
    if (!show && typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('ge-ground-active');
      syncExitButtonLabel(false);
    }
    if (!show) window.SkyboundVehicleAudio?.setActive?.(false);
    else updateTerminalBtnVisibility();
  }

    const FIXED_DT = 1 / 120;
    let physicsAccum = 0;
    let drivePaused = false;
    const pedalState = { throttle: 0, brake: 0 };
    const drivingAssists = { steerAssist: 0.6, tcs: true, cameraShake: 'conservative' };

    function resetAllInputs() {
      input.fwd = false;
      input.back = false;
      input.left = false;
      input.right = false;
      input.brake = false;
      input.boost = false;
      input.dragLook = false;
      pedalState.throttle = 0;
      pedalState.brake = 0;
    }

    function pollGamepad() {
      try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const pad = pads && pads[0];
        if (!pad) return { throttle: 0, brake: 0, steer: 0 };
        const throttle = Math.max(0, Math.min(1, pad.buttons?.[7]?.value || 0));
        const brake = Math.max(0, Math.min(1, pad.buttons?.[6]?.value || 0));
        const rawX = pad.axes?.[0] || 0;
        const steer = Math.abs(rawX) > 0.12 ? -rawX : 0;
        return { throttle, brake, steer };
      } catch (_) {
        return { throttle: 0, brake: 0, steer: 0 };
      }
    }

    function stepBrakeBeforeReverseRule(st, inp, dt) {
      const next = { speed: st.speed || 0, reverseEngaged: Boolean(st.reverseEngaged), reverseHoldS: st.reverseHoldS || 0 };
      if (inp.back && !inp.fwd) {
        if (next.speed > 0.35) {
          next.reverseEngaged = false;
          next.reverseHoldS = 0;
          next.speed = Math.max(0, next.speed - 9.81 * dt);
        } else {
          next.reverseHoldS += dt;
          if (next.reverseHoldS >= 0.18 || next.reverseEngaged) {
            next.reverseEngaged = true;
            next.speed = Math.max(-16, next.speed - 6.2 * dt);
          } else {
            next.speed = 0;
          }
        }
      } else if (inp.fwd) {
        next.reverseEngaged = false;
        next.reverseHoldS = 0;
        next.speed = Math.min(70, next.speed + 8.5 * dt);
      }
      return next;
    }

  function update(dt) {
    if (mode === 'flight' || !ctx) return false;
    if (drivePaused && mode === 'drive') return true;
    const clampedDt = Math.min(0.1, Math.max(0.001, dt || 0.016));
    if (mode === 'drive') {
      if (pendingRoadSpawn) {
        const spawn = pendingRoadSpawn;
        spawn.remaining -= clampedDt;
        if (spawn.remaining <= 0 || input.fwd || input.back || input.left || input.right ||
            Math.hypot(car.x-spawn.x, car.z-spawn.z) > 1) {
          pendingRoadSpawn = null;
        } else if (window.__SKYBOUND_WORLD_CITY?.findLoadedRoad?.(spawn.x, spawn.z, spawn.roadRadius)) {
          teleportToCoords(spawn.target, spawn.roadRadius);
        }
      }
      physicsAccum = Math.min(0.1, physicsAccum + clampedDt);
      let steps = 0;
      while (physicsAccum >= FIXED_DT && steps < 8) {
        updateCarPhysics(FIXED_DT);
        window.SkyboundProvingGround?.update?.(car.x, car.z, FIXED_DT);
        physicsAccum -= FIXED_DT;
        steps++;
      }
    } else if (mode === 'walk') {
      updateWalkPhysics(Math.min(0.05, clampedDt));
    }
    return true;
  }

  return {
    REAL_CARS,
    DRIVE_SPOTS,
    FIXED_DT,
    init,
    setVisibleBar,
    setMode,
    getMode: () => mode,
    swapCarModel,
    teleportToSpot,
    enterAirportTerminal,
    launchDirectDrive,
    launchDirectWalk,
    launchDirectDriveAt,
    launchDirectWalkAt,
    launchDirectFlightAt,
    teleportToCoords,
    getSurfaceInfo,
    resetAllInputs,
    getDrivingAssists: () => ({ ...drivingAssists }),
    setDrivingAssists: (patch) => Object.assign(drivingAssists, patch || {}),
    getInputSnapshot: () => ({ ...input }),
    setCinemaCamera: (cfg = {}) => {
      cinemaState.mode = cfg.mode || 'off';
      cinemaState.t = 0;
      cinemaState.flybyPos = null;
      if (cfg.sideSign === -1 || cfg.sideSign === 1) cinemaState.sideSign = cfg.sideSign;
    },
    setCinemaCruise: (opts = {}) => {
      cinemaState.cruiseSpeedKmh = Number(opts.speedKmh || 0);
      cinemaState.laneKeep = Boolean(opts.laneKeep);
      if (cinemaState.cruiseSpeedKmh > 0 && opts.instant) {
        car.speed = cinemaState.cruiseSpeedKmh / 3.6;
      }
    },
    setCleanHud: (hide) => {
      cinemaState.cleanHud = Boolean(hide);
      const disp = cinemaState.cleanHud ? 'none' : '';
      if (hudEl) hudEl.style.display = disp;
      document.querySelectorAll('#geHud, #pgHud, .pg-hud, #ow20Hud, #flightHud, .hud-panel, #provingGroundHud').forEach((el) => {
        el.style.display = disp;
      });
    },
    getCarTelemetry: () => ({
      x: car.x, y: car.y, z: car.z,
      speedKmh: Math.round(Math.abs(car.speed) * 3.6),
      heading: car.heading,
      roadLabel: car.roadLabel || ''
    }),
    stepBrakeBeforeReverseRule,
    update,
  };
})();
