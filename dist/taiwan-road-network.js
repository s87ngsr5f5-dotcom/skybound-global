(function (root) {
  'use strict';
  // SKYBOUND GLOBAL — Taiwan Full Road Network, Scenic Highways & Central Mountain Off-Road Trails
  // Features:
  // 1. Lazy NLSC Road Network Loader (taiwan-highways.js) + 500m spatial hash grid + 1.8km InstancedMesh streaming
  // 2. Named High-Precision Expressways (國道3號, 國道5號), Scenic Alpine/Coastal Highways (台14甲武嶺, 台8中橫,
  //    台9蘇花+花東縱谷, 台11東海岸, 台18阿里山, 台20南橫埡口, 台21新中橫, 台7北橫, 陽金公路),
  //    and Central Mountain Range 4x4 Off-Road Trails (丹大林道, 郡大林道, 能高越嶺, 力行產業道路, 浸水營, 大雪山林道)
  // 3. Distinct PBR road surfaces, CanvasTexture Taiwan road shields (國道梅花 / 省道藍盾 / 武嶺 3275m / 險峻山路黃牌),
  //    and alpine valley bridge piers.

  const BUCKET_SIZE = 500;
  const NLSC_STREAM_RADIUS = 3600;
  const SCENIC_STREAM_RADIUS = 3600;
  const REBUILD_MOVE_M = 400;
  const NLSC_MAX_SEG_LEN = 120;
  const NLSC_BUCKET_LIMIT = 2400;
  const SCENIC_BUCKET_LIMIT = 900;

  const SURFACE_PROPS = {
    asphalt: { surfaceType: 'asphalt', gripMul: 1.0 },
    mountain_pass: { surfaceType: 'mountain_pass', gripMul: 0.92 },
    gravel_offroad: { surfaceType: 'gravel_offroad', gripMul: 0.78 },
    offroad: { surfaceType: 'offroad', gripMul: 0.65 }
  };

  // Named Taiwan Expressways, Scenic Provincial/Alpine Highways & Central Mountain 4x4 Off-Road Trails
  const TAIWAN_SCENIC_ROUTES = [
    // --- Expressways ---
    {
      id: 'n3_formosa',
      name: '國道3號 福爾摩沙高速公路',
      highway: '國道3號 福爾摩沙高速公路',
      roadNumber: '3',
      category: 'expressway',
      shieldType: 'freeway',
      surface: 'asphalt',
      offroad: false,
      widthM: 24,
      divided: true,
      subStepM: 85,
      waypoints: [
        { lat: 25.1380, lon: 121.7090, name: '基隆基金起點', elevatedH: 1.2 },
        { lat: 25.0990, lon: 121.6820, name: '瑪東系統', elevatedH: 3.5 },
        { lat: 25.0580, lon: 121.6480, name: '汐止系統', elevatedH: 5.5 },
        { lat: 25.0280, lon: 121.6220, name: '南港系統 (國5)', elevatedH: 4.5 },
        { lat: 24.9852, lon: 121.5840, name: '木柵交流道', elevatedH: 6.5 },
        { lat: 24.9660, lon: 121.5390, name: '新店交流道', elevatedH: 2.0 },
        { lat: 24.9620, lon: 121.4980, name: '安坑交流道', elevatedH: 1.8 },
        { lat: 24.9820, lon: 121.4660, name: '中和交流道', elevatedH: 7.5 },
        { lat: 24.9620, lon: 121.4340, name: '土城交流道', elevatedH: 3.5 },
        { lat: 24.9220, lon: 121.3560, name: '三鶯交流道', elevatedH: 1.2 },
        { lat: 24.8810, lon: 121.2810, name: '大溪交流道', elevatedH: 1.0 },
        { lat: 24.8450, lon: 121.2320, name: '龍潭交流道', elevatedH: 0.6 },
        { lat: 24.7940, lon: 121.1750, name: '關西服務區', elevatedH: 0.6 },
        { lat: 24.7560, lon: 121.0840, name: '竹林交流道', elevatedH: 0.8 },
        { lat: 24.7520, lon: 120.9960, name: '新竹系統 (國1)', elevatedH: 2.2 },
        { lat: 24.7180, lon: 120.9160, name: '香山交流道', elevatedH: 0.8 },
        { lat: 24.6580, lon: 120.8580, name: '竹南交流道', elevatedH: 0.8 },
        { lat: 24.6020, lon: 120.7850, name: '後龍交流道', elevatedH: 2.2 },
        { lat: 24.4920, lon: 120.7180, name: '通霄交流道', elevatedH: 0.6 },
        { lat: 24.3950, lon: 120.6650, name: '苑裡交流道', elevatedH: 0.6 },
        { lat: 24.3050, lon: 120.6020, name: '大甲交流道', elevatedH: 3.5 },
        { lat: 24.2420, lon: 120.5850, name: '清水服務區', elevatedH: 1.2 },
        { lat: 24.1880, lon: 120.5580, name: '沙鹿/龍井段', elevatedH: 2.8 },
        { lat: 24.1080, lon: 120.5620, name: '和美交流道', elevatedH: 1.4 },
        { lat: 24.0680, lon: 120.6080, name: '快官系統', elevatedH: 4.5 },
        { lat: 24.0220, lon: 120.6880, name: '霧峰系統', elevatedH: 3.2 },
        { lat: 23.9520, lon: 120.6840, name: '草屯交流道', elevatedH: 1.2 },
        { lat: 23.8420, lon: 120.6860, name: '名間交流道', elevatedH: 0.8 },
        { lat: 23.7580, lon: 120.6820, name: '竹山交流道', elevatedH: 1.2 },
        { lat: 23.6620, lon: 120.5820, name: '斗六/古坑系統', elevatedH: 0.8 },
        { lat: 23.5620, lon: 120.5120, name: '梅山交流道', elevatedH: 0.6 },
        { lat: 23.4380, lon: 120.4920, name: '中埔交流道', elevatedH: 0.6 },
        { lat: 23.3380, lon: 120.4150, name: '白河交流道', elevatedH: 0.6 },
        { lat: 23.1920, lon: 120.3480, name: '官田系統', elevatedH: 1.5 },
        { lat: 23.0650, lon: 120.3320, name: '新化系統', elevatedH: 1.2 },
        { lat: 22.9520, lon: 120.3180, name: '關廟交流道', elevatedH: 0.8 },
        { lat: 22.8450, lon: 120.3880, name: '田寮交流道', elevatedH: 3.5 },
        { lat: 22.7712, lon: 120.4535, name: '高屏溪斜張橋', elevatedH: 16.0 },
        { lat: 22.7120, lon: 120.4980, name: '九如交流道', elevatedH: 1.2 },
        { lat: 22.5820, lon: 120.5280, name: '竹田系統', elevatedH: 1.8 },
        { lat: 22.4520, lon: 120.5080, name: '林邊/大鵬灣端', elevatedH: 1.5 }
      ]
    },
    {
      id: 'n5_yilan',
      name: '國道5號 蔣渭水高速公路 (宜蘭平原段)',
      highway: '國道5號 蔣渭水高速公路',
      roadNumber: '5',
      category: 'expressway',
      shieldType: 'freeway',
      surface: 'asphalt',
      offroad: false,
      widthM: 22,
      divided: true,
      subStepM: 75,
      waypoints: [
        { lat: 25.0360, lon: 121.6220, name: '南港系統 (國3)', elevatedH: 5.0 },
        { lat: 24.9920, lon: 121.6580, name: '石碇交流道', elevatedH: 6.0 },
        { lat: 24.9380, lon: 121.7120, name: '坪林行控中心', elevatedH: 2.5 },
        { lat: 24.8560, lon: 121.7920, name: '頭城交流道 (雪隧東口)', elevatedH: 4.0 },
        { lat: 24.8325, lon: 121.7920, name: '宜蘭平原高架段', elevatedH: 8.5 },
        { lat: 24.7650, lon: 121.7850, name: '宜蘭交流道', elevatedH: 8.0 },
        { lat: 24.6750, lon: 121.7920, name: '羅東交流道', elevatedH: 7.5 },
        { lat: 24.6050, lon: 121.8280, name: '蘇澳端 (終點)', elevatedH: 1.5 }
      ]
    },

    // --- Scenic Provincial & Alpine Highways ---
    {
      id: 'tw_14a_wuling',
      name: '台14甲線 (清境→合歡山武嶺 3275m)',
      highway: '台14甲線 合歡山公路',
      roadNumber: '14甲',
      category: 'scenic_alpine',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 8.6,
      divided: false,
      subStepM: 55,
      hasWulingSummit: true,
      waypoints: [
        { lat: 24.0235, lon: 121.1310, name: '霧社起點 (0K)', elevatedH: 0.35 },
        { lat: 24.0410, lon: 121.1485, name: '清境入口', elevatedH: 0.35 },
        { lat: 24.0578, lon: 121.1632, name: '清境農場國民賓館', elevatedH: 0.35 },
        { lat: 24.0760, lon: 121.1745, name: '青青草原', elevatedH: 0.35 },
        { lat: 24.1045, lon: 121.1965, name: '翠峰 (2309m)', elevatedH: 0.35 },
        { lat: 24.1188, lon: 121.2368, name: '鳶峰 (2756m)', elevatedH: 0.35 },
        { lat: 24.1325, lon: 121.2672, name: '昆陽 (3070m)', elevatedH: 0.35 },
        { lat: 24.1370, lon: 121.2757, name: '合歡山武嶺 (3275m)', elevatedH: 0.35, summit: true },
        { lat: 24.1422, lon: 121.2845, name: '合歡山莊/松雪樓', elevatedH: 0.35 },
        { lat: 24.1618, lon: 121.2882, name: '小風口', elevatedH: 0.35 },
        { lat: 24.1805, lon: 121.3148, name: '大禹嶺 (接台8線)', elevatedH: 0.35 }
      ]
    },
    {
      id: 'tw_8_taroko',
      name: '台8線 中橫公路 (太魯閣峽谷→大禹嶺)',
      highway: '台8線 中部橫貫公路',
      roadNumber: '8',
      category: 'scenic_alpine',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 8.4,
      divided: false,
      subStepM: 60,
      waypoints: [
        { lat: 24.1585, lon: 121.6228, name: '太魯閣牌樓', elevatedH: 0.4 },
        { lat: 24.1620, lon: 121.6020, name: '長春祠峽谷橋', elevatedH: 4.2 },
        { lat: 24.1685, lon: 121.5630, name: '燕子口大理石峽谷', elevatedH: 2.5 },
        { lat: 24.1720, lon: 121.5315, name: '九曲洞峭壁', elevatedH: 1.5 },
        { lat: 24.1815, lon: 121.4952, name: '天祥太魯閣晶英', elevatedH: 1.0 },
        { lat: 24.2055, lon: 121.4185, name: '洛韶山莊', elevatedH: 0.4 },
        { lat: 24.1862, lon: 121.3755, name: '新白楊觀景台', elevatedH: 0.4 },
        { lat: 24.1812, lon: 121.3510, name: '碧綠神木', elevatedH: 0.4 },
        { lat: 24.1865, lon: 121.3318, name: '關原雲海段', elevatedH: 0.4 },
        { lat: 24.1805, lon: 121.3148, name: '大禹嶺', elevatedH: 0.4 },
        { lat: 24.2548, lon: 121.2485, name: '梨山賓館', elevatedH: 0.4 }
      ]
    },
    {
      id: 'tw_9_suhua_huadong',
      name: '台9線 (蘇花清水斷崖 + 花東縱谷)',
      highway: '台9線 蘇花公路 / 花東縱谷公路',
      roadNumber: '9',
      category: 'scenic_coastal',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 10.5,
      divided: false,
      subStepM: 75,
      waypoints: [
        { lat: 24.5960, lon: 121.8490, name: '蘇澳蘇花起點', elevatedH: 0.5 },
        { lat: 24.5165, lon: 121.8320, name: '東澳灣', elevatedH: 3.5 },
        { lat: 24.4480, lon: 121.7985, name: '南澳武塔', elevatedH: 1.5 },
        { lat: 24.3120, lon: 121.7510, name: '和平漢本海岸', elevatedH: 2.0 },
        { lat: 24.2225, lon: 121.6930, name: '清水斷崖懸崖公路', elevatedH: 6.5 },
        { lat: 24.1650, lon: 121.6535, name: '崇德海岸', elevatedH: 1.2 },
        { lat: 24.0220, lon: 121.6080, name: '新城/花蓮北埔', elevatedH: 0.4 },
        { lat: 23.9520, lon: 121.5760, name: '花蓮吉安縱谷', elevatedH: 0.4 },
        { lat: 23.7480, lon: 121.4480, name: '鳳林/兆豐縱谷', elevatedH: 0.4 },
        { lat: 23.6650, lon: 121.4235, name: '光復糖廠段', elevatedH: 0.4 },
        { lat: 23.4980, lon: 121.3765, name: '瑞穗北回歸線', elevatedH: 0.4 },
        { lat: 23.3360, lon: 121.3160, name: '玉里花東縱谷', elevatedH: 0.4 },
        { lat: 23.1240, lon: 121.2155, name: '池上伯朗大道段', elevatedH: 0.4 },
        { lat: 23.0480, lon: 121.1620, name: '關山縱谷平原', elevatedH: 0.4 },
        { lat: 22.9050, lon: 121.1320, name: '鹿野高台線', elevatedH: 0.4 },
        { lat: 22.7780, lon: 121.1240, name: '台東更生/綠色隧道', elevatedH: 0.4 }
      ]
    },
    {
      id: 'tw_11_eastcoast',
      name: '台11線 (太平洋東海岸公路)',
      highway: '台11線 花東海岸公路',
      roadNumber: '11',
      category: 'scenic_coastal',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 10.5,
      divided: false,
      subStepM: 80,
      waypoints: [
        { lat: 23.9225, lon: 121.6045, name: '花蓮大橋', elevatedH: 3.8 },
        { lat: 23.8645, lon: 121.5945, name: '鹽寮太平洋岸', elevatedH: 0.4 },
        { lat: 23.7268, lon: 121.5472, name: '芭崎眺望台', elevatedH: 1.5 },
        { lat: 23.5975, lon: 121.5198, name: '豐濱親不知子', elevatedH: 2.2 },
        { lat: 23.4892, lon: 121.5095, name: '石梯坪海蝕平臺', elevatedH: 0.4 },
        { lat: 23.4508, lon: 121.4982, name: '靜浦北回歸線', elevatedH: 0.4 },
        { lat: 23.3185, lon: 121.4562, name: '長濱金剛大道口', elevatedH: 0.4 },
        { lat: 23.1245, lon: 121.4045, name: '三仙台太平洋岸', elevatedH: 0.4 },
        { lat: 23.1005, lon: 121.3792, name: '成功漁港段', elevatedH: 0.4 },
        { lat: 22.9742, lon: 121.3065, name: '東河橋海岸', elevatedH: 3.5 },
        { lat: 22.8745, lon: 121.2275, name: '都蘭灣海岸', elevatedH: 0.4 },
        { lat: 22.7962, lon: 121.1928, name: '小野柳海岸', elevatedH: 0.4 },
        { lat: 22.7555, lon: 121.1515, name: '台東富岡海濱', elevatedH: 0.4 }
      ]
    },
    {
      id: 'tw_18_alishan',
      name: '台18線 (阿里山高山公路)',
      highway: '台18線 阿里山公路',
      roadNumber: '18',
      category: 'scenic_alpine',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 9.0,
      divided: false,
      subStepM: 60,
      waypoints: [
        { lat: 23.4425, lon: 120.5985, name: '觸口天長地久橋', elevatedH: 1.8 },
        { lat: 23.4185, lon: 120.6652, name: '龍美雲海彎道', elevatedH: 0.35 },
        { lat: 23.4335, lon: 120.6925, name: '隙頂二延平', elevatedH: 0.35 },
        { lat: 23.4755, lon: 120.7035, name: '石棹茶園雲海', elevatedH: 0.35 },
        { lat: 23.4885, lon: 120.7528, name: '十字路山道', elevatedH: 0.35 },
        { lat: 23.5112, lon: 120.8065, name: '阿里山神木區', elevatedH: 0.35 },
        { lat: 23.4885, lon: 120.8442, name: '自忠高山段', elevatedH: 0.35 },
        { lat: 23.4870, lon: 120.8895, name: '玉山塔塔加 (2610m)', elevatedH: 0.35 }
      ]
    },
    {
      id: 'tw_20_nanhung',
      name: '台20線 (南橫公路埡口 2722m)',
      highway: '台20線 南部橫貫公路',
      roadNumber: '20',
      category: 'scenic_alpine',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 8.0,
      divided: false,
      subStepM: 60,
      waypoints: [
        { lat: 23.0815, lon: 120.5882, name: '甲仙大橋', elevatedH: 2.8 },
        { lat: 23.1085, lon: 120.7012, name: '寶來溫泉山道', elevatedH: 0.35 },
        { lat: 23.2682, lon: 120.8225, name: '梅山口管制站', elevatedH: 0.35 },
        { lat: 23.2775, lon: 120.8758, name: '中之關古道口', elevatedH: 0.35 },
        { lat: 23.2705, lon: 120.9125, name: '天池長青祠', elevatedH: 0.35 },
        { lat: 23.2675, lon: 120.9592, name: '南橫埡口 (2722m)', elevatedH: 0.35 },
        { lat: 23.2495, lon: 120.9852, name: '向陽森林遊樂區', elevatedH: 0.35 },
        { lat: 23.1862, lon: 121.0285, name: '利稻部落', elevatedH: 0.35 },
        { lat: 23.1685, lon: 121.0552, name: '霧鹿峽谷天龍橋', elevatedH: 4.0 },
        { lat: 23.0992, lon: 121.1755, name: '海端初來', elevatedH: 0.35 }
      ]
    },
    {
      id: 'tw_21_xinzhongheng',
      name: '台21線 (日月潭→塔塔加新中橫)',
      highway: '台21線 新中橫公路',
      roadNumber: '21',
      category: 'scenic_alpine',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 9.0,
      divided: false,
      subStepM: 60,
      waypoints: [
        { lat: 23.8520, lon: 120.9020, name: '日月潭向山遊客中心', elevatedH: 0.35 },
        { lat: 23.8665, lon: 120.9155, name: '日月潭伊達邵湖畔', elevatedH: 0.35 },
        { lat: 23.8115, lon: 120.8548, name: '水里溪谷', elevatedH: 0.35 },
        { lat: 23.6982, lon: 120.8542, name: '信義梅子夢工廠', elevatedH: 0.35 },
        { lat: 23.5885, lon: 120.8842, name: '同富和社', elevatedH: 0.35 },
        { lat: 23.5410, lon: 120.8825, name: '觀山高架橋段', elevatedH: 5.0 },
        { lat: 23.5115, lon: 120.8745, name: '夫妻樹神木段', elevatedH: 0.35 },
        { lat: 23.4870, lon: 120.8895, name: '塔塔加遊客中心', elevatedH: 0.35 }
      ]
    },
    {
      id: 'tw_7_beihung',
      name: '台7線 (北橫拉拉山森林公路)',
      highway: '台7線 北部橫貫公路',
      roadNumber: '7',
      category: 'scenic_alpine',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 8.5,
      divided: false,
      subStepM: 60,
      waypoints: [
        { lat: 24.8805, lon: 121.2882, name: '大溪北橫起點', elevatedH: 0.35 },
        { lat: 24.8412, lon: 121.2965, name: '慈湖百吉', elevatedH: 0.35 },
        { lat: 24.8172, lon: 121.3515, name: '角板山復興', elevatedH: 0.35 },
        { lat: 24.7918, lon: 121.3712, name: '羅浮雙橋峽谷', elevatedH: 5.5 },
        { lat: 24.7385, lon: 121.3685, name: '榮華大壩山壁', elevatedH: 0.35 },
        { lat: 24.6775, lon: 121.3792, name: '巴陵大橋', elevatedH: 5.2 },
        { lat: 24.6485, lon: 121.4712, name: '明池森林遊樂區', elevatedH: 0.35 },
        { lat: 24.5815, lon: 121.4945, name: '棲蘭神木線', elevatedH: 0.35 },
        { lat: 24.6512, lon: 121.5648, name: '大同蘭陽溪谷', elevatedH: 0.35 }
      ]
    },
    {
      id: 'tw_2a_yangjin',
      name: '陽金公路 (台2甲線 陽明山→金山)',
      highway: '台2甲線 陽金公路',
      roadNumber: '2甲',
      category: 'scenic_alpine',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 8.8,
      divided: false,
      subStepM: 55,
      waypoints: [
        { lat: 25.1025, lon: 121.5465, name: '陽明山仰德大道', elevatedH: 0.35 },
        { lat: 25.1545, lon: 121.5468, name: '陽明山竹子湖岔口', elevatedH: 0.35 },
        { lat: 25.1765, lon: 121.5475, name: '小油坑地熱噴氣口', elevatedH: 0.35 },
        { lat: 25.1825, lon: 121.5685, name: '馬槽橋溪谷', elevatedH: 4.5 },
        { lat: 25.2025, lon: 121.5935, name: '八煙聚落', elevatedH: 0.35 },
        { lat: 25.2215, lon: 121.6352, name: '金山萬里海岸', elevatedH: 0.35 }
      ]
    },

    // --- Central Mountain Range 4x4 Off-Road Trails ---
    {
      id: 'offroad_danda',
      name: '丹大林道越野 (孫海橋→七彩湖)',
      highway: '丹大林道 4x4 越野道',
      roadNumber: '丹大林道',
      category: 'offroad_trail',
      shieldType: 'warning',
      surface: 'gravel_offroad',
      offroad: true,
      widthM: 5.4,
      divided: false,
      subStepM: 50,
      waypoints: [
        { lat: 23.7885, lon: 120.9920, name: '孫海橋頭越野起點', elevatedH: 0.22 },
        { lat: 23.7825, lon: 121.0385, name: '二分所碎石坡', elevatedH: 0.22 },
        { lat: 23.7795, lon: 121.0785, name: '四分所溪谷木橋', elevatedH: 2.2 },
        { lat: 23.7765, lon: 121.1155, name: '六分所雲海線', elevatedH: 0.22 },
        { lat: 23.7625, lon: 121.1985, name: '海天寺越野營地', elevatedH: 0.22 },
        { lat: 23.7515, lon: 121.2335, name: '七彩湖高嶺終點 (2900m)', elevatedH: 0.22 }
      ]
    },
    {
      id: 'offroad_junda',
      name: '郡大林道越野 (望鄉→郡大山)',
      highway: '郡大林道 4x4 越野道',
      roadNumber: '郡大林道',
      category: 'offroad_trail',
      shieldType: 'warning',
      surface: 'gravel_offroad',
      offroad: true,
      widthM: 5.2,
      divided: false,
      subStepM: 50,
      waypoints: [
        { lat: 23.6285, lon: 120.8985, name: '十八重溪檢查哨', elevatedH: 0.22 },
        { lat: 23.6120, lon: 120.9195, name: '神木支線碎石彎', elevatedH: 0.22 },
        { lat: 23.5955, lon: 120.9385, name: '23K 望鄉工作站', elevatedH: 0.22 },
        { lat: 23.5685, lon: 120.9625, name: '32K 郡大山登山口', elevatedH: 0.22 },
        { lat: 23.5415, lon: 120.9855, name: '45K 郡大林道稜線', elevatedH: 0.22 }
      ]
    },
    {
      id: 'offroad_nenggao',
      name: '能高越嶺越野道 (屯原→光被八表)',
      highway: '能高越嶺 4x4 越野道',
      roadNumber: '能高越嶺',
      category: 'offroad_trail',
      shieldType: 'warning',
      surface: 'gravel_offroad',
      offroad: true,
      widthM: 5.0,
      divided: false,
      subStepM: 48,
      waypoints: [
        { lat: 24.0415, lon: 121.1985, name: '屯原登山口', elevatedH: 0.22 },
        { lat: 24.0435, lon: 121.2295, name: '雲海保線所 (2360m)', elevatedH: 0.22 },
        { lat: 24.0450, lon: 121.2485, name: '能高大崩壁棧橋', elevatedH: 2.8 },
        { lat: 24.0465, lon: 121.2655, name: '天池山莊 (2860m)', elevatedH: 0.22 },
        { lat: 24.0418, lon: 121.2815, name: '光被八表界碑', elevatedH: 0.22 }
      ]
    },
    {
      id: 'offroad_lixing',
      name: '力行產業道路 (霧社→翠巒→梨山)',
      highway: '力行產業道路 越野挑戰線',
      roadNumber: '投89力行',
      category: 'offroad_trail',
      shieldType: 'warning',
      surface: 'gravel_offroad',
      offroad: true,
      widthM: 5.8,
      divided: false,
      subStepM: 55,
      waypoints: [
        { lat: 24.0285, lon: 121.1245, name: '霧社力行起點', elevatedH: 0.22 },
        { lat: 24.0725, lon: 121.1365, name: '發祥大崩壁段', elevatedH: 0.22 },
        { lat: 24.1015, lon: 121.1485, name: '紅香溫泉溪谷', elevatedH: 0.22 },
        { lat: 24.1325, lon: 121.1745, name: '瑞岩部落泥濘坡', elevatedH: 0.22 },
        { lat: 24.1655, lon: 121.2015, name: '翠巒高麗菜山坡', elevatedH: 0.22 },
        { lat: 24.2285, lon: 121.2425, name: '福壽山華岡終點', elevatedH: 0.22 }
      ]
    },
    {
      id: 'offroad_jinshuiying',
      name: '浸水營越野古道 (大漢林道→大武)',
      highway: '浸水營越野古道',
      roadNumber: '浸水營',
      category: 'offroad_trail',
      shieldType: 'warning',
      surface: 'gravel_offroad',
      offroad: true,
      widthM: 5.0,
      divided: false,
      subStepM: 52,
      waypoints: [
        { lat: 22.4125, lon: 120.6655, name: '屏東大漢林道起點', elevatedH: 0.22 },
        { lat: 22.4085, lon: 120.7315, name: '大漢山雷達站岔口', elevatedH: 0.22 },
        { lat: 22.4015, lon: 120.7685, name: '浸水營中央山脈越嶺點', elevatedH: 0.22 },
        { lat: 22.3885, lon: 120.8385, name: '出水坡姑仔崙林道', elevatedH: 0.22 },
        { lat: 22.3715, lon: 120.8925, name: '台東大武溪出海口', elevatedH: 0.22 }
      ]
    },
    {
      id: 'offroad_dasyueshan',
      name: '大雪山林道 (鞍馬山→230林道)',
      highway: '大雪山林道 越野線',
      roadNumber: '大雪山',
      category: 'offroad_trail',
      shieldType: 'warning',
      surface: 'gravel_offroad',
      offroad: true,
      widthM: 5.6,
      divided: false,
      subStepM: 55,
      waypoints: [
        { lat: 24.2425, lon: 120.8855, name: '東勢橫流溪入口', elevatedH: 0.22 },
        { lat: 24.2505, lon: 120.9455, name: '鳶嘴山登山口', elevatedH: 0.22 },
        { lat: 24.2555, lon: 120.9985, name: '43K 鞍馬山莊', elevatedH: 0.22 },
        { lat: 24.2745, lon: 121.0285, name: '49K 天池小雪山', elevatedH: 0.22 },
        { lat: 24.2985, lon: 121.0615, name: '230林道雲海探險段', elevatedH: 0.22 }
      ]
    }
  ];

  // Seamless Interchange Connector Ramps connecting 國道1號 directly into 國道3號, 國道5號,
  // all Scenic Provincial/Alpine Highways (台2甲, 台7, 台8, 台9, 台11, 台14甲, 台18, 台20, 台21),
  // and all 6 Central Mountain 4x4 Off-Road Trails so the entire Taiwan network is continuously drivable!
  const TAIWAN_INTERCHANGE_CONNECTORS = [
    {
      id: 'conn_n1_n3_xizhi_n5',
      name: '汐止–南港系統交流道聯絡道 (國1⇄國3⇄國5)',
      highway: '國道1/3/5 汐止南港系統聯絡道',
      roadNumber: '1-3',
      category: 'connector',
      shieldType: 'freeway',
      surface: 'asphalt',
      offroad: false,
      widthM: 12,
      divided: false,
      subStepM: 65,
      waypoints: [
        { lat: 25.0726, lon: 121.6625, name: '國1汐止系統匝道', elevatedH: 4.5 },
        { lat: 25.0652, lon: 121.6552, name: '汐止系統聯絡道', elevatedH: 4.8 },
        { lat: 25.0580, lon: 121.6480, name: '國3汐止系統', elevatedH: 5.5 },
        { lat: 25.0430, lon: 121.6350, name: '汐止南港聯絡道', elevatedH: 4.8 },
        { lat: 25.0280, lon: 121.6220, name: '國3南港系統', elevatedH: 4.5 },
        { lat: 25.0360, lon: 121.6220, name: '國5南港起點', elevatedH: 5.0 }
      ]
    },
    {
      id: 'conn_n1_yangjin',
      name: '圓山–士林仰德聯絡道 (國1⇄陽金公路)',
      highway: '台2甲線 士林仰德聯絡道',
      roadNumber: '2甲',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 10,
      divided: false,
      subStepM: 65,
      waypoints: [
        { lat: 25.0736, lon: 121.5295, name: '國1圓山匝道', elevatedH: 3.5 },
        { lat: 25.0845, lon: 121.5365, name: '中山北路聯絡段', elevatedH: 0.4 },
        { lat: 25.0950, lon: 121.5425, name: '士林福林段', elevatedH: 0.4 },
        { lat: 25.1025, lon: 121.5465, name: '陽明山仰德大道口', elevatedH: 0.35 }
      ]
    },
    {
      id: 'conn_n1_n3_beihung',
      name: '楊梅–大溪北橫聯絡道 (國1⇄國3⇄台7線)',
      highway: '台66/台7 大溪北橫聯絡道',
      roadNumber: '7',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 10.5,
      divided: false,
      subStepM: 75,
      waypoints: [
        { lat: 24.9188, lon: 121.1582, name: '國1楊梅聯絡口', elevatedH: 1.5 },
        { lat: 24.9010, lon: 121.2190, name: '平鎮台66聯絡段', elevatedH: 0.45 },
        { lat: 24.8810, lon: 121.2810, name: '國3大溪交流道', elevatedH: 0.8 },
        { lat: 24.8805, lon: 121.2882, name: '台7北橫大溪起點', elevatedH: 0.35 }
      ]
    },
    {
      id: 'conn_n1_n3_hsinchu',
      name: '新竹系統交流道聯絡道 (國1⇄國3)',
      highway: '國道1/3 新竹系統聯絡道',
      roadNumber: '1-3',
      category: 'connector',
      shieldType: 'freeway',
      surface: 'asphalt',
      offroad: false,
      widthM: 12,
      divided: false,
      subStepM: 60,
      waypoints: [
        { lat: 24.7568, lon: 120.9922, name: '國1新竹系統', elevatedH: 1.5 },
        { lat: 24.7544, lon: 120.9942, name: '新竹系統匝道', elevatedH: 1.8 },
        { lat: 24.7520, lon: 120.9960, name: '國3新竹系統', elevatedH: 2.2 }
      ]
    },
    {
      id: 'conn_n1_dasyueshan_lishan',
      name: '豐原–東勢大雪山–梨山中橫聯絡道 (國1⇄大雪山⇄台8線)',
      highway: '台3/台8 豐原東勢中橫聯絡道',
      roadNumber: '8',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 9.2,
      divided: false,
      subStepM: 75,
      waypoints: [
        { lat: 24.2525, lon: 120.6922, name: '國1豐原交流道', elevatedH: 0.45 },
        { lat: 24.2505, lon: 120.7850, name: '石岡東豐聯絡段', elevatedH: 0.4 },
        { lat: 24.2425, lon: 120.8855, name: '東勢大雪山入口', elevatedH: 0.35 },
        { lat: 24.2035, lon: 121.0080, name: '谷關溫泉中橫段', elevatedH: 0.4 },
        { lat: 24.2548, lon: 121.2485, name: '梨山賓館 (接台8線)', elevatedH: 0.4 }
      ]
    },
    {
      id: 'conn_n1_n3_wuling_nenggao_lixing',
      name: '王田–草屯–埔里霧社聯絡道 (國1⇄國3⇄台14甲武嶺/力行/能高)',
      highway: '國6/台14線 埔里霧社高山聯絡道',
      roadNumber: '14',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 10.0,
      divided: false,
      subStepM: 75,
      waypoints: [
        { lat: 24.1012, lon: 120.5885, name: '國1王田交流道', elevatedH: 0.5 },
        { lat: 24.0642, lon: 120.5175, name: '國1彰化聯絡端', elevatedH: 0.45 },
        { lat: 24.0680, lon: 120.6080, name: '國3快官系統', elevatedH: 2.5 },
        { lat: 24.0220, lon: 120.6880, name: '國3霧峰系統', elevatedH: 2.0 },
        { lat: 23.9520, lon: 120.6840, name: '國3草屯交流道', elevatedH: 1.0 },
        { lat: 23.9685, lon: 120.8220, name: '國6國姓山谷段', elevatedH: 0.8 },
        { lat: 23.9680, lon: 120.9680, name: '埔里中心碑 (台14線)', elevatedH: 0.4 },
        { lat: 24.0235, lon: 121.1310, name: '霧社 (接台14甲起點)', elevatedH: 0.35 },
        { lat: 24.0285, lon: 121.1245, name: '霧社力行越野口', elevatedH: 0.25 },
        { lat: 24.0415, lon: 121.1985, name: '屯原能高越嶺口', elevatedH: 0.25 }
      ]
    },
    {
      id: 'conn_n3_sunmoon_danda_junda',
      name: '名間–水里–日月潭–丹大/郡大聯絡道 (國3⇄台21⇄丹大/郡大)',
      highway: '台16/台21 水里信義聯絡道',
      roadNumber: '21',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 9.0,
      divided: false,
      subStepM: 70,
      waypoints: [
        { lat: 23.8420, lon: 120.6860, name: '國3名間交流道', elevatedH: 0.6 },
        { lat: 23.8260, lon: 120.7720, name: '集集綠色隧道段', elevatedH: 0.4 },
        { lat: 23.8115, lon: 120.8548, name: '水里溪谷 (接台21)', elevatedH: 0.35 },
        { lat: 23.7885, lon: 120.9920, name: '孫海橋 (接丹大林道)', elevatedH: 0.25 }
      ]
    },
    {
      id: 'conn_xinyi_junda',
      name: '信義–十八重溪聯絡道 (台21⇄郡大林道)',
      highway: '郡大林道聯絡道',
      roadNumber: '21',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'mountain_pass',
      offroad: false,
      widthM: 7.5,
      divided: false,
      subStepM: 60,
      waypoints: [
        { lat: 23.6982, lon: 120.8542, name: '台21信義段', elevatedH: 0.35 },
        { lat: 23.6630, lon: 120.8765, name: '豐丘部落段', elevatedH: 0.3 },
        { lat: 23.6285, lon: 120.8985, name: '十八重溪檢查哨 (郡大林道)', elevatedH: 0.22 }
      ]
    },
    {
      id: 'conn_n5_suhua_taroko_eastcoast',
      name: '蘇澳–太魯閣–花蓮東海岸聯絡道 (國5⇄台9⇄台8⇄台11)',
      highway: '蘇花/花東海岸系統聯絡道',
      roadNumber: '9',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 10.5,
      divided: false,
      subStepM: 65,
      waypoints: [
        { lat: 24.6050, lon: 121.8280, name: '國5蘇澳端', elevatedH: 1.0 },
        { lat: 24.5960, lon: 121.8490, name: '台9蘇花起點', elevatedH: 0.5 }
      ]
    },
    {
      id: 'conn_taroko_suhua_hualien_11',
      name: '太魯閣–花蓮大橋東海岸聯絡道 (台8⇄台9⇄台11)',
      highway: '台9/台11 花蓮聯絡道',
      roadNumber: '11',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 10.0,
      divided: false,
      subStepM: 65,
      waypoints: [
        { lat: 24.1585, lon: 121.6228, name: '台8太魯閣牌樓', elevatedH: 0.4 },
        { lat: 24.1650, lon: 121.6535, name: '台9崇德海岸', elevatedH: 0.8 },
        { lat: 23.9520, lon: 121.5760, name: '台9花蓮吉安', elevatedH: 0.4 },
        { lat: 23.9225, lon: 121.6045, name: '台11花蓮大橋', elevatedH: 2.0 }
      ]
    },
    {
      id: 'conn_n1_n3_alishan',
      name: '嘉義–中埔–觸口阿里山聯絡道 (國1⇄國3⇄台18線)',
      highway: '台18線 嘉義阿里山聯絡道',
      roadNumber: '18',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 10.0,
      divided: false,
      subStepM: 70,
      waypoints: [
        { lat: 23.4892, lon: 120.4108, name: '國1嘉義交流道', elevatedH: 0.45 },
        { lat: 23.4620, lon: 120.4520, name: '嘉義世賢聯絡段', elevatedH: 0.4 },
        { lat: 23.4380, lon: 120.4920, name: '國3中埔交流道', elevatedH: 0.6 },
        { lat: 23.4425, lon: 120.5985, name: '台18觸口起點', elevatedH: 0.8 }
      ]
    },
    {
      id: 'conn_n1_n3_nanhung_east',
      name: '永康–新化–甲仙南橫與花東聯絡道 (國1⇄國3⇄台20⇄台9⇄台11)',
      highway: '台20線 台南南橫聯絡道',
      roadNumber: '20',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 9.6,
      divided: false,
      subStepM: 75,
      waypoints: [
        { lat: 23.0418, lon: 120.2452, name: '國1台南永康', elevatedH: 0.45 },
        { lat: 23.0650, lon: 120.3320, name: '國3新化系統', elevatedH: 1.0 },
        { lat: 23.0740, lon: 120.4600, name: '玉井台20聯絡段', elevatedH: 0.4 },
        { lat: 23.0815, lon: 120.5882, name: '台20甲仙大橋', elevatedH: 1.2 }
      ]
    },
    {
      id: 'conn_n1_kaohsiung_dingjin_n3_jinshuiying',
      name: '高雄鼎金系統(國10)–國3–浸水營–台東聯絡道 (國1⇄國10⇄國3⇄浸水營⇄台9/台11)',
      highway: '國道10號 鼎金系統聯絡道',
      roadNumber: '10',
      category: 'connector',
      shieldType: 'freeway',
      surface: 'asphalt',
      offroad: false,
      widthM: 12.0,
      divided: false,
      subStepM: 75,
      waypoints: [
        { lat: 22.6715, lon: 120.3265, name: '國1高雄鼎金系統', elevatedH: 2.2 },
        { lat: 22.6950, lon: 120.3720, name: '國10仁武交流道', elevatedH: 1.4 },
        { lat: 22.7150, lon: 120.4220, name: '國10燕巢系統', elevatedH: 1.2 },
        { lat: 22.7120, lon: 120.4980, name: '國3九如系統', elevatedH: 1.2 }
      ]
    },
    {
      id: 'conn_n3_jinshuiying_taitung',
      name: '林邊–浸水營–台東花東聯絡道 (國3⇄浸水營⇄台9⇄台11)',
      highway: '台1/台9 南迴浸水營聯絡道',
      roadNumber: '9',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 9.0,
      divided: false,
      subStepM: 75,
      waypoints: [
        { lat: 22.4520, lon: 120.5080, name: '國3林邊端', elevatedH: 0.8 },
        { lat: 22.4125, lon: 120.6655, name: '屏東大漢林道口 (浸水營)', elevatedH: 0.3 },
        { lat: 22.3715, lon: 120.8925, name: '台東大武溪出海口', elevatedH: 0.35 },
        { lat: 22.5820, lon: 120.9920, name: '太麻里海岸台9線', elevatedH: 0.4 },
        { lat: 22.7780, lon: 121.1240, name: '台東台9起點', elevatedH: 0.4 },
        { lat: 22.7555, lon: 121.1515, name: '台東富岡 (接台11)', elevatedH: 0.4 },
        { lat: 23.0480, lon: 121.1620, name: '關山縱谷台9線', elevatedH: 0.4 },
        { lat: 23.0992, lon: 121.1755, name: '海端初來 (接台20南橫)', elevatedH: 0.35 }
      ]
    },
    // --- 1:1 Interactive Taiwan Landmark Entrance Connector Avenues (stop cleanly outside clearRadius) ---
    {
      id: 'conn_landmark_cksmh',
      name: '中山南路–自由廣場迎賓大道 (中正紀念堂入口)',
      highway: '台北市中山南路 · 自由廣場牌樓入口',
      roadNumber: '1',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 12.0,
      divided: false,
      subStepM: 55,
      waypoints: [
        { lat: 25.0442, lon: 121.5182, name: '台北車站忠孝西路口', elevatedH: 0.25 },
        { lat: 25.0390, lon: 121.5188, name: '景福門中山南路', elevatedH: 0.25 },
        { lat: 25.0347, lon: 121.5194, name: '自由廣場牌樓西側迎賓口', elevatedH: 0.25 },
        { lat: 25.0315, lon: 121.5194, name: '中正紀念堂愛國東路口', elevatedH: 0.25 }
      ]
    },
    {
      id: 'conn_landmark_taipei101',
      name: '信義路五段–台北101廣場迎賓大道',
      highway: '台北市信義路五段 · 台北101廣場',
      roadNumber: '101',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 12.0,
      divided: false,
      subStepM: 55,
      waypoints: [
        { lat: 25.0329, lon: 121.5580, name: '信義基隆路口', elevatedH: 0.25 },
        { lat: 25.0329, lon: 121.5645, name: '台北101廣場南口', elevatedH: 0.25 },
        { lat: 25.0329, lon: 121.5698, name: '信義松仁路口', elevatedH: 0.25 }
      ]
    },
    {
      id: 'conn_landmark_npm',
      name: '至善路二段–國立故宮博物院迎賓大道',
      highway: '台北市至善路二段 · 國立故宮博物院',
      roadNumber: '2甲',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 10.5,
      divided: false,
      subStepM: 55,
      waypoints: [
        { lat: 25.0950, lon: 121.5425, name: '士林福林橋聯絡口', elevatedH: 0.30 },
        { lat: 25.0978, lon: 121.5456, name: '外雙溪至善路二段', elevatedH: 0.28 },
        { lat: 25.1009, lon: 121.5485, name: '故宮天下為公牌樓前', elevatedH: 0.28 }
      ]
    },
    {
      id: 'conn_landmark_longshan',
      name: '廣州街–萬華龍山寺迎賓聯絡道',
      highway: '台北市廣州街 · 萬華龍山寺',
      roadNumber: '3',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 10.0,
      divided: false,
      subStepM: 50,
      waypoints: [
        { lat: 25.0363, lon: 121.5065, name: '中華桂林路口', elevatedH: 0.25 },
        { lat: 25.0363, lon: 121.4999, name: '萬華龍山寺山門廣場前', elevatedH: 0.25 },
        { lat: 25.0363, lon: 121.4945, name: '環河南路萬華段', elevatedH: 0.25 }
      ]
    },
    {
      id: 'conn_landmark_chihkan',
      name: '民族路二段–台南赤崁樓古蹟聯絡道',
      highway: '台南市民族路二段 · 赤崁樓',
      roadNumber: '17',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 10.0,
      divided: false,
      subStepM: 50,
      waypoints: [
        { lat: 22.9965, lon: 120.2140, name: '台南車站成功民族聯絡口', elevatedH: 0.25 },
        { lat: 22.9965, lon: 120.2025, name: '台南赤崁樓庭園入口前', elevatedH: 0.25 },
        { lat: 22.9965, lon: 120.1975, name: '府城西門圓環', elevatedH: 0.25 }
      ]
    },
    {
      id: 'conn_landmark_kmc',
      name: '海邊路–高雄流行音樂中心亞灣聯絡道',
      highway: '高雄市海邊路 · 流行音樂中心',
      roadNumber: '17',
      category: 'connector',
      shieldType: 'provincial',
      surface: 'asphalt',
      offroad: false,
      widthM: 11.0,
      divided: false,
      subStepM: 55,
      waypoints: [
        { lat: 22.6208, lon: 120.2945, name: '高雄五福三路亞灣口', elevatedH: 0.25 },
        { lat: 22.6200, lon: 120.2886, name: '高雄流行音樂中心北東口', elevatedH: 0.25 },
        { lat: 22.6172, lon: 120.2895, name: '亞灣海邊路親水段', elevatedH: 0.25 }
      ]
    }
  ];

  // Compute accurate heading (0 = -Z North, fx = -sin(hdg), fz = -cos(hdg)) between two GPS points
  function computeBearingDeg(lat1, lon1, lat2, lon2) {
    const midLatRad = ((lat1 + lat2) * 0.5) * Math.PI / 180;
    const dx = (lon2 - lon1) * Math.cos(midLatRad) * 111320;
    const dz = (lat1 - lat2) * 110772;
    const rad = Math.atan2(-dx, -dz);
    return Math.round(((rad * 180 / Math.PI) % 360 + 360) % 360);
  }

  function routeBearingAt(routeId, lat, lon) {
    const route = TAIWAN_SCENIC_ROUTES.find((r) => r.id === routeId);
    if (!route || route.waypoints.length < 2) return 0;
    let bestIdx = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < route.waypoints.length; i++) {
      const wp = route.waypoints[i];
      const d2 = (wp.lat - lat) * (wp.lat - lat) + (wp.lon - lon) * (wp.lon - lon);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    const i0 = bestIdx >= route.waypoints.length - 1 ? route.waypoints.length - 2 : bestIdx;
    const a = route.waypoints[i0];
    const b = route.waypoints[i0 + 1];
    return computeBearingDeg(a.lat, a.lon, b.lat, b.lon);
  }

  // Teleport dropdown spots for Taiwan scenic highways, expressways & Central Mountain 4x4 off-road trails
  const SCENIC_DRIVE_SPOTS = [
    // --- Expressways & Scenic Provincial / Alpine Highways ---
    {
      id: 'tw_n3_muzha',
      label: '🛣️ 國道3號 福爾摩沙高速 · 木柵高架',
      lat: 24.9852, lon: 121.5840,
      hdg: routeBearingAt('n3_formosa', 24.9852, 121.5840),
      highway: '國道3號 福爾摩沙高速公路',
      surface: 'asphalt', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_n3_gaoping',
      label: '🌉 國道3號 · 高屏溪斜張橋',
      lat: 22.7712, lon: 120.4535,
      hdg: routeBearingAt('n3_formosa', 22.7712, 120.4535),
      highway: '國道3號 高屏溪斜張橋',
      surface: 'asphalt', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_n5_yilan',
      label: '🛣️ 國道5號 蔣渭水高速 · 宜蘭平原高架',
      lat: 24.8325, lon: 121.7920,
      hdg: routeBearingAt('n5_yilan', 24.8325, 121.7920),
      highway: '國道5號 蔣渭水高速公路',
      surface: 'asphalt', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_14a_cingjing',
      label: '🏔️ 台14甲 · 清境農場山道',
      lat: 24.0578, lon: 121.1632,
      hdg: routeBearingAt('tw_14a_wuling', 24.0578, 121.1632),
      highway: '台14甲線 清境農場',
      surface: 'mountain_pass', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_14a_wuling',
      label: '🏔️ 台14甲 · 合歡山武嶺 3275m (公路最高點)',
      lat: 24.1370, lon: 121.2757,
      hdg: routeBearingAt('tw_14a_wuling', 24.1370, 121.2757),
      highway: '台14甲線 合歡山武嶺 3275m',
      surface: 'mountain_pass', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_8_taroko',
      label: '⛰️ 台8線 中橫 · 太魯閣峽谷長春祠',
      lat: 24.1620, lon: 121.6020,
      hdg: routeBearingAt('tw_8_taroko', 24.1620, 121.6020),
      highway: '台8線 中橫太魯閣峽谷',
      surface: 'mountain_pass', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_8_dayuling',
      label: '⛰️ 台8線 中橫 · 大禹嶺雲海段',
      lat: 24.1805, lon: 121.3148,
      hdg: routeBearingAt('tw_8_taroko', 24.1805, 121.3148),
      highway: '台8線 中橫大禹嶺',
      surface: 'mountain_pass', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_9_qingshui',
      label: '🌊 台9線 蘇花 · 清水斷崖觀景段',
      lat: 24.2225, lon: 121.6930,
      hdg: routeBearingAt('tw_9_suhua_huadong', 24.2225, 121.6930),
      highway: '台9線 蘇花清水斷崖',
      surface: 'mountain_pass', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_9_chishang',
      label: '🌾 台9線 花東縱谷 · 池上段',
      lat: 23.1240, lon: 121.2155,
      hdg: routeBearingAt('tw_9_suhua_huadong', 23.1240, 121.2155),
      highway: '台9線 花東縱谷公路',
      surface: 'asphalt', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_11_sanxiantai',
      label: '🌊 台11線 · 太平洋東海岸 (三仙台)',
      lat: 23.1245, lon: 121.4045,
      hdg: routeBearingAt('tw_11_eastcoast', 23.1245, 121.4045),
      highway: '台11線 太平洋東海岸',
      surface: 'asphalt', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_18_alishan',
      label: '🌲 台18線 · 阿里山森林公路神木區',
      lat: 23.5112, lon: 120.8065,
      hdg: routeBearingAt('tw_18_alishan', 23.5112, 120.8065),
      highway: '台18線 阿里山公路',
      surface: 'mountain_pass', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_20_yakou',
      label: '🏔️ 台20線 · 南橫埡口 2722m',
      lat: 23.2675, lon: 120.9592,
      hdg: routeBearingAt('tw_20_nanhung', 23.2675, 120.9592),
      highway: '台20線 南橫埡口 2722m',
      surface: 'mountain_pass', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_21_sunmoon',
      label: '🏞️ 台21線 新中橫 · 日月潭伊達邵',
      lat: 23.8665, lon: 120.9155,
      hdg: routeBearingAt('tw_21_xinzhongheng', 23.8665, 120.9155),
      highway: '台21線 日月潭→塔塔加新中橫',
      surface: 'mountain_pass', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_21_tataka',
      label: '🏔️ 台21線 新中橫 · 玉山塔塔加',
      lat: 23.4870, lon: 120.8895,
      hdg: routeBearingAt('tw_21_xinzhongheng', 23.4870, 120.8895),
      highway: '台21線 塔塔加新中橫',
      surface: 'mountain_pass', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_7_beihung',
      label: '🌉 台7線 北橫 · 巴陵大橋峽谷',
      lat: 24.6775, lon: 121.3792,
      hdg: routeBearingAt('tw_7_beihung', 24.6775, 121.3792),
      highway: '台7線 北橫公路',
      surface: 'mountain_pass', offroad: false, group: '台灣風景省道與公路'
    },
    {
      id: 'tw_2a_yangjin',
      label: '🌋 陽金公路 · 陽明山小油坑',
      lat: 25.1765, lon: 121.5475,
      hdg: routeBearingAt('tw_2a_yangjin', 25.1765, 121.5475),
      highway: '陽金公路 (台2甲線)',
      surface: 'mountain_pass', offroad: false, group: '台灣風景省道與公路'
    },

    // --- Central Mountain Range 4x4 Off-Road Trails ---
    {
      id: 'tw_offroad_danda',
      label: '🚙 丹大林道越野 (孫海橋→七彩湖)',
      lat: 23.7765, lon: 121.1155,
      hdg: routeBearingAt('offroad_danda', 23.7765, 121.1155),
      highway: '丹大林道越野 (4x4)',
      surface: 'gravel_offroad', offroad: true, group: '中央山脈越野林道'
    },
    {
      id: 'tw_offroad_junda',
      label: '🚙 郡大林道越野 (望鄉→郡大山)',
      lat: 23.5955, lon: 120.9385,
      hdg: routeBearingAt('offroad_junda', 23.5955, 120.9385),
      highway: '郡大林道越野 (4x4)',
      surface: 'gravel_offroad', offroad: true, group: '中央山脈越野林道'
    },
    {
      id: 'tw_offroad_nenggao',
      label: '🚙 能高越嶺越野道 (雲海→天池山莊)',
      lat: 24.0435, lon: 121.2295,
      hdg: routeBearingAt('offroad_nenggao', 24.0435, 121.2295),
      highway: '能高越嶺越野道 (4x4)',
      surface: 'gravel_offroad', offroad: true, group: '中央山脈越野林道'
    },
    {
      id: 'tw_offroad_lixing',
      label: '🚙 力行產業道路 (霧社→翠巒越野段)',
      lat: 24.1325, lon: 121.1745,
      hdg: routeBearingAt('offroad_lixing', 24.1325, 121.1745),
      highway: '力行產業道路 (4x4 泥濘碎石)',
      surface: 'gravel_offroad', offroad: true, group: '中央山脈越野林道'
    },
    {
      id: 'tw_offroad_jinshuiying',
      label: '🚙 浸水營越野古道 (中央山脈南端)',
      lat: 22.4015, lon: 120.7685,
      hdg: routeBearingAt('offroad_jinshuiying', 22.4015, 120.7685),
      highway: '浸水營越野古道 (4x4)',
      surface: 'gravel_offroad', offroad: true, group: '中央山脈越野林道'
    },
    {
      id: 'tw_offroad_dasyueshan',
      label: '🚙 大雪山林道 (鞍馬山→230林道)',
      lat: 24.2555, lon: 120.9985,
      hdg: routeBearingAt('offroad_dasyueshan', 24.2555, 120.9985),
      highway: '大雪山林道 (4x4)',
      surface: 'gravel_offroad', offroad: true, group: '中央山脈越野林道'
    }
  ];

  // Runtime state
  const scenicRoutesData = [];
  const scenicSegments = [];
  const scenicBuckets = new Map();
  const nlscSegments = [];
  const nlscBuckets = new Map();

  let scenicBuilt = false;
  let nlscIndexed = false;
  let nlscPolylineCount = 0;
  let nlscLoadPromise = null;
  let nlscJustIndexed = false;

  let lastLonLatToWorld = null;
  let lastRenderedGround = null;
  let lastBuildPos = { x: 1e9, z: 1e9 };
  let lastBuildGroundY = -1e9;
  let streamGroup = null;
  let renderedScenicSegments = 0;
  let renderedNlscSegments = 0;

  let sharedMats = null;
  let sharedGeos = null;
  const signTexCache = new Map();

  function bucketKey(bx, bz) {
    return bx + '_' + bz;
  }

  function addSegToBucket(buckets, seg) {
    const minBx = Math.floor(Math.min(seg.ax, seg.bx) / BUCKET_SIZE);
    const maxBx = Math.floor(Math.max(seg.ax, seg.bx) / BUCKET_SIZE);
    const minBz = Math.floor(Math.min(seg.az, seg.bz) / BUCKET_SIZE);
    const maxBz = Math.floor(Math.max(seg.az, seg.bz) / BUCKET_SIZE);
    for (let bx = minBx; bx <= maxBx; bx++) {
      for (let bz = minBz; bz <= maxBz; bz++) {
        const key = bucketKey(bx, bz);
        let list = buckets.get(key);
        if (!list) {
          list = [];
          buckets.set(key, list);
        }
        list.push(seg);
      }
    }
  }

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

  function getGlobalNlscData() {
    if (typeof taiwanHighways !== 'undefined' && Array.isArray(taiwanHighways)) return taiwanHighways;
    if (typeof root !== 'undefined' && Array.isArray(root.taiwanHighways)) return root.taiwanHighways;
    if (typeof globalThis !== 'undefined' && Array.isArray(globalThis.taiwanHighways)) return globalThis.taiwanHighways;
    return null;
  }

  function indexNlscSegments(lonLatToWorld) {
    if (nlscIndexed) return true;
    const data = getGlobalNlscData();
    if (!data || !data.length || typeof lonLatToWorld !== 'function') return false;

    nlscSegments.length = 0;
    nlscBuckets.clear();
    nlscPolylineCount = data.length;

    for (let i = 0; i < data.length; i++) {
      const entry = data[i];
      if (!entry || entry.length < 3) continue;
      const widthM = Number(entry[0]) || 10;
      const flags = Number(entry[1]) || 0;
      const coords = entry[2];
      if (!coords || coords.length < 4) continue;

      const roadW = Math.max(8, Math.min(20, widthM)) + 1.8;
      const isBridge = (flags & 1) !== 0;
      let polySegIdx = 0;

      // Project raw GIS vertices then apply Chaikin arc-rounding on bends so NLSC roads curve smoothly
      let pts = [];
      for (let j = 0; j < coords.length; j += 2) {
        const pt = lonLatToWorld(coords[j + 1], coords[j]);
        if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.z)) continue;
        if (pts.length > 0) {
          const prev = pts[pts.length - 1];
          const d = Math.hypot(pt.x - prev.x, pt.z - prev.z);
          if (d < 3.0 || d > 5000) continue;
        }
        pts.push({ x: pt.x, z: pt.z });
      }
      if (pts.length < 2) continue;

      if (pts.length >= 3) {
        for (let pass = 0; pass < 2; pass++) {
          const next = [pts[0]];
          for (let k = 0; k < pts.length - 1; k++) {
            const pA = pts[k], pB = pts[k + 1];
            const segD = Math.hypot(pB.x - pA.x, pB.z - pA.z);
            if (segD > 16) {
              // Limit corner cuts so long GIS chords do not shift bends across city blocks.
              const trim = Math.min(0.25, roadW / segD);
              next.push({ x: pA.x + (pB.x - pA.x) * trim, z: pA.z + (pB.z - pA.z) * trim });
              next.push({ x: pB.x + (pA.x - pB.x) * trim, z: pB.z + (pA.z - pB.z) * trim });
            } else if (k > 0) {
              next.push(pA);
            }
          }
          next.push(pts[pts.length - 1]);
          pts = next;
        }
      }

      for (let j = 0; j < pts.length - 1; j++) {
        const a = pts[j];
        const b = pts[j + 1];

        const fullDx = b.x - a.x;
        const fullDz = b.z - a.z;
        const fullLen = Math.hypot(fullDx, fullDz);
        if (fullLen < 4.0 || fullLen > 5000) continue;

        const pieces = fullLen > NLSC_MAX_SEG_LEN ? Math.ceil(fullLen / NLSC_MAX_SEG_LEN) : 1;
        for (let p = 0; p < pieces; p++) {
          const t0 = p / pieces;
          const t1 = (p + 1) / pieces;
          const ax = a.x + fullDx * t0;
          const az = a.z + fullDz * t0;
          const bx = a.x + fullDx * t1;
          const bz = a.z + fullDz * t1;
          const dx = bx - ax;
          const dz = bz - az;
          const len = Math.hypot(dx, dz);
          if (len < 4.0) continue;

          const seg = {
            idx: nlscSegments.length,
            polyId: i,
            polySegIdx: polySegIdx++,
            ax, az, bx, bz,
            mx: (ax + bx) * 0.5,
            mz: (az + bz) * 0.5,
            ya: 0, yb: 0, my: 0, slope: 0,
            groundSampled: false,
            dx, dz, len,
            yaw: Math.atan2(dx, dz),
            southHdg: Math.atan2(-dx, -dz),
            width: roadW,
            halfW: roadW * 0.5,
            isBridge: false,
            elevOffset: 0.22,
            surface: 'asphalt',
            roadName: isBridge ? '台灣省道/聯絡道' : (widthM >= 12 ? '台灣快速公路/國道網路' : '台灣聯絡道路網路')
          };
          nlscSegments.push(seg);
          addSegToBucket(nlscBuckets, seg);
        }
      }
    }

    nlscIndexed = nlscSegments.length > 0;
    if (nlscIndexed) nlscJustIndexed = true;
    return nlscIndexed;
  }

  function ensureNlscLoaded(lonLatToWorld, renderedGround) {
    if (typeof lonLatToWorld === 'function') lastLonLatToWorld = lonLatToWorld;
    if (typeof renderedGround === 'function') lastRenderedGround = renderedGround;

    const existing = getGlobalNlscData();
    if (existing) {
      if (lastLonLatToWorld && !nlscIndexed) {
        indexNlscSegments(lastLonLatToWorld);
      }
      return Promise.resolve(true);
    }

    if (nlscLoadPromise) return nlscLoadPromise;

    if (typeof document === 'undefined' || !document.head) {
      return Promise.resolve(false);
    }

    // Check if script tag already exists in DOM
    const scripts = document.scripts || document.getElementsByTagName('script');
    for (let i = 0; i < scripts.length; i++) {
      const src = scripts[i].getAttribute ? (scripts[i].getAttribute('src') || '') : (scripts[i].src || '');
      if (src.indexOf('taiwan-highways.js') !== -1) {
        nlscLoadPromise = new Promise((resolve) => {
          const check = () => {
            if (getGlobalNlscData()) {
              if (lastLonLatToWorld && !nlscIndexed) indexNlscSegments(lastLonLatToWorld);
              resolve(true);
            } else {
              resolve(false);
            }
          };
          scripts[i].addEventListener?.('load', check, { once: true });
          scripts[i].addEventListener?.('error', () => resolve(false), { once: true });
          setTimeout(check, 2500);
        });
        return nlscLoadPromise;
      }
    }

    nlscLoadPromise = new Promise((resolve) => {
      try {
        const script = document.createElement('script');
        script.src = 'taiwan-highways.js?v=1';
        script.async = true;
        script.onload = () => {
          if (lastLonLatToWorld && !nlscIndexed) {
            indexNlscSegments(lastLonLatToWorld);
          }
          resolve(Boolean(getGlobalNlscData()));
        };
        script.onerror = () => {
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('[SkyboundTaiwanRoads] taiwan-highways.js unavailable, continuing with scenic network');
          }
          resolve(false);
        };
        document.head.appendChild(script);
      } catch (err) {
        resolve(false);
      }
    });

    return nlscLoadPromise;
  }

  function updateSegmentElevation(seg, renderedGround) {
    if (typeof renderedGround !== 'function') {
      seg.ya = seg.elevOffset;
      seg.yb = seg.elevOffset;
      seg.my = seg.elevOffset;
      seg.groundMid = 0;
      seg.slope = 0;
      seg.actualElevOffset = seg.elevOffset;
      seg.groundSampled = true;
      return;
    }
    const ga = renderedGround(seg.ax, seg.az);
    const gb = renderedGround(seg.bx, seg.bz);
    const baseA = Number.isFinite(ga) ? ga : 0;
    const baseB = Number.isFinite(gb) ? gb : 0;
    const elevA = Number.isFinite(seg.elevA) ? seg.elevA : seg.elevOffset;
    const elevB = Number.isFinite(seg.elevB) ? seg.elevB : seg.elevOffset;
    seg.ya = baseA + elevA;
    seg.yb = baseB + elevB;
    seg.groundMid = (baseA + baseB) * 0.5;
    seg.my = (seg.ya + seg.yb) * 0.5;
    seg.slope = Math.atan2(seg.yb - seg.ya, seg.len || 1);
    seg.actualElevOffset = seg.my - seg.groundMid;
    seg.groundSampled = true;
  }

  function syncScenicSegmentFromNodes(routeData, seg) {
    const na = routeData.nodes[seg.nodeA];
    const nb = routeData.nodes[seg.nodeB];
    if (!na || !nb) return;
    seg.ya = na.smoothY;
    seg.yb = nb.smoothY;
    seg.groundMid = (na.groundY + nb.groundY) * 0.5;
    seg.my = (seg.ya + seg.yb) * 0.5;
    seg.slope = Math.atan2(seg.yb - seg.ya, seg.len || 1);
    seg.actualElevOffset = seg.my - seg.groundMid;
    seg.groundSampled = true;
  }

  // 8-pass parabolic vertical-curve smoother with full cross-slope shoulder + convex crest clearance:
  // creates smooth real-world highway crest/sag arcs while guaranteeing terrain never pokes through.
  function smoothScenicWindow(routeData, startNode, endNode, renderedGround) {
    if (!routeData || !routeData.nodes.length) return;
    const nodes = routeData.nodes;
    const nLen = nodes.length;
    const lo = Math.max(0, startNode - 14);
    const hi = Math.min(nLen - 1, endNode + 14);
    const count = hi - lo + 1;
    if (count <= 0) return;

    const hasGround = typeof renderedGround === 'function';
    const route = routeData.route || {};
    const halfW = (route.widthM || 9.0) * 0.5;
    const shoulderSpan = halfW + 2.4;
    const clearPad = route.surface === 'mountain_pass'
      ? 0.92
      : (route.surface === 'gravel_offroad' ? 0.65 : 0.72);

    const yBuf = new Float64Array(count);
    const minClear = new Float64Array(count);
    const tmp = new Float64Array(count);

    const sampleCrossMax = (px, pz, rx, rz) => {
      if (!hasGround) return 0;
      const gC = renderedGround(px, pz);
      const gL = renderedGround(px - rx * shoulderSpan, pz - rz * shoulderSpan);
      const gR = renderedGround(px + rx * shoulderSpan, pz + rz * shoulderSpan);
      let m = Number.isFinite(gC) ? gC : 0;
      if (Number.isFinite(gL) && gL > m) m = gL;
      if (Number.isFinite(gR) && gR > m) m = gR;
      return m;
    };

    for (let k = 0; k < count; k++) {
      const nd = nodes[lo + k];
      const g = hasGround ? renderedGround(nd.x, nd.z) : nd.groundY;
      const baseG = Number.isFinite(g) ? g : 0;
      nd.groundY = baseG;
      const crossMax = hasGround ? sampleCrossMax(nd.x, nd.z, nd.rx, nd.rz) : baseG;
      minClear[k] = crossMax + clearPad;
      yBuf[k] = Math.max(baseG + nd.elevatedH, minClear[k]);
    }

    // Lift sharp V-gorge dips into smooth alpine bridge chords before smoothing
    if (hasGround && count >= 7) {
      for (let k = 3; k < count - 3; k++) {
        const chordY = (nodes[lo + k - 3].groundY + nodes[lo + k + 3].groundY) * 0.5;
        const dip = chordY - nodes[lo + k].groundY;
        if (dip > 4.5) {
          const bridgeH = Math.max(nodes[lo + k].elevatedH, Math.min(26, dip - 1.2));
          yBuf[k] = Math.max(yBuf[k], nodes[lo + k].groundY + bridgeH);
        }
      }
    }

    // 8 passes of parabolic [0.25, 0.5, 0.25] vertical curve smoothing while preserving strict terrain clearance
    for (let pass = 0; pass < 8; pass++) {
      tmp[0] = yBuf[0];
      tmp[count - 1] = yBuf[count - 1];
      for (let k = 1; k < count - 1; k++) {
        tmp[k] = 0.25 * yBuf[k - 1] + 0.5 * yBuf[k] + 0.25 * yBuf[k + 1];
      }
      for (let k = 0; k < count; k++) {
        yBuf[k] = Math.max(tmp[k], minClear[k]);
      }
    }

    // Convex ridge chord clearance: ensure intermediate points (t=0.25, 0.5, 0.75) along each segment
    // never let terrain poke above the linear ribbon chord between adjacent nodes.
    if (hasGround && count >= 2) {
      for (let k = 0; k < count - 1; k++) {
        const nA = nodes[lo + k];
        const nB = nodes[lo + k + 1];
        const rxMid = (nA.rx + nB.rx) * 0.5;
        const rzMid = (nA.rz + nB.rz) * 0.5;
        const rl = Math.hypot(rxMid, rzMid) || 1;
        const ux = rxMid / rl, uz = rzMid / rl;
        let maxDeficit = 0;
        for (const t of [0.25, 0.5, 0.75]) {
          const px = nA.x + (nB.x - nA.x) * t;
          const pz = nA.z + (nB.z - nA.z) * t;
          const reqY = sampleCrossMax(px, pz, ux, uz) + clearPad;
          const chordY = yBuf[k] + (yBuf[k + 1] - yBuf[k]) * t;
          const deficit = reqY - chordY;
          if (deficit > maxDeficit) maxDeficit = deficit;
        }
        if (maxDeficit > 0) {
          yBuf[k] += maxDeficit + 0.08;
          yBuf[k + 1] += maxDeficit + 0.08;
        }
      }
    }

    for (let k = 0; k < count; k++) {
      nodes[lo + k].smoothY = yBuf[k];
      nodes[lo + k].groundSampled = hasGround;
    }

    const segs = routeData.segments;
    const segLo = Math.max(0, lo);
    const segHi = Math.min(segs.length - 1, hi);
    for (let i = segLo; i <= segHi; i++) {
      syncScenicSegmentFromNodes(routeData, segs[i]);
    }
  }

  function ensureScenicBuilt(lonLatToWorld, renderedGround) {
    if (typeof lonLatToWorld === 'function') lastLonLatToWorld = lonLatToWorld;
    if (typeof renderedGround === 'function') lastRenderedGround = renderedGround;
    if (scenicBuilt && scenicSegments.length > 0) return true;
    const proj = typeof lastLonLatToWorld === 'function'
      ? lastLonLatToWorld
      : (typeof root !== 'undefined' && typeof root.geoPoint === 'function'
        ? (lon, lat) => root.geoPoint(lat, lon)
        : null);
    if (typeof proj !== 'function') return false;
    lastLonLatToWorld = proj;

    scenicRoutesData.length = 0;
    scenicSegments.length = 0;
    scenicBuckets.clear();

    const allScenicRoutes = TAIWAN_SCENIC_ROUTES.concat(TAIWAN_INTERCHANGE_CONNECTORS);
    for (let r = 0; r < allScenicRoutes.length; r++) {
      const route = allScenicRoutes[r];
      const worldPts = route.waypoints.map((w) => {
        const p = proj(w.lon, w.lat);
        return {
          x: p.x,
          z: p.z,
          name: w.name,
          elevatedH: w.elevatedH || (route.offroad ? 0.22 : 0.35),
          summit: Boolean(w.summit)
        };
      });

      const dense = [];
      // Dense ~22m spline subdivision so every mountain curve & expressway bend forms a smooth circular arc
      const stepTarget = Math.min(24, Math.max(16, (route.subStepM || 55) * 0.42));
      for (let i = 0; i < worldPts.length - 1; i++) {
        const p0 = worldPts[Math.max(0, i - 1)];
        const p1 = worldPts[i];
        const p2 = worldPts[i + 1];
        const p3 = worldPts[Math.min(worldPts.length - 1, i + 2)];
        const dist = Math.hypot(p2.x - p1.x, p2.z - p1.z);
        const subSteps = Math.max(4, Math.round(dist / stepTarget));
        for (let s = 0; s < subSteps; s++) {
          const t = s / subSteps;
          dense.push({
            x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
            z: catmullRom(p0.z, p1.z, p2.z, p3.z, t),
            elevatedH: Math.max(0.2, catmullRom(p0.elevatedH, p1.elevatedH, p2.elevatedH, p3.elevatedH, t)),
            waypointName: t < 0.3 ? p1.name : (t > 0.7 ? p2.name : `${p1.name} – ${p2.name}`),
            isNode: s === 0,
            isSummit: s === 0 && Boolean(p1.summit)
          });
        }
      }
      const lastW = worldPts[worldPts.length - 1];
      dense.push({
        x: lastW.x,
        z: lastW.z,
        elevatedH: Math.max(0.2, lastW.elevatedH),
        waypointName: lastW.name,
        isNode: true,
        isSummit: Boolean(lastW.summit)
      });

      // Build shared polyline nodes & smooth horizontal right-vectors
      const nodes = [];
      for (let i = 0; i < dense.length; i++) {
        const pt = dense[i];
        if (nodes.length > 0) {
          const prev = nodes[nodes.length - 1];
          if (Math.hypot(pt.x - prev.x, pt.z - prev.z) < 1.0) continue;
        }
        nodes.push({
          x: pt.x,
          z: pt.z,
          elevatedH: pt.elevatedH,
          groundY: 0,
          smoothY: pt.elevatedH,
          groundSampled: false,
          rx: 1,
          rz: 0,
          waypointName: pt.waypointName,
          isNode: pt.isNode,
          isSummit: pt.isSummit
        });
      }

      for (let i = 0; i < nodes.length; i++) {
        let rx = 0, rz = 0;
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

      const routeData = { routeIdx: r, route, nodes, segments: [] };
      const halfW = route.widthM * 0.5;
      for (let i = 0; i < nodes.length - 1; i++) {
        const a = nodes[i];
        const b = nodes[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 1.0) continue;

        const seg = {
          idx: scenicSegments.length,
          routeIdx: r,
          localIdx: routeData.segments.length,
          nodeA: i,
          nodeB: i + 1,
          routeId: route.id,
          routeName: route.name,
          highway: route.highway,
          roadNumber: route.roadNumber,
          category: route.category,
          shieldType: route.shieldType,
          surface: route.surface,
          offroad: route.offroad,
          divided: Boolean(route.divided),
          width: route.widthM,
          halfW,
          ax: a.x, az: a.z, bx: b.x, bz: b.z,
          mx: (a.x + b.x) * 0.5,
          mz: (a.z + b.z) * 0.5,
          elevA: a.elevatedH,
          elevB: b.elevatedH,
          elevOffset: (a.elevatedH + b.elevatedH) * 0.5,
          actualElevOffset: (a.elevatedH + b.elevatedH) * 0.5,
          ya: a.smoothY, yb: b.smoothY, my: (a.smoothY + b.smoothY) * 0.5,
          groundMid: 0, slope: 0,
          groundSampled: false,
          dx, dz, len,
          yaw: Math.atan2(dx, dz),
          southHdg: Math.atan2(-dx, -dz),
          waypointName: a.waypointName,
          isNode: a.isNode,
          isSummit: a.isSummit
        };
        routeData.segments.push(seg);
        scenicSegments.push(seg);
        addSegToBucket(scenicBuckets, seg);
      }

      scenicRoutesData.push(routeData);
      if (typeof lastRenderedGround === 'function' && nodes.length > 0) {
        smoothScenicWindow(routeData, 0, nodes.length - 1, lastRenderedGround);
      }
    }

    scenicBuilt = scenicSegments.length > 0;
    return scenicBuilt;
  }

  function findNearestInBuckets(buckets, x, z, maxDist, surfaceCheck) {
    if (!buckets || buckets.size === 0) return null;
    const bRad = Math.max(1, Math.ceil(maxDist / BUCKET_SIZE));
    const bkx = Math.floor(x / BUCKET_SIZE);
    const bkz = Math.floor(z / BUCKET_SIZE);
    let best = null;
    let bestD2 = maxDist * maxDist;
    let bestT = 0.5;
    let bestLat = 0;

    for (let ox = -bRad; ox <= bRad; ox++) {
      for (let oz = -bRad; oz <= bRad; oz++) {
        const list = buckets.get(bucketKey(bkx + ox, bkz + oz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const seg = list[i];
          const limit = (seg.halfW || 6) + 2.5;
          const apx = x - seg.ax;
          const apz = z - seg.az;
          const l2 = seg.dx * seg.dx + seg.dz * seg.dz;
          const t = Math.max(0, Math.min(1, (apx * seg.dx + apz * seg.dz) / (l2 || 1)));
          const px = seg.ax + seg.dx * t;
          const pz = seg.az + seg.dz * t;
          const rx = x - px;
          const rz = z - pz;
          const d2 = rx * rx + rz * rz;
          const effectiveMax2 = surfaceCheck ? Math.min(bestD2, limit * limit) : bestD2;
          if (d2 < effectiveMax2) {
            bestD2 = d2;
            best = seg;
            bestT = t;
            bestLat = (rx * seg.dz - rz * seg.dx) / (seg.len || 1);
          }
        }
      }
    }
    if (!best) return null;
    return { seg: best, dist: Math.sqrt(bestD2), t: bestT, lateral: bestLat };
  }

  function isNearBucketRoad(buckets, x, z, extraMarginM, useHalfWidth) {
    if (!buckets || buckets.size === 0) return false;
    const margin = Number.isFinite(extraMarginM) ? extraMarginM : 16;
    const maxReach = (useHalfWidth ? 16 : 0) + Math.max(0, margin);
    const bRad = Math.max(1, Math.ceil(maxReach / BUCKET_SIZE));
    const bkx = Math.floor(x / BUCKET_SIZE);
    const bkz = Math.floor(z / BUCKET_SIZE);

    for (let ox = -bRad; ox <= bRad; ox++) {
      for (let oz = -bRad; oz <= bRad; oz++) {
        const list = buckets.get(bucketKey(bkx + ox, bkz + oz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const seg = list[i];
          const lim = (useHalfWidth ? (seg.halfW || 5) : 0) + margin;
          if (lim <= 0) continue;
          const apx = x - seg.ax;
          const apz = z - seg.az;
          const l2 = seg.dx * seg.dx + seg.dz * seg.dz;
          const t = Math.max(0, Math.min(1, (apx * seg.dx + apz * seg.dz) / (l2 || 1)));
          const rx = x - (seg.ax + seg.dx * t);
          const rz = z - (seg.az + seg.dz * t);
          if (rx * rx + rz * rz <= lim * lim) return true;
        }
      }
    }
    return false;
  }

  function isNearScenicRoute(x, z, marginM = 55) {
    if (!scenicBuilt && typeof root !== 'undefined' && typeof root.geoPoint === 'function') {
      ensureScenicBuilt(null, lastRenderedGround);
    }
    return isNearBucketRoad(scenicBuckets, x, z, marginM, false);
  }

  function isNearRoad(x, z, extraMarginM = 16) {
    const margin = Number.isFinite(extraMarginM) ? extraMarginM : 16;
    if (!scenicBuilt && typeof root !== 'undefined' && typeof root.geoPoint === 'function') {
      ensureScenicBuilt(null, lastRenderedGround);
    }
    // 1. Check Taiwan National Freeway No. 1 (N1)
    const n1 = typeof root !== 'undefined' ? root.SkyboundTaiwanN1Freeway : null;
    if (n1 && typeof n1.isNearRoad === 'function' && n1.isNearRoad(x, z, margin)) {
      return true;
    }
    // 2. Check all 17 TAIWAN_SCENIC_ROUTES (expressways, alpine highways, off-road trails)
    if (scenicBuilt && isNearBucketRoad(scenicBuckets, x, z, margin, true)) {
      return true;
    }
    // 3. Check full NLSC Taiwan road network
    if (nlscIndexed && isNearBucketRoad(nlscBuckets, x, z, margin, true)) {
      return true;
    }
    return false;
  }

  function findNearestScenicSegment(x, z, maxDist = 80) {
    if (!scenicBuilt && typeof root !== 'undefined' && typeof root.geoPoint === 'function') {
      ensureScenicBuilt(null, lastRenderedGround);
    }
    return scenicBuilt ? findNearestInBuckets(scenicBuckets, x, z, maxDist, false) : null;
  }

  function sampleRoadSurface(x, z) {
    // 1. Check high-precision scenic highways, interchange connectors & Central Mountain off-road trails first
    let hit = scenicBuilt ? findNearestInBuckets(scenicBuckets, x, z, 20, true) : null;
    if (hit) {
      const s = hit.seg;
      const routeData = scenicRoutesData[s.routeIdx];
      if (lastRenderedGround && routeData && (!s.groundSampled || !routeData.nodes[s.nodeA]?.groundSampled)) {
        smoothScenicWindow(routeData, s.nodeA, s.nodeB, lastRenderedGround);
      }
      const interpY = s.ya + (s.yb - s.ya) * hit.t;
      const spec = SURFACE_PROPS[s.surface] || SURFACE_PROPS.asphalt;
      const elevNow = Math.max(s.actualElevOffset || s.elevOffset || 0, Number.isFinite(s.groundMid) ? (interpY - s.groundMid) : 0);
      return {
        onRoad: true,
        deckY: interpY + 0.14,
        surfaceType: spec.surfaceType,
        gripMul: spec.gripMul,
        roadName: `${s.highway}${s.waypointName ? ' · ' + s.waypointName : ''}`,
        elevatedH: elevNow,
        halfW: s.halfW || 5.0,
        lateral: hit.lateral,
        seg: s
      };
    }

    // 2. Fall back to full Taiwan NLSC road spatial hash grid
    hit = nlscIndexed ? findNearestInBuckets(nlscBuckets, x, z, 16, true) : null;
    if (hit) {
      const s = hit.seg;
      if (lastRenderedGround && !s.groundSampled) {
        updateSegmentElevation(s, lastRenderedGround);
      }
      const interpY = s.ya + (s.yb - s.ya) * hit.t;
      return {
        onRoad: true,
        deckY: interpY + 0.14,
        surfaceType: 'asphalt',
        gripMul: SURFACE_PROPS.asphalt.gripMul,
        roadName: s.roadName || '台灣公路網路',
        elevatedH: 0.22,
        halfW: s.halfW || 5.0,
        lateral: hit.lateral,
        seg: s
      };
    }

    return {
      onRoad: false,
      deckY: -1e6,
      surfaceType: 'offroad',
      gripMul: SURFACE_PROPS.offroad.gripMul,
      roadName: '',
      elevatedH: 0,
      halfW: 0,
      lateral: 0,
      seg: null
    };
  }

  // --- Procedural PBR Textures & Authentic Taiwan Road Shields ---
  function makeDirtTrackTexture(THREE) {
    if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    if (!g) return null;

    g.fillStyle = '#6f5338';
    g.fillRect(0, 0, 256, 256);

    // Compacted twin wheel ruts + gravel pebbles
    g.fillStyle = '#533b25';
    g.fillRect(38, 0, 44, 256);
    g.fillRect(174, 0, 44, 256);
    g.fillStyle = '#826446';
    g.fillRect(102, 0, 52, 256);

    for (let i = 0; i < 420; i++) {
      const px = (i * 73 + 17) % 256;
      const py = (i * 139 + 29) % 256;
      const r = 1 + (i % 3);
      g.fillStyle = i % 3 === 0 ? '#9ca3af' : (i % 2 === 0 ? '#4a331e' : '#8b6f4e');
      g.fillRect(px, py, r, r);
    }

    const tex = new THREE.CanvasTexture(c);
    if (THREE.RepeatWrapping) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    }
    return tex;
  }

  function makeAsphaltPBR(THREE) {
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

    let seed = 0x39b17f53;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const imgA = typeof gA.createImageData === 'function' ? gA.createImageData(size, size) : null;
    const imgB = typeof gB.createImageData === 'function' ? gB.createImageData(size, size) : null;
    const imgR = typeof gR.createImageData === 'function' ? gR.createImageData(size, size) : null;
    if (imgA && imgA.data && imgB && imgB.data && imgR && imgR.data && typeof gA.putImageData === 'function') {
      const dA = imgA.data, dB = imgB.data, dR = imgR.data;

      // 2-lane twin tire-wear wheel tracks + weathered shoulder/centerline patina
      const wearProfile = new Float32Array(size);
      const shoulderProfile = new Float32Array(size);
      for (let x = 0; x < size; x++) {
        const u = x / size;
        let wear = 0;
        for (const lc of [0.27, 0.73]) {
          const dL = (u - (lc - 0.062)) / 0.045;
          const dR = (u - (lc + 0.062)) / 0.045;
          wear += Math.exp(-dL * dL) + Math.exp(-dR * dR);
        }
        wearProfile[x] = Math.min(1, wear * 0.90);
        const edgeD = Math.min(u, 1 - u) / 0.075;
        shoulderProfile[x] = Math.exp(-edgeD * edgeD) * 0.65;
      }

      for (let y = 0; y < size; y++) {
        const yWave = Math.sin(y * 0.02454) * 4.2 + Math.cos(y * 0.07363) * 2.4;
        const rowOff = y * size * 4;
        for (let x = 0; x < size; x++) {
          const r1 = rand();
          const r2 = rand();
          const wear = wearProfile[x];
          const grime = shoulderProfile[x];
          let grain = (r1 - 0.5) * 26 + (r2 - 0.5) * 14;
          if (r1 > 0.962) grain += 28;
          else if (r1 < 0.042) grain -= 18;
          const patch = Math.sin(x * 0.04908 + y * 0.03681) * 5.2 + yWave;

          const baseLum = 53 + patch + grain * 0.74 - wear * 12.0 - grime * 9.5;
          const idx = rowOff + x * 4;
          dA[idx] = Math.max(16, Math.min(126, baseLum * 0.97));
          dA[idx + 1] = Math.max(18, Math.min(128, baseLum * 0.99));
          dA[idx + 2] = Math.max(20, Math.min(134, baseLum * 1.04));
          dA[idx + 3] = 255;

          const bumpV = Math.max(0, Math.min(255, 128 + grain * (2.65 - wear * 0.65) + patch * 1.4));
          dB[idx] = dB[idx + 1] = dB[idx + 2] = bumpV;
          dB[idx + 3] = 255;

          const roughV = Math.max(72, Math.min(242, 190 - wear * 52 + grime * 28 + (r2 - 0.5) * 28));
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

    // Faint tar-sealed micro-cracks & patched road weathering
    for (let c = 0; c < 15; c++) {
      let cx = rand() * size, cy = rand() * size;
      let ang = (rand() - 0.5) * 1.4 + (c % 2 ? Math.PI * 0.5 : 0);
      const steps = 7 + Math.floor(rand() * 8);
      const stepLen = 7 + rand() * 8;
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
      strokePath(gA, 'rgba(14, 16, 20, 0.56)', 1.4);
      strokePath(gB, 'rgba(42, 42, 42, 0.72)', 1.5);
      strokePath(gR, 'rgba(84, 84, 84, 0.68)', 1.8);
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

  function makeWeatheredConcretePBR(THREE, isBarrier) {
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

    gA.fillStyle = isBarrier ? '#8d9195' : '#7b8085';
    gA.fillRect(0, 0, size, size);
    gB.fillStyle = '#808080';
    gB.fillRect(0, 0, size, size);

    let seed = isBarrier ? 0x6a19c341 : 0x19d4a27b;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 200; i++) {
      const px = rand() * size, py = rand() * size;
      const rw = 3 + rand() * 17, rh = 2 + rand() * 12;
      const dark = rand() < 0.56;
      gA.fillStyle = dark ? `rgba(52,54,56,${(0.05 + rand() * 0.09).toFixed(3)})` : `rgba(174,176,174,${(0.04 + rand() * 0.07).toFixed(3)})`;
      gA.fillRect(px, py, rw, rh);
      gB.fillStyle = dark ? 'rgba(95,95,95,0.18)' : 'rgba(165,165,165,0.16)';
      gB.fillRect(px, py, rw, rh);
    }
    for (let s = 0; s < 22; s++) {
      const sx = rand() * size;
      gA.fillStyle = `rgba(40,42,46,${(0.06 + rand() * 0.11).toFixed(3)})`;
      gA.fillRect(sx, 0, 1.5 + rand() * 3, size * (0.4 + rand() * 0.6));
    }
    for (const seam of [64, 128, 192]) {
      gA.fillStyle = 'rgba(32,34,38,0.28)'; gA.fillRect(0, seam, size, 1.5);
      gB.fillStyle = 'rgba(55,55,55,0.6)'; gB.fillRect(0, seam, size, 1.5);
    }
    const aoGrad = typeof gA.createLinearGradient === 'function' ? gA.createLinearGradient(0, 0, size, 0) : null;
    if (aoGrad && typeof aoGrad.addColorStop === 'function') {
      aoGrad.addColorStop(0, 'rgba(24, 26, 28, 0.45)');
      aoGrad.addColorStop(0.18, 'rgba(24, 26, 28, 0.10)');
      aoGrad.addColorStop(0.82, 'rgba(24, 26, 28, 0.10)');
      aoGrad.addColorStop(1, 'rgba(24, 26, 28, 0.45)');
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

  function getShieldSignTexture(THREE, shieldType, roadNumber, title, subtitle) {
    const key = `${shieldType}|${roadNumber}|${title}|${subtitle}`;
    if (signTexCache.has(key)) return signTexCache.get(key);
    if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;

    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const g = c.getContext('2d');
    if (!g) return null;

    if (shieldType === 'wuling') {
      // Iconic 合歡山武嶺 3275m Alpine Monument Sign（压暗深胡桃木底板防止雪山强光过曝）
      g.fillStyle = '#26190e';
      g.fillRect(0, 0, 512, 192);
      g.strokeStyle = '#c4a472';
      g.lineWidth = 8;
      g.strokeRect(8, 8, 496, 176);
      g.fillStyle = '#f5e6c8';
      g.textAlign = 'center';
      g.font = 'bold 54px system-ui,"Noto Sans TC",sans-serif';
      g.fillText('武嶺 3275m', 256, 78);
      g.fillStyle = '#eab308';
      g.font = 'bold 26px system-ui,"Noto Sans TC",sans-serif';
      g.fillText('合歡山 · 台灣公路最高點 (台14甲)', 256, 138);
    } else if (shieldType === 'freeway') {
      // 國道梅花 Freeway Plum-Blossom Sign
      g.fillStyle = '#046a38';
      g.fillRect(0, 0, 512, 192);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 6;
      g.strokeRect(8, 8, 496, 176);

      g.fillStyle = '#ffffff';
      for (let k = 0; k < 5; k++) {
        const a = (k * 2 * Math.PI) / 5 - Math.PI / 2;
        g.beginPath();
        g.arc(76 + Math.cos(a) * 18, 96 + Math.sin(a) * 18, 19, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#046a38';
      g.font = 'bold 34px system-ui,sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(roadNumber || '3'), 76, 98);

      g.fillStyle = '#ffffff';
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.font = 'bold 36px system-ui,"Noto Sans TC",sans-serif';
      g.fillText((title || '').slice(0, 13), 132, 84);
      g.fillStyle = '#fde047';
      g.font = 'bold 24px system-ui,"Noto Sans TC",sans-serif';
      g.fillText((subtitle || '').slice(0, 22), 132, 136);
    } else if (shieldType === 'provincial') {
      // 省道藍盾 Taiwan Provincial Highway Blue Shield
      g.fillStyle = '#0f3d8a';
      g.fillRect(0, 0, 512, 192);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 6;
      g.strokeRect(8, 8, 496, 176);

      // Shield outline on left
      g.fillStyle = '#1d4ed8';
      g.strokeStyle = '#ffffff';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(32, 34);
      g.lineTo(118, 34);
      g.lineTo(118, 110);
      g.quadraticCurveTo(118, 152, 75, 162);
      g.quadraticCurveTo(32, 152, 32, 110);
      g.closePath();
      g.fill();
      g.stroke();

      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.font = 'bold 30px system-ui,"Noto Sans TC",sans-serif';
      g.fillText('台' + (roadNumber || ''), 75, 106);

      g.textAlign = 'left';
      g.font = 'bold 34px system-ui,"Noto Sans TC",sans-serif';
      g.fillText((title || '').slice(0, 14), 140, 84);
      g.fillStyle = '#bae6fd';
      g.font = 'bold 24px system-ui,"Noto Sans TC",sans-serif';
      g.fillText((subtitle || '').slice(0, 22), 140, 136);
    } else {
      // 險峻山路黃牌 / Off-Road Warning Diamond & Trailhead Board
      g.fillStyle = '#facc15';
      g.fillRect(0, 0, 512, 192);
      g.strokeStyle = '#111827';
      g.lineWidth = 10;
      g.strokeRect(8, 8, 496, 176);

      // Diamond hazard icon
      g.fillStyle = '#111827';
      g.beginPath();
      g.moveTo(78, 32);
      g.lineTo(126, 96);
      g.lineTo(78, 160);
      g.lineTo(30, 96);
      g.closePath();
      g.fill();
      g.fillStyle = '#facc15';
      g.textAlign = 'center';
      g.font = 'bold 42px system-ui,sans-serif';
      g.fillText('!', 78, 112);

      g.fillStyle = '#111827';
      g.textAlign = 'left';
      g.font = 'bold 36px system-ui,"Noto Sans TC",sans-serif';
      g.fillText('險峻山路 · ' + (roadNumber || '4x4'), 146, 84);
      g.font = 'bold 25px system-ui,"Noto Sans TC",sans-serif';
      g.fillText((title || subtitle || '越野碎石林道').slice(0, 20), 146, 136);
    }

    const tex = new THREE.CanvasTexture(c);
    signTexCache.set(key, tex);
    return tex;
  }

  function getSharedMaterials(THREE) {
    if (sharedMats) return sharedMats;
    const asphaltPbr = makeAsphaltPBR(THREE);
    const concretePbr = makeWeatheredConcretePBR(THREE, false);
    const barrierPbr = makeWeatheredConcretePBR(THREE, true);
    const dirtTex = makeDirtTrackTexture(THREE);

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
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2
      }),
      mountainPass: new THREE.MeshStandardMaterial({
        color: asphaltPbr.map ? 0xe4e7eb : 0x31363e,
        map: asphaltPbr.map,
        bumpMap: asphaltPbr.bumpMap,
        bumpScale: 0.10,
        roughnessMap: asphaltPbr.roughnessMap,
        roughness: 0.70,
        metalness: 0.06,
        envMapIntensity: 0.82,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2
      }),
      dirtTrack: new THREE.MeshStandardMaterial({
        color: 0x765a3f,
        map: dirtTex || null,
        roughness: 0.96,
        metalness: 0.01,
        envMapIntensity: 0.38,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2
      }),
      dirtRut: new THREE.MeshStandardMaterial({
        color: 0x4b3623,
        roughness: 0.97,
        metalness: 0.01,
        envMapIntensity: 0.35,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2
      }),
      rockEdge: new THREE.MeshStandardMaterial({
        color: 0x62666b,
        roughness: 0.94,
        metalness: 0.03,
        envMapIntensity: 0.45
      }),
      timberRail: new THREE.MeshStandardMaterial({
        color: 0x5c422c,
        roughness: 0.92,
        metalness: 0.03,
        envMapIntensity: 0.38
      }),
      concrete: new THREE.MeshStandardMaterial({
        color: concretePbr.map ? 0xffffff : 0x7b8085,
        map: concretePbr.map,
        bumpMap: concretePbr.bumpMap,
        bumpScale: 0.06,
        roughness: 0.86,
        metalness: 0.04,
        envMapIntensity: 0.55
      }),
      barrier: new THREE.MeshStandardMaterial({
        color: barrierPbr.map ? 0xffffff : 0x8d9195,
        map: barrierPbr.map,
        bumpMap: barrierPbr.bumpMap,
        bumpScale: 0.05,
        roughness: 0.78,
        metalness: 0.05,
        envMapIntensity: 0.60
      }),
      steelRail: new THREE.MeshStandardMaterial({
        color: 0x848f9b,
        roughness: 0.42,
        metalness: 0.68,
        envMapIntensity: 0.92
      }),
      yellowLine: new THREE.MeshStandardMaterial({ color: 0xe6b52e, roughness: 0.52, metalness: 0.04, envMapIntensity: 0.72, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 }),
      whiteLine: new THREE.MeshStandardMaterial({ color: 0xe2e6eb, roughness: 0.54, metalness: 0.04, envMapIntensity: 0.72, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 }),
      hazardPost: new THREE.MeshStandardMaterial({
        color: 0xe69514,
        emissive: 0x78350f,
        emissiveIntensity: 0.22,
        roughness: 0.48
      })
    };
    return sharedMats;
  }

  function getSharedGeometries(THREE) {
    if (sharedGeos) return sharedGeos;
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
    const unitRock = THREE.DodecahedronGeometry
      ? new THREE.DodecahedronGeometry(0.45, 0)
      : new THREE.BoxGeometry(0.85, 0.65, 0.85);
    unitBox.userData = { shared: true };
    unitCyl.userData = { shared: true };
    unitRock.userData = { shared: true };
    sharedGeos = { unitBox, unitCyl, unitRock };
    return sharedGeos;
  }

  function makeInstancedLayer(THREE, geo, mat, maxCount, name) {
    if (maxCount <= 0) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    mesh.name = name;
    mesh.count = 0;
    mesh.frustumCulled = false;
    return mesh;
  }

  function pushInstanceTransform(mesh, idx, mx, my, mz, quat, lx, ly, lz, sx, sy, sz, tmp) {
    if (!mesh || idx >= mesh.instanceMatrix.count) return idx;
    tmp.off.set(lx, ly, lz).applyQuaternion(quat);
    tmp.pos.set(mx + tmp.off.x, my + tmp.off.y, mz + tmp.off.z);
    tmp.scale.set(sx, sy, sz);
    tmp.mat.compose(tmp.pos, quat, tmp.scale);
    mesh.setMatrixAt(idx, tmp.mat);
    return idx + 1;
  }

  function pushPlumbInstance(mesh, idx, wx, wy, wz, sx, sy, sz, tmp) {
    if (!mesh || idx >= mesh.instanceMatrix.count) return idx;
    tmp.pos.set(wx, wy, wz);
    tmp.scale.set(sx, sy, sz);
    tmp.mat.compose(tmp.pos, tmp.identQuat, tmp.scale);
    mesh.setMatrixAt(idx, tmp.mat);
    return idx + 1;
  }

  function createRibbonBuf() {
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

  function emitTopStrip(buf, nA, nB, offL, offR, dyTop, v0, v1) {
    const alx = nA.x + nA.rx * offL, alz = nA.z + nA.rz * offL;
    const arx = nA.x + nA.rx * offR, arz = nA.z + nA.rz * offR;
    const blx = nB.x + nB.rx * offL, blz = nB.z + nB.rz * offL;
    const brx = nB.x + nB.rx * offR, brz = nB.z + nB.rz * offR;
    const yA = nA.smoothY + dyTop;
    const yB = nB.smoothY + dyTop;
    pushQuad(buf, alx, yA, alz, blx, yB, blz, brx, yB, brz, arx, yA, arz, 0, 1, 0, 0, v0, 1, v1);
  }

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
    // Right outer face (+R)
    pushQuad(buf, arx, yAB, arz, arx, yAT, arz, brx, yBT, brz, brx, yBB, brz, rnx, 0, rnz, 0, v0, 1, v1);
    // Left outer face (-R)
    pushQuad(buf, alx, yAB, alz, blx, yBB, blz, blx, yBT, blz, alx, yAT, alz, -rnx, 0, -rnz, 0, v0, 1, v1);
    if (withBottom) {
      pushQuad(buf, alx, yAB, alz, arx, yAB, arz, brx, yBB, brz, blx, yBB, blz, 0, -1, 0, 0, v0, 1, v1);
    }
  }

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

  function isPointNearN1(x, z, distM) {
    const n1 = typeof root !== 'undefined' ? root.SkyboundTaiwanN1Freeway : null;
    if (!n1) return false;
    if (typeof n1.findNearestSegment === 'function') {
      return Boolean(n1.findNearestSegment(x, z, distM));
    }
    if (typeof n1.isNearRoad === 'function') {
      return n1.isNearRoad(x, z, Math.max(0, distM - 13));
    }
    return false;
  }

  function isNlscSuperseded(s) {
    // 1. Filter out tiny/degenerate segments or wild vertical jumps (|yb - ya| / len > 0.35)
    if (!s || s.len < 4.0) return true;
    if (Math.abs(s.yb - s.ya) / (s.len || 1) > 0.35) return true;

    // 1b. Never let NLSC street strips cut across 1:1 interactive landmark plazas
    const il = typeof root !== 'undefined' ? root.SkyboundInteractiveLandmarks : null;
    if (il && typeof il.isInsideLandmark === 'function' && il.isInsideLandmark(s.mx, s.mz, 6)) return true;

    const ux = s.dx / (s.len || 1);
    const uz = s.dz / (s.len || 1);

    // 2. Smart N1 deduplication: remove parallel overlapping duplicates within 48m,
    //    while letting angled side roads & interchange ramps join smoothly right up to the N1 shoulder (18m)!
    const n1 = typeof root !== 'undefined' ? root.SkyboundTaiwanN1Freeway : null;
    if (n1 && typeof n1.findNearestSegment === 'function') {
      const n1Mid = n1.findNearestSegment(s.mx, s.mz, 52);
      if (n1Mid && n1Mid.seg) {
        const ns = n1Mid.seg;
        const dot = Math.abs(ux * (ns.dx / (ns.len || 1)) + uz * (ns.dz / (ns.len || 1)));
        if (n1Mid.dist <= 18) return true; // Directly inside N1 deck footprint
        if (dot > 0.72 && n1Mid.dist <= 48) return true; // Parallel duplicate along N1
      }
    }

    // 3. Smart Scenic/Connector deduplication: remove parallel duplicates within 42m,
    //    while allowing cross-streets / ramps to join cleanly up to 14m of centerline!
    const scMid = findNearestInBuckets(scenicBuckets, s.mx, s.mz, 46, false);
    if (scMid && scMid.seg) {
      const ss = scMid.seg;
      const dot = Math.abs(ux * (ss.dx / (ss.len || 1)) + uz * (ss.dz / (ss.len || 1)));
      if (scMid.dist <= (ss.halfW || 6) + 7) return true; // Directly overlapping paved ribbon
      if (dot > 0.72 && scMid.dist <= 42) return true; // Parallel duplicate along scenic highway
    }

    return false;
  }

  function collectNearbySegments(buckets, cx, cz, radius, limit, renderedGround, deduplicateNlsc) {
    const bRad = Math.ceil(radius / BUCKET_SIZE) + 1;
    const bkx = Math.floor(cx / BUCKET_SIZE);
    const bkz = Math.floor(cz / BUCKET_SIZE);
    const r2Max = radius * radius;
    const seen = new Set();
    const out = [];

    // Visit buckets from center outward so closest roads are always prioritized
    const offsets = [];
    for (let ox = -bRad; ox <= bRad; ox++) {
      for (let oz = -bRad; oz <= bRad; oz++) {
        offsets.push([ox, oz, ox * ox + oz * oz]);
      }
    }
    offsets.sort((a, b) => a[2] - b[2]);

    for (let k = 0; k < offsets.length; k++) {
      const list = buckets.get(bucketKey(bkx + offsets[k][0], bkz + offsets[k][1]));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (seen.has(s.idx)) continue;
        const dx = s.mx - cx;
        const dz = s.mz - cz;
        if (dx * dx + dz * dz > r2Max) continue;
        seen.add(s.idx);
        if (deduplicateNlsc) {
          if (typeof renderedGround === 'function') {
            updateSegmentElevation(s, renderedGround);
          } else if (!s.groundSampled) {
            updateSegmentElevation(s, null);
          }
          if (isNlscSuperseded(s)) continue;
        }
        out.push(s);
        if (out.length >= limit) return out;
      }
    }
    return out;
  }

  function buildRoadSignsForScenic(THREE, grp, scenicList, mats) {
    let signCount = 0;
    const maxSigns = 12;
    for (let i = 0; i < scenicList.length && signCount < maxSigns; i++) {
      const s = scenicList[i];
      if (!s.isNode && !s.isSummit) continue;
      const shouldPlace = s.isSummit || (s.idx % 3 === 0);
      if (!shouldPlace) continue;

      const shieldType = s.isSummit ? 'wuling' : s.shieldType;
      const tex = getShieldSignTexture(
        THREE,
        shieldType,
        s.roadNumber,
        s.isSummit ? '武嶺 3275m' : s.waypointName.split(' ')[0],
        s.highway
      );
      if (!tex) continue;

      const signGrp = new THREE.Group();
      signGrp.position.set(s.mx, s.my + 0.14, s.mz);
      signGrp.rotation.order = 'YXZ';
      signGrp.rotation.y = s.yaw;

      const sideX = s.isSummit ? (s.halfW + 1.8) : (s.divided ? 0 : (s.halfW + 1.4));
      const postH = s.divided ? 6.8 : 4.2;

      if (s.divided) {
        // Overhead freeway gantry sign
        for (const px of [-s.halfW - 0.4, s.halfW + 0.4]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, postH, 6), mats.steelRail);
          post.position.set(px, postH * 0.5, 0);
          signGrp.add(post);
        }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(s.width + 1.2, 0.38, 0.38), mats.steelRail);
        beam.position.set(0, postH, 0);
        signGrp.add(beam);

        const boardMat = new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: 0xffffff,
          emissiveIntensity: 0.25,
          roughness: 0.45
        });
        const board = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.2, 0.22), boardMat);
        board.position.set(0, postH - 0.1, 0.3);
        signGrp.add(board);
      } else {
        // Roadside provincial shield / warning diamond / 武嶺 3275m monument
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, postH, 6), s.offroad ? mats.timberRail : mats.steelRail);
        post.position.set(sideX, postH * 0.5, 0);
        signGrp.add(post);

        const boardMat = new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: 0xffffff,
          emissiveIntensity: 0.2,
          roughness: 0.5
        });
        const bw = s.isSummit ? 4.8 : 3.4;
        const bh = s.isSummit ? 1.8 : 1.3;
        const board = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.16), boardMat);
        board.position.set(sideX, postH - 0.35, 0);
        signGrp.add(board);
      }

      grp.add(signGrp);
      signCount++;
    }
  }

  // Build smoothed shared-vertex node chain for a contiguous NLSC polyline run
  function buildSmoothedNlscNodes(run, renderedGround) {
    const nPts = run.length + 1;
    const pts = new Array(nPts);
    for (let i = 0; i < run.length; i++) {
      const s = run[i];
      pts[i] = { x: s.ax, z: s.az, smoothY: s.ya, rx: 1, rz: 0, halfW: s.halfW || 5 };
    }
    const last = run[run.length - 1];
    pts[nPts - 1] = { x: last.bx, z: last.bz, smoothY: last.yb, rx: 1, rz: 0, halfW: last.halfW || 5 };

    // Compute smooth averaged horizontal right vectors at every shared node first (needed for shoulder sampling)
    for (let i = 0; i < nPts; i++) {
      let rx = 0, rz = 0;
      if (i > 0) {
        const dx = pts[i].x - pts[i - 1].x;
        const dz = pts[i].z - pts[i - 1].z;
        const l = Math.hypot(dx, dz) || 1;
        rx += dz / l;
        rz += -dx / l;
      }
      if (i < nPts - 1) {
        const dx = pts[i + 1].x - pts[i].x;
        const dz = pts[i + 1].z - pts[i].z;
        const l = Math.hypot(dx, dz) || 1;
        rx += dz / l;
        rz += -dx / l;
      }
      const rl = Math.hypot(rx, rz);
      if (rl > 0.05) {
        pts[i].rx = rx / rl;
        pts[i].rz = rz / rl;
      } else if (i < nPts - 1) {
        const dx = pts[i + 1].x - pts[i].x;
        const dz = pts[i + 1].z - pts[i].z;
        const l = Math.hypot(dx, dz) || 1;
        pts[i].rx = dz / l;
        pts[i].rz = -dx / l;
      }
    }

    const hasGround = typeof renderedGround === 'function';
    const minClear = new Float64Array(nPts);
    const yBuf = new Float64Array(nPts);
    const tmp = new Float64Array(nPts);
    for (let i = 0; i < nPts; i++) {
      let req = pts[i].smoothY;
      if (hasGround) {
        const sp = pts[i].halfW + 0.8;
        const gC = renderedGround(pts[i].x, pts[i].z);
        const gL = renderedGround(pts[i].x - pts[i].rx * sp, pts[i].z - pts[i].rz * sp);
        const gR = renderedGround(pts[i].x + pts[i].rx * sp, pts[i].z + pts[i].rz * sp);
        const maxG = Math.max(Number.isFinite(gC) ? gC : -1e9, Number.isFinite(gL) ? gL : -1e9, Number.isFinite(gR) ? gR : -1e9);
        if (maxG > -1e8) req = Math.max(req, maxG + 0.45);
      }
      minClear[i] = req;
      yBuf[i] = req;
    }

    // 2-pass elevation smoothing with shoulder clearance preserved
    if (nPts >= 3) {
      for (let pass = 0; pass < 2; pass++) {
        tmp[0] = yBuf[0];
        tmp[nPts - 1] = yBuf[nPts - 1];
        for (let i = 1; i < nPts - 1; i++) {
          tmp[i] = 0.25 * yBuf[i - 1] + 0.5 * yBuf[i] + 0.25 * yBuf[i + 1];
        }
        for (let i = 0; i < nPts; i++) yBuf[i] = Math.max(tmp[i], minClear[i]);
      }
    }

    // Convex ridge chord clearance along NLSC segments (up to 120m): prevent hills from poking mid-chord
    if (hasGround && nPts >= 2) {
      for (let i = 0; i < nPts - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const sp = Math.max(a.halfW, b.halfW) + 0.8;
        const rxM = (a.rx + b.rx) * 0.5, rzM = (a.rz + b.rz) * 0.5;
        const rl = Math.hypot(rxM, rzM) || 1;
        const ux = rxM / rl, uz = rzM / rl;
        let maxDef = 0;
        for (const t of [0.25, 0.5, 0.75]) {
          const px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t;
          const gC = renderedGround(px, pz);
          const gL = renderedGround(px - ux * sp, pz - uz * sp);
          const gR = renderedGround(px + ux * sp, pz + uz * sp);
          const maxG = Math.max(Number.isFinite(gC) ? gC : -1e9, Number.isFinite(gL) ? gL : -1e9, Number.isFinite(gR) ? gR : -1e9);
          if (maxG > -1e8) {
            const def = (maxG + 0.48) - (yBuf[i] + (yBuf[i + 1] - yBuf[i]) * t);
            if (def > maxDef) maxDef = def;
          }
        }
        if (maxDef > 0) {
          yBuf[i] += maxDef + 0.08;
          yBuf[i + 1] += maxDef + 0.08;
        }
      }
    }
    for (let i = 0; i < nPts; i++) pts[i].smoothY = yBuf[i];

    // Write smoothed heights back to segments so sampleRoadSurface matches the ribbon exactly
    for (let i = 0; i < run.length; i++) {
      const s = run[i];
      s.ya = pts[i].smoothY;
      s.yb = pts[i + 1].smoothY;
      s.my = (s.ya + s.yb) * 0.5;
      s.slope = Math.atan2(s.yb - s.ya, s.len || 1);
    }

    return pts;
  }

  function isPointNearMainScenic(x, z, distM, excludeRouteIdx) {
    if (!scenicBuilt || scenicBuckets.size === 0) return false;
    const bRad = Math.max(1, Math.ceil(distM / BUCKET_SIZE));
    const bkx = Math.floor(x / BUCKET_SIZE);
    const bkz = Math.floor(z / BUCKET_SIZE);
    const d2Max = distM * distM;
    for (let ox = -bRad; ox <= bRad; ox++) {
      for (let oz = -bRad; oz <= bRad; oz++) {
        const list = scenicBuckets.get(bucketKey(bkx + ox, bkz + oz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const seg = list[i];
          if (seg.category === 'connector' || seg.routeIdx === excludeRouteIdx) continue;
          const apx = x - seg.ax, apz = z - seg.az;
          const l2 = seg.dx * seg.dx + seg.dz * seg.dz;
          const t = Math.max(0, Math.min(1, (apx * seg.dx + apz * seg.dz) / (l2 || 1)));
          const rx = x - (seg.ax + seg.dx * t);
          const rz = z - (seg.az + seg.dz * t);
          if (rx * rx + rz * rz <= d2Max) return true;
        }
      }
    }
    return false;
  }

  // Trim a connector segment's start/end point back to N1's outer shoulder (13.2m) so it never crosses N1's asphalt lanes
  function trimConnectorAgainstN1(nA, nB) {
    const n1 = typeof root !== 'undefined' ? root.SkyboundTaiwanN1Freeway : null;
    if (!n1 || typeof n1.findNearestSegment !== 'function') return { nA, nB, skip: false };
    const hitA = n1.findNearestSegment(nA.x, nA.z, 13.5);
    const hitB = n1.findNearestSegment(nB.x, nB.z, 13.5);
    if (hitA && hitB) return { nA, nB, skip: true };
    if (!hitA && !hitB) {
      const mx = (nA.x + nB.x) * 0.5, mz = (nA.z + nB.z) * 0.5;
      if (n1.findNearestSegment(mx, mz, 13.2)) return { nA, nB, skip: true };
      return { nA, nB, skip: false };
    }
    // Binary-search along segment [nA -> nB] to find exact point at N1 outer shoulder (~13.2m)
    let lo = 0, hi = 1;
    const aInside = Boolean(hitA);
    for (let iter = 0; iter < 6; iter++) {
      const mid = (lo + hi) * 0.5;
      const px = nA.x + (nB.x - nA.x) * mid;
      const pz = nA.z + (nB.z - nA.z) * mid;
      const inside = Boolean(n1.findNearestSegment(px, pz, 13.2));
      if (inside === aInside) lo = mid;
      else hi = mid;
    }
    const cutT = aInside ? hi : lo;
    const cx = nA.x + (nB.x - nA.x) * cutT;
    const cz = nA.z + (nB.z - nA.z) * cutT;
    const cy = nA.smoothY + (nB.smoothY - nA.smoothY) * cutT;
    const crx = nA.rx + (nB.rx - nA.rx) * cutT;
    const crz = nA.rz + (nB.rz - nA.rz) * cutT;
    const cl = Math.hypot(crx, crz) || 1;
    const cutNode = { x: cx, z: cz, smoothY: cy, rx: crx / cl, rz: crz / cl };
    const outA = aInside ? cutNode : nA;
    const outB = aInside ? nB : cutNode;
    if (Math.hypot(outB.x - outA.x, outB.z - outA.z) < 2.0) return { nA, nB, skip: true };
    return { nA: outA, nB: outB, skip: false };
  }

  const roadBarriers = new Map();

  function emitRoadBarrier(seg, buf, a, b, offset, halfWidth, height, v0, v1) {
    emitExtrudedRibbon(buf, a, b, offset - halfWidth, offset + halfWidth, 0.14, height, v0, v1, false);
    if (!roadBarriers.has(seg)) roadBarriers.set(seg, []);
    roadBarriers.get(seg).push({ a, b, offset, halfWidth });
  }

  function renderSmoothRoadRibbons(THREE, grp, scenicList, nlscList, mats, geos, renderedGround) {
    roadBarriers.clear();
    // 1. Smooth node elevations for all nearby scenic route runs
    const scenicByRoute = new Map();
    for (let i = 0; i < scenicList.length; i++) {
      const s = scenicList[i];
      let arr = scenicByRoute.get(s.routeIdx);
      if (!arr) {
        arr = [];
        scenicByRoute.set(s.routeIdx, arr);
      }
      arr.push(s);
    }

    const scenicRuns = [];
    for (const [routeIdx, arr] of scenicByRoute) {
      arr.sort((a, b) => a.localIdx - b.localIdx);
      const routeData = scenicRoutesData[routeIdx];
      let run = [arr[0]];
      for (let i = 1; i < arr.length; i++) {
        if (arr[i].localIdx === arr[i - 1].localIdx + 1) {
          run.push(arr[i]);
        } else {
          scenicRuns.push({ routeData, segs: run });
          run = [arr[i]];
        }
      }
      scenicRuns.push({ routeData, segs: run });
    }

    for (let r = 0; r < scenicRuns.length; r++) {
      const { routeData, segs } = scenicRuns[r];
      if (routeData && segs.length > 0) {
        smoothScenicWindow(routeData, segs[0].nodeA, segs[segs.length - 1].nodeB, renderedGround);
      }
    }

    // 2. Group filtered NLSC segments into contiguous polyline runs and 2-pass smooth each run
    const nlscByPoly = new Map();
    for (let i = 0; i < nlscList.length; i++) {
      const s = nlscList[i];
      let arr = nlscByPoly.get(s.polyId);
      if (!arr) {
        arr = [];
        nlscByPoly.set(s.polyId, arr);
      }
      arr.push(s);
    }

    const nlscRuns = [];
    for (const [, arr] of nlscByPoly) {
      arr.sort((a, b) => a.polySegIdx - b.polySegIdx);
      let run = [arr[0]];
      for (let i = 1; i < arr.length; i++) {
        const prev = arr[i - 1];
        const cur = arr[i];
        const connected = cur.polySegIdx === prev.polySegIdx + 1 && Math.hypot(cur.ax - prev.bx, cur.az - prev.bz) < 1.5;
        if (connected) {
          run.push(cur);
        } else {
          nlscRuns.push(run);
          run = [cur];
        }
      }
      nlscRuns.push(run);
    }

    // Continuous shared-vertex BufferGeometry accumulators (one draw call per material!)
    const asphaltBuf = createRibbonBuf();
    const passBuf = createRibbonBuf();
    const dirtBuf = createRibbonBuf();
    const dirtRutBuf = createRibbonBuf();
    const yellowBuf = createRibbonBuf();
    const whiteBuf = createRibbonBuf();
    const steelRailBuf = createRibbonBuf();
    const timberRailBuf = createRibbonBuf();
    const barrierBuf = createRibbonBuf();
    const girderBuf = createRibbonBuf();

    // Discrete vertical/point props (plumb bridge piers, reflector posts, off-road edge rocks)
    const pierSpecs = [];
    const hazardSpecs = [];
    const rockSpecs = [];

    // 3. Emit continuous ribbons for all Scenic & Off-Road Runs
    for (let r = 0; r < scenicRuns.length; r++) {
      const { routeData, segs } = scenicRuns[r];
      if (!routeData) continue;
      let cumDist = 0;

      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        let nA = routeData.nodes[s.nodeA];
        let nB = routeData.nodes[s.nodeB];
        if (!nA || !nB) continue;
        if (inLocalRunwayZone((nA.x + nB.x) * 0.5, (nA.z + nB.z) * 0.5)) continue;

        const isConnector = s.category === 'connector';
        let skipConnRails = false;
        let deckTopY = 0.14;
        if (isConnector) {
          // Never draw a connector ribbon or guardrail across the middle of N1 or a main scenic highway!
          const trimmed = trimConnectorAgainstN1(nA, nB);
          if (trimmed.skip) continue;
          nA = trimmed.nA;
          nB = trimmed.nB;
          const tmx = (nA.x + nB.x) * 0.5, tmz = (nA.z + nB.z) * 0.5;
          if (isPointNearMainScenic(tmx, tmz, 10, s.routeIdx)) continue;
          skipConnRails = (
            isPointNearN1(tmx, tmz, 34) ||
            isPointNearN1(nA.x, nA.z, 28) ||
            isPointNearN1(nB.x, nB.z, 28) ||
            isPointNearMainScenic(tmx, tmz, 28, s.routeIdx) ||
            isPointNearMainScenic(nA.x, nA.z, 24, s.routeIdx) ||
            isPointNearMainScenic(nB.x, nB.z, 24, s.routeIdx)
          );
          if (skipConnRails) deckTopY = 0.12;
        }

        const segLenNow = Math.hypot(nB.x - nA.x, nB.z - nA.z) || s.len;
        const v0 = cumDist / 22;
        const v1 = (cumDist + segLenNow) / 22;
        cumDist += segLenNow;
        const hw = s.halfW;

        if (s.surface === 'gravel_offroad') {
          emitExtrudedRibbon(dirtBuf, nA, nB, -hw, hw, -0.35, deckTopY, v0, v1, false);
          // Deep solid embankment skirt so steep mountain cross-slopes never float
          emitExtrudedRibbon(girderBuf, nA, nB, -(hw - 0.12), hw - 0.12, -3.2, -0.32, v0, v1, false);
          for (const side of [-1, 1]) {
            const rutC = side * 0.95;
            emitTopStrip(dirtRutBuf, nA, nB, rutC - 0.36, rutC + 0.36, deckTopY + 0.025, v0, v1);
            if (!skipConnRails && (s.idx + (side > 0 ? 1 : 0)) % 2 === 0) {
              const rxOff = side * (hw + 0.45);
              const rnx = (nA.rx + nB.rx) * 0.5;
              const rnz = (nA.rz + nB.rz) * 0.5;
              const rl = Math.hypot(rnx, rnz) || 1;
              rockSpecs.push({ x: s.mx + (rnx / rl) * rxOff, y: s.my + 0.12, z: s.mz + (rnz / rl) * rxOff });
            }
            if (!skipConnRails && (s.actualElevOffset > 1.2 || s.idx % 2 === 0)) {
              const tc = side * (hw + 0.12);
              emitRoadBarrier(s, timberRailBuf, nA, nB, tc, 0.09, 0.68, v0, v1);
            }
          }
        } else if (s.surface === 'mountain_pass') {
          // Crisp dark mountain-pass asphalt deck + deep concrete retaining embankment skirt (-3.8m)
          emitExtrudedRibbon(passBuf, nA, nB, -hw, hw, -0.32, deckTopY, v0, v1, false);
          emitExtrudedRibbon(girderBuf, nA, nB, -(hw - 0.12), hw - 0.12, -3.8, -0.28, v0, v1, false);
          if (!skipConnRails) {
            emitTopStrip(yellowBuf, nA, nB, -0.20, -0.08, deckTopY + 0.035, v0, v1);
            emitTopStrip(yellowBuf, nA, nB, 0.08, 0.20, deckTopY + 0.035, v0, v1);
          }
          for (const side of [-1, 1]) {
            const ec = side * (hw - 0.55);
            emitTopStrip(whiteBuf, nA, nB, ec - 0.09, ec + 0.09, deckTopY + 0.035, v0, v1);
            if (!skipConnRails) {
              const rc = side * (hw + 0.05);
              emitRoadBarrier(s, steelRailBuf, nA, nB, rc, 0.10, 0.78, v0, v1);
              if (s.idx % 3 === 0) {
                const rnx = (nA.rx + nB.rx) * 0.5;
                const rnz = (nA.rz + nB.rz) * 0.5;
                const rl = Math.hypot(rnx, rnz) || 1;
                const hOff = side * (hw + 0.15);
                hazardSpecs.push({ x: s.mx + (rnx / rl) * hOff, y: s.my + 0.56, z: s.mz + (rnz / rl) * hOff });
              }
            }
          }
        } else {
          // Paved expressways (N3, N5), coastal highways (台11) & interchange connectors + embankment skirt
          emitExtrudedRibbon(asphaltBuf, nA, nB, -hw, hw, -0.36, deckTopY, v0, v1, false);
          if (s.actualElevOffset <= 2.2) {
            emitExtrudedRibbon(girderBuf, nA, nB, -(hw - 0.15), hw - 0.15, -2.6, -0.32, v0, v1, false);
          }
          if (s.divided) {
            emitRoadBarrier(s, barrierBuf, nA, nB, 0, 0.45, 0.96, v0, v1);
            for (const side of [-1, 1]) {
              const yc = side * 1.05;
              emitTopStrip(yellowBuf, nA, nB, yc - 0.09, yc + 0.09, 0.17, v0, v1);
              const ec = side * (hw - 1.2);
              emitTopStrip(whiteBuf, nA, nB, ec - 0.10, ec + 0.10, 0.17, v0, v1);
              emitDashStrip(whiteBuf, nA, nB, side * (hw * 0.52), 0.08, 0.17, 0.25, 0.75);
              const rc = side * (hw - 0.12);
              emitRoadBarrier(s, steelRailBuf, nA, nB, rc, 0.12, 0.84, v0, v1);
            }
          } else {
            if (!skipConnRails) {
              emitTopStrip(yellowBuf, nA, nB, -0.08, 0.08, deckTopY + 0.03, v0, v1);
            }
            for (const side of [-1, 1]) {
              const ec = side * (hw - 0.65);
              emitTopStrip(whiteBuf, nA, nB, ec - 0.09, ec + 0.09, deckTopY + 0.03, v0, v1);
              if (!skipConnRails) {
                const rc = side * (hw + 0.05);
                emitRoadBarrier(s, steelRailBuf, nA, nB, rc, 0.10, 0.76, v0, v1);
              }
            }
          }
        }

        // Continuous viaduct / alpine valley bridge girders + plumb concrete piers (never spawn connector piers near N1/scenic junctions!)
        if (s.actualElevOffset > 2.2 && !skipConnRails) {
          const gw = hw * 0.78;
          emitExtrudedRibbon(girderBuf, nA, nB, -gw, gw, -1.95, -0.32, v0, v1, true);
          if (s.idx % 2 === 0) {
            const pierH = Math.max(4.0, s.actualElevOffset + 7.5);
            const rnx = (nA.rx + nB.rx) * 0.5;
            const rnz = (nA.rz + nB.rz) * 0.5;
            const rl = Math.hypot(rnx, rnz) || 1;
            const ux = rnx / rl, uz = rnz / rl;
            const pierSpan = s.width > 16 ? [-hw * 0.46, hw * 0.46] : [0];
            const pierDiam = s.width > 16 ? 1.9 : 1.35;
            for (const pxOff of pierSpan) {
              pierSpecs.push({
                x: s.mx + ux * pxOff,
                y: s.my - 1.5 - pierH * 0.5,
                z: s.mz + uz * pxOff,
                d: pierDiam,
                h: pierH
              });
            }
          }
        }
      }
    }

    // 4. Emit continuous ribbons for deduplicated NLSC road runs
    for (let r = 0; r < nlscRuns.length; r++) {
      const run = nlscRuns[r];
      const pts = buildSmoothedNlscNodes(run, renderedGround);
      let cumDist = 0;

      for (let i = 0; i < run.length; i++) {
        const s = run[i];
        const nA = pts[i];
        const nB = pts[i + 1];
        if (inLocalRunwayZone((nA.x + nB.x) * 0.5, (nA.z + nB.z) * 0.5)) { cumDist += s.len; continue; }
        const v0 = cumDist / 24;
        const v1 = (cumDist + s.len) / 24;
        cumDist += s.len;
        const hw = s.halfW;

        // Keep ALL NLSC roads smoothly ground-hugging with clean embankment skirt (NO floating 10m piers blocking driving!)
        emitExtrudedRibbon(asphaltBuf, nA, nB, -hw, hw, -0.30, 0.14, v0, v1, false);
        emitExtrudedRibbon(girderBuf, nA, nB, -(hw - 0.12), hw - 0.12, -2.4, -0.26, v0, v1, false);
        if (s.len > 6) {
          emitDashStrip(whiteBuf, nA, nB, 0, 0.08, 0.17, 0.24, 0.76);
        }
        if (s.width >= 12) {
          for (const side of [-1, 1]) {
            const rc = side * (hw + 0.06);
            emitRoadBarrier(s, steelRailBuf, nA, nB, rc, 0.10, 0.72, v0, v1);
          }
        }
      }
    }

    // 5. Commit merged ribbon BufferGeometries (1 mesh per material)
    addRibbonMesh(THREE, grp, asphaltBuf, mats.asphalt, 'TW_Asphalt_Deck_Ribbons');
    addRibbonMesh(THREE, grp, passBuf, mats.mountainPass, 'TW_MountainPass_Deck_Ribbons');
    addRibbonMesh(THREE, grp, dirtBuf, mats.dirtTrack, 'TW_Offroad_Dirt_Ribbons');
    addRibbonMesh(THREE, grp, dirtRutBuf, mats.dirtRut, 'TW_Offroad_Rut_Ribbons');
    addRibbonMesh(THREE, grp, yellowBuf, mats.yellowLine, 'TW_Yellow_CenterLine_Ribbons');
    addRibbonMesh(THREE, grp, whiteBuf, mats.whiteLine, 'TW_White_LaneLine_Ribbons');
    addRibbonMesh(THREE, grp, steelRailBuf, mats.steelRail, 'TW_Steel_Guardrail_Ribbons');
    addRibbonMesh(THREE, grp, timberRailBuf, mats.timberRail, 'TW_Timber_Guardrail_Ribbons');
    addRibbonMesh(THREE, grp, barrierBuf, mats.barrier, 'TW_Expressway_Median_Ribbons');
    addRibbonMesh(THREE, grp, girderBuf, mats.concrete, 'TW_Bridge_Girder_Ribbons');

    // 6. Commit discrete plumb bridge piers, reflector posts & roadside boulders
    const canInstance = typeof THREE.InstancedMesh === 'function'
      && typeof THREE.Matrix4 === 'function'
      && typeof THREE.Quaternion === 'function'
      && typeof THREE.Vector3 === 'function';

    if (canInstance) {
      const tmp = {
        identQuat: new THREE.Quaternion(),
        pos: new THREE.Vector3(),
        scale: new THREE.Vector3(),
        mat: new THREE.Matrix4()
      };
      if (pierSpecs.length) {
        const mPiers = makeInstancedLayer(THREE, geos.unitCyl, mats.concrete, pierSpecs.length, 'TW_Alpine_Bridge_Piers');
        let c = 0;
        for (let i = 0; i < pierSpecs.length; i++) {
          const p = pierSpecs[i];
          c = pushPlumbInstance(mPiers, c, p.x, p.y, p.z, p.d, p.h, p.d, tmp);
        }
        mPiers.count = c;
        if (mPiers.instanceMatrix) mPiers.instanceMatrix.needsUpdate = true;
        grp.add(mPiers);
      }
      if (hazardSpecs.length) {
        const mHazard = makeInstancedLayer(THREE, geos.unitCyl, mats.hazardPost, hazardSpecs.length, 'TW_Mountain_ReflectorPosts');
        let c = 0;
        for (let i = 0; i < hazardSpecs.length; i++) {
          const h = hazardSpecs[i];
          c = pushPlumbInstance(mHazard, c, h.x, h.y, h.z, 0.14, 0.85, 0.14, tmp);
        }
        mHazard.count = c;
        if (mHazard.instanceMatrix) mHazard.instanceMatrix.needsUpdate = true;
        grp.add(mHazard);
      }
      if (rockSpecs.length) {
        const mRocks = makeInstancedLayer(THREE, geos.unitRock, mats.rockEdge, rockSpecs.length, 'TW_Offroad_RockEdges');
        let c = 0;
        for (let i = 0; i < rockSpecs.length; i++) {
          const rk = rockSpecs[i];
          c = pushPlumbInstance(mRocks, c, rk.x, rk.y, rk.z, 0.9, 0.55, 1.3, tmp);
        }
        mRocks.count = c;
        if (mRocks.instanceMatrix) mRocks.instanceMatrix.needsUpdate = true;
        grp.add(mRocks);
      }
    }
  }

  function inLocalRunwayZone(x, z) {
    // Never draw public roads across the Songshan (RCSS) runway / apron strip.
    try {
      if (typeof localRunway !== 'function' || typeof runway10 === 'undefined') return false;
      const f = localRunway(x, z);
      return Math.abs(f.along) < runway10.length / 2 + 120 && Math.abs(f.cross) < runway10.width / 2 + 68;
    } catch (_) { return false; }
  }

  function refreshNear(scene, cx, cz, lonLatToWorld, renderedGround) {
    if (typeof lonLatToWorld === 'function') lastLonLatToWorld = lonLatToWorld;
    if (typeof renderedGround === 'function') lastRenderedGround = renderedGround;

    if (!scene || typeof THREE === 'undefined') return 0;
    if (!ensureScenicBuilt(lastLonLatToWorld, lastRenderedGround)) return 0;

    // Ensure N1 Freeway is built so NLSC deduplication against N1 (65m) is always accurate
    const n1 = typeof root !== 'undefined' ? root.SkyboundTaiwanN1Freeway : null;
    if (n1 && typeof n1.ensureBuilt === 'function' && lastLonLatToWorld) {
      n1.ensureBuilt(lastLonLatToWorld, lastRenderedGround);
    }

    // Lazy NLSC loader hookup
    const nlscRaw = getGlobalNlscData();
    if (!nlscRaw && !nlscLoadPromise) {
      ensureNlscLoaded(lastLonLatToWorld, lastRenderedGround);
    } else if (nlscRaw && !nlscIndexed && lastLonLatToWorld) {
      indexNlscSegments(lastLonLatToWorld);
    }

    const curGroundY = typeof lastRenderedGround === 'function'
      ? (lastRenderedGround(cx, cz) || 0) + (lastRenderedGround(cx + 800, cz) || 0) * 0.25 + (lastRenderedGround(cx, cz + 800) || 0) * 0.25
      : 0;
    const groundChanged = Math.abs(curGroundY - lastBuildGroundY) > 0.35;
    const moved = Math.hypot(cx - lastBuildPos.x, cz - lastBuildPos.z);
    if (!nlscJustIndexed && !groundChanged && moved < REBUILD_MOVE_M && streamGroup) {
      return renderedScenicSegments + renderedNlscSegments;
    }

    lastBuildPos = { x: cx, z: cz };
    lastBuildGroundY = curGroundY;
    nlscJustIndexed = false;

    if (streamGroup && streamGroup.parent) {
      streamGroup.parent.remove(streamGroup);
      streamGroup.traverse((o) => {
        if (o.geometry && !o.geometry.userData?.shared && typeof o.geometry.dispose === 'function') {
          o.geometry.dispose();
        }
      });
    }

    const mats = getSharedMaterials(THREE);
    const geos = getSharedGeometries(THREE);
    const grp = new THREE.Group();
    grp.name = 'Taiwan_Full_Road_Network_3D';

    const scenicList = collectNearbySegments(scenicBuckets, cx, cz, SCENIC_STREAM_RADIUS, SCENIC_BUCKET_LIMIT, lastRenderedGround, false);
    const nlscList = nlscIndexed
      ? collectNearbySegments(nlscBuckets, cx, cz, NLSC_STREAM_RADIUS, NLSC_BUCKET_LIMIT, lastRenderedGround, true)
      : [];

    renderSmoothRoadRibbons(THREE, grp, scenicList, nlscList, mats, geos, lastRenderedGround);
    buildRoadSignsForScenic(THREE, grp, scenicList, mats);

    scene.add(grp);
    streamGroup = grp;
    renderedScenicSegments = scenicList.length;
    renderedNlscSegments = nlscList.length;

    return renderedScenicSegments + renderedNlscSegments;
  }

  function getStats() {
    return {
      scenicRouteCount: TAIWAN_SCENIC_ROUTES.length,
      scenicSegments: scenicSegments.length,
      nlscLoaded: Boolean(getGlobalNlscData()),
      nlscIndexed,
      nlscPolylines: nlscPolylineCount,
      nlscSegments: nlscSegments.length,
      renderedScenicSegments,
      renderedNlscSegments,
      spotCount: SCENIC_DRIVE_SPOTS.length
    };
  }

  const api = {
    TAIWAN_SCENIC_ROUTES,
    TAIWAN_INTERCHANGE_CONNECTORS,
    SCENIC_DRIVE_SPOTS,
    ensureNlscLoaded,
    refreshNear,
    sampleRoadSurface,
    findNearestScenicSegment,
    getRoadBarriers: (seg) => roadBarriers.get(seg) || [],
    isNearRoad,
    isNearScenicRoute,
    getStats
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof root !== 'undefined') {
    root.SkyboundTaiwanRoads = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
