// 機場跑道、滑行道、停機坪、起降航道淨空走廊、公路與城市建築空間排除守衛（純函式，可單元測試）
import type { LocationDef, RunwayDef } from './locations/defs.ts';
import type { RoadPath } from './roadPath.ts';
import { isPointInRivers, type RiverPath } from './riverPath.ts';

export interface RunwayLocalCoords {
  /** 沿跑道主起飛方向有號距離（m，中心為 0，朝起飛端為正） */
  along: number;
  /** 垂直跑道有號橫向距離（m，中心為 0，松山朝南側航廈/停機坪為正） */
  across: number;
}

/** 將世界座標 (x, z) 轉換為跑道局部正交座標 (along, across) */
export function worldToRunwayLocal(x: number, z: number, rw: RunwayDef): RunwayLocalCoords {
  const dx = x - rw.centerX;
  const dz = z - rw.centerZ;
  const sh = Math.sin(rw.heading);
  const ch = Math.cos(rw.heading);
  return {
    along: dx * sh - dz * ch,
    across: dx * ch + dz * sh
  };
}

/** 將 RCSS.json 中的跑道相對座標 [px, pz] (px=across, pz=-along) 轉回世界座標 (x, z) */
export function runwayFrameToWorld(px: number, pz: number, rw: RunwayDef): { x: number; z: number } {
  const sh = Math.sin(rw.heading);
  const ch = Math.cos(rw.heading);
  return {
    x: rw.centerX + px * ch - pz * sh,
    z: rw.centerZ + px * sh + pz * ch
  };
}

/** 是否位於跑道鋪面與安全道肩內 */
export function isOnRunwayStrip(x: number, z: number, rw: RunwayDef, extraAlong = 45, extraAcross = 22): boolean {
  const { along, across } = worldToRunwayLocal(x, z, rw);
  return Math.abs(along) <= rw.length * 0.5 + extraAlong && Math.abs(across) <= rw.width * 0.5 + extraAcross;
}

/**
 * 是否位於完整機場圍界（含跑道、北側草坪安全帶、南側全區平行滑行道、5 大停機坪與航廈區）：
 * RCSS.json 實測南側停機坪延伸至 across ≈ +573m，故南側保護至 +615m、北側保護至 -195m。
 */
export function isInsideAirfieldPerimeter(x: number, z: number, rw: RunwayDef, margin = 0): boolean {
  const { along, across } = worldToRunwayLocal(x, z, rw);
  const halfLen = rw.length * 0.5 + 325 + margin;
  return Math.abs(along) <= halfLen && across >= -195 - margin && across <= 615 + margin;
}

/**
 * 是否位於跑道兩端起降進近淨空走廊（杜絕跑道盡頭長出大樹或高樓阻擋起飛爬升與降落進近）
 */
export function isInsideRunwayClearway(x: number, z: number, rw: RunwayDef): boolean {
  const { along, across } = worldToRunwayLocal(x, z, rw);
  return Math.abs(along) <= rw.length * 0.5 + 1350 && Math.abs(across) <= 145;
}

/** 2D 空間矩形雜湊遮罩：供 3D 城市建築、城市街道、滑行道註冊禁種樹區域 */
export class SpatialExclusionMask {
  private readonly cellSize: number;
  private readonly cells = new Map<string, Array<[number, number, number, number]>>();

  constructor(cellSize = 80) {
    this.cellSize = cellSize;
  }

  addRect(minX: number, minZ: number, maxX: number, maxZ: number): void {
    const rect: [number, number, number, number] = [minX, minZ, maxX, maxZ];
    const cx0 = Math.floor(minX / this.cellSize);
    const cx1 = Math.floor(maxX / this.cellSize);
    const cz0 = Math.floor(minZ / this.cellSize);
    const cz1 = Math.floor(maxZ / this.cellSize);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = `${cx},${cz}`;
        let bucket = this.cells.get(key);
        if (!bucket) {
          bucket = [];
          this.cells.set(key, bucket);
        }
        bucket.push(rect);
      }
    }
  }

  isBlocked(x: number, z: number, pad = 0): boolean {
    const cx0 = Math.floor((x - pad) / this.cellSize);
    const cx1 = Math.floor((x + pad) / this.cellSize);
    const cz0 = Math.floor((z - pad) / this.cellSize);
    const cz1 = Math.floor((z + pad) / this.cellSize);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const bucket = this.cells.get(`${cx},${cz}`);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const r = bucket[i];
          if (x + pad >= r[0] && x - pad <= r[2] && z + pad >= r[1] && z - pad <= r[3]) {
            return true;
          }
        }
      }
    }
    return false;
  }

  clear(): void {
    this.cells.clear();
  }
}

/**
 * 統一判定某世界座標 (x, z) 是否絕對禁止生成任何樹木或灌木：
 * 涵蓋跑道、滑行道、停機坪、跑道兩端 1350m 起降淨空區、所有公路與護欄外側緩衝帶、城市建成區遮罩。
 */
export function isFloraExcluded(
  x: number,
  z: number,
  def: LocationDef,
  road: RoadPath | null,
  extraMask?: SpatialExclusionMask | null,
  rivers?: ReadonlyArray<RiverPath>
): boolean {
  // 1. 機場全區圍界與兩端 1350m 起降淨空走廊鐵壁保護
  if (def.runway) {
    if (isInsideAirfieldPerimeter(x, z, def.runway, 24)) return true;
    if (isInsideRunwayClearway(x, z, def.runway)) return true;
  }

  // 2. 台北都會區盆地核心建成區（由 9.7 萬棟真實 3D 建築與街道覆蓋，僅河濱公園與郊山坡地自然長樹）
  if (def.id === 'songshan') {
    // 敦化北路至信義計畫區、松山、中山、大安密集街區不隨機撒野樹，避免樹木穿入 3D 大樓或馬路
    if (x > -5200 && x < 4200 && z > 580 && z < 4550) return true;
    if (x > -4800 && x < 2800 && z > -550 && z <= 580) return true;
  }

  // 3. 公路路面、路肩與護欄外側 6.5m 絕對淨空
  if (road) {
    const clearance = road.halfWidth + road.shoulderWidth + 6.5;
    const hit = road.queryNearest(x, z, clearance + 4);
    if (hit && Math.abs(hit.lateral) <= clearance) return true;
  }

  // 4. 河流與溪流水域淨空（確保水面與護堤內 100% 零樹木）
  if (rivers && rivers.length > 0 && isPointInRivers(x, z, rivers, 12)) return true;

  // 5. 動態註冊的建築／滑行道／地標廣場遮罩
  if (extraMask && extraMask.isBlocked(x, z, 2.5)) return true;

  return false;
}
