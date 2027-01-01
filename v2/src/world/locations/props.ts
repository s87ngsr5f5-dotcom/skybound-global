// 四大台灣精修場景立體建築與地標建構器：
// 松山機場（2048px 寫實輪胎擦痕跑道 + 法線貼圖 + 進近燈架 + 波浪航廈 + 8 座空橋 + 停機坪客機 + 旋轉塔台）
// 武嶺（3275m 觀景台、石碑牌樓、重簷木構涼亭與木欄杆）
// 九份（多層次山城石基騎樓茶樓、木欄露台、雙坡黑瓦斜頂、70 棟山腰錯落民居燈火、紅燈籠串與繁體招牌）
// 太麻里（台鐵海景月台車站、經典朱紅海岸欄杆、海岸聚落白牆斜瓦民居群與跨海路燈）
import * as THREE from 'three';
import { hash2 } from '../../core/math.ts';
import type { LocationDef } from './defs.ts';
import type { RoadPath } from '../roadPath.ts';
import type { Heightfield } from '../heightfield.ts';
import { runwayFrameToWorld } from '../exclusion.ts';
import { buildProceduralAircraft } from '../../vehicles/ProceduralAircraft.ts';
import { getAircraftSpec } from '../../vehicles/catalog.ts';

function makeRealisticRunwayTextures(): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const w = 2048;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // 寫實深灰瀝青混凝土基底與橫向接縫
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, w, h);

  // 道肩深綠草邊與淺灰排水邊溝
  ctx.fillStyle = '#3b4048';
  ctx.fillRect(0, 0, w, 24);
  ctx.fillRect(0, h - 24, w, 24);

  for (let i = 0; i < 28000; i++) {
    const v = 34 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  ctx.strokeStyle = 'rgba(20, 24, 28, 0.28)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 24);
    ctx.lineTo(x, h - 24);
    ctx.stroke();
  }

  // 跑道白色實邊線
  ctx.fillStyle = '#eef2f6';
  ctx.fillRect(28, 28, w - 56, 8);
  ctx.fillRect(28, h - 36, w - 56, 8);

  // 跑道中線虛線
  for (let x = 210; x < w - 210; x += 88) {
    ctx.fillRect(x, h / 2 - 5, 48, 10);
  }

  // 兩端鋼琴鍵閾值斑馬線（Threshold Bars）
  for (let i = 0; i < 8; i++) {
    if (i === 3 || i === 4) continue;
    const y = 56 + i * 54;
    ctx.fillRect(42, y, 76, 22);
    ctx.fillRect(w - 118, y, 76, 22);
  }

  // 瞄準點大白塊（Aiming Point 1000ft 標記）與接地帶標記
  for (const ax of [340, w - 420]) {
    ctx.fillRect(ax, 92, 84, 52);
    ctx.fillRect(ax, h - 144, 84, 52);
  }
  for (const tx of [240, 460, 560]) {
    ctx.fillRect(tx, 110, 38, 18);
    ctx.fillRect(tx, h - 128, 38, 18);
    ctx.fillRect(w - tx - 38, 110, 38, 18);
    ctx.fillRect(w - tx - 38, h - 128, 38, 18);
  }

  // 跑道號碼 10 / 28
  ctx.save();
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 74px "Bahnschrift", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(166, h / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('10', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 74px "Bahnschrift", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(w - 166, h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('28', 0, 0);
  ctx.restore();

  // 寫實輪胎接地橡膠黑色擦痕（Touchdown Zone Rubber Skid Marks — 真實跑道靈魂細節！）
  for (let i = 0; i < 420; i++) {
    const isWest = i < 210;
    const sx = isWest ? 180 + Math.random() * 460 : w - 640 + Math.random() * 460;
    const spread = (Math.random() + Math.random() - 1) * 95;
    const sy = h / 2 + spread;
    const len = 18 + Math.random() * 68;
    ctx.fillStyle = `rgba(12, 14, 17, ${0.14 + Math.random() * 0.24})`;
    ctx.fillRect(sx, sy, len, 2.2 + Math.random() * 2.5);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  // 瀝青骨材微凹凸法線貼圖
  const nc = document.createElement('canvas');
  nc.width = 256;
  nc.height = 256;
  const nctx = nc.getContext('2d')!;
  const img = nctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const p = i / 4;
    const x = p % 256;
    const y = Math.floor(p / 256);
    const nx = (hash2(x, y) - 0.5) * 38;
    const ny = (hash2(x + 91, y + 37) - 0.5) * 38;
    img.data[i] = clampByte(128 + nx);
    img.data[i + 1] = clampByte(128 + ny);
    img.data[i + 2] = 245;
    img.data[i + 3] = 255;
  }
  nctx.putImageData(img, 0, 0);
  const normalMap = new THREE.CanvasTexture(nc);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(36, 8);

  return { map, normalMap };
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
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
    ctx.font = idx === 0 ? 'bold 72px system-ui, "Noto Sans TC", sans-serif' : 'bold 42px system-ui, sans-serif';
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
  const glowMats: Array<{ mat: THREE.MeshStandardMaterial; scale: number }> = [];
  const pointLights: THREE.PointLight[] = [];

  if (def.id === 'songshan' && def.runway) {
    const rw = def.runway;
    // 建立對齊真實跑道航向（92.22°）的機場主容器
    const airportRig = new THREE.Group();
    airportRig.position.set(rw.centerX, rw.elevation, rw.centerZ);
    // PlaneGeometry 預設長軸為 +X；當 heading=PI/2 時朝正東 +X，故 rotation.y = PI/2 - rw.heading
    airportRig.rotation.y = Math.PI / 2 - rw.heading;
    group.add(airportRig);

    // 1. 寫實 2048px 跑道主面（含輪胎接地黑痕與法線微凹凸）
    const { map: rwTex, normalMap: rwNorm } = makeRealisticRunwayTextures();
    const rwGeo = new THREE.PlaneGeometry(rw.length, rw.width);
    rwGeo.rotateX(-Math.PI / 2);
    const rwMat = new THREE.MeshStandardMaterial({
      map: rwTex,
      normalMap: rwNorm,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.78,
      metalness: 0.05
    });
    const rwMesh = new THREE.Mesh(rwGeo, rwMat);
    rwMesh.position.y = 0.04;
    rwMesh.receiveShadow = true;
    airportRig.add(rwMesh);
    disposables.push(rwTex, rwNorm, rwGeo, rwMat);

    // 跑道邊燈與兩端進近燈光排架（ALS）
    const edgeCount = 60;
    const lampGeo = new THREE.SphereGeometry(0.34, 6, 5);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: 0xffd27a,
      emissiveIntensity: 1.8
    });
    glowMats.push({ mat: lampMat, scale: 1.0 });
    const totalLamps = edgeCount * 2 + 40;
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, totalLamps);
    const dummy = new THREE.Object3D();
    let lIdx = 0;
    for (let i = 0; i < edgeCount; i++) {
      const x = -rw.length * 0.495 + (i / (edgeCount - 1)) * rw.length * 0.99;
      for (const side of [-1, 1]) {
        dummy.position.set(x, 0.32, side * (rw.width * 0.5 + 1.2));
        dummy.updateMatrix();
        lamps.setMatrixAt(lIdx++, dummy.matrix);
      }
    }
    // 兩端進近中線排燈
    for (const endSign of [-1, 1]) {
      for (let row = 1; row <= 4; row++) {
        const ax = endSign * (rw.length * 0.5 + row * 48);
        for (let k = -2; k <= 2; k++) {
          dummy.position.set(ax, 0.45, k * 4.2);
          dummy.updateMatrix();
          lamps.setMatrixAt(lIdx++, dummy.matrix);
        }
      }
    }
    lamps.count = lIdx;
    lamps.instanceMatrix.needsUpdate = true;
    airportRig.add(lamps);
    disposables.push(lampGeo, lampMat);

    // 2. 松山機場第一／第二航廈群、波浪弧頂、8 座立體登機空橋與塔台（精確落於南側停機坪邊界 across ≈ +515m）
    const termWhite = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.42, metalness: 0.16 });
    const roofMetal = new THREE.MeshPhysicalMaterial({
      color: 0x475569,
      roughness: 0.28,
      metalness: 0.62,
      clearcoat: 0.5
    });
    const termGlass = new THREE.MeshPhysicalMaterial({
      color: 0x3b769e,
      roughness: 0.12,
      metalness: 0.45,
      clearcoat: 1.0,
      emissive: 0xffcf86,
      emissiveIntensity: 0.25
    });
    const jetwayMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.38, metalness: 0.42 });
    const signTex = makeTextPlate(['臺北松山國際機場', 'TAIPEI SONGSHAN AIRPORT'], '#16355c', '#f8fafc', '#d4a853');
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.45 });
    glowMats.push({ mat: termGlass, scale: 0.25 }, { mat: signMat, scale: 0.38 });
    disposables.push(termWhite, roofMetal, termGlass, jetwayMat, signTex, signMat);

    // 主航廈大廳與兩翼候機長廊（對齊 RCSS.json 停機坪南緣）
    const t1Pos = runwayFrameToWorld(525, 160, rw);
    const termComplex = new THREE.Group();
    termComplex.position.set(t1Pos.x, rw.elevation, t1Pos.z);
    termComplex.rotation.y = Math.PI / 2 - rw.heading;

    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(360, 20, 74), termWhite);
    mainHall.position.y = 10;
    mainHall.castShadow = true;
    mainHall.receiveShadow = true;

    const curtain = new THREE.Mesh(new THREE.BoxGeometry(344, 12, 76), termGlass);
    curtain.position.y = 10.5;

    // 弧形懸挑大屋頂與航廈立牌
    const waveRoof = new THREE.Mesh(new THREE.CylinderGeometry(44, 44, 376, 20, 1, false, -0.75, 1.5).rotateZ(Math.PI / 2), roofMetal);
    waveRoof.scale.set(1, 0.32, 1.05);
    waveRoof.position.y = 11.5;
    waveRoof.castShadow = true;

    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(36, 9), signMat);
    signBoard.position.set(0, 25.2, -36);
    signBoard.rotation.y = Math.PI;

    termComplex.add(mainHall, curtain, waveRoof, signBoard);

    // 8 座延伸至停機坪的立體伸縮玻璃空橋（Jetways）
    for (let j = 0; j < 8; j++) {
      const jx = -148 + j * 42;
      const rotunda = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 8.5, 12), jetwayMat);
      rotunda.position.set(jx, 6.2, -41);
      const bridgeArm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.4, 28), jetwayMat);
      bridgeArm.position.set(jx - 3.5, 6.4, -54);
      bridgeArm.rotation.y = 0.24;
      const bogie = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 6.2, 8), roofMetal);
      bogie.position.set(jx - 6.2, 3.1, -65);
      termComplex.add(rotunda, bridgeArm, bogie);
    }

    // 58m 松山機場飛航管制塔台
    const towerShaft = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 6.8, 48, 14), termWhite);
    towerShaft.position.set(215, 24, -12);
    towerShaft.castShadow = true;
    const towerCab = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 5.6, 8.5, 14), termGlass);
    towerCab.position.set(215, 51, -12);
    const towerRoof = new THREE.Mesh(new THREE.CylinderGeometry(9.8, 9.8, 2.0, 14), roofMetal);
    towerRoof.position.set(215, 56.2, -12);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.4, 9, 8), roofMetal);
    spire.position.set(215, 61.5, -12);
    termComplex.add(towerShaft, towerCab, towerRoof, spire);
    group.add(termComplex);

    // 停機坪靜態停靠客機（2 架 A320neo 停靠空橋旁，增添真實國際空港生機）
    for (const [standX, standZ, yawOff] of [
      [-64, -84, 0.04],
      [62, -84, -0.02]
    ]) {
      const parked = buildProceduralAircraft(getAircraftSpec('a320neo')).root;
      parked.position.set(standX, 0, standZ);
      parked.rotation.y = yawOff;
      termComplex.add(parked);
    }
  }

  if (def.id === 'wuling' && road) {
    // 合歡山・武嶺 3275m 立體觀景台、木欄杆、石碑牌樓與重簷六角木涼亭（對齊 16km 環線 0.225 最高點，並於 0.62 增設松雪樓高山觀雲驛站）
    const pt = road.pointAt(road.totalLength * 0.225);
    const yaw = -pt.heading;
    const plaza = new THREE.Group();
    const nx = Math.cos(pt.heading);
    const nz = Math.sin(pt.heading);
    plaza.position.set(pt.x + nx * 13.5, pt.y - 0.1, pt.z + nz * 13.5);
    plaza.rotation.y = yaw;

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7c776f, roughness: 0.9 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x6e4e35, roughness: 0.84 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.82 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b2d23, roughness: 0.78 });
    const steleTex = makeTextPlate(['武 嶺', '標高 3275 公尺'], '#2c2823', '#f5d27a', '#d7b25a');
    const steleFrontMat = new THREE.MeshStandardMaterial({
      map: steleTex,
      emissive: 0x3b2a0c,
      emissiveIntensity: 0.45,
      roughness: 0.48
    });
    glowMats.push({ mat: steleFrontMat, scale: 0.42 });

    // 石砌擋土基座與木棧平台
    const base = new THREE.Mesh(new THREE.BoxGeometry(16, 8.5, 24), stoneMat);
    base.position.set(4.0, -3.4, 0);
    base.receiveShadow = true;
    const woodDeck = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.35, 23.6), deckMat);
    woodDeck.position.set(4.0, 0.95, 0);
    woodDeck.receiveShadow = true;
    plaza.add(base, woodDeck);

    // 觀景台木質護欄
    for (let z = -11; z <= 11; z += 2.2) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), woodMat);
      post.position.set(11.5, 1.65, z);
      plaza.add(post);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 22.4), woodMat);
    topRail.position.set(11.5, 2.18, 0);
    plaza.add(topRail);

    // 石階
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 9), stoneMat);
      step.position.set(-4.3 + s * 0.45, 0.18 + s * 0.28, -3.5);
      plaza.add(step);
    }

    // 武嶺 3275m 標誌石碑牌樓
    const stele = new THREE.Mesh(new THREE.BoxGeometry(1.25, 4.5, 5.8), stoneMat);
    stele.position.set(-1.2, 3.2, -3.5);
    stele.castShadow = true;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 2.45), steleFrontMat);
    face.position.set(-1.84, 3.55, -3.5);
    face.rotation.y = -Math.PI / 2;
    const faceBack = face.clone();
    faceBack.position.x = -0.56;
    faceBack.rotation.y = Math.PI / 2;
    plaza.add(stele, face, faceBack);

    // 重簷六角木構涼亭
    const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(5.5, 1.8, 6), roofMat);
    lowerRoof.position.set(4.8, 5.8, 4.5);
    lowerRoof.castShadow = true;
    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.6, 6), roofMat);
    upperRoof.position.set(4.8, 7.1, 4.5);
    upperRoof.castShadow = true;
    plaza.add(lowerRoof, upperRoof);
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 4.2, 8), woodMat);
      colMesh.position.set(4.8 + Math.cos(a) * 3.3, 3.1, 4.5 + Math.sin(a) * 3.3);
      colMesh.castShadow = true;
      plaza.add(colMesh);
    }
    group.add(plaza);

    // 環線北段 0.62：松雪樓／合歡山莊斜頂高山景觀旅館驛站
    const lodgePt = road.pointAt(road.totalLength * 0.62);
    const lnx = Math.cos(lodgePt.heading);
    const lnz = Math.sin(lodgePt.heading);
    const lodge = new THREE.Group();
    lodge.position.set(lodgePt.x - lnx * 16.5, lodgePt.y - 0.1, lodgePt.z - lnz * 16.5);
    lodge.rotation.y = -lodgePt.heading;
    const lodgePlinth = new THREE.Mesh(new THREE.BoxGeometry(18, 9, 32), stoneMat);
    lodgePlinth.position.y = -4.2;
    const lodgeBody = new THREE.Mesh(new THREE.BoxGeometry(14, 9.6, 28), new THREE.MeshStandardMaterial({ color: 0xe2dcd0, roughness: 0.78 }));
    lodgeBody.position.y = 4.8;
    const lodgeRoof = new THREE.Mesh(new THREE.ConeGeometry(16, 4.8, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: 0x244c6e, roughness: 0.55 }));
    lodgeRoof.scale.set(0.85, 1, 1.55);
    lodgeRoof.position.y = 11.8;
    lodge.add(lodgePlinth, lodgeBody, lodgeRoof);
    group.add(lodge);

    disposables.push(stoneMat, deckMat, woodMat, roofMat, steleTex, steleFrontMat);
  }

  if (def.id === 'jiufen' && road) {
    // 九份老街立體山城：毛石基座、騎樓木柱、外挑木欄露台、雙坡黑瓦斜屋頂、山腰錯落暖光民居群、紅燈籠串與繁體招牌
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
      emissiveIntensity: 1.5,
      roughness: 0.4
    });

    const shojiTex = (() => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#cf8d3a';
      ctx.fillRect(0, 0, 128, 64);
      ctx.strokeStyle = '#2a1a10';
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
      emissiveIntensity: 0.92,
      roughness: 0.5
    });
    const stoneBaseMat = new THREE.MeshStandardMaterial({ color: 0x45423e, roughness: 0.92 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x463529, roughness: 0.84 });
    const woodTrimMat = new THREE.MeshStandardMaterial({ color: 0x614027, roughness: 0.78 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e1f22, roughness: 0.65, metalness: 0.12 });
    glowMats.push({ mat: lanternMat, scale: 0.92 }, { mat: warmWinMat, scale: 0.52 });
    disposables.push(lanternTex, shojiTex, lanternMat, warmWinMat, stoneBaseMat, wallMat, woodTrimMat, roofMat);

    const signs = ['九份老街', '阿妹茶樓', '傳統芋圓', '昇平戲院', '山城茶坊', '阿柑姨芋圓', '悲情城市', '草仔粿'];
    const signMats = signs.map((txt, idx) => {
      const tex = makeTextPlate([txt], idx % 2 === 0 ? '#1c0907' : '#0f1318', '#ffdf9a', '#d8a24a');
      const m = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: 0.82,
        roughness: 0.4
      });
      glowMats.push({ mat: m, scale: 0.32 });
      disposables.push(tex, m);
      return m;
    });

    const lanternGeo = new THREE.SphereGeometry(0.36, 8, 6);
    const lanternPos: { x: number; y: number; z: number }[] = [];
    const segs = road.segments;
    const hw = road.halfWidth;
    const dummy = new THREE.Object3D();

    const start = Math.floor(segs.length * 0.06);
    const end = Math.floor(segs.length * 0.86);
    let lightCount = 0;

    // 雙坡黑瓦斜屋頂共用幾何
    const pitchedRoofGeo = new THREE.CylinderGeometry(5.6, 5.6, 11.2, 3);
    pitchedRoofGeo.rotateX(Math.PI / 2);
    pitchedRoofGeo.rotateZ(Math.PI);
    pitchedRoofGeo.scale(1.05, 0.36, 1);
    disposables.push(pitchedRoofGeo);

    for (let i = start; i < end; i++) {
      const s = segs[i];
      if (s.elevated) continue; // 陰陽海跨海高架段不放置山城茶樓，保持純淨壯闊海景
      const fracS = i / segs.length;
      // 九份老街核心段 (0.07..0.34) 與金瓜石祈堂山城段 (0.56..0.82)
      const inTown = (fracS >= 0.07 && fracS <= 0.34) || (fracS >= 0.56 && fracS <= 0.82);
      if (!inTown) continue;
      const yaw = Math.atan2(s.ux, s.uz);

      if (i % 2 === 0) {
        const wirePts: THREE.Vector3[] = [];
        for (let k = -4; k <= 4; k++) {
          const frac = k / 4;
          const sag = (1 - frac * frac) * 0.95;
          const lx = s.ax + s.nx * frac * (hw + 0.8);
          const ly = s.ay + 6.5 - sag;
          const lz = s.az + s.nz * frac * (hw + 0.8);
          lanternPos.push({ x: lx, y: ly, z: lz });
          wirePts.push(new THREE.Vector3(lx, ly + 0.42, lz));
        }
        const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePts);
        const wireMat = new THREE.LineBasicMaterial({ color: 0x161414 });
        group.add(new THREE.Line(wireGeo, wireMat));
        disposables.push(wireGeo, wireMat);

        if (lightCount < 10 && i % 6 === 0) {
          const pl = new THREE.PointLight(0xff783c, 42, 48, 1.5);
          pl.position.set(s.ax, s.ay + 6.1, s.az);
          group.add(pl);
          pointLights.push(pl);
          lightCount++;
        }
      }

      // 兩側立體階梯茶樓（騎樓柱列 + 外挑木欄陽台 + 雙坡斜瓦屋頂 + 招牌）
      if (i % 2 === 0) {
        for (const side of [-1, 1]) {
          if (side === 1 && hash2(i, 7) > 0.52) continue;
          const stories = 2 + (hash2(i, side + 11) > 0.55 ? 1 : 0);
          const h = stories * 3.4;
          const bx = s.ax + s.nx * side * (hw + 5.6);
          const bz = s.az + s.nz * side * (hw + 5.6);

          const house = new THREE.Group();
          house.position.set(bx, s.ay, bz);
          house.rotation.y = yaw;

          // 毛石擋土基座（深插山坡防懸空）
          const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.6, 8.0, 10.2), stoneBaseMat);
          plinth.position.y = -3.9;
          // 一樓內退騎樓店面與木柱
          const firstFloor = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.4, 9.6), wallMat);
          firstFloor.position.set(-side * 0.45, 1.7, 0);
          const shopWin = new THREE.Mesh(new THREE.BoxGeometry(6.6, 2.1, 7.2), warmWinMat);
          shopWin.position.set(-side * 0.45, 1.5, 0);
          for (const pz of [-4.2, 0, 4.2]) {
            const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.4, 8), woodTrimMat);
            pillar.position.set(side * 3.3, 1.7, pz);
            house.add(pillar);
          }

          // 二／三樓外挑茶樓木樓與觀海陽台欄杆
          const upperH = h - 3.4;
          const upperBody = new THREE.Mesh(new THREE.BoxGeometry(7.4, upperH, 9.8), wallMat);
          upperBody.position.y = 3.4 + upperH * 0.5;
          const upperWin = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.85, 7.8), warmWinMat);
          upperWin.position.y = 4.9;
          const balconySlab = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.28, 10.2), woodTrimMat);
          balconySlab.position.y = 3.45;
          const railing = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.95, 10.0), woodTrimMat);
          railing.position.set(side * 4.15, 4.0, 0);

          // 雙坡出簷黑瓦斜屋頂與屋簷紅燈籠
          const roof = new THREE.Mesh(pitchedRoofGeo, roofMat);
          roof.position.y = h + 1.05;
          for (const lz of [-3.6, 0, 3.6]) {
            const worldL = new THREE.Vector3(side * 4.1, h - 0.35, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
            lanternPos.push({ x: bx + worldL.x, y: s.ay + worldL.y, z: bz + worldL.z });
          }

          house.add(plinth, firstFloor, shopWin, upperBody, upperWin, balconySlab, railing, roof);

          // 路側雙面發光繁體招牌
          const signMat = signMats[(i + (side > 0 ? 3 : 0)) % signMats.length];
          const sx = side * 4.85;
          const signFrame = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.5, 0.22), roofMat);
          signFrame.position.set(sx, 4.8, -2.2);
          const signFaceF = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 1.36), signMat);
          signFaceF.position.set(sx, 4.8, -2.33);
          signFaceF.rotation.y = Math.PI;
          const signFaceB = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 1.36), signMat);
          signFaceB.position.set(sx, 4.8, -2.07);
          house.add(signFrame, signFaceF, signFaceB);
          group.add(house);
        }
      }
    }

    // 山坡上下錯落遠景山城聚落民居（72 棟立體屋舍與暖光窗戶，營造九份層層疊疊山城景深）
    const hillHouseGeo = new THREE.BoxGeometry(7.5, 8.5, 8.5);
    const hillWinGeo = new THREE.BoxGeometry(7.8, 1.7, 6.2);
    const hillRoofGeo = new THREE.ConeGeometry(6.4, 2.4, 4);
    hillRoofGeo.rotateY(Math.PI / 4);
    const hillCount = 72;
    const hInst = new THREE.InstancedMesh(hillHouseGeo, wallMat, hillCount);
    const wInst = new THREE.InstancedMesh(hillWinGeo, warmWinMat, hillCount);
    const rInst = new THREE.InstancedMesh(hillRoofGeo, roofMat, hillCount);
    let hPlaced = 0;
    for (let k = 0; k < hillCount; k++) {
      const seg = segs[Math.floor((0.15 + hash2(k, 19) * 0.7) * segs.length)];
      const upHill = hash2(k, 31) > 0.32 ? -1 : 1; // 西側上山坡為主、東側下山腰點綴
      const lateralOff = (hw + 22 + hash2(k, 43) * 145) * upHill;
      const hx = seg.ax + seg.nx * lateralOff + (hash2(k, 59) - 0.5) * 18;
      const hz = seg.az + seg.nz * lateralOff + (hash2(k, 71) - 0.5) * 18;
      const hy = hf.sample(hx, hz);
      if (hy < 6) continue;
      const rot = hash2(k, 83) * 0.5 - 0.25;
      dummy.position.set(hx, hy + 2.8, hz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(0.85 + hash2(k, 97) * 0.45, 0.85 + hash2(k, 103) * 0.5, 0.85 + hash2(k, 109) * 0.4);
      dummy.updateMatrix();
      hInst.setMatrixAt(hPlaced, dummy.matrix);

      dummy.position.set(hx, hy + 4.4, hz);
      dummy.updateMatrix();
      wInst.setMatrixAt(hPlaced, dummy.matrix);

      dummy.position.set(hx, hy + 7.8, hz);
      dummy.updateMatrix();
      rInst.setMatrixAt(hPlaced, dummy.matrix);
      hPlaced++;
    }
    hInst.count = wInst.count = rInst.count = hPlaced;
    hInst.instanceMatrix.needsUpdate = true;
    wInst.instanceMatrix.needsUpdate = true;
    rInst.instanceMatrix.needsUpdate = true;
    group.add(hInst, wInst, rInst);
    disposables.push(hillHouseGeo, hillWinGeo, hillRoofGeo);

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
    disposables.push(lanternGeo);
  }

  if (def.id === 'taimali' && road) {
    // 台東太麻里海岸：跨海路燈 + 台鐵海景高架觀景車站（經典朱紅海岸鐵欄杆）+ 臨海聚落白牆斜瓦民居群
    const segs = road.segments;
    const hw = road.halfWidth;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x7b838d, roughness: 0.7, metalness: 0.35 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: 0xffb354, emissiveIntensity: 1.8 });
    glowMats.push({ mat: bulbMat, scale: 0.85 });
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 8.6, 8);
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

    // 太麻里／多良雙海景高架車站月台與經典朱紅欄杆（分別位於第一與第二跨海弧形大橋前黃金海景位）
    const stPt = road.pointAt(road.totalLength * 0.172);
    const stGroup = new THREE.Group();
    const nx = Math.cos(stPt.heading);
    const nz = Math.sin(stPt.heading);
    stGroup.position.set(stPt.x - nx * (hw + 11.5), stPt.y + 2.8, stPt.z - nz * (hw + 11.5));
    stGroup.rotation.y = -stPt.heading;

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.85 });
    const redRailMat = new THREE.MeshStandardMaterial({ color: 0xd92d20, roughness: 0.45, metalness: 0.25 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.35 });
    const stationTex = makeTextPlate(['太 麻 里', 'TAIMALI STATION'], '#f8fafc', '#1e3a8a', '#1e3a8a');
    const stationSignMat = new THREE.MeshStandardMaterial({ map: stationTex, roughness: 0.4 });

    const platform = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.2, 54), concreteMat);
    for (const pz of [-20, -6, 8, 22]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 14, 2.2), concreteMat);
      pier.position.set(0, -7.2, pz);
      stGroup.add(pier);
    }
    // 經典面海朱紅鐵欄杆
    const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 53.5), redRailMat);
    railBar.position.set(4.1, 1.55, 0);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 53.5), redRailMat);
    railMid.position.set(4.1, 1.08, 0);
    stGroup.add(platform, railBar, railMid);
    for (let rz = -26; rz <= 26; rz += 2.6) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.16), redRailMat);
      post.position.set(4.1, 1.1, rz);
      stGroup.add(post);
    }
    // 候車雨棚與台鐵站名牌
    const shelter = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 24), canopyMat);
    shelter.position.set(-0.5, 4.1, 0);
    shelter.rotation.z = -0.08;
    for (const sz of [-9, 0, 9]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8), canopyMat);
      col.position.set(-0.5, 2.3, sz);
      stGroup.add(col);
    }
    const stBoard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.3, 2.8), stationSignMat);
    stBoard.position.set(2.4, 2.4, -4);
    stGroup.add(shelter, stBoard);
    group.add(stGroup);

    // 金崙海景觀景月台（位於第二跨海長橋北端 0.34 處）
    const st2Pt = road.pointAt(road.totalLength * 0.34);
    const st2 = stGroup.clone();
    const nx2 = Math.cos(st2Pt.heading);
    const nz2 = Math.sin(st2Pt.heading);
    st2.position.set(st2Pt.x - nx2 * (hw + 11.5), st2Pt.y + 2.8, st2Pt.z - nz2 * (hw + 11.5));
    st2.rotation.y = -st2Pt.heading;
    group.add(st2);

    // 太平洋潮間帶天然海岸礁石群（點綴整條 8km 海岸線，消除平直單調水岸線）
    const rockGeo = new THREE.DodecahedronGeometry(3.2, 1);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x3f4348, roughness: 0.88 });
    const rockCount = 96;
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    for (let r = 0; r < rockCount; r++) {
      const rFrac = (r / rockCount) * 0.48;
      const rp = road.pointAt(road.totalLength * rFrac);
      const rnx = Math.cos(rp.heading);
      const rnz = Math.sin(rp.heading);
      const seaOff = hw + 14 + hash2(r, 41) * 48;
      const rx = rp.x - rnx * seaOff;
      const rz = rp.z - rnz * seaOff;
      const ry = Math.max(-0.8, hf.sample(rx, rz));
      dummy.position.set(rx, ry + 0.4, rz);
      dummy.rotation.set(hash2(r, 11), hash2(r, 23) * Math.PI, hash2(r, 37));
      dummy.scale.set(0.8 + hash2(r, 59) * 1.6, 0.5 + hash2(r, 67) * 0.8, 0.8 + hash2(r, 79) * 1.5);
      dummy.updateMatrix();
      rockInst.setMatrixAt(r, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    group.add(rockInst);
    disposables.push(rockGeo, rockMat);

    // 海岸山腳東台灣臨海聚落民居（26 棟白牆紅／灰斜瓦立體小屋）
    const houseWallMat = new THREE.MeshStandardMaterial({ color: 0xebe8e0, roughness: 0.82 });
    const tileRoofMat = new THREE.MeshStandardMaterial({ color: 0x9a4432, roughness: 0.68 });
    const houseGeo = new THREE.BoxGeometry(8.2, 6.8, 9.6);
    const roofGeo = new THREE.ConeGeometry(7.2, 2.4, 4);
    roofGeo.rotateY(Math.PI / 4);
    const hCount = 26;
    const hMesh = new THREE.InstancedMesh(houseGeo, houseWallMat, hCount);
    const rMesh = new THREE.InstancedMesh(roofGeo, tileRoofMat, hCount);
    let placed = 0;
    for (let k = 0; k < hCount; k++) {
      const frac = k < 14 ? 0.08 + (k / 14) * 0.22 : 0.72 + ((k - 14) / 12) * 0.22;
      const p = road.pointAt(road.totalLength * frac);
      if (p.elevated) continue;
      const rnx = Math.cos(p.heading);
      const rnz = Math.sin(p.heading);
      const off = hw + 18 + hash2(k, 17) * 52;
      const hx = p.x - rnx * off;
      const hz = p.z - rnz * off;
      const hy = hf.sample(hx, hz);
      if (hy < 3) continue;
      dummy.position.set(hx, hy + 2.4, hz);
      dummy.rotation.set(0, -p.heading + (hash2(k, 31) - 0.5) * 0.3, 0);
      dummy.scale.setScalar(0.85 + hash2(k, 53) * 0.35);
      dummy.updateMatrix();
      hMesh.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(hx, hy + 6.5, hz);
      dummy.updateMatrix();
      rMesh.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    hMesh.count = rMesh.count = placed;
    hMesh.instanceMatrix.needsUpdate = true;
    rMesh.instanceMatrix.needsUpdate = true;
    group.add(hMesh, rMesh);

    disposables.push(
      poleMat, bulbMat, poleGeo, bulbGeo,
      concreteMat, redRailMat, canopyMat, stationTex, stationSignMat,
      houseWallMat, tileRoofMat, houseGeo, roofGeo
    );
  } else if (def.id === 'beiyi' && road) {
    // 北宜公路（台9線 56.5K 石牌縣界公園「金面大觀」牌樓石碑 + 海倫咖啡餐車觀景台 + 坪林翠綠茶園梯田）
    const sp = road.pointAt(road.totalLength * 0.252);
    const rnx = Math.cos(sp.heading);
    const rnz = Math.sin(sp.heading);
    const hw = road.halfWidth;
    const gx = sp.x + rnx * (hw + 7.5);
    const gz = sp.z + rnz * (hw + 7.5);

    const plaza = new THREE.Group();
    plaza.position.set(gx, sp.y, gz);
    plaza.rotation.y = -sp.heading;

    const deckMat = new THREE.MeshStandardMaterial({ color: 0x6b513b, roughness: 0.85 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.8 });
    const truckMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35, metalness: 0.2 });
    const roofRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
    const steleTex = makeTextPlate(['北宜公路 56.5K', '石牌縣界・金面大觀 538M'], '#1b352a', '#fde68a', '#f59e0b');
    const steleMat = new THREE.MeshStandardMaterial({ map: steleTex, emissiveMap: steleTex, emissive: 0xffffff, emissiveIntensity: 0.22 });
    const cafeTex = makeTextPlate(['海倫咖啡', '北宜跑山車友聖地'], '#3b1d12', '#fef08a', '#fb923c');
    const cafeMat = new THREE.MeshStandardMaterial({ map: cafeTex, emissiveMap: cafeTex, emissive: 0xffffff, emissiveIntensity: 0.32 });
    glowMats.push({ mat: steleMat, scale: 0.28 }, { mat: cafeMat, scale: 0.45 });

    const woodDeck = new THREE.Mesh(new THREE.BoxGeometry(12, 1.4, 24), deckMat);
    woodDeck.position.set(0, -0.5, 0);
    const stele = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.2, 4.8), stoneMat);
    stele.position.set(-2.2, 2.2, -5.5);
    const stelePlate = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.8), steleMat);
    stelePlate.position.set(-2.78, 2.6, -5.5);
    stelePlate.rotation.y = -Math.PI / 2;

    // 海倫咖啡車友餐車與遮陽棚
    const van = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.5, 5.4), truckMat);
    van.position.set(1.2, 1.45, 3.2);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 5.6), roofRed);
    awning.position.set(-0.6, 2.5, 3.2);
    awning.rotation.z = 0.22;
    const cafeSign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.25), cafeMat);
    cafeSign.position.set(-0.15, 3.25, 3.2);
    cafeSign.rotation.y = -Math.PI / 2;
    plaza.add(woodDeck, stele, stelePlate, van, awning, cafeSign);
    group.add(plaza);

    // 坪林山坡層層茶園綠籬（InstancedMesh 整齊茶樹帶）
    const teaGeo = new THREE.BoxGeometry(24, 1.15, 2.4);
    const teaMat = new THREE.MeshStandardMaterial({ color: 0x3b6e28, roughness: 0.9 });
    const teaRows = 54;
    const teaInst = new THREE.InstancedMesh(teaGeo, teaMat, teaRows);
    const dummy = new THREE.Object3D();
    for (let k = 0; k < teaRows; k++) {
      const f = 0.03 + (k / teaRows) * 0.2;
      const p = road.pointAt(road.totalLength * f);
      const tx = p.x - Math.cos(p.heading) * (hw + 16 + (k % 3) * 9);
      const tz = p.z - Math.sin(p.heading) * (hw + 16 + (k % 3) * 9);
      dummy.position.set(tx, hf.sample(tx, tz) + 0.45, tz);
      dummy.rotation.set(0, -p.heading, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      teaInst.setMatrixAt(k, dummy.matrix);
    }
    teaInst.instanceMatrix.needsUpdate = true;
    group.add(teaInst);
    disposables.push(deckMat, stoneMat, truckMat, roofRed, steleTex, steleMat, cafeTex, cafeMat, teaGeo, teaMat);
  } else if (def.id === 'suhua' && road) {
    // 蘇花公路：「台灣八景・清水斷崖」花蓮白大理石巨碑 + 匯德觀景涼亭 + 海岸巨礁
    const sp = road.pointAt(road.totalLength * 0.168);
    const hw = road.halfWidth;
    const rx = Math.cos(sp.heading);
    const rz = Math.sin(sp.heading);
    const spot = new THREE.Group();
    spot.position.set(sp.x + rx * (hw + 6.5), sp.y, sp.z + rz * (hw + 6.5));
    spot.rotation.y = -sp.heading;

    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.62, metalness: 0.05 });
    const pavMat = new THREE.MeshStandardMaterial({ color: 0x3f4c59, roughness: 0.72 });
    const signTex = makeTextPlate(['臺灣八景・清水斷崖', 'QINGSHUI CLIFF · 台9丁線'], '#1f2937', '#f8fafc', '#38bdf8');
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.25 });
    glowMats.push({ mat: signMat, scale: 0.32 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(10, 4.5, 20), pavMat);
    deck.position.set(0, -2.15, 0);
    const monolith = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 2.8), marbleMat);
    monolith.position.set(-1.5, 2.6, -2.5);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.3), signMat);
    plaque.position.set(-2.34, 3.1, -2.5);
    plaque.rotation.y = -Math.PI / 2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.6, 6), pavMat);
    roof.position.set(0.6, 4.5, 4.8);
    spot.add(deck, monolith, plaque, roof);
    for (const [px, pz] of [[-1.6, 3.0], [2.6, 3.0], [-1.6, 6.6], [2.6, 6.6]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.8, 8), marbleMat);
      col.position.set(px, 1.9, pz);
      spot.add(col);
    }
    group.add(spot);
    disposables.push(marbleMat, pavMat, signTex, signMat);
  } else if (def.id === 'tw136' && road) {
    // 136 縣道太平跑山聖地：「赤崁頂 1175m」經典紅底白字地標石碑 + 弧形觀景護牆與車友休憩棚
    const sp = road.pointAt(road.totalLength * 0.242);
    const hw = road.halfWidth;
    const rx = Math.cos(sp.heading);
    const rz = Math.sin(sp.heading);
    const summit = new THREE.Group();
    summit.position.set(sp.x + rx * (hw + 7.2), sp.y, sp.z + rz * (hw + 7.2));
    summit.rotation.y = -sp.heading;

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.86 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
    const steleTex = makeTextPlate(['赤 崁 頂', '136 縣道 · 海拔 1175M'], '#991b1b', '#ffffff', '#fde047');
    const steleMat = new THREE.MeshStandardMaterial({ map: steleTex, emissiveMap: steleTex, emissive: 0xffffff, emissiveIntensity: 0.3 });
    glowMats.push({ mat: steleMat, scale: 0.38 });

    const pad = new THREE.Mesh(new THREE.BoxGeometry(12, 3.6, 22), concreteMat);
    pad.position.set(0, -1.7, 0);
    const monument = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.4, 3.8), concreteMat);
    monument.position.set(-2.2, 2.2, 0);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.9), steleMat);
    face.position.set(-2.95, 2.5, 0);
    face.rotation.y = -Math.PI / 2;
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 8.2), redMat);
    shelterRoof.position.set(1.8, 3.4, 5.2);
    summit.add(pad, monument, face, shelterRoof);
    for (const [px, pz] of [[0, 1.6], [3.4, 1.6], [0, 8.6], [3.4, 8.6]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.3, 8), concreteMat);
      col.position.set(px, 1.65, pz);
      summit.add(col);
    }
    group.add(summit);
    disposables.push(concreteMat, redMat, steleTex, steleMat);
  } else if (def.id === 'tw7b' && road) {
    // 台7乙線 8.2K 追焦聖地：車友萊爾富休憩便利站 + 8.2K 追焦攝影師剪影與三腳架 + 減速注意重機黃牌
    const sp = road.pointAt(road.totalLength * 0.232);
    const hw = road.halfWidth;
    const rx = Math.cos(sp.heading);
    const rz = Math.sin(sp.heading);
    const hub = new THREE.Group();
    hub.position.set(sp.x + rx * (hw + 8.8), sp.y, sp.z + rz * (hw + 8.8));
    hub.rotation.y = -sp.heading;

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
    const blueBar = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 });
    const redBar = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
    const shopTex = makeTextPlate(['Hi-Life 萊爾富', '台7乙五寮車友驛站'], '#1e3a8a', '#ffffff', '#ef4444');
    const shopMat = new THREE.MeshStandardMaterial({ map: shopTex, emissiveMap: shopTex, emissive: 0xffffff, emissiveIntensity: 0.55 });
    const camSpotTex = makeTextPlate(['台7乙 8.2K 追焦彎', '減速慢行・小心對向來車'], '#facc15', '#111827', '#dc2626');
    const camSpotMat = new THREE.MeshStandardMaterial({ map: camSpotTex, emissiveMap: camSpotTex, emissive: 0xffffff, emissiveIntensity: 0.22 });
    glowMats.push({ mat: shopMat, scale: 0.55 }, { mat: camSpotMat, scale: 0.26 });

    const shop = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 13.5), wallMat);
    shop.position.set(1.8, 2.1, 0);
    const trimB = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.55, 13.7), blueBar);
    trimB.position.set(1.8, 4.05, 0);
    const trimR = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.32, 13.7), redBar);
    trimR.position.set(1.8, 3.6, 0);
    const fascia = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.45), shopMat);
    fascia.position.set(-1.92, 3.55, 0);
    fascia.rotation.y = -Math.PI / 2;

    // 路旁 8.2K 追焦彎黃牌與攝影師＋三腳架剪影
    const warnBoard = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.5), camSpotMat);
    warnBoard.position.set(-3.4, 2.8, -8.5);
    warnBoard.rotation.y = -Math.PI / 2;
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const tripod = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.35, 3), darkMat);
    tripod.position.set(-4.2, 0.68, -6.2);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.62, 8), darkMat);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(-4.35, 1.42, -6.2);

    hub.add(shop, trimB, trimR, fascia, warnBoard, tripod, lens);
    group.add(hub);
    disposables.push(wallMat, blueBar, redBar, shopTex, shopMat, camSpotTex, camSpotMat, darkMat);
  }

  return {
    group,
    setLanternGlow(glow: number) {
      for (const item of glowMats) item.mat.emissiveIntensity = glow * item.scale;
      for (const pl of pointLights) pl.intensity = glow * 16;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    }
  };
}
