// World 協調器：統一載入場景（地形、道路、海面、大氣、植被、地標），並支援無洩漏切換
import * as THREE from 'three';
import { LOCATIONS, type LocationDef, type LocationId } from './locations/defs.ts';
import { buildRoadPath, type RoadPath } from './roadPath.ts';
import { Heightfield } from './heightfield.ts';
import { WorldSurface } from './WorldSurface.ts';
import { TerrainSystem } from './Terrain.ts';
import { RoadSystem } from './Roads.ts';
import { VegetationSystem } from './Vegetation.ts';
import { OceanSystem } from './Ocean.ts';
import { AtmosphereSystem } from './Atmosphere.ts';
import { buildLandmarks, type LandmarkHandle } from './locations/props.ts';
import { ATMOSPHERES, type AtmosphereId } from './presets.ts';
import type { EngineRenderer } from '../engine/Renderer.ts';

export class World {
  readonly root = new THREE.Group();
  readonly renderer: EngineRenderer;
  readonly atmosphere: AtmosphereSystem;

  def!: LocationDef;
  road: RoadPath | null = null;
  heightfield!: Heightfield;
  surface!: WorldSurface;

  private terrain: TerrainSystem | null = null;
  private roadSys: RoadSystem | null = null;
  private flora: VegetationSystem | null = null;
  private ocean: OceanSystem | null = null;
  private landmarks: LandmarkHandle | null = null;

  constructor(renderer: EngineRenderer) {
    this.renderer = renderer;
    this.root.name = 'SkyboundWorldRoot';
    this.atmosphere = new AtmosphereSystem(ATMOSPHERES.taimali_sunrise, renderer.spec.shadowMapSize);
    renderer.scene.add(this.atmosphere.group);
    renderer.scene.add(this.root);
  }

  load(locationId: LocationId, atmosphereId?: AtmosphereId): {
    spawnX: number;
    spawnY: number;
    spawnZ: number;
    heading: number;
  } {
    this.clearLocation();

    const def = LOCATIONS[locationId];
    this.def = def;

    const road = def.road
      ? buildRoadPath({
          id: def.road.id,
          name: def.road.name,
          waypoints: def.road.waypoints,
          width: def.road.width,
          shoulder: def.road.shoulder,
          maxGrade: def.road.maxGrade,
          deckOffset: def.road.deckOffset,
          baseHeight: def.rawHeight
        })
      : null;
    this.road = road;

    const hf = new Heightfield(def, road);
    this.heightfield = hf;
    const surf = new WorldSurface(def, hf, road);
    this.surface = surf;

    // 計算出生點
    let spawnX = 0;
    let spawnZ = 0;
    let heading = 0;
    if (def.runway) {
      spawnX = def.runway.centerX - Math.sin(def.runway.heading) * (def.runway.length * 0.43);
      spawnZ = def.runway.centerZ + Math.cos(def.runway.heading) * (def.runway.length * 0.43);
      heading = def.runway.heading;
    } else if (road) {
      const sp = road.pointAt(road.totalLength * (def.road?.spawnFraction ?? 0.4));
      spawnX = sp.x;
      spawnZ = sp.z;
      heading = sp.heading;
    }
    const spawnY = surf.sample(spawnX, spawnZ).y;

    // 1. 地形
    const alpineBase = def.id === 'wuling' ? 3050 : def.id === 'songshan' ? -10 : 10;
    this.terrain = new TerrainSystem(hf, this.renderer.spec, alpineBase, def.oceanLevel ?? -999);
    this.terrain.primeAround(spawnX, spawnZ);
    this.root.add(this.terrain.group);

    // 2. 公路網格
    if (road) {
      this.roadSys = new RoadSystem(road, hf);
      this.root.add(this.roadSys.group);
    }

    // 3. 海面／水域
    if (def.oceanLevel !== undefined) {
      this.ocean = new OceanSystem(def.oceanLevel, def.worldExtent);
      this.root.add(this.ocean.mesh);
    }

    // 4. 風格化植被
    this.flora = new VegetationSystem(surf, this.renderer.spec, spawnX, spawnZ);
    this.root.add(this.flora.group);

    // 5. 地標
    this.landmarks = buildLandmarks(def, road, hf);
    this.root.add(this.landmarks.group);

    // 6. 光影預設
    this.applyAtmosphere(atmosphereId ?? def.defaultAtmosphere);

    return { spawnX, spawnY, spawnZ, heading };
  }

  applyAtmosphere(id: AtmosphereId): void {
    const preset = ATMOSPHERES[id];
    this.atmosphere.applyPreset(preset, this.renderer.scene, this.renderer.pmrem, this.def.cloudSeaY);
    this.renderer.setExposure(preset.exposure);
    this.renderer.setBloom(preset.bloomStrength, preset.bloomThreshold);
    this.roadSys?.setWetness(preset.wetness);
    this.ocean?.setStyle(preset.oceanWaterColor, preset.oceanSunColor);
    this.landmarks?.setLanternGlow(preset.lanternGlow);
  }

  onQualityChanged(): void {
    if (!this.terrain) return;
    this.terrain.setQuality(this.renderer.spec);
  }

  update(focusX: number, focusY: number, focusZ: number, agl: number, dt: number): void {
    const preset = this.atmosphere.getPreset();
    this.atmosphere.update(focusX, focusY, focusZ, dt);
    this.terrain?.update(focusX, focusZ, agl, this.atmosphere.sunDir, preset.wetness, preset.ambientLift);
    this.ocean?.update(dt);
  }

  private clearLocation(): void {
    if (this.terrain) {
      this.root.remove(this.terrain.group);
      this.terrain.dispose();
      this.terrain = null;
    }
    if (this.roadSys) {
      this.root.remove(this.roadSys.group);
      this.roadSys.dispose();
      this.roadSys = null;
    }
    if (this.flora) {
      this.root.remove(this.flora.group);
      this.flora.dispose();
      this.flora = null;
    }
    if (this.ocean) {
      this.root.remove(this.ocean.mesh);
      this.ocean.dispose();
      this.ocean = null;
    }
    if (this.landmarks) {
      this.root.remove(this.landmarks.group);
      this.landmarks.dispose();
      this.landmarks = null;
    }
  }

  dispose(): void {
    this.clearLocation();
    this.atmosphere.dispose();
  }
}
