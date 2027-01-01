// World 協調器：統一載入場景（地形、道路、海面、大氣、寫實多簇植被、真實大台北 3D 城市、地標），支援無洩漏切換
import * as THREE from 'three';
import { LOCATIONS, type LocationDef, type LocationId } from './locations/defs.ts';
import { buildRoadPath, type RoadPath } from './roadPath.ts';
import { Heightfield } from './heightfield.ts';
import { WorldSurface } from './WorldSurface.ts';
import { TerrainSystem } from './Terrain.ts';
import { RoadSystem } from './Roads.ts';
import { RoadFurnitureSystem } from './RoadFurniture.ts';
import { VegetationSystem } from './Vegetation.ts';
import { OceanSystem } from './Ocean.ts';
import { buildRiversForLocation, type RiverPath } from './riverPath.ts';
import { RiverSystem } from './Rivers.ts';
import { HorizonEventsSystem } from './HorizonEvents.ts';
import { AtmosphereSystem } from './Atmosphere.ts';
import { TaipeiCitySystem } from './TaipeiCity.ts';
import { buildLandmarks, type LandmarkHandle } from './locations/props.ts';
import { ATMOSPHERES, type AtmosphereId } from './presets.ts';
import type { EngineRenderer } from '../engine/Renderer.ts';

export class World {
  readonly root = new THREE.Group();
  readonly renderer: EngineRenderer;
  readonly atmosphere: AtmosphereSystem;

  def!: LocationDef;
  road: RoadPath | null = null;
  rivers: RiverPath[] = [];
  horizon: HorizonEventsSystem | null = null;
  heightfield!: Heightfield;
  surface!: WorldSurface;

  private terrain: TerrainSystem | null = null;
  private roadSys: RoadSystem | null = null;
  private roadFurniture: RoadFurnitureSystem | null = null;
  private taipeiCity: TaipeiCitySystem | null = null;
  private flora: VegetationSystem | null = null;
  private ocean: OceanSystem | null = null;
  private riverSys: RiverSystem | null = null;
  private landmarks: LandmarkHandle | null = null;
  private lastFocusX = 0;
  private lastFocusZ = 0;

  constructor(renderer: EngineRenderer) {
    this.renderer = renderer;
    this.root.name = 'SkyboundWorldRoot';
    this.atmosphere = new AtmosphereSystem(ATMOSPHERES.taimali_sunrise, renderer.spec.shadowMapSize);
    renderer.scene.add(this.atmosphere.group);
    renderer.scene.add(this.root);
  }

  load(
    locationId: LocationId,
    atmosphereId?: AtmosphereId,
    spawnTarget: 'default' | 'road' = 'default'
  ): {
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
          closed: def.road.closed,
          waypoints: def.road.waypoints,
          width: def.road.width,
          shoulder: def.road.shoulder,
          maxGrade: def.road.maxGrade,
          deckOffset: def.road.deckOffset,
          baseHeight: def.rawHeight
        })
      : null;
    this.road = road;

    const rivers = buildRiversForLocation(def.rivers, def.rawHeight, def.oceanLevel);
    this.rivers = rivers;

    const hf = new Heightfield(def, road, rivers);
    this.heightfield = hf;
    const surf = new WorldSurface(def, hf, road);
    this.surface = surf;

    // 計算出生點（飛行優先跑道 10 頭；駕駛優先公路出生點）
    let spawnX = 0;
    let spawnZ = 0;
    let heading = 0;
    if (spawnTarget === 'road' && road) {
      const sp = road.pointAt(road.totalLength * (def.road?.spawnFraction ?? 0.4));
      spawnX = sp.x;
      spawnZ = sp.z;
      heading = sp.heading;
    } else if (def.runway) {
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
    this.lastFocusX = spawnX;
    this.lastFocusZ = spawnZ;

    // 1. 雙層微法線地形
    const alpineBase = def.id === 'wuling' ? 3050 : def.id === 'songshan' ? -10 : 10;
    this.terrain = new TerrainSystem(hf, this.renderer.spec, alpineBase, def.oceanLevel ?? -999);
    this.terrain.primeAround(spawnX, spawnZ);
    this.root.add(this.terrain.group);

    // 2. 主幹公路網格、完整台灣道路設施（標線/十字路口紅綠燈/明隧道/里程盾/測速預告牌）與地平線玩法
    if (road) {
      this.roadSys = new RoadSystem(road, hf);
      this.root.add(this.roadSys.group);
      this.horizon = new HorizonEventsSystem(road, def.name);
      this.root.add(this.horizon.group);
      this.roadFurniture = new RoadFurnitureSystem(def.id, road, this.horizon.traps);
      this.root.add(this.roadFurniture.group);
    }

    // 3. 海面／河流與溪流水域
    if (def.oceanLevel !== undefined) {
      this.ocean = new OceanSystem(def.oceanLevel, def.worldExtent);
      this.root.add(this.ocean.mesh);
    }
    if (rivers.length > 0) {
      this.riverSys = new RiverSystem(rivers);
      this.root.add(this.riverSys.group);
    }

    // 4. 真實大台北 3D 立體城市（97,340 棟 OSM 建築 + RCSS 37 條真實滑行道與 5 大停機坪 + 15 座地標 + 車流）
    if (def.id === 'songshan' && def.runway) {
      this.taipeiCity = new TaipeiCitySystem(
        hf,
        def.runway,
        road,
        this.renderer.spec.tileRadius,
        spawnX,
        spawnZ
      );
      this.root.add(this.taipeiCity.group);
    }

    // 5. 寫實多簇立體植被（內建五重跑道／道路／城市淨空鐵壁）
    this.flora = new VegetationSystem(
      surf,
      this.renderer.spec,
      spawnX,
      spawnZ,
      this.taipeiCity ? this.taipeiCity.mask : null
    );
    this.root.add(this.flora.group);

    // 6. 場景精修建築與地標
    this.landmarks = buildLandmarks(def, road, hf);
    this.root.add(this.landmarks.group);

    // 7. 光影預設
    this.applyAtmosphere(atmosphereId ?? def.defaultAtmosphere);

    return { spawnX, spawnY, spawnZ, heading };
  }

  applyAtmosphere(id: AtmosphereId): void {
    const preset = ATMOSPHERES[id];
    this.atmosphere.applyPreset(preset, this.renderer.scene, this.renderer.pmrem, this.def.cloudSeaY);
    this.renderer.setExposure(preset.exposure);
    this.renderer.setBloom(preset.bloomStrength, preset.bloomThreshold);
    this.roadSys?.setWetness(preset.wetness);
    this.roadFurniture?.setNightGlow(preset.lanternGlow);
    this.ocean?.setStyle(preset.oceanWaterColor, preset.oceanSunColor);
    this.riverSys?.setStyle(preset.oceanWaterColor, preset.oceanSunColor, preset.lanternGlow);
    this.landmarks?.setLanternGlow(preset.lanternGlow);
    this.taipeiCity?.setNightGlow(preset.lanternGlow);
  }

  onQualityChanged(): void {
    if (!this.terrain) return;
    this.terrain.setQuality(this.renderer.spec);
    this.taipeiCity?.setQualityRadius(this.renderer.spec.tileRadius);
    this.flora?.setQuality(this.renderer.spec, this.lastFocusX, this.lastFocusZ);
  }

  update(focusX: number, focusY: number, focusZ: number, agl: number, dt: number): void {
    this.lastFocusX = focusX;
    this.lastFocusZ = focusZ;
    const preset = this.atmosphere.getPreset();
    this.atmosphere.update(focusX, focusY, focusZ, dt);
    this.terrain?.update(focusX, focusZ, agl, this.atmosphere.sunDir, preset.wetness, preset.ambientLift);
    this.roadSys?.update(dt);
    this.roadFurniture?.update(dt);
    this.taipeiCity?.update(focusX, focusZ, dt);
    this.flora?.update(focusX, focusZ);
    this.ocean?.update(dt);
    this.riverSys?.update(dt);
  }

  getCityTileCount(): number {
    return this.taipeiCity ? this.taipeiCity.group.children[1]?.children.length ?? 0 : 0;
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
    if (this.roadFurniture) {
      this.root.remove(this.roadFurniture.group);
      this.roadFurniture.dispose();
      this.roadFurniture = null;
    }
    if (this.horizon) {
      this.root.remove(this.horizon.group);
      this.horizon.dispose();
      this.horizon = null;
    }
    if (this.taipeiCity) {
      this.root.remove(this.taipeiCity.group);
      this.taipeiCity.dispose();
      this.taipeiCity = null;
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
    if (this.riverSys) {
      this.root.remove(this.riverSys.group);
      this.riverSys.dispose();
      this.riverSys = null;
    }
    this.rivers = [];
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
