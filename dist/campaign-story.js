'use strict';
// v0.65 Unified Single Home Hub (Home / Story / Online Multiplayer / Challenges / Tactical / Free Flight / Scenery / Settings)
(function (globalScope) {
  const PROGRESS_KEY = 'skybound.campaignProgress.v1';
  const CAREER_META_KEY = 'skybound.campaignCareer.v1';
  const SIM_CAREER_KEY = 'skybound.career.v1';

  const RANKS = [
    { minXp: 0, title: '實習副駕駛 F/O', badge: '🪶' },
    { minXp: 350, title: '民航副機長 S/O', badge: '✈' },
    { minXp: 900, title: '資深正機長 CAPT', badge: '⭐' },
    { minXp: 1800, title: '特勤戰術官 INSTR', badge: '🦅' },
    { minXp: 3200, title: '王牌飛行員 ACE', badge: '🔥' },
    { minXp: 5200, title: '蒼穹傳奇 LEGEND', badge: '👑' }
  ];

  const MEDALS = [
    { id: 'first_wings', icon: '🛫', name: '晨曦首航', desc: '完成任意 1 個劇情或挑戰任務' },
    { id: 'skyline_ace', icon: '🏙️', name: '台北低空王', desc: '通過 EP.02 信義天際摩天樓挑戰' },
    { id: 'storm_breaker', icon: '⛈️', name: '颱風破雲者', desc: '突破 EP.03 凱米颱風強烈風切' },
    { id: 'carrier_hawk', icon: '⚓', name: '航艦彈射手', desc: '完成 EP.04 海上航艦彈射升空' },
    { id: 'fuel_master', icon: '⛽', name: '雲上接管者', desc: '完成 EP.05 KC-135 高空編隊補給' },
    { id: 'sky_guardian', icon: '🎯', name: '防空攔截王牌', desc: '完成 EP.06 中央山脈領空捍衛' },
    { id: 'campaign_hero', icon: '🏆', name: '蒼穹七章傳奇', desc: '通關全部 7 章《蒼穹守望者》戰役' },
    { id: 'perfectionist', icon: '🌟', name: '三星大師', desc: '在任一章節拿到 ★★★ 滿星評價' },
    { id: 'daily_pilot', icon: '📅', name: '每日值勤官', desc: '完成一次「今日緊急派遣」任務' },
    { id: 'speed_demon', icon: '⚡', name: '低空極速狂人', desc: '完成一次「低空峽谷極速衝刺」' },
    { id: 'world_conqueror', icon: '🌏', name: '跨國遠征王', desc: '完成任一跨國都會遠征章節 (WP.08–WP.15) 或跨國巡迴賽' },
    { id: 'aerobatic_ace', icon: '🎪', name: '雷虎特技王牌', desc: '完成「雷虎特技飛行公演」或達成 360° 特技支線目標' }
  ];

  const CHAPTERS = [
    {
      id: 1,
      code: 'EP.01',
      title: '晨曦首航：淡水河巡禮',
      subtitle: '松山起飛 · 三階段低空認識台北盆地',
      image: 'assets/campaign/ch1.jpg',
      aircraft: 'c172s',
      departure: 'RCSS',
      destination: 'RCTP',
      lesson: 'free',
      startType: 'runway',
      weather: '0',
      time: '06:20',
      objectiveDistM: 6800,
      parTimeS: 220,
      rewardMoney: 5000,
      rewardXp: 180,
      maxSafeG: 3.5,
      targetText: '① 跑道離地爬升 ② 維持 600+ ft (183m) 掠過基隆河 ③ 累積巡航 6.8 km',
      story: '清晨六點二十分，晨曦染金了大屯山與淡水河。你剛通過民航機師檢定，將與周教官駕駛 Cessna 172S 從松山 10 跑道首飛，依序完成離地、低空走廊巡航與平飛穩定考驗。',
      radio: [
        { delay: 1.5, speaker: '周教官 · RCSS教席', text: '「晨風，歡迎來到真正的天空！油門推滿，達 55 節輕輕拉桿離地。」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 加速離地爬升至 400 ft (122m)',
          check: f => !f.ended && !f.ground && f.y >= 122,
          radio: { speaker: '台北近場台 · Taipei Approach', text: '「Skybound-01 已離地！請繼續爬升並沿淡水河向西進入第二階段巡航。」' }
        },
        {
          label: '階段 2/3 · 保持 600+ ft (183m) 巡航累積 3 km',
          check: (f, st) => !f.ended && !f.ground && f.y >= 183 && st.flownM >= 3000,
          radio: { speaker: '副駕駛 · 周教官', text: '「看左側信義區 101 玻璃帷幕在晨光中反光了！穩住姿態完成最後一段航程！」' }
        },
        {
          label: '階段 3/3 · 穩定 600+ ft (183m) 完成 6.8 km 盆地巡禮',
          check: (f, st) => !f.ended && !f.ground && f.y >= 183 && st.flownM >= 6800
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && st.flownM >= 6800 && f.y >= 183
    },
    {
      id: 2,
      code: 'EP.02',
      title: '信義天際：低空都會穿梭',
      subtitle: 'A220-300 交機調度 · 閃避摩天樓防撞驗證',
      image: 'assets/campaign/ch2.jpg',
      aircraft: 'a223',
      departure: 'RCSS',
      destination: 'RCTP',
      lesson: 'free',
      startType: 'runway',
      weather: 'clouds',
      time: '16:35',
      objectiveDistM: 12000,
      parTimeS: 165,
      rewardMoney: 8000,
      rewardXp: 240,
      maxSafeG: 3.4,
      targetText: '① 松山離場爬升 ② 安全閃避信義高樓區 (> 900 ft) ③ 巡航飛往桃園 12 km',
      story: '全新塗裝的 A220-300 完成松山靜態檢驗，急須調度飛往桃園國際機場投入春運。金色斜陽下雲層低垂，市區摩天樓林立，切記拉高安全離地高，一旦擦撞大樓將立即爆毀！',
      radio: [
        { delay: 1.5, speaker: '松山塔台 · Songshan Tower', text: '「Horizon-220，10 號跑道允許起飛，離地後避開 101 高樓群！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 起飛離地收輪爬升 (> 500 ft)',
          check: f => !f.ended && !f.ground && f.y >= 155,
          radio: { speaker: '機長座艙警告 · GPWS', text: '「高度安全確認！前方進入都會高樓空域，請爬升至 1,000 ft 以上保持淨空。」' }
        },
        {
          label: '階段 2/3 · 爬升越過摩天樓群 (> 1,000 ft · 5.6 km)',
          check: (f, st) => !f.ended && f.y >= 305 && st.flownM >= 5600,
          radio: { speaker: '桃機進場管制 · RCTP APP', text: '「Horizon-220 雷達識別完成！繼續向西推進完成 12 km 調度航段。」' }
        },
        {
          label: '階段 3/3 · 穩定維持高空走廊達 12 km',
          check: (f, st) => !f.ended && !f.ground && f.y >= 305 && st.flownM >= 12000
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && st.flownM >= 12000 && f.y >= 305
    },
    {
      id: 3,
      code: 'EP.03',
      title: '風暴迫降：凱米颱風微下衝切',
      subtitle: '暴雨強風切 · 三階段穿雲突圍考驗',
      image: 'assets/campaign/ch3.jpg',
      aircraft: 'b38m',
      departure: 'RCTP',
      destination: 'RCKH',
      lesson: 'free',
      startType: 'runway',
      weather: 'storm',
      time: '17:45',
      objectiveDistM: 6000,
      parTimeS: 120,
      rewardMoney: 12000,
      rewardXp: 320,
      maxSafeG: 3.6,
      targetText: '① 頂風起飛抗側風 ② 穿雲爬升突破 1,500 ft ③ 穩定南下航道 6 km（或落地高雄）',
      story: '強烈颱風逼近南台灣，雷雨雲籠罩桃園與海峽西岸。艙內坐著 162 名返鄉旅客，你必須頂著閃電與劇烈氣流穩住 737 MAX 仰角與空速，安全穿雲爬升、突破暴風層！',
      radio: [
        { delay: 1.5, speaker: '氣象雷達警報 · WEATHER', text: '「前方跑道延伸線偵測強烈微下衝氣流！起飛後注意空速與仰角保持！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 暴風雨起飛離地 (> 550 ft)',
          check: f => !f.ended && !f.ground && f.y >= 170,
          radio: { speaker: '客艙廣播 · PURSER', text: '「各位旅客您好，受颱風環流影響氣流不穩，機長正全力拉升穿透雲層。」' }
        },
        {
          label: '階段 2/3 · 頂住風切爬升至 1,500 ft 以上',
          check: (f, st) => !f.ended && f.y >= 460 && st.flownM >= 3200,
          radio: { speaker: '戰情指揮室 · OPS', text: '「漂亮！已穿過最劇烈的亂流區！繼續維持航向完成 6 km 突圍。」' }
        },
        {
          label: '階段 3/3 · 完成 6.0 km 暴風突圍或安全落地',
          check: (f, st) => !f.ended && ((f.finished && f.landed) || (!f.ground && st.flownM >= 6000 && f.y >= 460))
        }
      ],
      winCondition: (f, st) => !f.ended && ((f.finished && f.landed) || (!f.ground && st.flownM >= 6000 && f.y >= 460))
    },
    {
      id: 4,
      code: 'EP.04',
      title: '太平洋黎明：航艦彈射升空',
      subtitle: '海上航艦艦載機實彈戰備',
      image: 'assets/campaign/ch4.jpg',
      aircraft: 'sf16',
      departure: 'CVN78',
      destination: 'RCYU',
      quickPreset: 'carrierCatapult',
      startType: 'runway',
      weather: 'clouds',
      time: '13:15',
      objectiveDistM: 5500,
      parTimeS: 95,
      rewardMoney: 15000,
      rewardXp: 380,
      maxSafeG: 7.8,
      targetText: '① 後燃器全開彈射離艦 ② 高速爬升達 1,200 ft ③ 切入東部海岸戰巡 5.5 km',
      story: '東部外海海域偵測不明無人偵察機訊號。航空母艦甲板蒸汽滾滾，後燃器轟鳴聲劃破海風——彈射鎖解除，台灣防空尖兵即刻升空攔截！',
      radio: [
        { delay: 1.0, speaker: '航艦甲板長 · AIR BOSS', text: '「Viper-1 進入 1 號彈射槽！油門推至 100% 滿推力後燃器，準備彈射！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 離艦升空收起落架 (> 300 ft)',
          check: f => !f.ended && !f.ground && f.y >= 95,
          radio: { speaker: '作戰管制官 · E-2K HAWKEYE', text: '「Viper-1 順利離艦！立即爬升至 1,200 ft 以上切入花東外海攔截航線！」' }
        },
        {
          label: '階段 2/3 · 高速爬升至 1,200+ ft 戰巡高度',
          check: (f, st) => !f.ended && f.y >= 365 && st.flownM >= 2600,
          radio: { speaker: '僚機 · VIPER-2', text: '「已目視花東海岸線！加速推進至 5.5 km 戰術巡邏點！」' }
        },
        {
          label: '階段 3/3 · 抵達 5.5 km 東海防空戰巡點',
          check: (f, st) => !f.ended && !f.ground && st.flownM >= 5500 && f.y >= 365
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && st.flownM >= 5500 && f.y >= 365
    },
    {
      id: 5,
      code: 'EP.05',
      title: '雲上生死線：高空空中加油',
      subtitle: 'KC-135 精密編隊對接補給',
      image: 'assets/campaign/ch5.jpg',
      aircraft: 'sf16',
      departure: 'RCYU',
      destination: 'RCKH',
      quickPreset: 'refueling',
      startType: 'air',
      weather: 'clouds',
      time: '16:10',
      objectiveDistM: 6000,
      parTimeS: 100,
      rewardMoney: 18000,
      rewardXp: 440,
      maxSafeG: 6.5,
      targetText: '① 靠近 KC-135 編隊空域 (10 秒) ② 穩定保持速度姿態 (24 秒 · 3.5 km) ③ 完成 6 km 補給編隊 (34 秒)',
      story: '經過一小時驅離巡邏，戰機內油已跌破安全餘裕。KC-135 加油機在萬呎金黃雲海上展開伸縮加油管，你必須將機速與姿態控至毫釐之間！',
      radio: [
        { delay: 1.2, speaker: '加油官 · TEXACO-21', text: '「Viper-1，我是 Texaco-21，依機腹 PDI 燈號緩慢前推逼近對接區！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 進入加油機編隊區 (穩定飛行 10 秒)',
          check: (f, st) => !f.ended && !f.ground && st.elapsedS >= 10,
          radio: { speaker: '系統語音 · FUEL ALERT', text: '「油門微調表現穩定！繼續保持高度與姿態進行高空輸油編隊！」' }
        },
        {
          label: '階段 2/3 · 維持編隊輸油進度 (累積 24 秒 / 3.5 km)',
          check: (f, st) => !f.ended && st.elapsedS >= 24 && (f.fuel > 3200 || st.flownM >= 3500),
          radio: { speaker: '加油官 · TEXACO-21', text: '「輸油作業即將完成，太穩的操縱手感了！準備脫離編隊！」' }
        },
        {
          label: '階段 3/3 · 安全脫離並飛越 6.0 km 補給空域',
          check: (f, st) => !f.ended && st.elapsedS >= 34 && (f.fuel > 3400 || st.flownM >= 6000)
        }
      ],
      winCondition: (f, st) => !f.ended && st.elapsedS >= 34 && (f.fuel > 3400 || st.flownM >= 6000)
    },
    {
      id: 6,
      code: 'EP.06',
      title: '蒼穹守望：中央山脈領空捍衛',
      subtitle: '雷達鎖定 · 實彈空對空攔截',
      image: 'assets/campaign/ch6.jpg',
      aircraft: 'm2000',
      departure: 'RCMQ',
      destination: 'RCYU',
      lesson: 'tactical',
      tacticalScenario: 'intercept',
      startType: 'runway',
      weather: 'clouds',
      time: '17:10',
      objectiveDistM: 7000,
      parTimeS: 125,
      rewardMoney: 22000,
      rewardXp: 520,
      maxSafeG: 8.5,
      targetText: '① 緊急升空啟用雷達 ② 高空高速巡弋中央山脈 ③ 清除威脅或壓制空域 7 km',
      story: '多名高空不明飛行器越過識別區飛向中央山脈。空防響起最高警戒，駕駛幻象 2000 以超音速直衝蒼穹，用飛彈與機砲守住台灣最高空域防線！',
      radio: [
        { delay: 1.5, speaker: '空軍戰管 · CAP CTRL', text: '「緊急起飛！打開右側戰術雷達鎖定來襲目標，準備武器授權！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 緊急升空爬升 (> 800 ft)',
          check: f => !f.ended && !f.ground && f.y >= 245,
          radio: { speaker: '座艙電戰系統 · RWR', text: '「Radar Contact！按下空白鍵或飛彈鈕鎖定發射，注意山脈地形高度！」' }
        },
        {
          label: '階段 2/3 · 高空攔截掃蕩 (累積 4.0 km / 22 秒)',
          check: (f, st) => !f.ended && (f.finished || (st.elapsedS >= 22 && st.flownM >= 4000)),
          radio: { speaker: '總指揮部 · HQ', text: '「蒼穹守望者，敵訊號正逐步潰散！完成空域掃蕩巡弋即可返場！」' }
        },
        {
          label: '階段 3/3 · 徹底淨空中央山脈防線 (7.0 km)',
          check: (f, st) => !f.ended && (f.finished || (st.elapsedS >= 38 && st.flownM >= 7000))
        }
      ],
      winCondition: (f, st) => !f.ended && (f.finished || (st.elapsedS >= 38 && st.flownM >= 7000))
    },
    {
      id: 7,
      code: 'EP.07',
      title: '終章夜航：晶圓專機直達東京',
      subtitle: '747-8F 深夜高空跨國貨運航線',
      image: 'assets/campaign/ch7.jpg',
      aircraft: 'sf748',
      departure: 'RCTP',
      destination: 'RJAA',
      lesson: 'free',
      startType: 'runway',
      weather: 'wet',
      time: '22:30',
      objectiveDistM: 7500,
      parTimeS: 130,
      rewardMoney: 30000,
      rewardXp: 700,
      maxSafeG: 3.2,
      targetText: '① 夜雨重載起飛 ② 平穩爬升至 1,500 ft 鳥瞰夜景 ③ 切入高空國際航道 7.5 km',
      story: '這是這趟傳奇戰役的最終章。深夜十點半桃園滂沱夜雨，四具巨型渦扇引擎點亮濕漉漉的跑道與萬家燈火——載滿寶島科技的希望，飛向繁星夜空！',
      radio: [
        { delay: 1.5, speaker: '桃園地面席 · RCTP GND', text: '「Formosa Heavy-748，晶片貨櫃鎖固完成，05L 跑道允許重載起飛！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 重載離地正爬升 (> 500 ft)',
          check: f => !f.ended && !f.ground && f.y >= 155,
          radio: { speaker: '副機長 · FIRST OFFICER', text: '「正爬升率收輪！下方台灣都會夜燈與車流真壯觀，繼續爬升至 1,500 ft！」' }
        },
        {
          label: '階段 2/3 · 爬升穿越新北台北夜空 (> 1,500 ft · 4.2 km)',
          check: (f, st) => !f.ended && f.y >= 460 && st.flownM >= 4200,
          radio: { speaker: '台灣區域區管 · TPE CTR', text: '「Formosa-748，感謝你們這七章守護了整座島嶼的天空。最後一段加速切入巡航！」' }
        },
        {
          label: '階段 3/3 · 切入高空繁星巡航航道 (7.5 km)',
          check: (f, st) => !f.ended && !f.ground && st.flownM >= 7500 && f.y >= 460
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && st.flownM >= 7500 && f.y >= 460
    }
  ];

  const WORLD_CHAPTERS = [
    {
      id: 8,
      isWorld: true,
      code: 'WP.08',
      title: '東京破曉：羽田灣岸與晴空塔巡航',
      subtitle: '日本東京羽田 (RJTT) · 彩虹大橋、東京鐵塔與富士山晨光',
      image: 'assets/campaign/ch1.jpg',
      aircraft: 'a223',
      departure: 'RJTT',
      destination: 'RJAA',
      lesson: 'free',
      startType: 'runway',
      weather: '0',
      time: '06:30',
      objectiveDistM: 5600,
      parTimeS: 110,
      rewardMoney: 26000,
      rewardXp: 580,
      maxSafeG: 3.5,
      targetText: '① 東京羽田 34R 起飛 ② 掠過彩虹大橋與東京鐵塔天際線 (> 900 ft) ③ 飛往成田走廊 5.6 km',
      story: '破曉時分的東京灣金光閃耀，遠方海拔 3,776 公尺的富士山在晨霧中清晰可見。你將駕駛 A220-300 自東京羽田起飛，沿東京灣彩虹大橋、東京鐵塔與晴空塔天際線巡航，展開跨國遠征第一章！',
      radio: [
        { delay: 1.4, speaker: '東京羽田塔台 · RJTT TWR', text: '「Formosa-801，早安東京！34R 跑道允許起飛，離場後可目視左側東京鐵塔與富士山！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 東京羽田起飛爬升 (> 500 ft)',
          check: f => !f.ended && !f.ground && f.y >= 155,
          radio: { speaker: '東京進場台 · TOKYO APP', text: '「Formosa-801 雷達接觸！前方進入彩虹大橋與丸之內摩天樓空域，請保持 900 ft 以上。」' }
        },
        {
          label: '階段 2/3 · 飛越東京灣與晴空塔走廊 (> 900 ft · 3.0 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 275 && st.flownM >= 3000,
          radio: { speaker: '副機長 · FIRST OFFICER', text: '「機長你看！晴空塔與東京鐵塔就在翼下，東京灣的日出太震撼了！」' }
        },
        {
          label: '階段 3/3 · 穩定切入關東成田航道 (5.6 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 275 && st.flownM >= 5600
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && f.y >= 275 && st.flownM >= 5600
    },
    {
      id: 9,
      isWorld: true,
      code: 'WP.09',
      title: '香江風雲：維多利亞港雷暴穿雲',
      subtitle: '香港赤鱲角 (VHHH) · 青馬大橋、IFC 與 ICC 摩天峽谷',
      image: 'assets/campaign/ch3.jpg',
      aircraft: 'b38m',
      departure: 'VHHH',
      destination: 'RCKH',
      lesson: 'free',
      startType: 'runway',
      weather: 'storm',
      time: '18:15',
      objectiveDistM: 6200,
      parTimeS: 118,
      rewardMoney: 32000,
      rewardXp: 650,
      maxSafeG: 3.6,
      targetText: '① 赤鱲角頂風起飛 ② 飛越青馬大橋與維多利亞港雙塔 (> 1,300 ft) ③ 突破南海雷雨帶 6.2 km',
      story: '南海熱帶低壓籠罩香江，維多利亞港兩岸的 IFC 國際金融中心、中銀大廈與九龍 ICC 環球貿易廣場在閃電與霓虹中聳立。頂住大嶼山地形亂流與強風切，帶領滿載航班衝出雷暴！',
      radio: [
        { delay: 1.4, speaker: '香港塔台 · HONG KONG TWR', text: '「Bauhinia-738，大嶼山北側有強烈風切，07L 跑道允許起飛，注意避開青馬大橋主塔高度！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 赤鱲角人工島頂風離地 (> 550 ft)',
          check: f => !f.ended && !f.ground && f.y >= 170,
          radio: { speaker: '香港離場台 · HKG DEP', text: '「已越過赤鱲角東岸！前方通過青馬大橋與維港高樓群，請拉升至 1,300 ft 以上！」' }
        },
        {
          label: '階段 2/3 · 穿越維港 IFC/ICC 摩天樓空域 (> 1,300 ft · 3.4 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 397 && st.flownM >= 3400,
          radio: { speaker: '客艙乘務長 · PURSER', text: '「窗外維多利亞港的夜景穿過雨幕了！機長操縱非常穩健！」' }
        },
        {
          label: '階段 3/3 · 衝出香港雷雨區切入海峽航路 (6.2 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 397 && st.flownM >= 6200
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && f.y >= 397 && st.flownM >= 6200
    },
    {
      id: 10,
      isWorld: true,
      code: 'WP.10',
      title: '琉球碧海：沖繩那霸緊急防空攔截',
      subtitle: '沖繩那霸 (ROAH) · 首里城、慶良間珊瑚海超音速巡弋',
      image: 'assets/campaign/ch6.jpg',
      aircraft: 'sf16',
      departure: 'ROAH',
      destination: 'RCYU',
      lesson: 'tactical',
      tacticalScenario: 'intercept',
      startType: 'runway',
      weather: 'clouds',
      time: '15:40',
      objectiveDistM: 6800,
      parTimeS: 105,
      rewardMoney: 35000,
      rewardXp: 720,
      maxSafeG: 8.5,
      targetText: '① 那霸 18R 緊急起飛 ② 掠過那霸港與首里城爬升 ③ 聯合防空攔截巡弋 6.8 km',
      story: '沖繩那霸基地響起聯合防空警笛！駕駛改裝強化的 F-16V 自那霸海濱跑道後燃器全開升空，俯瞰翡翠色珊瑚礁海與朱紅首里城，與盟友戰機共同捍衛第一島鏈空域！',
      radio: [
        { delay: 1.2, speaker: '那霸戰管 · NAHA GCI', text: '「Viper-Okinawa，緊急升空授權！離地後開滿後燃器切入西南海空域！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 那霸跑道後燃器緊急升空 (> 750 ft)',
          check: f => !f.ended && !f.ground && f.y >= 230,
          radio: { speaker: '預警機 · AWACS MAGIC', text: '「雷達鏈路已同步！可使用 M 鍵飛彈或 K 鍵機砲掃蕩目標！」' }
        },
        {
          label: '階段 2/3 · 高速戰備巡弋琉球走廊 (3.6 km)',
          check: (f, st) => !f.ended && st.flownM >= 3600,
          radio: { speaker: '僚機 · RYUKYU-2', text: '「首里城與那霸港區安全無虞，繼續推進至 6.8 km 防空界線！」' }
        },
        {
          label: '階段 3/3 · 完成琉球防空識別區壓制 (6.8 km)',
          check: (f, st) => !f.ended && !f.ground && st.flownM >= 6800
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && st.flownM >= 6800
    },
    {
      id: 11,
      isWorld: true,
      code: 'WP.11',
      title: '漢江星河：首爾仁川跨海極光夜航',
      subtitle: '韓國首爾仁川 (RKSI) · 仁川大橋、松島與 555m 樂天世界塔',
      image: 'assets/campaign/ch7.jpg',
      aircraft: 'sf748',
      departure: 'RKSI',
      destination: 'RCTP',
      lesson: 'free',
      startType: 'runway',
      weather: 'wet',
      time: '21:15',
      objectiveDistM: 7000,
      parTimeS: 125,
      rewardMoney: 38000,
      rewardXp: 780,
      maxSafeG: 3.3,
      targetText: '① 仁川 33L 重載夜航起飛 ② 飛越仁川跨海大橋與松島摩天樓群 ③ 爬升鳥瞰首爾 N首爾塔與樂天塔 7 km',
      story: '仁川國際機場燈火通明，747-8F 滿載東北亞精密半導體設備準備夜航返台。起飛後翼下即是綿延入海的仁川跨海大橋、松島國際都市與高達 555 公尺的首爾樂天世界塔！',
      radio: [
        { delay: 1.4, speaker: '仁川塔台 · INCHEON TWR', text: '「Dynasty Heavy，仁川 33L 跑道允許起飛，離場後沿仁川大橋與松島走廊爬升！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 仁川重載離地爬升 (> 500 ft)',
          check: f => !f.ended && !f.ground && f.y >= 155,
          radio: { speaker: '首爾進場台 · SEOUL APP', text: '「Dynasty Heavy，正通過仁川大橋與松島摩天樓群，東北方可見南山 N首爾塔與樂天世界塔燈光！」' }
        },
        {
          label: '階段 2/3 · 穿越松島與漢江都會夜空 (> 1,400 ft · 3.8 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 427 && st.flownM >= 3800,
          radio: { speaker: '副機長 · FIRST OFFICER', text: '「首爾與仁川的跨海夜景不輸台北！四具引擎推力穩定，繼續加速！」' }
        },
        {
          label: '階段 3/3 · 切入黃海高空越洋航路 (7.0 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 427 && st.flownM >= 7000
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && f.y >= 427 && st.flownM >= 7000
    },
    {
      id: 12,
      isWorld: true,
      code: 'WP.12',
      title: '獅城璀璨：新加坡濱海灣金沙巡禮',
      subtitle: '新加坡樟宜 (WSSS) · 金沙三塔空中花園、擎天樹與金融天際線',
      image: 'assets/campaign/ch2.jpg',
      aircraft: 'a223',
      departure: 'WSSS',
      destination: 'RPLL',
      lesson: 'free',
      startType: 'runway',
      weather: '0',
      time: '17:30',
      objectiveDistM: 6000,
      parTimeS: 112,
      rewardMoney: 42000,
      rewardXp: 850,
      maxSafeG: 3.5,
      targetText: '① 樟宜 02L 起飛 ② 低空巡禮濱海灣金沙三塔與擎天樹 (> 1,000 ft) ③ 飛越馬六甲海峽走廊 6 km',
      story: '赤道夕陽將新加坡海峽染成紫金色。自享譽全球的樟宜機場起飛，沿東海岸飛往濱海灣——親眼俯瞰濱海灣金沙酒店三塔頂端的空中花園船體、超級擎天樹與金融區摩天大樓群！',
      radio: [
        { delay: 1.4, speaker: '樟宜塔台 · CHANGI TWR', text: '「Merlion-220，樟宜 02L 跑道允許起飛，核准沿濱海灣金沙酒店走廊景觀離場！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 樟宜機場離地爬升 (> 500 ft)',
          check: f => !f.ended && !f.ground && f.y >= 155,
          radio: { speaker: '新加坡雷達席 · SIN RADAR', text: '「Merlion-220，前方即為濱海灣金沙酒店三塔與擎天樹花園，保持 1,000 ft 以上安全高度！」' }
        },
        {
          label: '階段 2/3 · 掠過濱海灣金沙與金融區天際線 (> 1,000 ft · 3.2 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 305 && st.flownM >= 3200,
          radio: { speaker: '客艙廣播 · CAPTAIN PA', text: '「各位貴賓，本機下方正是新加坡地標濱海灣金沙酒店與摩天輪，祝您旅途愉快！」' }
        },
        {
          label: '階段 3/3 · 完成獅城海峽巡航航段 (6.0 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 305 && st.flownM >= 6000
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && f.y >= 305 && st.flownM >= 6000
    },
    {
      id: 13,
      isWorld: true,
      code: 'WP.13',
      title: '南洋烈風：馬尼拉灣超音速救援護航',
      subtitle: '菲律賓馬尼拉 (RPLL) · BGC 摩天樓、海灣摩天輪與呂宋風暴',
      image: 'assets/campaign/ch5.jpg',
      aircraft: 'm2000',
      departure: 'RPLL',
      destination: 'RCKH',
      lesson: 'free',
      startType: 'runway',
      weather: 'clouds',
      time: '16:15',
      objectiveDistM: 6600,
      parTimeS: 100,
      rewardMoney: 48000,
      rewardXp: 960,
      maxSafeG: 8.5,
      targetText: '① 馬尼拉 06 跑道極速升空 ② 穿越馬卡蒂／BGC 摩天樓與海灣摩天輪 (> 1,150 ft) ③ 高空超音速北上巴士海峽 6.6 km',
      story: '東南亞氣象支援任務！熱帶風暴生成於呂宋島東方，你將駕駛幻象 2000 自馬尼拉尼諾伊國際機場緊急升空，掠過馬尼拉灣摩天輪與 BGC 金融大樓群，以超音速衝上巴士海峽開闢安全氣象走廊！',
      radio: [
        { delay: 1.2, speaker: '馬尼拉塔台 · MANILA TWR', text: '「Mirage-Express，06 跑道允許全推力起飛！感謝台灣機隊支援跨國氣象走廊護航！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 馬尼拉跑道極速升空 (> 650 ft)',
          check: f => !f.ended && !f.ground && f.y >= 200,
          radio: { speaker: '馬尼拉區管 · MNL CTR', text: '「已越過馬卡蒂與馬尼拉灣摩天輪！全推力加速爬升北上！」' }
        },
        {
          label: '階段 2/3 · 高空高速衝刺呂宋走廊 (> 1,150 ft · 3.5 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 351 && st.flownM >= 3500,
          radio: { speaker: '總指揮官 · SKYBOUND HQ', text: '「六大國際都會遠征即將大功告成！保持全速衝過終點線！」' }
        },
        {
          label: '階段 3/3 · 完成 6.6 km 跨國遠征',
          check: (f, st) => !f.ended && !f.ground && f.y >= 351 && st.flownM >= 6600
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && f.y >= 351 && st.flownM >= 6600
    },
    {
      id: 14,
      isWorld: true,
      code: 'WP.14',
      title: '關西蒼穹：大阪灣跨海大橋與天守閣巡禮',
      subtitle: '日本大阪關西 (RJBB) · 臨空跨海大橋、大阪城天守閣與梅田藍天大廈',
      image: 'assets/campaign/ch2.jpg',
      aircraft: 'b38m',
      departure: 'RJBB',
      destination: 'RJTT',
      lesson: 'free',
      startType: 'runway',
      weather: '0',
      time: '16:40',
      objectiveDistM: 6400,
      parTimeS: 115,
      rewardMoney: 52000,
      rewardXp: 1050,
      maxSafeG: 3.5,
      targetText: '① 關西人工島 06R 起飛 ② 飛越臨空跨海大橋與大阪灣 (> 1,100 ft) ③ 俯瞰大阪城天守閣與梅田雙塔 6.4 km',
      story: '夕陽映照在大阪灣人工島與六甲山脈之間。你將駕駛 737 MAX 8 自關西國際機場起飛，沿著壯觀的跨海連絡橋飛向大阪市心，俯瞰白牆金瓦的大阪城天守閣、阿倍野 Harukas 與梅田空中庭園雙塔！',
      radio: [
        { delay: 1.3, speaker: '關西塔台 · KANSAI TWR', text: '「Formosa-814，關西 06R 跑道允許起飛，離場後沿大阪灣北上目視大阪城與梅田天際線！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 關西人工島起飛越過跨海大橋 (> 550 ft)',
          check: f => !f.ended && !f.ground && f.y >= 170,
          radio: { speaker: '關西離場台 · KANSAI DEP', text: '「已飛越關西連絡橋與臨空塔！左前方即為神戶六甲山與大阪港貨櫃船隊！」' }
        },
        {
          label: '階段 2/3 · 穿越淀川與大阪城天守閣走廊 (> 1,100 ft · 3.4 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 336 && st.flownM >= 3400,
          radio: { speaker: '副機長 · FIRST OFFICER', text: '「機長你看！大阪城天守閣的金飾與梅田藍天大廈的空中圓環清晰可見！」' }
        },
        {
          label: '階段 3/3 · 穩定切入東海道東京航路 (6.4 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 336 && st.flownM >= 6400
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && f.y >= 336 && st.flownM >= 6400
    },
    {
      id: 15,
      isWorld: true,
      code: 'WP.15',
      title: '暹羅金輝：曼谷湄南河與像素大廈夕照',
      subtitle: '泰國曼谷蘇凡納布 (VTBS) · 鄭王廟金塔、大皇宮與 314m 像素大廈',
      image: 'assets/campaign/ch1.jpg',
      aircraft: 'a320neo',
      departure: 'VTBS',
      destination: 'WSSS',
      lesson: 'free',
      startType: 'runway',
      weather: 'clouds',
      time: '17:50',
      objectiveDistM: 6800,
      parTimeS: 118,
      rewardMoney: 58000,
      rewardXp: 1180,
      maxSafeG: 3.5,
      targetText: '① 曼谷蘇凡納布 01R 起飛 ② 掠過湄南河大曲流與鄭王廟金塔 (> 1,150 ft) ③ 穿越曼谷像素大廈天際線 6.8 km',
      story: '金色暮光灑落暹羅灣與蜿蜒的湄南河。你將駕駛 A320neo 自曼谷蘇凡納布國際機場升空，飛越金碧輝煌的鄭王廟（黎明寺）與大皇宮尖塔，並在 314 公尺高的王權像素大廈玻璃帷幕旁劃過天際！',
      radio: [
        { delay: 1.3, speaker: '曼谷塔台 · SUVARNABHUMI TWR', text: '「Siam-320，Sawasdee Krub！01R 跑道允許起飛，離場後可飽覽湄南河與鄭王廟金色夕照！」' }
      ],
      stages: [
        {
          label: '階段 1/3 · 蘇凡納布跑道起飛爬升 (> 550 ft)',
          check: f => !f.ended && !f.ground && f.y >= 170,
          radio: { speaker: '曼谷近場台 · BANGKOK APP', text: '「Siam-320 雷達接觸！前方進入是隆金融區與王權像素大廈空域，保持 1,150 ft 以上！」' }
        },
        {
          label: '階段 2/3 · 巡禮湄南河曲流與鄭王廟金塔 (> 1,150 ft · 3.6 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 351 && st.flownM >= 3600,
          radio: { speaker: '客艙廣播 · CAPTAIN PA', text: '「各位旅客，下方蜿蜒發光的正是曼谷母親河——湄南河與鄭王廟高塔！」' }
        },
        {
          label: '階段 3/3 · 飛越暹羅灣切入南洋國際航路 (6.8 km)',
          check: (f, st) => !f.ended && !f.ground && f.y >= 351 && st.flownM >= 6800
        }
      ],
      winCondition: (f, st) => !f.ended && !f.ground && f.y >= 351 && st.flownM >= 6800
    }
  ];

  // Keep chapter IDs stable so previously earned aircraft remain unlocked.
  const SHORT_CHAPTERS = [
    {...CHAPTERS[0], id:16,code:'LOCAL.16',title:'松山定點進場',aircraft:'c172s',departure:'RCSS',finishLanding:true,weather:'0'},
    {...CHAPTERS[0], id:17,code:'LOCAL.17',title:'澎湖側風航線',aircraft:'c172s',departure:'RCQC',finishLanding:true,weather:'5.144'},
    {...CHAPTERS[1], id:18,code:'LOCAL.18',title:'桃園平穩飛行',aircraft:'a223',departure:'RCTP',smoothLimit:1.5,weather:'0'},
    {...CHAPTERS[5], id:19,code:'LOCAL.19',title:'花蓮轉彎訓練',aircraft:'sf16',departure:'RCYU',weather:'0'}
  ];
  const GLOBAL_CHAPTERS = [
    [36,'GL.36','阿爾卑斯越嶺：法蘭克福至蘇黎世','歐洲山岳走廊雙發客機調度','a223','EDDF','LSZH','clouds','10:30',36000,48000,920,'level',30,false,null,'① 法蘭克福 07C 起飛 ② 通過三段阿爾卑斯北麓航點 ③ 穩定姿態 30 秒完成調度檢定'],
    [37,'GL.37','英法海峽晨航：倫敦至巴黎','跨海峽客機離場與儀表進場準備','a320neo','EGLL','LFPG','wet','07:45',34000,52000,980,'level',35,false,null,'① 倫敦希斯洛 27R 起飛 ② 通過多佛海峽三航點 ③ 穩定平飛 35 秒進入巴黎進場'],
    [38,'GL.38','極地跨洋貨運：安克拉治至東京','747-8F 北太平洋重載高空巡航','sf748','PANC','RJAA','clouds','05:30',46000,68000,1200,'level',40,false,null,'① 安克拉治 07R 重載升空 ② 通過白令海航路門 ③ 高空穩定巡航 40 秒'],
    [39,'GL.39','加州海岸走廊：舊金山至洛杉磯','美國西岸沿岸轉向與巡航','b38m','KSFO','KLAX','0','16:20',32000,46000,880,'level',30,false,null,'① 舊金山 10L 起飛 ② 沿加州海岸通過三航點 ③ 平穩巡航 30 秒'],
    [40,'GL.40','北美東岸快線：多倫多至紐約','B777-300ER 五大湖至大西洋走廊','b773','CYYZ','KJFK','clouds','14:00',42000,62000,1150,'level',35,false,null,'① 多倫多 05 起飛爬升 ② 依序穿越東岸三航點 ③ 保持航姿穩定 35 秒'],
    [41,'GL.41','波斯灣夜航旗艦：杜拜至杜哈','A380 沙漠海岸夜間平飛與返場','sa380','OMDB','OTHH','0','21:15',38000,70000,1300,'level',35,false,null,'① 杜拜 12R 夜間升空 ② 穿越波斯灣三航點 ③ 保持平穩巡航 35 秒'],
    [42,'GL.42','塔斯曼海跨越：雪梨至奧克蘭','南半球跨海長程高空巡航檢定','b789','YSSY','NZAA','5.144','08:40',44000,64000,1180,'level',35,false,null,'① 雪梨 16R 起飛離場 ② 跨塔斯曼海通過三航點 ③ 側風下穩定巡航 35 秒'],
    [43,'GL.43','地中海黃金航線：馬德里至羅馬','伊比利至亞平寧半島高空調度','b38m','LEMD','LIRF','0','12:15',34000,50000,960,'level',30,false,null,'① 馬德里 14R 高原機場起飛 ② 飛越巴利阿里航點 ③ 穩定巡航 30 秒'],
    [44,'GL.44','安地斯山麓試飛：聖地牙哥戰術爬升','F-16V 高原機場高空高速機動','f16v','SCEL','SCEL','0','15:10',45000,56000,1100,'turn',20,true,null,'① 聖地牙哥 17R 後燃器升空 ② 通過安地斯山麓三航點 ③ 完成坡度轉彎並返場落地停住'],
    [45,'GL.45','赤道遠洋救援調度：開羅至約翰尼斯堡','An-124 重型運輸機非洲縱貫','an124','HECA','FAOR','clouds','06:30',48000,76000,1400,'level',40,false,null,'① 開羅 05C 重型起飛 ② 通過尼羅河走廊三航點 ③ 穩定巡航 40 秒']
  ].map(([id,code,title,subtitle,aircraft,departure,destination,weather,time,objectiveDistM,rewardMoney,rewardXp,skill,skillDuration,finishLanding,rewardAircraft,targetText])=>({
    id,code,title,subtitle,isGlobal:true,
    image:aircraft==='f16v'?'assets/campaign/ch6.jpg':aircraft==='an124'||aircraft==='sf748'?'assets/campaign/ch7.jpg':'assets/campaign/ch2.jpg',
    aircraft,departure,destination,lesson:'free',startType:departure==='CVN78'?'runway':'runway',
    weather,time,objectiveDistM,parTimeS:540,durationLabel:'約 5–8 分鐘',
    rewardMoney,rewardXp,rewardAircraft,maxSafeG:aircraft==='f16v'?7.5:3.2,
    skill,skillDuration,finishLanding,requiredGates:3,
    targetText,
    story:`${subtitle}（${departure} → ${destination}）。依序通過三個高空離場航道閘門，並完成穩定操作或返場落地，無須枯燥等待數小時即可完成航段檢定（亦可搭配加速或自由飛行續飛全程）。`,
    radio:[{delay:1.8,speaker:`${departure} 塔台`,text:`「Skybound-${id}，${departure} 跑道允許起飛，離場後依循三大圓航道閘門爬升！」`}],
    stages:[
      {label:'階段 1/4 · 起飛並通過離場航門 1',check:(f,st)=>!f.ground&&!f.ended&&st.gatesPassed>=1},
      {label:'階段 2/4 · 爬升通過航道閘門 2',check:(f,st)=>!f.ended&&st.gatesPassed>=2},
      {label:'階段 3/4 · 通過巡航閘門 3',check:(f,st)=>!f.ended&&st.gatesPassed>=3},
      {label:finishLanding?'階段 4/4 · 返場落地並在跑道停住':`階段 4/4 · 穩定飛行累計 ${skillDuration} 秒`,check:(f,st)=>finishLanding?!f.ended&&f.ground&&st.wasAirborne&&Math.hypot(f.vx||0,f.vz||0)<3&&st.nearAirport:st.stableS>=skillDuration}
    ],
    winCondition:(f,st)=>!f.ended&&st.gatesPassed>=3&&(finishLanding?f.ground&&st.wasAirborne&&st.nearAirport&&Math.hypot(f.vx||0,f.vz||0)<3:!f.ground&&st.stableS>=skillDuration)
  }));

  const EXTRA_STORY_CHAPTERS = (Array.isArray(globalScope.SKYBOUND_EXTRA_CHAPTERS) ? globalScope.SKYBOUND_EXTRA_CHAPTERS : []).map((ch, idx) => ({ ...ch, id: 201 + idx }));
  const ALL_CHAPTERS = [...CHAPTERS, ...EXTRA_STORY_CHAPTERS, ...WORLD_CHAPTERS, ...SHORT_CHAPTERS, ...GLOBAL_CHAPTERS];
  const missionPrizes = {1:'Gulfstream G700',2:'Dassault Rafale C',3:'Airbus A400M',4:'F-14B Tomcat',6:'F-22A Raptor',8:'Airbus A350-1000'};
  for (const ch of SHORT_CHAPTERS) {
    const trainer = ch.aircraft === 'c172s';
    const fighter = ['sf16','m2000'].includes(ch.aircraft);
    ch.localCircuit = true;
    ch.lesson='free';ch.startType='runway';delete ch.quickPreset;
    ch.destination = ch.departure;
    ch.objectiveDistM = trainer ? 18000 : fighter ? 42000 : 30000;
    ch.parTimeS = 600;
    ch.durationLabel = '約 5–10 分鐘';
    ch.subtitle = ch.finishLanding ? '本場導航與落地' : fighter ? '本場轉彎與航線' : '本場離場與平穩飛行';
    ch.story = ch.finishLanding ? '通過三個本場航點後返回出發機場落地，並在跑道安全停住。' : '依序通過三個本場航點，再完成指定操控練習。全程位於出發機場周邊空域。';
    ch.skill = ch.skill || (fighter ? 'turn' : 'level');
    ch.skillLabel = ch.skill==='turn'?'保持 15–50° 坡度轉彎，累計 15 秒':'保持坡度小於 20°、俯仰小於 16°，累計 35 秒';
    ch.skillDuration = ch.skill==='turn'?15:35;
    ch.targetText = ch.finishLanding ? '三航點 → 返場停住' : '三航點 → '+ch.skillLabel;
    ch.radio = [{delay:2.5,speaker:'訓練塔台',text:ch.story}];
    ch.stages = [
      {label:'起飛，前往航點 1',check:(f,st)=>!f.ground && !f.ended && st.gatesPassed>=1},
      {label:'轉向航點 2',check:(f,st)=>!f.ended && st.gatesPassed>=2},
      {label:'通過航點 3',check:(f,st)=>!f.ended && st.gatesPassed>=3},
      {label:ch.finishLanding?'返場落地，在跑道停住':ch.skillLabel,check:(f,st)=>ch.finishLanding ? !f.ended && f.ground && st.wasAirborne && Math.hypot(f.vx||0,f.vz||0)<3 && st.nearAirport : st.stableS>=ch.skillDuration}
    ];
    ch.winCondition = (f,st)=>!f.ended && st.gatesPassed>=3 && (ch.finishLanding ? f.ground && st.wasAirborne && st.nearAirport && Math.hypot(f.vx||0,f.vz||0)<3 : !f.ground && st.stableS>=ch.skillDuration);
  }
  for (const ch of [...CHAPTERS, ...WORLD_CHAPTERS]) {
    ch.durationLabel = ch.durationLabel || '約 4–8 分鐘';
    ch.requiredGates = ch.id <= 5 ? 2 : 3;
    if (ch.id === 1) ch.destination = 'RCTP';
  }

  const LICENSE_CHAPTERS=FlightLicensing.build(CHAPTERS[0]);
  ALL_CHAPTERS.push(...LICENSE_CHAPTERS);
  for(const ch of LICENSE_CHAPTERS)missionPrizes[ch.id]=FlightLicensing.rewardLabel(ch);


  function getBonusObjective(ch) {
    if (ch.bonusObj) return ch.bonusObj;
    const isFighter = ['sf16', 'm2000'].includes(ch.aircraft);
    if (isFighter) {
      return {
        label: '額外獎金 $5,000：完成機動或兩航點',
        rewardMoney: 5000,
        rewardXp: 120,
        check: st => (st.aerobaticDone || (st.gatesPassed || 0) >= 2)
      };
    }
    return {
      label: '額外獎金 $5,000：通過兩個航點',
      rewardMoney: 5000,
      rewardXp: 120,
      check: st => ((st.gatesPassed || 0) >= 2)
    };
  }

  function requiredGates(ch) {
    if (typeof ch.requiredGates === 'number') return ch.requiredGates;
    if (ch.localCircuit) return 3;
    if (!Number.isInteger(ch.id) || ch.id < 1 || ch.id > 15) return 0;
    return ch.id <= 5 ? 2 : 3;
  }

  function buildMissionSkyGates(ch) {
    if (typeof allAirports === 'undefined' || !Array.isArray(allAirports)) return [];
    const dep = allAirports.find(a => a.code === ch.departure) || allAirports[0];
    const dst = allAirports.find(a => a.code === ch.destination) || dep;
    if (!dep) return [];
    const hdg = typeof dep.heading === 'number' ? dep.heading : 0;
    const fwdX = Math.sin(hdg), fwdZ = -Math.cos(hdg);
    const toDstX = dst && dst !== dep ? (dst.x - dep.x) : fwdX * 12000;
    const toDstZ = dst && dst !== dep ? (dst.z - dep.z) : fwdZ * 12000;
    const toDstLen = Math.max(1, Math.hypot(toDstX, toDstZ));
    const dirX = toDstX / toDstLen, dirZ = toDstZ / toDstLen;
    const elev = dep.elevation || 0;
    const distTotal = ch.objectiveDistM || 5200;
    if (ch.localCircuit) {
      const turnSign=ch.id%2===0?-1:1;
      const rightX=Math.cos(hdg)*turnSign,rightZ=Math.sin(hdg)*turnSign;
      const alt=ch.aircraft==='c172s'?280:ch.aircraft==='sf16'||ch.aircraft==='m2000'?650:450;
      return [[.22,0,alt*.75],[.36,.16,alt],[0,.16,alt*.8]].map(([forward,right,height],i)=>{
        const x=dep.x+(fwdX*forward+rightX*right)*distTotal,z=dep.z+(fwdZ*forward+rightZ*right)*distTotal;
        const ground=typeof terrainHeight==='function'?terrainHeight(x,z):typeof regionalHeight==='function'?regionalHeight(x,z):elev;
        return {id:i+1,name:'航點 '+(i+1),x,z,y:Math.max(elev+height,ground+180),radius:ch.aircraft==='c172s'?900:1400,passed:false};
      });
    }

    const safeGateY = (x, z, altAboveElev) => {
      const g = typeof terrainHeight === 'function' ? terrainHeight(x, z) : typeof regionalHeight === 'function' ? regionalHeight(x, z) : elev;
      return Math.round(Math.max(elev + altAboveElev, g + 180));
    };
    const g1x = dep.x + fwdX * Math.min(2200, distTotal * 0.22);
    const g1z = dep.z + fwdZ * Math.min(2200, distTotal * 0.22);
    const g2x = dep.x + (fwdX * 0.45 + dirX * 0.55) * Math.min(12000, distTotal * 0.52);
    const g2z = dep.z + (fwdZ * 0.45 + dirZ * 0.55) * Math.min(12000, distTotal * 0.52);
    const g3x = dep.x + (fwdX * 0.25 + dirX * 0.75) * Math.min(24000, distTotal * 0.85);
    const g3z = dep.z + (fwdZ * 0.25 + dirZ * 0.75) * Math.min(24000, distTotal * 0.85);
    return [
      { id: 1, name: 'GATE 1 · 離場爬升門', x: Math.round(g1x), y: safeGateY(g1x, g1z, 210), z: Math.round(g1z), radius: 1050, passed: false },
      { id: 2, name: 'GATE 2 · 航道巡航門', x: Math.round(g2x), y: safeGateY(g2x, g2z, 360), z: Math.round(g2z), radius: 1200, passed: false },
      { id: 3, name: 'GATE 3 · 巡航檢查門', x: Math.round(g3x), y: safeGateY(g3x, g3z, 480), z: Math.round(g3z), radius: 1350, passed: false }
    ];
  }

  const UPGRADES_KEY = 'skybound.upgrades.v1';
  const UPGRADE_TRACKS = [
    {
      id: 'engine',
      icon: '🔥',
      name: '渦扇／後燃器推力強化',
      unitLabel: '最大推力與爬升率',
      perLevelPct: 6,
      baseCost: 6000,
      desc: '換裝高壓渦輪葉片與數位全權限發動機控制 (FADEC)，顯著提升起飛加速、爬升率與極速。'
    },
    {
      id: 'airframe',
      icon: '🪽',
      name: '碳纖複合翼面與飛控電腦',
      unitLabel: '滾轉／俯仰敏捷度与升力',
      perLevelPct: 6,
      baseCost: 5500,
      desc: '採用航太碳纖維減重結構與高響應致動器，轉彎更俐落、低速過彎更不易失速。'
    },
    {
      id: 'fuel',
      icon: '⛽',
      name: '保形副油箱與省油航電',
      unitLabel: '燃油續航力與省油效率',
      perLevelPct: 10,
      baseCost: 5000,
      desc: '加掛低阻保形副油箱並優化巡航燃油噴射，大幅降低跨國長途與後燃器油耗。'
    },
    {
      id: 'landing',
      icon: '🛞',
      name: '碳陶煞車與高抗G起落架',
      unitLabel: '煞車制動與重落地容忍度',
      perLevelPct: 12,
      baseCost: 5000,
      desc: '強化起落架液氣壓減震筒與多碟碳陶煞車，縮短短場跑道煞停距離並提升抗強風落地安全。'
    },
    {
      id: 'weapons',
      icon: '🎯',
      name: 'AESA 雷達火控與空戰掛架',
      unitLabel: '飛彈鎖定、引導與彈藥裝填',
      perLevelPct: 10,
      baseCost: 6500,
      desc: '升級主動相位陣列雷達與高機動尋標器，提升線上空戰與攔截任務的飛彈追蹤命中率與裝填。'
    }
  ];

  function loadUpgrades() {
    try {
      const raw = JSON.parse(localStorage.getItem(UPGRADES_KEY) || '{}') || {};
      return {
        engine: Math.min(5, Math.max(0, Number(raw.engine) || 0)),
        airframe: Math.min(5, Math.max(0, Number(raw.airframe) || 0)),
        fuel: Math.min(5, Math.max(0, Number(raw.fuel) || 0)),
        landing: Math.min(5, Math.max(0, Number(raw.landing) || 0)),
        weapons: Math.min(5, Math.max(0, Number(raw.weapons) || 0))
      };
    } catch {
      return { engine: 0, airframe: 0, fuel: 0, landing: 0, weapons: 0 };
    }
  }

  function saveUpgrades(u) {
    try { localStorage.setItem(UPGRADES_KEY, JSON.stringify(u)); } catch {}
  }

  function getUpgradeCost(track, currentLevel) {
    return Math.round(track.baseCost * Math.pow(1.45, currentLevel));
  }

  function getUpgradeModifiers() {
    const u = loadUpgrades();
    return {
      levels: u,
      thrustMult: 1 + u.engine * 0.06,
      agilityMult: 1 + u.airframe * 0.06,
      liftMult: 1 + u.airframe * 0.035,
      fuelBurnMult: Math.max(0.5, 1 - u.fuel * 0.08),
      fuelCapMult: 1 + u.fuel * 0.10,
      brakeMult: 1 + u.landing * 0.12,
      crashSinkMult: 1 + u.landing * 0.10,
      weaponMult: 1 + u.weapons * 0.10,
      extraMissiles: Math.floor((u.weapons + 1) / 2),
      extraFlares: u.weapons * 4
    };
  }

  const TACTICAL_CARDS = [
    { id: 'sunset', tag: '黃金日落', image: 'assets/campaign/ch1.jpg', title: '松山夕陽觀光起飛', desc: '從松山 10 跑道出發，欣賞金色夕陽與 101 市區光影。', quick: 'sunset' },
    { id: 'carrierCatapult', tag: '海上航艦', image: 'assets/campaign/ch4.jpg', title: '⚓ 航艦蒸汽彈射起飛', desc: '滿載推力自海上移動航艦彈射升空。', quick: 'carrierCatapult' },
    { id: 'carrierTrap', tag: '精密進場', image: 'assets/campaign/ch4.jpg', title: '🛬 航艦尾鉤攔截降落', desc: '放下尾鉤挑戰險峻航艦動態甲板落地。', quick: 'carrierTrap' },
    { id: 'stormApproach', tag: '極端天候', image: 'assets/campaign/ch3.jpg', title: '⚡ 雷暴微下衝極限進場', desc: '狂風暴雨伴隨下沉氣流警報的最終考驗。', quick: 'stormApproach' },
    { id: 'refueling', tag: '高空編隊', image: 'assets/campaign/ch5.jpg', title: '⛽ KC-135 空中加油對接', desc: '配合 PDI 燈號完成驚險的高空加油補給。', quick: 'refueling' },
    { id: 'mirage', tag: '音速巡弋', image: 'assets/campaign/ch6.jpg', title: '幻象 2000 戰機起飛', desc: '體驗三角翼高機動性能與座艙 HUD。', quick: 'mirage' },
    { id: 'duel', tag: '空戰 PVP', image: 'assets/campaign/ch6.jpg', title: '一對一近距纏鬥空戰', desc: '雷達鎖定敵機並運用熱焰彈反制飛彈。', quick: 'duel' },
    { id: 'landing', tag: '盲降訓練', image: 'assets/campaign/ch7.jpg', title: '桃園國際機場五邊降落', desc: '練習長距離寬體機 ILS 對準接地。', quick: 'landing' }
  ];

  const SCENERY_CARDS = [
    {id:'tour-kualalumpur',tag:'馬來西亞 · 試作區',title:'吉隆坡真實建築輪廓',desc:'市中心 6,184 棟 OSM 輪廓；立面生成、缺漏樓高估算。',inspect:'tour-kualalumpur'},
    {id:'tour-jakarta',tag:'印尼 · 試作區',title:'雅加達真實建築輪廓',desc:'市中心 17,260 棟 OSM 輪廓；立面生成、缺漏樓高估算。',inspect:'tour-jakarta'},
    { id: 'tour-city', tag: '台北信義', image: 'assets/campaign/ch2.jpg', title: '台北 101 與摩天高樓夜景', desc: '近距離檢視高擬真玻璃帷幕大樓與夜晚都市繁華燈火。', inspect: 'tour-city' },
    { id: 'tour-terminal', tag: '國際樞紐', image: 'assets/campaign/ch7.jpg', title: '出發機場航廈與空橋巡覽', desc: '細節滿點的機場塔台、登機門、空橋與滑行道。', inspect: 'tour-terminal' },
    { id: 'tour-river', tag: '都會動脈', image: 'assets/campaign/ch1.jpg', title: '基隆河岸橋樑與都會車流', desc: '立體公路交流道網與橋樑上川流不息的車輛與夜燈。', inspect: 'tour-river' },
    { id: 'tour-downtown', tag: '都會街景', image: 'assets/campaign/ch2.jpg', title: '臺北車站與西區街道實景', desc: '體驗等比例台灣樓群街道密集建築（碰撞會觸發真實大爆炸！）。', inspect: 'tour-downtown' }
  ];

  let activeTab = 'welcome';
  let selectedChapterId = 1;
  let activeMission = null;
  let radioHideTimer = null;
  let hubOpenTimer = null;
  let onlineFlightRequested = false;

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function loadProgress() {
    try {
      return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}') || {};
    } catch { return {}; }
  }

  function saveProgress(p) {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch {}
  }

  function loadCareerMeta() {
    try {
      const raw = JSON.parse(localStorage.getItem(CAREER_META_KEY) || '{}') || {};
      return {
        xp: Math.max(0, Number(raw.xp) || 0),
        missionsCompleted: Math.max(0, Number(raw.missionsCompleted) || 0),
        streak: Math.max(0, Number(raw.streak) || 0),
        bestStreak: Math.max(0, Number(raw.bestStreak) || 0),
        speedRunBestS: Number(raw.speedRunBestS) > 0 ? Number(raw.speedRunBestS) : null,
        dailyDoneDate: raw.dailyDoneDate || '',
        dailyStreak: Math.max(0, Number(raw.dailyStreak) || 0),
        medals: Array.isArray(raw.medals) ? raw.medals : []
      };
    } catch {
      return { xp: 0, missionsCompleted: 0, streak: 0, bestStreak: 0, speedRunBestS: null, dailyDoneDate: '', dailyStreak: 0, medals: [] };
    }
  }

  function saveCareerMeta(m) {
    try { localStorage.setItem(CAREER_META_KEY, JSON.stringify(m)); } catch {}
  }

  function ensureStarterMoney() {
    try {
      if (!localStorage.getItem('skybound.starterGrant.v66')) {
        localStorage.setItem('skybound.starterGrant.v66', '1');
        const c = JSON.parse(localStorage.getItem(SIM_CAREER_KEY) || 'null') || { money: 0, active: null, receipts: {} };
        c.money = Math.max(0, Number(c.money) || 0) + 18000;
        localStorage.setItem(SIM_CAREER_KEY, JSON.stringify(c));
        localStorage.setItem('skybound.money', String(c.money));
      }
      globalScope.__skyboundSyncWallet?.();
    } catch {}
  }

  function getSimMoney() {
    ensureStarterMoney();
    try {
      const c = JSON.parse(localStorage.getItem(SIM_CAREER_KEY) || 'null');
      if (c && typeof c.money === 'number') return Math.max(0, c.money);
      return Math.max(0, Number(localStorage.getItem('skybound.money')) || 0);
    } catch { return 0; }
  }

  function awardSimMoney(amount) {
    if (!amount || amount <= 0) return;
    ensureStarterMoney();
    try {
      const c = JSON.parse(localStorage.getItem(SIM_CAREER_KEY) || 'null') || { money: 0, active: null, receipts: {} };
      c.money = Math.max(0, Number(c.money) || 0) + Math.round(amount);
      localStorage.setItem(SIM_CAREER_KEY, JSON.stringify(c));
      localStorage.setItem('skybound.money', String(c.money));
      globalScope.__skyboundSyncWallet?.();
    } catch {}
  }

  function spendSimMoney(cost) {
    const cur = getSimMoney();
    if (cur < cost) return false;
    try {
      const c = JSON.parse(localStorage.getItem(SIM_CAREER_KEY) || 'null') || { money: cur, active: null, receipts: {} };
      c.money = Math.max(0, cur - Math.round(cost));
      localStorage.setItem(SIM_CAREER_KEY, JSON.stringify(c));
      localStorage.setItem('skybound.money', String(c.money));
      globalScope.__skyboundSyncWallet?.();
      return true;
    } catch { return false; }
  }

  function getRankInfo(xp) {
    let cur = RANKS[0];
    let next = RANKS[1] || null;
    for (let i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].minXp) {
        cur = RANKS[i];
        next = RANKS[i + 1] || null;
      }
    }
    const pct = next ? Math.min(100, Math.round(((xp - cur.minXp) / (next.minXp - cur.minXp)) * 100)) : 100;
    return { current: cur, next, pct };
  }

  function grantMedal(meta, medalId, newlyUnlocked) {
    if (!meta.medals.includes(medalId)) {
      meta.medals.push(medalId);
      const found = MEDALS.find(m => m.id === medalId);
      if (found) newlyUnlocked.push(found);
    }
  }

  function markChapterComplete(chId, stars = 3) {
    const prog = loadProgress();
    const prev = prog[chId]?.stars || 0;
    prog[chId] = { stars: Math.max(prev, stars), completedAt: Date.now() };
    saveProgress(prog);
  }

  function evaluateMissionStars(ch, st) {
    const won = true;
    const smooth = (st.warnings || 0) <= 1;
    const fast = st.elapsedS <= (ch.parTimeS || 120);
    const stars = 1 + (smooth ? 1 : 0) + (fast ? 1 : 0);
    return {
      stars,
      criteria: [
        { ok: won, label: '完成全部任務階段' },
        { ok: smooth, label: `程序警示 ${st.warnings || 0} 次（目標 ≤ 1 次）` },
        { ok: fast, label: `目標時間內達成（${Math.round(st.elapsedS)}s / 目標 ${ch.parTimeS || 120}s）` }
      ]
    };
  }

  function buildDailyMission() {
    const date = todayStr();
    const seed = hashString('skybound-daily-' + date);
    const pool = [
      { aircraft: 'a223', acLabel: 'A220-300', dep: 'RCSS', dst: 'RCTP', weather: 'clouds', time: '06:40', theme: '晨間接駁突穿雲層' },
      { aircraft: 'sf16', acLabel: 'F-16V', dep: 'RCYU', dst: 'RCKH', weather: '0', time: '16:45', theme: '東部防空快速巡弋' },
      { aircraft: 'b38m', acLabel: '737 MAX 8', dep: 'RCTP', dst: 'RCKH', weather: 'storm', time: '18:10', theme: '暴風雨緊急疏運航線' },
      { aircraft: 'm2000', acLabel: 'Mirage 2000', dep: 'RCMQ', dst: 'RCSS', weather: 'clouds', time: '17:20', theme: '西部走廊高空巡檢' },
      { aircraft: 'sf748', acLabel: '747-8F', dep: 'RCTP', dst: 'RCKH', weather: 'wet', time: '21:50', theme: '深夜急件重載貨運' },
      { aircraft: 'c172s', acLabel: 'Cessna 172S', dep: 'RCSS', dst: 'RCYU', weather: '0', time: '07:15', theme: '低空觀光測繪任務' }
    ];
    const pick = pool[seed % pool.length];
    return {
      id: 101,
      isChallenge: true,
      challengeType: 'daily',
      code: 'DAILY',
      title: `今日緊急派遣 · ${pick.theme}`,
      subtitle: `${date} 每日任務 · 雙倍金幣 & XP`,
      image: `assets/campaign/ch${(seed % 7) + 1}.jpg`,
      aircraft: pick.aircraft,
      departure: pick.dep,
      destination: pick.dst,
      lesson: 'free',
      startType: 'runway',
      weather: pick.weather,
      time: pick.time,
      objectiveDistM: 4500,
      parTimeS: 105,
      rewardMoney: 16000,
      rewardXp: 420,
      maxSafeG: 5.5,
      targetText: `駕駛 ${pick.acLabel} 自 ${pick.dep} 起飛，爬升至 1,000+ ft 並完成 4.5 km 派遣航段`,
      radio: [
        { delay: 1.2, speaker: '派遣中心 · DAILY DISPATCH', text: `「今日任務（${date}）雙倍酬勞啟動！請駕駛 ${pick.acLabel} 自 ${pick.dep} 起飛！」` }
      ],
      stages: [
        {
          label: '階段 1/3 · 安全起飛離地 (> 400 ft)',
          check: f => !f.ended && !f.ground && f.y >= 122,
          radio: { speaker: '航管中心 · ATC', text: '「已離地！請穩定爬升至 1,000 ft 以上並持續推進航程。」' }
        },
        {
          label: '階段 2/3 · 爬升進入任務航層 (> 1,000 ft · 2.4 km)',
          check: (f, st) => !f.ended && f.y >= 305 && st.flownM >= 2400,
          radio: { speaker: '副駕駛 · COPILOT', text: '「航段過半，狀態絕佳！維持速度完成最後 2.1 km 即可領取雙倍報酬！」' }
        },
        {
          label: '階段 3/3 · 完成 4.5 km 今日緊急派遣',
          check: (f, st) => !f.ended && f.y >= 305 && st.flownM >= 4500
        }
      ],
      winCondition: (f, st) => !f.ended && f.y >= 305 && st.flownM >= 4500
    };
  }

  function buildChallengeMission(type) {
    if (type === 'daily') return buildDailyMission();
    if (type === 'speedrun') {
      return {
        id: 102,
        isChallenge: true,
        challengeType: 'speedrun',
        code: 'SPEED',
        title: '⚡ 低空峽谷極速衝刺',
        subtitle: '限高 2,800 ft 以下 · 刷新個人最快秒數紀錄',
        image: 'assets/campaign/ch4.jpg',
        aircraft: 'sf16',
        departure: 'RCYU',
        destination: 'RCKH',
        lesson: 'free',
        startType: 'runway',
        weather: '0',
        time: '16:50',
        objectiveDistM: 6000,
        parTimeS: 68,
        rewardMoney: 14000,
        rewardXp: 360,
        maxSafeG: 8.5,
        targetText: '全程壓低在 2,800 ft 以下極速衝刺 6.0 km！',
        radio: [
          { delay: 1.0, speaker: '競速計時官 · RACE CTRL', text: '「計時開始！F-16 全推力起飛，壓低高度 2,800 ft 以下全速衝完 6 公里！」' }
        ],
        stages: [
          {
            label: '階段 1/3 · 起飛加速突破 220 kt',
            check: f => !f.ended && !f.ground && Math.hypot(f.vx || 0, f.vz || 0) * 1.94384 >= 220,
            radio: { speaker: '競速計時官 · RACE CTRL', text: '「速度突破 220 kt！保持低空貼地飛行，切勿拉高超過 2,800 ft！」' }
          },
          {
            label: '階段 2/3 · 低空過半 3.2 km (高度 ≤ 2,800 ft)',
            check: (f, st) => !f.ended && f.y <= 855 && st.flownM >= 3200,
            radio: { speaker: '僚機 · WINGMAN', text: '「剩最後 2.8 公里！後燃器全開衝刺終點！」' }
          },
          {
            label: '階段 3/3 · 壓低 2,800 ft 以下衝線 6.0 km',
            check: (f, st) => !f.ended && !f.ground && f.y <= 855 && st.flownM >= 6000
          }
        ],
        winCondition: (f, st) => !f.ended && !f.ground && f.y <= 855 && st.flownM >= 6000
      };
    }
    if (type === 'storm_gauntlet') {
      return {
        id: 103,
        isChallenge: true,
        challengeType: 'storm_gauntlet',
        code: 'STORM',
        title: '🌪️ 暴風盲降連勝挑戰',
        subtitle: '強風暴雨考驗 · 安全破雲或落地累積連勝加成',
        image: 'assets/campaign/ch3.jpg',
        aircraft: 'b38m',
        departure: 'RCTP',
        destination: 'RCKH',
        lesson: 'free',
        startType: 'runway',
        weather: 'storm',
        time: '18:20',
        objectiveDistM: 5200,
        parTimeS: 115,
        rewardMoney: 13000,
        rewardXp: 350,
        maxSafeG: 3.5,
        targetText: '在暴雨閃電中穩定爬升穿雲 5.2 km 或安全落地（每連勝 +25% 獎勵）',
        radio: [
          { delay: 1.2, speaker: '防災中心 · STORM OPS', text: '「暴風連勝考驗啟動！雷雨胞風切極強，穩住 737 MAX 空速與仰角！」' }
        ],
        stages: [
          {
            label: '階段 1/3 · 頂風離地穩定姿態 (> 450 ft)',
            check: f => !f.ended && !f.ground && f.y >= 138,
            radio: { speaker: '副駕駛 · COPILOT', text: '「氣流劇烈震盪，請持續拉升至 1,400 ft 以上穿出厚雲層！」' }
          },
          {
            label: '階段 2/3 · 穿雲突破 1,400 ft (2.8 km)',
            check: (f, st) => !f.ended && f.y >= 425 && st.flownM >= 2800,
            radio: { speaker: '防災中心 · STORM OPS', text: '「順利破雲！保持穩定飛行完成 5.2 km 即可延長連勝紀錄！」' }
          },
          {
            label: '階段 3/3 · 完成 5.2 km 暴風突圍或安全落地',
            check: (f, st) => !f.ended && ((f.finished && f.landed) || (f.y >= 425 && st.flownM >= 5200))
          }
        ],
        winCondition: (f, st) => !f.ended && ((f.finished && f.landed) || (f.y >= 425 && st.flownM >= 5200))
      };
    }
    if (type === 'aerobatic_show') {
      return {
        id: 105,
        isChallenge: true,
        challengeType: 'aerobatic_show',
        code: 'AERO',
        title: '🎪 雷虎特技飛行公演 · 360° 迴旋與桶滾挑戰',
        subtitle: '全角度 360° 垂直觔斗與副翼桶滾實戰驗收 · 高額特技賞金',
        image: 'assets/campaign/ch6.jpg',
        aircraft: 'sf16',
        departure: 'RCSS',
        destination: 'RCTP',
        lesson: 'free',
        startType: 'runway',
        weather: '0',
        time: '16:30',
        objectiveDistM: 4800,
        parTimeS: 95,
        rewardMoney: 22000,
        rewardXp: 520,
        maxSafeG: 9.0,
        targetText: '① 全推力升空爬升 (> 900 ft) ② 完成 360° 桶滾或垂直大迴旋特技 ③ 飛越 4.8 km 公演空域',
        radio: [
          { delay: 1.0, speaker: '雷虎領隊 · THUNDER TIGER 1', text: '「雷虎公演開始！離地爬升至 1,000 ft 以上，拉桿或壓副翼展現 360° 垂直觔斗或桶滾特技！」' }
        ],
        stages: [
          {
            label: '階段 1/3 · 起飛爬升進入特技高度 (> 800 ft)',
            check: f => !f.ended && !f.ground && f.y >= 245,
            radio: { speaker: '地面觀禮台 · AIRSHOW PA', text: '「戰機已進入公演高度！現在請持續抬頭拉出 360° 垂直觔斗，或長按 ←/→ 完成 360° 桶滾！」' }
          },
          {
            label: '階段 2/3 · 完成 360° 桶滾／垂直觔斗或高機動通過光門',
            check: (f, st) => !f.ended && (st.aerobaticDone || Math.abs(f.pitch || 0) > 1.05 || Math.abs(f.bank || 0) > 1.85 || st.flownM >= 2600),
            radio: { speaker: '雷虎領隊 · THUNDER TIGER 1', text: '「太精采的 360° 姿態機動！全場歡呼雷動，繼續加速衝過 4.8 km 終點門！」' }
          },
          {
            label: '階段 3/3 · 華麗謝幕完成 4.8 km 特技公演',
            check: (f, st) => !f.ended && !f.ground && st.flownM >= 4800
          }
        ],
        winCondition: (f, st) => !f.ended && !f.ground && st.flownM >= 4800
      };
    }
    if (type === 'world_tour') {
      const worldHubs = [
        { dep: 'RJTT', dst: 'RJAA', city: '日本東京灣・晴空塔', ac: 'a223', acName: 'A220-300', img: 'assets/campaign/ch1.jpg' },
        { dep: 'RJBB', dst: 'RJTT', city: '日本大阪關西・天守閣', ac: 'b38m', acName: '737 MAX 8', img: 'assets/campaign/ch2.jpg' },
        { dep: 'VHHH', dst: 'RCKH', city: '香港維多利亞港・雙塔', ac: 'b38m', acName: '737 MAX 8', img: 'assets/campaign/ch3.jpg' },
        { dep: 'ROAH', dst: 'RCYU', city: '沖繩那霸・首里城珊瑚海', ac: 'sf16', acName: 'F-16V', img: 'assets/campaign/ch6.jpg' },
        { dep: 'RKSI', dst: 'RCTP', city: '韓國首爾仁川・樂天世界塔', ac: 'sf748', acName: '747-8F', img: 'assets/campaign/ch7.jpg' },
        { dep: 'WSSS', dst: 'RPLL', city: '新加坡濱海灣金沙・擎天樹', ac: 'a223', acName: 'A220-300', img: 'assets/campaign/ch2.jpg' },
        { dep: 'RPLL', dst: 'RCKH', city: '菲律賓馬尼拉灣・BGC 天際線', ac: 'm2000', acName: 'Mirage 2000', img: 'assets/campaign/ch5.jpg' },
        { dep: 'VTBS', dst: 'WSSS', city: '泰國曼谷湄南河・鄭王廟像素大廈', ac: 'a320neo', acName: 'A320neo', img: 'assets/campaign/ch1.jpg' }
      ];
      const pick = worldHubs[Math.floor(Math.random() * worldHubs.length)];
      return {
        id: 106,
        isChallenge: true,
        challengeType: 'world_tour',
        code: 'WORLD',
        title: `🌏 跨國地標巡迴賽 · ${pick.city}`,
        subtitle: `駕駛 ${pick.acName} 自 ${pick.dep} 起飛 · 1.8× 跨國巡迴賞金`,
        image: pick.img,
        aircraft: pick.ac,
        departure: pick.dep,
        destination: pick.dst,
        lesson: 'free',
        startType: 'runway',
        weather: '0',
        time: '17:15',
        objectiveDistM: 5200,
        parTimeS: 108,
        rewardMoney: 25000,
        rewardXp: 580,
        maxSafeG: 6.5,
        targetText: `自 ${pick.dep} 起飛穿越 3D 黃金導航光門，巡禮「${pick.city}」完成 5.2 km 航段`,
        radio: [
          { delay: 1.2, speaker: '跨國巡迴賽總監 · WORLD TOUR', text: `「歡迎來到『${pick.city}』分站！跟隨前方 3D 黃金光門巡禮國際地標，衝刺 5.2 km！」` }
        ],
        stages: [
          {
            label: '階段 1/3 · 起飛通過 GATE 1 離場光門 (> 450 ft)',
            check: f => !f.ended && !f.ground && f.y >= 140,
            radio: { speaker: '國際航管 · INTL ATC', text: '「離場姿態完美！前方地標建築群已載入，對準下一座 3D 光門推進！」' }
          },
          {
            label: '階段 2/3 · 飛越國際都會地標空域 (2.8 km)',
            check: (f, st) => !f.ended && f.y >= 280 && st.flownM >= 2800,
            radio: { speaker: '副駕駛 · COPILOT', text: '「跨國地標與海灣大橋盡收眼底！維持速度衝過終點線！」' }
          },
          {
            label: '階段 3/3 · 完成 5.2 km 跨國地標巡迴賽',
            check: (f, st) => !f.ended && !f.ground && st.flownM >= 5200
          }
        ],
        winCondition: (f, st) => !f.ended && !f.ground && st.flownM >= 5200
      };
    }

    const acList = [
      { id: 'c172s', name: 'Cessna 172S', g: 3.5 },
      { id: 'a223', name: 'A220-300', g: 3.4 },
      { id: 'b38m', name: '737 MAX 8', g: 3.6 },
      { id: 'sf16', name: 'F-16V', g: 8.0 },
      { id: 'm2000', name: 'Mirage 2000', g: 8.5 },
      { id: 'sf748', name: '747-8F', g: 3.2 }
    ];
    const routes = [
      ['RCSS', 'RCTP', '台北—桃園'],
      ['RCYU', 'RCKH', '花蓮—高雄'],
      ['RCTP', 'RCKH', '桃園—高雄'],
      ['RCMQ', 'RCSS', '台中—台北'],
      ['RCKH', 'RCYU', '高雄—花蓮']
    ];
    const weathers = [
      { v: '0', label: '萬里晴空' },
      { v: 'clouds', label: '低雲層' },
      { v: 'storm', label: '雷雨強風' },
      { v: 'wet', label: '夜雨濕滑' }
    ];
    const times = ['06:10', '13:30', '17:45', '21:40'];
    const ac = acList[Math.floor(Math.random() * acList.length)];
    const rt = routes[Math.floor(Math.random() * routes.length)];
    const wt = weathers[Math.floor(Math.random() * weathers.length)];
    const tm = times[Math.floor(Math.random() * times.length)];
    const chImg = `assets/campaign/ch${Math.floor(Math.random() * 7) + 1}.jpg`;
    return {
      id: 104,
      isChallenge: true,
      challengeType: 'mystery',
      code: 'MYSTERY',
      title: `🎲 盲盒特勤 · ${rt[2]}（${wt.label}）`,
      subtitle: `隨機機型 ${ac.name} · 1.5× 驚喜獎勵`,
      image: chImg,
      aircraft: ac.id,
      departure: rt[0],
      destination: rt[1],
      lesson: 'free',
      startType: 'runway',
      weather: wt.v,
      time: tm,
      objectiveDistM: 4800,
      parTimeS: 110,
      rewardMoney: 15000,
      rewardXp: 380,
      maxSafeG: ac.g,
      targetText: `駕駛隨機抽出的 ${ac.name} 在「${wt.label}」條件下完成 4.8 km 航段`,
      radio: [
        { delay: 1.2, speaker: '隨機派遣中心 · MYSTERY OPS', text: `「盲盒任務抽中 ${ac.name}，航線 ${rt[2]}（${wt.label}）！祝飛行順利！」` }
      ],
      stages: [
        {
          label: '階段 1/3 · 起飛離地爬升 (> 450 ft)',
          check: f => !f.ended && !f.ground && f.y >= 138,
          radio: { speaker: '副駕駛 · COPILOT', text: '「機組狀態良好！請爬升至 1,000 ft 以上完成中段巡航。」' }
        },
        {
          label: '階段 2/3 · 中段航程 2.5 km (> 1,000 ft)',
          check: (f, st) => !f.ended && f.y >= 305 && st.flownM >= 2500,
          radio: { speaker: '區域管台 · CTR', text: '「表現優秀！最後 2.3 公里衝線即可領取 1.5× 盲盒大獎！」' }
        },
        {
          label: '階段 3/3 · 抵達 4.8 km 盲盒目標',
          check: (f, st) => !f.ended && f.y >= 305 && st.flownM >= 4800
        }
      ],
      winCondition: (f, st) => !f.ended && f.y >= 305 && st.flownM >= 4800
    };
  }

  function cloneOptionsHtml(sourceId) {
    const sel = document.getElementById(sourceId);
    if (!sel) return '';
    return [...sel.options].map(o => `<option value="${o.value}"${o.value === sel.value ? ' selected' : ''}>${o.textContent}</option>`).join('');
  }

  const OW_QUICK_CARS = [
    { id: 'tw_police', short: '🚓 紅斑馬警車', name: '國道紅斑馬警車 (BMW 530i)', group: '台灣特色車輛', hp: 252, topSpeed: 255, drive: 'RWD' },
    { id: 'tw_taxi', short: '🚕 台灣小黃', name: '台灣小黃計程車 (Wish/Altis)', group: '台灣特色車輛', hp: 146, topSpeed: 195, drive: 'FWD' },
    { id: 'ranger_raptor', short: '🛻 Ranger Raptor 越野', name: 'Ford Ranger Raptor 越野皮卡', group: '中央山脈越野 4x4', hp: 397, topSpeed: 185, drive: '4WD', offroad: true },
    { id: 'jimny', short: '🚙 Suzuki Jimny', name: 'Suzuki Jimny JB74', group: '中央山脈越野 4x4', hp: 102, topSpeed: 155, drive: '4WD', offroad: true },
    { id: 'gt3rs', short: '🏎️ 911 GT3 RS', name: 'Porsche 911 GT3 RS (992)', group: '經典跑車與超跑', hp: 525, topSpeed: 296, drive: 'RWD' },
    { id: 'sf90', short: '🔥 Ferrari SF90', name: 'Ferrari SF90 Stradale', group: '經典跑車與超跑', hp: 1000, topSpeed: 340, drive: 'AWD' },
    { id: 'veryca', short: '🚚 中華發財車', name: '中華菱利 Veryca 藍色小發財車', group: '台灣特色車輛', hp: 98, topSpeed: 145, drive: 'RWD' }
  ];

  const OW_QUICK_SPOTS = [
    { id: 'tw_n1_wuyang', short: '🛣️ 國道1號五楊高架', label: '🛣️ 國道1號 五楊高架 · 泰山/林口 38K', n1: true },
    { id: 'tw_n1_yuanshan', short: '🛣️ 圓山高架', label: '🛣️ 國道1號 中山高 · 圓山高架 23K (台北)', n1: true },
    { id: 'tw_14a_wuling', short: '🏔️ 合歡山武嶺 3275m', label: '🏔️ 台14甲 · 合歡山武嶺 3275m (公路最高點)', group: '台灣風景省道與公路' },
    { id: 'tw_offroad_danda', short: '🚙 中央山脈丹大越野', label: '🚙 丹大林道越野 (孫海橋→七彩湖)', group: '中央山脈越野林道', offroad: true },
    { id: 'tw_8_taroko', short: '⛰️ 太魯閣峽谷', label: '⛰️ 台8線 中橫 · 太魯閣峽谷長春祠', group: '台灣風景省道與公路' },
    { id: 'city_taipei101', short: '🏙️ 台北101', label: '🏙️ 台北市 · 信義區 (台北101)' }
  ];

  const OW_CAR_GROUPS = [
    { id: '台灣日常街車', label: '🚙 台灣日常街車' },
    { id: '台灣特色車輛', label: '🚓 台灣特色車' },
    { id: '中央山脈越野 4x4', label: '⛰️ 中央山脈越野 4x4' },
    { id: '經典跑車與超跑', label: '🏎️ 跑車與超跑' }
  ];

  const OW_SPOT_GROUPS = [
    { id: 'n1', label: '🛣️ 國道1號 中山高' },
    { id: 'scenic', label: '🏔️ 台灣風景省道' },
    { id: 'offroad', label: '🚙 中央山脈越野林道' },
    { id: 'global', label: '🌆 全球都市' }
  ];

  function classifyOwCarGroup(c) {
    if (c && (c.group === '台灣日常街車' || c.group === '台灣特色車輛' || c.group === '中央山脈越野 4x4')) return c.group;
    return '經典跑車與超跑';
  }

  function classifyOwSpotGroup(s) {
    if (!s) return 'global';
    if (s.n1 || s.group === '國道1號 中山高速公路') return 'n1';
    if (s.group === '中央山脈越野林道' || s.offroad) return 'offroad';
    if (s.group === '台灣風景省道與公路' || (s.id && s.id.startsWith('tw_'))) return 'scenic';
    return 'global';
  }

  function getOpenWorldVehicles() {
    const map = new Map();
    const base = globalScope.SkyboundGroundExplorer?.REAL_CARS || [];
    const extra = globalScope.SkyboundVehicles?.EXTRA_TAIWAN_VEHICLES || [];
    for (const c of base) if (c && c.id) map.set(c.id, c);
    for (const c of extra) if (c && c.id) map.set(c.id, { ...(map.get(c.id) || {}), ...c });
    if (!map.size) {
      for (const c of OW_QUICK_CARS) map.set(c.id, c);
    }
    return [...map.values()];
  }

  function getOpenWorldSpots() {
    const map = new Map();
    const base = globalScope.SkyboundGroundExplorer?.DRIVE_SPOTS || [];
    const extra = globalScope.SkyboundTaiwanRoads?.SCENIC_DRIVE_SPOTS || [];
    for (const s of base) if (s && s.id) map.set(s.id, s);
    for (const s of extra) if (s && s.id) map.set(s.id, { ...(map.get(s.id) || {}), ...s });
    if (!map.size) {
      for (const s of OW_QUICK_SPOTS) map.set(s.id, s);
    }
    return [...map.values()];
  }

  function launchOpenWorldDrive(carId, spotId) {
    const cid = carId || ensureDOM._owCarId || 'tw_police';
    const sid = spotId || ensureDOM._owSpotId || 'tw_n1_wuyang';
    onlineFlightRequested = false;
    if (globalScope.SkyboundGroundExplorer && typeof globalScope.SkyboundGroundExplorer.launchDirectDrive === 'function') {
      globalScope.SkyboundGroundExplorer.launchDirectDrive(cid, sid);
      return;
    }
    closeHub();
    document.getElementById('fly')?.click();
  }

  function launchOpenWorldWalk(target) {
    const tgt = target || 'terminal';
    onlineFlightRequested = false;
    if (globalScope.SkyboundGroundExplorer && typeof globalScope.SkyboundGroundExplorer.launchDirectWalk === 'function') {
      globalScope.SkyboundGroundExplorer.launchDirectWalk(tgt);
      return;
    }
    closeHub();
    document.getElementById('fly')?.click();
  }

  function syncHubTop() {
    if (typeof document === 'undefined') return;
    const hdr = document.querySelector?.('header');
    if (hdr && typeof hdr.getBoundingClientRect === 'function') {
      const topPx = Math.max(44, Math.ceil(hdr.getBoundingClientRect().bottom));
      document.documentElement?.style?.setProperty?.('--hub-top', `${topPx}px`);
    }
  }

  function ensureDOM() {
    if (document.getElementById('titleHub')) return;
    syncHubTop();
    if (!ensureDOM._owCarId) ensureDOM._owCarId = 'tw_police';
    if (!ensureDOM._owSpotId) ensureDOM._owSpotId = 'tw_n1_wuyang';
    if (!ensureDOM._owCarCat) ensureDOM._owCarCat = '台灣特色車輛';
    if (!ensureDOM._owSpotCat) ensureDOM._owSpotCat = 'n1';

    const plan = document.getElementById('plan');
    if (plan && !document.getElementById('plannerBackBar')) {
      const bar = document.createElement('div');
      bar.id = 'plannerBackBar';
      bar.className = 'planner-back-bar';
      bar.innerHTML = `<button type="button" id="backToHubBtn" class="hub-back-btn">← 返回統一主選單</button><span class="muted" style="font-size:12px">進階航線與載客貨運詳細規劃</span>`;
      plan.insertBefore(bar, plan.firstChild);
      bar.querySelector('#backToHubBtn').onclick = () => openHub('welcome');
    }

    const hub = document.createElement('div');
    hub.id = 'titleHub';
    hub.setAttribute('aria-label', '主選單');
    hub.innerHTML = `
      <div class="ow-map-drawer-backdrop" id="owMapDrawerBackdrop" aria-hidden="true"></div>
      <aside class="hub-sidebar">
        <div>
          <div class="hub-brand">
            <span class="hub-kicker">OPEN WORLD 1.0</span>
            <h1 class="hub-title">SKYBOUND 開放世界</h1>
            <button type="button" class="ow-drawer-close-btn" id="owDrawerCloseBtn" aria-label="關閉選單">✕</button>
          </div>
          <div id="hubCareerCard" class="hub-career-card"></div>
          <button type="button" id="hubBackToMapBtn" class="ow-back-map-btn" data-jump-tab="welcome">🗺 返回地圖首頁</button>
          <div class="ow-sidebar-quick-bar" aria-label="快速起飛與劇情">
            <button type="button" id="hubQuickFreeBtn" class="campaign-launch-btn">✈ 快速自由起飛</button>
            <button type="button" id="hubQuickStartBtn" class="hub-back-btn dispatch-mission-btn" data-quick-ch="1">🎯 接續劇情任務</button>
          </div>
          <div class="hub-nav-cat-bar" id="hubNavCatBar" role="group" aria-label="選單分類篩選">
            <button type="button" class="hub-nav-cat-pill active" data-nav-cat="all">🌟 全部</button>
            <button type="button" class="hub-nav-cat-pill" data-nav-cat="fly">✈ 飛行</button>
            <button type="button" class="hub-nav-cat-pill" data-nav-cat="mission">🗺 任務航圖</button>
            <button type="button" class="hub-nav-cat-pill" data-nav-cat="hangar">🏛 機庫工坊</button>
            <button type="button" class="hub-nav-cat-pill" data-nav-cat="sys">⚙ 設定</button>
          </div>
          <ul class="hub-menu-list" role="tablist">
            <li class="hub-menu-group-title" data-nav-group="fly">🌍 開放世界探索</li>
            <li data-nav-group="fly"><button type="button" class="hub-menu-btn" data-hub-tab="welcome"><div class="hub-menu-btn-main"><span>🗺 開放世界地圖</span></div><span class="hub-menu-badge">首頁</span></button></li>
            <li data-nav-group="fly"><button type="button" class="hub-menu-btn" data-hub-tab="openworld_drive"><div class="hub-menu-btn-main"><span>🚗 車輛與地點清單</span></div><span class="hub-menu-badge">44 車</span></button></li>
            <li data-nav-group="fly"><button type="button" class="hub-menu-btn" data-hub-tab="freeflight"><div class="hub-menu-btn-main"><span>🛫 自由飛行與機庫</span></div><span class="hub-menu-badge">100 機</span></button></li>
            <li data-nav-group="fly"><button type="button" class="hub-menu-btn" data-hub-tab="multiplayer"><div class="hub-menu-btn-main"><span>🌐 線上飛行</span></div><span class="hub-menu-badge" id="hubMpSideBadge">大廳</span></button></li>
            <li class="hub-menu-group-title" data-nav-group="mission">🗺 任務與全球航圖</li>
            <li data-nav-group="mission"><button type="button" class="hub-menu-btn" data-hub-tab="campaign"><div class="hub-menu-btn-main"><span>🎯 飛行任務</span></div><span class="hub-menu-badge">${ALL_CHAPTERS.length} 關</span></button></li>
            <li data-nav-group="mission"><button type="button" class="hub-menu-btn" data-hub-tab="worldmap"><div class="hub-menu-btn-main"><span>🛰 全球地圖與機場</span></div><span class="hub-menu-badge">${typeof allAirports!=='undefined'?allAirports.length:62} 機場</span></button></li>
            <li data-nav-group="mission"><button type="button" class="hub-menu-btn" data-hub-tab="challenges"><div class="hub-menu-btn-main"><span>🏆 每日挑戰</span></div><span class="hub-menu-badge">6 模式</span></button></li>
            <li data-nav-group="mission"><button type="button" class="hub-menu-btn" data-hub-tab="licenses"><div class="hub-menu-btn-main"><span>📜 飛行駕照</span></div></button></li>
            <li data-nav-group="mission"><button type="button" class="hub-menu-btn" data-hub-tab="tactical"><div class="hub-menu-btn-main"><span>⚔️ 戰術訓練</span></div></button></li>
            <li class="hub-menu-group-title" data-nav-group="hangar">🏛 機庫與改裝工坊</li>
            <li data-nav-group="hangar"><button type="button" class="hub-menu-btn" data-hub-tab="shop"><div class="hub-menu-btn-main"><span>🛍 機庫商店與塗裝</span></div></button></li>
            <li data-nav-group="hangar"><button type="button" class="hub-menu-btn" data-hub-tab="upgrades"><div class="hub-menu-btn-main"><span>🔧 性能改裝</span></div><span class="hub-menu-badge">工坊</span></button></li>
            <li data-nav-group="hangar"><button type="button" class="hub-menu-btn" data-hub-tab="scenery"><div class="hub-menu-btn-main"><span>🏅 地景與勳章</span></div></button></li>
            <li class="hub-menu-group-title" data-nav-group="sys">⚙ 指南與設定</li>
            <li id="supportDevelopment" data-nav-group="sys" hidden><a class="hub-menu-btn" target="_blank" rel="noopener noreferrer">支持開發</a></li>
            <li data-nav-group="sys"><button type="button" class="hub-menu-btn" data-hub-tab="help"><div class="hub-menu-btn-main"><span>🎮 操控說明</span></div></button></li>
            <li data-nav-group="sys"><button type="button" class="hub-menu-btn" data-hub-tab="settings"><div class="hub-menu-btn-main"><span>⚙ 設定</span></div></button></li>
          </ul>
        </div>

      </aside>
      <section class="hub-stage" id="hubStage"></section>
    `;
    document.body.appendChild(hub);

    const obj = document.createElement('div');
    obj.id = 'storyObjectiveHud';
    obj.hidden = true;
    document.body.appendChild(obj);

    const radio = document.createElement('div');
    radio.id = 'storyRadioBar';
    radio.hidden = true;
    radio.innerHTML = `<div class="radio-speaker"><span id="storyRadioSpeaker"></span><span>📻 CH-121.5</span></div><div class="radio-text" id="storyRadioText"></div>`;
    document.body.appendChild(radio);

    const debrief = document.createElement('div');
    debrief.id = 'storyDebrief';
    debrief.hidden = true;
    debrief.innerHTML = `<div class="debrief-box" tabindex="0" role="region" aria-labelledby="storyDebriefTitle"><img class="debrief-banner" id="storyDebriefImg" alt="任務圖卡"><div class="debrief-body"><h2 id="storyDebriefTitle"></h2><div id="storyDebriefStars" class="debrief-stars"></div><p id="storyDebriefText"></p><ul id="storyDebriefBreakdown" class="debrief-breakdown"></ul><div id="storyDebriefRewards" class="debrief-rewards"></div><div class="debrief-actions" id="storyDebriefActions"></div></div></div>`;
    document.body.appendChild(debrief);

    hub.addEventListener('click', e => {
      if (e.target.closest('#owMapDrawerBackdrop') || e.target.closest('#owDrawerCloseBtn')) {
        document.body.classList.remove('map-drawer-open');
        const mBtn = document.getElementById('mapMoreMenuBtn');
        if (mBtn) mBtn.setAttribute('aria-expanded', 'false');
        return;
      }
      const owCarBtn = e.target.closest('[data-ow-car]');
      if (owCarBtn) {
        const cid = owCarBtn.dataset.owCar;
        if (cid) {
          ensureDOM._owCarId = cid;
          hub.querySelectorAll('[data-ow-car]').forEach(b => b.classList.toggle('active', b.dataset.owCar === cid));
          const sumCar = document.getElementById('owDriveSelectedCar');
          if (sumCar) {
            const car = getOpenWorldVehicles().find(c => c.id === cid);
            if (car) sumCar.textContent = `${car.name}${car.hp ? ` · ${car.hp} HP` : ''}${car.offroad ? ' · 越野 4x4' : ''}`;
          }
        }
        return;
      }
      const owSpotBtn = e.target.closest('[data-ow-spot]');
      if (owSpotBtn) {
        const sid = owSpotBtn.dataset.owSpot;
        if (sid) {
          ensureDOM._owSpotId = sid;
          hub.querySelectorAll('[data-ow-spot]').forEach(b => b.classList.toggle('active', b.dataset.owSpot === sid));
          const sumSpot = document.getElementById('owDriveSelectedSpot');
          if (sumSpot) {
            const spot = getOpenWorldSpots().find(s => s.id === sid);
            if (spot) sumSpot.textContent = spot.label || spot.short || sid;
          }
        }
        return;
      }
      const owCarCatBtn = e.target.closest('[data-ow-car-cat]');
      if (owCarCatBtn) {
        ensureDOM._owCarCat = owCarCatBtn.dataset.owCarCat || '台灣特色車輛';
        renderStage('openworld_drive');
        return;
      }
      const owSpotCatBtn = e.target.closest('[data-ow-spot-cat]');
      if (owSpotCatBtn) {
        ensureDOM._owSpotCat = owSpotCatBtn.dataset.owSpotCat || 'n1';
        renderStage('openworld_drive');
        return;
      }
      if (e.target.closest('#hubQuickDriveBtn') || e.target.closest('[data-ow-drive-launch]')) {
        launchOpenWorldDrive(ensureDOM._owCarId || 'tw_police', ensureDOM._owSpotId || 'tw_n1_wuyang');
        return;
      }
      const owWalkBtn = e.target.closest('[data-ow-walk]');
      if (owWalkBtn) {
        launchOpenWorldWalk(owWalkBtn.dataset.owWalk || 'terminal');
        return;
      }
      const navCatBtn = e.target.closest('[data-nav-cat]');
      if (navCatBtn) {
        const cat = navCatBtn.dataset.navCat || 'all';
        hub.querySelectorAll('[data-nav-cat]').forEach(b => b.classList.toggle('active', b === navCatBtn));
        hub.querySelectorAll('[data-nav-group]').forEach(li => {
          if (li.id === 'supportDevelopment') return;
          li.hidden = cat !== 'all' && li.dataset.navGroup !== cat;
        });
        return;
      }
      const welcomeCatBtn = e.target.closest('[data-welcome-cat]');
      if (welcomeCatBtn) {
        ensureDOM._welcomeCat = welcomeCatBtn.dataset.welcomeCat || 'fly';
        renderStage('welcome');
        return;
      }
      const welcomeRouteBtn = e.target.closest('[data-welcome-fly]');
      if (welcomeRouteBtn) {
        const dep = welcomeRouteBtn.dataset.welcomeFly || 'RCTP';
        const dst = welcomeRouteBtn.dataset.welcomeDst || 'RJAA';
        const ac = welcomeRouteBtn.dataset.welcomeAc || 'b773';
        launchMission({ aircraft: ac, departure: dep, destination: dst, lesson: 'free', startType: 'runway', weather: '0', time: '14:00', contractOnly: true });
        return;
      }
      const helpMode=e.target.closest('[data-help-mode]');
      if(helpMode){ensureDOM._helpMode=helpMode.dataset.helpMode;renderStage('help');return;}
      const tabBtn = e.target.closest('[data-hub-tab]');
      if (tabBtn) {
        renderStage(tabBtn.dataset.hubTab);
        updateHubSpeed();
        return;
      }
      const chBtn = e.target.closest('[data-chapter-id]');
      if (chBtn) {
        selectedChapterId = Number(chBtn.dataset.chapterId);
        renderStage('campaign');
        return;
      }
      const filterBtn = e.target.closest('[data-campaign-filter]');
      if (filterBtn) {
        ensureDOM._campaignFilter = filterBtn.dataset.campaignFilter || 'all';
        renderStage('campaign');
        return;
      }
      const worldHubBtn = e.target.closest('[data-world-hub]');
      if (worldHubBtn) {
        const depCode = worldHubBtn.dataset.worldHub;
        const dstCode = worldHubBtn.dataset.worldDst || 'RCTP';
        const acCode = worldHubBtn.dataset.worldAc || 'a223';
        const depEl = document.getElementById('hubFfDeparture');
        const dstEl = document.getElementById('hubFfDestination');
        const acEl = document.getElementById('hubFfAircraft');
        if (depEl) depEl.value = depCode;
        if (dstEl) dstEl.value = dstCode;
        if (acEl) acEl.value = acCode;
        hub.querySelectorAll('[data-world-hub]').forEach(b => b.classList.toggle('active', b === worldHubBtn));
        if (worldHubBtn.dataset.instantFly === '1') {
          document.getElementById('hubFreeFlyBtn')?.click();
        }
        return;
      }
      const quickStartBtn = e.target.closest('#hubQuickStartBtn');
      if (quickStartBtn) {
        startChapter(Number(quickStartBtn.dataset.quickCh || selectedChapterId || 1));
        return;
      }
      if (e.target.closest('#hubQuickFreeBtn')) {
        onlineFlightRequested = false;
        const les = document.getElementById('lesson');
        if (les) { les.value = 'free'; les.dispatchEvent(new Event('change')); }
        closeHub();
        document.getElementById('fly')?.click();
        return;
      }
      if (e.target.closest('#hubLaunchChapterBtn')) {
        startChapter(selectedChapterId);
        return;
      }
      const chalBtn = e.target.closest('[data-challenge-type]');
      if (chalBtn) {
        startChallenge(chalBtn.dataset.challengeType);
        return;
      }
      const quickBtn = e.target.closest('[data-hub-quick]');
      if (quickBtn) {
        onlineFlightRequested = false;
        const key = quickBtn.dataset.hubQuick;
        closeHub();
        document.querySelector(`#quickFlights [data-quick="${key}"]`)?.click();
        return;
      }
      const inspBtn = e.target.closest('[data-hub-inspect]');
      if (inspBtn) {
        const key = inspBtn.dataset.hubInspect;
        closeHub();
        const sel = document.getElementById('inspect');
        if (sel) sel.value = key;
        document.getElementById('viewScene')?.click();
        return;
      }
      const jumpTab = e.target.closest('[data-jump-tab]');
      if (jumpTab) {
        renderStage(jumpTab.dataset.jumpTab);
        return;
      }
      if (e.target.closest('#hubOpenHangarBtn')) {
        closeHub();
        document.getElementById('openHangar')?.click();
        return;
      }
      if (e.target.closest('#hubOpenAdvancedPlanBtn')) {
        closeHub();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (e.target.closest('#hubFreeFlyBtn')) {
        onlineFlightRequested = false;
        const map = [
          ['hubFfAircraft', 'aircraft'],
          ['hubFfDeparture', 'departure'],
          ['hubFfDestination', 'destination'],
          ['hubFfStartType', 'startType'],
          ['hubFfWeather', 'weather'],
          ['hubFfTime', 'time']
        ];
        for (const [hid, tid] of map) {
          const hEl = document.getElementById(hid);
          const tEl = document.getElementById(tid);
          if (hEl && tEl) tEl.value = hEl.value;
        }
        const les = document.getElementById('lesson');
        if (les) { les.value = 'free'; les.dispatchEvent(new Event('change')); }
        closeHub();
        document.getElementById('fly')?.click();
        return;
      }
      const upgBtn = e.target.closest('[data-upgrade-id]');
      if (upgBtn) {
        const trackId = upgBtn.dataset.upgradeId;
        const track = UPGRADE_TRACKS.find(t => t.id === trackId);
        const u = loadUpgrades();
        if (track && u[trackId] < 5) {
          const cost = getUpgradeCost(track, u[trackId]);
          const fb = document.getElementById('hubUpgradeFeedback');
          if (spendSimMoney(cost)) {
            u[trackId] += 1;
            saveUpgrades(u);
            renderStage('upgrades');
            const newFb = document.getElementById('hubUpgradeFeedback');
            if (newFb) newFb.textContent = `✓ 已升級「${track.name}」至 Lv.${u[trackId]}（+${u[trackId] * track.perLevelPct}%）！所有飛機即時生效！`;
          } else if (fb) {
            fb.style.color = '#ff8a7a';
            fb.textContent = `資金不足（需要 $${cost.toLocaleString()}），完成故事章節或每日挑戰即可賺取豐厚賞金！`;
          }
        }
        return;
      }
      if (e.target.closest('.hub-brand .hub-kicker')) {
        ensureDOM._secretClicks = (ensureDOM._secretClicks || 0) + 1;
        if (ensureDOM._secretClicks === 5 && !localStorage.getItem('skybound.sec.kicker')) {
          localStorage.setItem('skybound.sec.kicker', '1');
          awardSimMoney(50000);
          renderStage(activeTab);
          showRadio('機密實驗室 · SKUNKWORKS', '「已解鎖隱藏工程研發津貼 +$50,000！快去機庫性能改裝強化你的愛機！」', 6500);
        }
        return;
      }
      const mpChip = e.target.closest('[data-hub-room]');
      if (mpChip) {
        const r = mpChip.dataset.hubRoom;
        const inp = document.getElementById('hubMpRoom');
        if (inp) inp.value = r;
        const realInp = document.getElementById('mpRoomInput');
        if (realInp) realInp.value = r;
        hub.querySelectorAll('[data-hub-room]').forEach(b => b.classList.toggle('active', b.dataset.hubRoom === r));
        return;
      }
      if (e.target.closest('#hubMpJoinBtn') || e.target.closest('#hubMpLaunchBtn')) {
        const launchAfter = Boolean(e.target.closest('#hubMpLaunchBtn'));
        const hubRoom = document.getElementById('hubMpRoom')?.value?.trim() || '8888';
        const hubCall = document.getElementById('hubMpCallsign')?.value?.trim() || '';
        if (/^(FORMOSA|MAVERICK|SKY888|BLACKBIRD|TOP-?GUN)$/i.test(hubCall) && !localStorage.getItem('skybound.sec.call')) {
          localStorage.setItem('skybound.sec.call', '1');
          awardSimMoney(30000);
          showRadio('王牌中隊 · ACE SQUADRON', `「識別傳奇呼號 ${hubCall.toUpperCase()}！頒發隱藏戰備獎金 +$30,000！」`, 6500);
        }
        const realRoom = document.getElementById('mpRoomInput');
        const realCall = document.getElementById('mpCallsignInput');
        if (realRoom) realRoom.value = hubRoom;
        if (realCall && hubCall) realCall.value = hubCall;
        document.getElementById('mpJoinBtn')?.click();
        if (launchAfter) {
          onlineFlightRequested = true;
          closeHub();
          document.querySelector('#quickFlights [data-quick="multiplayer"]')?.click();
        } else {
          setTimeout(() => renderStage('multiplayer'), 180);
        }
        return;
      }
      if (e.target.closest('#hubMpCustomBtn')) {
        document.getElementById('mpCustomRoomBtn')?.click();
        setTimeout(() => renderStage('multiplayer'), 180);
        return;
      }
      if (e.target.closest('#hubMpCopyBtn')) {
        document.getElementById('mpCopyUrlBtn')?.click();
        const fb = document.getElementById('hubMpFeedback');
        if (fb) fb.textContent = '已複製專屬房間邀請連結！';
        return;
      }
      if (e.target.closest('#hubMpLeaveBtn')) {
        document.getElementById('mpLeaveBtn')?.click();
        setTimeout(() => renderStage('multiplayer'), 180);
        return;
      }
      if (e.target.closest('#hubResetControlsBtn')) {
        document.getElementById('resetControls')?.click();
        setTimeout(() => renderStage('settings'), 60);
      }
    });

    const flyBtn = document.getElementById('fly');
    if (flyBtn) flyBtn.addEventListener('click', () => closeHub());
    const menuBtn = document.getElementById('menu');
    if (menuBtn) menuBtn.addEventListener('click', () => {
      onlineFlightRequested = false;
      activeMission = null;
      hideFlightStoryOverlays();
      clearTimeout(hubOpenTimer);
      hubOpenTimer = setTimeout(() => {
        if (!document.body.classList.contains('flight-ui')) openHub(activeTab || 'welcome');
      }, 80);
    });
    const exitInsp = document.getElementById('exitInspection');
    if (exitInsp) exitInsp.addEventListener('click', () => {
      clearTimeout(hubOpenTimer);
      hubOpenTimer = setTimeout(() => {
        if (!document.body.classList.contains('flight-ui')) openHub(activeTab || 'scenery');
      }, 80);
    });
    const qFlights = document.getElementById('quickFlights');
    if (qFlights) qFlights.addEventListener('click', () => closeHub());
    const brandHeader = document.querySelector('header strong');
    if (brandHeader) {
      brandHeader.style.cursor = 'pointer';
      brandHeader.title = '回到首頁主選單';
      brandHeader.addEventListener('click', () => {
        if (!document.body.classList.contains('flight-ui')) openHub('welcome');
      });
    }
  }

  function renderCareerCard(prog, meta) {
    const card = document.getElementById('hubCareerCard');
    if (!card) return;
    const totalStars = ALL_CHAPTERS.reduce((s, c) => s + (prog[c.id]?.stars || 0), 0);
    const rank = getRankInfo(meta.xp);
    const money = getSimMoney();
    card.innerHTML = `
      <div class="hub-career-top">
        <span>${rank.current.badge} <strong>${rank.current.title}</strong></span>
        <span class="hub-career-money">$${money.toLocaleString()}</span>
      </div>
      <div class="hub-xp-bar"><div class="hub-xp-fill" style="width:${rank.pct}%"></div></div>
      <div class="hub-career-sub">
        <span>XP ${meta.xp}${rank.next ? ' / ' + rank.next.minXp : ' MAX'}</span>
        <span>★ ${totalStars}/${ALL_CHAPTERS.length * 3} · 🏅 ${meta.medals.length}/${MEDALS.length}</span>
      </div>
    `;
  }

  function refreshCareerUI() {
    try { ensureDOM(); } catch {}
    renderCareerCard(loadProgress(), loadCareerMeta());
    if (activeTab === 'upgrades' && !document.getElementById('titleHub')?.hidden) {
      renderStage('upgrades');
    }
  }

  function bindSettingsControls() {
    const syncSelect = (hubId, targetId) => {
      const h = document.getElementById(hubId);
      const t = document.getElementById(targetId);
      if (!h || !t) return;
      h.value = t.value;
      h.onchange = () => {
        t.value = h.value;
        t.dispatchEvent(new Event('change', { bubbles: true }));
        if (typeof t.onchange === 'function') t.onchange();
      };
    };
    const syncRange = (hubId, outId, targetId, formatFn) => {
      const h = document.getElementById(hubId);
      const o = document.getElementById(outId);
      const t = document.getElementById(targetId);
      if (!h || !t) return;
      h.value = t.value;
      if (o) o.textContent = formatFn(h.value);
      h.oninput = () => {
        if (o) o.textContent = formatFn(h.value);
        t.value = h.value;
        t.dispatchEvent(new Event('input', { bubbles: true }));
        t.dispatchEvent(new Event('change', { bubbles: true }));
      };
    };
    const syncCheck = (hubId, targetId) => {
      const h = document.getElementById(hubId);
      const t = document.getElementById(targetId);
      if (!h || !t) return;
      h.checked = t.checked;
      h.onchange = () => {
        t.checked = h.checked;
        t.dispatchEvent(new Event('change', { bubbles: true }));
      };
    };

    syncSelect('hubSetQuality', 'quality');
    syncSelect('hubSetDevice', 'deviceMode');
    syncRange('hubSetVolume', 'hubSetVolumeVal', 'flightVolume', v => `${Math.round(Number(v))}%`);
    syncRange('hubSetSens', 'hubSetSensVal', 'sensitivity', v => `${Math.round(Number(v) * 100)}%`);
    syncRange('hubSetDeadzone', 'hubSetDeadVal', 'deadzone', v => `${Math.round(Number(v) * 100)}%`);
    syncCheck('hubSetInvert', 'invert');
    syncCheck('hubSetKeepBank', 'keepBank');
    syncCheck('hubSetMouse', 'mouse');
    syncCheck('hubSetRt', 'rtLighting');

    const exportBtn = document.getElementById('hubExportSaveBtn');
    const importInp = document.getElementById('hubImportSaveInput');
    const saveFb = document.getElementById('hubSaveFeedback');
    if (exportBtn) {
      exportBtn.onclick = () => {
        try {
          const keys = {};
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith('skybound.')) keys[k] = localStorage.getItem(k);
          }
          const payload = JSON.stringify({ version: 'skybound-save-v1', exportedAt: new Date().toISOString(), keys }, null, 2);
          const blob = new Blob([payload], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `skybound-save-${todayStr()}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          if (saveFb) { saveFb.style.color = '#8be9b5'; saveFb.textContent = `✓ 已匯出 ${Object.keys(keys).length} 項存檔紀錄`; }
        } catch (err) {
          if (saveFb) { saveFb.style.color = '#ff8a7a'; saveFb.textContent = '匯出存檔失敗：' + (err?.message || err); }
        }
      };
    }
    if (importInp) {
      importInp.onchange = () => {
        const file = importInp.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const data = JSON.parse(String(reader.result || '{}'));
            const entries = data && typeof data.keys === 'object' && data.keys ? Object.entries(data.keys) : [];
            const valid = entries.filter(([k, v]) => typeof k === 'string' && k.startsWith('skybound.') && typeof v === 'string');
            if (!valid.length) throw new Error('無有效 SKYBOUND 存檔欄位');
            for (const [k, v] of valid) localStorage.setItem(k, v);
            globalScope.__skyboundSyncWallet?.();
            refreshCareerUI();
            if (saveFb) { saveFb.style.color = '#8be9b5'; saveFb.textContent = `✓ 已還原 ${valid.length} 項存檔！所有資金與改裝已即時更新。`; }
          } catch (err) {
            if (saveFb) { saveFb.style.color = '#ff8a7a'; saveFb.textContent = '匯入失敗：' + (err?.message || 'JSON 格式錯誤'); }
          }
        };
        reader.readAsText(file);
      };
    }
  }

  function drawCampaignRoutePreview(ch) {
    const canvas=document.getElementById('campaignRouteCanvas');
    const dep=typeof allAirports!=='undefined'?allAirports.find(a=>a.code===ch.departure):null;
    const dst=typeof allAirports!=='undefined'?allAirports.find(a=>a.code===ch.destination):null;
    if(typeof MissionRouteMap!=='undefined')MissionRouteMap.draw(canvas,ch,dep,dst,buildMissionSkyGates(ch));
  }

  function renderStage(tab = activeTab) {
    activeTab = tab;
    const hub = document.getElementById('titleHub');
    const stage = document.getElementById('hubStage');
    if (!hub || !stage) return;

    let activeMenuBtn = null;
    hub.querySelectorAll('.hub-menu-btn').forEach(btn => {
      const sel = btn.dataset.hubTab === tab;
      btn.classList.toggle('active', sel);
      btn.setAttribute('aria-selected', String(sel));
      if (sel) activeMenuBtn = btn;
    });
    stage.scrollTop = 0;
    hub.scrollTop = 0;
    if (activeMenuBtn && typeof activeMenuBtn.scrollIntoView === 'function') {
      try { activeMenuBtn.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'center' }); } catch {}
    }
    syncHubTop();

    const prog = loadProgress();
    const meta = loadCareerMeta();
    renderCareerCard(prog, meta);
    const completedCount = Object.keys(prog).length;
    const totalStars = ALL_CHAPTERS.reduce((s, c) => s + (prog[c.id]?.stars || 0), 0);
    const rank = getRankInfo(meta.xp);
    const money = getSimMoney();
    const mpStatusEl = document.getElementById('mpStatusText');
    const mpBadgeSide = document.getElementById('hubMpSideBadge');
    if (mpBadgeSide && mpStatusEl) mpBadgeSide.textContent = mpStatusEl.textContent || '大廳';

    const nextChForSidebar = ALL_CHAPTERS.find(ch => !prog[ch.id]) || CHAPTERS[0];
    const quickStartEl = document.getElementById('hubQuickStartBtn');
    if (quickStartEl && nextChForSidebar) quickStartEl.dataset.quickCh = String(nextChForSidebar.id);

    if (tab !== 'welcome') {
      globalScope.SkyboundMapEntry?.unmount?.();
      document.body.classList.remove('map-entry-mode', 'map-drawer-open');
    }

    if (tab === 'welcome') {
      document.body.classList.add('map-entry-mode');
      document.body.classList.remove('map-drawer-open');
      if (globalScope.SkyboundMapEntry && typeof globalScope.SkyboundMapEntry.mount === 'function') {
        globalScope.SkyboundMapEntry.mount(stage, {
          onToggleMenu: () => {
            const open = document.body.classList.toggle('map-drawer-open');
            const mBtn = document.getElementById('mapMoreMenuBtn');
            if (mBtn) mBtn.setAttribute('aria-expanded', String(open));
          },
          onCloseHub: () => closeHub()
        });
        return;
      }
      // Graceful fallback when SkyboundMapEntry is not loaded (e.g. isolated VM unit tests)
      const apTotal = typeof allAirports !== 'undefined' ? allAirports.length : 62;
      const selCarId = ensureDOM._owCarId || 'tw_police';
      const selSpotId = ensureDOM._owSpotId || 'tw_n1_wuyang';
      const carPills = OW_QUICK_CARS.map(c => `<button type="button" class="ow-pill${c.id === selCarId ? ' active' : ''}" data-ow-car="${c.id}">${c.short}</button>`).join('');
      const spotPills = OW_QUICK_SPOTS.map(s => `<button type="button" class="ow-pill${s.id === selSpotId ? ' active' : ''}" data-ow-spot="${s.id}">${s.short}</button>`).join('');
      stage.innerHTML = `
        <div class="dispatch-home hangar-home ow-welcome">
          <div class="ow-hero-top">
            <span class="ow-hero-badge">🌍 SKYBOUND 開放世界 · 44 實車 · 100 飛機 · ${apTotal} 全球機場</span>
          </div>
          <div class="ow-mode-layout">
            <section class="ow-card ow-card-primary">
              <div class="ow-card-head"><h2>🚗 台灣開放世界開車 &amp; 中央山脈越野</h2></div>
              <div class="ow-pill-strip">${carPills}</div>
              <div class="ow-pill-strip">${spotPills}</div>
              <div class="ow-card-actions">
                <button type="button" id="hubQuickDriveBtn" class="ow-drive-cta">🚗 立即發車上路 →</button>
                <button type="button" class="ow-walk-btn" data-ow-walk="terminal">🏢 走進機場航廈內部</button>
                <button type="button" class="ow-walk-btn" data-ow-walk="tw_14a_wuling">🏔️ 武嶺觀景台漫步</button>
              </div>
            </section>
          </div>
        </div>`;
      return;
    }

    if (tab === 'openworld_drive') {
      const vehicles = getOpenWorldVehicles();
      const spots = getOpenWorldSpots();
      const selCarId = ensureDOM._owCarId || 'tw_police';
      const selSpotId = ensureDOM._owSpotId || 'tw_n1_wuyang';
      const selCar = vehicles.find(c => c.id === selCarId) || vehicles[0];
      const selSpot = spots.find(s => s.id === selSpotId) || spots[0];
      const carCat = ensureDOM._owCarCat || classifyOwCarGroup(selCar);
      const spotCat = ensureDOM._owSpotCat || classifyOwSpotGroup(selSpot);
      const filteredCars = vehicles.filter(c => classifyOwCarGroup(c) === carCat);
      const filteredSpots = spots.filter(s => classifyOwSpotGroup(s) === spotCat);

      const carCatHtml = OW_CAR_GROUPS.map(g => {
        const cnt = vehicles.filter(c => classifyOwCarGroup(c) === g.id).length;
        return `<button type="button" class="ow-cat-pill${g.id === carCat ? ' active' : ''}" data-ow-car-cat="${g.id}">${g.label} (${cnt})</button>`;
      }).join('');

      const spotCatHtml = OW_SPOT_GROUPS.map(g => {
        const cnt = spots.filter(s => classifyOwSpotGroup(s) === g.id).length;
        return `<button type="button" class="ow-cat-pill${g.id === spotCat ? ' active' : ''}" data-ow-spot-cat="${g.id}">${g.label} (${cnt})</button>`;
      }).join('');

      const vehicleCardsHtml = filteredCars.map(c => `
        <button type="button" class="ow-vehicle-card${c.id === selCarId ? ' active' : ''}" data-ow-car="${c.id}">
          <strong>${c.name}</strong>
          <div class="ow-vehicle-meta">
            <span>${c.hp || 180} HP</span>
            <span>極速 ${c.topSpeed || 200} km/h</span>
            <span>${c.drive || 'AWD'}</span>
            ${c.offroad ? '<span class="ow-badge-4x4">4x4 越野</span>' : ''}
          </div>
        </button>`).join('');

      const spotCardsHtml = filteredSpots.map(s => `
        <button type="button" class="ow-spot-card${s.id === selSpotId ? ' active' : ''}" data-ow-spot="${s.id}">
          <span>${s.label || s.short || s.id}</span>
          ${s.offroad ? '<span class="ow-badge-4x4">越野</span>' : ''}
        </button>`).join('');

      stage.innerHTML = `
        <div class="hub-section-panel ow-drive-panel">
          <div class="hub-section-head">
            <div>
              <h2>🚗 開放世界開車 &amp; 中央山脈越野</h2>
              <p>共 ${vehicles.length} 款真實車輛與 ${spots.length} 個台灣國道／風景省道／越野林道／全球都市出發點，點選後一鍵上路</p>
            </div>
          </div>

          <div class="ow-drive-summary-bar">
            <div class="ow-drive-selection">
              <strong id="owDriveSelectedCar">${selCar ? `${selCar.name}${selCar.hp ? ` · ${selCar.hp} HP` : ''}${selCar.offroad ? ' · 越野 4x4' : ''}` : selCarId}</strong>
              <small id="owDriveSelectedSpot">${selSpot ? (selSpot.label || selSpot.short || selSpot.id) : selSpotId}</small>
            </div>
            <button type="button" id="hubDriveTabLaunchBtn" class="ow-drive-cta" data-ow-drive-launch="1" style="flex:0 0 auto;">🚗 立即駕駛出發 →</button>
          </div>

          <div class="ff-step-card">
            <div class="ff-step-head"><strong>① 選擇駕駛車輛（${vehicles.length} 款）</strong><small>依車系分類瀏覽</small></div>
            <div class="ow-cat-bar" role="tablist" aria-label="車款分類">${carCatHtml}</div>
            <div class="ow-vehicle-grid">${vehicleCardsHtml}</div>
          </div>

          <div class="ff-step-card">
            <div class="ff-step-head"><strong>② 選擇出發地點（${spots.length} 處）</strong><small>國道1號 · 風景省道 · 越野林道 · 全球都市</small></div>
            <div class="ow-cat-bar" role="tablist" aria-label="地點分類">${spotCatHtml}</div>
            <div class="ow-spot-grid">${spotCardsHtml}</div>
          </div>

          <div class="ow-drive-summary-bar">
            <div class="ow-card-actions" style="width:100%">
              <button type="button" class="ow-drive-cta" data-ow-drive-launch="1">🚗 立即駕駛出發 →</button>
              <button type="button" class="ow-walk-btn" data-ow-walk="terminal">🏢 航廈內部漫步</button>
              <button type="button" class="ow-walk-btn" data-ow-walk="tw_14a_wuling">🏔️ 武嶺觀景台漫步</button>
            </div>
          </div>
        </div>`;
      return;
    }

    if(tab==='licenses'){FlightLicensing.render(stage);return;}
    if(tab==='shop'){FleetCommerce.renderShop(stage);return;}
    if(tab==='help'){
      const mode=ensureDOM._helpMode||(document.getElementById('deviceMode')?.value==='mobile'?'mobile':'desktop');
      const inverted=document.getElementById('invert')?.checked!==false;
      const pitch=inverted?'往下拉抬頭、往上推低頭':'往上推抬頭、往下拉低頭';
      const rows=mode==='mobile'?[
        ['左側搖桿',pitch+'；向左左轉、向右右轉。'],
        ['右側油門','往上加油、往下減油。'],
        ['右側方向舵','左右拖曳，微調機頭方向。'],
        ['環視','拖曳空白畫面，360° 查看；點兩下空白畫面回正。環視不反向。'],
        ['同時操作','一指控制搖桿，另一指拖曳環視。'],
        ['地圖','點小地圖放大，再點頂部「地圖」收回。'],
        ['常用按鈕','起落架、襟翼、煞車、視角都在右側。更多操作在「選單」。']
      ]:[
        ['↑ / ↓',inverted?'↑ 低頭、↓ 抬頭。':'↑ 抬頭、↓ 低頭。'],
        ['← / →','向左／向右滾轉轉向。'],
        ['W / S（預設）','增加／減少油門。'],
        ['Q / E','左／右方向舵。'],
        ['滑鼠右鍵拖曳','在空白畫面環視；Home 回正。環視不反向。'],
        ['C / G / F','切換視角／起落架／襟翼。'],
        ['空白鍵 / B / P','煞車或空中減速／停機煞車／暫停。']
      ];
      stage.innerHTML=`<section class="control-guide hub-section-panel"><h2>操控說明</h2>
        <div class="control-guide-tabs" role="group" aria-label="操作裝置"><button type="button" data-help-mode="mobile" aria-pressed="${mode==='mobile'}">手機</button><button type="button" data-help-mode="desktop" aria-pressed="${mode==='desktop'}">電腦</button></div>
        <dl>${rows.map(([key,desc])=>`<div><dt>${key}</dt><dd>${desc}</dd></div>`).join('')}</dl>
        <h3>第一次起飛</h3><ol><li>冷艙先開電瓶、啟動引擎；跑道開始可直接準備。</li><li>解除停機煞車，推高油門。</li><li>達到畫面提示的起飛速度後，${mode==='mobile'?(inverted?'輕拉搖桿向下':'輕推搖桿向上'):(inverted?'輕按 ↓':'輕按 ↑')}抬頭。</li></ol>
        <p>可在設定調整反向、靈敏度與按鍵；說明依目前俯仰反向設定顯示。</p>
        <button type="button" class="hub-back-btn" data-jump-tab="settings">操控設定</button></section>`;
      return;
    }

    if (tab === 'campaign') {
      const ch = ALL_CHAPTERS.find(c => c.id === selectedChapterId) || CHAPTERS[0];
      const chStars = prog[ch.id]?.stars || 0;
      const bonusObj = getBonusObjective(ch);
      const curFilter = ensureDOM._campaignFilter || 'all';
      const curQ = (ensureDOM._campaignSearch || '').trim().toLowerCase();
      const matchSearch = item => !curQ || item.code.toLowerCase().includes(curQ) || item.title.toLowerCase().includes(curQ) || (item.subtitle || '').toLowerCase().includes(curQ) || (item.departure || '').toLowerCase().includes(curQ) || (item.destination || '').toLowerCase().includes(curQ) || (item.aircraft || '').toLowerCase().includes(curQ);
      const renderChBtn = item => {
        const s = prog[item.id]?.stars || 0;
        const starsStr = s ? '★'.repeat(s) + '☆'.repeat(3 - s) : '未完成';
        return `
          <button type="button" class="campaign-ch-card${item.id === ch.id ? ' selected' : ''}" data-chapter-id="${item.id}">
            <img class="campaign-ch-thumb" loading="lazy" decoding="async" src="${item.image}" alt="${item.title}">
            <div>
              <strong>${item.code} · ${item.title}</strong>
              <small>${item.requiredLicense?(FlightLicensing.access(item)?'已具資格':'需 '+FlightLicensing.name(item.requiredLicense))+' · ':''}${item.durationLabel} · ${missionPrizes[item.id] ? "獎品："+missionPrizes[item.id] : "報酬：$"+item.rewardMoney.toLocaleString()}</small>
            </div>
            <span class="campaign-stars">${starsStr}</span>
          </button>`;
      };
      const euMeCodes = new Set(['GL.36', 'GL.37', 'GL.41', 'GL.43']);
      const listExams = LICENSE_CHAPTERS.filter(c => c.isExam && matchSearch(c));
      const listLicensed = LICENSE_CHAPTERS.filter(c => !c.isExam && matchSearch(c));
      const listTwMain = CHAPTERS.filter(matchSearch);
      const listLocal = SHORT_CHAPTERS.filter(matchSearch);
      const listWorld = WORLD_CHAPTERS.filter(matchSearch);
      const listEuMe = GLOBAL_CHAPTERS.filter(c => euMeCodes.has(c.code) && matchSearch(c));
      const listAmOcAf = GLOBAL_CHAPTERS.filter(c => !euMeCodes.has(c.code) && matchSearch(c));
      const listPending = ALL_CHAPTERS.filter(c => !(prog[c.id]?.stars) && matchSearch(c));
      const listDone = ALL_CHAPTERS.filter(c => (prog[c.id]?.stars > 0) && matchSearch(c));

      const cardsHtml = `
        <div style="margin-bottom:8px;">
          <input id="campaignSearchInput" type="search" value="${ensureDOM._campaignSearch || ''}" placeholder="🔍 搜尋關卡、機場代碼或機型（如 巴黎、KJFK、F-16、A380）" style="width:100%;padding:7px 11px;border-radius:8px;border:1px solid #35586d;background:#091a26;color:#fff;font-size:12.5px;margin-bottom:6px;">
          <div class="mp-room-chips">
            <button type="button" class="mp-chip${curFilter === 'all' ? ' active' : ''}" data-campaign-filter="all">📋 全部 (${ALL_CHAPTERS.length})</button>
            <button type="button" class="mp-chip${curFilter === 'pending' ? ' active' : ''}" data-campaign-filter="pending">🔥 待完成 (${listPending.length})</button>
            <button type="button" class="mp-chip${curFilter === 'tw' ? ' active' : ''}" data-campaign-filter="tw">🇹🇼 台灣主線 (${CHAPTERS.length})</button>
            <button type="button" class="mp-chip${curFilter === 'local' ? ' active' : ''}" data-campaign-filter="local">🛫 本場訓練 (${SHORT_CHAPTERS.length})</button>
            <button type="button" class="mp-chip${curFilter === 'world' ? ' active' : ''}" data-campaign-filter="world">🌍 東亞／東南亞 (${WORLD_CHAPTERS.length})</button>
            <button type="button" class="mp-chip${curFilter === 'eu_me' ? ' active' : ''}" data-campaign-filter="eu_me">🏰 歐洲／中東 (4)</button>
            <button type="button" class="mp-chip${curFilter === 'am_oc_af' ? ' active' : ''}" data-campaign-filter="am_oc_af">🗽 美洲／大洋洲／非洲 (6)</button>
            <button type="button" class="mp-chip${curFilter === 'global' ? ' active' : ''}" data-campaign-filter="global">🌏 全球遠征 (${GLOBAL_CHAPTERS.length})</button>
            <button type="button" class="mp-chip${curFilter === 'exams' ? ' active' : ''}" data-campaign-filter="exams">📜 駕照考試 (4)</button>
            <button type="button" class="mp-chip${curFilter === 'licensed' ? ' active' : ''}" data-campaign-filter="licensed">🎖 資格任務 (12)</button>
            <button type="button" class="mp-chip${curFilter === 'done' ? ' active' : ''}" data-campaign-filter="done">✅ 已通關 (${listDone.length})</button>
          </div>
        </div>
        ${curFilter === 'pending' ? `<div class="campaign-group-label" style="font-size:11.5px;color:#ffd976;font-weight:700;padding:2px 6px;">🔥 推薦待完成任務 (${listPending.length} 關)</div>${listPending.map(renderChBtn).join('')}` : ''}
        ${curFilter === 'done' ? `<div class="campaign-group-label" style="font-size:11.5px;color:#7affbe;font-weight:700;padding:2px 6px;">✅ 已完成章節 (${listDone.length} 關)</div>${listDone.map(renderChBtn).join('')}` : ''}
        ${(curFilter === 'all' || curFilter === 'exams') && listExams.length ? `<div class="campaign-group-label" style="font-size:11.5px;color:#ffb4a2;font-weight:700;padding:4px 6px 2px;">📜 飛行駕照考驗 (4 關)</div>${listExams.map(renderChBtn).join('')}` : ''}
        ${(curFilter === 'all' || curFilter === 'licensed') && listLicensed.length ? `<div class="campaign-group-label" style="font-size:11.5px;color:#d8b4fe;font-weight:700;padding:6px 6px 2px;">🎖 資格認證任務 (12 關)</div>${listLicensed.map(renderChBtn).join('')}` : ''}
        ${(curFilter === 'all' || curFilter === 'tw') && listTwMain.length ? `<div class="campaign-group-label" style="font-size:11.5px;color:#ffd976;font-weight:700;padding:6px 6px 2px;">🇹🇼 台灣主線劇情 (7 關)</div>${listTwMain.map(renderChBtn).join('')}` : ''}
        ${(curFilter === 'all' || curFilter === 'tw' || curFilter === 'local') && listLocal.length ? `<div class="campaign-group-label" style="font-size:11.5px;color:#fcd34d;font-weight:700;padding:6px 6px 2px;">🛫 本場短程起降訓練 (4 關)</div>${listLocal.map(renderChBtn).join('')}` : ''}
        ${(curFilter === 'all' || curFilter === 'world') && listWorld.length ? `<div class="campaign-group-label" style="font-size:11.5px;color:#72e5ff;font-weight:700;padding:8px 6px 2px;">🌍 東亞與東南亞 · 跨海航線 (8 關)</div>${listWorld.map(renderChBtn).join('')}` : ''}
        ${(curFilter === 'all' || curFilter === 'global' || curFilter === 'eu_me') && listEuMe.length ? `<div class="campaign-group-label" style="font-size:11.5px;color:#c4b5fd;font-weight:700;padding:8px 6px 2px;">🏰 歐洲與中東 · 洲際航線 (4 關)</div>${listEuMe.map(renderChBtn).join('')}` : ''}
        ${(curFilter === 'all' || curFilter === 'global' || curFilter === 'am_oc_af') && listAmOcAf.length ? `<div class="campaign-group-label" style="font-size:11.5px;color:#9cf7be;font-weight:700;padding:8px 6px 2px;">🗽 美洲、大洋洲與非洲 · 遠洋航線 (6 關)</div>${listAmOcAf.map(renderChBtn).join('')}` : ''}
      `;

      stage.innerHTML = `
        <div class="hub-section-panel">
          <div class="hub-section-head">
            <div>
              <h2>任務（${completedCount}/${ALL_CHAPTERS.length} 章 · ★ ${totalStars}/${ALL_CHAPTERS.length * 3}）</h2>
              <p>一般訓練速度約 5–10 分鐘；高速與快轉會縮短時間。考試通過後開放資格任務。</p>
            </div>
          </div>
          <div class="campaign-layout">
            <article class="campaign-feature">
              <div class="campaign-art-wrap">
                <img src="${ch.image}" alt="${ch.title}">
                <div class="campaign-art-overlay">
                  <span class="campaign-ch-tag">${ch.code} · ${ch.subtitle}</span>
                  <span class="campaign-stars">${chStars ? '最高紀錄 ' + '★'.repeat(chStars) + '☆'.repeat(3 - chStars) : '尚未出動'}</span>
                </div>
              </div>
              <div class="campaign-feature-body">
                <h3>${ch.title}</h3>
                <p class="campaign-story-copy">${ch.story}</p>
                <div class="campaign-meta-chips">
                  <span class="campaign-chip">機型：${ch.aircraft.toUpperCase()} · 任務借用，無須先購買</span>
                  <span class="campaign-chip">${ch.destination && ch.destination !== ch.departure ? `航線：${ch.departure} → ${ch.destination}` : `區域：${ch.departure} 周邊`}</span>
                  <span class="campaign-chip">${ch.durationLabel}</span><span class="campaign-chip">${ch.requiredLicense?"要求："+FlightLicensing.name(ch.requiredLicense)+(FlightLicensing.access(ch)?" · 已具資格":" · 未取得"):"無先修資格要求"}</span>
                  <span class="campaign-chip mission-prize">${ch.licensedMission?FlightLicensing.rewardLabel(ch):missionPrizes[ch.id] ? "首通解鎖："+missionPrizes[ch.id] : "獎品：遊戲金幣"}</span><span class="campaign-chip">報酬：+$${ch.rewardMoney.toLocaleString()} · +${ch.rewardXp} XP</span>
                  <span class="campaign-chip">${ch.targetText}</span>
                  <span class="campaign-chip" style="border-color:rgba(255,209,102,0.55);color:#ffe8a3;">${bonusObj.label}</span>
                </div>
                <small class="route-caption">航線示意 · 真實地圖</small><div class="mission-map-wrap"><canvas id="campaignRouteCanvas" style="width:100%;height:220px;border-radius:6px;border:1px solid #436071;margin:6px 0;display:block" aria-label="真實地圖上的機場、航點與飛行路線"></canvas><a class="mission-map-attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></div><div class="mission-map-credit"><span id="missionMapState" role="status">地圖載入中</span></div>
                <div class="campaign-feature-actions">
                  <button type="button" id="hubLaunchChapterBtn" class="campaign-launch-btn" ${FlightLicensing.access(ch)?"":"disabled"}>${FlightLicensing.access(ch)?(ch.isExam?"開始考試":"開始任務"):"需先取得對應駕照"}</button><button type="button" class="hub-back-btn" data-jump-tab="licenses">飛行駕照</button>
                  <button type="button" class="hub-back-btn" data-jump-tab="upgrades">改裝工坊</button>
                </div>
              </div>
            </article>
            <div class="campaign-chapter-list" aria-label="章節列表">${cardsHtml}</div>
          </div>
        </div>`;
      const campSrch = document.getElementById('campaignSearchInput');
      if (campSrch) {
        campSrch.oninput = () => {
          ensureDOM._campaignSearch = campSrch.value;
          renderStage('campaign');
          const n = document.getElementById('campaignSearchInput');
          if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
        };
      }
      drawCampaignRoutePreview(ch);
      return;
    }

    if (tab === 'worldmap') {
      const list = typeof allAirports !== 'undefined' ? allAirports : [];
      const regions = typeof AIRPORT_REGIONS !== 'undefined' ? AIRPORT_REGIONS : [{ id: 'all', label: '🌏 全球機場' }];
      const curReg = ensureDOM._mapRegion || 'all';
      const curQ = (ensureDOM._mapSearch || '').trim().toLowerCase();
      const filtered = list.filter(a => {
        const okReg = curReg === 'all' || (a.region || 'tw') === curReg;
        const okQ = !curQ || a.code.toLowerCase().includes(curQ) || a.name.toLowerCase().includes(curQ);
        return okReg && okQ;
      });
      const selCode = ensureDOM._mapSelected || 'RCTP';
      const sel = list.find(a => a.code === selCode) || list[0];
      const tpe = list.find(a => a.code === 'RCTP') || sel;
      const distFromTpe = sel && tpe && typeof haversineKm === 'function' ? Math.round(haversineKm(tpe, sel)) : 0;
      const regionColors = { tw: '#7affbe', ea: '#6ceaff', sea: '#ffd976', me: '#ffab6b', eu: '#c7a4ff', na: '#6eb8ff', oc: '#ff8ec7', sa: '#ff7b7b' };

      const satMode = ensureDOM._mapSatMode || 'y';
      const mapZoom = ensureDOM._mapZoom || 1;
      const mapCenterLon = ensureDOM._mapCenterLon ?? 20;
      const mapCenterLat = ensureDOM._mapCenterLat ?? 20;

      stage.innerHTML = `
        <div class="hub-section-panel">
          <div class="hub-section-head">
            <div>
              <h2>🛰 Google 全球衛星地圖與機場網路（${list.length} 座國際與區域機場）</h2>
              <p>整合 Google Maps 衛星混合圖層、大圓航路與 62 座機場導航；支援滾輪縮放、拖曳平移，點選機場即可聚焦檢視衛星地貌或一鍵起飛。</p>
            </div>
          </div>
          <div class="mp-room-chips" style="margin-bottom:8px;">
            ${regions.map(r => `<button type="button" class="mp-chip${curReg === r.id ? ' active' : ''}" data-worldmap-region="${r.id}">${r.label}</button>`).join('')}
          </div>
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap;">
            <input id="hubWorldMapSearch" type="search" value="${ensureDOM._mapSearch || ''}" placeholder="搜尋 ICAO 代碼或城市名（如 EGLL、紐約、杜拜、雪梨）" style="flex:1;min-width:200px;padding:8px 12px;border-radius:8px;border:1px solid #35586d;background:#091a26;color:#fff;">
            <button type="button" class="mp-chip${satMode === 'y' ? ' active' : ''}" data-worldmap-sat="y">🛰 Google 衛星混合</button>
            <button type="button" class="mp-chip${satMode === 's' ? ' active' : ''}" data-worldmap-sat="s">🌎 Google 純衛星</button>
            <button type="button" class="mp-chip${satMode === 'p' ? ' active' : ''}" data-worldmap-sat="p">⛰ Google 地形</button>
            <button type="button" class="mp-chip" data-worldmap-act="in">＋ 放大</button>
            <button type="button" class="mp-chip" data-worldmap-act="out">－ 縮小</button>
            <button type="button" class="mp-chip" data-worldmap-act="focus">🎯 聚焦 ${sel ? sel.code : ''}</button>
            <button type="button" class="mp-chip" data-worldmap-act="reset">🌍 全球視野</button>
          </div>
          <canvas id="hubWorldMapCanvas" style="width:100%;height:360px;border-radius:10px;border:1px solid #3c6782;display:block;cursor:grab;margin-bottom:12px;" aria-label="全球完整世界地圖與機場分佈"></canvas>
          ${sel ? `
          <div class="hub-panel-card" style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:12px;">
            <div>
              <strong style="font-size:16px;color:#ffd976;">${sel.code} · ${sel.name}</strong>
              <p style="margin:4px 0 0;color:#b8d7e8;font-size:13px;">跑道 ${sel.designator}/${sel.reciprocal}（長 ${Math.round(sel.length)} m · 寬 ${Math.round(sel.width)} m）· 海拔 ${Math.round(sel.elevation)} m · 座標 ${sel.lat.toFixed(2)}°, ${sel.lon.toFixed(2)}°${sel.code !== 'RCTP' ? ` · 距桃園約 ${distFromTpe.toLocaleString()} km` : ''}</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="campaign-launch-btn" data-world-fly="${sel.code}">✈ 從 ${sel.code} 直接起飛</button>
              <button type="button" class="hub-back-btn" data-world-plan="${sel.code}">🧭 設為航線規劃出發／目的地</button>
            </div>
          </div>` : ''}
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;max-height:240px;overflow:auto;">
            ${filtered.map(a => `<button type="button" class="campaign-ch-card${sel && a.code === sel.code ? ' selected' : ''}" data-worldmap-airport="${a.code}" style="padding:8px 10px;text-align:left;">
              <div><strong>${a.code} · ${a.name}</strong><small>RWY ${a.designator} · ${Math.round(a.length)}m</small></div>
            </button>`).join('')}
          </div>
        </div>`;

      const canvas = document.getElementById('hubWorldMapCanvas');
      if (canvas) {
        const w = Math.max(420, Math.round(canvas.clientWidth || 760)), h = 360;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = w * dpr; canvas.height = h * dpr;
        const ctx = canvas.getContext('2d');
        const mercY = lat => { const r = Math.max(-80, Math.min(80, lat)) * Math.PI / 180; return Math.log(Math.tan(Math.PI / 4 + r / 2)); };
        const yTop = mercY(75), yBot = mercY(-58), ySpan = yTop - yBot;
        const proj = (lon, lat) => {
          if (mapZoom <= 1.01) {
            return [16 + ((lon + 180) / 360) * (w - 32), 18 + ((yTop - mercY(lat)) / ySpan) * (h - 36)];
          }
          const spanLon = 360 / mapZoom;
          const spanMerc = ySpan / mapZoom;
          const cMerc = mercY(mapCenterLat);
          return [
            w * 0.5 + ((lon - mapCenterLon) / spanLon) * (w - 32),
            h * 0.5 + ((cMerc - mercY(lat)) / spanMerc) * (h - 36)
          ];
        };
        const nearCenterLon = lon => lon - 360 * Math.round((lon - mapCenterLon) / 360);
        const overlayProject = (lon,lat) => proj(mapZoom > 1.01 ? nearCenterLon(lon) : lon,lat);
        const invMercY = y => Math.atan(Math.sinh(y)) * 180 / Math.PI;
        const halfLon = w / 2 * (360 / mapZoom) / (w - 32);
        const halfMerc = h / 2 * (ySpan / mapZoom) / (h - 36);
        const centerMerc = mercY(mapCenterLat);
        const atlasBounds = mapZoom > 1.01 ? {
          minLon: mapCenterLon-halfLon,maxLon: mapCenterLon+halfLon,
          minLat: invMercY(centerMerc-halfMerc),maxLat: invMercY(centerMerc+halfMerc)
        } : null;
        let hits = [];
        const drawWorldCanvas = () => {
          if (!ctx || !canvas.isConnected) return;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          if (typeof WorldAtlas !== 'undefined') {
            WorldAtlas.drawVectorWorld(ctx, proj, w, h, {
              showLabels: true,
              boundsLonLat: atlasBounds,
              satMode,
              onTileLoad: () => requestAnimationFrame(drawWorldCanvas)
            });
          }
          if (tpe && sel && sel.code !== tpe.code && typeof WorldAtlas !== 'undefined') {
            const arc = WorldAtlas.greatCircleGeoPoints(tpe, sel, 36);
            ctx.save();
            ctx.strokeStyle = 'rgba(6, 20, 32, 0.8)'; ctx.lineWidth = 4.5;
            ctx.beginPath();
            let px0 = null;
            arc.forEach((pt, idx) => { const [ax, ay] = overlayProject(pt.lon, pt.lat); if (idx === 0 || (px0 !== null && Math.abs(ax - px0) > w * 0.5)) ctx.moveTo(ax, ay); else ctx.lineTo(ax, ay); px0 = ax; });
            ctx.stroke();
            ctx.strokeStyle = '#ff9d3d'; ctx.lineWidth = 2.2; ctx.setLineDash([6, 4]);
            ctx.stroke();
            ctx.restore();
          }
          hits = [];
          for (const a of list) {
            const inFilter = filtered.includes(a);
            const [ax, ay] = overlayProject(a.lon, a.lat);
            const isSel = sel && a.code === sel.code;
            hits.push({ code: a.code, x: ax, y: ay });
            if (ax < -20 || ax > w + 20 || ay < -20 || ay > h + 20) continue;
            ctx.beginPath();
            ctx.arc(ax, ay, isSel ? 7 : inFilter ? 4.5 : 2.8, 0, Math.PI * 2);
            ctx.fillStyle = isSel ? '#ffd700' : inFilter ? (regionColors[a.region] || '#6ceaff') : 'rgba(150,190,210,0.4)';
            ctx.fill();
            ctx.strokeStyle = '#061522'; ctx.lineWidth = 1.5; ctx.stroke();
            if (isSel || mapZoom >= 2.2) {
              ctx.font = isSel ? 'bold 11.5px system-ui' : '600 10px system-ui';
              ctx.strokeStyle = 'rgba(4,14,22,0.92)'; ctx.lineWidth = 3;
              const txt = isSel ? `${a.code} ${a.name}` : a.code;
              const tx = Math.min(w - 95, ax + 9), ty = Math.max(16, ay - 5);
              ctx.strokeText(txt, tx, ty);
              ctx.fillStyle = isSel ? '#ffe885' : '#fff';
              ctx.fillText(txt, tx, ty);
            }
          }
        };
        drawWorldCanvas();

        let dragging = false, startX = 0, startY = 0, moved = false;
        canvas.onpointerdown = ev => {
          dragging = true; moved = false; startX = ev.clientX; startY = ev.clientY;
          canvas.setPointerCapture?.(ev.pointerId);
        };
        canvas.onpointermove = ev => {
          if (!dragging) return;
          const dx = ev.clientX - startX, dy = ev.clientY - startY;
          if (Math.hypot(dx, dy) > 4) moved = true;
          if (moved && (ensureDOM._mapZoom || 1) > 1.01) {
            startX = ev.clientX; startY = ev.clientY;
            const z = ensureDOM._mapZoom || 1;
            const nextLon = (ensureDOM._mapCenterLon ?? 20) - (dx / w) * (360 / z);
            ensureDOM._mapCenterLon = nextLon - 360 * Math.round(nextLon / 360);
            ensureDOM._mapCenterLat = Math.max(-55, Math.min(72, (ensureDOM._mapCenterLat ?? 20) + (dy / h) * (110 / z)));
            renderStage('worldmap');
          }
        };
        canvas.onpointerup = ev => {
          if (!dragging) return;
          dragging = false;
          if (!moved) {
            const rect = canvas.getBoundingClientRect();
            const cx = (ev.clientX - rect.left) * (w / Math.max(1, rect.width));
            const cy = (ev.clientY - rect.top) * (h / Math.max(1, rect.height));
            let best = null, bestD = 22;
            for (const ht of hits) { const d = Math.hypot(cx - ht.x, cy - ht.y); if (d < bestD) { bestD = d; best = ht.code; } }
            if (best) { ensureDOM._mapSelected = best; renderStage('worldmap'); }
          }
        };
        canvas.onclick = ev => {
          if (moved) return;
          const rect = canvas.getBoundingClientRect();
          const cx = (ev.clientX - rect.left) * (w / Math.max(1, rect.width));
          const cy = (ev.clientY - rect.top) * (h / Math.max(1, rect.height));
          let best = null, bestD = 22;
          for (const ht of hits) { const d = Math.hypot(cx - ht.x, cy - ht.y); if (d < bestD) { bestD = d; best = ht.code; } }
          if (best) { ensureDOM._mapSelected = best; renderStage('worldmap'); }
        };
        canvas.onwheel = ev => {
          ev.preventDefault();
          const factor = ev.deltaY < 0 ? 1.45 : 1 / 1.45;
          const nextZ = Math.max(1, Math.min(18, (ensureDOM._mapZoom || 1) * factor));
          ensureDOM._mapZoom = nextZ;
          if (nextZ > 1.05 && sel && ensureDOM._mapCenterLon == null) {
            ensureDOM._mapCenterLon = sel.lon; ensureDOM._mapCenterLat = sel.lat;
          }
          renderStage('worldmap');
        };
      }
      stage.querySelectorAll('[data-worldmap-sat]').forEach(b => b.onclick = () => {
        ensureDOM._mapSatMode = b.dataset.worldmapSat;
        renderStage('worldmap');
      });
      stage.querySelectorAll('[data-worldmap-act]').forEach(b => b.onclick = () => {
        const act = b.dataset.worldmapAct;
        if (act === 'in') {
          if ((ensureDOM._mapZoom || 1) <= 1.05 && sel) { ensureDOM._mapCenterLon = sel.lon; ensureDOM._mapCenterLat = sel.lat; }
          ensureDOM._mapZoom = Math.min(18, (ensureDOM._mapZoom || 1) * 1.75);
        } else if (act === 'out') {
          ensureDOM._mapZoom = Math.max(1, (ensureDOM._mapZoom || 1) / 1.75);
        } else if (act === 'focus' && sel) {
          ensureDOM._mapCenterLon = sel.lon; ensureDOM._mapCenterLat = sel.lat;
          ensureDOM._mapZoom = Math.max(4.5, ensureDOM._mapZoom || 4.5);
        } else if (act === 'reset') {
          ensureDOM._mapZoom = 1; ensureDOM._mapCenterLon = 20; ensureDOM._mapCenterLat = 20;
        }
        renderStage('worldmap');
      });
      const srch = document.getElementById('hubWorldMapSearch');
      if (srch) srch.oninput = () => { ensureDOM._mapSearch = srch.value; renderStage('worldmap'); const n = document.getElementById('hubWorldMapSearch'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
      stage.querySelectorAll('[data-worldmap-region]').forEach(b => b.onclick = () => { ensureDOM._mapRegion = b.dataset.worldmapRegion; renderStage('worldmap'); });
      stage.querySelectorAll('[data-worldmap-airport]').forEach(b => b.onclick = () => { ensureDOM._mapSelected = b.dataset.worldmapAirport; renderStage('worldmap'); });
      stage.querySelectorAll('[data-world-fly]').forEach(b => b.onclick = () => {
        const code = b.dataset.worldFly;
        const dstCode = code === 'RCTP' ? 'RJAA' : 'RCTP';
        launchMission({ aircraft: 'b773', departure: code, destination: dstCode, lesson: 'free', startType: 'runway', weather: '0', time: '11:00', contractOnly: true });
      });
      stage.querySelectorAll('[data-world-plan]').forEach(b => b.onclick = () => {
        const code = b.dataset.worldPlan;
        const dep = document.getElementById('departure'), dst = document.getElementById('destination');
        if (dep) { dep.value = code; dep.dispatchEvent(new Event('change')); }
        if (dst && dst.value === code) { dst.value = code === 'RCTP' ? 'RJAA' : 'RCTP'; dst.dispatchEvent(new Event('change')); }
        closeHub();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      return;
    }

    if (tab === 'upgrades') {
      const u = loadUpgrades();
      const mods = getUpgradeModifiers();
      const tracksHtml = UPGRADE_TRACKS.map(t => {
        const lv = u[t.id] || 0;
        const isMax = lv >= 5;
        const cost = getUpgradeCost(t, lv);
        const canAfford = money >= cost;
        const pips = Array.from({ length: 5 }, (_, i) => `<span class="upg-pip${i < lv ? ' filled' : ''}"></span>`).join('');
        return `
          <div class="hub-upgrade-card">
            <div class="hub-upgrade-top">
              <span class="hub-upgrade-icon">${t.icon}</span>
              <div style="flex:1">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <strong>${t.name}</strong>
                  <span class="hub-action-pill">Lv.${lv} / 5 (+${lv * t.perLevelPct}%)</span>
                </div>
                <small style="color:#9ec4dc;display:block;margin-top:2px;">${t.desc}</small>
              </div>
            </div>
            <div class="hub-upgrade-bottom">
              <div class="upg-pips" aria-label="等級進度">${pips}</div>
              ${isMax
                ? `<button type="button" class="hub-back-btn" disabled>★ 已達最高階 MAX</button>`
                : `<button type="button" class="campaign-launch-btn upg-buy-btn${canAfford ? '' : ' disabled'}" data-upgrade-id="${t.id}">💰 升級 Lv.${lv + 1} ($${cost.toLocaleString()})</button>`
              }
            </div>
          </div>`;
      }).join('');

      stage.innerHTML = `
        <div class="hub-section-panel">
          <div class="hub-section-head">
            <div>
              <h2>🔧 機庫性能改裝工坊 · Aircraft Performance Lab</h2>
              <p>使用任務與挑戰賺取的賞金強化航空硬體，改裝加成會自動套用至旗下所有民航機與戰鬥機！</p>
            </div>
            <div class="hub-wallet-badge">💰 可用資金：<strong>$${money.toLocaleString()}</strong></div>
          </div>
          <div class="hub-upgrade-summary">
            <span>🔥 推力加成：<b>+${Math.round((mods.thrustMult - 1) * 100)}%</b></span>
            <span>🪽 翼面操控：<b>+${Math.round((mods.agilityMult - 1) * 100)}%</b></span>
            <span>⛽ 燃油續航：<b>+${Math.round((mods.fuelCapMult - 1) * 100)}%</b></span>
            <span>🛞 煞車制動：<b>+${Math.round((mods.brakeMult - 1) * 100)}%</b></span>
            <span>🎯 雷達火控：<b>+${Math.round((mods.weaponMult - 1) * 100)}%</b></span>
          </div>
          <p id="hubUpgradeFeedback" style="margin:0;font-size:12.5px;color:#7affbe;min-height:18px;"></p>
          <div class="hub-upgrades-grid">${tracksHtml}</div>
          <div class="actions" style="margin-top:6px">
            <button type="button" class="campaign-launch-btn" data-jump-tab="campaign">📖 打任務賺取改裝賞金 →</button>
            <button type="button" id="hubOpenHangarBtn" class="hub-back-btn">🏛️ 進入 3D 機庫購買新飛機</button>
          </div>
        </div>`;
      return;
    }

    if (tab === 'multiplayer') {
      const curRoom = document.getElementById('mpRoomInput')?.value || '8888';
      const curCall = document.getElementById('mpCallsignInput')?.value || '';
      const curStatus = document.getElementById('mpStatusText')?.textContent || '未連線';
      const curFeedback = document.getElementById('mpFeedbackMsg')?.textContent || '';
      const presetRooms = [
        ['8888', '8888 公共大廳'],
        ['DOGFIGHT', 'DOGFIGHT 空戰'],
        ['CARRIER', 'CARRIER 航艦'],
        ['REFUEL', 'REFUEL 加油'],
        ['RCSS-01', 'RCSS-01 松山'],
        ['RCTP-HEAVY', 'RCTP-HEAVY 桃園']
      ].map(([r, label]) => `<button type="button" class="mp-chip${curRoom === r ? ' active' : ''}" data-hub-room="${r}">${label}</button>`).join('');

      stage.innerHTML = `
        <div class="hub-section-panel">
          <div class="hub-online-banner">
            <img src="assets/campaign/ch6.jpg" alt="線上多人連線">
            <div class="hub-online-banner-body">
              <span class="hub-mode-pill cyan">🌐 ONLINE MULTIPLAYER · ${curStatus}</span>
              <h2>線上模式 · 多人即時連線大廳</h2>
              <p>加入公共頻道或開立專屬房號，與其他玩家在全台 3D 實景空域編隊、空戰與無線電通報</p>
            </div>
          </div>
          <div class="hub-panel-card">
            <div style="margin-bottom:10px">
              <small style="color:#9ec4dc;display:block;margin-bottom:6px">🔥 快速選擇分流房間：</small>
              <div class="mp-room-chips">${presetRooms}</div>
            </div>
            <div class="hub-form-grid">
              <label>房間號 (Room ID)<input type="text" id="hubMpRoom" value="${curRoom}" placeholder="例如 8888 或 TAIPEI"></label>
              <label>機長呼號 (Callsign)<input type="text" id="hubMpCallsign" value="${curCall}" placeholder="例如 CAL001 或 VIPER"></label>
            </div>
            <div class="actions" style="margin-top:12px">
              <button type="button" id="hubMpLaunchBtn" class="campaign-launch-btn">🚀 連線房間並立即起飛 →</button>
              <button type="button" id="hubMpJoinBtn" class="hub-back-btn">僅加入房間</button>
              <button type="button" id="hubMpCustomBtn" class="hub-back-btn">✨ 自建隨機房號</button>
              <button type="button" id="hubMpCopyBtn" class="hub-back-btn">🔗 複製邀請連結</button>
              ${curStatus !== '未連線' ? '<button type="button" id="hubMpLeaveBtn" class="hub-back-btn">退出房間</button>' : ''}
            </div>
            <p id="hubMpFeedback" style="font-size:12.5px;color:#7affbe;margin:8px 0 0;min-height:18px">${curFeedback}</p>
          </div>
        </div>`;
      return;
    }

    if (tab === 'challenges') {
      const daily = buildDailyMission();
      const dailyDone = meta.dailyDoneDate === todayStr();
      const speedRec = meta.speedRunBestS ? `${meta.speedRunBestS.toFixed(1)} 秒` : '尚無紀錄';
      stage.innerHTML = `
        <div class="hub-section-panel">
          <div class="hub-section-head">
            <div>
              <h2>🏆 每日任務與 6 大無限挑戰模式</h2>
              <p>每天輪替雙倍獎勵派遣、360° 雷虎特技公演、跨國地標巡迴賽、低空競速、連勝暴風盲降與隨機盲盒</p>
            </div>
          </div>
          <div class="hub-art-cards-grid">
            <button type="button" class="hub-art-action-card" data-challenge-type="daily">
              <img src="${daily.image}" alt="${daily.title}">
              <div>
                <span class="hub-action-pill">${dailyDone ? '✓ 今日已完成' : '🔥 2× 雙倍獎勵'}</span>
                <strong>${daily.title}</strong>
                <small>${daily.targetText}（連續打卡 ${meta.dailyStreak} 天）</small>
              </div>
            </button>
            <button type="button" class="hub-art-action-card" data-challenge-type="aerobatic_show">
              <img src="assets/campaign/ch6.jpg" alt="雷虎特技飛行公演">
              <div>
                <span class="hub-action-pill">🎪 360° 迴旋 & 桶滾</span>
                <strong>🎪 雷虎特技飛行公演</strong>
                <small>駕駛 F-16V 展現 360° 垂直大迴旋觔斗或桶滾特技，通過 3D 黃金光門贏取 +$22,000！</small>
              </div>
            </button>
            <button type="button" class="hub-art-action-card" data-challenge-type="world_tour">
              <img src="assets/campaign/ch1.jpg" alt="跨國地標巡迴大獎賽">
              <div>
                <span class="hub-action-pill">🌏 1.8× 跨國巡迴賞金</span>
                <strong>🌏 跨國八大都會巡迴賽</strong>
                <small>隨機抽中東京、大阪、香港、沖繩、首爾、新加坡、馬尼拉或曼谷地標光門走廊！</small>
              </div>
            </button>
            <button type="button" class="hub-art-action-card" data-challenge-type="speedrun">
              <img src="assets/campaign/ch4.jpg" alt="低空峽谷極速衝刺">
              <div>
                <span class="hub-action-pill">⏱ 最佳紀錄：${speedRec}</span>
                <strong>⚡ 低空峽谷極速衝刺</strong>
                <small>駕駛 F-16V 壓在 2,800 ft 以下極速衝完 6.0 km，挑戰刷新最快秒數！</small>
              </div>
            </button>
            <button type="button" class="hub-art-action-card" data-challenge-type="storm_gauntlet">
              <img src="assets/campaign/ch3.jpg" alt="暴風盲降連勝挑戰">
              <div>
                <span class="hub-action-pill">🔥 連勝：${meta.streak}（最高 ${meta.bestStreak}）</span>
                <strong>🌪️ 暴風盲降連勝挑戰</strong>
                <small>737 MAX 頂著雷雨風切突破 5.2 km 或落地，每多 1 連勝獎金 +25%！</small>
              </div>
            </button>
            <button type="button" class="hub-art-action-card" data-challenge-type="mystery">
              <img src="assets/campaign/ch7.jpg" alt="隨機盲盒特勤">
              <div>
                <span class="hub-action-pill">🎲 1.5× 驚喜獎金</span>
                <strong>🎲 隨機盲盒特勤派遣</strong>
                <small>每次點擊隨機抽出機型、全台航線、天氣與時刻，每次都是新任務！</small>
              </div>
            </button>
          </div>
        </div>`;
      return;
    }

    if (tab === 'tactical') {
      const cards = TACTICAL_CARDS.map(c => `
        <button type="button" class="hub-art-action-card" data-hub-quick="${c.quick}">
          ${c.image ? `<img src="${c.image}" alt="${c.title}">` : ''}
          <div>
            <span class="hub-action-pill">${c.tag}</span>
            <strong>${c.title}</strong>
            <small>${c.desc}</small>
          </div>
        </button>`).join('');
      stage.innerHTML = `
        <div class="hub-section-panel">
          <div class="hub-section-head">
            <div><h2>🎯 戰術特勤與高難度訓練</h2><p>點選任一特勤情境即刻載入機位與實戰設定起飛</p></div>
          </div>
          <div class="hub-art-cards-grid">${cards}</div>
        </div>`;
      return;
    }

    if (tab === 'freeflight') {
      const worldQuickHubs = [
        { dep: 'KSFO', dst: 'KLAX', ac: 'fa18c', start: 'air', weather: 'clouds', time: '14:00', quick: 'goldenGatePass', label: '🌉 舊金山金門大橋 F/A-18' },
        { dep: 'RCSS', dst: 'RCTP', ac: 'a223', start: 'runway', weather: '0', time: '13:00', label: '🇹🇼 台北松山 101' },
        { dep: 'RJTT', dst: 'RJAA', ac: 'a223', start: 'runway', weather: 'clouds', time: '06:30', label: '🇯🇵 東京羽田晴空塔' },
        { dep: 'LFPG', dst: 'EGLL', ac: 'a320neo', start: 'runway', weather: 'clouds', time: '15:00', label: '🏰 巴黎艾菲爾鐵塔' },
        { dep: 'OMDB', dst: 'OTHH', ac: 'sa380', start: 'runway', weather: '0', time: '17:30', label: '🏜 杜拜哈里發塔' },
        { dep: 'KJFK', dst: 'CYYZ', ac: 'b773', start: 'runway', weather: 'clouds', time: '16:30', label: '🗽 紐約曼哈頓' },
        { dep: 'EGLL', dst: 'EDDF', ac: 'b773', start: 'runway', weather: 'clouds', time: '14:00', label: '🏰 倫敦碎片大廈' },
        { dep: 'VHHH', dst: 'RCKH', ac: 'b38m', start: 'runway', weather: 'clouds', time: '18:30', label: '🇭🇰 香港維多利亞港' },
        { dep: 'WSSS', dst: 'RPLL', ac: 'a223', start: 'runway', weather: '0', time: '19:30', label: '🇸🇬 新加坡濱海灣' },
        { dep: 'YSSY', dst: 'NZAA', ac: 'b789', start: 'runway', weather: '0', time: '14:00', label: '🦘 雪梨歌劇院' },
        { dep: 'LSZH', dst: 'LIRF', ac: 'a223', start: 'runway', weather: 'clouds', time: '11:00', label: '🏔 阿爾卑斯蘇黎世' },
        { dep: 'RKSI', dst: 'RCTP', ac: 'sf748', start: 'runway', weather: '0', time: '15:00', label: '🇰🇷 首爾樂天世界塔' }
      ].map(h => `<button type="button" class="mp-chip ff-scenic-chip" data-world-hub="${h.dep}" data-world-dst="${h.dst}" data-world-ac="${h.ac}"${h.quick ? ` data-ff-quick="${h.quick}"` : ''}>${h.label}</button>`).join('');
      const apList = typeof allAirports !== 'undefined' ? allAirports : [];
      const apRegions = typeof AIRPORT_REGIONS !== 'undefined' ? AIRPORT_REGIONS : [{ id: 'all', label: '🌏 全球機場' }];
      const buildGroupedAirportOptions = (defaultCode) => {
        const curCode = document.getElementById(defaultCode)?.value || (defaultCode === 'departure' ? 'RCSS' : 'RCYU');
        if (!apList.length) return cloneOptionsHtml(defaultCode);
        return apRegions.filter(r => r.id !== 'all').map(rg => {
          const items = apList.filter(a => (a.region || 'tw') === rg.id);
          if (!items.length) return '';
          return `<optgroup label="${rg.label} (${items.length})">${items.map(a => `<option value="${a.code}"${a.code === curCode ? ' selected' : ''}>${a.code} ${a.name} · RWY ${a.designator}</option>`).join('')}</optgroup>`;
        }).join('');
      };
      const primaryOptGroups = ['tw_fleet','airliner_wide','airliner_narrow','cargo','fighter_stealth','fighter_multi','business','prop','trainer','helicopter'];
      const acOptHtml = primaryOptGroups.filter(k => fleetCategories[k]).map(key => {
        const list = fleet.filter(p => fleetMatches(p, key));
        if (!list.length) return '';
        return `<optgroup label="${fleetCategories[key]} (${list.length})">${list.map(p => `<option value="${p.id}" ${aircraftUnlocked(p) ? '' : 'disabled'}>${p.name}${aircraftUnlocked(p) ? '' : ' 🔒'}</option>`).join('')}</optgroup>`;
      }).join('');
      const ffCatTabs = [
        ['all', '🌟 全部'], ['tw_fleet', '🇹🇼 台灣'], ['airliner_wide', '✈️ 廣體'], ['airliner_narrow', '🛫 窄體'],
        ['fighter_stealth', '🦅 隱形戰機'], ['fighter_multi', '⚔️ 戰機'], ['cargo', '📦 貨機'], ['helicopter', '🚁 直升機']
      ];
      const curAcId = document.getElementById('aircraft')?.value || 'a223';
      const curStart = document.getElementById('startType')?.value || 'runway';
      const curWeather = document.getElementById('weather')?.value || 'clouds';
      const curTime = document.getElementById('time')?.value || '14:00';
      stage.innerHTML = `
        <div class="hub-section-panel ff-deck-panel">
          <div class="ff-step-card">
            <div class="ff-step-head"><strong>🌍 熱門實景一鍵起飛</strong><small>點選即自動帶入對應機場與機型</small></div>
            <div class="mp-room-chips ff-scroll-row">${worldQuickHubs}</div>
          </div>

          <div class="ff-step-card">
            <div class="ff-step-head"><strong>① 選擇執飛機型</strong><input type="search" id="hubFfAcSearch" class="ff-mini-search" placeholder="🔍 搜 F/A-18、F-16、777、A350…"></div>
            <div class="mp-room-chips ff-scroll-row" id="hubFfCatPills">${ffCatTabs.map(([id, lbl]) => `<button type="button" class="mp-chip${id === 'all' ? ' active' : ''}" data-ff-cat="${id}">${lbl}</button>`).join('')}</div>
            <div class="ff-plane-strip" id="hubFfPlanePills"></div>
            <div class="ff-hidden-sync">
              <select id="hubFfCategory">${Object.entries(fleetCategories).map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select>
              <select id="hubFfAircraft">${acOptHtml}</select>
            </div>
          </div>

          <div class="ff-step-card">
            <div class="ff-step-head"><strong>② 選擇起降機場（全球 62 座）</strong><button type="button" id="hubFfSwapBtn" class="ff-mini-btn">⇄ 互換起降</button></div>
            <div class="mp-room-chips ff-scroll-row" id="hubFfRegionPills">${apRegions.map(r => `<button type="button" class="mp-chip${r.id === 'all' ? ' active' : ''}" data-ff-region="${r.id}">${r.label}</button>`).join('')}</div>
            <div class="ff-route-pair">
              <label><span>🛫 出發機場</span><select id="hubFfDeparture">${buildGroupedAirportOptions('departure')}</select></label>
              <label><span>🛬 目的機場</span><select id="hubFfDestination">${buildGroupedAirportOptions('destination')}</select></label>
            </div>
            <select id="hubFfRegion" hidden>${apRegions.map(r => `<option value="${r.id}">${r.label}</option>`).join('')}</select>
          </div>

          <div class="ff-step-card">
            <div class="ff-step-head"><strong>③ 起飛狀態 & 天氣時段</strong></div>
            <div class="ff-preset-bars">
              <div class="ff-pill-group" id="hubFfStartPills">
                <button type="button" class="mp-chip${curStart === 'runway' ? ' active' : ''}" data-ff-start="runway">🛫 跑道起飛</button>
                <button type="button" class="mp-chip${curStart === 'air' ? ' active' : ''}" data-ff-start="air">☁ 空中直飛</button>
                <button type="button" class="mp-chip${curStart === 'cold' ? ' active' : ''}" data-ff-start="cold">🔋 冷艙啟動</button>
              </div>
              <div class="ff-pill-group" id="hubFfWeatherPills">
                <button type="button" class="mp-chip${curWeather === '0' ? ' active' : ''}" data-ff-wx="0" data-ff-tm="13:00">☀ 晴朗午後</button>
                <button type="button" class="mp-chip${curWeather === 'clouds' ? ' active' : ''}" data-ff-wx="clouds" data-ff-tm="14:30">⛅ 蓬鬆白雲</button>
                <button type="button" class="mp-chip" data-ff-wx="clouds" data-ff-tm="17:45">🌅 黃金夕陽</button>
                <button type="button" class="mp-chip" data-ff-wx="0" data-ff-tm="21:30">🌃 城市夜景</button>
                <button type="button" class="mp-chip${curWeather === 'storm' ? ' active' : ''}" data-ff-wx="storm" data-ff-tm="17:15">⚡ 動態雷暴</button>
              </div>
            </div>
            <div class="ff-hidden-sync">
              <select id="hubFfStartType">${cloneOptionsHtml('startType')}</select>
              <select id="hubFfWeather">${cloneOptionsHtml('weather')}</select>
              <input type="time" id="hubFfTime" value="${curTime}">
            </div>
          </div>

          <div class="ff-launch-bar">
            <p id="hubSpeedSummary" aria-live="polite"></p>
            <div class="actions">
              <button type="button" id="hubFreeFlyBtn" class="campaign-launch-btn">✈ 立即起飛 →</button>
              <button type="button" id="hubOpenHangarBtn" class="hub-back-btn">🏛️ 3D 機庫賞機</button>
              <button type="button" id="hubOpenAdvancedPlanBtn" class="hub-back-btn">📋 進階航點／載客</button>
            </div>
          </div>
        </div>`;

      const acSel = document.getElementById('hubFfAircraft');
      if (acSel && [...acSel.options].some(o => o.value === curAcId && !o.disabled)) acSel.value = curAcId;
      const stSel = document.getElementById('hubFfStartType');
      if (stSel) stSel.value = curStart;
      const wxSel = document.getElementById('hubFfWeather');
      if (wxSel) wxSel.value = curWeather;

      const renderFfPlanePills = (cat = 'all', q = '') => {
        const box = document.getElementById('hubFfPlanePills');
        if (!box) return;
        const ql = q.trim().toLowerCase();
        const matches = fleet.filter(p => fleetMatches(p, cat) && (!ql || p.name.toLowerCase().includes(ql) || p.id.toLowerCase().includes(ql)));
        const selId = acSel?.value || curAcId;
        box.innerHTML = matches.slice(0, 32).map(p => {
          const ok = aircraftUnlocked(p);
          return `<button type="button" class="mp-chip ff-plane-pill${p.id === selId ? ' active' : ''}" data-ff-plane="${p.id}"${ok ? '' : ' disabled'}>${p.name.split(' · ')[0]}${ok ? '' : ' 🔒'}</button>`;
        }).join('') || '<small class="muted">找不到符合機型</small>';
      };
      renderFfPlanePills('all', '');

      stage.addEventListener('click', ev => {
        const qk = ev.target.closest('[data-ff-quick]');
        if (qk && qk.dataset.ffQuick === 'goldenGatePass') {
          const btn = document.querySelector('[data-quick="goldenGatePass"]');
          if (btn) { closeHub(); btn.click(); return; }
        }
        const catBtn = ev.target.closest('[data-ff-cat]');
        if (catBtn) {
          const cid = catBtn.dataset.ffCat;
          document.querySelectorAll('#hubFfCatPills .mp-chip').forEach(b => b.classList.toggle('active', b === catBtn));
          const cSel = document.getElementById('hubFfCategory');
          if (cSel) { cSel.value = cid; cSel.dispatchEvent(new Event('change', { bubbles: true })); }
          renderFfPlanePills(cid, document.getElementById('hubFfAcSearch')?.value || '');
          return;
        }
        const plBtn = ev.target.closest('[data-ff-plane]');
        if (plBtn && acSel) {
          acSel.value = plBtn.dataset.ffPlane;
          acSel.dispatchEvent(new Event('change', { bubbles: true }));
          document.querySelectorAll('#hubFfPlanePills .mp-chip').forEach(b => b.classList.toggle('active', b === plBtn));
          document.getElementById('hubFreeFlyBtn').disabled = false;
          return;
        }
        const rgBtn = ev.target.closest('[data-ff-region]');
        if (rgBtn) {
          document.querySelectorAll('#hubFfRegionPills .mp-chip').forEach(b => b.classList.toggle('active', b === rgBtn));
          const rSel = document.getElementById('hubFfRegion');
          if (rSel) { rSel.value = rgBtn.dataset.ffRegion; rSel.dispatchEvent(new Event('change', { bubbles: true })); }
          return;
        }
        if (ev.target.closest('#hubFfSwapBtn')) {
          const d1 = document.getElementById('hubFfDeparture'), d2 = document.getElementById('hubFfDestination');
          if (d1 && d2) { const tmp = d1.value; d1.value = d2.value; d2.value = tmp; }
          return;
        }
        const stBtn = ev.target.closest('[data-ff-start]');
        if (stBtn && stSel) {
          stSel.value = stBtn.dataset.ffStart;
          document.querySelectorAll('#hubFfStartPills .mp-chip').forEach(b => b.classList.toggle('active', b === stBtn));
          return;
        }
        const wxBtn = ev.target.closest('[data-ff-wx]');
        if (wxBtn) {
          if (wxSel) wxSel.value = wxBtn.dataset.ffWx;
          const tmEl = document.getElementById('hubFfTime');
          if (tmEl && wxBtn.dataset.ffTm) tmEl.value = wxBtn.dataset.ffTm;
          document.querySelectorAll('#hubFfWeatherPills .mp-chip').forEach(b => b.classList.toggle('active', b === wxBtn));
        }
      });
      document.getElementById('hubFfAcSearch')?.addEventListener('input', e => {
        const activeCat = document.querySelector('#hubFfCatPills .mp-chip.active')?.dataset.ffCat || 'all';
        renderFfPlanePills(activeCat, e.target.value || '');
      });
      globalScope.skyLauncher?.enhance?.(stage);
      return;
    }

    if (tab === 'scenery') {
      const cards = SCENERY_CARDS.map(c => `
        <button type="button" class="hub-art-action-card" data-hub-inspect="${c.inspect}">
          ${c.image ? `<img src="${c.image}" alt="${c.title}">` : ''}
          <div>
            <span class="hub-action-pill">${c.tag}</span>
            <strong>${c.title}</strong>
            <small>${c.desc}</small>
          </div>
        </button>`).join('');
      const medalsHtml = MEDALS.map(m => {
        const unlocked = meta.medals.includes(m.id);
        return `<div class="medal-badge${unlocked ? ' unlocked' : ''}" title="${m.desc}"><span>${m.icon}</span><div><strong>${m.name}</strong><small>${unlocked ? '已獲得' : m.desc}</small></div></div>`;
      }).join('');
      const logHtml = document.getElementById('log')?.innerHTML || '<p class="muted">尚無飛行紀錄</p>';
      stage.innerHTML = `
        <div class="hub-section-panel">
          <div class="hub-section-head">
            <div><h2>🗺️ 全台高精細地景巡覽與勳章牆</h2><p>一鍵前往信義 101 摩天樓群、桃園松山機場，並查看已收集的航空成就勳章</p></div>
          </div>
          <div class="hub-art-cards-grid">${cards}</div>
          <div class="medals-panel">
            <strong style="font-size:13px;color:#ffd976">🏅 航空成就勳章（${meta.medals.length}/${MEDALS.length}）</strong>
            <div class="medals-grid">${medalsHtml}</div>
          </div>
          <div style="background:rgba(9,23,36,0.85);border:1px solid rgba(140,200,235,0.22);border-radius:14px;padding:12px 16px;max-height:150px;overflow:auto;">
            <strong style="font-size:13px;color:#ffd976">近期飛行日誌</strong>
            <div style="margin-top:6px;font-size:12px;color:#cde4f2">${logHtml}</div>
          </div>
        </div>`;
      return;
    }

    if (tab === 'settings') {
      const hasRt = Boolean(document.getElementById('rtLighting'));
      stage.innerHTML = `
        <div class="hub-section-panel">
          <div class="hub-section-head">
            <div><h2>⚙ 遊戲設定 · 畫質與操控</h2><p>所有設定會即時生效並自動儲存在目前瀏覽器，電腦版與手機版皆可調整</p></div>
          </div>
          <div class="hub-settings-grid">
            <div class="hub-panel-card">
              <h3>🎨 畫面品質與裝置模式</h3>
              <div class="hub-settings-list">
                <label>渲染畫質（建議「均衡」或「高」）<select id="hubSetQuality">${cloneOptionsHtml('quality')}</select></label>
                <label>操作介面模式<select id="hubSetDevice">${cloneOptionsHtml('deviceMode')}</select></label>
                ${hasRt ? '<label class="hub-check-row"><input type="checkbox" id="hubSetRt"> <span>啟用光追光影與體積光效果</span></label>' : ''}
                <label>主音量 <b id="hubSetVolumeVal">85%</b><input type="range" id="hubSetVolume" min="0" max="100" step="1"></label>
              </div>
            </div>
            <div class="hub-panel-card">
              <h3>🕹️ 飛行操控與靈敏度</h3>
              <div class="hub-settings-list">
                <label>操控靈敏度 <b id="hubSetSensVal">55%</b><input type="range" id="hubSetSens" min="0.2" max="1" step="0.05"></label>
                <label>搖桿／手把死區 <b id="hubSetDeadVal">12%</b><input type="range" id="hubSetDeadzone" min="0" max="0.35" step="0.01"></label>
                <label class="hub-check-row"><input type="checkbox" id="hubSetInvert"> <span>反轉上下／俯仰軸向</span></label>
                <label class="hub-check-row"><input type="checkbox" id="hubSetKeepBank"> <span>放開操控後維持目前傾斜角</span></label>
                <label class="hub-check-row"><input type="checkbox" id="hubSetMouse"> <span>電腦版按住畫面拖曳操控</span></label>
              </div>
              <div class="actions" style="margin-top:12px">
                <button type="button" id="hubResetControlsBtn" class="hub-back-btn">↺ 恢復平順預設值</button>
              </div>
            </div>
            <div class="hub-panel-card" style="grid-column:1 / -1">
              <h3>💾 瀏覽器存檔備份與還原</h3>
              <p class="muted" style="font-size:12px;margin:0 0 10px">目前生涯資金、改裝等級、劇情星數與勳章皆安全儲存在本機瀏覽器 <code>localStorage</code>。更換裝置或清除瀏覽紀錄前，可先匯出 JSON 備份檔。</p>
              <div class="actions" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
                <button type="button" id="hubExportSaveBtn" class="hub-back-btn">⬇ 匯出 JSON 存檔</button>
                <label class="hub-back-btn" style="cursor:pointer;display:inline-flex;align-items:center;gap:6px">⬆ 匯入還原存檔<input type="file" id="hubImportSaveInput" accept="application/json,.json" hidden></label>
                <span id="hubSaveFeedback" style="font-size:12px;color:#8be9b5"></span>
              </div>
            </div>
          </div>
        </div>`;
      bindSettingsControls();
    }
  }

  function updateHubSpeed(){
    const select=document.getElementById('hubFfAircraft'), label=document.getElementById('hubSpeedSummary');
    if(!select||!label||typeof fleet==='undefined')return;
    const profile=fleet.find(p=>p.id===select.value);
    if(label&&profile)label.textContent=`巡航參考 ${aircraftCruiseKmh(profile)} km/h · 高速遊戲目標 ${aircraftFastKmh(profile)} km/h`;
  }
  document.addEventListener('change',event=>{
    if(['hubFfAircraft','hubFfCategory'].includes(event.target.id))queueMicrotask(updateHubSpeed);
  });
  function openHub(tab = activeTab) {
    if (document.body.classList.contains('flight-ui')) return;
    onlineFlightRequested = false;
    ensureDOM();
    syncHubTop();
    globalScope.__skyboundSyncWallet?.();
    const hub = document.getElementById('titleHub');
    if (hub) hub.hidden = false;
    document.body.classList.add('title-hub-open');
    renderStage(tab);
    updateHubSpeed();
  }

  function closeHub() {
    clearTimeout(hubOpenTimer);
    hubOpenTimer = null;
    globalScope.SkyboundMapEntry?.unmount?.();
    const hub = document.getElementById('titleHub');
    if (hub) hub.hidden = true;
    const plan = document.getElementById('plan');
    if (plan && !document.body.classList.contains('flight-ui')) plan.hidden = false;
    document.body.classList.remove('title-hub-open', 'map-entry-mode', 'map-drawer-open');
  }

  function hideFlightStoryOverlays() {
    const o = document.getElementById('storyObjectiveHud');
    const r = document.getElementById('storyRadioBar');
    const d = document.getElementById('storyDebrief');
    if (o) o.hidden = true;
    if (r) r.hidden = true;
    if (d) d.hidden = true;
    if (typeof globalScope !== 'undefined') globalScope.__skyboundActiveMissionGates = [];
    if (radioHideTimer) { clearTimeout(radioHideTimer); radioHideTimer = null; }
  }

  function showRadio(speaker, text, durationMs = 7000) {
    const bar = document.getElementById('storyRadioBar');
    const sp = document.getElementById('storyRadioSpeaker');
    const tx = document.getElementById('storyRadioText');
    if (!bar || !sp || !tx) return;
    sp.textContent = speaker;
    tx.textContent = text;
    bar.hidden = false;
    if (globalScope.MissionCinematics && typeof globalScope.MissionCinematics.enhanceRadioBar === 'function') {
      try { globalScope.MissionCinematics.enhanceRadioBar(bar, speaker, text); } catch (_) {}
    }
    if (radioHideTimer) clearTimeout(radioHideTimer);
    radioHideTimer = setTimeout(() => { bar.hidden = true; }, durationMs);
  }

  function settleWinRewards(ch, st) {
    const lockedBefore=fleet.filter(p=>!aircraftUnlocked(p));
    const meta = loadCareerMeta();
    const evalRes = evaluateMissionStars(ch, st);
    const newlyUnlocked = [];
    let moneyEarned = ch.rewardMoney || 6000;
    let xpEarned = ch.rewardXp || 200;

    const bonusObj = getBonusObjective(ch);
    const bonusDone = Boolean(bonusObj && bonusObj.check(st));
    if (bonusObj) {
      evalRes.criteria.push({
        ok: bonusDone,
        label: `${bonusObj.label.replace(/^🎖\s*/, '')}`
      });
      if (bonusDone) {
        moneyEarned += bonusObj.rewardMoney || 5000;
        xpEarned += bonusObj.rewardXp || 120;
      }
    }
    if ((st.gatesPassed || 0) > 0) {
      evalRes.criteria.push({
        ok: true,
        label: `通過 ${st.gatesPassed} 座 3D 黃金導航光門（額外領取 +$${(st.gatesPassed * 2000).toLocaleString()}）`
      });
    }

    if (!ch.isChallenge) {
      const prevStars = loadProgress()[ch.id]?.stars || 0;
      if (prevStars === 0) {
        moneyEarned = Math.round(moneyEarned * 1.5);
        xpEarned = Math.round(xpEarned * 1.4);
      }
      if(ch.licensedMission){
        const grant=FlightLicensing.award(ch,st,moneyEarned,globalScope.__skyboundFlight);
        if(!grant.ok)return {storageError:grant.message};
        if(grant.already){moneyEarned=0;xpEarned=0;}
        if(grant.license)evalRes.criteria.push({ok:true,label:'已取得 '+grant.license});
      }
      markChapterComplete(ch.id, evalRes.stars);
      if (evalRes.stars === 3) grantMedal(meta, 'perfectionist', newlyUnlocked);
      if (ch.isWorld) grantMedal(meta, 'world_conqueror', newlyUnlocked);
      const chapterMedals = { 2: 'skyline_ace', 3: 'storm_breaker', 4: 'carrier_hawk', 5: 'fuel_master', 6: 'sky_guardian' };
      if (chapterMedals[ch.id]) grantMedal(meta, chapterMedals[ch.id], newlyUnlocked);
      const progAfter = loadProgress();
      if (CHAPTERS.every(c => (progAfter[c.id]?.stars || 0) >= 1)) {
        grantMedal(meta, 'campaign_hero', newlyUnlocked);
      }
    } else {
      if (ch.challengeType === 'daily') {
        const today = todayStr();
        if (meta.dailyDoneDate !== today) {
          moneyEarned *= 2;
          xpEarned *= 2;
          meta.dailyDoneDate = today;
          meta.dailyStreak += 1;
        }
        grantMedal(meta, 'daily_pilot', newlyUnlocked);
      } else if (ch.challengeType === 'speedrun') {
        if (!meta.speedRunBestS || st.elapsedS < meta.speedRunBestS) {
          meta.speedRunBestS = Number(st.elapsedS.toFixed(1));
        }
        grantMedal(meta, 'speed_demon', newlyUnlocked);
      } else if (ch.challengeType === 'storm_gauntlet') {
        meta.streak += 1;
        meta.bestStreak = Math.max(meta.bestStreak, meta.streak);
        const mult = 1 + Math.min(2, (meta.streak - 1) * 0.25);
        moneyEarned = Math.round(moneyEarned * mult);
        xpEarned = Math.round(xpEarned * mult);
      } else if (ch.challengeType === 'aerobatic_show') {
        moneyEarned = Math.round(moneyEarned * 1.5);
        xpEarned = Math.round(xpEarned * 1.5);
        grantMedal(meta, 'aerobatic_ace', newlyUnlocked);
      } else if (ch.challengeType === 'world_tour') {
        moneyEarned = Math.round(moneyEarned * 1.8);
        xpEarned = Math.round(xpEarned * 1.6);
        grantMedal(meta, 'world_conqueror', newlyUnlocked);
      } else if (ch.challengeType === 'mystery') {
        moneyEarned = Math.round(moneyEarned * 1.5);
        xpEarned = Math.round(xpEarned * 1.5);
      }
    }
    if (st.aerobaticDone) grantMedal(meta, 'aerobatic_ace', newlyUnlocked);

    const oldRank = getRankInfo(meta.xp).current.title;
    meta.xp += xpEarned;
    meta.missionsCompleted += 1;
    grantMedal(meta, 'first_wings', newlyUnlocked);
    saveCareerMeta(meta);
    if(!ch.licensedMission)awardSimMoney(moneyEarned);
    const newRank = getRankInfo(meta.xp).current.title;

    return {
      ...evalRes,
      moneyEarned,
      xpEarned,
      rankUp: newRank !== oldRank ? newRank : null,
      newlyUnlocked,
      unlockedAircraft:lockedBefore.filter(aircraftUnlocked).map(p=>p.name),
      meta
    };
  }

  function showDebrief(ch, won, reason, rewardInfo) {
    const modal = document.getElementById('storyDebrief');
    const img = document.getElementById('storyDebriefImg');
    const title = document.getElementById('storyDebriefTitle');
    const starsEl = document.getElementById('storyDebriefStars');
    const text = document.getElementById('storyDebriefText');
    const breakdownEl = document.getElementById('storyDebriefBreakdown');
    const rewardsEl = document.getElementById('storyDebriefRewards');
    const actions = document.getElementById('storyDebriefActions');
    if (!modal || !img || !title || !text || !actions) return;

    img.src = ch.image;
    title.textContent = won ? `任務完成 · ${ch.code}` : `任務失敗 · ${ch.code}`;
    title.style.color = won ? '#ffd976' : '#ff6b6b';

    if (starsEl) {
      starsEl.innerHTML = won && rewardInfo
        ? '★'.repeat(rewardInfo.stars) + '<span style="opacity:.35">' + '★'.repeat(3 - rewardInfo.stars) + '</span>'
        : '';
    }

    text.textContent = reason || (won ? `成功通過 ${ch.title}！獎勵已匯入機庫帳戶。` : '發生碰撞或迫降失事，請重整態勢再次挑戰本關！');

    if (breakdownEl) {
      breakdownEl.innerHTML = won && rewardInfo
        ? rewardInfo.criteria.map(c => `<li class="${c.ok ? 'ok' : ''}">${c.ok ? '✓' : '○'} ${c.label}</li>`).join('')
        : '';
    }

    if (rewardsEl) {
      if (won && rewardInfo) {
        let balText = '';
        try {
          const c = JSON.parse(localStorage.getItem(SIM_CAREER_KEY) || '{}');
          if (Number.isFinite(c.money)) balText = `<span class="reward-chip">🏦 帳戶餘額：$${Math.round(c.money).toLocaleString()}</span>`;
        } catch {}
        const medalChips = rewardInfo.newlyUnlocked.map(m => `<span class="reward-chip medal">🏅 新勳章：${m.name}</span>`).join('');
        const rankChip = rewardInfo.rankUp ? `<span class="reward-chip rank">🎖 晉升軍階：${rewardInfo.rankUp}</span>` : '';
        rewardsEl.innerHTML = `
          <span class="reward-chip" style="background:rgba(16,185,129,0.22);border-color:#34d399;color:#a7f3d0;">✅ 獎勵已自動領取入帳</span>
          <span class="reward-chip">💰 +$${rewardInfo.moneyEarned.toLocaleString()}</span>
          <span class="reward-chip">⭐ +${rewardInfo.xpEarned} XP</span>
          ${balText}${rankChip}${medalChips}${(rewardInfo.unlockedAircraft||[]).map(name=>`<span class="reward-chip">✈ 解鎖：${name}</span>`).join('')}`;
      } else {
        rewardsEl.innerHTML = '';
      }
    }

    actions.innerHTML = '';

    const curIdx = ALL_CHAPTERS.findIndex(c => c.id === ch.id);
    const nextChapter = curIdx >= 0 ? ALL_CHAPTERS[curIdx + 1] : null;
    if (won && !ch.isChallenge && nextChapter) {
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'campaign-launch-btn';
      nextBtn.textContent = `🎁 領獎並續飛 ${nextChapter.code} →`;
      nextBtn.onclick = () => {
        modal.hidden = true;
        document.getElementById('menu')?.click();
        setTimeout(() => startChapter(nextChapter.id), 160);
      };
      actions.appendChild(nextBtn);
    }

    const upgBtn = document.createElement('button');
    upgBtn.type = 'button';
    upgBtn.className = 'hub-back-btn';
    upgBtn.textContent = '改裝工坊';
    upgBtn.onclick = () => {
      modal.hidden = true;
      document.getElementById('menu')?.click();
      setTimeout(() => openHub('upgrades'), 120);
    };
    actions.appendChild(upgBtn);

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = won ? 'hub-back-btn' : 'campaign-launch-btn';
    retryBtn.textContent = ch.challengeType === 'mystery' ? '🎲 再抽下一抽盲盒' : '再次挑戰';
    retryBtn.onclick = () => {
      modal.hidden = true;
      document.getElementById('menu')?.click();
      setTimeout(() => ch.isChallenge ? startChallenge(ch.challengeType) : startChapter(ch.id), 160);
    };
    actions.appendChild(retryBtn);

    const hubBtn = document.createElement('button');
    hubBtn.type = 'button';
    hubBtn.className = 'hub-back-btn';
    hubBtn.textContent = ch.isChallenge ? '回到挑戰模式' : '回到主選單';
    hubBtn.onclick = () => {
      modal.hidden = true;
      document.getElementById('menu')?.click();
      setTimeout(() => openHub(ch.isChallenge ? 'challenges' : 'welcome'), 120);
    };
    actions.appendChild(hubBtn);

    modal.hidden = false;
    window.dispatchEvent(new Event('skybound:debrief'));
    const panel = modal.querySelector('.debrief-box');
    if (panel) { panel.scrollTop = 0; panel.focus({preventScroll:true}); }
  }

  let pendingLocalMission=null,pendingLoanerAircraft=null;
  function launchMission(ch) {
    if(!FlightLicensing.access(ch)){openHub('licenses');return;}
    onlineFlightRequested = false;
    closeHub();
    hideFlightStoryOverlays();

    const acSel = document.getElementById('aircraft');
    const depSel = document.getElementById('departure');
    const dstSel = document.getElementById('destination');
    const lesSel = document.getElementById('lesson');
    const stSel = document.getElementById('startType');
    const wSel = document.getElementById('weather');
    const tIn = document.getElementById('time');

    if (wSel && ch.weather != null) wSel.value = ch.weather;
    if (tIn && ch.time) tIn.value = ch.time;
    if (lesSel && ch.lesson) { lesSel.value = ch.lesson; lesSel.dispatchEvent(new Event('change')); }
    if (depSel && ch.departure) depSel.value = ch.departure;
    if (dstSel && ch.destination) dstSel.value = ch.destination;
    if (stSel && ch.startType) stSel.value = ch.startType;
    if (acSel && ch.aircraft) {
      const optExists = [...acSel.options].some(o => o.value === ch.aircraft);
      if (optExists) acSel.value = ch.aircraft;
    }

    const gates = buildMissionSkyGates(ch);
    if (typeof globalScope !== 'undefined') {
      globalScope.__skyboundActiveMissionGates = gates;
    }

    activeMission = {
      ch,
      gates,
      runId:globalScope.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),
      gatesPassed: 0,
      aerobaticDone: false,
      startedAt: performance.now(),
      flownM: 0,
      stableS: 0,
      wasAirborne: false,
      lastFlightElapsed: null,
      lastX: null,
      lastZ: null,
      maxG: 1,
      warnings: 0,
      warnCooldownUntil: 0,
      stageIdx: 0,
      triggeredRadio: new Set(),
      settled: false
    };

    if(ch.contractOnly){activeMission=null;const route=document.getElementById('airlineRoute');if(route)route.value='RCKH';}
    pendingLoanerAircraft=ch.aircraft;
    pendingLocalMission=ch.localCircuit?{departure:ch.departure,gates,assistedLanding:true}:null;
    if (ch.quickPreset) {
      const qBtn = document.querySelector(`#quickFlights [data-quick="${ch.quickPreset}"]`);
      if (qBtn) qBtn.click();
      else document.getElementById('fly')?.click();
    } else {
      document.getElementById('fly')?.click();
    }

    pendingLocalMission=null;pendingLoanerAircraft=null;
    if(ch.contractOnly)return;
    const objHud = document.getElementById('storyObjectiveHud');
    if (objHud) {
      const firstLabel = ch.stages?.[0]?.label || ch.targetText;
      objHud.textContent = `${ch.code} · ${firstLabel}`;
      objHud.hidden = false;
    }
  }

  document.addEventListener('change',event=>{
    if(event.target.id==='hubFfRegion'&&typeof allAirports!=='undefined'){
      const rgVal=event.target.value||'all';
      const depEl=document.getElementById('hubFfDeparture'),dstEl=document.getElementById('hubFfDestination');
      const regs=typeof AIRPORT_REGIONS!=='undefined'?AIRPORT_REGIONS.filter(r=>r.id!=='all'):[{id:'tw',label:'🇹🇼 台灣與離島'}];
      const ordered=rgVal==='all'?regs:[...regs.filter(r=>r.id===rgVal),...regs.filter(r=>r.id!==rgVal)];
      for(const sel of [depEl,dstEl]){
        if(!sel) continue;
        const prev=sel.value;
        sel.replaceChildren();
        for(const rg of ordered){
          const items=allAirports.filter(a=>(a.region||'tw')===rg.id);
          if(!items.length) continue;
          const grp=document.createElement('optgroup');
          grp.label=(rg.id===rgVal?'★ ':'')+rg.label+` (${items.length})`;
          for(const a of items){
            const opt=new Option(`${a.code} ${a.name} · RWY ${a.designator}`,a.code);
            grp.appendChild(opt);
          }
          sel.appendChild(grp);
        }
        if(rgVal!=='all'&&sel===depEl){
          const first=allAirports.find(a=>!a.carrier&&(a.region||'tw')===rgVal);
          if(first){sel.value=first.code;sel.dispatchEvent(new Event('change',{bubbles:true}));}
        }else if(allAirports.some(a=>a.code===prev)){
          sel.value=prev;
        }
      }
      return;
    }
    if(event.target.id!=='hubFfCategory')return;
    const select=document.getElementById('hubFfAircraft'),category=event.target.value;
    const matches=fleet.filter(p=>fleetMatches(p,category));
    select.replaceChildren(...matches.map(p=>{const o=new Option(p.name+(aircraftUnlocked(p)?'':' 🔒'),p.id);o.disabled=!aircraftUnlocked(p);return o;}));
    const available=matches.find(aircraftUnlocked);if(available)select.value=available.id;
    document.getElementById('hubFreeFlyBtn').disabled=!available;
  });
  globalScope.addEventListener?.('skybound:unlock-mission',event=>startChapter(event.detail.chapter));
  globalScope.addEventListener?.('skybound:commerce-change',()=>{refreshCareerUI();if(activeTab==='shop'&&!document.getElementById('titleHub')?.hidden)renderStage('shop');});
  globalScope.addEventListener?.('skybound:trial-aircraft',event=>{
    const plane=fleet.find(p=>p.id===event.detail.id);if(!plane)return;
    if(event.detail.passenger&&plane.role==='passenger')launchMission({aircraft:plane.id,departure:'RCTP',destination:'RCKH',lesson:'airline',startType:'cold',weather:'0',time:'13:00',contractOnly:true});
    else launchMission({...CHAPTERS[5],id:'trial-'+plane.id,code:'試飛',aircraft:plane.id,departure:'RCTP',destination:'RCTP',isChallenge:true,rewardMoney:8000,rewardXp:100,title:plane.name+' 試飛'});
  });

  function startChapter(chapterId) {
    const ch = ALL_CHAPTERS.find(c => c.id === chapterId) || CHAPTERS[0];
    selectedChapterId = ch.id;
    if (globalScope.MissionCinematics && typeof globalScope.MissionCinematics.playIntro === 'function') {
      globalScope.MissionCinematics.playIntro(ch, () => launchMission(ch));
    } else {
      launchMission(ch);
    }
  }

  function startChallenge(type) {
    const ch = buildChallengeMission(type);
    if (globalScope.MissionCinematics && typeof globalScope.MissionCinematics.playIntro === 'function') {
      globalScope.MissionCinematics.playIntro(ch, () => launchMission(ch));
    } else {
      launchMission(ch);
    }
  }

  setInterval(() => {
    const f = globalScope.__skyboundFlight;
    if (f && !f.ended && typeof latLon === 'function') {
      const ll = latLon(f.x, f.z);
      if (Math.hypot((ll.lat - 25.0585) * 111, (ll.lon - 121.5820) * 101) < 0.85 && !localStorage.getItem('skybound.sec.monolith')) {
        localStorage.setItem('skybound.sec.monolith', '1');
        awardSimMoney(35000);
        showRadio('未知訊號 · FORMOSA SANCTUM', '「偵測到南港上空黃金星環共鳴！獲得隱藏探索獎金 +$35,000！」', 7500);
      }
    }
    if (!activeMission) {
      // Free Flight auto-settlement & reward payout when reaching near the destination yellow point!
      if (f && !f.ended && !f.__freeFlightSettled && f.destination && f.departure && f.destination !== f.departure) {
        if (!f.ground) f.__freeAirborneM = (f.__freeAirborneM || 0) + (f.speed || 0) * 0.25;
        const distToDest = Math.hypot((f.x || 0) - f.destination.x, (f.z || 0) - f.destination.z);
        if ((f.__freeAirborneM || 0) > 4500 && distToDest <= 1850) {
          f.__freeFlightSettled = true;
          const freeCh = {
            id: 999,
            isChallenge: true,
            code: `${f.departure.code} → ${f.destination.code}`,
            title: `自由航線抵達：${f.destination.name || f.destination.code}`,
            image: 'assets/campaign/ch1.jpg',
            rewardMoney: 6500,
            rewardXp: 150,
            parTimeS: 600,
            maxSafeG: 4.0
          };
          const freeSt = { flownM: f.__freeAirborneM || 5000, elapsedS: f.elapsed || 90, maxG: f.maxG || 1.2, warnings: 0, gatesPassed: 1, aerobaticDone: false };
          const rewardInfo = settleWinRewards(freeCh, freeSt);
          try { globalScope.__skyboundSyncWallet?.(); } catch {}
          showRadio('陳語彤 · 國際塔台主任', `「歡迎抵達 ${f.destination.name || f.destination.code} 終點黃點空域！航段獎勵 +$${rewardInfo.moneyEarned.toLocaleString()} 已自動入帳！」`, 6500);
          setTimeout(() => showDebrief(freeCh, true, `已順利飛抵目標黃點「${f.destination.name || f.destination.code}」！獎勵已自動領取入帳。`, rewardInfo), 700);
        }
      }
      return;
    }
    if (activeMission.settled) return;
    if (!f) return;
    const now = performance.now();
    const elapsedS = (now - activeMission.startedAt) / 1000;
    if (activeMission.lastX != null) {
      activeMission.flownM += Math.hypot(f.x - activeMission.lastX, f.z - activeMission.lastZ);
    }
    activeMission.lastX = f.x;
    activeMission.lastZ = f.z;
    if (typeof f.g === 'number') activeMission.maxG = Math.max(activeMission.maxG, Math.abs(f.g));
    if (!f.ground && (Math.abs(f.bank || 0) > 2.25 || Math.abs(f.pitch || 0) > 1.15)) {
      if (!activeMission.aerobaticDone) {
        activeMission.aerobaticDone = true;
        showRadio('特技判定 · AEROBATIC BONUS', '「達成 360° 特技姿態機動！已解鎖特技支線加成！」', 4500);
      }
    }

    const ch = activeMission.ch;
    const simTime=Number(f.elapsed)||0;
    const missionDt=activeMission.lastFlightElapsed==null?0:Math.max(0,Math.min(1,simTime-activeMission.lastFlightElapsed));
    activeMission.lastFlightElapsed=simTime;
    if(!f.ground) activeMission.wasAirborne=true;
    const bankAbs=Math.abs(f.bank||0),speedKmh=(f.speed||0)*3.6;
    const skillOk=ch.licensedMission?FlightLicensing.skillOk(ch,f):ch.skill==='turn' ? bankAbs>=.262 && bankAbs<=.873 && Math.abs(f.pitch||0)<.28 :
      bankAbs<.35 && Math.abs(f.pitch||0)<.28 && (ch.skill!=='speed'||speedKmh>=200&&speedKmh<=800);
    if(!f.ground && !f.ended && activeMission.gatesPassed>=3 && skillOk) activeMission.stableS+=missionDt;
    const nearAirport=typeof allAirports!=='undefined' && allAirports.some(a=>a.code===(ch.destination||ch.departure) && Math.abs((f.x-a.x)*Math.cos(a.heading)+(f.z-a.z)*Math.sin(a.heading))<(a.width||45)*.7 && Math.abs((f.x-a.x)*Math.sin(a.heading)-(f.z-a.z)*Math.cos(a.heading))<a.length*.6);

    // Check 3D Sky Gate (Yellow Waypoint) passes with generous proximity radius & vertical capture
    let reachedFinalYellowPoint = false;
    if (Array.isArray(activeMission.gates) && activeMission.gates.length > 0 && !f.ground) {
      for (const gate of activeMission.gates) {
        if (gate.passed) continue;
        const captureR = Math.max(1550, (gate.radius || 950) * 1.45);
        const dHoriz = Math.hypot(f.x - gate.x, f.z - gate.z);
        if (dHoriz <= captureR && Math.abs((f.y || 0) - (gate.y || 0)) <= 1200) {
          gate.passed = true;
          activeMission.gatesPassed = (activeMission.gatesPassed || 0) + 1;
          awardSimMoney(2000);
          try { globalScope.__skyboundSyncWallet?.(); } catch {}
          showRadio('導航黃點 · SKY GATE', `「抵達 ${gate.name}！精準導航賞金 +$2,000 已入帳！」`, 4200);
        }
        break; // Only the next gate is active.
      }
      const lastGate = activeMission.gates[activeMission.gates.length - 1];
      const dToFinalGate = Math.hypot(f.x - lastGate.x, f.z - lastGate.z);
      const allGatesCleared = activeMission.gates.every(g => g.passed);
      if (allGatesCleared || (activeMission.wasAirborne && activeMission.flownM >= 1400 && dToFinalGate <= 1650)) {
        // Mark any remaining gates as reached once player arrives at the final yellow waypoint!
        activeMission.gates.forEach(g => { g.passed = true; });
        activeMission.gatesPassed = Math.max(activeMission.gatesPassed || 0, activeMission.gates.length);
        reachedFinalYellowPoint = true;
      }
    }
    // Also detect arriving near the destination airport yellow marker (when destination != departure)
    if (!reachedFinalYellowPoint && !ch.licensedMission && activeMission.wasAirborne && activeMission.flownM >= 2200 && ch.destination && ch.destination !== ch.departure && typeof allAirports !== 'undefined') {
      const dstAp = allAirports.find(a => a.code === ch.destination);
      if (dstAp && Math.hypot(f.x - dstAp.x, f.z - dstAp.z) <= 1850) {
        reachedFinalYellowPoint = true;
      }
    }

    for (let i = 0; i < (ch.radio?.length || 0); i++) {
      const line = ch.radio[i];
      if (!activeMission.triggeredRadio.has(i) && elapsedS >= line.delay) {
        activeMission.triggeredRadio.add(i);
        showRadio(line.speaker, line.text);
      }
    }

    if (ch.challengeType === 'speedrun' && !f.ground && f.y > 855 && now > activeMission.warnCooldownUntil) {
      activeMission.warnings += 1;
      activeMission.warnCooldownUntil = now + 4000;
      showRadio('競速警報 · ALT LIMIT', '「高度超過 2,800 ft 上限！請壓低機鼻回到低空衝刺區！」', 4000);
    }

    const st = {
      runId:activeMission.runId,
      stableS:activeMission.stableS,
      wasAirborne:activeMission.wasAirborne,
      nearAirport,
      flownM: activeMission.flownM,
      elapsedS,
      maxG: activeMission.maxG,
      warnings: activeMission.warnings,
      gatesPassed: activeMission.gatesPassed || 0,
      aerobaticDone: Boolean(activeMission.aerobaticDone)
    };

    const stages = ch.stages || [];
    if (activeMission.stageIdx < stages.length && stages[activeMission.stageIdx].check(f, st)) {
      const completedStage = stages[activeMission.stageIdx];
      activeMission.stageIdx += 1;
      if (completedStage.radio) {
        showRadio(completedStage.radio.speaker, completedStage.radio.text, 6500);
      }
    }

    const objHud = document.getElementById('storyObjectiveHud');
    if (objHud && ch.objectiveDistM) {
      const pct = Math.min(100, Math.round((activeMission.flownM / ch.objectiveDistM) * 100));
      const altM = Math.max(0, Math.round(f.y || 0));
      const altFt = Math.max(0, Math.round(altM * 3.28084));
      const distKm = (activeMission.flownM / 1000).toFixed(1);
      const targetKm = (ch.objectiveDistM / 1000).toFixed(1);
      const iasKt = Math.max(0, Math.round((f.speed || 0) * 1.94384));
      const touchHudEl = document.getElementById('touchFlight');
      const touchStyleVisible = Boolean(touchHudEl && !touchHudEl.hidden && (typeof globalScope.getComputedStyle !== 'function' || globalScope.getComputedStyle(touchHudEl).display !== 'none'));
      const isTouchMode = document.body.classList.contains('touch-device') || touchStyleVisible;
      const curStage = stages[Math.min(activeMission.stageIdx, Math.max(0, stages.length - 1))];
      const stagePrefix = curStage ? curStage.label : ch.title;
      const nextGate = Array.isArray(activeMission.gates) ? activeMission.gates.find(g => !g.passed) : null;
      const gateHint = nextGate ? ` · ◎ ${(Math.hypot(nextGate.x - f.x, nextGate.z - f.z) / 1000).toFixed(1)}km` : '';
      if (f.ground && activeMission.stageIdx === 0 && ch.startType !== 'carrier') {
        const rotateKt=f.aircraft?.rotation||55;
        const speedKmh=Math.round(iasKt*1.852),rotateKmh=Math.round(rotateKt*1.852);
        const pitchInverted=document.getElementById('invert')?.checked!==false;
        const pitchUpKey=pitchInverted?'↓':'↑';
        const pitchUpTouch=pitchInverted?'向下拉':'向上推';
        const takeoffTip = iasKt < rotateKt
          ? (isTouchMode ? `請向上拖曳右側「油門滑桿」加速 (${speedKmh}/${rotateKmh} km/h)` : `按住 [W] 推滿油門加速 (${speedKmh}/${rotateKmh} km/h)`)
          : (isTouchMode ? `已達 ${speedKmh} km/h！${pitchUpTouch}左側「飛行搖桿」抬頭離地` : `已達 ${speedKmh} km/h！按 [${pitchUpKey}] 抬頭離地`);
        objHud.textContent = `${ch.code} · 🛫 ${takeoffTip} · (${altFt} ft / ${altM}m)`;
      } else {
        objHud.textContent = `${ch.code} · ${stagePrefix} · ${st.gatesPassed}/${requiredGates(ch)} 航點${gateHint}${st.gatesPassed>=3&&(!ch.finishLanding||ch.licensedMission) ? " · 穩定 "+Math.floor(st.stableS)+"/"+ch.skillDuration+" 秒" : ""}`;
      }
    }

    if (f.ended && !activeMission.settled) {
      activeMission.settled = true;
      if (ch.challengeType === 'storm_gauntlet') {
        const meta = loadCareerMeta();
        meta.streak = 0;
        saveCareerMeta(meta);
      }
      const reason = f.crashedBuilding
        ? '飛機直接撞上都會高樓建築物引發猛烈爆炸！請拉高巡航高度並謹慎操控航線。'
        : '落地或迫降速度過重造成失事墜毀，請重新調整下滑角再次起飛。';
      setTimeout(() => {
        if (activeMission?.ch === ch) showDebrief(ch, false, reason, null);
      }, 4200);
      return;
    }

    const qualificationFailure=ch.licensedMission?FlightLicensing.failure(ch,f,st):null;
    if(qualificationFailure&&!activeMission.settled){activeMission.settled=true;showDebrief(ch,false,qualificationFailure,null);return;}

    const allStagesDone = stages.length > 0 ? activeMission.stageIdx >= stages.length : true;
    const autoCompleteAtYellow = reachedFinalYellowPoint && !ch.licensedMission && !f.ended;
    if (autoCompleteAtYellow) {
      activeMission.stageIdx = stages.length;
    }
    if ((autoCompleteAtYellow || (allStagesDone && ch.winCondition(f, st) && st.gatesPassed >= requiredGates(ch))) && !activeMission.settled) {
      activeMission.settled = true;
      const rewardInfo = settleWinRewards(ch, st);
      if(rewardInfo.storageError){activeMission.settled=false;if(objHud)objHud.textContent=rewardInfo.storageError;return;}
      try { globalScope.__skyboundSyncWallet?.(); } catch {}
      if (objHud) objHud.textContent = `✓ ${ch.code} 已抵達終點黃點！任務達成 (${'★'.repeat(rewardInfo.stars)}) · 獎勵 +$${rewardInfo.moneyEarned.toLocaleString()}`;
      showRadio('林嵐少校 · 戰情指揮官', `「抵達目標黃點！${ch.code}『${ch.title}』獲得 ${rewardInfo.stars}★，賞金 +$${rewardInfo.moneyEarned.toLocaleString()} 與 +${rewardInfo.xpEarned} XP 已自動入帳！」`, 6500);
      setTimeout(() => {
        if (activeMission?.ch === ch) showDebrief(ch, true, null, rewardInfo);
      }, 900);
    }
  }, 250);

  if (typeof globalScope.addEventListener === 'function') {
    globalScope.addEventListener('resize', syncHubTop);
    globalScope.visualViewport?.addEventListener('resize', syncHubTop);
    if(typeof ResizeObserver!=='undefined'&&document.querySelector('header'))new ResizeObserver(syncHubTop).observe(document.querySelector('header'));
    globalScope.addEventListener('orientationchange', () => setTimeout(syncHubTop, 120));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => openHub('welcome'));
  } else {
    openHub('welcome');
  }

  globalScope.SkyboundCampaign = {
    chapters: CHAPTERS,
    worldChapters: WORLD_CHAPTERS,
    shortChapters: SHORT_CHAPTERS,
    globalChapters: GLOBAL_CHAPTERS,
    licenseChapters:LICENSE_CHAPTERS,
    getPendingLocalMission:()=>pendingLocalMission,
    getPendingLoanerAircraft:()=>pendingLoanerAircraft,
    buildMissionSkyGates,
    allChapters: ALL_CHAPTERS,
    medals: MEDALS,
    upgrades: UPGRADE_TRACKS,
    getUpgrades: loadUpgrades,
    getUpgradeModifiers,
    openHub,
    closeHub,
    selectTab: renderStage,
    startChapter,
    startChallenge,
    showRadio,
    refreshCareerUI,
    isOnlineFlight: () => Boolean(onlineFlightRequested),
    getProgress: loadProgress,
    getCareerStats: loadCareerMeta
  };
})(typeof window !== 'undefined' ? window : globalThis);
