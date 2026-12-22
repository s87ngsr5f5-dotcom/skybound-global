// 貼地 3D 公路網格建構器：
// 柏油程序化微紋理（支援雨夜濕潤高光反射）+ 雙黃實線 + 白實邊線 + 連續白色鋼護欄 + 深插地表 6m 裙邊 + 跨海橋墩
import * as THREE from 'three';
import type { RoadPath } from './roadPath.ts';
import type { Heightfield } from './heightfield.ts';

function makeAsphaltTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d')!;
  cCtx.fillStyle = '#2d3138';
  cCtx.fillRect(0, 0, size, size);

  const rghCanvas = document.createElement('canvas');
  rghCanvas.width = size;
  rghCanvas.height = size;
  const rCtx = rghCanvas.getContext('2d')!;
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // 細微柏油骨材顆粒與淡淡車轍痕跡
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 32 + Math.floor(Math.random() * 28);
    cCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    cCtx.fillRect(x, y, 2, 2);

    const rv = 175 + Math.floor(Math.random() * 75);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 2, 2);
  }
  // 輪胎常壓車轍微亮帶（增加雨夜反光層次）
  rCtx.fillStyle = 'rgba(90,90,90,0.4)';
  rCtx.fillRect(size * 0.22, 0, size * 0.14, size);
  rCtx.fillRect(size * 0.64, 0, size * 0.14, size);

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rghCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

export class RoadSystem {
  readonly group = new THREE.Group();
  private readonly roadMat: THREE.MeshStandardMaterial;
  private readonly textures: { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(road: RoadPath, hf: Heightfield) {
    this.group.name = `Road_${road.id}`;
    this.textures = makeAsphaltTextures();
    this.roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.map,
      roughnessMap: this.textures.roughnessMap,
      roughness: 0.84,
      metalness: 0.05,
      envMapIntensity: 1.0
    });
    const embMat = new THREE.MeshStandardMaterial({
      color: 0x4b4c47,
      roughness: 0.94,
      metalness: 0
    });
    const bridgeMat = new THREE.MeshStandardMaterial({
      color: 0x7a818a,
      roughness: 0.84,
      metalness: 0.06
    });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xebc049, roughness: 0.72, metalness: 0 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.72, metalness: 0 });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xc2c9d1,
      roughness: 0.55,
      metalness: 0.25,
      envMapIntensity: 0.65
    });
    const reflectorMat = new THREE.MeshBasicMaterial({ color: 0xffa633 });

    this.disposables.push(
      this.textures.map,
      this.textures.roughnessMap,
      this.roadMat,
      embMat,
      bridgeMat,
      yellowMat,
      whiteMat,
      railMat,
      reflectorMat
    );

    const segs = road.segments;
    const hw = road.halfWidth;
    const roadPos: number[] = [];
    const roadUv: number[] = [];
    const embPos: number[] = [];
    const yelPos: number[] = [];
    const whtPos: number[] = [];
    const deckUnderPos: number[] = [];

    const pushQuad = (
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

    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const lx0 = s.ax - s.nx * hw;
      const lz0 = s.az - s.nz * hw;
      const rx0 = s.ax + s.nx * hw;
      const rz0 = s.az + s.nz * hw;
      const lx1 = s.bx - s.nx * hw;
      const lz1 = s.bz - s.nz * hw;
      const rx1 = s.bx + s.nx * hw;
      const rz1 = s.bz + s.nz * hw;

      // 主柏油路面（頂面 y = ay/by，與 WorldSurface.sample 完全一致）
      pushQuad(
        roadPos,
        [lx0, s.ay, lz0],
        [rx0, s.ay, rz0],
        [rx1, s.by, rz1],
        [lx1, s.by, lz1]
      );
      const v0 = s.s0 / 8;
      const v1 = s.s1 / 8;
      roadUv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);

      if (s.elevated) {
        // 高架橋箱梁側邊與底板
        const d = 1.65;
        pushQuad(
          deckUnderPos,
          [lx0, s.ay - 0.02, lz0],
          [lx0, s.ay - d, lz0],
          [lx1, s.by - d, lz1],
          [lx1, s.by - 0.02, lz1]
        );
        pushQuad(
          deckUnderPos,
          [rx0, s.ay - 0.02, rz0],
          [rx1, s.by - 0.02, rz1],
          [rx1, s.by - d, rz1],
          [rx0, s.ay - d, rz0]
        );
        pushQuad(
          deckUnderPos,
          [rx0, s.ay - d, rz0],
          [lx0, s.ay - d, lz0],
          [lx1, s.by - d, lz1],
          [rx1, s.by - d, rz1]
        );
      } else {
        // 左右切坡路堤裙邊（深插地表 6m，杜絕任何懸空縫隙）
        const out = road.shoulderWidth + 1.8;
        const drop = 6.0;
        pushQuad(
          embPos,
          [lx0, s.ay - 0.02, lz0],
          [lx0 - s.nx * out, s.ay - drop, lz0 - s.nz * out],
          [lx1 - s.nx * out, s.by - drop, lz1 - s.nz * out],
          [lx1, s.by - 0.02, lz1]
        );
        pushQuad(
          embPos,
          [rx0, s.ay - 0.02, rz0],
          [rx1, s.by - 0.02, rz1],
          [rx1 + s.nx * out, s.by - drop, rz1 + s.nz * out],
          [rx0 + s.nx * out, s.ay - drop, rz0 + s.nz * out]
        );
      }

      // 雙黃中心實線（略高 0.035m，避免 Z-fighting）
      for (const off of [-0.17, 0.17]) {
        const c0 = off - 0.055;
        const c1 = off + 0.055;
        pushQuad(
          yelPos,
          [s.ax + s.nx * c0, s.ay + 0.035, s.az + s.nz * c0],
          [s.ax + s.nx * c1, s.ay + 0.035, s.az + s.nz * c1],
          [s.bx + s.nx * c1, s.by + 0.035, s.bz + s.nz * c1],
          [s.bx + s.nx * c0, s.by + 0.035, s.bz + s.nz * c0]
        );
      }

      // 左右白色實邊線
      const edgeOff = hw - 0.42;
      for (const off of [-edgeOff, edgeOff]) {
        const c0 = off - 0.075;
        const c1 = off + 0.075;
        pushQuad(
          whtPos,
          [s.ax + s.nx * c0, s.ay + 0.035, s.az + s.nz * c0],
          [s.ax + s.nx * c1, s.ay + 0.035, s.az + s.nz * c1],
          [s.bx + s.nx * c1, s.by + 0.035, s.bz + s.nz * c1],
          [s.bx + s.nx * c0, s.by + 0.035, s.bz + s.nz * c0]
        );
      }
    }

    const addGeo = (pos: number[], mat: THREE.Material, uv?: number[], cast = false, recv = true) => {
      if (!pos.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      this.disposables.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = recv;
      this.group.add(mesh);
    };

    addGeo(roadPos, this.roadMat, roadUv, false, true);
    addGeo(embPos, embMat, undefined, false, true);
    addGeo(deckUnderPos, bridgeMat, undefined, true, true);
    addGeo(yelPos, yellowMat, undefined, false, false);
    addGeo(whtPos, whiteMat, undefined, false, false);

    // 連續白色鋼護欄與立柱（InstancedMesh 極低 Draw Call）
    const dummy = new THREE.Object3D();
    const railGeo = new THREE.BoxGeometry(0.16, 0.36, 1.0);
    const postGeo = new THREE.BoxGeometry(0.12, 0.92, 0.12);
    const refGeo = new THREE.BoxGeometry(0.08, 0.14, 0.08);
    this.disposables.push(railGeo, postGeo, refGeo);

    const railInst = new THREE.InstancedMesh(railGeo, railMat, segs.length * 2);
    const postInst = new THREE.InstancedMesh(postGeo, railMat, segs.length * 2);
    const refInst = new THREE.InstancedMesh(refGeo, reflectorMat, segs.length * 2);
    let rIdx = 0;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const mx = (s.ax + s.bx) * 0.5;
      const my = (s.ay + s.by) * 0.5;
      const mz = (s.az + s.bz) * 0.5;
      const yaw = Math.atan2(s.ux, s.uz);
      const pitch = -Math.atan2(s.by - s.ay, s.len);
      for (const side of [-1, 1]) {
        const px = mx + s.nx * side * (hw + 0.22);
        const pz = mz + s.nz * side * (hw + 0.22);
        dummy.position.set(px, my + 0.62, pz);
        dummy.rotation.set(pitch, yaw, 0, 'YXZ');
        dummy.scale.set(1, 1, s.len + 0.35);
        dummy.updateMatrix();
        railInst.setMatrixAt(rIdx, dummy.matrix);

        dummy.position.set(s.ax + s.nx * side * (hw + 0.26), s.ay + 0.34, s.az + s.nz * side * (hw + 0.26));
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(rIdx, dummy.matrix);

        dummy.position.set(s.ax + s.nx * side * (hw + 0.14), s.ay + 0.68, s.az + s.nz * side * (hw + 0.14));
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        refInst.setMatrixAt(rIdx, dummy.matrix);
        rIdx++;
      }
    }
    railInst.instanceMatrix.needsUpdate = true;
    postInst.instanceMatrix.needsUpdate = true;
    refInst.instanceMatrix.needsUpdate = true;
    this.group.add(railInst, postInst, refInst);

    // 跨海高架橋墩（每隔 3 段自動立一組雙柱橋墩直插海底）
    const pierGeo = new THREE.CylinderGeometry(1.15, 1.45, 1, 10);
    this.disposables.push(pierGeo);
    const pierPositions: { x: number; topY: number; botY: number; z: number }[] = [];
    for (let i = 0; i < segs.length; i += 3) {
      const s = segs[i];
      if (!s.elevated) continue;
      for (const side of [-1, 1]) {
        const px = s.ax + s.nx * side * (hw * 0.56);
        const pz = s.az + s.nz * side * (hw * 0.56);
        const botY = Math.min(hf.sample(px, pz) - 4, -8);
        pierPositions.push({ x: px, topY: s.ay - 1.5, botY, z: pz });
      }
    }
    if (pierPositions.length) {
      const piers = new THREE.InstancedMesh(pierGeo, bridgeMat, pierPositions.length);
      for (let i = 0; i < pierPositions.length; i++) {
        const p = pierPositions[i];
        const h = Math.max(4, p.topY - p.botY);
        dummy.position.set(p.x, p.botY + h * 0.5, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, h, 1);
        dummy.updateMatrix();
        piers.setMatrixAt(i, dummy.matrix);
      }
      piers.instanceMatrix.needsUpdate = true;
      piers.castShadow = true;
      piers.receiveShadow = true;
      this.group.add(piers);
    }
  }

  /** 依光影預設即時更新柏油濕潤反射程度（九份雨夜低粗糙度 + 溫和環境反射） */
  setWetness(wetness: number): void {
    this.roadMat.roughness = THREE.MathUtils.lerp(0.88, 0.24, wetness);
    this.roadMat.metalness = THREE.MathUtils.lerp(0.02, 0.24, wetness);
    this.roadMat.envMapIntensity = THREE.MathUtils.lerp(0.55, 1.35, wetness);
    this.roadMat.color.setScalar(THREE.MathUtils.lerp(0.95, 0.58, wetness));
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
