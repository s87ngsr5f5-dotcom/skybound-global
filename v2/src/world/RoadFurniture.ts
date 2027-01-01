// 完整台灣道路基礎設施與街景系統：
// 1. 路面大型白色車道指向箭頭、「慢」字標線、省道盾牌噴字
// 2. 台北都會完整十字路口（垂直交叉街口延伸段 + 四角斑馬線 + 黃網狀線 + 即時週期變色紅綠燈號誌桿 + 玻璃公車候車亭）
// 3. 台灣山海公路經典「混凝土防落石明隧道（Rockfall Gallery）」（單側透光立柱 + 內部暖橘鈉燈）
// 4. 測速照相前 180m「前有測速照相」黃底警告牌、省道藍盾里程碑、山道凸面反射鏡與觀景避車彎
import * as THREE from 'three';
import type { LocationId } from './locations/defs.ts';
import type { RoadPath } from './roadPath.ts';
import type { SpeedTrapDef } from './HorizonEvents.ts';

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 生成路面白色車道指向箭頭貼圖（直行 / 直行+右轉） */
function makeArrowMarkingTex(withRightTurn: boolean): THREE.CanvasTexture {
  return makeCanvasTex(256, 512, (ctx) => {
    ctx.clearRect(0, 0, 256, 512);
    ctx.fillStyle = 'rgba(238, 242, 246, 0.9)';
    // 主直行箭幹與箭頭（朝上 -Z 前行）
    ctx.fillRect(108, 130, 40, 330);
    ctx.beginPath();
    ctx.moveTo(128, 26);
    ctx.lineTo(192, 148);
    ctx.lineTo(64, 148);
    ctx.closePath();
    ctx.fill();
    if (withRightTurn) {
      ctx.beginPath();
      ctx.moveTo(148, 300);
      ctx.lineTo(204, 246);
      ctx.lineTo(204, 286);
      ctx.lineTo(148, 344);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(240, 242);
      ctx.lineTo(188, 206);
      ctx.lineTo(196, 294);
      ctx.closePath();
      ctx.fill();
    }
  });
}

/** 生成路面白色大字標線（「慢」或「速限 70」或省道編號） */
function makeRoadTextMarkingTex(lines: string[], color = 'rgba(238,242,246,0.88)'): THREE.CanvasTexture {
  return makeCanvasTex(256, 512, (ctx) => {
    ctx.clearRect(0, 0, 256, 512);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (lines.length === 1) {
      ctx.font = '900 185px system-ui, "Noto Sans TC", sans-serif';
      ctx.save();
      ctx.translate(128, 256);
      ctx.scale(0.86, 1.55);
      ctx.fillText(lines[0], 0, 0);
      ctx.restore();
    } else {
      ctx.font = '900 92px system-ui, "Noto Sans TC", sans-serif';
      ctx.save();
      ctx.translate(128, 165);
      ctx.scale(0.88, 1.35);
      ctx.fillText(lines[0], 0, 0);
      ctx.restore();
      ctx.font = '900 118px system-ui, sans-serif';
      ctx.save();
      ctx.translate(128, 355);
      ctx.scale(0.9, 1.28);
      ctx.fillText(lines[1], 0, 0);
      ctx.restore();
    }
  });
}

/** 台灣黃底黑框「前有測速照相」三角形預警牌 */
function makeSpeedCamWarnTex(): THREE.CanvasTexture {
  return makeCanvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 12;
    ctx.strokeRect(10, 10, 236, 236);
    // 簡易相機圖示
    ctx.fillStyle = '#111827';
    ctx.fillRect(58, 72, 140, 82);
    ctx.fillRect(92, 52, 72, 24);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(128, 113, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(128, 113, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '900 36px system-ui, "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('前有測速照相', 128, 212);
  });
}

/** 台灣省道／市道藍盾里程碑牌 */
function makeRouteShieldTex(routeCode: string, kmText: string, isBlue: boolean): THREE.CanvasTexture {
  return makeCanvasTex(256, 320, (ctx) => {
    ctx.clearRect(0, 0, 256, 320);
    // 台灣省道倒盾牌造型
    ctx.fillStyle = isBlue ? '#1d4ed8' : '#15803d';
    ctx.beginPath();
    ctx.moveTo(22, 18);
    ctx.lineTo(234, 18);
    ctx.lineTo(234, 185);
    ctx.quadraticCurveTo(234, 268, 128, 304);
    ctx.quadraticCurveTo(22, 268, 22, 185);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 78px system-ui, "Noto Sans TC", sans-serif';
    ctx.fillText(routeCode, 128, 116);
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText(kmText, 128, 224);
  });
}

/** 台灣路口黃網狀線（網狀禁停區）貼圖 */
function makeYellowBoxTex(): THREE.CanvasTexture {
  return makeCanvasTex(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(244, 198, 62, 0.85)';
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, 240, 240);
    ctx.lineWidth = 8;
    for (let i = -256; i <= 512; i += 44) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 256, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
    }
  });
}

/** 斑馬線貼圖 */
function makeCrosswalkTex(): THREE.CanvasTexture {
  return makeCanvasTex(256, 128, (ctx) => {
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = 'rgba(240, 244, 248, 0.9)';
    for (let x = 10; x < 246; x += 28) {
      ctx.fillRect(x, 10, 15, 108);
    }
  });
}

interface TrafficLightSet {
  redMat: THREE.MeshBasicMaterial;
  yellowMat: THREE.MeshBasicMaterial;
  greenMat: THREE.MeshBasicMaterial;
  phaseOffset: number;
}

export class RoadFurnitureSystem {
  readonly group = new THREE.Group();
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly signals: TrafficLightSet[] = [];
  private readonly tunnelLampMats: THREE.MeshStandardMaterial[] = [];
  private elapsed = 0;

  constructor(
    locationId: LocationId,
    road: RoadPath,
    traps: ReadonlyArray<SpeedTrapDef>
  ) {
    this.group.name = `RoadFurniture_${locationId}`;

    this.buildRoadMarkings(locationId, road);
    this.buildSpeedTrapWarnings(road, traps);
    this.buildRouteMilestones(locationId, road);

    if (locationId === 'songshan') {
      this.buildUrbanIntersectionsAndSignals(road);
      this.buildBusShelters(road);
    } else {
      this.buildScenicTurnouts(road);
      this.buildCurveMirrors(road);
      if (
        locationId === 'taimali' ||
        locationId === 'wuling' ||
        locationId === 'suhua' ||
        locationId === 'beiyi' ||
        locationId === 'tw136'
      ) {
        this.buildRockfallGalleries(locationId, road);
      }
      if (locationId === 'beiyi' || locationId === 'tw7b' || locationId === 'tw136') {
        this.buildCenterDelineators(road);
      }
    }
  }

  /** 1. 全線雙向路面白色箭頭、「慢」字與省道編號噴字標線 */
  private buildRoadMarkings(locationId: LocationId, road: RoadPath): void {
    const arrowTex = makeArrowMarkingTex(locationId === 'songshan');
    const slowTex = makeRoadTextMarkingTex(['慢']);
    const code =
      locationId === 'taimali'
        ? ['台9線', '70']
        : locationId === 'beiyi'
          ? ['台9線', '40']
          : locationId === 'suhua'
            ? ['台9丁', '50']
            : locationId === 'tw136'
              ? ['市136', '40']
              : locationId === 'tw7b'
                ? ['台7乙', '50']
                : locationId === 'wuling'
                  ? ['台14甲', '40']
                  : locationId === 'jiufen'
                    ? ['市102', '40']
                    : ['慢', '50'];
    const limitTex = makeRoadTextMarkingTex(code);

    const mkMat = (map: THREE.CanvasTexture) =>
      new THREE.MeshStandardMaterial({
        map,
        transparent: true,
        opacity: 0.9,
        roughness: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });

    const arrowMat = mkMat(arrowTex);
    const slowMat = mkMat(slowTex);
    const limitMat = mkMat(limitTex);
    const decalGeo = new THREE.PlaneGeometry(2.15, 5.2);
    decalGeo.rotateX(-Math.PI / 2);
    this.disposables.push(arrowTex, slowTex, limitTex, arrowMat, slowMat, limitMat, decalGeo);

    const hw = road.halfWidth;
    const laneOffset = hw >= 7.5 ? 2.4 : Math.min(2.4, hw * 0.46);
    const total = road.totalLength;
    const arrowMats: THREE.Matrix4[] = [];
    const slowMats: THREE.Matrix4[] = [];
    const limitMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    let count = 0;
    for (let s = 85; s < total - 80; s += 145) {
      const pt = road.pointAt(s);
      const rx = Math.cos(pt.heading);
      const rz = Math.sin(pt.heading);

      // 順向與逆向各放一枚路面標線
      for (const dir of [1, -1] as const) {
        const lx = pt.x + rx * dir * laneOffset;
        const lz = pt.z + rz * dir * laneOffset;
        dummy.position.set(lx, pt.y + 0.045, lz);
        dummy.rotation.set(0, -pt.heading + (dir === -1 ? Math.PI : 0), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        const m = dummy.matrix.clone();
        if (count % 3 === 0) arrowMats.push(m);
        else if (count % 3 === 1) slowMats.push(m);
        else limitMats.push(m);
      }
      count++;
    }

    const mountInst = (mats: THREE.Matrix4[], mat: THREE.Material, name: string) => {
      if (!mats.length) return;
      const inst = new THREE.InstancedMesh(decalGeo, mat, mats.length);
      for (let i = 0; i < mats.length; i++) inst.setMatrixAt(i, mats[i]);
      inst.instanceMatrix.needsUpdate = true;
      inst.name = name;
      this.group.add(inst);
    };
    mountInst(arrowMats, arrowMat, 'RoadArrowMarkings');
    mountInst(slowMats, slowMat, 'RoadSlowMarkings');
    mountInst(limitMats, limitMat, 'RoadLimitMarkings');
  }

  /** 2. 測速照相前 180m 自動插設台灣「前有測速照相」黃底警告牌 */
  private buildSpeedTrapWarnings(road: RoadPath, traps: ReadonlyArray<SpeedTrapDef>): void {
    if (!traps.length) return;
    const tex = makeSpeedCamWarnTex();
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: 0.18,
      roughness: 0.35
    });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.35 });
    const poleGeo = new THREE.CylinderGeometry(0.065, 0.075, 3.6, 8);
    const boardGeo = new THREE.BoxGeometry(1.15, 1.15, 0.07);
    this.disposables.push(tex, faceMat, poleMat, poleGeo, boardGeo);

    const total = road.totalLength;
    const sideOff = road.halfWidth + 1.45;
    for (const tr of traps) {
      // 雙向各於 180m 前預告
      for (const dir of [1, -1]) {
        const sWarn = (((tr.s - dir * 180) % total) + total) % total;
        const pt = road.pointAt(sWarn);
        const rx = Math.cos(pt.heading) * dir;
        const rz = Math.sin(pt.heading) * dir;
        const px = pt.x + rx * sideOff;
        const pz = pt.z + rz * sideOff;

        const g = new THREE.Group();
        g.position.set(px, pt.y, pz);
        g.rotation.y = -pt.heading + (dir === -1 ? Math.PI : 0);

        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.y = 1.8;
        const board = new THREE.Mesh(boardGeo, [poleMat, poleMat, poleMat, poleMat, faceMat, faceMat]);
        board.position.y = 3.25;
        g.add(pole, board);
        this.group.add(g);
      }
    }
  }

  /** 3. 台灣省道／市道藍盾里程碑牌（每 520m 一處） */
  private buildRouteMilestones(locationId: LocationId, road: RoadPath): void {
    const isBlue =
      locationId === 'taimali' ||
      locationId === 'wuling' ||
      locationId === 'beiyi' ||
      locationId === 'suhua' ||
      locationId === 'tw7b';
    const routeCode =
      locationId === 'taimali' || locationId === 'beiyi'
        ? '台9'
        : locationId === 'suhua'
          ? '台9丁'
          : locationId === 'tw7b'
            ? '台7乙'
            : locationId === 'tw136'
              ? '136'
              : locationId === 'wuling'
                ? '14甲'
                : locationId === 'jiufen'
                  ? '102'
                  : '台北';
    const baseKm =
      locationId === 'taimali'
        ? 392
        : locationId === 'beiyi'
          ? 34
          : locationId === 'suhua'
            ? 168
            : locationId === 'tw136'
              ? 30
              : locationId === 'tw7b'
                ? 4
                : locationId === 'wuling'
                  ? 24
                  : locationId === 'jiufen'
                    ? 12
                    : 1;

    const poleMat = new THREE.MeshStandardMaterial({ color: 0xb4bec8, metalness: 0.7, roughness: 0.35 });
    const poleGeo = new THREE.CylinderGeometry(0.055, 0.065, 2.7, 7);
    const boardGeo = new THREE.PlaneGeometry(0.88, 1.1);
    this.disposables.push(poleMat, poleGeo, boardGeo);

    const total = road.totalLength;
    const off = road.halfWidth + 1.35;
    let idx = 0;
    for (let s = 260; s < total - 240; s += 560) {
      const pt = road.pointAt(s);
      const kmLabel = `${baseKm + Math.floor(idx * 0.6)}K`;
      const tex = makeRouteShieldTex(routeCode, kmLabel, isBlue);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        side: THREE.DoubleSide,
        roughness: 0.35
      });
      this.disposables.push(tex, mat);

      const rx = Math.cos(pt.heading);
      const rz = Math.sin(pt.heading);
      const g = new THREE.Group();
      g.position.set(pt.x + rx * off, pt.y, pt.z + rz * off);
      g.rotation.y = -pt.heading;
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 1.35;
      const shield = new THREE.Mesh(boardGeo, mat);
      shield.position.y = 2.45;
      g.add(pole, shield);
      this.group.add(g);
      idx++;
    }
  }

  /** 4. 台北都會完整十字路口（垂直交叉街口延伸 + 四角斑馬線 + 黃網狀線 + 即時變色紅綠燈號誌桿） */
  private buildUrbanIntersectionsAndSignals(road: RoadPath): void {
    const crossTex = makeCrosswalkTex();
    const boxTex = makeYellowBoxTex();
    const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x2c3037, roughness: 0.85, metalness: 0.04 });
    const crossMat = new THREE.MeshStandardMaterial({
      map: crossTex,
      transparent: true,
      roughness: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3
    });
    const boxMat = new THREE.MeshStandardMaterial({
      map: boxTex,
      transparent: true,
      roughness: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.38 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5, metalness: 0.3 });

    const stubGeo = new THREE.PlaneGeometry(130, 14.5);
    stubGeo.rotateX(-Math.PI / 2);
    const crossGeo = new THREE.PlaneGeometry(road.halfWidth * 1.9, 3.6);
    crossGeo.rotateX(-Math.PI / 2);
    const yellowBoxGeo = new THREE.PlaneGeometry(13.5, 13.5);
    yellowBoxGeo.rotateX(-Math.PI / 2);
    const vPoleGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.8, 8);
    const armGeo = new THREE.CylinderGeometry(0.1, 0.12, 7.2, 8);
    armGeo.rotateZ(Math.PI / 2);
    const housingGeo = new THREE.BoxGeometry(1.75, 0.62, 0.34);
    const bulbGeo = new THREE.CircleGeometry(0.19, 10);

    this.disposables.push(
      crossTex, boxTex, asphaltMat, crossMat, boxMat, poleMat, housingMat,
      stubGeo, crossGeo, yellowBoxGeo, vPoleGeo, armGeo, housingGeo, bulbGeo
    );

    const segs = road.segments;
    const hw = road.halfWidth;
    let sigIdx = 0;

    // 每 ~420m 在非高架段建構一座完整十字路口與紅綠燈號誌（起始對齊台北出生點前方不遠處，一進場即見真實路口）
    for (let i = 10; i < segs.length - 10; i += 34) {
      const s = segs[i];
      if (s.elevated) continue;
      const yaw = Math.atan2(s.ux, s.uz);

      const inter = new THREE.Group();
      inter.position.set(s.ax, s.ay, s.az);
      inter.rotation.y = yaw;

      // 垂直橫向聯絡街口鋪面（左右延伸 65m 銜接 3D 台北街道）
      const stub = new THREE.Mesh(stubGeo, asphaltMat);
      stub.position.y = -0.015;
      stub.receiveShadow = true;
      inter.add(stub);

      // 路口中央台灣標誌性黃網狀禁停區
      const yBox = new THREE.Mesh(yellowBoxGeo, boxMat);
      yBox.position.y = 0.048;
      inter.add(yBox);

      // 前後雙向斑馬線與白色停止線
      for (const zOff of [-10.5, 10.5]) {
        const cw = new THREE.Mesh(crossGeo, crossMat);
        cw.position.set(0, 0.05, zOff);
        inter.add(cw);
      }

      // 建立即時週期變色三燈號誌（紅 / 黃 / 綠）
      const redMat = new THREE.MeshBasicMaterial({ color: 0x331111 });
      const yellowMat = new THREE.MeshBasicMaterial({ color: 0x332b0d });
      const greenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      this.disposables.push(redMat, yellowMat, greenMat);
      this.signals.push({ redMat, yellowMat, greenMat, phaseOffset: sigIdx * 3.7 });
      sigIdx++;

      // 雙向對角懸臂式台灣紅綠燈門架
      for (const side of [-1, 1]) {
        const poleG = new THREE.Group();
        poleG.position.set(side * (hw + 1.15), 0, side * 9.6);
        const vp = new THREE.Mesh(vPoleGeo, poleMat);
        vp.position.y = 3.4;
        const arm = new THREE.Mesh(armGeo, poleMat);
        arm.position.set(-side * 3.5, 6.25, 0);
        const box = new THREE.Mesh(housingGeo, housingMat);
        box.position.set(-side * 4.4, 6.25, 0);

        // 紅／黃／綠三顆圓燈（雙面朝向車流）
        for (const faceZ of [-0.18, 0.18]) {
          const rotY = faceZ < 0 ? Math.PI : 0;
          const bR = new THREE.Mesh(bulbGeo, redMat);
          bR.position.set(-side * 4.4 - 0.52, 6.25, faceZ);
          bR.rotation.y = rotY;
          const bY = new THREE.Mesh(bulbGeo, yellowMat);
          bY.position.set(-side * 4.4, 6.25, faceZ);
          bY.rotation.y = rotY;
          const bG = new THREE.Mesh(bulbGeo, greenMat);
          bG.position.set(-side * 4.4 + 0.52, 6.25, faceZ);
          bG.rotation.y = rotY;
          poleG.add(bR, bY, bG);
        }
        poleG.add(vp, arm, box);
        inter.add(poleG);
      }

      this.group.add(inter);
    }
  }

  /** 5. 台北都會人行道玻璃公車候車亭與發光公車站牌 */
  private buildBusShelters(road: RoadPath): void {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.3 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.36,
      roughness: 0.1,
      metalness: 0.2
    });
    const signTex = makeCanvasTex(128, 256, (ctx) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 128, 256);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0, 0, 128, 62);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px system-ui, "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('公車站', 64, 42);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillText('307', 64, 126);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText('信義幹線', 64, 186);
    });
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.45
    });
    const roofGeo = new THREE.BoxGeometry(1.75, 0.14, 5.4);
    const backGeo = new THREE.BoxGeometry(0.08, 2.55, 5.0);
    const benchGeo = new THREE.BoxGeometry(0.48, 0.45, 3.4);
    const signGeo = new THREE.BoxGeometry(0.18, 1.5, 0.68);
    this.disposables.push(frameMat, glassMat, signTex, signMat, roofGeo, backGeo, benchGeo, signGeo);

    const segs = road.segments;
    const hw = road.halfWidth;
    for (let i = 26; i < segs.length - 20; i += 62) {
      const s = segs[i];
      if (s.elevated) continue;
      const yaw = Math.atan2(s.ux, s.uz);
      const bx = s.ax + s.nx * (hw + 2.15);
      const bz = s.az + s.nz * (hw + 2.15);
      const g = new THREE.Group();
      g.position.set(bx, s.ay + 0.18, bz);
      g.rotation.y = yaw;

      const roof = new THREE.Mesh(roofGeo, frameMat);
      roof.position.set(0, 2.68, 0);
      const back = new THREE.Mesh(backGeo, glassMat);
      back.position.set(0.76, 1.32, 0);
      const bench = new THREE.Mesh(benchGeo, frameMat);
      bench.position.set(0.42, 0.46, 0);
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(-0.62, 1.65, -2.55);
      g.add(roof, back, bench, sign);
      this.group.add(g);
    }
  }

  /** 6. 台灣經典山海公路「防落石混凝土明隧道（Rockfall Gallery）」（單側透光立柱 + 隧道暖橘鈉燈） */
  private buildRockfallGalleries(locationId: LocationId, road: RoadPath): void {
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8f969e, roughness: 0.88, metalness: 0.04 });
    const darkWallMat = new THREE.MeshStandardMaterial({ color: 0x626870, roughness: 0.92 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffd28a,
      emissive: 0xff9a3c,
      emissiveIntensity: 1.4,
      roughness: 0.25
    });
    this.tunnelLampMats.push(lampMat);
    this.disposables.push(concreteMat, darkWallMat, lampMat);

    const segs = road.segments;
    const hw = road.halfWidth;
    const clearH = 6.4; // 高於車頂與追尾鏡頭，鑽入明隧道視野寬闊絕不擋鏡頭
    // 在非高架的山壁路段挑選經典段建造 90~120m 防落石明隧道（蘇花清水斷崖特設 4 座連續經典明隧道！）
    const targetFracs =
      locationId === 'suhua'
        ? [0.06, 0.175, 0.34, 0.56]
        : locationId === 'taimali'
          ? [0.06, 0.72]
          : locationId === 'beiyi'
            ? [0.54]
            : locationId === 'tw136'
              ? [0.46]
              : [0.38, 0.78];

    const colGeo = new THREE.BoxGeometry(0.68, clearH, 0.68);
    const lampGeo = new THREE.BoxGeometry(0.95, 0.16, 0.35);
    this.disposables.push(colGeo, lampGeo);

    for (const frac of targetFracs) {
      const startIdx = Math.floor(segs.length * frac);
      const lenSegs = 8; // ~96m 長明隧道
      if (startIdx + lenSegs >= segs.length) continue;

      let canBuild = true;
      for (let i = startIdx; i < startIdx + lenSegs; i++) {
        if (segs[i].elevated) {
          canBuild = false;
          break;
        }
      }
      if (!canBuild) continue;

      const wallPos: number[] = [];
      const roofPos: number[] = [];
      const pushQ = (
        arr: number[],
        p0: [number, number, number],
        p1: [number, number, number],
        p2: [number, number, number],
        p3: [number, number, number]
      ) => {
        arr.push(
          p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2],
          p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]
        );
      };

      const mountainSide = -1; // 左側靠山擋土牆，右側靠海/谷透光立柱
      const openSide = 1;

      for (let i = startIdx; i < startIdx + lenSegs; i++) {
        const s = segs[i];
        const mOff = mountainSide * (hw + 0.85);
        const oOff = openSide * (hw + 0.85);

        const aMx = s.ax + s.nx * mOff, aMz = s.az + s.nz * mOff;
        const bMx = s.bx + s.nx * mOff, bMz = s.bz + s.nz * mOff;
        const aOx = s.ax + s.nx * oOff, aOz = s.az + s.nz * oOff;
        const bOx = s.bx + s.nx * oOff, bOz = s.bz + s.nz * oOff;

        // 靠山側厚實擋土實牆（雙面）
        pushQ(wallPos, [aMx, s.ay - 0.5, aMz], [bMx, s.by - 0.5, bMz], [bMx, s.by + clearH, bMz], [aMx, s.ay + clearH, aMz]);
        pushQ(wallPos, [aMx, s.ay + clearH, aMz], [bMx, s.by + clearH, bMz], [bMx, s.by - 0.5, bMz], [aMx, s.ay - 0.5, aMz]);

        // 傾斜防落石混凝土頂板（靠山側略高、靠海側外挑導水）
        const aTopM = s.ay + clearH + 0.55;
        const bTopM = s.by + clearH + 0.55;
        const aTopO = s.ay + clearH - 0.15;
        const bTopO = s.by + clearH - 0.15;
        pushQ(roofPos, [aMx, aTopM, aMz], [aOx, aTopO, aOz], [bOx, bTopO, bOz], [bMx, bTopM, bMz]);
        pushQ(roofPos, [aMx, aTopM - 0.45, aMz], [bMx, bTopM - 0.45, bMz], [bOx, bTopO - 0.45, bOz], [aOx, aTopO - 0.45, aOz]);
        // 靠海側立柱與頂部縱向眉梁
        const col = new THREE.Mesh(colGeo, concreteMat);
        col.position.set(aOx, s.ay + clearH * 0.5 - 0.1, aOz);
        col.rotation.y = Math.atan2(s.ux, s.uz);
        col.castShadow = true;
        this.group.add(col);

        // 隧道內部暖橘照明鈉燈
        const lamp = new THREE.Mesh(lampGeo, lampMat);
        lamp.position.set((s.ax + s.bx) * 0.5, (s.ay + s.by) * 0.5 + clearH - 0.35, (s.az + s.bz) * 0.5);
        lamp.rotation.y = Math.atan2(s.ux, s.uz);
        this.group.add(lamp);
      }

      for (const [arr, mat] of [
        [wallPos, darkWallMat],
        [roofPos, concreteMat]
      ] as const) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        g.computeVertexNormals();
        this.disposables.push(g);
        const m = new THREE.Mesh(g, mat);
        m.castShadow = true;
        m.receiveShadow = true;
        this.group.add(m);
      }
    }
  }

  /** 7. 山海公路觀景避車彎（Scenic Turnout Bays） */
  private buildScenicTurnouts(road: RoadPath): void {
    const padMat = new THREE.MeshStandardMaterial({ color: 0x343941, roughness: 0.86 });
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
    const padGeo = new THREE.BoxGeometry(4.4, 0.35, 22);
    const edgeGeo = new THREE.PlaneGeometry(0.16, 20);
    edgeGeo.rotateX(-Math.PI / 2);
    this.disposables.push(padMat, lineMat, padGeo, edgeGeo);

    const segs = road.segments;
    const hw = road.halfWidth;
    for (let i = 20; i < segs.length - 20; i += 88) {
      const s = segs[i];
      if (s.elevated) continue;
      const g = new THREE.Group();
      g.position.set(s.ax + s.nx * (hw + 2.0), s.ay - 0.14, s.az + s.nz * (hw + 2.0));
      g.rotation.y = Math.atan2(s.ux, s.uz);
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.receiveShadow = true;
      const line = new THREE.Mesh(edgeGeo, lineMat);
      line.position.set(1.85, 0.2, 0);
      g.add(pad, line);
      this.group.add(g);
    }
  }

  /** 8. 山道彎道橘框圓形凸面反射鏡（九份／武嶺／太麻里經典山路安全設施） */
  private buildCurveMirrors(road: RoadPath): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.92, roughness: 0.08 });
    const poleGeo = new THREE.CylinderGeometry(0.05, 0.06, 3.1, 7);
    const rimGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.09, 14);
    rimGeo.rotateX(Math.PI / 2);
    const glassGeo = new THREE.CircleGeometry(0.39, 14);
    this.disposables.push(poleMat, mirrorMat, poleGeo, rimGeo, glassGeo);

    const segs = road.segments;
    const hw = road.halfWidth;
    for (let i = 4; i < segs.length - 4; i += 16) {
      const prev = segs[i - 1];
      const cur = segs[i];
      if (cur.elevated) continue;
      const cross = prev.ux * cur.uz - prev.uz * cur.ux;
      if (Math.abs(cross) < 0.042) continue;
      const outSide = cross > 0 ? -1 : 1;

      const g = new THREE.Group();
      g.position.set(cur.ax + cur.nx * outSide * (hw + 1.25), cur.ay, cur.az + cur.nz * outSide * (hw + 1.25));
      g.rotation.y = Math.atan2(cur.ux, cur.uz) + (outSide > 0 ? -0.45 : 0.45);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 1.55;
      const rim = new THREE.Mesh(rimGeo, poleMat);
      rim.position.y = 2.95;
      const glass = new THREE.Mesh(glassGeo, mirrorMat);
      glass.position.set(0, 2.95, 0.052);
      const glassB = new THREE.Mesh(glassGeo, mirrorMat);
      glassB.position.set(0, 2.95, -0.052);
      glassB.rotation.y = Math.PI;
      g.add(pole, rim, glass, glassB);
      this.group.add(g);
    }
  }

  /** 9. 台灣跑山彎道經典「雙黃線中線橘白反光防撞軟柱」（北宜財茂彎／台7乙 8.2K 追焦彎／136 髮夾彎靈魂設施） */
  private buildCenterDelineators(road: RoadPath): void {
    const postGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.76, 8);
    const bandGeo = new THREE.CylinderGeometry(0.061, 0.061, 0.14, 8);
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    const bandMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    this.disposables.push(postGeo, bandGeo, postMat, bandMat);

    const pts: Array<{ x: number; y: number; z: number }> = [];
    const segs = road.segments;
    for (let i = 2; i < segs.length - 2; i++) {
      const prev = segs[i - 1];
      const cur = segs[i];
      if (cur.elevated) continue;
      const curv = Math.abs(prev.ux * cur.uz - prev.uz * cur.ux);
      if (curv > 0.032) {
        pts.push({ x: cur.ax, y: cur.ay, z: cur.az });
        pts.push({ x: (cur.ax + cur.bx) * 0.5, y: (cur.ay + cur.by) * 0.5, z: (cur.az + cur.bz) * 0.5 });
      }
    }
    if (!pts.length) return;
    const postInst = new THREE.InstancedMesh(postGeo, postMat, pts.length);
    const bandInst = new THREE.InstancedMesh(bandGeo, bandMat, pts.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      dummy.position.set(p.x, p.y + 0.38, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);
      dummy.position.y = p.y + 0.56;
      dummy.updateMatrix();
      bandInst.setMatrixAt(i, dummy.matrix);
    }
    postInst.instanceMatrix.needsUpdate = true;
    bandInst.instanceMatrix.needsUpdate = true;
    this.group.add(postInst, bandInst);
  }

  /** 即時驅動台北十字路口紅綠燈週期切換（綠 7s → 黃 2s → 紅 7s） */
  update(dt: number): void {
    this.elapsed += dt;
    for (let i = 0; i < this.signals.length; i++) {
      const s = this.signals[i];
      const cycle = (this.elapsed + s.phaseOffset) % 16;
      if (cycle < 7) {
        s.redMat.color.setHex(0x2a0f0f);
        s.yellowMat.color.setHex(0x2b240c);
        s.greenMat.color.setHex(0x22c55e);
      } else if (cycle < 9) {
        s.redMat.color.setHex(0x2a0f0f);
        s.yellowMat.color.setHex(0xfacc15);
        s.greenMat.color.setHex(0x0d2b1a);
      } else {
        s.redMat.color.setHex(0xef4444);
        s.yellowMat.color.setHex(0x2b240c);
        s.greenMat.color.setHex(0x0d2b1a);
      }
    }
  }

  setNightGlow(glow: number): void {
    for (const m of this.tunnelLampMats) {
      m.emissiveIntensity = 1.1 + glow * 1.4;
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.signals.length = 0;
    this.tunnelLampMats.length = 0;
  }
}
