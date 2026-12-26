// 陸空雙層串流地形網格：遠景大網格（內建 Clipmap 精確挖空防穿模）+ 近景高解析流式瓦片
import * as THREE from 'three';
import type { Heightfield } from './heightfield.ts';
import type { QualitySpec } from '../engine/quality.ts';
import { createTerrainMaterial, type TerrainShaderUniforms } from './terrainShader.ts';

const TILE_SIZE = 260;

export class TerrainSystem {
  readonly group = new THREE.Group();
  readonly uniforms: TerrainShaderUniforms;
  private readonly nearMaterial: THREE.MeshStandardMaterial;
  private readonly farMaterial: THREE.MeshStandardMaterial;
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
      uAmbientLift: { value: 0.08 },
      uTileBounds: { value: new THREE.Vector4(1e9, 1e9, -1e9, -1e9) }
    };
    this.nearMaterial = createTerrainMaterial(this.uniforms, false);
    this.farMaterial = createTerrainMaterial(this.uniforms, true);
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
      pos.setY(i, this.hf.sample(x, z) - 0.35);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.farMaterial);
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
    const mesh = new THREE.Mesh(geo, this.nearMaterial);
    mesh.position.set(ox, 0, oz);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    return mesh;
  }

  private refreshHoleBounds(cx: number, cz: number, maxR: number): void {
    // 尋找以 (cx, cz) 為中心已 100% 全部載入的最大連續正方形半徑 k，將遠景層精確挖空防穿模
    let validR = -1;
    for (let k = 0; k <= maxR; k++) {
      let allLoaded = true;
      for (let dx = -k; dx <= k; dx++) {
        for (let dz = -k; dz <= k; dz++) {
          if (!this.tiles.has(`${cx + dx},${cz + dz}`)) {
            allLoaded = false;
            break;
          }
        }
        if (!allLoaded) break;
      }
      if (allLoaded) validR = k;
      else break;
    }

    if (validR >= 0) {
      const half = (validR + 0.5) * TILE_SIZE - 2.5;
      this.uniforms.uTileBounds.value.set(
        cx * TILE_SIZE - half,
        cz * TILE_SIZE - half,
        cx * TILE_SIZE + half,
        cz * TILE_SIZE + half
      );
    } else {
      this.uniforms.uTileBounds.value.set(1e9, 1e9, -1e9, -1e9);
    }
  }

  setQuality(spec: QualitySpec): void {
    this.spec = spec;
    this.clearTiles();
    this.buildFarMesh();
    this.lastCenterKey = '';
  }

  update(
    focusX: number,
    focusZ: number,
    agl: number,
    sunDir: THREE.Vector3,
    wetness: number,
    ambientLift: number
  ): void {
    this.uniforms.uAgl.value = agl;
    this.uniforms.uSunDir.value.copy(sunDir);
    this.uniforms.uWetness.value = wetness;
    this.uniforms.uAmbientLift.value = ambientLift;

    const r = this.spec.tileRadius;
    const cx = Math.round(focusX / TILE_SIZE);
    const cz = Math.round(focusZ / TILE_SIZE);
    const centerKey = `${cx},${cz},${r}`;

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
      const budget = Math.min(3, missing.length);
      for (let i = 0; i < budget; i++) {
        const m = missing[i];
        const key = `${m.tx},${m.tz}`;
        const mesh = this.createTile(m.tx, m.tz);
        this.tiles.set(key, mesh);
        this.group.add(mesh);
      }
    }

    this.refreshHoleBounds(cx, cz, r);
  }

  /** 切換場景後同步建立出生點周圍 5x5 核心瓦片，確保首幀山海海岸完全清晰無縫 */
  primeAround(focusX: number, focusZ: number): void {
    const cx = Math.round(focusX / TILE_SIZE);
    const cz = Math.round(focusZ / TILE_SIZE);
    const primeR = Math.min(2, this.spec.tileRadius);
    for (let dx = -primeR; dx <= primeR; dx++) {
      for (let dz = -primeR; dz <= primeR; dz++) {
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
    this.refreshHoleBounds(cx, cz, this.spec.tileRadius);
  }

  private clearTiles(): void {
    for (const mesh of this.tiles.values()) {
      mesh.geometry.dispose();
      this.group.remove(mesh);
    }
    this.tiles.clear();
    this.uniforms.uTileBounds.value.set(1e9, 1e9, -1e9, -1e9);
  }

  dispose(): void {
    this.clearTiles();
    if (this.farMesh) {
      this.farMesh.geometry.dispose();
      this.group.remove(this.farMesh);
      this.farMesh = null;
    }
    this.nearMaterial.dispose();
    this.farMaterial.dispose();
  }
}
