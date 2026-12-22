// 海面與基隆河水域：無縫多頻隨機 FBM 法線波紋（徹底消除規則棋盤格），支援朝陽金光/月光柔和反射
import * as THREE from 'three';
import { hash2 } from '../core/math.ts';

function tileNoise(x: number, y: number, period: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((iy % period) + period) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0 + seed * 37, y0 + seed * 17);
  const b = hash2(x1 + seed * 37, y0 + seed * 17);
  const c = hash2(x0 + seed * 37, y1 + seed * 17);
  const d = hash2(x1 + seed * 37, y1 + seed * 17);
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
}

function createWaterNormalTexture(): THREE.CanvasTexture {
  const size = 256;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      // 4 層不同週期的無縫 FBM 雜訊，完全打破週期棋盤格視覺
      const h =
        tileNoise(u * 8, v * 8, 8, 1) * 0.48 +
        tileNoise(u * 16, v * 16, 16, 2) * 0.28 +
        tileNoise(u * 32, v * 32, 32, 3) * 0.16 +
        tileNoise(u * 64, v * 64, 64, 4) * 0.08;
      height[y * size + x] = h;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const strength = 2.2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hl = height[y * size + ((x - 1 + size) % size)];
      const hr = height[y * size + ((x + 1) % size)];
      const hd = height[((y - 1 + size) % size) * size + x];
      const hu = height[((y + 1) % size) * size + x];
      const nx = (hl - hr) * strength;
      const ny = (hd - hu) * strength;
      const nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(42, 42);
  tex.anisotropy = 8;
  return tex;
}

export class OceanSystem {
  readonly mesh: THREE.Mesh;
  private readonly normalMap: THREE.CanvasTexture;
  private readonly mat: THREE.MeshStandardMaterial;

  constructor(level: number, extent: number) {
    this.normalMap = createWaterNormalTexture();
    const geo = new THREE.PlaneGeometry(extent * 2.2, extent * 2.2, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.mat = new THREE.MeshStandardMaterial({
      color: 0x0b4263,
      roughness: 0.22,
      metalness: 0.22,
      normalMap: this.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      envMapIntensity: 0.95
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.position.y = level;
    this.mesh.receiveShadow = true;
    this.mesh.name = 'OceanSurface';
  }

  setStyle(waterColor: number, sunTint: number): void {
    this.mat.color.setHex(waterColor);
    this.mat.emissive.setHex(sunTint);
    this.mat.emissiveIntensity = 0.015;
  }

  update(dt: number): void {
    this.normalMap.offset.x += dt * 0.008;
    this.normalMap.offset.y += dt * 0.005;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.normalMap.dispose();
  }
}
