// 四大台灣精修場景地標建構器：
// 松山機場（跑道標線/航廈/塔台/信義區/台北101）｜武嶺（3275m 石碑與涼亭）｜九份（紅燈籠串與繁體招牌茶樓）｜太麻里（海岸電線桿與橋燈）
import * as THREE from 'three';
import { hash2 } from '../../core/math.ts';
import type { LocationDef } from './defs.ts';
import type { RoadPath } from '../roadPath.ts';
import type { Heightfield } from '../heightfield.ts';

function makeRunwayTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#31353b';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 12000; i++) {
    const v = 40 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  // 跑道邊線
  ctx.fillStyle = '#f2f6fa';
  ctx.fillRect(0, 12, w, 6);
  ctx.fillRect(0, h - 18, w, 6);
  // 中線虛線
  for (let x = 90; x < w - 90; x += 64) {
    ctx.fillRect(x, h / 2 - 4, 34, 8);
  }
  // 兩端斑馬線與 10 / 28 數字
  for (let i = 0; i < 6; i++) {
    const y = 32 + i * 32;
    ctx.fillRect(20, y, 36, 18);
    ctx.fillRect(w - 56, y, 36, 18);
  }
  ctx.save();
  ctx.fillStyle = '#f2f6fa';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(92, h / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('10', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#f2f6fa';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(w - 92, h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('28', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeTextPlate(lines: string[], bg: string, fg: string, border?: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 236);
  }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, idx) => {
    ctx.font = idx === 0 ? 'bold 72px system-ui, "Noto Sans TC", sans-serif' : 'bold 44px system-ui, sans-serif';
    const y = lines.length === 1 ? 128 : 88 + idx * 82;
    ctx.fillText(line, 256, y);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface LandmarkHandle {
  group: THREE.Group;
  setLanternGlow(glow: number): void;
  dispose(): void;
}

export function buildLandmarks(def: LocationDef, road: RoadPath | null, hf: Heightfield): LandmarkHandle {
  const group = new THREE.Group();
  group.name = `Landmarks_${def.id}`;
  const disposables: Array<{ dispose(): void }> = [];
  const glowMats: THREE.MeshStandardMaterial[] = [];
  const pointLights: THREE.PointLight[] = [];

  if (def.id === 'songshan' && def.runway) {
    const rw = def.runway;
    // 1. 跑道主面
    const rwTex = makeRunwayTexture();
    const rwGeo = new THREE.PlaneGeometry(rw.length, rw.width);
    rwGeo.rotateX(-Math.PI / 2);
    const rwMat = new THREE.MeshStandardMaterial({
      map: rwTex,
      roughness: 0.82,
      metalness: 0.04
    });
    const rwMesh = new THREE.Mesh(rwGeo, rwMat);
    rwMesh.position.set(rw.centerX, rw.elevation + 0.03, rw.centerZ);
    rwMesh.receiveShadow = true;
    group.add(rwMesh);
    disposables.push(rwTex, rwGeo, rwMat);

    // 跑道邊緣導引燈（InstancedMesh）
    const edgeCount = 54;
    const lampGeo = new THREE.SphereGeometry(0.45, 6, 5);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c8,
      emissive: 0xffd27a,
      emissiveIntensity: 1.6
    });
    glowMats.push(lampMat);
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, edgeCount * 2);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let i = 0; i < edgeCount; i++) {
      const x = -rw.length * 0.49 + (i / (edgeCount - 1)) * rw.length * 0.98;
      for (const side of [-1, 1]) {
        dummy.position.set(x, rw.elevation + 0.42, side * (rw.width * 0.5 + 1.4));
        dummy.updateMatrix();
        lamps.setMatrixAt(idx++, dummy.matrix);
      }
    }
    lamps.instanceMatrix.needsUpdate = true;
    group.add(lamps);
    disposables.push(lampGeo, lampMat);

    // 2. 松山航廈與玻璃塔台（跑道南側 z = +165）
    const termMat = new THREE.MeshStandardMaterial({ color: 0xdce3eb, roughness: 0.5, metalness: 0.15 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x6ea8d6,
      roughness: 0.12,
      metalness: 0.55,
      emissive: 0xffc87e,
      emissiveIntensity: 0.15
    });
    glowMats.push(glassMat);
    const term = new THREE.Mesh(new THREE.BoxGeometry(240, 22, 62), termMat);
    term.position.set(-220, rw.elevation + 11, 165);
    term.castShadow = true;
    term.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(256, 3.5, 76), new THREE.MeshStandardMaterial({ color: 0x2f3b4a, roughness: 0.5 }));
    roof.position.set(-220, rw.elevation + 23.5, 165);
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(224, 10, 64), glassMat);
    winBand.position.set(-220, rw.elevation + 12, 165);
    group.add(term, roof, winBand);

    // 管制塔台
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 7.2, 46, 10), termMat);
    shaft.position.set(18, rw.elevation + 23, 155);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 5.4, 9, 10), glassMat);
    cab.position.set(18, rw.elevation + 49, 155);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.6, 2.2, 10), termMat);
    cap.position.set(18, rw.elevation + 54.2, 155);
    group.add(shaft, cab, cap);
    disposables.push(termMat, glassMat, term.geometry, roof.geometry, roof.material as THREE.Material, winBand.geometry, shaft.geometry, cab.geometry, cap.geometry);

    // 3. 信義區天際線與台北 101（位於跑道東南方 x ≈ +1200, z ≈ +1550）
    const t101Group = new THREE.Group();
    const b101X = 1280;
    const b101Z = 1520;
    const b101BaseY = hf.sample(b101X, b101Z);
    t101Group.position.set(b101X, b101BaseY, b101Z);
    const t101Mat = new THREE.MeshStandardMaterial({
      color: 0x6ea6b5,
      roughness: 0.2,
      metalness: 0.65,
      emissive: 0x1d4f60,
      emissiveIntensity: 0.35
    });
    glowMats.push(t101Mat);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(62, 118, 62), t101Mat);
    podium.position.y = 59;
    t101Group.add(podium);
    // 經典竹節 8 斗
    for (let i = 0; i < 8; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(28, 22, 34, 4), t101Mat);
      seg.rotation.y = Math.PI / 4;
      seg.position.y = 135 + i * 34;
      t101Group.add(seg);
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 5, 115, 8), new THREE.MeshStandardMaterial({ color: 0xd8e8f0, metalness: 0.8, roughness: 0.2 }));
    spire.position.y = 450;
    t101Group.add(spire);
    group.add(t101Group);
    disposables.push(t101Mat);

    // 周邊信義區高樓（帶玻璃帷幕窗格紋理，告別純灰方塊）
    const winTex = (() => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#3b4a5e';
      ctx.fillRect(0, 0, 128, 256);
      for (let y = 6; y < 252; y += 14) {
        for (let x = 6; x < 122; x += 14) {
          const lit = hash2(x, y) > 0.68;
          ctx.fillStyle = lit ? '#e8d09a' : '#65809e';
          ctx.fillRect(x, y, 9, 8);
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const bCount = 72;
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const bMat = new THREE.MeshStandardMaterial({
      color: 0xc2d0de,
      map: winTex,
      emissiveMap: winTex,
      emissive: 0x3b4858,
      emissiveIntensity: 0.35,
      roughness: 0.34,
      metalness: 0.45
    });
    disposables.push(winTex);
    const bInst = new THREE.InstancedMesh(bGeo, bMat, bCount);
    const col = new THREE.Color();
    for (let i = 0; i < bCount; i++) {
      const bx = -200 + hash2(i, 11) * 2600;
      const bz = 750 + hash2(i, 23) * 1400;
      if (Math.hypot(bx - b101X, bz - b101Z) < 130) continue;
      const bw = 28 + hash2(i, 37) * 44;
      const bd = 28 + hash2(i, 41) * 44;
      const bh = 48 + Math.pow(hash2(i, 53), 1.6) * 210;
      const by = hf.sample(bx, bz);
      dummy.position.set(bx, by + bh * 0.5, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      bInst.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.57 + hash2(i, 61) * 0.05, 0.14, 0.34 + hash2(i, 71) * 0.24);
      bInst.setColorAt(i, col);
    }
    bInst.instanceMatrix.needsUpdate = true;
    if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;
    group.add(bInst);
    disposables.push(bGeo, bMat);
  }

  if (def.id === 'wuling' && road) {
    // 合歡山・武嶺 3275m 石碑、木構涼亭與停車場標線
    const pt = road.pointAt(road.totalLength * 0.52);
    const yaw = -pt.heading;
    const plaza = new THREE.Group();
    const nx = Math.cos(pt.heading);
    const nz = Math.sin(pt.heading);
    plaza.position.set(pt.x + nx * 13.5, pt.y - 0.1, pt.z + nz * 13.5);
    plaza.rotation.y = yaw;

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7f7a72, roughness: 0.9 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x45352b, roughness: 0.82 });
    const steleTex = makeTextPlate(['武 嶺', 'WULING 3275m'], '#2e2a25', '#f5d27a', '#d7b25a');
    const steleFrontMat = new THREE.MeshStandardMaterial({ map: steleTex, emissive: 0x3b2a0c, emissiveIntensity: 0.45, roughness: 0.5 });
    glowMats.push(steleFrontMat);

    // 觀景台底座（深插山坡防懸空）
    const base = new THREE.Mesh(new THREE.BoxGeometry(15, 7.5, 22), stoneMat);
    base.position.set(3.5, -2.9, 0);
    base.receiveShadow = true;
    plaza.add(base);

    // 石階
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 8), stoneMat);
      step.position.set(-4.3 + s * 0.4, 0.25 + s * 0.35, -3.5);
      plaza.add(step);
    }

    // 武嶺 3275m 標誌牌樓
    const stele = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.4, 5.6), stoneMat);
    stele.position.set(-1.5, 3.0, -3.5);
    stele.castShadow = true;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.4), steleFrontMat);
    face.position.set(-2.12, 3.4, -3.5);
    face.rotation.y = -Math.PI / 2;
    const faceBack = face.clone();
    faceBack.position.x = -0.88;
    faceBack.rotation.y = Math.PI / 2;
    plaza.add(stele, face, faceBack);

    // 六角木構涼亭
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.2, 6), roofMat);
    roof.position.set(4.5, 6.2, 4.2);
    roof.castShadow = true;
    plaza.add(roof);
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.2, 6), woodMat);
      colMesh.position.set(4.5 + Math.cos(a) * 3.1, 3.0, 4.2 + Math.sin(a) * 3.1);
      colMesh.castShadow = true;
      plaza.add(colMesh);
    }
    group.add(plaza);
    disposables.push(stoneMat, woodMat, roofMat, steleTex, steleFrontMat);
  }

  if (def.id === 'jiufen' && road) {
    // 九份老街：紅燈籠串、暖光茶樓與繁體發光招牌
    const lanternTex = (() => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      const g = ctx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, '#5a120a');
      g.addColorStop(0.22, '#e23a22');
      g.addColorStop(0.55, '#ff7b3b');
      g.addColorStop(0.84, '#d92f1b');
      g.addColorStop(1, '#5a120a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = 'rgba(40,8,4,0.45)';
      ctx.lineWidth = 2;
      for (let y = 14; y < 56; y += 10) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(64, y);
        ctx.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const lanternMat = new THREE.MeshStandardMaterial({
      map: lanternTex,
      emissiveMap: lanternTex,
      emissive: 0xff5a2c,
      emissiveIntensity: 1.45,
      roughness: 0.42
    });
    const shojiTex = (() => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#c98838';
      ctx.fillRect(0, 0, 128, 64);
      // 日式/閩南木格窗櫺
      ctx.strokeStyle = '#2d1c12';
      ctx.lineWidth = 4;
      for (let x = 0; x <= 128; x += 21) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 64);
        ctx.stroke();
      }
      for (let y = 0; y <= 64; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(128, y);
        ctx.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const warmWinMat = new THREE.MeshStandardMaterial({
      map: shojiTex,
      emissiveMap: shojiTex,
      emissive: 0xffa64a,
      emissiveIntensity: 0.85,
      roughness: 0.55
    });
    disposables.push(shojiTex);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x3b2d24, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x222021, roughness: 0.72 });
    glowMats.push(lanternMat, warmWinMat);
    disposables.push(lanternTex);

    const signs = ['九份老街', '阿妹茶樓', '傳統芋圓', '昇平戲院', '山城咖啡', '草仔粿'];
    const signMats = signs.map((txt, idx) => {
      const tex = makeTextPlate([txt], idx % 2 === 0 ? '#1c0907' : '#0f1318', '#ffdf9a', '#d8a24a');
      const m = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: 0.78,
        roughness: 0.42
      });
      glowMats.push(m);
      disposables.push(tex, m);
      return m;
    });

    const lanternGeo = new THREE.SphereGeometry(0.36, 8, 6);
    const lanternPos: { x: number; y: number; z: number }[] = [];
    const segs = road.segments;
    const hw = road.halfWidth;
    const dummy = new THREE.Object3D();

    const start = Math.floor(segs.length * 0.22);
    const end = Math.floor(segs.length * 0.78);
    let lightCount = 0;
    for (let i = start; i < end; i++) {
      const s = segs[i];
      const yaw = Math.atan2(s.ux, s.uz);

      // 每隔一段橫跨山道拉一串垂墜紅燈籠 + 黑色電線
      if (i % 2 === 0) {
        const wirePts: THREE.Vector3[] = [];
        for (let k = -4; k <= 4; k++) {
          const frac = k / 4;
          const sag = (1 - frac * frac) * 0.95;
          const lx = s.ax + s.nx * frac * (hw + 0.8);
          const ly = s.ay + 6.4 - sag;
          const lz = s.az + s.nz * frac * (hw + 0.8);
          lanternPos.push({ x: lx, y: ly, z: lz });
          wirePts.push(new THREE.Vector3(lx, ly + 0.42, lz));
        }
        const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePts);
        const wireMat = new THREE.LineBasicMaterial({ color: 0x181515 });
        const wireLine = new THREE.Line(wireGeo, wireMat);
        group.add(wireLine);
        disposables.push(wireGeo, wireMat);
        // 暖紅點光源照亮茶樓木牆與濕潤柏油路面
        if (lightCount < 8 && i % 8 === 0) {
          const pl = new THREE.PointLight(0xff783c, 78, 56, 1.35);
          pl.position.set(s.ax, s.ay + 5.6, s.az);
          group.add(pl);
          pointLights.push(pl);
          lightCount++;
        }
      }

      // 兩側錯落茶樓與招牌
      if (i % 2 === 0) {
        for (const side of [-1, 1]) {
          // 靠海側保持半數透空，能看到太平洋夜景
          if (side === 1 && hash2(i, 7) > 0.55) continue;
          const h = 6.5 + hash2(i, side + 11) * 5.8;
          const bx = s.ax + s.nx * side * (hw + 5.2);
          const bz = s.az + s.nz * side * (hw + 5.2);
          const house = new THREE.Group();
          house.position.set(bx, s.ay + h * 0.5 - 3.5, bz);
          house.rotation.y = yaw;
          const body = new THREE.Mesh(new THREE.BoxGeometry(6.8, h + 6.5, 9.6), wallMat);
          const win = new THREE.Mesh(new THREE.BoxGeometry(7.0, 2.0, 6.6), warmWinMat);
          win.position.y = 1.6;
          const eave = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.5, 10.6), roofMat);
          eave.position.y = h * 0.5 + 3.2;
          house.add(body, win, eave);

          // 路側直立雙面招牌（house rotation.y = atan2(ux,uz) 時局部 +X = -n，故 +side*4.5 才指向道路中央）
          const signMat = signMats[(i + (side > 0 ? 3 : 0)) % signMats.length];
          const sx = side * 4.55;
          const signFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.55, 0.24), roofMat);
          signFrame.position.set(sx, 4.4, -2.0);
          const signFaceF = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 1.4), signMat);
          signFaceF.position.set(sx, 4.4, -2.14);
          signFaceF.rotation.y = Math.PI;
          const signFaceB = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 1.4), signMat);
          signFaceB.position.set(sx, 4.4, -1.86);
          house.add(signFrame, signFaceF, signFaceB);
          group.add(house);
        }
      }
    }

    if (lanternPos.length) {
      const inst = new THREE.InstancedMesh(lanternGeo, lanternMat, lanternPos.length);
      for (let i = 0; i < lanternPos.length; i++) {
        const p = lanternPos[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.88, 1.18, 0.88);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    }
    disposables.push(lanternMat, warmWinMat, wallMat, roofMat, lanternGeo);
  }

  if (def.id === 'taimali' && road) {
    // 台東太麻里海岸電線桿、跨海橋高挑路燈
    const segs = road.segments;
    const hw = road.halfWidth;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x7b838d, roughness: 0.72, metalness: 0.3 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: 0xffb354, emissiveIntensity: 1.8 });
    glowMats.push(bulbMat);
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 8.6, 6);
    const bulbGeo = new THREE.SphereGeometry(0.32, 6, 5);
    const dummy = new THREE.Object3D();

    const poles: { x: number; y: number; z: number }[] = [];
    for (let i = 2; i < segs.length - 1; i += 3) {
      const s = segs[i];
      poles.push({ x: s.ax - s.nx * (hw + 1.1), y: s.ay + 4.3, z: s.az - s.nz * (hw + 1.1) });
      if (s.elevated) {
        poles.push({ x: s.ax + s.nx * (hw + 0.8), y: s.ay + 4.3, z: s.az + s.nz * (hw + 0.8) });
      }
    }
    if (poles.length) {
      const pInst = new THREE.InstancedMesh(poleGeo, poleMat, poles.length);
      const bInst = new THREE.InstancedMesh(bulbGeo, bulbMat, poles.length);
      for (let i = 0; i < poles.length; i++) {
        const p = poles[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        pInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, p.y + 4.35, p.z);
        dummy.updateMatrix();
        bInst.setMatrixAt(i, dummy.matrix);
      }
      pInst.instanceMatrix.needsUpdate = true;
      bInst.instanceMatrix.needsUpdate = true;
      group.add(pInst, bInst);
    }
    disposables.push(poleMat, bulbMat, poleGeo, bulbGeo);
  }

  return {
    group,
    setLanternGlow(glow: number) {
      for (const m of glowMats) m.emissiveIntensity = glow;
      for (const pl of pointLights) pl.intensity = glow * 26;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    }
  };
}
