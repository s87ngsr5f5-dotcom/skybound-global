// 統一地表查詢介面：任何載具輪胎、起落架、鏡頭防穿模、植被排除與建築落地都只呼叫此介面
import { Heightfield } from './heightfield.ts';
import type { LocationDef } from './locations/defs.ts';
import type { RoadPath } from './roadPath.ts';
import { isInsideAirfieldPerimeter, isOnRunwayStrip, worldToRunwayLocal } from './exclusion.ts';

export type SurfaceKind = 'asphalt' | 'runway' | 'bridge' | 'grass' | 'rock' | 'sand' | 'water';

export interface SurfaceSample {
  y: number;
  onRoad: boolean;
  onRunway: boolean;
  hasGuardrail?: boolean;
  surface: SurfaceKind;
  grip: number;
  roadName: string;
  lateral: number;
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

    // 1. 跑道、平行滑行道與全區停機坪檢測
    const rw = this.def.runway;
    if (rw) {
      const { across } = worldToRunwayLocal(x, z, rw);
      if (isOnRunwayStrip(x, z, rw, 45, 22)) {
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
      if (isInsideAirfieldPerimeter(x, z, rw)) {
        return {
          y: Math.max(terrainY, rw.elevation - 0.02),
          onRoad: true,
          onRunway: true,
          surface: 'asphalt',
          grip: 0.94 * wetPenalty,
          roadName: '松山機場機坪與滑行道',
          lateral: across,
          halfWidth: rw.width * 0.5,
          ux: Math.sin(rw.heading),
          uz: -Math.cos(rw.heading)
        };
      }
    }

    // 2. 公路網格檢測（精確使用 roadPath 的 deckY，並在護欄走廊內持續回傳 lateral 以確保高速絕不衝出護欄）
    let nearRoadHit: ReturnType<RoadPath['queryNearest']> = null;
    if (this.road) {
      nearRoadHit = this.road.queryNearest(x, z, this.road.halfWidth + 16);
      if (nearRoadHit && Math.abs(nearRoadHit.lateral) <= this.road.halfWidth + this.road.shoulderWidth * 0.72) {
        const y = Math.max(terrainY, nearRoadHit.deckY);
        const isUrban = this.road.halfWidth >= 7.5 && !nearRoadHit.elevated;
        return {
          y,
          onRoad: true,
          onRunway: false,
          hasGuardrail: !isUrban,
          surface: nearRoadHit.elevated ? 'bridge' : 'asphalt',
          grip: (nearRoadHit.elevated ? 1.02 : 1.0) * wetPenalty,
          roadName: this.road.name,
          lateral: nearRoadHit.lateral,
          halfWidth: this.road.halfWidth,
          ux: nearRoadHit.ux,
          uz: nearRoadHit.uz
        };
      }
    }

    const corridorGuardrail = Boolean(
      this.road && nearRoadHit && (this.road.halfWidth < 7.5 || nearRoadHit.elevated)
    );

    // 3. 海面與自然地形分類
    const ocean = this.def.oceanLevel;
    if (ocean !== undefined && terrainY < ocean) {
      return {
        y: ocean,
        onRoad: false,
        onRunway: false,
        hasGuardrail: corridorGuardrail,
        surface: 'water',
        grip: 0.25,
        roadName: '台灣水域',
        lateral: nearRoadHit ? nearRoadHit.lateral : 0,
        halfWidth: this.road && nearRoadHit ? this.road.halfWidth : 0,
        ux: nearRoadHit ? nearRoadHit.ux : 0,
        uz: nearRoadHit ? nearRoadHit.uz : -1
      };
    }

    const n = this.heightfield.normal(x, z);
    const slope = 1 - n.ny;
    let surface: SurfaceKind = 'grass';
    let grip = 0.78;
    if (slope > 0.28) {
      surface = 'rock';
      grip = 0.65;
    } else if (ocean !== undefined && terrainY < ocean + 3.2 && this.def.id !== 'songshan') {
      surface = 'sand';
      grip = 0.62;
    }
    return {
      y: terrainY,
      onRoad: false,
      onRunway: false,
      hasGuardrail: corridorGuardrail,
      surface,
      grip: grip * wetPenalty,
      roadName: this.def.name,
      lateral: nearRoadHit ? nearRoadHit.lateral : 0,
      halfWidth: this.road && nearRoadHit ? this.road.halfWidth : 0,
      ux: nearRoadHit ? nearRoadHit.ux : 0,
      uz: nearRoadHit ? nearRoadHit.uz : -1
    };
  }
}
