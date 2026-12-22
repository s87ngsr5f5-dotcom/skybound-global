// 3D 機庫與車庫攝影棚（獨立暗棚轉台 + 柔和頂燈箱 + 拖拽環視）
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AssetStore, groundModelToZero } from '../engine/Assets.ts';
import type { AircraftSpec, CarSpec } from '../vehicles/catalog.ts';

export class StudioShowroom {
  readonly group = new THREE.Group();
  private readonly turntable = new THREE.Group();
  private readonly assets: AssetStore;
  private pmremRT: THREE.WebGLRenderTarget | null = null;
  private model: THREE.Object3D | null = null;
  private loadSeq = 0;

  yaw = 0.65;
  pitch = 0.24;
  distance = 7.4;
  targetY = 0.85;
  private autoRotate = true;

  constructor(assets: AssetStore) {
    this.assets = assets;
    this.group.name = 'StudioShowroom';
    this.group.visible = false;

    // 暗色攝影棚地坪與柔和金屬反光轉台（地坪下沉 0.28m 徹底杜絕 Z-fighting 放射條紋）
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(180, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x0d121a, roughness: 0.62, metalness: 0.18 })
    );
    floor.position.y = -0.32;
    floor.receiveShadow = true;
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(30, 30.8, 0.32, 64),
      new THREE.MeshStandardMaterial({ color: 0x18212f, roughness: 0.38, metalness: 0.28 })
    );
    disc.position.y = -0.16;
    disc.receiveShadow = true;

    // 柔和頂光環（抬高至鏡頭可視範圍之外，僅提供自然反射輪廓）
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(20, 0.16, 12, 64).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x3b485a, emissive: 0x7ea5d0, emissiveIntensity: 0.45, roughness: 0.4 })
    );
    ring.position.y = 36;

    const rimLight = new THREE.DirectionalLight(0xaecff2, 1.15);
    rimLight.position.set(-18, 14, -18);
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.45);
    keyLight.position.set(14, 18, 18);
    const fill = new THREE.HemisphereLight(0x7a9ccc, 0x1a1f2b, 0.65);

    this.group.add(floor, disc, ring, rimLight, keyLight, fill, this.turntable);
  }

  enter(scene: THREE.Scene, pmrem: THREE.PMREMGenerator): void {
    this.group.visible = true;
    scene.background = new THREE.Color(0x0c111a);
    scene.fog = new THREE.FogExp2(0x0c111a, 0.0055);
    const room = new RoomEnvironment();
    if (this.pmremRT) this.pmremRT.dispose();
    this.pmremRT = pmrem.fromScene(room, 0.04);
    scene.environment = this.pmremRT.texture;
    scene.environmentIntensity = 0.72;
    room.dispose();
  }

  exit(): void {
    this.group.visible = false;
  }

  async showCar(spec: CarSpec): Promise<void> {
    const seq = ++this.loadSeq;
    this.distance = 6.2;
    this.targetY = 0.72;
    this.pitch = 0.2;
    try {
      const glb = await this.assets.loadGlb(spec.glb);
      if (seq !== this.loadSeq) return;
      this.clearModel();
      groundModelToZero(glb);
      this.model = glb;
      this.turntable.add(glb);
    } catch (err) {
      console.warn('Studio car load failed:', err);
    }
  }

  async showAircraft(spec: AircraftSpec): Promise<void> {
    const seq = ++this.loadSeq;
    const sizeScale = spec.id === 'b789' ? 68 : spec.id === 'a320neo' ? 42 : spec.id === 'f16v' ? 18 : 16;
    this.distance = sizeScale;
    this.targetY = spec.id === 'b789' ? 5.2 : spec.id === 'a320neo' ? 3.8 : 1.8;
    this.pitch = 0.22;
    try {
      const glb = await this.assets.loadGlb(spec.glb);
      if (seq !== this.loadSeq) return;
      this.clearModel();
      groundModelToZero(glb);
      this.model = glb;
      this.turntable.add(glb);
    } catch (err) {
      console.warn('Studio aircraft load failed:', err);
    }
  }

  drag(dx: number, dy: number): void {
    this.autoRotate = false;
    this.yaw -= dx * 0.008;
    this.pitch = Math.max(0.06, Math.min(1.15, this.pitch + dy * 0.006));
  }

  zoom(delta: number): void {
    this.distance = Math.max(3.6, Math.min(110, this.distance * (1 + delta * 0.0012)));
  }

  update(dt: number): void {
    if (this.autoRotate) this.yaw += dt * 0.16;
  }

  private clearModel(): void {
    if (this.model) {
      this.turntable.remove(this.model);
      this.model = null;
    }
  }

  dispose(): void {
    this.clearModel();
    this.pmremRT?.dispose();
  }
}
