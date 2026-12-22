// 風格化 InstancedMesh 植被系統：依場景生態（都市/高山/亞熱帶/海岸）與海拔分層，自動避開跑道、公路與海面
import * as THREE from 'three';
import { hash2 } from '../core/math.ts';
import type { WorldSurface } from './WorldSurface.ts';
import type { QualitySpec } from '../engine/quality.ts';

export class VegetationSystem {
  readonly group = new THREE.Group();
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(surface: WorldSurface, spec: QualitySpec, focusX: number, focusZ: number) {
    this.group.name = 'StylizedFlora';
    const def = surface.def;
    const density = spec.floraDensity;
    const radius = def.primaryMode === 'flight' ? 680 : 480;
    const cell = def.primaryMode === 'flight' ? 32 : 20;

    const gx0 = Math.floor((focusX - radius) / cell);
    const gx1 = Math.floor((focusX + radius) / cell);
    const gz0 = Math.floor((focusZ - radius) / cell);
    const gz1 = Math.floor((focusZ + radius) / cell);

    const trunks: { x: number; y: number; z: number; s: number }[] = [];
    const crowns: { x: number; y: number; z: number; s: number; c: number }[] = [];
    const pines: { x: number; y: number; z: number; s: number; c: number }[] = [];
    const shrubs: { x: number; y: number; z: number; s: number }[] = [];

    const spawnProb =
      def.floraStyle === 'urban'
        ? 0.24
        : def.floraStyle === 'alpine'
          ? 0.44
          : 0.56;

    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        if (hash2(gx, gz) > spawnProb * Math.min(1.25, density)) continue;
        const wx = (gx + 0.12 + hash2(gx + 13, gz - 7) * 0.76) * cell;
        const wz = (gz + 0.12 + hash2(gx - 19, gz + 29) * 0.76) * cell;
        if (Math.hypot(wx - focusX, wz - focusZ) > radius) continue;

        const surf = surface.sample(wx, wz);
        if (surf.onRoad || surf.onRunway || surf.surface === 'water' || surf.surface === 'sand') continue;
        if (surf.roadName === '松山機場機坪') continue;
        if (surf.surface === 'rock' && def.floraStyle !== 'alpine') continue;

        // 避開道路護欄外側 4m
        if (surface.road) {
          const hit = surface.road.queryNearest(wx, wz, surface.road.halfWidth + 6.5);
          if (hit && Math.abs(hit.lateral) < surface.road.halfWidth + 5.6) continue;
        }

        const scale = 0.72 + hash2(gx + 41, gz + 17) * 0.85;
        const tint = hash2(gx - 31, gz + 59);

        if (def.floraStyle === 'alpine') {
          if (surf.y > 3160 || tint > 0.58) {
            shrubs.push({ x: wx, y: surf.y, z: wz, s: scale });
          } else {
            pines.push({ x: wx, y: surf.y, z: wz, s: scale * 0.9, c: tint });
            trunks.push({ x: wx, y: surf.y, z: wz, s: scale * 0.85 });
          }
        } else if (def.floraStyle === 'coastal') {
          if (tint > 0.55) {
            crowns.push({ x: wx, y: surf.y, z: wz, s: scale * 0.95, c: tint });
            trunks.push({ x: wx, y: surf.y, z: wz, s: scale * 1.15 });
          } else {
            shrubs.push({ x: wx, y: surf.y, z: wz, s: scale * 1.1 });
          }
        } else {
          if (surf.y > 260 && tint < 0.45) {
            pines.push({ x: wx, y: surf.y, z: wz, s: scale * 1.05, c: tint });
            trunks.push({ x: wx, y: surf.y, z: wz, s: scale });
          } else {
            crowns.push({ x: wx, y: surf.y, z: wz, s: scale * 1.1, c: tint });
            trunks.push({ x: wx, y: surf.y, z: wz, s: scale * 0.95 });
          }
        }
      }
    }

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (trunks.length) {
      const geo = new THREE.CylinderGeometry(0.24, 0.36, 4.2, 6);
      const mat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.95 });
      this.disposables.push(geo, mat);
      const inst = new THREE.InstancedMesh(geo, mat, trunks.length);
      for (let i = 0; i < trunks.length; i++) {
        const t = trunks[i];
        dummy.position.set(t.x, t.y + 1.45 * t.s, t.z);
        dummy.rotation.set(0, hash2(i, 7) * Math.PI * 2, 0);
        dummy.scale.set(t.s, t.s, t.s);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = spec.shadowsEnabled;
      this.group.add(inst);
    }

    if (crowns.length) {
      const geo = new THREE.IcosahedronGeometry(3.4, 1);
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, flatShading: true });
      this.disposables.push(geo, mat);
      const inst = new THREE.InstancedMesh(geo, mat, crowns.length);
      for (let i = 0; i < crowns.length; i++) {
        const c = crowns[i];
        dummy.position.set(c.x, c.y + 4.8 * c.s, c.z);
        dummy.rotation.set(0, hash2(i, 19) * Math.PI * 2, 0);
        dummy.scale.set(c.s * 1.15, c.s * 0.85, c.s * 1.15);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        color.setHSL(0.26 + c.c * 0.06, 0.42, 0.23 + c.c * 0.1);
        inst.setColorAt(i, color);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.castShadow = spec.shadowsEnabled;
      inst.receiveShadow = true;
      this.group.add(inst);
    }

    if (pines.length) {
      const geo = new THREE.ConeGeometry(2.6, 10.5, 7);
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
      this.disposables.push(geo, mat);
      const inst = new THREE.InstancedMesh(geo, mat, pines.length);
      for (let i = 0; i < pines.length; i++) {
        const p = pines[i];
        dummy.position.set(p.x, p.y + 6.4 * p.s, p.z);
        dummy.rotation.set(0, hash2(i, 37) * Math.PI * 2, 0);
        dummy.scale.set(p.s, p.s * 1.1, p.s);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        color.setHSL(0.32 + p.c * 0.05, 0.36, 0.15 + p.c * 0.08);
        inst.setColorAt(i, color);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.castShadow = spec.shadowsEnabled;
      inst.receiveShadow = true;
      this.group.add(inst);
    }

    if (shrubs.length) {
      const geo = new THREE.DodecahedronGeometry(1.55, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: def.floraStyle === 'alpine' ? 0x5c6b2e : 0x3b6131,
        roughness: 0.95,
        flatShading: true
      });
      this.disposables.push(geo, mat);
      const inst = new THREE.InstancedMesh(geo, mat, shrubs.length);
      for (let i = 0; i < shrubs.length; i++) {
        const s = shrubs[i];
        dummy.position.set(s.x, s.y + 0.35 * s.s, s.z);
        dummy.rotation.set(0, hash2(i, 53) * Math.PI * 2, 0);
        dummy.scale.set(s.s * 1.45, s.s * 0.62, s.s * 1.3);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.receiveShadow = true;
      this.group.add(inst);
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
