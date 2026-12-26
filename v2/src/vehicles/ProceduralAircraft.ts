// 高保真寫實飛機 3D 曲面建模器：
// 超橢圓放樣機身（76×48 平滑曲面）、曲面貼合駕駛艙風擋與銀框、1024px 蒙皮塗裝與面板凹凸貼圖、
// 超臨界後掠翼型剖面機翼、鯊鰭小翼/787上翹翼、22片扭轉渦扇葉片引擎、多輪液壓起落架、F-16V 氣泡座艙與後燃器尾焰
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/math.ts';
import type { AircraftSpec } from './catalog.ts';

export interface BuiltAircraftRig {
  root: THREE.Group;
  fans: THREE.Object3D[];
  mainRotor: THREE.Object3D | null;
  tailRotor: THREE.Object3D | null;
  rotorBlur: THREE.Mesh | null;
  gearNodes: THREE.Object3D[];
  strobeMats: THREE.MeshBasicMaterial[];
  beaconMats: THREE.MeshBasicMaterial[];
  afterburnerMesh: THREE.Mesh | null;
}

interface HullSection {
  rx: number;
  ryTop: number;
  ryBot: number;
  yOff: number;
  pTop: number;
  pBot: number;
}

function evalAirlinerSection(zNorm: number, isWidebody: boolean): HullSection {
  // zNorm ∈ [-1 (機鼻尖端), +1 (機尾尖端)]
  const rBase = isWidebody ? 2.88 : 1.98;
  let rx = rBase;
  let ryTop = rBase * 1.03;
  let ryBot = rBase * 0.99;
  let yOff = 0;
  let pTop = 2.06;
  let pBot = 2.04;

  const noseEnd = isWidebody ? -0.70 : -0.68;
  const tailStart = isWidebody ? 0.50 : 0.48;

  if (zNorm < noseEnd) {
    const t = clamp((zNorm + 1) / (noseEnd + 1), 0, 1);
    // 流線機鼻雷達罩與風擋斜坡平滑過渡（B787 更圓潤修長、A320 略帶經典鼻錐階梯曲線）
    const profile = isWidebody ? Math.pow(t, 0.54) : Math.pow(t, 0.50) * (0.94 + 0.06 * smoothstep(0.32, 0.68, t));
    rx = 0.04 + (rBase - 0.04) * profile;
    ryTop = 0.04 + (rBase * 1.03 - 0.04) * Math.pow(t, isWidebody ? 0.56 : 0.58);
    ryBot = 0.04 + (rBase * 0.99 - 0.04) * Math.pow(t, 0.50);
    yOff = lerp(isWidebody ? -0.58 : -0.44, 0, Math.pow(t, 0.72));
  } else if (zNorm > tailStart) {
    const t = clamp((zNorm - tailStart) / (1 - tailStart), 0, 1);
    const shrink = 1 - Math.pow(t, 1.32) * 0.955;
    rx = Math.max(0.08, rBase * shrink);
    ryTop = Math.max(0.11, rBase * 1.03 * (1 - Math.pow(t, 1.38) * 0.92));
    ryBot = Math.max(0.08, rBase * 0.99 * Math.pow(1 - t, 1.18) + 0.07);
    // 經典民航機上翹尾椎（Upswept Tailcone）
    yOff = (isWidebody ? 1.35 : 0.92) * Math.pow(t, 1.32);
  }

  // 翼根腹部整流鼓包（Wing-to-Body Belly Fairing）
  const fairing = smoothstep(-0.26, -0.10, zNorm) * (1 - smoothstep(0.14, 0.30, zNorm));
  ryBot += fairing * (isWidebody ? 0.36 : 0.24);
  rx += fairing * (isWidebody ? 0.14 : 0.10);
  pBot = lerp(2.04, 2.48, fairing);

  return { rx, ryTop, ryBot, yOff, pTop, pBot };
}

function airlinerSkinPoint(z: number, halfLen: number, phi: number, isWidebody: boolean, offset = 0): [number, number, number] {
  const s = evalAirlinerSection(z / halfLen, isWidebody);
  // phi = 0 為底部 (-Y), PI/2 為右側 (+X), PI 為機背 (+Y), 3PI/2 為左側 (-X)
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  const isTop = cosP < 0;
  const ry = isTop ? s.ryTop : s.ryBot;
  const pow = isTop ? s.pTop : s.pBot;
  const exp = 2 / pow;
  const x = Math.sign(sinP) * Math.pow(Math.abs(sinP), exp) * (s.rx + offset);
  const y = s.yOff - Math.sign(cosP) * Math.pow(Math.abs(cosP), exp) * (ry + offset);
  return [x, y, z];
}

function buildFuselageGeometry(halfLen: number, isWidebody: boolean, rings = 76, slices = 48): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = slices + 1;

  for (let r = 0; r <= rings; r++) {
    // 在機鼻與機尾加密環段，確保鼻錐極度圓滑無稜角
    const rawU = r / rings;
    const u = rawU < 0.25 ? Math.pow(rawU / 0.25, 1.35) * 0.25 : rawU;
    const z = lerp(-halfLen, halfLen, u);
    for (let j = 0; j <= slices; j++) {
      const v = j / slices;
      const phi = v * Math.PI * 2;
      const [x, y, zz] = airlinerSkinPoint(z, halfLen, phi, isWidebody);
      pos.push(x, y, zz);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let j = 0; j < slices; j++) {
      const a = r * stride + j;
      const b = a + stride;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** 沿機身外表面貼合生成曲面風擋玻璃面板（杜絕平面穿模或凹洞） */
function buildConformalPanel(
  z0: number,
  z1: number,
  phi0: number,
  phi1: number,
  halfLen: number,
  isWidebody: boolean,
  offset: number,
  steps = 7
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const tz = i / steps;
    const z = lerp(z0, z1, tz);
    for (let j = 0; j <= steps; j++) {
      const tp = j / steps;
      const phi = lerp(phi0, phi1, tp);
      const [x, y, zz] = airlinerSkinPoint(z, halfLen, phi, isWidebody, offset);
      pos.push(x, y, zz);
      if (i > 0 && j > 0) {
        const a = i * (steps + 1) + j;
        const b = a - (steps + 1);
        // 確保外法線嚴格朝向機身外側 (+Y/+X)，避免背面剔除導致駕駛艙風擋隱形
        idx.push(b - 1, b, a - 1, b, a, a - 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function makeAirlinerSkinTextures(isWidebody: boolean): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  tailMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const colC = document.createElement('canvas');
  colC.width = w;
  colC.height = h;
  const ctx = colC.getContext('2d')!;

  const bmpC = document.createElement('canvas');
  bmpC.width = w;
  bmpC.height = h;
  const btx = bmpC.getContext('2d')!;
  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, w, h);

  // 珍珠白機身基底
  ctx.fillStyle = '#f3f6fa';
  ctx.fillRect(0, 0, w, h);

  // 機腹淺金屬灰包覆（v ∈ [0, 0.16] 與 [0.84, 1.0] 對應 phi=0 機腹）
  ctx.fillStyle = '#cfd7e0';
  ctx.fillRect(0, 0, w, h * 0.155);
  ctx.fillRect(0, h * 0.845, w, h * 0.155);

  // 蒙皮鋁合金縱橫接縫線（提升近看真實金屬工藝質感）
  btx.strokeStyle = '#6d6d6d';
  btx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(120, 134, 150, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 40; x < w; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    btx.beginPath();
    btx.moveTo(x, 0);
    btx.lineTo(x, h);
    btx.stroke();
  }
  for (let y = 16; y < h; y += 28) {
    btx.beginPath();
    btx.moveTo(0, y);
    btx.lineTo(w, y);
    btx.stroke();
  }

  // 機鼻雷達罩防雷分界線
  ctx.strokeStyle = 'rgba(90, 102, 118, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(58, 0);
  ctx.lineTo(58, h);
  ctx.stroke();

  // 雙側優雅航空彩繪腰線（v = 0.25 為右側機身中線，v = 0.75 為左側機身中線）
  const primaryStripe = isWidebody ? '#0f4c81' : '#1e293b';
  const accentStripe = isWidebody ? '#14b8a6' : '#d4a853';

  for (const sideV of [0.25, 0.75]) {
    const cy = sideV * h;
    const sign = sideV < 0.5 ? 1 : -1;
    // 流線雙色腰帶
    ctx.fillStyle = primaryStripe;
    ctx.fillRect(110, cy + sign * 16, w - 160, 7);
    ctx.fillStyle = accentStripe;
    ctx.fillRect(110, cy + sign * 24, w - 180, 4);

    // 整排深邃立體客艙橢圓舷窗（含銀灰外框與遮陽板隨機細節）
    const winCount = isWidebody ? 42 : 32;
    const xStart = 178;
    const xEnd = 835;
    const step = (xEnd - xStart) / winCount;
    for (let i = 0; i < winCount; i++) {
      // 跳過艙門位置
      if (i === 10 || (isWidebody && i === 26)) continue;
      const wx = xStart + i * step;
      const wy = cy - sign * 3;
      ctx.fillStyle = '#bcc6d2';
      ctx.beginPath();
      ctx.roundRect(wx - 3.6, wy - 5.6, 7.2, 11.2, 3.2);
      ctx.fill();

      const wg = ctx.createLinearGradient(wx, wy - 4.5, wx, wy + 4.5);
      wg.addColorStop(0, '#09131f');
      wg.addColorStop(0.55, '#1e3a5f');
      wg.addColorStop(1, '#0f1d2e');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.roundRect(wx - 2.6, wy - 4.5, 5.2, 9.0, 2.4);
      ctx.fill();

      btx.fillStyle = '#555555';
      btx.fillRect(wx - 2.5, wy - 4.5, 5, 9);
    }

    // 前中後登機艙門輪廓框
    const doors = isWidebody ? [150, 342, 610, 852] : [152, 492, 850];
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    for (const dx of doors) {
      ctx.strokeRect(dx, cy - 12, 13, 25);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(dx + 4, cy - 7, 5, 6);
    }
  }

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.anisotropy = 4;

  // 垂直尾翼專屬航空公司塗裝紋理
  const tailC = document.createElement('canvas');
  tailC.width = 512;
  tailC.height = 512;
  const ttx = tailC.getContext('2d')!;
  const tg = ttx.createLinearGradient(0, 0, 512, 512);
  if (isWidebody) {
    tg.addColorStop(0, '#0a2e52');
    tg.addColorStop(0.55, '#0f5c8c');
    tg.addColorStop(1, '#0d9488');
  } else {
    tg.addColorStop(0, '#141c28');
    tg.addColorStop(0.65, '#1f2d40');
    tg.addColorStop(1, '#334155');
  }
  ttx.fillStyle = tg;
  ttx.fillRect(0, 0, 512, 512);
  // 金色/翠玉流線飛翼徽標
  ttx.strokeStyle = accentStripe;
  ttx.lineWidth = 18;
  ttx.beginPath();
  ttx.moveTo(70, 420);
  ttx.quadraticCurveTo(250, 240, 440, 95);
  ttx.stroke();
  ttx.lineWidth = 9;
  ttx.strokeStyle = '#f8fafc';
  ttx.beginPath();
  ttx.moveTo(110, 445);
  ttx.quadraticCurveTo(280, 290, 455, 155);
  ttx.stroke();

  const tailMap = new THREE.CanvasTexture(tailC);
  tailMap.colorSpace = THREE.SRGBColorSpace;
  tailMap.anisotropy = 8;

  return { map, bumpMap, tailMap };
}

/** 建構具真實超臨界翼型剖面（圓潤前緣、微拱上翼面、鋒利後緣、展向上翹與後掠角）的立體機翼 */
function buildAirfoilSurface(opts: {
  rootChord: number;
  tipChord: number;
  span: number;
  sweep: number;
  dihedral: number;
  flexCurve?: number;
  thicknessRatio?: number;
  mirrorX?: boolean;
  vertical?: boolean;
}): THREE.BufferGeometry {
  const spanSegs = 20;
  const profileSegs = 24;
  const tRatio = opts.thicknessRatio ?? 0.115;
  const flex = opts.flexCurve ?? 0;

  // 產生閉合翼型截面點 (s ∈ [0..1] 從後緣經上翼面繞前緣回下翼面後緣)
  const airfoil2D = (u: number): [number, number] => {
    const angle = u * Math.PI * 2;
    const xNorm = 0.5 * (1 + Math.cos(angle)); // 1 (TE) -> 0 (LE) -> 1 (TE)
    const yt =
      5 *
      tRatio *
      (0.2969 * Math.sqrt(Math.max(0, xNorm)) -
        0.126 * xNorm -
        0.3516 * xNorm * xNorm +
        0.2843 * xNorm * xNorm * xNorm -
        0.1036 * Math.pow(xNorm, 4));
    const camber = opts.vertical ? 0 : 0.018 * Math.sin(Math.PI * xNorm);
    const yNorm = angle <= Math.PI ? camber + yt : camber - yt * 0.82;
    return [xNorm - 0.32, yNorm]; // 0.32 為四分之一弦線基準
  };

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = profileSegs + 1;
  const sign = opts.mirrorX ? -1 : 1;

  for (let i = 0; i <= spanSegs; i++) {
    const t = i / spanSegs;
    const chord = lerp(opts.rootChord, opts.tipChord, t);
    const dist = t * opts.span;
    const zSweep = t * opts.sweep;
    const lift = dist * Math.tan(opts.dihedral) + flex * t * t;

    for (let j = 0; j <= profileSegs; j++) {
      const v = j / profileSegs;
      const [cx, cy] = airfoil2D(v);
      const localZ = cx * chord + zSweep;
      const localThick = cy * chord * lerp(1.0, 0.72, t);
      if (opts.vertical) {
        pos.push(localThick, dist, localZ);
      } else {
        pos.push(sign * dist, lift + localThick, localZ);
      }
      uvs.push(t, v);
    }
  }

  for (let i = 0; i < spanSegs; i++) {
    for (let j = 0; j < profileSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      if (opts.mirrorX) {
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      } else {
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** 建構高細分大涵道比渦扇發動機（含鍍鉻進氣唇口、吸音內襯、22 片扭轉旋轉風扇葉片、螺旋整流錐與尾噴管） */
function buildTurbofanEngine(radius: number, length: number, hullMat: THREE.Material): {
  engine: THREE.Group;
  fanRotor: THREE.Group;
} {
  const engine = new THREE.Group();
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 0.8,
    envMapIntensity: 1.5
  });
  const darkInletMat = new THREE.MeshStandardMaterial({
    color: 0x151921,
    roughness: 0.75,
    metalness: 0.25,
    side: THREE.DoubleSide
  });
  const bladeMat = new THREE.MeshPhysicalMaterial({
    color: 0x475569,
    metalness: 0.85,
    roughness: 0.24,
    envMapIntensity: 1.3
  });
  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    metalness: 0.78,
    roughness: 0.35
  });

  // 外短艙流線旋轉體（LatheGeometry 繞 Y 軸生成後轉至 Z 軸）
  const pts: THREE.Vector2[] = [];
  const segs = 22;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = lerp(-length * 0.48, length * 0.52, t);
    const crown = Math.sin(Math.pow(t, 0.78) * Math.PI);
    const r = radius * (0.84 + 0.19 * crown - 0.08 * t);
    pts.push(new THREE.Vector2(r, z));
  }
  const nacelleGeo = new THREE.LatheGeometry(pts, 36);
  nacelleGeo.rotateX(Math.PI / 2);
  const nacelle = new THREE.Mesh(nacelleGeo, hullMat);
  nacelle.castShadow = true;
  engine.add(nacelle);

  // 拋光鍍鉻進氣道唇口環
  const lip = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.84, radius * 0.085, 14, 36), chromeMat);
  lip.position.z = -length * 0.48;
  engine.add(lip);

  // 進氣道深色吸音內筒
  const duct = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.81, radius * 0.78, length * 0.52, 32, 1, true).rotateX(Math.PI / 2),
    darkInletMat
  );
  duct.position.z = -length * 0.22;
  engine.add(duct);

  // 22 片立體扭轉鈦合金風扇葉片 + 中心整流錐
  const fanRotor = new THREE.Group();
  fanRotor.position.z = -length * 0.26;
  const spinner = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.24, radius * 0.52, 24).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.4 })
  );
  spinner.position.z = -radius * 0.18;
  fanRotor.add(spinner);

  const bladeGeo = new THREE.BoxGeometry(radius * 0.09, radius * 0.62, 0.035);
  bladeGeo.translate(0, radius * 0.42, 0);
  const bladeCount = 22;
  for (let i = 0; i < bladeCount; i++) {
    const b = new THREE.Mesh(bladeGeo, bladeMat);
    const holder = new THREE.Group();
    holder.rotation.z = (i / bladeCount) * Math.PI * 2;
    b.rotation.y = 0.48; // 真實風扇攻角扭轉
    holder.add(b);
    fanRotor.add(holder);
  }
  engine.add(fanRotor);

  // 尾噴管與核心機排氣錐
  const coreNozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.46, radius * 0.64, length * 0.38, 28).rotateX(Math.PI / 2),
    exhaustMat
  );
  coreNozzle.position.z = length * 0.56;
  const plug = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.26, length * 0.34, 20).rotateX(Math.PI / 2),
    exhaustMat
  );
  plug.position.z = length * 0.78;
  engine.add(coreNozzle, plug);

  return { engine, fanRotor };
}

function buildLandingGearBogie(
  wheelRadius: number,
  pairs: 1 | 2,
  strutHeight: number,
  singleWheel = false
): THREE.Group {
  const g = new THREE.Group();
  const strutMat = new THREE.MeshPhysicalMaterial({
    color: singleWheel ? 0xf1f5f9 : 0xdbe2ea,
    metalness: singleWheel ? 0.45 : 0.88,
    roughness: 0.22,
    clearcoat: 0.6
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.86, metalness: 0.05 });
  const hubMat = new THREE.MeshStandardMaterial({
    color: singleWheel ? 0xf8fafc : 0xcbd5e1,
    roughness: 0.32,
    metalness: 0.72
  });

  // 主液壓減震支柱與斜撐桿
  const rTop = singleWheel ? 0.065 : 0.11;
  const rBot = singleWheel ? 0.08 : 0.13;
  const mainStrut = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, strutHeight, 14), strutMat);
  mainStrut.position.y = wheelRadius + strutHeight * 0.5;
  const brace = new THREE.Mesh(new THREE.CylinderGeometry(rTop * 0.55, rBot * 0.55, strutHeight * 0.82, 10), strutMat);
  brace.position.set(0, wheelRadius + strutHeight * 0.55, 0.24);
  brace.rotation.x = -0.38;
  g.add(mainStrut, brace);

  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelRadius * 0.56, 22).rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(wheelRadius * 0.52, wheelRadius * 0.52, wheelRadius * 0.59, 16).rotateZ(Math.PI / 2);

  if (singleWheel) {
    // 戰機單輪精緻輪叉結構
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.05, wheelRadius * 1.1, 0.09), strutMat);
    fork.position.set(wheelRadius * 0.42, wheelRadius * 1.35, 0);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.position.set(0, wheelRadius, 0);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.copy(tire.position);
    g.add(fork, tire, hub);
    return g;
  }

  const zOffsets = pairs === 2 ? [-wheelRadius * 1.18, wheelRadius * 1.18] : [0];
  for (const zo of zOffsets) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, wheelRadius * 2.1, 10).rotateZ(Math.PI / 2), strutMat);
    axle.position.set(0, wheelRadius, zo);
    g.add(axle);
    for (const side of [-1, 1]) {
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      tire.position.set(side * wheelRadius * 0.82, wheelRadius, zo);
      tire.castShadow = true;
      const hub = new THREE.Mesh(hubGeo, hubMat);
      hub.position.copy(tire.position);
      g.add(tire, hub);
    }
  }
  return g;
}

function buildAirlinerRig(isWidebody: boolean): BuiltAircraftRig {
  const root = new THREE.Group();
  const halfLen = isWidebody ? 31.2 : 18.8;
  const wingSpanHalf = isWidebody ? 29.8 : 17.8;
  const bodyCenterY = isWidebody ? 4.35 : 3.15;

  const { map, bumpMap, tailMap } = makeAirlinerSkinTextures(isWidebody);
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map,
    bumpMap,
    bumpScale: 0.012,
    roughness: 0.24,
    metalness: 0.14,
    clearcoat: 0.88,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.2
  });
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8dfe8,
    bumpMap,
    bumpScale: 0.008,
    roughness: 0.38,
    metalness: 0.2,
    clearcoat: 0.45,
    envMapIntensity: 0.92
  });
  const tailFinMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tailMap,
    roughness: 0.24,
    metalness: 0.18,
    clearcoat: 0.88,
    envMapIntensity: 1.2
  });
  const cockpitGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x091422,
    roughness: 0.04,
    metalness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.85
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.72 });

  const airframe = new THREE.Group();
  airframe.position.y = bodyCenterY;
  root.add(airframe);

  // 1. 高細分超橢圓放樣機身
  const fuselage = new THREE.Mesh(buildFuselageGeometry(halfLen, isWidebody), hullMat);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  airframe.add(fuselage);

  // APU 鍍鉻排氣尾管
  const apu = new THREE.Mesh(
    new THREE.CylinderGeometry(isWidebody ? 0.22 : 0.16, isWidebody ? 0.26 : 0.2, 0.9, 16).rotateX(Math.PI / 2),
    frameMat
  );
  const tailTipY = evalAirlinerSection(0.99, isWidebody).yOff;
  apu.position.set(0, tailTipY, halfLen + 0.25);
  airframe.add(apu);

  // 2. 環繞式曲面貼合立體駕駛艙風擋玻璃（A320neo 經典 6 窗環繞帶、B787-9 流線 4 大窗 + 銀色金屬邊框）
  const panes = isWidebody
    ? [
        { p0: 0.05, p1: 0.46, z0: -halfLen * 0.875, z1: -halfLen * 0.832 },
        { p0: 0.51, p1: 0.94, z0: -halfLen * 0.842, z1: -halfLen * 0.792 }
      ]
    : [
        { p0: 0.055, p1: 0.34, z0: -halfLen * 0.858, z1: -halfLen * 0.812 },
        { p0: 0.385, p1: 0.66, z0: -halfLen * 0.832, z1: -halfLen * 0.784 },
        { p0: 0.705, p1: 0.98, z0: -halfLen * 0.802, z1: -halfLen * 0.752 }
      ];
  for (const side of [-1, 1]) {
    for (const pane of panes) {
      const a0 = Math.PI + side * pane.p0;
      const a1 = Math.PI + side * pane.p1;
      const pMin = Math.min(a0, a1);
      const pMax = Math.max(a0, a1);
      const frameMesh = new THREE.Mesh(
        buildConformalPanel(pane.z0 - 0.045, pane.z1 + 0.045, pMin - 0.022, pMax + 0.022, halfLen, isWidebody, 0.015, 6),
        frameMat
      );
      const glassMesh = new THREE.Mesh(
        buildConformalPanel(pane.z0, pane.z1, pMin, pMax, halfLen, isWidebody, 0.026, 6),
        cockpitGlassMat
      );
      airframe.add(frameMesh, glassMesh);
    }
  }

  // 3. 超臨界後掠機翼 + 翼尖鯊鰭小翼 / 787 弧形上翹翼 + 襟翼滑軌整流罩
  const wingRootZ = isWidebody ? -1.4 : -0.8;
  const wingRootY = isWidebody ? -0.95 : -0.68;
  for (const mirror of [false, true]) {
    const sign = mirror ? -1 : 1;
    const wing = new THREE.Mesh(
      buildAirfoilSurface({
        rootChord: isWidebody ? 11.8 : 6.6,
        tipChord: isWidebody ? 2.1 : 1.55,
        span: wingSpanHalf - (isWidebody ? 2.1 : 1.5),
        sweep: isWidebody ? 13.8 : 6.8,
        dihedral: 0.095,
        flexCurve: isWidebody ? 1.65 : 0.35,
        mirrorX: mirror
      }),
      wingMat
    );
    wing.position.set(sign * (isWidebody ? 2.3 : 1.7), wingRootY, wingRootZ);
    wing.castShadow = true;
    wing.receiveShadow = true;
    airframe.add(wing);

    // A320neo 融合式高聳鯊鰭小翼（Sharklets）
    if (!isWidebody) {
      const tipX = sign * (1.7 + wingSpanHalf - 1.5);
      const tipY = wingRootY + (wingSpanHalf - 1.5) * Math.tan(0.095) + 0.35;
      const tipZ = wingRootZ + 6.8;
      const sharklet = new THREE.Mesh(
        buildAirfoilSurface({
          rootChord: 1.55,
          tipChord: 0.62,
          span: 2.35,
          sweep: 1.15,
          dihedral: 0,
          thicknessRatio: 0.08,
          vertical: true
        }),
        tailFinMat
      );
      sharklet.position.set(tipX, tipY, tipZ);
      sharklet.rotation.z = -sign * 0.16;
      airframe.add(sharklet);
    }

    // 機翼下方梭形襟翼滑軌整流罩（Flap Track Fairings）
    for (const frac of [0.28, 0.48, 0.68]) {
      const fx = sign * ((isWidebody ? 2.3 : 1.7) + (wingSpanHalf - 2) * frac);
      const fy = wingRootY + (wingSpanHalf - 2) * frac * Math.tan(0.095) + (isWidebody ? 1.65 : 0.35) * frac * frac - 0.24;
      const fz = wingRootZ + (isWidebody ? 13.8 : 6.8) * frac + lerp(isWidebody ? 6.5 : 3.6, 1.2, frac);
      const pod = new THREE.Mesh(
        new THREE.ConeGeometry(isWidebody ? 0.24 : 0.16, isWidebody ? 3.2 : 2.1, 12).rotateX(Math.PI / 2),
        wingMat
      );
      pod.position.set(fx, fy, fz);
      airframe.add(pod);
    }

    // 水平尾翼
    const hStab = new THREE.Mesh(
      buildAirfoilSurface({
        rootChord: isWidebody ? 5.6 : 3.8,
        tipChord: isWidebody ? 1.6 : 1.15,
        span: isWidebody ? 9.6 : 6.1,
        sweep: isWidebody ? 5.2 : 3.1,
        dihedral: 0.07,
        thicknessRatio: 0.09,
        mirrorX: mirror
      }),
      wingMat
    );
    hStab.position.set(sign * (isWidebody ? 0.7 : 0.5), tailTipY - 0.15, halfLen - (isWidebody ? 4.8 : 3.2));
    hStab.castShadow = true;
    airframe.add(hStab);
  }

  // 4. 垂直尾翼
  const vFin = new THREE.Mesh(
    buildAirfoilSurface({
      rootChord: isWidebody ? 9.2 : 6.2,
      tipChord: isWidebody ? 2.8 : 2.0,
      span: isWidebody ? 10.6 : 6.8,
      sweep: isWidebody ? 6.8 : 4.4,
      dihedral: 0,
      thicknessRatio: 0.095,
      vertical: true
    }),
    tailFinMat
  );
  vFin.position.set(0, tailTipY + (isWidebody ? 0.8 : 0.6), halfLen - (isWidebody ? 7.6 : 5.2));
  vFin.castShadow = true;
  airframe.add(vFin);

  // 5. 雙發大涵道比渦扇發動機與掛架
  const fans: THREE.Object3D[] = [];
  const engR = isWidebody ? 1.62 : 1.12;
  const engLen = isWidebody ? 5.4 : 3.7;
  const engX = isWidebody ? 9.6 : 5.85;
  const engY = isWidebody ? -1.65 : -1.28;
  const engZ = isWidebody ? -2.8 : -1.6;

  for (const side of [-1, 1]) {
    const { engine, fanRotor } = buildTurbofanEngine(engR, engLen, hullMat);
    engine.position.set(side * engX, engY, engZ);
    fans.push(fanRotor);
    airframe.add(engine);

    const pylon = new THREE.Mesh(
      new THREE.BoxGeometry(isWidebody ? 0.44 : 0.32, isWidebody ? 1.35 : 0.95, engLen * 0.88),
      wingMat
    );
    pylon.position.set(side * engX, engY + engR * 0.78, engZ + 0.45);
    pylon.rotation.x = -0.12;
    airframe.add(pylon);
  }

  // 6. 前後多輪液壓起落架（輪底精確落在 root y = 0）
  const gearGroup = new THREE.Group();
  const noseWheelR = isWidebody ? 0.52 : 0.38;
  const mainWheelR = isWidebody ? 0.66 : 0.52;
  const noseGear = buildLandingGearBogie(noseWheelR, 1, bodyCenterY - (isWidebody ? 2.6 : 1.8));
  noseGear.position.set(0, 0, -halfLen * 0.72);
  gearGroup.add(noseGear);

  for (const side of [-1, 1]) {
    const mainGear = buildLandingGearBogie(mainWheelR, isWidebody ? 2 : 1, bodyCenterY - (isWidebody ? 2.2 : 1.55));
    mainGear.position.set(side * (isWidebody ? 4.8 : 3.65), 0, isWidebody ? 1.6 : 0.85);
    gearGroup.add(mainGear);
  }
  root.add(gearGroup);

  // 7. 航行燈與防撞頻閃燈
  const navRed = new THREE.MeshBasicMaterial({ color: 0xff2626 });
  const navGreen = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });

  const tipY = wingRootY + (wingSpanHalf - 1.5) * Math.tan(0.095) + (isWidebody ? 1.65 : 0.35);
  const tipZ = wingRootZ + (isWidebody ? 13.8 : 6.8);
  const lampGeo = new THREE.SphereGeometry(0.18, 8, 8);

  const leftNav = new THREE.Mesh(lampGeo, navRed);
  leftNav.position.set(-wingSpanHalf, tipY, tipZ);
  const rightNav = new THREE.Mesh(lampGeo, navGreen);
  rightNav.position.set(wingSpanHalf, tipY, tipZ);
  const leftStrobe = new THREE.Mesh(lampGeo, strobeMat);
  leftStrobe.position.set(-wingSpanHalf, tipY, tipZ + 0.5);
  const rightStrobe = new THREE.Mesh(lampGeo, strobeMat);
  rightStrobe.position.set(wingSpanHalf, tipY, tipZ + 0.5);

  const topBeacon = new THREE.Mesh(lampGeo, beaconMat);
  topBeacon.position.set(0, (isWidebody ? 2.98 : 2.08) + 0.08, -2.5);
  const botBeacon = new THREE.Mesh(lampGeo, beaconMat);
  botBeacon.position.set(0, -(isWidebody ? 3.25 : 2.2) - 0.08, 0);
  airframe.add(leftNav, rightNav, leftStrobe, rightStrobe, topBeacon, botBeacon);

  return {
    root,
    fans,
    mainRotor: null,
    tailRotor: null,
    rotorBlur: null,
    gearNodes: [gearGroup],
    strobeMats: [strobeMat],
    beaconMats: [beaconMat],
    afterburnerMesh: null
  };
}

/** 建構台灣空軍 F-16V Block 70 Viper 高精戰機（氣泡茶色座艙、彈射座椅、CFT 適形油箱、進氣道與後燃器尾焰） */
function buildF16VRig(): BuiltAircraftRig {
  const root = new THREE.Group();
  const bodyY = 1.36;
  const airframe = new THREE.Group();
  airframe.position.y = bodyY;
  root.add(airframe);

  // Have Glass V 細膩戰術金屬灰塗裝 + 深炭灰雷達罩鼻錐分色（u < 0.22 為鼻錐雷達罩）
  const texC = document.createElement('canvas');
  texC.width = 512;
  texC.height = 512;
  const ctx = texC.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#6a7482');
  g.addColorStop(0.5, '#545e6b');
  g.addColorStop(1, '#6d7785');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  // 機鼻深炭灰雷達罩塗裝與防眩光帶
  ctx.fillStyle = '#2d343e';
  ctx.fillRect(0, 0, 112, 512);
  ctx.fillStyle = '#3b4450';
  ctx.fillRect(112, 224, 58, 64);
  ctx.strokeStyle = 'rgba(24, 30, 38, 0.1)';
  ctx.lineWidth = 1;
  for (let i = 128; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
  }
  const skinTex = new THREE.CanvasTexture(texC);
  skinTex.colorSpace = THREE.SRGBColorSpace;

  const viperMat = new THREE.MeshPhysicalMaterial({
    color: 0x7e8896,
    map: skinTex,
    roughness: 0.44,
    metalness: 0.36,
    clearcoat: 0.22,
    envMapIntensity: 0.92
  });
  const viperWingMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b7583,
    roughness: 0.46,
    metalness: 0.34,
    clearcoat: 0.2,
    envMapIntensity: 0.88
  });
  const radomeMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.48, metalness: 0.2 });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b2d16,
    roughness: 0.04,
    metalness: 0.32,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 1.9
  });
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.85, roughness: 0.3 });

  // 流線翼身融合機身放樣 (-7.6m 鼻錐 -> +6.2m 噴管，高密度平滑曲面)
  const rings = 68;
  const slices = 44;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = slices + 1;
  for (let r = 0; r <= rings; r++) {
    const u = r / rings;
    const z = lerp(-7.6, 6.2, u);
    const tNose = smoothstep(-7.6, -3.2, z);
    const tTail = 1 - smoothstep(3.8, 6.2, z) * 0.28;
    const chine = smoothstep(-5.8, -1.2, z) * (1 - smoothstep(2.5, 5.8, z));
    const rx = (0.04 + 0.82 * Math.pow(tNose, 0.62) + 0.48 * chine) * tTail;
    const ry = (0.04 + 0.68 * Math.pow(tNose, 0.58)) * tTail;
    for (let j = 0; j <= slices; j++) {
      const v = j / slices;
      const phi = v * Math.PI * 2;
      const sp = Math.sin(phi);
      const cp = -Math.cos(phi);
      // 翼身融合扁平邊條過渡
      const x = Math.sign(sp) * Math.pow(Math.abs(sp), 0.78) * rx;
      const y = cp * ry + (cp > 0 ? 0.12 * chine : 0);
      pos.push(x, y, z);
      uvs.push(u, v);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let j = 0; j < slices; j++) {
      const a = r * stride + j;
      const b = a + stride;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const fuseGeo = new THREE.BufferGeometry();
  fuseGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fuseGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  fuseGeo.setIndex(idx);
  fuseGeo.computeVertexNormals();
  const fuse = new THREE.Mesh(fuseGeo, viperMat);
  fuse.castShadow = true;
  airframe.add(fuse);

  // 雷達罩尖端與空速管
  const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 0.85, 8).rotateX(Math.PI / 2), nozzleMat);
  pitot.position.set(0, -0.02, -7.95);
  airframe.add(pitot);

  // 機背電子設備脊柱（Dorsal Spine）與兩側 CFT 適形油箱
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 6.2), viperMat);
  spine.position.set(0, 0.68, 1.3);
  airframe.add(spine);
  for (const side of [-1, 1]) {
    const cft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.8, 14).rotateX(Math.PI / 2), viperMat);
    cft.scale.set(1.1, 0.68, 1);
    cft.position.set(side * 0.76, 0.42, 0.5);
    airframe.add(cft);
  }

  // 無框茶色鍍金氣泡座艙罩 + 內部彈射座椅與 HUD
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.56, 24, 16), canopyMat);
  canopy.scale.set(0.86, 0.92, 2.95);
  canopy.position.set(0, 0.62, -3.15);
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.76, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.8 })
  );
  seat.position.set(0, 0.54, -3.25);
  seat.rotation.x = -0.45;
  const hud = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  hud.position.set(0, 0.86, -3.95);
  hud.rotation.x = -0.5;
  airframe.add(seat, hud, canopy);

  // 機腹微笑進氣道（MCID Chin Intake）
  const intakeOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.52, 4.2, 20).rotateX(Math.PI / 2),
    viperMat
  );
  intakeOuter.scale.set(1.28, 0.76, 1);
  intakeOuter.position.set(0, -0.56, -0.9);
  const intakeMouth = new THREE.Mesh(
    new THREE.CircleGeometry(0.48, 20),
    new THREE.MeshBasicMaterial({ color: 0x0b0f14, side: THREE.DoubleSide })
  );
  intakeMouth.scale.set(1.24, 0.72, 1);
  intakeMouth.position.set(0, -0.56, -3.01);
  intakeMouth.rotation.y = Math.PI;
  airframe.add(intakeOuter, intakeMouth);

  // 主三角梯形機翼、翼尖 AIM-9X 飛彈、水平全動尾翼
  const missileMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.4, metalness: 0.35 });
  for (const mirror of [false, true]) {
    const sign = mirror ? -1 : 1;
    const wing = new THREE.Mesh(
      buildAirfoilSurface({
        rootChord: 4.5,
        tipChord: 1.08,
        span: 3.9,
        sweep: 2.35,
        dihedral: -0.015,
        thicknessRatio: 0.06,
        mirrorX: mirror
      }),
      viperWingMat
    );
    wing.position.set(sign * 1.05, 0.05, 0.25);
    wing.castShadow = true;
    airframe.add(wing);

    // 翼尖掛架與飛彈
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 2.2), radomeMat);
    rail.position.set(sign * 4.98, 0.0, 2.1);
    const missile = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.85, 12).rotateX(Math.PI / 2), missileMat);
    missile.position.set(sign * 5.05, 0.0, 1.9);
    airframe.add(rail, missile);

    const hTail = new THREE.Mesh(
      buildAirfoilSurface({
        rootChord: 2.3,
        tipChord: 0.65,
        span: 1.95,
        sweep: 1.45,
        dihedral: -0.14,
        thicknessRatio: 0.055,
        mirrorX: mirror
      }),
      viperWingMat
    );
    hTail.position.set(sign * 0.85, -0.08, 4.95);
    airframe.add(hTail);
  }

  // 高聳垂直尾翼
  const vTail = new THREE.Mesh(
    buildAirfoilSurface({
      rootChord: 3.5,
      tipChord: 1.05,
      span: 3.1,
      sweep: 1.9,
      dihedral: 0,
      thicknessRatio: 0.065,
      vertical: true
    }),
    viperWingMat
  );
  vTail.position.set(0, 0.65, 3.85);
  vTail.castShadow = true;
  airframe.add(vTail);

  // 收斂擴張金屬尾噴管與動態雙層藍芯橘焰後燃器（靜態機庫預設關閉，僅高油門飛行點燃）
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.62, 1.35, 28).rotateX(Math.PI / 2), nozzleMat);
  nozzle.position.set(0, 0.02, 6.75);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff8c32,
    transparent: true,
    opacity: 0.68,
    depthWrite: false
  });
  const afterburner = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.5, 24).rotateX(Math.PI / 2), flameMat);
  afterburner.position.set(0, 0.02, 8.5);
  const innerCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 1.4, 18).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.85, depthWrite: false })
  );
  innerCore.position.z = -0.45;
  afterburner.add(innerCore);
  afterburner.visible = false;
  airframe.add(nozzle, afterburner);

  // 戰機真實單輪三點式白色液壓起落架
  const gearGroup = new THREE.Group();
  const noseGear = buildLandingGearBogie(0.22, 1, bodyY - 0.78, true);
  noseGear.position.set(0, 0, -2.55);
  gearGroup.add(noseGear);
  for (const side of [-1, 1]) {
    const mg = buildLandingGearBogie(0.31, 1, bodyY - 0.68, true);
    mg.position.set(side * 1.18, 0, 0.85);
    gearGroup.add(mg);
  }
  root.add(gearGroup);

  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const tailBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), beaconMat);
  tailBeacon.position.set(0, 3.8, 5.75);
  airframe.add(tailBeacon);

  return {
    root,
    fans: [],
    mainRotor: null,
    tailRotor: null,
    rotorBlur: null,
    gearNodes: [gearGroup],
    strobeMats: [strobeMat],
    beaconMats: [beaconMat],
    afterburnerMesh: afterburner
  };
}

/** 建構 H145 / 台灣空勤搜救直升機（紅白藍搜救塗裝、全景玻璃機頭、四葉主旋翼 + 高速槳盤殘影 + 涵道尾槳 + 滑橇） */
export function buildRotorBlurDisc(radius: number): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  g.addColorStop(0, 'rgba(180, 195, 210, 0)');
  g.addColorStop(0.25, 'rgba(210, 222, 235, 0.16)');
  g.addColorStop(0.78, 'rgba(220, 232, 245, 0.22)');
  g.addColorStop(0.95, 'rgba(255, 255, 255, 0.30)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 40).rotateX(-Math.PI / 2), mat);
  return mesh;
}

function buildH145Rig(): BuiltAircraftRig {
  const root = new THREE.Group();
  const redPaint = new THREE.MeshPhysicalMaterial({
    color: 0xd92d20,
    roughness: 0.18,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04
  });
  const whitePaint = new THREE.MeshPhysicalMaterial({
    color: 0xf4f7fb,
    roughness: 0.2,
    metalness: 0.18,
    clearcoat: 0.95
  });
  const navyPaint = new THREE.MeshPhysicalMaterial({
    color: 0x153e75,
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 0.9
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1622,
    roughness: 0.04,
    metalness: 0.2,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.8,
    envMapIntensity: 1.75
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1f242d, roughness: 0.45, metalness: 0.65 });

  // 流線卵形座艙與引擎整流頂罩
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(1.18, 28, 22), whitePaint);
  cabin.scale.set(0.95, 0.92, 2.25);
  cabin.position.set(0, 1.58, -0.55);
  cabin.castShadow = true;

  const bellyBand = new THREE.Mesh(new THREE.SphereGeometry(1.19, 28, 16, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), redPaint);
  bellyBand.scale.copy(cabin.scale);
  bellyBand.position.copy(cabin.position);

  const noseGlass = new THREE.Mesh(new THREE.SphereGeometry(1.16, 26, 18, 0, Math.PI * 2, 0.18, Math.PI * 0.48), glassMat);
  noseGlass.scale.set(0.93, 0.9, 2.22);
  noseGlass.position.set(0, 1.62, -0.62);

  const engineCowling = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 2.6, 18).rotateX(Math.PI / 2), redPaint);
  engineCowling.position.set(0, 2.52, 0.15);

  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.42, 4.8, 16).rotateX(Math.PI / 2), navyPaint);
  tailBoom.position.set(0, 2.15, 3.65);

  // Fenestron 涵道尾槳垂尾
  const fenestron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.75, 1.35), redPaint);
  fenestron.position.set(0, 2.45, 5.95);
  const tailRotor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16).rotateZ(Math.PI / 2), darkMetal);
  tailRotor.position.set(0, 2.25, 5.95);

  // 雙側搜救滑橇（Skids，底部剛好貼在 y = 0）
  for (const side of [-1, 1]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 12).rotateX(Math.PI / 2), darkMetal);
    skid.position.set(side * 1.02, 0.06, -0.35);
    const tip = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 8, 14, Math.PI * 0.65).rotateY(Math.PI / 2), darkMetal);
    tip.position.set(side * 1.02, 0.28, -2.12);
    for (const sz of [-1.25, 0.65]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 10), darkMetal);
      leg.position.set(side * 0.84, 0.44, sz);
      leg.rotation.z = side * 0.36;
      root.add(leg);
    }
    root.add(skid, tip);
  }

  // 四葉主旋翼與槳盤殘影
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 14), darkMetal);
  mast.position.set(0, 3.05, -0.1);
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 3.38, -0.1);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), darkMetal);
  mainRotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 5.4), darkMetal);
    blade.position.z = 2.7;
    const holder = new THREE.Group();
    holder.rotation.y = (i / 4) * Math.PI * 2;
    holder.add(blade);
    mainRotor.add(holder);
  }
  const rotorBlur = buildRotorBlurDisc(5.45);
  rotorBlur.position.copy(mainRotor.position);

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), beaconMat);
  beacon.position.set(0, 3.38, 6.0);

  root.add(cabin, bellyBand, noseGlass, engineCowling, tailBoom, fenestron, tailRotor, mast, mainRotor, rotorBlur, beacon);

  return {
    root,
    fans: [],
    mainRotor,
    tailRotor,
    rotorBlur,
    gearNodes: [],
    strobeMats: [],
    beaconMats: [beaconMat],
    afterburnerMesh: null
  };
}

export function buildProceduralAircraft(spec: AircraftSpec): BuiltAircraftRig {
  if (spec.id === 'b789') return buildAirlinerRig(true);
  if (spec.id === 'f16v') return buildF16VRig();
  if (spec.id === 'h145') return buildH145Rig();
  return buildAirlinerRig(false);
}
