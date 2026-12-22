// 最終地形高程 = 原始地形 + 跑道整平 + 公路走廊切坡/填方（與路面同源計算，徹底杜絕縫隙）
import { lerp, smoothstep } from '../core/math.ts';
import type { LocationDef } from './locations/defs.ts';
import type { RoadPath } from './roadPath.ts';

export class Heightfield {
  readonly def: LocationDef;
  readonly road: RoadPath | null;

  constructor(def: LocationDef, road: RoadPath | null) {
    this.def = def;
    this.road = road;
  }

  sample(x: number, z: number): number {
    let h = this.def.rawHeight(x, z);

    // 1. 跑道與停機坪區域平滑整平
    const rw = this.def.runway;
    if (rw) {
      const dx = x - rw.centerX;
      const dz = z - rw.centerZ;
      const c = Math.cos(-rw.heading);
      const s = Math.sin(-rw.heading);
      // localZ 沿跑道長度（heading 朝 -Z 時），localX 沿跑道寬度
      const along = dx * Math.sin(rw.heading) - dz * Math.cos(rw.heading);
      const across = dx * c - dz * s;
      // 兼顧航廈停機坪區域（跑道南側拓寬整平）
      const padAlong = rw.length * 0.5 + 320;
      const padAcross = rw.width * 0.5 + 240;
      const dAlong = Math.max(0, Math.abs(along) - padAlong);
      const dAcross = Math.max(0, Math.abs(across) - padAcross);
      const d = Math.hypot(dAlong, dAcross);
      const blend = 1 - smoothstep(0, 260, d);
      if (blend > 0) {
        h = lerp(h, rw.elevation - 0.08, blend);
      }
    }

    // 2. 公路走廊切坡/填方（放寬過渡帶至 110m，使用 Smoothstep C1 連續過渡，形成開闊高山草坡）
    if (this.road) {
      const hit = this.road.queryNearest(x, z, this.road.halfWidth + 128);
      if (hit && !hit.elevated) {
        const inner = this.road.halfWidth + this.road.shoulderWidth + 1.4;
        const outer = inner + 114;
        const blend = 1 - smoothstep(inner, outer, hit.dist);
        if (blend > 0) {
          // 走廊內壓到 deckY - 0.42 m，杜絕地形穿破柏油路面或任何縫隙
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
