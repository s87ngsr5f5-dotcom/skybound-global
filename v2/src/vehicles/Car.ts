// 寫實級車輛 3D 視覺系統：Draco 真車精模裝配、多層金屬清漆、轉向/自轉雙樞軸輪組、底盤接觸軟陰影、台灣車牌與小黃頂燈
import * as THREE from 'three';
import { AssetStore } from '../engine/Assets.ts';
import type { CarSpec } from './catalog.ts';
import type { CarState, CarTuning } from './CarModel.ts';

let sharedContactShadowTex: THREE.CanvasTexture | null = null;

function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);
  ctx.save();
  ctx.translate(128, 256);
  ctx.scale(1, 1.88);
  const g = ctx.createRadialGradient(0, 0, 12, 0, 0, 120);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.58)');
  g.addColorStop(0.82, 'rgba(0, 0, 0, 0.20)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  sharedContactShadowTex = tex;
  return tex;
}

function makeTaiwanPlateTexture(text: string, isCommercialRed: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f5f7fa';
  ctx.fillRect(0, 0, 256, 112);
  ctx.strokeStyle = '#1f242c';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 104);

  // 台灣車牌頂部螺絲與字樣
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.arc(54, 18, 4.5, 0, Math.PI * 2);
  ctx.arc(202, 18, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isCommercialRed ? '#b91c1c' : '#111827';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TAIWAN', 128, 23);

  ctx.font = 'bold 54px "Bahnschrift", "Arial Narrow", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeTaxiSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 96);
  g.addColorStop(0, '#fff7cc');
  g.addColorStop(0.5, '#facc15');
  g.addColorStop(1, '#eab308');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 34px system-ui, "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAXI 計程車', 128, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface AssembledCarRig {
  root: THREE.Group;
  steerPivots: THREE.Group[];
  spinPivots: THREE.Group[];
  headlightMats: THREE.MeshStandardMaterial[];
  taillightMats: THREE.MeshStandardMaterial[];
}

type WheelSlot = 'FL' | 'FR' | 'RL' | 'RR';

function classifyWheelNode(name: string): { slot: WheelSlot; brakeOnly: boolean } | null {
  const low = name.toLowerCase();
  if (/^wheel_(fl|fr|rl|rr)$/i.test(name)) {
    const slot = name.slice(-2).toUpperCase() as WheelSlot;
    return { slot, brakeOnly: false };
  }
  const mPack = low.match(/_wheel_(fl|fr|rl|rr)_([a-z0-9]+)/i);
  if (mPack) {
    const slot = mPack[1].toUpperCase() as WheelSlot;
    const part = mPack[2].toLowerCase();
    const brakeOnly = part.includes('brake') || part.includes('axle') || part.includes('caliper');
    return { slot, brakeOnly };
  }
  if (/^roda_(de|dd|te|td)$/i.test(name)) {
    const code = low.slice(5);
    // rotY = PI 後：原模型 +Z 為車頭，左前 DE(+X,+Z) 旋轉 PI 後落於 (-X,-Z) = FL
    const slot: WheelSlot =
      code === 'de' ? 'FL' : code === 'dd' ? 'FR' : code === 'te' ? 'RL' : 'RR';
    return { slot, brakeOnly: false };
  }
  return null;
}

/** 為單網格車輪原位生成寫實 3D 立體十輻鍛造鋁合金輪圈、高圓度橡膠輪胎、金屬煞車碟盤與獨立烤漆卡鉗 */
function buildRealistic3DWheel(
  radius: number,
  width: number,
  isLeft: boolean,
  rimHex: number,
  caliperHex: number
): { spinUnit: THREE.Group; caliperUnit: THREE.Group } {
  const spinUnit = new THREE.Group();
  const caliperUnit = new THREE.Group();
  const outSign = isLeft ? -1 : 1;

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x181b20,
    roughness: 0.84,
    metalness: 0.06
  });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: rimHex,
    roughness: 0.18,
    metalness: 0.86,
    clearcoat: 0.75,
    envMapIntensity: 1.35
  });
  const discMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.32,
    metalness: 0.82
  });
  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: caliperHex,
    roughness: 0.22,
    metalness: 0.32,
    clearcoat: 0.9
  });

  // 圓潤輪胎胎體與胎壁導角
  const tireCore = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width * 0.82, 32).rotateZ(Math.PI / 2),
    tireMat
  );
  tireCore.castShadow = true;
  spinUnit.add(tireCore);
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.84, radius * 0.16, 12, 32).rotateY(Math.PI / 2),
      tireMat
    );
    shoulder.position.x = s * (width * 0.34);
    spinUnit.add(shoulder);
  }

  // 鋁合金輪輞外唇與深凹輪桶
  const rimR = radius * 0.7;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR, rimR, width * 0.88, 28, 1, true).rotateZ(Math.PI / 2),
    rimMat
  );
  const outerLip = new THREE.Mesh(
    new THREE.TorusGeometry(rimR, radius * 0.036, 10, 28).rotateY(Math.PI / 2),
    rimMat
  );
  outerLip.position.x = outSign * (width * 0.42);
  const centerHub = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.26, rimR * 0.3, width * 0.22, 18).rotateZ(Math.PI / 2),
    rimMat
  );
  centerHub.position.x = outSign * (width * 0.32);
  spinUnit.add(barrel, outerLip, centerHub);

  // 10 根立體雙叉鍛造輪輻
  const spokeLen = rimR * 0.86;
  const spokeGeo = new THREE.BoxGeometry(width * 0.08, spokeLen, radius * 0.055);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.set(
      outSign * (width * 0.36),
      Math.cos(ang) * (spokeLen * 0.48),
      Math.sin(ang) * (spokeLen * 0.48)
    );
    spoke.rotation.x = -ang;
    spinUnit.add(spoke);
  }

  // 內部通風金屬煞車碟盤（隨輪滾動）与烤漆煞車卡鉗（僅隨轉向樞軸轉向、不隨輪自轉）
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.76, rimR * 0.76, width * 0.1, 24).rotateZ(Math.PI / 2),
    discMat
  );
  disc.position.x = outSign * (width * 0.16);
  spinUnit.add(disc);

  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.26, rimR * 0.46, rimR * 0.28),
    caliperMat
  );
  caliper.position.set(outSign * (width * 0.18), rimR * 0.12, rimR * 0.52);
  caliperUnit.add(caliper);

  return { spinUnit, caliperUnit };
}

/**
 * 將載入的原始高精度 GLB 統一組裝為寫實級真車 Rig：
 * 1. 修正朝向至 -Z 為車頭，縮放至真實車長並貼地 y = 0；
 * 2. 升級多層金屬清漆 MeshPhysicalMaterial、鍍膜高反光車窗玻璃、消光輪胎橡膠；
 * 3. 自動重組四輪轉向樞軸與滾動樞軸（卡鉗只轉向不隨輪胎滾動）；
 * 4. 裝配車底柔和 AO 接觸陰影、前後立體台灣車牌與小黃計程車發光頂燈。
 */
export function assembleRealisticCar(rawGlb: THREE.Group, spec: CarSpec): AssembledCarRig {
  const root = new THREE.Group();
  root.name = `RealisticCar_${spec.id}`;

  const paintRe = new RegExp(spec.paintPattern, 'i');
  const tailRe = new RegExp(spec.tailPattern, 'i');
  const headRe = new RegExp(spec.headPattern, 'i');
  const hideRe = spec.hidePattern ? new RegExp(spec.hidePattern, 'i') : null;

  const headlightMats: THREE.MeshStandardMaterial[] = [];
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  const upgradedMap = new Map<THREE.Material, THREE.Material>();

  // 第一步：隱藏舊平面假陰影及指定越野附加件，並升級所有材質為寫實物理清漆材質
  rawGlb.traverse((obj) => {
    const nm = (obj.name || '').toLowerCase();
    if (nm.includes('sombra') || (hideRe && hideRe.test(nm))) {
      obj.visible = false;
      return;
    }
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const parentNm = (obj.parent?.name || '').toLowerCase();
    const inHoodGroup = nm.startsWith('capo') || parentNm.startsWith('capo');
    const inBodyGroup = nm.startsWith('carroceria') || parentNm.startsWith('carroceria');
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats = mats.map((src) => {
      if (!src) return src;
      const rawMatName = (src.name || '').toLowerCase();
      // 隱藏平面假陰影、引擎蓋外掛 4 燈黑盒與車頂拉力小風口，還原純淨流線原廠引擎蓋與車頂
      if (
        rawMatName.includes('sombra') ||
        rawMatName === 'luz' ||
        (inHoodGroup && rawMatName !== 'carroceria')
      ) {
        mesh.visible = false;
        return src;
      }
      if (inBodyGroup && (rawMatName === 'preto' || rawMatName === 'pintura') && mesh.geometry) {
        mesh.geometry.computeBoundingBox();
        if (mesh.geometry.boundingBox && mesh.geometry.boundingBox.min.y > 1.3) {
          mesh.visible = false;
          return src;
        }
      }
      const cached = upgradedMap.get(src);
      if (cached) return cached;

      const mName = (src.name || '').toLowerCase();
      const std = src as THREE.MeshStandardMaterial;

      // 尾燈發光玻璃
      if (tailRe.test(mName)) {
        const tm = new THREE.MeshPhysicalMaterial({
          color: 0xb91c1c,
          emissive: 0xff1e1e,
          emissiveIntensity: 1.35,
          roughness: 0.12,
          metalness: 0.1,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04
        });
        tm.name = src.name;
        taillightMats.push(tm);
        upgradedMap.set(src, tm);
        return tm;
      }

      // 頭燈透鏡與日行燈
      if (headRe.test(mName)) {
        const hm = new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          emissive: 0xfff3d1,
          emissiveIntensity: 1.15,
          roughness: 0.08,
          metalness: 0.15,
          clearcoat: 1.0
        });
        hm.name = src.name;
        headlightMats.push(hm);
        upgradedMap.set(src, hm);
        return hm;
      }

      // 車窗與擋風玻璃（深色高反射鍍膜玻璃，同時保留適當透度呈現真車座椅內裝）
      if (/glass|vidro|canopy|windshield/i.test(mName)) {
        const gm = new THREE.MeshPhysicalMaterial({
          color: 0x0d1824,
          roughness: 0.04,
          metalness: 0.18,
          clearcoat: 1.0,
          clearcoatRoughness: 0.02,
          transparent: true,
          opacity: 0.84,
          depthWrite: true,
          envMapIntensity: 1.65
        });
        gm.name = src.name;
        upgradedMap.set(src, gm);
        return gm;
      }

      // 主車身多層金屬汽車清漆（對帶原廠拉花貼圖的轎車/掀背車剝離舊貼圖，展現 100% 純淨高飽和清漆）
      if (paintRe.test(mName) && !/accent|trim|carbon|chrome|interior/i.test(mName)) {
        const stripLegacyDecal = /carroceria|pintura/i.test(mName);
        const pm = new THREE.MeshPhysicalMaterial({
          color: spec.colorHint,
          map: stripLegacyDecal ? null : (std.map ?? null),
          normalMap: std.normalMap ?? null,
          roughness: spec.isTaxi ? 0.16 : 0.13,
          metalness: spec.isTaxi ? 0.24 : 0.66,
          clearcoat: 1.0,
          clearcoatRoughness: 0.035,
          reflectivity: 0.95,
          envMapIntensity: 1.38
        });
        pm.name = src.name;
        upgradedMap.set(src, pm);
        return pm;
      }

      // 輪胎消光橡膠
      if (/tire|tyre|tread|rubber|roda/i.test(mName)) {
        const isComboWheel = /roda/i.test(mName);
        const rm = new THREE.MeshStandardMaterial({
          color: isComboWheel ? 0x2a2f37 : 0x1a1d22,
          map: std.map ?? null,
          roughness: isComboWheel ? 0.52 : 0.84,
          metalness: isComboWheel ? 0.35 : 0.05,
          envMapIntensity: 0.75
        });
        rm.name = src.name;
        upgradedMap.set(src, rm);
        return rm;
      }

      // 煞車卡鉗專屬烤漆（Brembo 紅／Porsche 黃）
      if (/brake/i.test(nm) && !/disc/i.test(mName)) {
        const bm = new THREE.MeshPhysicalMaterial({
          color: spec.caliperColor,
          roughness: 0.22,
          metalness: 0.35,
          clearcoat: 0.9
        });
        return bm;
      }

      // 鍛造輪圈、鍍鉻與煞車碟盤
      if (/rim|spoke|chrome|cromo|metal|disc|nut|cap/i.test(mName)) {
        const mm = new THREE.MeshPhysicalMaterial({
          color: /disc/i.test(mName) ? 0xcbd5e1 : 0xdbe2ea,
          map: std.map ?? null,
          roughness: 0.18,
          metalness: 0.88,
          clearcoat: 0.6,
          envMapIntensity: 1.35
        });
        mm.name = src.name;
        upgradedMap.set(src, mm);
        return mm;
      }

      // 碳纖維與深色空力套件
      if (/carbon|trim|intake|diffuser|void|preto|secundaria|caixa/i.test(mName)) {
        const cm = new THREE.MeshPhysicalMaterial({
          color: spec.accentColor,
          roughness: 0.34,
          metalness: 0.36,
          clearcoat: 0.42,
          envMapIntensity: 0.95
        });
        cm.name = src.name;
        upgradedMap.set(src, cm);
        return cm;
      }

      if (std instanceof THREE.MeshStandardMaterial) {
        std.envMapIntensity = 1.1;
      }
      upgradedMap.set(src, src);
      return src;
    });
    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
  });

  // 第二步：對齊車頭至 -Z 並縮放至真實公尺尺寸
  const rotHolder = new THREE.Group();
  rawGlb.rotation.y = spec.rotY;
  rotHolder.add(rawGlb);
  rotHolder.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(rotHolder);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  if (rawSize.x > 0.2 && rawSize.y > 0.2 && rawSize.z > 0.2) {
    const sZ = spec.targetLength / rawSize.z;
    const clampScale = (target: number) => Math.max(sZ * 0.88, Math.min(sZ * 1.12, target));
    rotHolder.scale.set(
      clampScale(spec.targetWidth / rawSize.x),
      clampScale(spec.targetHeight / rawSize.y),
      sZ
    );
    rotHolder.updateMatrixWorld(true);
  }

  const scaledBox = new THREE.Box3().setFromObject(rotHolder);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  rotHolder.position.x -= center.x;
  rotHolder.position.y -= scaledBox.min.y;
  rotHolder.position.z -= center.z;
  root.add(rotHolder);
  root.updateMatrixWorld(true);

  // 第三步：自動重組四輪獨立轉向與滾動樞軸（確保繞真實輪心轉動、零偏擺）
  const wheelBuckets: Record<WheelSlot, { spin: THREE.Object3D[]; brake: THREE.Object3D[] }> = {
    FL: { spin: [], brake: [] },
    FR: { spin: [], brake: [] },
    RL: { spin: [], brake: [] },
    RR: { spin: [], brake: [] }
  };
  const candidates: { obj: THREE.Object3D; slot: WheelSlot; brakeOnly: boolean }[] = [];
  rawGlb.traverse((obj) => {
    if (!obj.name) return;
    const cls = classifyWheelNode(obj.name);
    if (cls) candidates.push({ obj, slot: cls.slot, brakeOnly: cls.brakeOnly });
  });
  // 若父節點已入列（如 wheel_fl），避免重複收集其內部子節點
  const pickedSet = new Set(candidates.map((c) => c.obj));
  for (const c of candidates) {
    let anc = c.obj.parent;
    let covered = false;
    while (anc) {
      if (pickedSet.has(anc)) {
        covered = true;
        break;
      }
      anc = anc.parent;
    }
    if (covered) continue;
    if (c.brakeOnly) wheelBuckets[c.slot].brake.push(c.obj);
    else wheelBuckets[c.slot].spin.push(c.obj);
  }

  const steerPivots: THREE.Group[] = [];
  const spinPivots: THREE.Group[] = [];

  for (const slot of ['FL', 'FR', 'RL', 'RR'] as const) {
    const bucket = wheelBuckets[slot];
    const allParts = [...bucket.spin, ...bucket.brake];
    if (!allParts.length) continue;

    const wBox = new THREE.Box3();
    for (const p of (bucket.spin.length ? bucket.spin : allParts)) {
      wBox.expandByObject(p);
    }
    const wSize = new THREE.Vector3();
    wBox.getSize(wSize);
    const pivotCenter = new THREE.Vector3();
    wBox.getCenter(pivotCenter);
    root.worldToLocal(pivotCenter);

    const steerGrp = new THREE.Group();
    steerGrp.name = `WheelSteer_${slot}`;
    steerGrp.position.copy(pivotCenter);
    root.add(steerGrp);

    const spinGrp = new THREE.Group();
    spinGrp.name = `WheelSpin_${slot}`;
    steerGrp.add(spinGrp);
    root.updateMatrixWorld(true);

    const isLegacySingleMeshWheel = allParts.some((p) => /^roda_/i.test(p.name));
    if (isLegacySingleMeshWheel) {
      for (const p of allParts) p.visible = false;
      const wRadius = Math.max(0.28, Math.min(0.39, Math.max(wSize.y, wSize.z) * 0.5));
      const wWidth = Math.max(0.21, Math.min(0.3, wSize.x * 0.95));
      const rimHex = spec.id === 'civic_typer' ? 0x2b313b : 0xdbe2ea;
      const built = buildRealistic3DWheel(
        wRadius,
        wWidth,
        slot === 'FL' || slot === 'RL',
        rimHex,
        spec.caliperColor
      );
      steerGrp.add(built.caliperUnit);
      spinGrp.add(built.spinUnit);
    } else {
      for (const b of bucket.brake) steerGrp.attach(b);
      for (const s of bucket.spin) spinGrp.attach(s);
    }

    if (slot === 'FL' || slot === 'FR') steerPivots.push(steerGrp);
    spinPivots.push(spinGrp);
  }

  // 第四步：車底柔和 AO 接觸陰影（徹底消除載具漂浮感）
  const finalBox = new THREE.Box3().setFromObject(rotHolder);
  const fSize = new THREE.Vector3();
  finalBox.getSize(fSize);

  const shadowGeo = new THREE.PlaneGeometry(fSize.x * 1.18, fSize.z * 1.12);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.022;
  shadowMesh.renderOrder = 1;
  root.add(shadowMesh);

  // 第五步：前後台灣立體車牌
  const plateTex = makeTaiwanPlateTexture(spec.plateNumber, Boolean(spec.isTaxi));
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.35,
    metalness: 0.12
  });
  const plateFrameMat = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.5, metalness: 0.3 });
  for (const dir of [-1, 1]) {
    const pHolder = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.175, 0.018), plateFrameMat);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.16), plateMat);
    face.position.z = 0.011;
    pHolder.add(frame, face);
    const zPos = dir < 0 ? finalBox.min.z - 0.008 : finalBox.max.z + 0.008;
    pHolder.position.set(0, Math.max(0.34, fSize.y * 0.33), zPos);
    if (dir < 0) pHolder.rotation.y = Math.PI;
    root.add(pHolder);
  }

  // 第六步：Civic Type R 碳纖維運動擾流尾翼／正港台灣小黃計程車專屬發光車頂燈箱
  if (spec.id === 'civic_typer') {
    const carbonWingMat = new THREE.MeshPhysicalMaterial({
      color: 0x16191f,
      roughness: 0.24,
      metalness: 0.45,
      clearcoat: 0.85
    });
    const wingGrp = new THREE.Group();
    const wingY = finalBox.max.y - 0.02;
    const wingZ = finalBox.max.z - 0.32;
    const mainFoil = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.036, 0.24), carbonWingMat);
    mainFoil.position.set(0, wingY, wingZ);
    mainFoil.rotation.x = 0.09;
    wingGrp.add(mainFoil);
    for (const side of [-1, 1]) {
      const stay = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.14), carbonWingMat);
      stay.position.set(side * 0.46, wingY - 0.09, wingZ + 0.01);
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.16, 0.28), carbonWingMat);
      endplate.position.set(side * 0.74, wingY - 0.01, wingZ + 0.01);
      wingGrp.add(stay, endplate);
    }
    root.add(wingGrp);
  }

  if (spec.isTaxi) {
    const signTex = makeTaxiSignTexture();
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xffd24c,
      emissiveIntensity: 0.95,
      roughness: 0.25
    });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.45, metalness: 0.4 });
    const lampGroup = new THREE.Group();
    lampGroup.position.set(0, finalBox.max.y + 0.01, -0.08);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.19), baseMat);
    const lampBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.15), new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      roughness: 0.22
    }));
    lampBody.position.y = 0.075;
    const faceF = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.115), signMat);
    faceF.position.set(0, 0.075, -0.077);
    faceF.rotation.y = Math.PI;
    const faceB = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.115), signMat);
    faceB.position.set(0, 0.075, 0.077);
    lampGroup.add(plinth, lampBody, faceF, faceB);
    root.add(lampGroup);
    headlightMats.push(signMat);
  }

  return {
    root,
    steerPivots,
    spinPivots,
    headlightMats,
    taillightMats
  };
}

export class CarVisual {
  readonly group = new THREE.Group();
  readonly fxGroup = new THREE.Group();
  spec: CarSpec;
  private rig: AssembledCarRig | null = null;
  private currentTuning: CarTuning | null = null;
  private readonly headSpotL: THREE.SpotLight;
  private readonly headSpotR: THREE.SpotLight;
  private readonly headTargetL = new THREE.Object3D();
  private readonly headTargetR = new THREE.Object3D();
  private readonly nitroFlameL: THREE.Mesh;
  private readonly nitroFlameR: THREE.Mesh;
  private readonly smokeMesh: THREE.InstancedMesh;
  private readonly smokePool: Array<{
    x: number; y: number; z: number;
    vx: number; vy: number; vz: number;
    age: number; life: number; size: number;
  }> = [];
  private smokeCursor = 0;
  private smokeSpawnAccum = 0;
  private fxElapsed = 0;
  private loadSeq = 0;

  constructor(spec: CarSpec) {
    this.spec = spec;
    this.group.name = 'PlayerCar';
    this.fxGroup.name = 'PlayerCarFX';

    // 真實左右雙車頭燈光束（照亮武嶺黃昏與九份雨夜濕柏油路面）
    this.headSpotL = new THREE.SpotLight(0xfff2d8, 0, 68, Math.PI * 0.21, 0.52, 1.3);
    this.headSpotR = new THREE.SpotLight(0xfff2d8, 0, 68, Math.PI * 0.21, 0.52, 1.3);
    this.headSpotL.position.set(-0.66, 0.68, -2.05);
    this.headSpotR.position.set(0.66, 0.68, -2.05);
    this.headTargetL.position.set(-0.8, 0.12, -28);
    this.headTargetR.position.set(0.8, 0.12, -28);
    this.group.add(this.headSpotL, this.headSpotR, this.headTargetL, this.headTargetR);
    this.headSpotL.target = this.headTargetL;
    this.headSpotR.target = this.headTargetR;

    // 雙排氣管氮氣藍金回火尾焰（Shift 增壓時高速閃爍噴射）
    const flameGeo = new THREE.ConeGeometry(0.11, 0.92, 8);
    flameGeo.rotateX(Math.PI * 0.5);
    flameGeo.translate(0, 0, 0.46);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.nitroFlameL = new THREE.Mesh(flameGeo, flameMat);
    this.nitroFlameR = new THREE.Mesh(flameGeo, flameMat);
    this.nitroFlameL.position.set(-0.46, 0.28, 2.15);
    this.nitroFlameR.position.set(0.46, 0.28, 2.15);
    this.nitroFlameL.visible = false;
    this.nitroFlameR.visible = false;
    this.group.add(this.nitroFlameL, this.nitroFlameR);

    // 漂移雙後輪實時立體胎煙粒子池（36 顆零 GC 實例化柔霧球）
    const smokeCount = 36;
    const smokeGeo = new THREE.IcosahedronGeometry(0.48, 1);
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.34,
      depthWrite: false
    });
    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, smokeCount);
    this.smokeMesh.frustumCulled = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < smokeCount; i++) {
      this.smokePool.push({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, age: 99, life: 1, size: 1 });
      this.smokeMesh.setMatrixAt(i, zero);
    }
    this.smokeMesh.instanceMatrix.needsUpdate = true;
    this.fxGroup.add(this.smokeMesh);
  }

  async loadSpec(spec: CarSpec, assets: AssetStore): Promise<void> {
    this.spec = spec;
    const seq = ++this.loadSeq;
    try {
      const glb = await assets.loadGlb(spec.glb);
      if (seq !== this.loadSeq) return;
      this.clearModel();
      this.rig = assembleRealisticCar(glb, spec);
      this.group.add(this.rig.root);
      if (this.currentTuning) this.applyTuning(this.currentTuning);
    } catch (err) {
      console.warn('Car GLB load failed:', err);
    }
  }

  /** 即時套用改裝車漆、輪框顏色與底盤高低姿態 */
  applyTuning(tuning: CarTuning): void {
    this.currentTuning = { ...tuning };
    if (!this.rig) return;
    const paintCol = tuning.paintHex ? new THREE.Color(tuning.paintHex) : new THREE.Color(this.spec.colorHint);
    const rimCol = tuning.rimHex ? new THREE.Color(tuning.rimHex) : null;

    this.rig.root.position.y = Math.max(-0.045, Math.min(0.08, tuning.rideHeightOffset));

    this.rig.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = obj.material;
      if (mat instanceof THREE.MeshPhysicalMaterial && mat.clearcoat > 0.5 && !mat.transparent) {
        if (!mat.userData.origColor) mat.userData.origColor = mat.color.clone();
        const lum = mat.color.r * 0.3 + mat.color.g * 0.59 + mat.color.b * 0.11;
        if (lum > 0.08 || mat.userData.isCustomPaint) {
          mat.color.copy(tuning.paintHex ? paintCol : (mat.userData.origColor as THREE.Color));
          mat.userData.isCustomPaint = true;
        }
      } else if (
        mat instanceof THREE.MeshStandardMaterial &&
        mat.metalness >= 0.72 &&
        mat.roughness <= 0.35 &&
        !this.rig!.headlightMats.includes(mat) &&
        !this.rig!.taillightMats.includes(mat)
      ) {
        if (!mat.userData.origRimColor) mat.userData.origRimColor = mat.color.clone();
        mat.color.copy(rimCol ?? (mat.userData.origRimColor as THREE.Color));
      }
    });
  }

  sync(st: CarState, lightsOn: boolean, dt = 1 / 60): void {
    this.fxElapsed += dt;
    this.group.position.set(st.x, st.y, st.z);
    this.group.rotation.order = 'YXZ';
    this.group.rotation.set(st.pitch, -st.heading, -st.roll);

    if (this.rig) {
      for (const sp of this.rig.steerPivots) {
        sp.rotation.y = -st.steerAngle;
      }
      for (const wp of this.rig.spinPivots) {
        wp.rotation.x = -st.wheelSpin;
      }
      for (const m of this.rig.headlightMats) {
        m.emissiveIntensity = lightsOn ? 2.1 : 0.35;
      }
      for (const m of this.rig.taillightMats) {
        m.emissiveIntensity = st.braking ? 3.4 : lightsOn ? 1.85 : 0.55;
      }
    }

    // 氮氣雙排氣管尾焰脈動
    const halfLen = this.spec.targetLength * 0.48;
    this.nitroFlameL.visible = st.boosting;
    this.nitroFlameR.visible = st.boosting;
    if (st.boosting) {
      const flick = 0.85 + Math.sin(this.fxElapsed * 55) * 0.25 + Math.cos(this.fxElapsed * 91) * 0.12;
      this.nitroFlameL.position.set(-0.44, 0.28, halfLen);
      this.nitroFlameR.position.set(0.44, 0.28, halfLen);
      this.nitroFlameL.scale.set(0.95, 0.95, flick * 1.25);
      this.nitroFlameR.scale.set(0.95, 0.95, flick * 1.15);
    }

    // 漂移雙後輪實時胎煙生成與演進
    if (st.drifting && st.driftIntensity > 0.08) {
      this.smokeSpawnAccum += dt * (18 + st.driftIntensity * 28);
      while (this.smokeSpawnAccum >= 1) {
        this.smokeSpawnAccum -= 1;
        for (const wIdx of [2, 3]) {
          const w = st.wheels[wIdx];
          const p = this.smokePool[this.smokeCursor];
          this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;
          p.x = w.x + (Math.random() - 0.5) * 0.25;
          p.y = w.y + 0.22;
          p.z = w.z + (Math.random() - 0.5) * 0.25;
          p.vx = (Math.random() - 0.5) * 1.6;
          p.vy = 0.9 + Math.random() * 0.9;
          p.vz = (Math.random() - 0.5) * 1.6;
          p.age = 0;
          p.life = 0.65 + Math.random() * 0.45;
          p.size = 0.45 + st.driftIntensity * 0.45;
        }
      }
    }

    const dummy = new THREE.Object3D();
    let anySmoke = false;
    for (let i = 0; i < this.smokePool.length; i++) {
      const p = this.smokePool[i];
      if (p.age < p.life) {
        anySmoke = true;
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const frac = p.age / p.life;
        const s = p.size * (0.6 + frac * 2.1) * (1 - Math.max(0, (frac - 0.68) / 0.32));
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(Math.max(0, s));
        dummy.rotation.set(frac * 2, frac * 3, 0);
        dummy.updateMatrix();
        this.smokeMesh.setMatrixAt(i, dummy.matrix);
      } else if (p.y > -900) {
        p.y = -999;
        dummy.position.set(0, -999, 0);
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        this.smokeMesh.setMatrixAt(i, dummy.matrix);
      }
    }
    if (anySmoke || st.drifting) this.smokeMesh.instanceMatrix.needsUpdate = true;

    const beamPower = lightsOn ? 115 : 0;
    this.headSpotL.intensity = beamPower;
    this.headSpotR.intensity = beamPower;
  }

  private clearModel(): void {
    if (this.rig) {
      this.group.remove(this.rig.root);
      this.rig = null;
    }
  }
}
