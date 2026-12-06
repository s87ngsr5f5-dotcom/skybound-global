(function (root, factory) {
  'use strict';
  if (typeof module !== 'undefined' && module.exports) {
    const api = factory(root);
    module.exports = api;
    if (root) root.SkyboundAircraftRegistry = api;
  } else if (root) {
    root.SkyboundAircraftRegistry = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function (root) {
  'use strict';

  const REGISTRY_VERSION = '1.0.0';
  const BENCHMARK_CIVIL_IDS = Object.freeze(['c172s', 'a223']);
  const DEFAULT_AXES = '+X 右翼, +Y 向上, -Z 機首向前';
  const DEFAULT_UNIT = 'meters';
  const APPROXIMATE_MODEL_NOTE = '近似程序／共用座艙模型，非逐機原廠復刻';

  const DEFAULT_TEXTURE_GRADES = Object.freeze({
    baseColor: 'sRGB',
    emissive: 'sRGB',
    normalRoughnessMetalness: 'Linear'
  });

  const DEFAULT_CIVIL_MODES = Object.freeze([
    '自由飛行',
    '六階訓練',
    '民航巡航',
    '3D 機庫'
  ]);

  const DEFAULT_ANIMATIONS = Object.freeze([
    'flaps',
    'rudder',
    'elevator',
    'ailerons',
    'mainWheelsSpin',
    'noseWheelSteer',
    'landingGear'
  ]);

  const DEFAULT_LOD_TIERS = Object.freeze([
    'near_hangar',
    'external_chase',
    'far_airborne'
  ]);

  // Spec §4 Physical Material Separation Presets (never uniform plastic or raw mirror)
  const MATERIAL_PRESETS = Object.freeze({
    rubber: Object.freeze({
      id: 'rubber',
      label: '航空輪胎消光橡膠',
      roughness: 0.88,
      metalness: 0.03,
      color: 0x191d22,
      envMapIntensity: 0.42
    }),
    leading_edge_alloy: Object.freeze({
      id: 'leading_edge_alloy',
      label: '機翼／短艙前緣防冰航太合金',
      roughness: 0.24,
      metalness: 0.78,
      color: 0xc5d0d9,
      envMapIntensity: 1.15
    }),
    airliner_paint: Object.freeze({
      id: 'airliner_paint',
      label: '民航複合材／鋁合金蒙皮烤漆',
      roughness: 0.34,
      metalness: 0.14,
      clearcoat: 0.28,
      clearcoatRoughness: 0.24,
      seamBumpScale: 0.011,
      color: 0xf2f5f8,
      envMapIntensity: 0.92
    }),
    cockpit_glass: Object.freeze({
      id: 'cockpit_glass',
      label: '座艙／客艙防眩光學玻璃',
      roughness: 0.09,
      metalness: 0.12,
      opacity: 0.38,
      transparent: true,
      depthWrite: false,
      color: 0x162a38,
      envMapIntensity: 1.05
    })
  });

  // Full Showcase Registry Entries for Primary Benchmark Civil Aircraft + Reference Fleet
  const CURATED_AIRCRAFT_METADATA = Object.freeze({
    c172s: {
      registryVersion: REGISTRY_VERSION,
      assetId: 'skybound.aircraft.c172s.v1',
      aircraftId: 'c172s',
      displayName: 'SB-172 / Cessna 172S 輕型民航高翼教練機',
      categoryLabel: '輕型民航高翼教練機（主基準精修機型）',
      isApproximate: false,
      approximationNote: '主基準精修民航模型（獨立控制面、地面切齊三點起落架與 3D 基礎儀表座艙）',
      axes: DEFAULT_AXES,
      unit: DEFAULT_UNIT,
      source: 'Skybound Civil Airframe Builder + models/aircraft/c172s.glb (FlightGear / Skytrails C172P 衍生幾何與自研精修組件)',
      license: 'GPL-2.0-only (外部參考幾何) / MIT (模擬器精修組件與座艙程式碼)',
      cockpitType: '3D 基礎儀表座艙',
      supportedModes: [...DEFAULT_CIVIL_MODES],
      textureGrades: { ...DEFAULT_TEXTURE_GRADES },
      collisionProxy: {
        type: 'capsule_fuselage_plus_fixed_tricycle_gear',
        lengthM: 8.28,
        wingspanM: 11.00,
        fuselageRadiusM: 0.66,
        gearHeightM: 1.38,
        minYFlushM: -1.38
      },
      animations: [...DEFAULT_ANIMATIONS],
      lodTiers: [...DEFAULT_LOD_TIERS],
      budget: {
        maxTrianglesNear: 18500,
        maxDrawCallsNear: 28,
        vramEstimateMB: 6.4,
        residentInMenu: false
      },
      coverage: {
        exteriorCloseUp: '已完成',
        cockpitReadouts: '保留空速／高度／航向即時儀表'
      }
    },
    a223: {
      registryVersion: REGISTRY_VERSION,
      assetId: 'skybound.aircraft.a223.v1',
      aircraftId: 'a223',
      displayName: 'Airbus A220-300 窄體民航雙發客機',
      categoryLabel: '窄體民航雙發客機（主基準精修機型）',
      isApproximate: false,
      approximationNote: '主基準精修民航模型（PW1500G 雙發短艙、翼尖小翼、收放起落架與 3D 雙發玻璃座艙）',
      axes: DEFAULT_AXES,
      unit: DEFAULT_UNIT,
      source: 'Skybound Calibrated Airliner Builder + models/aircraft/a223.glb (FlightGear / Skytrails A220-300 衍生幾何與自研精修組件)',
      license: 'GPL-2.0-only (外部參考幾何) / MIT (模擬器精修組件與雙發玻璃座艙程式碼)',
      cockpitType: '3D 雙發玻璃座艙',
      supportedModes: [...DEFAULT_CIVIL_MODES],
      textureGrades: { ...DEFAULT_TEXTURE_GRADES },
      collisionProxy: {
        type: 'multi_cylinder_airframe_plus_retract_tricycle_gear',
        lengthM: 38.70,
        wingspanM: 35.10,
        fuselageRadiusM: 1.76,
        gearHeightM: 2.56,
        minYFlushM: -2.56
      },
      animations: [...DEFAULT_ANIMATIONS],
      lodTiers: [...DEFAULT_LOD_TIERS],
      budget: {
        maxTrianglesNear: 34000,
        maxDrawCallsNear: 42,
        vramEstimateMB: 11.8,
        residentInMenu: false
      },
      coverage: {
        exteriorCloseUp: '已完成',
        cockpitReadouts: '保留空速／高度／航向即時儀表'
      }
    },
    b773: {
      registryVersion: REGISTRY_VERSION,
      assetId: 'skybound.aircraft.b773.v1',
      aircraftId: 'b773',
      displayName: 'Boeing 777-300ER 雙發廣體客機',
      categoryLabel: '雙發廣體遠程民航客機（高精基準機型）',
      isApproximate: false,
      approximationNote: '自研高精廣體客機模型（GE90 反推、六輪主起落架與六螢幕玻璃座艙）',
      axes: DEFAULT_AXES,
      unit: DEFAULT_UNIT,
      source: 'dist/b773-highdef.js 原創高精程序機體（參考 Boeing 777 ACAP 公開尺寸）',
      license: 'MIT (模擬器原創程式碼)',
      cockpitType: '3D 雙發玻璃座艙',
      supportedModes: [...DEFAULT_CIVIL_MODES],
      textureGrades: { ...DEFAULT_TEXTURE_GRADES },
      collisionProxy: {
        type: 'widebody_fuselage_plus_6wheel_bogie_gear',
        lengthM: 73.86,
        wingspanM: 64.80,
        fuselageRadiusM: 3.10,
        gearHeightM: 4.50,
        minYFlushM: -4.50
      },
      animations: [...DEFAULT_ANIMATIONS],
      lodTiers: [...DEFAULT_LOD_TIERS],
      budget: {
        maxTrianglesNear: 46000,
        maxDrawCallsNear: 54,
        vramEstimateMB: 14.5,
        residentInMenu: false
      },
      coverage: {
        exteriorCloseUp: '已完成',
        cockpitReadouts: '保留空速／高度／航向即時儀表'
      }
    },
    sf748: {
      registryVersion: REGISTRY_VERSION,
      assetId: 'skybound.aircraft.sf748.v1',
      aircraftId: 'sf748',
      displayName: 'Boeing 747-8F 四發廣體鼻門貨機',
      categoryLabel: '四發廣體重型貨機（高精基準機型）',
      isApproximate: false,
      approximationNote: '自研高精四發貨機模型（上掀機鼻貨門、18 輪起落架與上層四發玻璃座艙）',
      axes: DEFAULT_AXES,
      unit: DEFAULT_UNIT,
      source: 'dist/b748f-highdef.js 原創高精程序機體（參考 Boeing 747 ACAP 公開尺寸）',
      license: 'MIT (模擬器原創程式碼)',
      cockpitType: '3D 四發上層玻璃座艙',
      supportedModes: ['自由飛行', '重型貨運', '民航巡航', '3D 機庫'],
      textureGrades: { ...DEFAULT_TEXTURE_GRADES },
      collisionProxy: {
        type: 'widebody_freighter_plus_18wheel_gear',
        lengthM: 76.30,
        wingspanM: 68.40,
        fuselageRadiusM: 3.25,
        gearHeightM: 4.60,
        minYFlushM: -4.60
      },
      animations: [...DEFAULT_ANIMATIONS],
      lodTiers: [...DEFAULT_LOD_TIERS],
      budget: {
        maxTrianglesNear: 48000,
        maxDrawCallsNear: 58,
        vramEstimateMB: 15.2,
        residentInMenu: false
      },
      coverage: {
        exteriorCloseUp: '已完成',
        cockpitReadouts: '保留空速／高度／航向即時儀表'
      }
    }
  });

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function cloneEntry(entry) {
    return {
      ...entry,
      supportedModes: [...entry.supportedModes],
      textureGrades: { ...entry.textureGrades },
      collisionProxy: typeof entry.collisionProxy === 'object' && entry.collisionProxy !== null
        ? { ...entry.collisionProxy }
        : entry.collisionProxy,
      animations: [...entry.animations],
      lodTiers: [...entry.lodTiers],
      budget: { ...entry.budget },
      coverage: { ...entry.coverage }
    };
  }

  function findFleetProfile(aircraftId) {
    if (!aircraftId) return null;
    const globalFleet = (root && Array.isArray(root.fleet)) ? root.fleet : null;
    if (!globalFleet) return null;
    return globalFleet.find((item) => item && item.id === aircraftId) || null;
  }

  function deriveCockpitType(item) {
    if (!item) return '未提供';
    if (item.helicopter) return '3D 旋翼機共用儀表座艙';
    if (item.role === 'fighter') {
      return (item.id === 'sf16' || item.id === 'f16v') ? '3D 專屬戰機 HUD 與 MFD 座艙' : '3D 戰機共用 HUD 座艙';
    }
    const engineCount = Array.isArray(item.geometry) ? (item.geometry[4] ?? 1) : null;
    if (item.role === 'passenger' || item.role === 'cargo') {
      return engineCount === 2 ? '3D 雙發玻璃座艙' : '3D 多發玻璃座艙';
    }
    if (item.jet) return '3D 雙發玻璃座艙';
    return '3D 基礎儀表座艙';
  }

  function deriveSupportedModes(item) {
    if (!item) return ['3D 機庫'];
    if (item.role === 'fighter') return ['自由飛行', '戰術攔截訓練', '3D 機庫'];
    if (item.role === 'cargo') return ['自由飛行', '貨運航線', '民航巡航', '3D 機庫'];
    if (item.helicopter) return ['自由飛行', '垂直起降巡航', '3D 機庫'];
    return [...DEFAULT_CIVIL_MODES];
  }

  function getAircraftMetadata(aircraftId, fleetItem) {
    const id = String(aircraftId || fleetItem?.id || '').trim();
    if (CURATED_AIRCRAFT_METADATA[id]) {
      return cloneEntry(CURATED_AIRCRAFT_METADATA[id]);
    }

    const item = fleetItem || findFleetProfile(id);
    if (!item) {
      return {
        registryVersion: REGISTRY_VERSION,
        assetId: id ? `skybound.aircraft.${id}.unknown` : '未提供',
        aircraftId: id || '未提供',
        displayName: '未提供',
        categoryLabel: '未提供',
        isApproximate: true,
        approximationNote: APPROXIMATE_MODEL_NOTE,
        axes: DEFAULT_AXES,
        unit: DEFAULT_UNIT,
        source: '未提供',
        license: '未提供',
        cockpitType: '未提供',
        supportedModes: ['3D 機庫'],
        textureGrades: { ...DEFAULT_TEXTURE_GRADES },
        collisionProxy: '未提供',
        animations: [...DEFAULT_ANIMATIONS],
        lodTiers: [...DEFAULT_LOD_TIERS],
        budget: {
          maxTrianglesNear: 16000,
          maxDrawCallsNear: 24,
          vramEstimateMB: 5.0,
          residentInMenu: false
        },
        coverage: {
          exteriorCloseUp: APPROXIMATE_MODEL_NOTE,
          cockpitReadouts: '保留空速／高度／航向即時儀表'
        }
      };
    }

    const geom = Array.isArray(item.geometry) ? item.geometry : null;
    const halfLen = geom && Number.isFinite(geom[0]) ? geom[0] : null;
    const fusRadius = geom && Number.isFinite(geom[1]) ? geom[1] : null;
    const halfSpan = geom && Number.isFinite(geom[2]) ? geom[2] : null;
    const gearH = Number.isFinite(item.gearHeight) ? item.gearHeight : null;

    const isDedicatedHighDef = ['an124', 'sf16', 'f16v', 'f14b', 'fa18c'].includes(id);
    const isApprox = !isDedicatedHighDef;
    const isLarge = (halfLen || 0) > 22;

    let sourceText = `Skybound 參數化程序機體（${APPROXIMATE_MODEL_NOTE}）`;
    let licenseText = 'MIT (模擬器原創程序幾何)';
    if (id === 'sa380') {
      sourceText = 'models/aircraft/sa380.glb (FlightGear / Skytrails A380-800 衍生幾何 + 模擬器起落架)';
      licenseText = 'GPL-2.0-only / MIT';
    } else if (id === 'sf15' || item.externalModel === 'models/f15.glb') {
      sourceText = 'models/f15.glb (Innerscene F-15 style model + 模擬器獨立氣動座艙)';
      licenseText = 'CC0 1.0 / MIT';
    } else if (isDedicatedHighDef) {
      sourceText = `dist/${id}-highdef.js 原創高精程序機體`;
      licenseText = 'MIT (模擬器原創程式碼)';
    }

    return {
      registryVersion: REGISTRY_VERSION,
      assetId: `skybound.aircraft.${id || 'custom'}.${isApprox ? 'proc' : 'hd'}`,
      aircraftId: id || '未提供',
      displayName: item.name || '未提供',
      categoryLabel: item.type
        ? (isApprox ? `${item.type}（近似程序／共用模型）` : item.type)
        : '未提供',
      isApproximate: isApprox,
      approximationNote: isApprox ? APPROXIMATE_MODEL_NOTE : (item.modelStatus || '專屬高精程序機體'),
      axes: DEFAULT_AXES,
      unit: DEFAULT_UNIT,
      source: sourceText,
      license: licenseText,
      cockpitType: deriveCockpitType(item),
      supportedModes: deriveSupportedModes(item),
      textureGrades: { ...DEFAULT_TEXTURE_GRADES },
      collisionProxy: (halfLen !== null && halfSpan !== null)
        ? {
            type: item.retract === false ? 'procedural_capsule_fixed_gear' : 'procedural_capsule_retract_gear',
            lengthM: Number((halfLen * 2).toFixed(2)),
            wingspanM: Number((halfSpan * 2).toFixed(2)),
            fuselageRadiusM: fusRadius !== null ? Number(fusRadius.toFixed(2)) : '未提供',
            gearHeightM: gearH !== null ? Number(gearH.toFixed(2)) : '未提供',
            minYFlushM: gearH !== null ? Number((-gearH).toFixed(2)) : '未提供'
          }
        : '未提供',
      animations: item.helicopter
        ? ['mainRotorSpin', 'tailRotorSpin', 'cyclicTilt', 'landingGear']
        : [...DEFAULT_ANIMATIONS],
      lodTiers: [...DEFAULT_LOD_TIERS],
      budget: {
        maxTrianglesNear: isLarge ? 32000 : 18000,
        maxDrawCallsNear: isLarge ? 40 : 26,
        vramEstimateMB: isLarge ? 10.5 : 5.8,
        residentInMenu: false
      },
      coverage: {
        exteriorCloseUp: isApprox ? APPROXIMATE_MODEL_NOTE : '已完成',
        cockpitReadouts: '保留空速／高度／航向即時儀表'
      }
    };
  }

  function getAssetBudgetTable(customFleet) {
    const list = Array.isArray(customFleet)
      ? customFleet
      : ((root && Array.isArray(root.fleet)) ? root.fleet : null);

    const rows = [];
    const seen = new Set();

    for (const id of BENCHMARK_CIVIL_IDS) {
      const meta = getAircraftMetadata(id, list ? list.find((f) => f && f.id === id) : null);
      seen.add(id);
      rows.push({
        aircraftId: meta.aircraftId,
        assetId: meta.assetId,
        displayName: meta.displayName,
        tier: 'primary_benchmark_civil',
        isApproximate: meta.isApproximate,
        lodTiers: meta.lodTiers,
        maxTrianglesNear: meta.budget.maxTrianglesNear,
        maxDrawCallsNear: meta.budget.maxDrawCallsNear,
        vramEstimateMB: meta.budget.vramEstimateMB,
        residentInMenu: false,
        evictionPolicy: 'on_demand_lru_max_4'
      });
    }

    if (list && list.length > 0) {
      for (const item of list) {
        if (!item || !item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        const meta = getAircraftMetadata(item.id, item);
        rows.push({
          aircraftId: meta.aircraftId,
          assetId: meta.assetId,
          displayName: meta.displayName,
          tier: meta.isApproximate ? 'shared_procedural_fleet' : 'dedicated_highdef_fleet',
          isApproximate: meta.isApproximate,
          lodTiers: meta.lodTiers,
          maxTrianglesNear: meta.budget.maxTrianglesNear,
          maxDrawCallsNear: meta.budget.maxDrawCallsNear,
          vramEstimateMB: meta.budget.vramEstimateMB,
          residentInMenu: false,
          evictionPolicy: 'on_demand_lru_max_4'
        });
      }
    } else {
      for (const id of ['b773', 'sf748']) {
        const meta = getAircraftMetadata(id);
        rows.push({
          aircraftId: meta.aircraftId,
          assetId: meta.assetId,
          displayName: meta.displayName,
          tier: 'dedicated_highdef_fleet',
          isApproximate: meta.isApproximate,
          lodTiers: meta.lodTiers,
          maxTrianglesNear: meta.budget.maxTrianglesNear,
          maxDrawCallsNear: meta.budget.maxDrawCallsNear,
          vramEstimateMB: meta.budget.vramEstimateMB,
          residentInMenu: false,
          evictionPolicy: 'on_demand_lru_max_4'
        });
      }
    }

    return rows;
  }

  // Neutral isotropic panel seam micro-AO bump texture (ZERO directional/time-of-day baked shadows!)
  let cachedSeamTexture = null;
  function getNeutralSeamTexture(T) {
    if (cachedSeamTexture) return cachedSeamTexture;
    if (!T || !T.CanvasTexture || typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return null;
    }
    const canvas = document.createElement('canvas');
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#f4f4f4';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#d4d4d4';
    ctx.lineWidth = 1.5;
    for (let pos = 64; pos < 256; pos += 64) {
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, 256);
      ctx.moveTo(0, pos);
      ctx.lineTo(256, pos);
      ctx.stroke();
    }
    const tex = new T.CanvasTexture(canvas);
    if (T.RepeatWrapping !== undefined) {
      tex.wrapS = T.RepeatWrapping;
      tex.wrapT = T.RepeatWrapping;
    }
    if (tex.repeat && typeof tex.repeat.set === 'function') {
      tex.repeat.set(3, 3);
    }
    cachedSeamTexture = tex;
    return tex;
  }

  function createTypedMaterial(T, role, customColorHex) {
    const preset = MATERIAL_PRESETS[role] || MATERIAL_PRESETS.airliner_paint;
    const StdCtor = T.MeshStandardMaterial || T.MeshBasicMaterial;
    const PhysCtor = T.MeshPhysicalMaterial || StdCtor;
    const color = customColorHex !== undefined ? customColorHex : preset.color;

    if (role === 'rubber') {
      const m = new StdCtor({
        color,
        roughness: preset.roughness,
        metalness: preset.metalness
      });
      m.name = 'Civil_Rubber_Tire';
      if ('envMapIntensity' in m) m.envMapIntensity = preset.envMapIntensity;
      m.userData = { ...(m.userData || {}), materialRole: 'rubber' };
      return m;
    }

    if (role === 'leading_edge_alloy') {
      const m = new StdCtor({
        color,
        roughness: preset.roughness,
        metalness: preset.metalness
      });
      m.name = 'Civil_LeadingEdge_Alloy';
      if ('envMapIntensity' in m) m.envMapIntensity = preset.envMapIntensity;
      m.userData = { ...(m.userData || {}), materialRole: 'leading_edge_alloy' };
      return m;
    }

    if (role === 'cockpit_glass') {
      const m = new PhysCtor({
        color,
        roughness: preset.roughness,
        metalness: preset.metalness,
        transparent: true,
        opacity: preset.opacity,
        depthWrite: false
      });
      m.name = 'Civil_Cockpit_Glass';
      m.transparent = true;
      m.opacity = preset.opacity;
      m.depthWrite = false;
      if ('clearcoat' in m) {
        m.clearcoat = 0.55;
        m.clearcoatRoughness = 0.08;
      }
      if ('envMapIntensity' in m) m.envMapIntensity = preset.envMapIntensity;
      m.userData = { ...(m.userData || {}), materialRole: 'cockpit_glass' };
      return m;
    }

    const seamTex = getNeutralSeamTexture(T);
    const m = new PhysCtor({
      color,
      roughness: preset.roughness,
      metalness: preset.metalness
    });
    m.name = 'Civil_Airliner_Paint';
    if ('clearcoat' in m) {
      m.clearcoat = preset.clearcoat;
      m.clearcoatRoughness = preset.clearcoatRoughness;
    }
    if (seamTex && !m.bumpMap) {
      m.bumpMap = seamTex;
      m.bumpScale = preset.seamBumpScale;
    }
    if ('envMapIntensity' in m) m.envMapIntensity = preset.envMapIntensity;
    m.userData = { ...(m.userData || {}), materialRole: 'airliner_paint' };
    return m;
  }

  function classifyPartRole(meshName, matName, mat) {
    const combined = `${meshName || ''} ${matName || ''}`.toLowerCase();
    if (mat && mat.userData && mat.userData.materialRole) return mat.userData.materialRole;
    if (/navlight|beacon|strobe|screen|pfd|mfd|hud|plume|decal|livery|blur/.test(combined)) {
      return 'skip';
    }
    if (mat && mat.isMeshBasicMaterial && !/glass|window|canopy/.test(combined)) {
      return 'skip';
    }
    if (/tire|tyre|wheel_rubber|rubber/.test(combined) || (mat && mat.roughness >= 0.84 && (mat.metalness ?? 0) <= 0.1)) {
      return 'rubber';
    }
    if (/glass|window|windshield|canopy|glazing/.test(combined) || (mat && mat.transparent && (mat.opacity ?? 1) < 0.93)) {
      return 'cockpit_glass';
    }
    if (/leading|slat|lip|spinner|strut|oleo|pitot|chrome|alloy|exhaust/.test(combined) || (mat && (mat.metalness ?? 0) >= 0.62 && (mat.roughness ?? 0.5) <= 0.36)) {
      return 'leading_edge_alloy';
    }
    return 'airliner_paint';
  }

  function tuneMaterialInPlace(mat, role, T) {
    if (!mat || role === 'skip') return role;
    const preset = MATERIAL_PRESETS[role];
    if (!preset) return role;

    if (role === 'rubber') {
      mat.roughness = preset.roughness;
      mat.metalness = preset.metalness;
      if ('clearcoat' in mat) mat.clearcoat = 0;
      if ('envMapIntensity' in mat) mat.envMapIntensity = preset.envMapIntensity;
    } else if (role === 'leading_edge_alloy') {
      mat.roughness = preset.roughness;
      mat.metalness = preset.metalness;
      if ('clearcoat' in mat) mat.clearcoat = 0.12;
      if ('envMapIntensity' in mat) mat.envMapIntensity = preset.envMapIntensity;
    } else if (role === 'cockpit_glass') {
      mat.roughness = preset.roughness;
      mat.metalness = preset.metalness;
      mat.transparent = true;
      mat.opacity = clamp(mat.opacity ?? preset.opacity, 0.28, 0.52);
      mat.depthWrite = false;
      if ('clearcoat' in mat) {
        mat.clearcoat = 0.55;
        mat.clearcoatRoughness = 0.08;
      }
      if ('envMapIntensity' in mat) mat.envMapIntensity = preset.envMapIntensity;
    } else if (role === 'airliner_paint') {
      mat.roughness = preset.roughness;
      mat.metalness = preset.metalness;
      if ('clearcoat' in mat) {
        mat.clearcoat = preset.clearcoat;
        mat.clearcoatRoughness = preset.clearcoatRoughness;
      }
      const seamTex = getNeutralSeamTexture(T);
      if (seamTex && !mat.bumpMap) {
        mat.bumpMap = seamTex;
        mat.bumpScale = preset.seamBumpScale;
      }
      if ('envMapIntensity' in mat) mat.envMapIntensity = preset.envMapIntensity;
    }

    if (!mat.userData) mat.userData = {};
    mat.userData.materialRole = role;
    mat.needsUpdate = true;
    return role;
  }

  function makeMesh(T, geo, mat, name, x, y, z, rx, ry, rz) {
    const m = new T.Mesh(geo, mat);
    m.name = name || '';
    if (m.position && typeof m.position.set === 'function') {
      m.position.set(x || 0, y || 0, z || 0);
    }
    if (m.rotation) {
      if (rx) m.rotation.x = rx;
      if (ry) m.rotation.y = ry;
      if (rz) m.rotation.z = rz;
    }
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function safeBoxGeo(T, w, h, d) {
    return T.BoxGeometry ? new T.BoxGeometry(w, h, d) : { type: 'BoxGeometry', w, h, d };
  }

  function safeCylGeo(T, rt, rb, h, seg) {
    if (T.CylinderGeometry) {
      return new T.CylinderGeometry(rt, rb, h, seg || 18);
    }
    return { type: 'CylinderGeometry', rt, rb, h };
  }

  function safeTorusGeo(T, r, tube, rSeg, tSeg) {
    if (T.TorusGeometry) {
      return new T.TorusGeometry(r, tube, rSeg || 10, tSeg || 24);
    }
    return safeCylGeo(T, r, r, tube * 2, tSeg || 20);
  }

  function buildWheelAssembly(T, radius, width, mats, label) {
    const wheelGroup = new T.Group();
    wheelGroup.name = label || 'CivilWheel';

    const tireGeo = safeCylGeo(T, radius, radius, width, 24);
    if (tireGeo && typeof tireGeo.rotateZ === 'function') {
      tireGeo.rotateZ(Math.PI / 2);
    }
    const tireMesh = makeMesh(T, tireGeo, mats.rubber, `${label}_Tire`, 0, 0, 0, 0, 0, tireGeo.rotateZ ? 0 : Math.PI / 2);

    const rimGeo = safeCylGeo(T, radius * 0.54, radius * 0.54, width * 1.04, 16);
    if (rimGeo && typeof rimGeo.rotateZ === 'function') {
      rimGeo.rotateZ(Math.PI / 2);
    }
    const rimMesh = makeMesh(T, rimGeo, mats.leadingEdgeAlloy, `${label}_HubAlloy`, 0, 0, 0, 0, 0, rimGeo.rotateZ ? 0 : Math.PI / 2);

    // Subtle visual spoke bar so wheel rotation speed is unmistakably readable in close-up inspection
    const spokeBar = makeMesh(T, safeBoxGeo(T, width * 1.07, radius * 0.88, radius * 0.14), mats.airlinerPaint, `${label}_SpokeMarker`, 0, 0, 0);

    wheelGroup.add(tireMesh, rimMesh, spokeBar);
    wheelGroup.userData = { wheelRadius: radius, minLocalY: -radius };
    return wheelGroup;
  }

  function buildBenchmarkSubParts(T, model, profile, mats) {
    const id = profile?.id || 'civil';
    const geom = Array.isArray(profile?.geometry) ? profile.geometry : [4.14, 0.66, 5.50, 0.71, 1, 0.24];
    const [half, radius, span, wingY, engineCount, sweep] = geom;
    const gearHeight = Number.isFinite(profile?.gearHeight) ? profile.gearHeight : (id === 'a223' ? 2.56 : 1.38);
    const isA223 = id === 'a223' || (profile?.role === 'passenger' && engineCount >= 2);
    const isC172 = id === 'c172s' || (!profile?.jet && engineCount === 1);

    const detailRoot = new T.Group();
    detailRoot.name = `CivilRealisticSubParts_${id}`;

    const flapPivots = [];
    const aileronPivots = [];
    const mainWheels = [];
    const fanOrPropHubs = [];
    const mainGearPivots = [];

    // 1. Wingtip fences / canted winglets, leading-edge anti-ice alloy strips, flap tracks, flaps & ailerons
    const leadRootZ = isA223 ? -half * 0.18 : -half * 0.40;
    const rootChord = isA223 ? half * 0.34 : half * 0.55;
    const tipChord = isA223 ? rootChord * 0.28 : rootChord * 0.66;
    const tipY = wingY + (isA223 ? 0.82 : 0.12);

    for (const side of [-1, 1]) {
      const sideTag = side < 0 ? 'L' : 'R';

      // Leading-edge bare aerospace alloy strip
      const leX = side * span * 0.52;
      const leY = wingY + (tipY - wingY) * 0.50;
      const leZ = leadRootZ + sweep * 0.50;
      const leStrip = makeMesh(
        T,
        safeBoxGeo(T, span * 0.86, Math.max(0.035, radius * 0.045), Math.max(0.08, rootChord * 0.065)),
        mats.leadingEdgeAlloy,
        `LeadingEdgeAlloy_${sideTag}`,
        leX,
        leY,
        leZ,
        0,
        side * Math.atan2(sweep, Math.max(0.5, span * 0.9)),
        side * Math.atan2(tipY - wingY, Math.max(0.5, span * 0.9))
      );
      detailRoot.add(leStrip);

      // Wingtip fence (C172S drooped tip fence) or Canted Winglet (A220-300 blended winglet)
      const tipH = isA223 ? 1.65 : 0.28;
      const wingtip = makeMesh(
        T,
        safeBoxGeo(T, Math.max(0.035, radius * 0.035), tipH, tipChord * 0.86),
        isA223 ? mats.airlinerPaint : mats.accentPaint,
        isA223 ? `Winglet_${sideTag}` : `WingtipFence_${sideTag}`,
        side * span,
        tipY + (isA223 ? tipH * 0.44 : -0.04),
        leadRootZ + sweep + tipChord * 0.45,
        0,
        0,
        isA223 ? -side * 0.26 : side * 0.18
      );
      detailRoot.add(wingtip);

      // Underwing aerodynamic flap track fairings
      const trackFractions = isA223 ? [0.24, 0.41, 0.58] : [0.28, 0.50];
      for (let ti = 0; ti < trackFractions.length; ti++) {
        const f = trackFractions[ti];
        const tx = side * span * f;
        const ty = wingY + (tipY - wingY) * f - (isA223 ? 0.16 : 0.055);
        const tz = leadRootZ + sweep * f + (rootChord + (tipChord - rootChord) * f) * 0.84;
        const trackFairing = makeMesh(
          T,
          safeBoxGeo(T, isA223 ? 0.16 : 0.045, isA223 ? 0.22 : 0.065, isA223 ? 1.35 : 0.28),
          mats.airlinerPaint,
          `FlapTrack_${sideTag}_${ti + 1}`,
          tx,
          ty,
          tz
        );
        detailRoot.add(trackFairing);
      }

      // Articulated progressive inner slotted / Fowler Flap
      const flapFrac = 0.36;
      const flapChord = (rootChord + (tipChord - rootChord) * flapFrac) * 0.25;
      const flapSpan = span * 0.36;
      const flapBaseZ = leadRootZ + sweep * flapFrac + (rootChord + (tipChord - rootChord) * flapFrac) * 0.80;
      const flapPivot = new T.Group();
      flapPivot.name = `ArticulatedFlap_${sideTag}`;
      flapPivot.position.set(
        side * span * flapFrac,
        wingY + (tipY - wingY) * flapFrac - 0.015,
        flapBaseZ
      );
      flapPivot.userData = { baseZ: flapBaseZ, fowlerTravel: isA223 ? 0.34 : 0.09, side };
      const flapPanel = makeMesh(
        T,
        safeBoxGeo(T, flapSpan, Math.max(0.032, radius * 0.035), flapChord),
        mats.airlinerPaint,
        `FlapSurface_${sideTag}`,
        0,
        0,
        flapChord * 0.5
      );
      flapPivot.add(flapPanel);
      detailRoot.add(flapPivot);
      flapPivots.push(flapPivot);

      // Articulated outboard Aileron
      const ailFrac = 0.74;
      const ailChord = (rootChord + (tipChord - rootChord) * ailFrac) * 0.22;
      const ailSpan = span * 0.28;
      const ailPivot = new T.Group();
      ailPivot.name = `ArticulatedAileron_${sideTag}`;
      ailPivot.position.set(
        side * span * ailFrac,
        wingY + (tipY - wingY) * ailFrac,
        leadRootZ + sweep * ailFrac + (rootChord + (tipChord - rootChord) * ailFrac) * 0.80
      );
      ailPivot.userData = { side };
      const ailPanel = makeMesh(
        T,
        safeBoxGeo(T, ailSpan, Math.max(0.028, radius * 0.03), ailChord),
        mats.airlinerPaint,
        `AileronSurface_${sideTag}`,
        0,
        0,
        ailChord * 0.5
      );
      ailPivot.add(ailPanel);
      detailRoot.add(ailPivot);
      aileronPivots.push(ailPivot);
    }

    // 2. Articulated Rudder & Elevator on Empennage
    const rudderPivot = new T.Group();
    rudderPivot.name = 'ArticulatedRudder';
    const rudderH = isA223 ? radius * 2.45 : radius * 1.65;
    const rudderChord = isA223 ? half * 0.09 : half * 0.14;
    rudderPivot.position.set(0, radius * (isA223 ? 1.55 : 1.18), half * 0.84);
    rudderPivot.add(
      makeMesh(T, safeBoxGeo(T, Math.max(0.04, radius * 0.045), rudderH, rudderChord), mats.accentPaint, 'RudderSurface', 0, 0, rudderChord * 0.5)
    );
    detailRoot.add(rudderPivot);

    const elevatorPivot = new T.Group();
    elevatorPivot.name = 'ArticulatedElevator';
    const elevY = isA223 ? radius * 0.36 : radius * 0.24;
    const elevSpan = span * 0.34;
    const elevChord = isA223 ? half * 0.075 : half * 0.12;
    elevatorPivot.position.set(0, elevY, half * 0.82);
    for (const side of [-1, 1]) {
      elevatorPivot.add(
        makeMesh(
          T,
          safeBoxGeo(T, elevSpan * 0.86, Math.max(0.03, radius * 0.032), elevChord),
          mats.airlinerPaint,
          `ElevatorSurface_${side < 0 ? 'L' : 'R'}`,
          side * elevSpan * 0.52,
          0,
          elevChord * 0.5
        )
      );
    }
    detailRoot.add(elevatorPivot);

    // 3. Cabin Window Frames, Windshield Glazing & Door Seam Outlines (neutral seam dark trim, zero baked directional shadow)
    const cabinDetailGroup = new T.Group();
    cabinDetailGroup.name = 'CabinFramesAndDoorSeams';
    const winCount = isA223 ? 16 : 3;
    for (const side of [-1, 1]) {
      const sideTag = side < 0 ? 'L' : 'R';
      // Forward cabin / boarding door seam outline
      const doorW = 0.022;
      const doorH = isA223 ? 1.52 : 0.82;
      const doorLen = isA223 ? 0.86 : 0.78;
      const doorZ = isA223 ? -half * 0.54 : -half * 0.16;
      const doorY = isA223 ? 0.18 : 0.06;
      const doorSeam = makeMesh(
        T,
        safeBoxGeo(T, doorW, doorH, doorLen),
        mats.seamTrim,
        `CabinDoorSeam_${sideTag}`,
        side * (radius * 0.985),
        doorY,
        doorZ
      );
      cabinDetailGroup.add(doorSeam);

      for (let w = 0; w < winCount; w++) {
        const wz = isA223
          ? (-half * 0.42 + w * ((half * 0.86) / Math.max(1, winCount - 1)))
          : (-half * 0.14 + w * (half * 0.18));
        const frame = makeMesh(
          T,
          safeBoxGeo(T, 0.024, isA223 ? 0.36 : 0.28, isA223 ? 0.26 : 0.46),
          mats.leadingEdgeAlloy,
          `CabinWindowFrame_${sideTag}_${w + 1}`,
          side * (radius * 0.975),
          isA223 ? 0.34 : 0.22,
          wz
        );
        const pane = makeMesh(
          T,
          safeBoxGeo(T, 0.028, isA223 ? 0.29 : 0.22, isA223 ? 0.20 : 0.38),
          mats.cockpitGlass,
          `CabinWindowGlass_${sideTag}_${w + 1}`,
          side * (radius * 0.982),
          isA223 ? 0.34 : 0.22,
          wz
        );
        pane.renderOrder = 6;
        cabinDetailGroup.add(frame, pane);
      }
    }
    detailRoot.add(cabinDetailGroup);

    // 4. Nose & Main Landing Gear Struts + Rubber Wheels (calibrated flush to y = -gearHeight!)
    const gearRoot = new T.Group();
    gearRoot.name = `CivilCalibratedGear_${id}`;

    const noseTireR = isA223 ? 0.36 : 0.19;
    const noseTireW = isA223 ? 0.19 : 0.11;
    const mainTireR = isA223 ? 0.54 : 0.22;
    const mainTireW = isA223 ? 0.28 : 0.13;

    const noseWheelY = -gearHeight + noseTireR;
    const mainWheelY = -gearHeight + mainTireR;
    const noseZ = isA223 ? -half * 0.68 : -half * 0.56;
    const mainZ = isA223 ? half * 0.04 : half * 0.09;
    const mainTrackX = isA223 ? Math.min(span * 0.23, 3.35) : span * 0.23;

    const noseGearPivot = new T.Group();
    noseGearPivot.name = 'NoseGearRetractPivot';
    const noseTopY = -radius * (isA223 ? 0.62 : 0.34);
    noseGearPivot.position.set(0, noseTopY, noseZ);

    const noseStrutLen = Math.max(0.2, noseTopY - noseWheelY);
    noseGearPivot.add(
      makeMesh(T, safeCylGeo(T, isA223 ? 0.085 : 0.036, isA223 ? 0.072 : 0.030, noseStrutLen, 14), mats.leadingEdgeAlloy, 'NoseGearOleoStrut', 0, -noseStrutLen * 0.5, 0)
    );

    const noseSteerGroup = new T.Group();
    noseSteerGroup.name = 'NoseWheelSteerGroup';
    noseSteerGroup.position.set(0, -noseStrutLen, 0);

    if (isA223) {
      for (const ox of [-0.18, 0.18]) {
        const nw = buildWheelAssembly(T, noseTireR, noseTireW, mats, `NoseWheel_${ox < 0 ? 'L' : 'R'}`);
        nw.position.set(ox, 0, 0);
        noseSteerGroup.add(nw);
        mainWheels.push(nw);
      }
    } else {
      const nw = buildWheelAssembly(T, noseTireR, noseTireW, mats, 'NoseWheel_Center');
      noseSteerGroup.add(nw);
      mainWheels.push(nw);
    }
    noseGearPivot.add(noseSteerGroup);
    gearRoot.add(noseGearPivot);

    for (const side of [-1, 1]) {
      const sideTag = side < 0 ? 'L' : 'R';
      const mgPivot = new T.Group();
      mgPivot.name = `MainGearRetractPivot_${sideTag}`;
      const mgTopY = isA223 ? wingY - 0.18 : -radius * 0.36;
      mgPivot.position.set(side * mainTrackX, mgTopY, mainZ);
      mgPivot.userData = { side };

      const strutLen = Math.max(0.25, mgTopY - mainWheelY);
      mgPivot.add(
        makeMesh(T, safeCylGeo(T, isA223 ? 0.11 : 0.042, isA223 ? 0.095 : 0.036, strutLen, 16), mats.leadingEdgeAlloy, `MainGearStrut_${sideTag}`, 0, -strutLen * 0.5, 0)
      );

      if (isA223) {
        for (const ox of [-0.26, 0.26]) {
          const mw = buildWheelAssembly(T, mainTireR, mainTireW, mats, `MainWheel_${sideTag}_${ox < 0 ? 'In' : 'Out'}`);
          mw.position.set(ox, -strutLen, 0);
          mgPivot.add(mw);
          mainWheels.push(mw);
        }
      } else {
        const mw = buildWheelAssembly(T, mainTireR, mainTireW, mats, `MainWheel_${sideTag}`);
        mw.position.set(0, -strutLen, 0);
        mgPivot.add(mw);
        mainWheels.push(mw);
      }

      gearRoot.add(mgPivot);
      mainGearPivots.push(mgPivot);
    }
    detailRoot.add(gearRoot);

    // 5. Rotating Fan / Propeller Hub + Nacelle Leading-Edge Alloy Inlet Lip
    if (isA223) {
      const engX = span * 0.31;
      const engY = wingY - 0.58;
      const engZ = leadRootZ + sweep * 0.28 - 0.65;
      const nacR = profile?.nacelleRadius || 0.96;
      for (const side of [-1, 1]) {
        const sideTag = side < 0 ? 'L' : 'R';
        const lip = makeMesh(
          T,
          safeTorusGeo(T, nacR * 0.88, nacR * 0.09, 14, 28),
          mats.leadingEdgeAlloy,
          `NacelleInletLipAlloy_${sideTag}`,
          side * engX,
          engY,
          engZ - 0.85
        );
        detailRoot.add(lip);

        const fanHub = new T.Group();
        fanHub.name = `TurbofanHub_${sideTag}`;
        fanHub.position.set(side * engX, engY, engZ - 0.62);
        fanHub.userData = { engineIndex: side < 0 ? 0 : 1 };

        const coneGeo = T.ConeGeometry ? new T.ConeGeometry(nacR * 0.24, nacR * 0.52, 18) : safeCylGeo(T, 0.02, nacR * 0.24, nacR * 0.52, 18);
        const spinner = makeMesh(T, coneGeo, mats.leadingEdgeAlloy, `FanSpinner_${sideTag}`, 0, 0, -nacR * 0.16, -Math.PI / 2, 0, 0);
        fanHub.add(spinner);

        const bladeCount = 14;
        for (let b = 0; b < bladeCount; b++) {
          const blade = makeMesh(
            T,
            safeBoxGeo(T, nacR * 0.11, nacR * 0.74, 0.025),
            mats.leadingEdgeAlloy,
            `FanBlade_${sideTag}_${b}`,
            0,
            0,
            0,
            0.32,
            0,
            (b / bladeCount) * Math.PI * 2
          );
          fanHub.add(blade);
        }
        detailRoot.add(fanHub);
        fanOrPropHubs.push(fanHub);
      }
    } else if (isC172) {
      const propHub = new T.Group();
      propHub.name = 'PropellerSpinnerHub';
      propHub.position.set(0, -0.02, -half * 0.96);
      propHub.userData = { engineIndex: 0 };

      const cowlLip = makeMesh(
        T,
        safeTorusGeo(T, radius * 0.42, radius * 0.055, 10, 22),
        mats.leadingEdgeAlloy,
        'CowlingLeadingEdgeAlloy',
        0,
        -0.02,
        -half * 0.91
      );
      detailRoot.add(cowlLip);

      const coneGeo = T.ConeGeometry ? new T.ConeGeometry(radius * 0.23, radius * 0.50, 18) : safeCylGeo(T, 0.02, radius * 0.23, radius * 0.50, 18);
      propHub.add(makeMesh(T, coneGeo, mats.leadingEdgeAlloy, 'PropSpinnerAlloy', 0, 0, -0.06, -Math.PI / 2, 0, 0));
      for (const s of [-1, 1]) {
        propHub.add(
          makeMesh(T, safeBoxGeo(T, 0.11, span * 0.19, 0.022), mats.rubber, `PropBlade_${s < 0 ? 'A' : 'B'}`, 0, s * span * 0.095, 0, 0.24, 0, 0)
        );
      }
      detailRoot.add(propHub);
      fanOrPropHubs.push(propHub);
    }

    model.add(detailRoot);

    return {
      detailRoot,
      gearRoot,
      noseGearPivot,
      noseSteerGroup,
      mainGearPivots,
      mainWheels,
      flapPivots,
      aileronPivots,
      rudderPivot,
      elevatorPivot,
      fanOrPropHubs,
      calibratedMinY: -gearHeight,
      retractable: profile?.retract !== false && !isC172,
      flapRatio: 0,
      gearDeploy: 1,
      wheelOmega: 0,
      steerAngleRad: 0,
      rudderAngleRad: 0,
      elevatorAngleRad: 0,
      aileronAngleRad: 0
    };
  }

  function enhanceCivilAircraftModel(model, profile, flightState, options = {}) {
    const T = options.THREE || (root && root.THREE) || null;
    if (!model || !T) return model;
    if (!model.userData) model.userData = {};

    const safeProfile = profile || { id: model.userData.profileId || 'c172s', geometry: [4.14, 0.66, 5.50, 0.71, 1, 0.24], gearHeight: 1.38, retract: false };
    const metadata = getAircraftMetadata(safeProfile.id, safeProfile);

    // 1. Tune existing materials across airframe & cabin so nothing renders as uniform plastic or raw mirror
    const roleCounts = { rubber: 0, leading_edge_alloy: 0, airliner_paint: 0, cockpit_glass: 0 };
    const cockpitGlassMaterials = [];

    const tuneTree = (treeRoot) => {
      if (!treeRoot || typeof treeRoot.traverse !== 'function') return;
      treeRoot.traverse((node) => {
        if (!node || !node.isMesh || !node.material) return;
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        for (const mat of mats) {
          if (!mat) continue;
          const role = classifyPartRole(node.name, mat.name, mat);
          if (role !== 'skip') {
            tuneMaterialInPlace(mat, role, T);
            if (roleCounts[role] !== undefined) roleCounts[role] += 1;
            if (role === 'cockpit_glass') {
              cockpitGlassMaterials.push(mat);
              node.renderOrder = Math.max(node.renderOrder || 0, 6);
            }
          }
        }
      });
    };

    tuneTree(model);
    if (model.userData.downloaded) tuneTree(model.userData.downloaded);

    // 2. Build shared physical material palette & procedural high-detail sub-parts (idempotent)
    if (!model.userData.civilEnhanced) {
      const trimHex = safeProfile.trimColor ?? (safeProfile.id === 'a223' ? 0x185b82 : 0x1b567a);
      const mats = {
        rubber: createTypedMaterial(T, 'rubber'),
        leadingEdgeAlloy: createTypedMaterial(T, 'leading_edge_alloy'),
        airlinerPaint: createTypedMaterial(T, 'airliner_paint'),
        accentPaint: createTypedMaterial(T, 'airliner_paint', trimHex),
        seamTrim: createTypedMaterial(T, 'rubber', 0x24303c),
        cockpitGlass: createTypedMaterial(T, 'cockpit_glass')
      };
      cockpitGlassMaterials.push(mats.cockpitGlass);

      const rig = buildBenchmarkSubParts(T, model, safeProfile, mats);
      model.userData.civilEnhanced = true;
      model.userData.civilMaterials = mats;
      model.userData.civilArticulation = rig;
      model.userData.assetMetadata = metadata;

      // Balanced day/night cockpit backlight & anti-glare glass hook (never whites out daylight or dims runway lights)
      const prevSetBacklight = model.userData.setCockpitBacklight;
      model.userData.setCockpitBacklight = (pct) => {
        if (typeof prevSetBacklight === 'function') prevSetBacklight(pct);
        const norm = clamp(Number(pct ?? 65) / 100, 0, 1);
        model.userData.cockpitBacklightRatio = norm;
        for (const gm of cockpitGlassMaterials) {
          gm.opacity = clamp(0.32 + (1 - norm) * 0.08, 0.28, 0.44);
          gm.depthWrite = false;
        }
      };
    }

    model.userData.materialSeparationSummary = roleCounts;
    model.userData.updateCivilArticulation = (fState, dtSec) => updateCivilArticulation(model, fState, dtSec);

    if (flightState) {
      updateCivilArticulation(model, flightState, options.dt ?? 0);
    }

    return model;
  }

  function resolveFlapTargetRatio(f) {
    if (Number.isFinite(f.flapRatio)) return clamp(f.flapRatio, 0, 1);
    if (Number.isFinite(f.flapAngle)) return clamp(f.flapAngle / 0.62, 0, 1);
    const notch = Number(f.flaps ?? 0);
    if (!Number.isFinite(notch) || notch <= 0) return 0;
    if (notch <= 1 && !Number.isInteger(notch)) return clamp(notch, 0, 1);
    if (notch === 1) return 0.52;
    return clamp(notch / 2, 0, 1);
  }

  // Physics-driven articulation strictly controlled by real flightState (never fake timer loops!)
  function updateCivilArticulation(model, flightState, dt = 0.016) {
    if (!model || !model.userData) return null;
    const rig = model.userData.civilArticulation;
    if (!rig || !flightState) return rig || null;

    const f = flightState;
    const instant = dt <= 0;
    const safeDt = instant ? 0 : clamp(Number(dt) || 0.016, 0.0005, 0.1);
    const rate = (speed) => (instant ? 1 : Math.min(1, safeDt * speed));

    // 1. Progressive Flaps (rotation + Fowler aft translation)
    const targetFlap = resolveFlapTargetRatio(f);
    rig.flapRatio += (targetFlap - rig.flapRatio) * rate(3.6);
    const flapAngleRad = rig.flapRatio * 0.58; // up to ~33.2 deg
    for (const fp of rig.flapPivots) {
      fp.rotation.x = flapAngleRad;
      if (fp.position && fp.userData && Number.isFinite(fp.userData.baseZ)) {
        fp.position.z = fp.userData.baseZ + rig.flapRatio * (fp.userData.fowlerTravel || 0.12);
      }
    }

    // 2. Rudder (yaw input)
    const rawRudder = f.rudder ?? f.manualControls?.yaw ?? f.yawInput ?? 0;
    const targetRudder = clamp(Number(rawRudder) || 0, -1, 1) * 0.44;
    rig.rudderAngleRad += (targetRudder - rig.rudderAngleRad) * rate(12);
    if (rig.rudderPivot) {
      rig.rudderPivot.rotation.y = rig.rudderAngleRad;
    }

    // 3. Elevator (pitch control / state)
    const rawElev = f.elevator ?? f.manualControls?.pitch ?? (Number.isFinite(f.pitch) ? -f.pitch * 0.85 : 0);
    const targetElev = clamp(Number(rawElev) || 0, -1, 1) * 0.38;
    rig.elevatorAngleRad += (targetElev - rig.elevatorAngleRad) * rate(12);
    if (rig.elevatorPivot) {
      rig.elevatorPivot.rotation.x = rig.elevatorAngleRad;
    }

    // 4. Differential Ailerons (roll control)
    const rawAil = f.aileron ?? f.manualControls?.roll ?? 0;
    const targetAil = clamp(Number(rawAil) || 0, -1, 1) * 0.36;
    rig.aileronAngleRad += (targetAil - rig.aileronAngleRad) * rate(14);
    for (const ap of rig.aileronPivots) {
      const side = ap.userData?.side || 1;
      ap.rotation.x = side * rig.aileronAngleRad;
    }

    // 5. Landing Gear Extension / Retraction (driven strictly by f.gear)
    const targetGear = !rig.retractable
      ? 1
      : (f.gear === false ? 0 : (typeof f.gear === 'number' ? clamp(f.gear, 0, 1) : 1));
    rig.gearDeploy += (targetGear - rig.gearDeploy) * rate(2.4);
    const stow = 1 - rig.gearDeploy;

    if (rig.noseGearPivot) {
      rig.noseGearPivot.rotation.x = -stow * 1.48;
      rig.noseGearPivot.visible = rig.gearDeploy > 0.03;
    }
    for (const mg of rig.mainGearPivots) {
      const side = mg.userData?.side || 1;
      mg.rotation.z = side * stow * 1.42;
      mg.visible = rig.gearDeploy > 0.03;
    }
    if (model.userData.gear && rig.retractable) {
      model.userData.gear.visible = rig.gearDeploy > 0.05;
    }

    // 6. Nosewheel Steering on Ground (attenuated at high speed, centered when airborne/retracting)
    const onGround = Boolean(f.ground);
    const groundSpeedMps = onGround
      ? Math.max(
          0,
          Number.isFinite(f.groundSpeed)
            ? f.groundSpeed
            : (Number.isFinite(f.speed) ? f.speed : Math.hypot(f.vx || 0, f.vz || 0))
        )
      : 0;

    const steerInput = clamp(Number(f.steer ?? f.noseWheelSteer ?? rawRudder) || 0, -1, 1);
    const speedAuthority = clamp(1 - Math.max(0, groundSpeedMps - 18) / 48, 0.22, 1);
    const targetSteer = (onGround && rig.gearDeploy > 0.85) ? steerInput * 0.58 * speedAuthority : 0;
    rig.steerAngleRad += (targetSteer - rig.steerAngleRad) * rate(10);
    if (rig.noseSteerGroup) {
      rig.noseSteerGroup.rotation.y = rig.steerAngleRad;
    }

    // 7. Rolling Main & Nose Wheels strictly proportional to ground speed (braked decay when airborne)
    if (onGround) {
      const refRadius = rig.mainWheels[0]?.userData?.wheelRadius || 0.35;
      rig.wheelOmega = groundSpeedMps / Math.max(0.1, refRadius);
    } else if (!instant) {
      rig.wheelOmega *= Math.exp(-safeDt * 3.8);
      if (rig.wheelOmega < 0.02) rig.wheelOmega = 0;
    } else {
      rig.wheelOmega = 0;
    }

    if (safeDt > 0 && rig.wheelOmega > 0) {
      for (const wh of rig.mainWheels) {
        const r = wh.userData?.wheelRadius || 0.35;
        const omega = onGround ? (groundSpeedMps / Math.max(0.1, r)) : rig.wheelOmega;
        wh.rotation.x = (wh.rotation.x - omega * safeDt) % (Math.PI * 2);
      }
    }
    if (safeDt > 0 && rig.wheelOmega > 0 && Array.isArray(model.userData.wheels)) {
      for (const lw of model.userData.wheels) {
        if (lw && lw.rotation) lw.rotation.x = (lw.rotation.x - rig.wheelOmega * safeDt) % (Math.PI * 2);
      }
    }

    // 8. Propulsion Fan / Propeller Hub rotation driven by engine state & throttle power
    if (safeDt > 0 && rig.fanOrPropHubs.length > 0) {
      const power = clamp(Number(f.power ?? 0), 0, 1.2);
      for (const hub of rig.fanOrPropHubs) {
        const engIdx = hub.userData?.engineIndex ?? 0;
        const engRunning = Array.isArray(f.engines) ? Boolean(f.engines[engIdx] ?? f.engines[0]) : Boolean(f.engineOn ?? (power > 0.01));
        if (engRunning) {
          const spinRadPerSec = 14 + power * 82;
          hub.rotation.z = (hub.rotation.z + spinRadPerSec * safeDt) % (Math.PI * 2);
        }
      }
    }

    return rig;
  }

  function auditModelMaterials(model) {
    const roles = new Set();
    if (!model || typeof model.traverse !== 'function') return [];
    model.traverse((n) => {
      if (!n || !n.isMesh || !n.material) return;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      for (const m of mats) {
        if (m && m.userData && m.userData.materialRole) roles.add(m.userData.materialRole);
      }
    });
    return [...roles];
  }

  return {
    REGISTRY_VERSION,
    BENCHMARK_CIVIL_IDS,
    APPROXIMATE_MODEL_NOTE,
    MATERIAL_PRESETS,
    CURATED_AIRCRAFT_METADATA,
    getAircraftMetadata,
    getMetadata: getAircraftMetadata,
    getAssetBudgetTable,
    enhanceCivilAircraftModel,
    updateCivilArticulation,
    auditModelMaterials
  };
});
