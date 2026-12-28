// 最終地形高程 = 原始地形 + 完整機場圍界（跑道/滑行道/5大停機坪）整平 + 公路走廊切坡/填方
import { lerp, smoothstep } from '../core/math.ts';
import type { LocationDef } from './locations/defs.ts';
import type { RoadPath } from './roadPath.ts';
import { carveRiversHeight, isPointInRivers, type RiverPath } from './riverPath.ts';
import { worldToRunwayLocal } from './exclusion.ts';

export class Heightfield {
  readonly def: LocationDef;
  readonly road: RoadPath | null;
  readonly rivers: ReadonlyArray<RiverPath>;

  constructor(def: LocationDef, road: RoadPath | null, rivers: ReadonlyArray<RiverPath> = []) {
    this.def = def;
    this.road = road;
    this.rivers = rivers;
  }

  sample(x: number, z: number): number {
    let h = this.def.rawHeight(x, z);

    // 0. 河流河床與兩岸護坡平滑下切（在機場圍界與跨河橋下保留真實深水河槽）
    if (this.rivers.length > 0) {
      h = carveRiversHeight(x, z, h, this.rivers);
    }

    // 1. 完整機場圍界（跑道 + 北側草坪安全帶 -195m + 南側平行滑行道與 5 大停機坪 +605m）平滑整平
    const rw = this.def.runway;
    if (rw) {
      const { along, across } = worldToRunwayLocal(x, z, rw);
      const padAlong = rw.length * 0.5 + 325;
      const dAlong = Math.max(0, Math.abs(along) - padAlong);
      const dAcross = across < -195 ? -195 - across : across > 605 ? across - 605 : 0;
      const d = Math.hypot(dAlong, dAcross);
      const blend = 1 - smoothstep(0, 180, d);
      if (blend > 0) {
        h = lerp(h, rw.elevation - 0.06, blend);
      }
    }

    // 2. 公路走廊切坡/填方（放寬過渡帶至 114m，使用 Smoothstep C1 連續過渡；跨河段保留河床不填平）
    if (this.road && !isPointInRivers(x, z, this.rivers, 6)) {
      const hit = this.road.queryNearest(x, z, this.road.halfWidth + 128);
      if (hit && !hit.elevated) {
        const inner = this.road.halfWidth + this.road.shoulderWidth + 1.4;
        const outer = inner + 114;
        const blend = 1 - smoothstep(inner, outer, hit.dist);
        if (blend > 0) {
          const targetY = hit.deckY - 0.42;
          h = lerp(h, targetY, blend);
        }
      }
    }

    return h;
  }

  /** 以中心差分計算地形表面單位法線 */
  normal(x: number, z: number, eps = 3): { nx: number; ny: number; nz: number } {
    const hl = this.sample(x - eps, z);
    const hr = this.sample(x + eps, z);
    const hd = this.sample(x, z - eps);
    const hu = this.sample(x, z + eps);
    const dx = (hr - hl) / (2 * eps);
    const dz = (hu - hd) / (2 * eps);
    const len = Math.hypot(-dx, 1, -dz) || 1;
    return { nx: -dx / len, ny: 1 / len, nz: -dz / len };
  }
}
