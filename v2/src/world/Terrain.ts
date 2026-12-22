// 陸空雙層串流地形網格：遠景低頻大網格 + 近景高解析流式瓦片（跑到哪讀到哪，每幀限量建構）
import * as THREE from 'three';
import type { Heightfield } from './heightfield.ts';
import type { QualitySpec } from '../engine/quality.ts';
import { createTerrainMaterial, type TerrainShaderUniforms } from './terrainShader.ts';

const TILE_SIZE = 260;

export class TerrainSystem {
  readonly group = new THREE.Group();
  readonly uniforms: TerrainShaderUniforms;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly hf: Heightfield;
  private readonly tiles = new Map<string, THREE.Mesh>();
  private farMesh: THREE.Mesh | null = null;
  private spec: QualitySpec;
  private lastCenterKey = '';

  constructor(hf: Heightfield, spec: QualitySpec, alpineBase: number, oceanLevel: number) {
    this.hf = hf;
    this.spec = spec;
    this.group.name = 'DualLayerTerrain';
    this.uniforms = {
      uAgl: { value: 12 },
      uWetness: { value: 0 },
      uOceanLevel: { value: oceanLevel },
      uAlpineBase: { value: alpineBase },
      uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.5) },
      uAmbientLift: { value: 0.08 }
    };
    this.material = createTerrainMaterial(this.uniforms);
    this.buildFarMesh();
  }

  private buildFarMesh(): void {
    if (this.farMesh) {
      this.farMesh.geometry.dispose();
      this.group.remove(this.farMesh);
    }
    const extent = this.hf.def.worldExtent;
    const segs = this.spec.farSegments;
    const geo = new THREE.PlaneGeometry(extent, extent, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // 遠景大網格略微壓低 1.2m，徹底杜絕與近景高精度瓦片或公路交界 Z-fighting
      pos.setY(i, this.hf.sample(x, z) - 1.2);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    this.farMesh = mesh;
    this.group.add(mesh);
  }

  private createTile(tx: number, tz: number): THREE.Mesh {
    const segs = this.spec.detailSegments;
    const geo = new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const ox = tx * TILE_SIZE;
    const oz = tz * TILE_SIZE;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const wx = ox + pos.getX(i);
      const wz = oz + pos.getZ(i);
      pos.setY(i, this.hf.sample(wx, wz));
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.position.set(ox, 0, oz);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    return mesh;
  }

  setQuality(spec: QualitySpec): void {
    this.spec = spec;
    this.clearTiles();
    this.buildFarMesh();
    this.lastCenterKey = '';
  }

  /** 每幀串流近景瓦片（單幀最多建構 2 塊，確保零掉幀） */
  update(focusX: number, focusZ: number, agl: number, sunDir: THREE.Vector3, wetness: number, ambientLift: number): void {
    this.uniforms.uAgl.value = agl;
    this.uniforms.uSunDir.value.copy(sunDir);
    this.uniforms.uWetness.value = wetness;
    this.uniforms.uAmbientLift.value = ambientLift;

    const r = this.spec.tileRadius;
    const cx = Math.round(focusX / TILE_SIZE);
    const cz = Math.round(focusZ / TILE_SIZE);
    const centerKey = `${cx},${cz},${r}`;

    // 卸載遠離的瓦片
    if (centerKey !== this.lastCenterKey) {
      for (const [key, mesh] of this.tiles) {
        const [kx, kz] = key.split(',').map(Number);
        if (Math.abs(kx - cx) > r + 1 || Math.abs(kz - cz) > r + 1) {
          mesh.geometry.dispose();
          this.group.remove(mesh);
          this.tiles.delete(key);
        }
      }
      this.lastCenterKey = centerKey;
    }

    // 優先建構距離最近的缺漏瓦片（每幀最多 2 塊）
    const missing: { tx: number; tz: number; d2: number }[] = [];
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        const tx = cx + dx;
        const tz = cz + dz;
        const key = `${tx},${tz}`;
        if (!this.tiles.has(key)) {
          missing.push({ tx, tz, d2: dx * dx + dz * dz });
        }
      }
    }
    if (missing.length) {
      missing.sort((a, b) => a.d2 - b.d2);
      const budget = Math.min(2, missing.length);
      for (let i = 0; i < budget; i++) {
        const m = missing[i];
        const key = `${m.tx},${m.tz}`;
        const mesh = this.createTile(m.tx, m.tz);
        this.tiles.set(key, mesh);
        this.group.add(mesh);
      }
    }
  }

  /** 切換場景後同步建立出生點周圍 3x3 瓦片，確保首幀清晰無縫 */
  primeAround(focusX: number, focusZ: number): void {
    const cx = Math.round(focusX / TILE_SIZE);
    const cz = Math.round(focusZ / TILE_SIZE);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const tx = cx + dx;
        const tz = cz + dz;
        const key = `${tx},${tz}`;
        if (!this.tiles.has(key)) {
          const mesh = this.createTile(tx, tz);
          this.tiles.set(key, mesh);
          this.group.add(mesh);
        }
      }
    }
    this.lastCenterKey = '';
  }

  private clearTiles(): void {
    for (const mesh of this.tiles.values()) {
      mesh.geometry.dispose();
      this.group.remove(mesh);
    }
    this.tiles.clear();
  }

  dispose(): void {
    this.clearTiles();
    if (this.farMesh) {
      this.farMesh.geometry.dispose();
      this.group.remove(this.farMesh);
      this.farMesh = null;
    }
    this.material.dispose();
  }
}
