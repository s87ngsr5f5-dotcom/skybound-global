// Catmull-Rom 貼地公路樣條、坡度受限縱斷面與空間雜湊查詢（純函式，無 three 依賴）
import { clamp, lerp } from '../core/math.ts';

export interface Vec2 {
  x: number;
  z: number;
}

export interface RoadSegment {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  ux: number;
  uz: number;
  nx: number; // 右法線（沿行進方向右手邊）
  nz: number;
  len: number;
  s0: number; // 累計里程（m）
  s1: number;
  elevated: boolean; // 是否為跨海高架橋段
}

export interface RoadSample {
  dist: number;
  deckY: number;
  lateral: number; // 右為正、左為負
  ux: number;
  uz: number;
  nx: number;
  nz: number;
  slope: number; // dy/ds
  elevated: boolean;
  s: number;
}

export interface RoadPath {
  id: string;
  name: string;
  closed: boolean;
  halfWidth: number;
  shoulderWidth: number;
  segments: RoadSegment[];
  points: { x: number; y: number; z: number; s: number; elevated: boolean }[];
  totalLength: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  queryNearest(x: number, z: number, maxDist?: number): RoadSample | null;
  pointAt(s: number): { x: number; y: number; z: number; heading: number; elevated: boolean };
}

export interface BuildRoadOptions {
  id: string;
  name: string;
  waypoints: ReadonlyArray<{ x: number; z: number; minY?: number }>;
  closed?: boolean;
  width: number;
  shoulder?: number;
  subdivisions?: number;
  deckOffset?: number;
  baseHeight: (x: number, z: number) => number;
  /** 最大縱坡（例如 0.085 = 8.5%） */
  maxGrade?: number;
  smoothPasses?: number;
  /** 高架跨海橋門檻：若路面高於基礎地形超過此值（或原本低於海面被抬起），自動標記為橋樑段 */
  bridgeClearance?: number;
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

export function buildRoadPath(opts: BuildRoadOptions): RoadPath {
  const wps = opts.waypoints;
  const subs = opts.subdivisions ?? 10;
  const halfWidth = opts.width * 0.5;
  const shoulderWidth = opts.shoulder ?? 1.8;
  const deckOffset = opts.deckOffset ?? 0.35;
  const maxGrade = opts.maxGrade ?? 0.095;
  const smoothPasses = opts.smoothPasses ?? 10;
  const bridgeClearance = opts.bridgeClearance ?? 3.0;

  const closed = Boolean(opts.closed && wps.length >= 3);

  const raw: { x: number; z: number; minY?: number }[] = [];
  const segCount = closed ? wps.length : wps.length - 1;
  for (let i = 0; i < segCount; i++) {
    const n = wps.length;
    const p0 = closed ? wps[(i - 1 + n) % n] : wps[Math.max(0, i - 1)];
    const p1 = wps[i];
    const p2 = closed ? wps[(i + 1) % n] : wps[i + 1];
    const p3 = closed ? wps[(i + 2) % n] : wps[Math.min(n - 1, i + 2)];
    for (let s = 0; s < subs; s++) {
      const t = s / subs;
      const minY =
        p1.minY !== undefined && p2.minY !== undefined
          ? lerp(p1.minY, p2.minY, t)
          : p1.minY !== undefined && t < 0.5
            ? p1.minY
            : p2.minY !== undefined && t >= 0.5
              ? p2.minY
              : undefined;
      raw.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        z: catmullRom(p0.z, p1.z, p2.z, p3.z, t),
        minY
      });
    }
  }
  const endPt = closed ? wps[0] : wps[wps.length - 1];
  raw.push({ x: endPt.x, z: endPt.z, minY: endPt.minY });

  // 按等距離近似重採樣（約 12m 一段），保證縱斷面平滑且護欄均勻
  const resampled: { x: number; z: number; minY?: number; s: number }[] = [];
  let accS = 0;
  const cumS: number[] = [0];
  for (let i = 1; i < raw.length; i++) {
    accS += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].z - raw[i - 1].z);
    cumS.push(accS);
  }
  const stepM = 12;
  const count = Math.max(2, Math.round(accS / stepM));
  let cursor = 0;
  for (let i = 0; i <= count; i++) {
    const targetS = (i / count) * accS;
    while (cursor < cumS.length - 2 && cumS[cursor + 1] < targetS) cursor++;
    const segLen = Math.max(1e-4, cumS[cursor + 1] - cumS[cursor]);
    const t = clamp((targetS - cumS[cursor]) / segLen, 0, 1);
    const a = raw[cursor];
    const b = raw[cursor + 1];
    const minY =
      a.minY !== undefined && b.minY !== undefined
        ? lerp(a.minY, b.minY, t)
        : a.minY ?? b.minY;
    resampled.push({
      x: lerp(a.x, b.x, t),
      z: lerp(a.z, b.z, t),
      minY,
      s: targetS
    });
  }

  // 計算初始高程：每點必須嚴格高於 rawHeight + deckOffset（杜絕平滑/限坡把山頂公路拽進地底挖出 V 字深谷）
  const baseFloors = resampled.map((p) => {
    const g = opts.baseHeight(p.x, p.z);
    return Math.max(g + deckOffset, p.minY ?? -Infinity, 1.5);
  });
  const ys = baseFloors.slice();

  for (let pass = 0; pass < smoothPasses; pass++) {
    if (closed && ys.length >= 4) {
      const ringN = ys.length - 1; // ys[ringN] 與 ys[0] 為同一閉合端點
      for (let i = 0; i < ringN; i++) {
        const prev = ys[(i - 1 + ringN) % ringN];
        const next = ys[(i + 1) % ringN];
        const avg = prev * 0.25 + ys[i] * 0.5 + next * 0.25;
        ys[i] = Math.max(avg, baseFloors[i]);
      }
      ys[ringN] = ys[0];
      for (let step = 0; step < ringN * 2; step++) {
        const i = (step + 1) % ringN;
        const prev = (i - 1 + ringN) % ringN;
        const ds = Math.max(0.5, stepM);
        const maxD = ds * maxGrade;
        if (ys[i] < ys[prev] - maxD) ys[i] = ys[prev] - maxD;
        ys[i] = Math.max(ys[i], baseFloors[i]);
      }
      for (let step = ringN * 2 - 1; step >= 0; step--) {
        const i = step % ringN;
        const next = (i + 1) % ringN;
        const ds = Math.max(0.5, stepM);
        const maxD = ds * maxGrade;
        if (ys[i] < ys[next] - maxD) ys[i] = ys[next] - maxD;
        ys[i] = Math.max(ys[i], baseFloors[i]);
      }
      ys[ringN] = ys[0];
    } else {
      for (let i = 1; i < ys.length - 1; i++) {
        const avg = ys[i - 1] * 0.25 + ys[i] * 0.5 + ys[i + 1] * 0.25;
        ys[i] = Math.max(avg, baseFloors[i]);
      }
      // 雙向坡度限制：僅向上抬高凹谷（以高點平滑牽引低點），絕不把路面壓進山體底下
      for (let i = 1; i < ys.length; i++) {
        const ds = Math.max(0.5, resampled[i].s - resampled[i - 1].s);
        const maxD = ds * maxGrade;
        if (ys[i] < ys[i - 1] - maxD) ys[i] = ys[i - 1] - maxD;
        ys[i] = Math.max(ys[i], baseFloors[i]);
      }
      for (let i = ys.length - 2; i >= 0; i--) {
        const ds = Math.max(0.5, resampled[i + 1].s - resampled[i].s);
        const maxD = ds * maxGrade;
        if (ys[i] < ys[i + 1] - maxD) ys[i] = ys[i + 1] - maxD;
        ys[i] = Math.max(ys[i], baseFloors[i]);
      }
    }
  }

  const points = resampled.map((p, i) => {
    const ground = opts.baseHeight(p.x, p.z);
    // 僅在明確指定 minY（跨海高架段）或跨越海平面水域時標記為橋樑段，山路一律用路堤填方貼合山坡
    const elevated = p.minY !== undefined || ground < -0.5;
    return { x: p.x, y: ys[i], z: p.z, s: p.s, elevated };
  });

  const segments: RoadSegment[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const ux = dx / len;
    const uz = dz / len;
    // 在 (x=東, z=南, y=上) 右手座標系中，行進 (ux,uz) 的右側法線為 (-uz, ux)
    const nx = -uz;
    const nz = ux;
    minX = Math.min(minX, a.x, b.x);
    maxX = Math.max(maxX, a.x, b.x);
    minZ = Math.min(minZ, a.z, b.z);
    maxZ = Math.max(maxZ, a.z, b.z);
    segments.push({
      ax: a.x,
      ay: a.y,
      az: a.z,
      bx: b.x,
      by: b.y,
      bz: b.z,
      ux,
      uz,
      nx,
      nz,
      len,
      s0: a.s,
      s1: b.s,
      elevated: a.elevated && b.elevated
    });
  }

  // 覆蓋完整公路切坡/填方過渡區（140m），杜絕空間雜湊查詢在 47m 處突然截斷形成 V 字懸崖或三角撕裂面
  const pad = halfWidth + shoulderWidth + 140;
  const bounds = {
    minX: minX - pad,
    maxX: maxX + pad,
    minZ: minZ - pad,
    maxZ: maxZ + pad
  };

  // 建立 64m 空間雜湊表，讓高頻 120Hz 查詢與地形網格整平接近 O(1)
  const cellSize = 64;
  const grid = new Map<string, number[]>();
  const key = (cx: number, cz: number) => `${cx},${cz}`;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const x0 = Math.floor((Math.min(seg.ax, seg.bx) - pad) / cellSize);
    const x1 = Math.floor((Math.max(seg.ax, seg.bx) + pad) / cellSize);
    const z0 = Math.floor((Math.min(seg.az, seg.bz) - pad) / cellSize);
    const z1 = Math.floor((Math.max(seg.az, seg.bz) + pad) / cellSize);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = key(cx, cz);
        let list = grid.get(k);
        if (!list) {
          list = [];
          grid.set(k, list);
        }
        list.push(i);
      }
    }
  }

  function queryNearest(x: number, z: number, maxDist = 48): RoadSample | null {
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) {
      return null;
    }
    const list = grid.get(key(Math.floor(x / cellSize), Math.floor(z / cellSize)));
    if (!list) return null;

    let bestD2 = maxDist * maxDist;
    let best: RoadSample | null = null;
    for (let i = 0; i < list.length; i++) {
      const seg = segments[list[i]];
      const px = x - seg.ax;
      const pz = z - seg.az;
      const proj = clamp(px * seg.ux + pz * seg.uz, 0, seg.len);
      const cx = seg.ax + seg.ux * proj;
      const cz = seg.az + seg.uz * proj;
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        const t = proj / seg.len;
        const lateral = px * seg.nx + pz * seg.nz;
        best = {
          dist: Math.sqrt(d2),
          deckY: lerp(seg.ay, seg.by, t),
          lateral,
          ux: seg.ux,
          uz: seg.uz,
          nx: seg.nx,
          nz: seg.nz,
          slope: (seg.by - seg.ay) / seg.len,
          elevated: seg.elevated,
          s: lerp(seg.s0, seg.s1, t)
        };
      }
    }
    return best;
  }

  function pointAt(s: number) {
    const cs = closed && accS > 0 ? ((s % accS) + accS) % accS : clamp(s, 0, accS);
    let idx = 0;
    while (idx < segments.length - 1 && segments[idx].s1 < cs) idx++;
    const seg = segments[idx];
    const t = clamp((cs - seg.s0) / Math.max(1e-4, seg.len), 0, 1);
    return {
      x: lerp(seg.ax, seg.bx, t),
      y: lerp(seg.ay, seg.by, t),
      z: lerp(seg.az, seg.bz, t),
      heading: Math.atan2(seg.ux, -seg.uz),
      elevated: seg.elevated
    };
  }

  return {
    id: opts.id,
    name: opts.name,
    closed,
    halfWidth,
    shoulderWidth,
    segments,
    points,
    totalLength: accS,
    bounds,
    queryNearest,
    pointAt
  };
}
