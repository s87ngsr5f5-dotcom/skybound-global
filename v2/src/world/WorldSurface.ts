// 統一地表查詢介面：任何載具輪胎、起落架、鏡頭防穿模與建築落地都只呼叫此介面
import { Heightfield } from './heightfield.ts';
import type { LocationDef } from './locations/defs.ts';
import type { RoadPath } from './roadPath.ts';

export type SurfaceKind = 'asphalt' | 'runway' | 'bridge' | 'grass' | 'rock' | 'sand' | 'water';

export interface SurfaceSample {
  y: number;
  onRoad: boolean;
  onRunway: boolean;
  surface: SurfaceKind;
  grip: number;
  roadName: string;
  lateral: number; // 距離路面中線的有號橫向距離
  halfWidth: number;
  ux: number;
  uz: number;
}

export class WorldSurface {
  readonly def: LocationDef;
  readonly heightfield: Heightfield;
  readonly road: RoadPath | null;

  constructor(def: LocationDef, heightfield: Heightfield, road: RoadPath | null) {
    this.def = def;
    this.heightfield = heightfield;
    this.road = road;
  }

  sample(x: number, z: number, wetness = 0): SurfaceSample {
    const terrainY = this.heightfield.sample(x, z);
    const wetPenalty = 1 - wetness * 0.18;

    // 1. 跑道與滑行道檢測
    const rw = this.def.runway;
    if (rw) {
      const along = (x - rw.centerX) * Math.sin(rw.heading) - (z - rw.centerZ) * Math.cos(rw.heading);
      const across = (x - rw.centerX) * Math.cos(rw.heading) + (z - rw.centerZ) * Math.sin(rw.heading);
      if (Math.abs(along) <= rw.length * 0.5 + 35 && Math.abs(across) <= rw.width * 0.5 + 18) {
        return {
          y: rw.elevation,
          onRoad: true,
          onRunway: true,
          surface: 'runway',
          grip: 1.0 * wetPenalty,
          roadName: `松山機場 ${rw.label}`,
          lateral: across,
          halfWidth: rw.width * 0.5,
          ux: Math.sin(rw.heading),
          uz: -Math.cos(rw.heading)
        };
      }
      // 機場平坦區域不掉入河道
      if (Math.abs(along) <= rw.length * 0.5 + 260 && Math.abs(across) <= rw.width * 0.5 + 210) {
        return {
          y: Math.max(terrainY, rw.elevation - 0.04),
          onRoad: false,
          onRunway: false,
          surface: 'asphalt',
          grip: 0.92 * wetPenalty,
          roadName: '松山機場機坪',
          lateral: across,
          halfWidth: rw.width * 0.5,
          ux: Math.sin(rw.heading),
          uz: -Math.cos(rw.heading)
        };
      }
    }

    // 2. 公路網格檢測（精確使用 roadPath 的 deckY，保證輪胎永不沉地）
    if (this.road) {
      const hit = this.road.queryNearest(x, z, this.road.halfWidth + this.road.shoulderWidth + 0.5);
      if (hit && Math.abs(hit.lateral) <= this.road.halfWidth + this.road.shoulderWidth * 0.72) {
        const y = Math.max(terrainY, hit.deckY);
        return {
          y,
          onRoad: true,
          onRunway: false,
          surface: hit.elevated ? 'bridge' : 'asphalt',
          grip: (hit.elevated ? 1.02 : 1.0) * wetPenalty,
          roadName: this.road.name,
          lateral: hit.lateral,
          halfWidth: this.road.halfWidth,
          ux: hit.ux,
          uz: hit.uz
        };
      }
    }

    // 3. 海面與自然地形分類
    const ocean = this.def.oceanLevel;
    if (ocean !== undefined && terrainY < ocean) {
      return {
        y: ocean,
        onRoad: false,
        onRunway: false,
        surface: 'water',
        grip: 0.25,
        roadName: '台灣海域',
        lateral: 0,
        halfWidth: 0,
        ux: 0,
        uz: -1
      };
    }

    const n = this.heightfield.normal(x, z);
    const slope = 1 - n.ny;
    let surface: SurfaceKind = 'grass';
    let grip = 0.78;
    if (slope > 0.28) {
      surface = 'rock';
      grip = 0.65;
    } else if (ocean !== undefined && terrainY < ocean + 5.5) {
      surface = 'sand';
      grip = 0.62;
    }
    return {
      y: terrainY,
      onRoad: false,
      onRunway: false,
      surface,
      grip: grip * wetPenalty,
      roadName: this.def.name,
      lateral: 0,
      halfWidth: 0,
      ux: 0,
      uz: -1
    };
  }
}
