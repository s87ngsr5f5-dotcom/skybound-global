// 河流與溪流視覺系統：動態流向波紋水面、淺灘漸層著色、台北河濱防洪堤岸草坡與大直斜張橋地標
import * as THREE from 'three';
import { hash2 } from '../core/math.ts';
import type { RiverPath } from './riverPath.ts';

function tileNoise(x: number, y: number, period: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((iy % period) + period) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0 + seed * 41, y0 + seed * 19);
  const b = hash2(x1 + seed * 41, y0 + seed * 19);
  const c = hash2(x0 + seed * 41, y1 + seed * 19);
  const d = hash2(x1 + seed * 41, y1 + seed * 19);
  return a + (b - a) * ux + (c + (d - c) * ux - (a + (b - a) * ux)) * uy;
}

/** 生成沿河道方向拉長的無縫水流法線貼圖 */
function createRiverNormalTexture(): THREE.CanvasTexture {
  const size = 256;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      // 順水流方向（v）頻率略低，橫向（u）紋理細密，呈現真實流水條紋感
      const h =
        tileNoise(u * 12, v * 6, 12, 11) * 0.45 +
        tileNoise(u * 24, v * 12, 24, 17) * 0.32 +
        tileNoise(u * 48, v * 24, 48, 23) * 0.23;
      height[y * size + x] = h;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hl = height[y * size + ((x - 1 + size) % size)];
      const hr = height[y * size + ((x + 1) % size)];
      const hd = height[((y - 1 + size) % size) * size + x];
      const hu = height[((y + 1) % size) * size + x];
      const nx = (hl - hr) * strength;
      const ny = (hd - hu) * strength;
      const nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

interface RiverVisualEntry {
  river: RiverPath;
  waterMat: THREE.MeshStandardMaterial;
  normalMap: THREE.CanvasTexture;
  baseColor: THREE.Color;
}

export class RiverSystem {
  readonly group = new THREE.Group();
  private readonly entries: RiverVisualEntry[] = [];
  private readonly bridgeGlowMats: THREE.MeshStandardMaterial[] = [];

  constructor(rivers: ReadonlyArray<RiverPath>) {
    this.group.name = 'RiverSystem';
    for (const r of rivers) {
      this.buildRiverVisual(r);
      if (r.def.id === 'keelung_river') {
        this.buildDazhiBridge(r);
      }
    }
  }

  private buildRiverVisual(river: RiverPath): void {
    const samples = river.samples;
    if (samples.length < 2) return;

    // 橫向 5 條頂點帶：左岸邊緣、左淺灘、河心深水、右淺灘、右岸邊緣
    const fracOffsets = [-1.06, -0.72, 0, 0.72, 1.06];
    const shadeFactors = [1.24, 1.12, 0.78, 1.12, 1.24];
    const cols = fracOffsets.length;
    const rows = samples.length;

    const positions = new Float32Array(rows * cols * 3);
    const normals = new Float32Array(rows * cols * 3);
    const uvs = new Float32Array(rows * cols * 2);
    const colors = new Float32Array(rows * cols * 3);

    const baseCol = new THREE.Color(river.def.color);
    const bankCol = new THREE.Color(0x5ea5ad).lerp(baseCol, 0.45);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < rows; i++) {
      const sp = samples[i];
      for (let c = 0; c < cols; c++) {
        const idx = i * cols + c;
        const lat = fracOffsets[c] * sp.halfWidth;
        const px = sp.x + sp.nx * lat;
        const pz = sp.z + sp.nz * lat;
        // 兩岸極邊緣微降 0.15m 緊貼岸坡避免浮邊
        const edgeDip = Math.abs(fracOffsets[c]) > 1.0 ? -0.18 : 0;
        positions[idx * 3] = px;
        positions[idx * 3 + 1] = sp.waterY + edgeDip;
        positions[idx * 3 + 2] = pz;

        normals[idx * 3] = 0;
        normals[idx * 3 + 1] = 1;
        normals[idx * 3 + 2] = 0;

        uvs[idx * 2] = (c / (cols - 1)) * Math.max(1.2, sp.halfWidth / 38);
        uvs[idx * 2 + 1] = sp.s / 54;

        const isEdge = Math.abs(fracOffsets[c]) > 0.65;
        tmpCol.copy(isEdge ? bankCol : baseCol).multiplyScalar(shadeFactors[c]);
        colors[idx * 3] = Math.min(1, tmpCol.r);
        colors[idx * 3 + 1] = Math.min(1, tmpCol.g);
        colors[idx * 3 + 2] = Math.min(1, tmpCol.b);
      }
    }

    const indices: number[] = [];
    for (let i = 0; i < rows - 1; i++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = i * cols + c;
        const b = a + 1;
        const d = (i + 1) * cols + c;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);

    const normalMap = createRiverNormalTexture();
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.16,
      metalness: 0.24,
      normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      envMapIntensity: 1.05
    });

    const mesh = new THREE.Mesh(geo, waterMat);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    mesh.name = `River_${river.def.id}`;
    this.group.add(mesh);

    this.entries.push({
      river,
      waterMat,
      normalMap,
      baseColor: baseCol.clone()
    });

    // 都市防洪堤岸與翠綠河濱公園帶（基隆河／淡水河）
    if (river.def.embankment) {
      this.buildUrbanEmbankments(river);
    }
  }

  /** 為基隆河／淡水河兩岸建立淺灰防洪護坡牆與河濱綠地公園帶 */
  private buildUrbanEmbankments(river: RiverPath): void {
    const samples = river.samples;
    const rows = samples.length;
    const wallPos: number[] = [];
    const wallIdx: number[] = [];
    const parkPos: number[] = [];
    const parkIdx: number[] = [];

    for (const side of [-1, 1]) {
      const wBase = wallPos.length / 3;
      const pBase = parkPos.length / 3;
      for (let i = 0; i < rows; i++) {
        const sp = samples[i];
        const inner = sp.halfWidth * 1.02 * side;
        const crest = (sp.halfWidth + 7.5) * side;
        const parkOuter = (sp.halfWidth + 28) * side;

        const yLow = sp.waterY - 1.2;
        const yCrest = sp.waterY + 2.85;
        const yPark = sp.waterY + 2.7;

        // 混凝土護岸斜坡（兩條頂點）
        wallPos.push(sp.x + sp.nx * inner, yLow, sp.z + sp.nz * inner);
        wallPos.push(sp.x + sp.nx * crest, yCrest, sp.z + sp.nz * crest);

        // 河濱綠地公園草坡帶
        parkPos.push(sp.x + sp.nx * crest, yCrest + 0.04, sp.z + sp.nz * crest);
        parkPos.push(sp.x + sp.nx * parkOuter, yPark, sp.z + sp.nz * parkOuter);
      }

      for (let i = 0; i < rows - 1; i++) {
        const wa = wBase + i * 2;
        const wb = wa + 1;
        const wc = wBase + (i + 1) * 2;
        const wd = wc + 1;
        if (side > 0) wallIdx.push(wa, wc, wb, wb, wc, wd);
        else wallIdx.push(wa, wb, wc, wb, wd, wc);

        const pa = pBase + i * 2;
        const pb = pa + 1;
        const pc = pBase + (i + 1) * 2;
        const pd = pc + 1;
        if (side > 0) parkIdx.push(pa, pc, pb, pb, pc, pd);
        else parkIdx.push(pa, pb, pc, pb, pd, pc);
      }
    }

    const wallGeo = new THREE.BufferGeometry();
    wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
    wallGeo.setIndex(wallIdx);
    wallGeo.computeVertexNormals();
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x9aa1a8,
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.DoubleSide
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.receiveShadow = true;
    wallMesh.name = `RiverEmbankment_${river.def.id}`;
    this.group.add(wallMesh);

    const parkGeo = new THREE.BufferGeometry();
    parkGeo.setAttribute('position', new THREE.Float32BufferAttribute(parkPos, 3));
    parkGeo.setIndex(parkIdx);
    parkGeo.computeVertexNormals();
    const parkMat = new THREE.MeshStandardMaterial({
      color: 0x456e3f,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
    const parkMesh = new THREE.Mesh(parkGeo, parkMat);
    parkMesh.receiveShadow = true;
    parkMesh.name = `RiverPark_${river.def.id}`;
    this.group.add(parkMesh);
  }

  /** 台北基隆河經典「大直橋」紅色單塔釣魚竿式斜張橋地標（位於松山機場跑道北側，起飛即見） */
  private buildDazhiBridge(keelung: RiverPath): void {
    const hit = keelung.queryNearest(-240, -615, 220);
    if (!hit) return;
    const sp = hit.sample;
    const bridge = new THREE.Group();
    bridge.name = 'TaipeiDazhiBridge';
    bridge.position.set(sp.x, sp.waterY, sp.z);
    // 橋身垂直基隆河橫跨南北兩岸
    const angle = Math.atan2(sp.nx, sp.nz);
    bridge.rotation.y = angle;

    const span = sp.halfWidth * 2 + 56;
    const deckY = 12.5;

    const deckMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.85 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd0d4da, roughness: 0.78 });
    const redPylonMat = new THREE.MeshStandardMaterial({
      color: 0xc82828,
      roughness: 0.36,
      metalness: 0.28,
      emissive: 0x881414,
      emissiveIntensity: 0.08
    });
    this.bridgeGlowMats.push(redPylonMat);

    // 橋面主梁
    const deck = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, span), deckMat);
    deck.position.set(0, deckY, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridge.add(deck);

    // 兩側白色護欄
    for (const sx of [-10.5, 10.5]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, span), concreteMat);
      rail.position.set(sx, deckY + 1.6, 0);
      bridge.add(rail);
    }

    // 橋墩直插河床
    for (const sz of [-span * 0.34, 0, span * 0.34]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(16, deckY + 7, 4.2), concreteMat);
      pier.position.set(0, (deckY - 7) * 0.5, sz);
      bridge.add(pier);
    }

    // 經典前傾赤紅單塔（釣魚竿式斜張主塔）
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(4.4, 78, 5.2), redPylonMat);
    pylon.position.set(0, deckY + 34, -22);
    pylon.rotation.x = 0.24;
    pylon.castShadow = true;
    bridge.add(pylon);

    // 放射狀斜張白鋼纜
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.4,
      metalness: 0.45,
      emissive: 0xffe4b5,
      emissiveIntensity: 0.05
    });
    this.bridgeGlowMats.push(cableMat);
    const anchorTop = new THREE.Vector3(0, deckY + 68, -12);
    for (let k = 0; k < 10; k++) {
      const zAttach = -span * 0.42 + (k / 9) * (span * 0.84);
      if (Math.abs(zAttach + 20) < 12) continue;
      for (const sx of [-9.4, 9.4]) {
        const p0 = new THREE.Vector3(sx * 0.16, anchorTop.y - Math.abs(k - 4.5) * 2.2, anchorTop.z);
        const p1 = new THREE.Vector3(sx, deckY + 1.2, zAttach);
        const dist = p0.distanceTo(p1);
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, dist, 5), cableMat);
        cable.position.copy(p0).add(p1).multiplyScalar(0.5);
        cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
        bridge.add(cable);
      }
    }

    this.group.add(bridge);
  }

  /** 依大氣光影預設調整水面折射與夜景橋燈亮度 */
  setStyle(oceanWaterColor: number, sunTint: number, nightGlow = 0): void {
    const tint = new THREE.Color(oceanWaterColor);
    const emissive = new THREE.Color(sunTint);
    for (const e of this.entries) {
      e.waterMat.color.copy(e.baseColor).lerp(tint, 0.25).lerp(new THREE.Color(0xffffff), 0.18);
      e.waterMat.emissive.copy(emissive);
      e.waterMat.emissiveIntensity = 0.025 + nightGlow * 0.03;
      e.waterMat.roughness = nightGlow > 0.4 ? 0.12 : 0.17;
    }
    for (const m of this.bridgeGlowMats) {
      m.emissiveIntensity = 0.06 + nightGlow * 0.65;
    }
  }

  /** 每幀沿河道下游方向持續推進水波紋理 */
  update(dt: number): void {
    for (const e of this.entries) {
      e.normalMap.offset.y -= dt * e.river.def.flowSpeed;
      e.normalMap.offset.x += dt * e.river.def.flowSpeed * 0.08;
    }
  }

  dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
    for (const e of this.entries) {
      e.normalMap.dispose();
    }
    this.entries.length = 0;
    this.bridgeGlowMats.length = 0;
  }
}
