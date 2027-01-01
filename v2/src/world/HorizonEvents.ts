// 地平線式開放世界玩法與 3D 視覺系統：
// 1. 地面發光 GPS 導航引導線（依彎道曲率自動從冰藍漸變琥珀紅，提示入彎減速）
// 2. 測速照相機（Speed Trap）3D 龍門架 + 1~3 星測速紀錄
// 3. 漂移區間（Drift Zone）3D 發光彎道旗標 + 即時連擊計分與 1~3 星結算
// 4. 環線檢查點競速（Checkpoint Race）3D 發光拱門 + 倒數計時衝刺
import * as THREE from 'three';
import type { RoadPath } from './roadPath.ts';

export interface SpeedTrapDef {
  id: string;
  name: string;
  s: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  targetKmh: [number, number, number]; // 1★, 2★, 3★
  bestKmh: number;
}

export interface DriftZoneDef {
  id: string;
  name: string;
  startS: number;
  endS: number;
  x: number;
  z: number;
  targetPts: [number, number, number]; // 1★, 2★, 3★
  bestPts: number;
}

export interface CheckpointState {
  active: boolean;
  index: number;
  total: number;
  elapsedSec: number;
  nextX: number;
  nextZ: number;
  distM: number;
}

export interface HorizonEventNotification {
  kind: 'speed_trap' | 'drift_finish' | 'checkpoint' | 'race_finish';
  title: string;
  value: string;
  stars: number; // 0..3
  subtitle: string;
}

export interface HorizonHudSnapshot {
  inDriftZone: boolean;
  driftZoneName: string;
  driftScore: number;
  driftCombo: number;
  checkpoint: CheckpointState;
  guideEnabled: boolean;
  nearestTrapDistM: number;
}

function makeGuideArrowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);

  // 兩側柔光導軌線
  const edgeGrad = ctx.createLinearGradient(0, 0, 128, 0);
  edgeGrad.addColorStop(0, 'rgba(255,255,255,0)');
  edgeGrad.addColorStop(0.18, 'rgba(255,255,255,0.65)');
  edgeGrad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
  edgeGrad.addColorStop(0.82, 'rgba(255,255,255,0.65)');
  edgeGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, 128, 256);

  // 地平線式流動 V 字前行箭頭（白色由頂點色動態染色：直道冰青 / 彎道琥珀紅）
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cy of [64, 192]) {
    ctx.beginPath();
    ctx.moveTo(28, cy + 28);
    ctx.lineTo(64, cy - 22);
    ctx.lineTo(100, cy + 28);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export class HorizonEventsSystem {
  readonly group = new THREE.Group();
  readonly traps: SpeedTrapDef[] = [];
  readonly driftZones: DriftZoneDef[] = [];

  guideEnabled = true;

  private readonly road: RoadPath;
  private readonly guideMesh: THREE.Mesh;
  private readonly guideTex: THREE.CanvasTexture;
  private readonly guideSegments = 46;
  private readonly guidePos: Float32Array;
  private readonly guideCol: Float32Array;

  private readonly checkpointGate: THREE.Group;
  private readonly checkpointList: number[] = [];
  private cpActive = false;
  private cpIdx = 0;
  private cpElapsed = 0;

  private lastTrapTrigger = new Map<string, number>();
  private activeDriftZone: DriftZoneDef | null = null;
  private activeDriftScore = 0;
  private activeDriftCombo = 1;
  private driftGraceTimer = 0;
  private elapsed = 0;

  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(road: RoadPath, locationName: string) {
    this.road = road;
    this.group.name = 'HorizonEvents';

    // 1. 地面發光 GPS 導航引導線（46 段動態跟隨前方 230m 環線路網）
    this.guideTex = makeGuideArrowTexture();
    const vCount = (this.guideSegments + 1) * 2;
    this.guidePos = new Float32Array(vCount * 3);
    this.guideCol = new Float32Array(vCount * 3);
    const uvs = new Float32Array(vCount * 2);
    const idx: number[] = [];
    for (let i = 0; i <= this.guideSegments; i++) {
      uvs[i * 4] = 0;
      uvs[i * 4 + 1] = i * 0.48;
      uvs[i * 4 + 2] = 1;
      uvs[i * 4 + 3] = i * 0.48;
      if (i < this.guideSegments) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        idx.push(a, c, b, b, c, d);
      }
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(this.guidePos, 3));
    gGeo.setAttribute('color', new THREE.BufferAttribute(this.guideCol, 3));
    gGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    gGeo.setIndex(idx);
    const gMat = new THREE.MeshBasicMaterial({
      map: this.guideTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    this.guideMesh = new THREE.Mesh(gGeo, gMat);
    this.guideMesh.frustumCulled = false;
    this.guideMesh.renderOrder = 3;
    this.group.add(this.guideMesh);
    this.disposables.push(this.guideTex, gGeo, gMat);

    // 2. 沿閉合環線佈置 3 座測速照相機（Speed Trap）
    const total = road.totalLength;
    const trapFracs = [0.18, 0.52, 0.84];
    const trapNames = [`${locationName} 東段測速`, `${locationName} 極速直線`, `${locationName} 環線衝刺`];
    trapFracs.forEach((f, i) => {
      const s = f * total;
      const pt = road.pointAt(s);
      const trap: SpeedTrapDef = {
        id: `trap_${i}`,
        name: trapNames[i],
        s,
        x: pt.x,
        y: pt.y,
        z: pt.z,
        heading: pt.heading,
        targetKmh: [130, 185, 235],
        bestKmh: 0
      };
      this.traps.push(trap);
      this.buildSpeedTrapGantry(trap);
    });

    // 3. 沿環線佈置 2 段漂移區間（Drift Zone）
    const driftFracs: Array<[number, number, string]> = [
      [0.31, 0.37, `${locationName} 髮夾漂移區`],
      [0.67, 0.73, `${locationName} 山海甩尾區`]
    ];
    driftFracs.forEach(([f0, f1, name], i) => {
      const startS = f0 * total;
      const endS = f1 * total;
      const mid = road.pointAt(((f0 + f1) * 0.5) * total);
      const dz: DriftZoneDef = {
        id: `drift_${i}`,
        name,
        startS,
        endS,
        x: mid.x,
        z: mid.z,
        targetPts: [8000, 18000, 32000],
        bestPts: 0
      };
      this.driftZones.push(dz);
      this.buildDriftZoneFlags(dz);
    });

    // 4. 檢查點競速 3D 青金發光拱門
    this.checkpointGate = this.buildCheckpointGate();
    this.checkpointGate.visible = false;
    this.group.add(this.checkpointGate);
  }

  private buildSpeedTrapGantry(trap: SpeedTrapDef): void {
    const g = new THREE.Group();
    g.position.set(trap.x, trap.y, trap.z);
    g.rotation.y = -trap.heading;

    const span = this.road.halfWidth * 2 + 2.8;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const camGlowMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

    const poleGeo = new THREE.BoxGeometry(0.45, 7.6, 0.45);
    const beamGeo = new THREE.BoxGeometry(span, 0.65, 0.55);
    const stripGeo = new THREE.BoxGeometry(span - 0.6, 0.16, 0.62);
    const camGeo = new THREE.BoxGeometry(0.9, 0.55, 0.65);

    const pL = new THREE.Mesh(poleGeo, poleMat);
    pL.position.set(-span * 0.5, 3.8, 0);
    const pR = new THREE.Mesh(poleGeo, poleMat);
    pR.position.set(span * 0.5, 3.8, 0);
    const beam = new THREE.Mesh(beamGeo, poleMat);
    beam.position.set(0, 7.4, 0);
    const strip = new THREE.Mesh(stripGeo, glowMat);
    strip.position.set(0, 7.05, 0);
    const camBox = new THREE.Mesh(camGeo, camGlowMat);
    camBox.position.set(0, 7.9, 0);

    g.add(pL, pR, beam, strip, camBox);
    this.group.add(g);
    this.disposables.push(poleMat, glowMat, camGlowMat, poleGeo, beamGeo, stripGeo, camGeo);
  }

  private buildDriftZoneFlags(dz: DriftZoneDef): void {
    const flagPoleGeo = new THREE.CylinderGeometry(0.12, 0.15, 5.2, 6);
    const flagBannerGeo = new THREE.PlaneGeometry(1.1, 2.8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
    const bannerMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88
    });

    const stepS = (dz.endS - dz.startS) / 4;
    for (let k = 0; k <= 4; k++) {
      const pt = this.road.pointAt(dz.startS + k * stepS);
      const rx = Math.cos(pt.heading);
      const rz = Math.sin(pt.heading);
      for (const side of [-1, 1]) {
        const px = pt.x + rx * side * (this.road.halfWidth + 1.1);
        const pz = pt.z + rz * side * (this.road.halfWidth + 1.1);
        const pole = new THREE.Mesh(flagPoleGeo, poleMat);
        pole.position.set(px, pt.y + 2.6, pz);
        const banner = new THREE.Mesh(flagBannerGeo, bannerMat);
        banner.position.set(px, pt.y + 3.6, pz);
        banner.rotation.y = -pt.heading + Math.PI * 0.5;
        this.group.add(pole, banner);
      }
    }
    this.disposables.push(flagPoleGeo, flagBannerGeo, poleMat, bannerMat);
  }

  private buildCheckpointGate(): THREE.Group {
    const g = new THREE.Group();
    const span = this.road.halfWidth * 2 + 2.2;
    const pillarGeo = new THREE.BoxGeometry(0.85, 11.5, 0.85);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.82
    });
    const beamGeo = new THREE.CylinderGeometry(0.28, 0.75, 42, 8);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const archGeo = new THREE.BoxGeometry(span, 0.85, 0.65);

    const pL = new THREE.Mesh(pillarGeo, pillarMat);
    pL.position.set(-span * 0.5, 5.75, 0);
    const pR = new THREE.Mesh(pillarGeo, pillarMat);
    pR.position.set(span * 0.5, 5.75, 0);
    const arch = new THREE.Mesh(archGeo, pillarMat);
    arch.position.set(0, 11.2, 0);
    const bL = new THREE.Mesh(beamGeo, beamMat);
    bL.position.set(-span * 0.5, 22, 0);
    const bR = new THREE.Mesh(beamGeo, beamMat);
    bR.position.set(span * 0.5, 22, 0);

    g.add(pL, pR, arch, bL, bR);
    this.disposables.push(pillarGeo, pillarMat, beamGeo, beamMat, archGeo);
    return g;
  }

  /** 啟動或取消環線 12 站檢查點計時賽 */
  toggleCheckpointRace(carX: number, carZ: number): boolean {
    if (this.cpActive) {
      this.cpActive = false;
      this.checkpointGate.visible = false;
      return false;
    }
    const hit = this.road.queryNearest(carX, carZ, 300);
    const baseS = hit ? hit.s : 0;
    const total = this.road.totalLength;
    const count = 12;
    this.checkpointList.length = 0;
    for (let i = 1; i <= count; i++) {
      this.checkpointList.push((baseS + (i / count) * total) % total);
    }
    this.cpActive = true;
    this.cpIdx = 0;
    this.cpElapsed = 0;
    this.positionCheckpointGate();
    return true;
  }

  private positionCheckpointGate(): void {
    if (!this.cpActive || this.cpIdx >= this.checkpointList.length) {
      this.checkpointGate.visible = false;
      return;
    }
    const pt = this.road.pointAt(this.checkpointList[this.cpIdx]);
    this.checkpointGate.position.set(pt.x, pt.y, pt.z);
    this.checkpointGate.rotation.y = -pt.heading;
    this.checkpointGate.visible = true;
  }

  update(
    carX: number,
    carZ: number,
    carHeading: number,
    speedMs: number,
    drifting: boolean,
    driftAngleDeg: number,
    dt: number,
    onNotify: (n: HorizonEventNotification) => void
  ): HorizonHudSnapshot {
    this.elapsed += dt;
    const total = this.road.totalLength;
    const hit = this.road.queryNearest(carX, carZ, 180);

    // 1. 更新地面 GPS 發光導航引導線（自動跟隨車輛行駛方向與前方 230m 彎道曲率著色）
    this.guideMesh.visible = this.guideEnabled && Boolean(hit);
    if (this.guideMesh.visible && hit) {
      this.guideTex.offset.y = -(this.elapsed * (1.5 + Math.abs(speedMs) * 0.06)) % 1;
      const fx = Math.sin(carHeading);
      const fz = -Math.cos(carHeading);
      const dir = fx * hit.ux + fz * hit.uz >= 0 ? 1 : -1;
      const stepDist = 5.0;
      const halfRibbon = 1.65;

      for (let i = 0; i <= this.guideSegments; i++) {
        const sAhead = (((hit.s + dir * (10 + i * stepDist)) % total) + total) % total;
        const p = this.road.pointAt(sAhead);
        const pNext = this.road.pointAt((((sAhead + dir * 24) % total) + total) % total);
        let dHead = pNext.heading - p.heading;
        dHead = Math.atan2(Math.sin(dHead), Math.cos(dHead));
        const curv = Math.min(1, Math.abs(dHead) / 0.28);

        // 直道：冰青藍 (0.18, 0.84, 1.0) → 急彎：琥珀紅 (1.0, 0.34, 0.14)
        const fade = Math.sin(Math.min(1, i / 4) * Math.PI * 0.5) * (1 - Math.max(0, (i - 34) / 13));
        const r = (0.18 + curv * 0.82) * fade;
        const g = (0.84 - curv * 0.48) * fade;
        const b = (1.0 - curv * 0.86) * fade;

        const rx = Math.cos(p.heading) * dir;
        const rz = Math.sin(p.heading) * dir;
        const lx = p.x - rx * halfRibbon;
        const lz = p.z - rz * halfRibbon;
        const rxp = p.x + rx * halfRibbon;
        const rzp = p.z + rz * halfRibbon;

        const idxL = i * 2 * 3;
        const idxR = (i * 2 + 1) * 3;
        this.guidePos[idxL] = lx;
        this.guidePos[idxL + 1] = p.y + 0.16;
        this.guidePos[idxL + 2] = lz;
        this.guidePos[idxR] = rxp;
        this.guidePos[idxR + 1] = p.y + 0.16;
        this.guidePos[idxR + 2] = rzp;

        this.guideCol[idxL] = r;
        this.guideCol[idxL + 1] = g;
        this.guideCol[idxL + 2] = b;
        this.guideCol[idxR] = r;
        this.guideCol[idxR + 1] = g;
        this.guideCol[idxR + 2] = b;
      }
      (this.guideMesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.guideMesh.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }

    // 2. 測速照相機觸發判定
    let nearestTrapDistM = Infinity;
    const kmh = Math.round(Math.abs(speedMs) * 3.6);
    for (const trap of this.traps) {
      const dist = Math.hypot(carX - trap.x, carZ - trap.z);
      if (dist < nearestTrapDistM) nearestTrapDistM = dist;
      const cooldown = this.lastTrapTrigger.get(trap.id) ?? -99;
      if (dist < this.road.halfWidth + 5.5 && kmh >= 55 && this.elapsed - cooldown > 14) {
        this.lastTrapTrigger.set(trap.id, this.elapsed);
        const stars =
          kmh >= trap.targetKmh[2] ? 3 : kmh >= trap.targetKmh[1] ? 2 : kmh >= trap.targetKmh[0] ? 1 : 0;
        const isPB = kmh > trap.bestKmh;
        if (isPB) trap.bestKmh = kmh;
        onNotify({
          kind: 'speed_trap',
          title: trap.name,
          value: `${kmh} km/h`,
          stars,
          subtitle: isPB ? `新個人極速紀錄！(三星門檻 ${trap.targetKmh[2]} km/h)` : `個人最佳 ${trap.bestKmh} km/h`
        });
      }
    }

    // 3. 漂移區間即時積分與結算
    let insideDz: DriftZoneDef | null = null;
    if (hit) {
      for (const dz of this.driftZones) {
        if (hit.s >= dz.startS && hit.s <= dz.endS) {
          insideDz = dz;
          break;
        }
      }
    }
    if (insideDz) {
      if (this.activeDriftZone !== insideDz) {
        this.activeDriftZone = insideDz;
        this.activeDriftScore = 0;
        this.activeDriftCombo = 1;
        this.driftGraceTimer = 0;
      }
      if (drifting) {
        this.driftGraceTimer = 1.6;
        this.activeDriftCombo = Math.min(5, this.activeDriftCombo + dt * 0.65);
        this.activeDriftScore += Math.abs(driftAngleDeg) * Math.abs(speedMs) * 4.5 * this.activeDriftCombo * dt;
      } else if (this.driftGraceTimer > 0) {
        this.driftGraceTimer -= dt;
      } else {
        this.activeDriftCombo = 1;
      }
    } else if (this.activeDriftZone) {
      const dz = this.activeDriftZone;
      const pts = Math.round(this.activeDriftScore);
      if (pts >= 1200) {
        const stars =
          pts >= dz.targetPts[2] ? 3 : pts >= dz.targetPts[1] ? 2 : pts >= dz.targetPts[0] ? 1 : 0;
        if (pts > dz.bestPts) dz.bestPts = pts;
        onNotify({
          kind: 'drift_finish',
          title: dz.name,
          value: `${pts.toLocaleString()} PTS`,
          stars,
          subtitle: `區間最佳紀錄 ${dz.bestPts.toLocaleString()} PTS`
        });
      }
      this.activeDriftZone = null;
      this.activeDriftScore = 0;
      this.activeDriftCombo = 1;
    }

    // 4. 檢查點競速推進
    let nextX = 0;
    let nextZ = 0;
    let distM = 0;
    if (this.cpActive && this.cpIdx < this.checkpointList.length) {
      this.cpElapsed += dt;
      const pt = this.road.pointAt(this.checkpointList[this.cpIdx]);
      nextX = pt.x;
      nextZ = pt.z;
      distM = Math.hypot(carX - pt.x, carZ - pt.z);
      if (distM < this.road.halfWidth + 8) {
        this.cpIdx++;
        if (this.cpIdx >= this.checkpointList.length) {
          const totalSec = this.cpElapsed;
          this.cpActive = false;
          this.checkpointGate.visible = false;
          const stars = totalSec < 220 ? 3 : totalSec < 310 ? 2 : 1;
          onNotify({
            kind: 'race_finish',
            title: '環線檢查點競速完賽！',
            value: `${Math.floor(totalSec / 60)}:${(totalSec % 60).toFixed(1).padStart(4, '0')}`,
            stars,
            subtitle: `完成 ${(total / 1000).toFixed(1)} km 完整台灣環線衝刺`
          });
        } else {
          this.positionCheckpointGate();
          onNotify({
            kind: 'checkpoint',
            title: `檢查點 ${this.cpIdx} / ${this.checkpointList.length}`,
            value: `${this.cpElapsed.toFixed(1)}s`,
            stars: 0,
            subtitle: '繼續全速沿地面導航線衝刺'
          });
        }
      }
    }

    return {
      inDriftZone: Boolean(this.activeDriftZone),
      driftZoneName: this.activeDriftZone?.name ?? '',
      driftScore: Math.round(this.activeDriftScore),
      driftCombo: Number(this.activeDriftCombo.toFixed(1)),
      checkpoint: {
        active: this.cpActive,
        index: this.cpIdx,
        total: this.checkpointList.length,
        elapsedSec: this.cpElapsed,
        nextX,
        nextZ,
        distM: Math.round(distM)
      },
      guideEnabled: this.guideEnabled,
      nearestTrapDistM: Math.round(nearestTrapDistM)
    };
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
