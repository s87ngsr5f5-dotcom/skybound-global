// 寫實級多簇立體植被系統（台灣樟榕闊葉林／合歡山五層分瓣冷杉／太麻里弧葉棕櫚／高山箭竹叢）
// 內建五重鐵壁淨空守衛：100% 杜絕任何樹木出現在跑道、滑行道、停機坪、起降航道淨空區、公路或 3D 城市建築內
import * as THREE from 'three';
import { fbm2, hash2 } from '../core/math.ts';
import type { WorldSurface } from './WorldSurface.ts';
import type { QualitySpec } from '../engine/quality.ts';
import { SpatialExclusionMask, isFloraExcluded } from './exclusion.ts';

export interface FloraPlacement {
  kind: 'broadleaf' | 'fir' | 'palm' | 'shrub';
  x: number;
  y: number;
  z: number;
  scale: number;
  tint: number;
  yaw: number;
}

/** 純函式植被撒點器（供執行期渲染與 Node 自動化淨空測試共用，確保 100% 零穿幫） */
export function generateFloraPlacements(
  surface: WorldSurface,
  floraDensity: number,
  focusX: number,
  focusZ: number,
  extraMask?: SpatialExclusionMask | null
): FloraPlacement[] {
  const def = surface.def;
  const radius = def.primaryMode === 'flight' ? 1450 : 620;
  const cell = def.primaryMode === 'flight' ? 34 : 21;

  const gx0 = Math.floor((focusX - radius) / cell);
  const gx1 = Math.floor((focusX + radius) / cell);
  const gz0 = Math.floor((focusZ - radius) / cell);
  const gz1 = Math.floor((focusZ + radius) / cell);

  const baseProb =
    def.floraStyle === 'urban'
      ? 0.34
      : def.floraStyle === 'alpine'
        ? 0.46
        : 0.58;

  const out: FloraPlacement[] = [];

  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      if (hash2(gx, gz) > baseProb * Math.min(1.3, floraDensity)) continue;
      const wx = (gx + 0.12 + hash2(gx + 13, gz - 7) * 0.76) * cell;
      const wz = (gz + 0.12 + hash2(gx - 19, gz + 29) * 0.76) * cell;
      if (Math.hypot(wx - focusX, wz - focusZ) > radius) continue;

      // 第一重：五重鐵壁幾何排除守衛（跑道、滑行道、停機坪、兩端 1350m 起降淨空區、公路、河流、台北建成區）
      if (isFloraExcluded(wx, wz, def, surface.road, extraMask, surface.heightfield.rivers)) continue;

      // 第二重：地表材質採樣複核
      const surf = surface.sample(wx, wz);
      if (surf.onRoad || surf.onRunway || surf.surface === 'water' || surf.surface === 'sand') continue;
      if (surf.surface === 'rock' && def.floraStyle !== 'alpine') continue;

      const scale = 0.78 + hash2(gx + 41, gz + 17) * 0.78;
      const tint = hash2(gx - 31, gz + 59);
      const yaw = hash2(gx + 73, gz - 53) * Math.PI * 2;

      if (def.floraStyle === 'alpine') {
        if (surf.y > 3175 || tint > 0.56) {
          out.push({ kind: 'shrub', x: wx, y: surf.y, z: wz, scale, tint, yaw });
        } else {
          out.push({ kind: 'fir', x: wx, y: surf.y, z: wz, scale: scale * 0.95, tint, yaw });
        }
      } else if (def.floraStyle === 'coastal') {
        if (surf.y < 165 && tint > 0.28) {
          out.push({ kind: 'palm', x: wx, y: surf.y, z: wz, scale: scale * 1.32, tint, yaw });
        } else if (tint > 0.16) {
          out.push({ kind: 'broadleaf', x: wx, y: surf.y, z: wz, scale: scale * 0.95, tint, yaw });
        } else {
          out.push({ kind: 'shrub', x: wx, y: surf.y, z: wz, scale, tint, yaw });
        }
      } else {
        if (surf.y > 320 && tint < 0.38) {
          out.push({ kind: 'fir', x: wx, y: surf.y, z: wz, scale, tint, yaw });
        } else if (tint < 0.84) {
          out.push({ kind: 'broadleaf', x: wx, y: surf.y, z: wz, scale, tint, yaw });
        } else {
          out.push({ kind: 'shrub', x: wx, y: surf.y, z: wz, scale: scale * 0.9, tint, yaw });
        }
      }
    }
  }

  return out;
}

function makeFoliageBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2600; i++) {
    const x = (i * 73) % 128;
    const y = (i * 139) % 128;
    const v = 70 + (i % 130);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 2.6, 1.5, (i % 7) * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/** 輕量合併多個已帶頂點色的子幾何為單一 BufferGeometry（零額外 Draw Call） */
function mergeColoredParts(parts: Array<{ geo: THREE.BufferGeometry; colorTop: THREE.Color; colorBot: THREE.Color }>): THREE.BufferGeometry {
  const nonIndexed = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const span = Math.max(0.01, maxY - minY);
    const cols = new Float32Array(pos.count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) - minY) / span;
      tmp.copy(p.colorBot).lerp(p.colorTop, t);
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    p.geo.dispose();
    return g;
  });

  const totalVerts = nonIndexed.reduce((s, g) => s + g.attributes.position.count, 0);
  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);
  const colArr = new Float32Array(totalVerts * 3);

  let vOff = 0;
  for (const g of nonIndexed) {
    const count = g.attributes.position.count;
    posArr.set(g.attributes.position.array as Float32Array, vOff * 3);
    normArr.set(g.attributes.normal.array as Float32Array, vOff * 3);
    if (g.attributes.uv) {
      uvArr.set(g.attributes.uv.array as Float32Array, vOff * 2);
    }
    colArr.set(g.attributes.color.array as Float32Array, vOff * 3);
    vOff += count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  out.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  out.computeBoundingSphere();
  return out;
}

/** 1. 台灣亞熱帶闊葉樹（主幹 + 分叉樹枝 + 7 團有機變形平滑葉冠簇，帶自然頂部受光與底部 AO 漸層） */
function buildBroadleafTreeGeometry(): THREE.BufferGeometry {
  const barkBot = new THREE.Color(0x3a2b1e);
  const barkTop = new THREE.Color(0x574230);
  const leafBot = new THREE.Color(0x3a5430);
  const leafTop = new THREE.Color(0x9bc476);

  const parts: Array<{ geo: THREE.BufferGeometry; colorTop: THREE.Color; colorBot: THREE.Color }> = [];

  const trunk = new THREE.CylinderGeometry(0.2, 0.38, 3.6, 8);
  trunk.translate(0, 1.75, 0);
  parts.push({ geo: trunk, colorTop: barkTop, colorBot: barkBot });

  // 三根分叉枝幹
  for (const [bx, bz, rx, rz] of [
    [0.55, 0.2, 0.15, -0.45],
    [-0.5, 0.35, 0.32, 0.4],
    [0.1, -0.52, -0.42, -0.1]
  ]) {
    const branch = new THREE.CylinderGeometry(0.09, 0.16, 2.1, 6);
    branch.rotateX(rx);
    branch.rotateZ(rz);
    branch.translate(bx, 3.5, bz);
    parts.push({ geo: branch, colorTop: barkTop, colorBot: barkBot });
  }

  // 7 團有機起伏樹冠簇
  const blobs: Array<[number, number, number, number, number]> = [
    [0, 5.7, 0, 2.35, 0.85],
    [1.45, 4.9, 0.55, 1.85, 0.82],
    [-1.4, 4.8, 0.65, 1.8, 0.84],
    [0.35, 4.85, -1.35, 1.85, 0.8],
    [-0.75, 5.4, -0.85, 1.65, 0.88],
    [0.95, 5.5, -0.55, 1.6, 0.86],
    [0.05, 6.65, 0.15, 1.55, 0.82]
  ];
  for (let b = 0; b < blobs.length; b++) {
    const [cx, cy, cz, rad, sy] = blobs[b];
    const sph = new THREE.IcosahedronGeometry(rad, 2);
    const pos = sph.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const disp = 0.84 + 0.32 * fbm2(vx * 0.9 + b * 3.1, vz * 0.9 - vy * 0.6, 2);
      pos.setXYZ(i, vx * disp + cx, vy * sy * disp + cy, vz * disp + cz);
    }
    sph.computeVertexNormals();
    parts.push({ geo: sph, colorTop: leafTop, colorBot: leafBot });
  }

  return mergeColoredParts(parts);
}

/** 2. 台灣高山冷杉／鐵杉（5 層放射分瓣下垂松針枝層，徹底告別光滑塑膠圓錐！） */
function buildAlpineFirGeometry(): THREE.BufferGeometry {
  const barkBot = new THREE.Color(0x32251c);
  const barkTop = new THREE.Color(0x4a372a);
  const needleBot = new THREE.Color(0x283e2a);
  const needleTop = new THREE.Color(0x6d8f66);

  const parts: Array<{ geo: THREE.BufferGeometry; colorTop: THREE.Color; colorBot: THREE.Color }> = [];
  const trunk = new THREE.CylinderGeometry(0.1, 0.32, 9.6, 7);
  trunk.translate(0, 4.7, 0);
  parts.push({ geo: trunk, colorTop: barkTop, colorBot: barkBot });

  const tiers: Array<[number, number, number]> = [
    [2.6, 2.95, 3.1],
    [4.4, 2.45, 2.9],
    [6.1, 1.92, 2.7],
    [7.7, 1.42, 2.5],
    [9.2, 0.92, 2.3]
  ];
  for (let t = 0; t < tiers.length; t++) {
    const [baseY, radius, height] = tiers[t];
    const cone = new THREE.ConeGeometry(radius, height, 18, 3);
    const pos = cone.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const r = Math.hypot(vx, vz);
      if (r > 0.05) {
        const ang = Math.atan2(vz, vx);
        // 9 瓣放射狀松枝分叉與枝尖自然下垂
        const lobe = 0.82 + 0.24 * Math.sin(ang * 9 + t * 1.7);
        const droop = (r / radius) * 0.42;
        pos.setXYZ(i, vx * lobe, vy - droop + baseY + height * 0.5, vz * lobe);
      } else {
        pos.setY(i, vy + baseY + height * 0.5);
      }
    }
    cone.computeVertexNormals();
    parts.push({ geo: cone, colorTop: needleTop, colorBot: needleBot });
  }

  return mergeColoredParts(parts);
}

/** 3. 東海岸弧形棕櫚／椰子樹（彎曲環節樹幹 + 9 片優雅下垂弧形羽狀長葉） */
function buildCoastalPalmGeometry(): THREE.BufferGeometry {
  const trunkBot = new THREE.Color(0x524132);
  const trunkTop = new THREE.Color(0x745e49);
  const frondBot = new THREE.Color(0x3f602b);
  const frondTop = new THREE.Color(0x9ac85c);

  const parts: Array<{ geo: THREE.BufferGeometry; colorTop: THREE.Color; colorBot: THREE.Color }> = [];

  // 彎曲樹幹（分段傾斜銜接）
  const segs = 6;
  let curX = 0;
  let curY = 0;
  for (let s = 0; s < segs; s++) {
    const h = 1.35;
    const tilt = 0.05 + s * 0.025;
    const r0 = 0.24 - s * 0.02;
    const r1 = 0.22 - s * 0.02;
    const cyl = new THREE.CylinderGeometry(r1, r0, h + 0.1, 7);
    cyl.rotateZ(-tilt);
    const dx = Math.sin(tilt) * h * 0.5;
    const dy = Math.cos(tilt) * h * 0.5;
    cyl.translate(curX + dx, curY + dy, 0);
    curX += dx * 2;
    curY += dy * 2;
    parts.push({ geo: cyl, colorTop: trunkTop, colorBot: trunkBot });
  }

  // 9 片向外舒展彎曲下垂的棕櫚大葉
  const frondCount = 9;
  for (let f = 0; f < frondCount; f++) {
    const yaw = (f / frondCount) * Math.PI * 2;
    const pitch = (f % 2 === 0 ? 0.15 : -0.05);
    const blade = new THREE.PlaneGeometry(0.95, 3.6, 2, 6);
    blade.rotateX(-Math.PI / 2);
    const pos = blade.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const bx = pos.getX(i);
      const bz = pos.getZ(i); // [-1.8..+1.8]
      const u = (bz + 1.8) / 3.6; // 0 (葉根) -> 1 (葉尖)
      const taper = Math.sin(Math.pow(u, 0.65) * Math.PI);
      const archY = Math.sin(u * Math.PI * 0.85) * 0.65 - u * u * 1.15 + pitch * u;
      const vFold = -Math.abs(bx) * 0.22;
      pos.setXYZ(i, bx * taper, archY + vFold, u * 3.4);
    }
    blade.rotateY(yaw);
    blade.translate(curX, curY + 0.1, 0);
    blade.computeVertexNormals();
    parts.push({ geo: blade, colorTop: frondTop, colorBot: frondBot });
  }

  return mergeColoredParts(parts);
}

/** 4. 高山箭竹與野草灌木叢（多團簇擁接地自然灌木） */
function buildShrubClusterGeometry(): THREE.BufferGeometry {
  const bot = new THREE.Color(0x3a4a24);
  const top = new THREE.Color(0x889e52);
  const parts: Array<{ geo: THREE.BufferGeometry; colorTop: THREE.Color; colorBot: THREE.Color }> = [];
  for (const [ox, oy, oz, r] of [
    [0, 0.65, 0, 1.15],
    [0.75, 0.5, 0.35, 0.85],
    [-0.65, 0.48, 0.4, 0.8],
    [0.15, 0.52, -0.7, 0.82]
  ]) {
    const sph = new THREE.IcosahedronGeometry(r, 1);
    sph.scale(1.15, 0.72, 1.15);
    sph.translate(ox, oy, oz);
    parts.push({ geo: sph, colorTop: top, colorBot: bot });
  }
  return mergeColoredParts(parts);
}

export class VegetationSystem {
  readonly group = new THREE.Group();
  private readonly surface: WorldSurface;
  private spec: QualitySpec;
  private readonly extraMask: SpatialExclusionMask | null;
  private readonly bumpTex: THREE.CanvasTexture;
  private readonly treeMat: THREE.MeshStandardMaterial;
  private readonly disposables: Array<{ dispose(): void }> = [];
  private activeMeshes: THREE.InstancedMesh[] = [];
  private lastBuildX = Infinity;
  private lastBuildZ = Infinity;

  private readonly broadleafGeo: THREE.BufferGeometry;
  private readonly firGeo: THREE.BufferGeometry;
  private readonly palmGeo: THREE.BufferGeometry;
  private readonly shrubGeo: THREE.BufferGeometry;

  constructor(
    surface: WorldSurface,
    spec: QualitySpec,
    focusX: number,
    focusZ: number,
    extraMask: SpatialExclusionMask | null = null
  ) {
    this.surface = surface;
    this.spec = spec;
    this.extraMask = extraMask;
    this.group.name = 'RealisticFlora';

    this.bumpTex = makeFoliageBumpTexture();
    this.treeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      bumpMap: this.bumpTex,
      bumpScale: 0.08,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide
    });

    this.broadleafGeo = buildBroadleafTreeGeometry();
    this.firGeo = buildAlpineFirGeometry();
    this.palmGeo = buildCoastalPalmGeometry();
    this.shrubGeo = buildShrubClusterGeometry();

    this.disposables.push(
      this.bumpTex,
      this.treeMat,
      this.broadleafGeo,
      this.firGeo,
      this.palmGeo,
      this.shrubGeo
    );

    this.rebuildAround(focusX, focusZ);
  }

  setQuality(spec: QualitySpec, focusX: number, focusZ: number): void {
    this.spec = spec;
    this.rebuildAround(focusX, focusZ);
  }

  update(focusX: number, focusZ: number): void {
    const threshold = this.surface.def.primaryMode === 'flight' ? 520 : 240;
    if (Math.hypot(focusX - this.lastBuildX, focusZ - this.lastBuildZ) > threshold) {
      this.rebuildAround(focusX, focusZ);
    }
  }

  private rebuildAround(focusX: number, focusZ: number): void {
    this.lastBuildX = focusX;
    this.lastBuildZ = focusZ;

    for (const m of this.activeMeshes) {
      this.group.remove(m);
      m.dispose();
    }
    this.activeMeshes = [];

    const placements = generateFloraPlacements(
      this.surface,
      this.spec.floraDensity,
      focusX,
      focusZ,
      this.extraMask
    );

    const buckets: Record<FloraPlacement['kind'], FloraPlacement[]> = {
      broadleaf: [],
      fir: [],
      palm: [],
      shrub: []
    };
    for (const p of placements) buckets[p.kind].push(p);

    const geoMap: Record<FloraPlacement['kind'], THREE.BufferGeometry> = {
      broadleaf: this.broadleafGeo,
      fir: this.firGeo,
      palm: this.palmGeo,
      shrub: this.shrubGeo
    };

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (const kind of ['broadleaf', 'fir', 'palm', 'shrub'] as const) {
      const list = buckets[kind];
      if (!list.length) continue;
      const inst = new THREE.InstancedMesh(geoMap[kind], this.treeMat, list.length);
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        dummy.position.set(item.x, item.y - 0.12, item.z);
        dummy.rotation.set(0, item.yaw, 0);
        dummy.scale.set(item.scale, item.scale * (0.92 + item.tint * 0.2), item.scale);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);

        // 微調每棵樹自然色溫差，呈現真實森林豐富層次
        color.setHSL(0.02 * (item.tint - 0.5), 0, 0.86 + item.tint * 0.26);
        inst.setColorAt(i, color);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.castShadow = this.spec.shadowsEnabled && kind !== 'shrub';
      inst.receiveShadow = true;
      this.group.add(inst);
      this.activeMeshes.push(inst);
    }
  }

  dispose(): void {
    for (const m of this.activeMeshes) m.dispose();
    this.activeMeshes = [];
    for (const d of this.disposables) d.dispose();
  }
}
