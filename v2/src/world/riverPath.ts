// 河流樣條、沿程坡降水位、河床下切與空間雜湊查詢（純函式，無 Three.js 依賴，可單元測試）
import { clamp, smoothstep } from '../core/math.ts';

export interface RiverDef {
  id: string;
  name: string;
  /** 水面總寬度（公尺） */
  width: number;
  /** 河床相對兩岸的下切深度（公尺） */
  depth: number;
  /** 固定水面海拔（如台北盆地基隆河 1.8m）；省略時自動沿原始地形自然坡降流向低處 */
  waterY?: number;
  /** 河水主色（hex） */
  color: number;
  /** 水流動畫速度（正值向下游流動） */
  flowSpeed: number;
  /** 是否在兩岸建構都市混凝土防洪堤防與河濱綠坡帶 */
  embankment?: boolean;
  /** 中心線控制點（由上游往下游排列） */
  points: ReadonlyArray<{ x: number; z: number }>;
}

export interface RiverSample {
  x: number;
  z: number;
  waterY: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  s: number;
  halfWidth: number;
}

export interface RiverQueryHit {
  river: RiverPath;
  sample: RiverSample;
  dist: number;
  lateral: number;
  t: number;
  waterY: number;
  halfWidth: number;
}

export interface RiverPath {
  readonly def: RiverDef;
  readonly samples: ReadonlyArray<RiverSample>;
  readonly totalLength: number;
  readonly halfWidth: number;
  readonly bankWidth: number;
  queryNearest(x: number, z: number, maxDist?: number): RiverQueryHit | null;
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/** 建構單條平滑河流樣條與空間雜湊查詢表 */
export function buildRiverPath(
  def: RiverDef,
  rawHeight: (x: number, z: number) => number,
  oceanLevel?: number
): RiverPath {
  const pts = def.points;
  const dense: Array<{ x: number; z: number }> = [];
  const stepTarget = 26;

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const segLen = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const steps = Math.max(4, Math.ceil(segLen / stepTarget));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      dense.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        z: catmullRom(p0.z, p1.z, p2.z, p3.z, t)
      });
    }
  }
  dense.push({ x: pts[pts.length - 1].x, z: pts[pts.length - 1].z });

  const n = dense.length;
  const halfWidth = def.width * 0.5;
  const bankWidth = def.embankment ? Math.max(28, halfWidth * 0.24) : Math.max(24, halfWidth * 0.45);

  // 計算自然水位剖面（若未指定固定 waterY，則取原始地形並強制單調下坡流向出海口/低谷）
  const rawY = new Float64Array(n);
  if (def.waterY !== undefined) {
    rawY.fill(def.waterY);
  } else {
    const floorY = oceanLevel !== undefined ? oceanLevel + 0.18 : -1e9;
    for (let i = 0; i < n; i++) {
      rawY[i] = Math.max(floorY, rawHeight(dense[i].x, dense[i].z) - 2.2);
    }
    // 單調遞減包絡（避免山谷溪水出現逆流爬坡）
    for (let i = 1; i < n; i++) {
      if (rawY[i] > rawY[i - 1] - 0.05) {
        rawY[i] = Math.max(floorY, rawY[i - 1] - 0.05);
      }
    }
    // 輕度平滑 4 次讓溪面更順暢
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 1; i < n - 1; i++) {
        rawY[i] = Math.max(floorY, rawY[i - 1] * 0.25 + rawY[i] * 0.5 + rawY[i + 1] * 0.25);
      }
    }
  }

  const samples: RiverSample[] = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const cur = dense[i];
    if (i > 0) s += Math.hypot(cur.x - dense[i - 1].x, cur.z - dense[i - 1].z);
    const prev = dense[Math.max(0, i - 1)];
    const next = dense[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const tlen = Math.hypot(tx, tz) || 1;
    tx /= tlen;
    tz /= tlen;
    // 右岸單位法線
    const nx = -tz;
    const nz = tx;
    // 出海口末段（若有海平面）自然微擴寬形成河口三角洲感
    const u = i / Math.max(1, n - 1);
    const mouthExpand = oceanLevel !== undefined && !def.embankment ? 1 + smoothstep(0.75, 1.0, u) * 0.45 : 1;
    samples.push({
      x: cur.x,
      z: cur.z,
      waterY: rawY[i],
      tx,
      tz,
      nx,
      nz,
      s,
      halfWidth: halfWidth * mouthExpand
    });
  }

  // 建立空間雜湊加速最近線段查詢
  const cellSize = Math.max(140, Math.round(halfWidth + bankWidth + 60));
  const grid = new Map<string, number[]>();
  const addCell = (cx: number, cz: number, segIdx: number) => {
    const key = `${cx},${cz}`;
    let arr = grid.get(key);
    if (!arr) {
      arr = [];
      grid.set(key, arr);
    }
    arr.push(segIdx);
  };
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const pad = Math.max(a.halfWidth, b.halfWidth) + bankWidth + 20;
    const minCx = Math.floor((Math.min(a.x, b.x) - pad) / cellSize);
    const maxCx = Math.floor((Math.max(a.x, b.x) + pad) / cellSize);
    const minCz = Math.floor((Math.min(a.z, b.z) - pad) / cellSize);
    const maxCz = Math.floor((Math.max(a.z, b.z) + pad) / cellSize);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        addCell(cx, cz, i);
      }
    }
  }

  const riverPath: RiverPath = {
    def,
    samples,
    totalLength: s,
    halfWidth,
    bankWidth,
    queryNearest(x: number, z: number, maxDist?: number): RiverQueryHit | null {
      const cx = Math.floor(x / cellSize);
      const cz = Math.floor(z / cellSize);
      const limit = maxDist ?? halfWidth + bankWidth + 40;
      const limitSq = limit * limit;
      let bestDistSq = limitSq;
      let bestSeg = -1;
      let bestT = 0;

      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const bucket = grid.get(`${cx + dx},${cz + dz}`);
          if (!bucket) continue;
          for (let bi = 0; bi < bucket.length; bi++) {
            const idx = bucket[bi];
            const a = samples[idx];
            const b = samples[idx + 1];
            const abx = b.x - a.x;
            const abz = b.z - a.z;
            const lenSq = abx * abx + abz * abz || 1;
            const t = clamp(((x - a.x) * abx + (z - a.z) * abz) / lenSq, 0, 1);
            const px = a.x + abx * t;
            const pz = a.z + abz * t;
            const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestSeg = idx;
              bestT = t;
            }
          }
        }
      }

      if (bestSeg < 0) return null;
      const a = samples[bestSeg];
      const b = samples[bestSeg + 1];
      const px = a.x + (b.x - a.x) * bestT;
      const pz = a.z + (b.z - a.z) * bestT;
      const nx = a.nx + (b.nx - a.nx) * bestT;
      const nz = a.nz + (b.nz - a.nz) * bestT;
      const nLen = Math.hypot(nx, nz) || 1;
      const lateral = ((x - px) * nx + (z - pz) * nz) / nLen;
      return {
        river: riverPath,
        sample: bestT < 0.5 ? a : b,
        dist: Math.sqrt(bestDistSq),
        lateral,
        t: bestT,
        waterY: a.waterY + (b.waterY - a.waterY) * bestT,
        halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * bestT
      };
    }
  };

  return riverPath;
}

/** 建構場景所有河流樣條 */
export function buildRiversForLocation(
  defs: ReadonlyArray<RiverDef> | undefined,
  rawHeight: (x: number, z: number) => number,
  oceanLevel?: number
): RiverPath[] {
  if (!defs || defs.length === 0) return [];
  return defs.map((d) => buildRiverPath(d, rawHeight, oceanLevel));
}

/** 依所有河流平滑下切河床與護坡高程（河心深於水面 def.depth，兩岸以 C1 平滑過渡至原地形） */
export function carveRiversHeight(
  x: number,
  z: number,
  baseY: number,
  rivers: ReadonlyArray<RiverPath>
): number {
  let h = baseY;
  for (let i = 0; i < rivers.length; i++) {
    const r = rivers[i];
    const outer = r.halfWidth * 1.45 + r.bankWidth;
    const hit = r.queryNearest(x, z, outer);
    if (!hit) continue;
    const hw = hit.halfWidth;
    const bankOuter = hw + r.bankWidth;
    if (hit.dist >= bankOuter) continue;

    // 河床輪廓：河心 (0 .. hw*0.75) 下切至 waterY - depth；岸坡 (hw*0.75 .. bankOuter) 平滑爬升接回原地形
    const bedY = hit.waterY - r.def.depth;
    if (hit.dist <= hw * 0.78) {
      h = Math.min(h, bedY);
    } else {
      const k = smoothstep(hw * 0.78, bankOuter, hit.dist);
      const target = bedY + (h - bedY) * k;
      h = Math.min(h, target);
    }
  }
  return h;
}

/** 判定座標是否位於任何河流的水面內（含額外邊距，供植被與建築排除使用） */
export function isPointInRivers(
  x: number,
  z: number,
  rivers: ReadonlyArray<RiverPath> | undefined,
  margin = 0
): boolean {
  if (!rivers || rivers.length === 0) return false;
  for (let i = 0; i < rivers.length; i++) {
    const r = rivers[i];
    const hit = r.queryNearest(x, z, r.halfWidth * 1.45 + margin + 12);
    if (hit && hit.dist <= hit.halfWidth + margin) return true;
  }
  return false;
}
