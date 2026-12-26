// 3D 機庫與車庫攝影棚（汽車展示級三點布光 + 柔和頂光漫射棚 + 真車清漆與真機曲面細節檢視）
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AssetStore } from '../engine/Assets.ts';
import type { AircraftSpec, CarSpec } from '../vehicles/catalog.ts';
import { assembleRealisticCar } from '../vehicles/Car.ts';
import { createRealisticAircraftRig } from '../vehicles/Aircraft.ts';

export class StudioShowroom {
  readonly group = new THREE.Group();
  private readonly turntable = new THREE.Group();
  private readonly assets: AssetStore;
  private pmremRT: THREE.WebGLRenderTarget | null = null;
  private model: THREE.Object3D | null = null;
  private loadSeq = 0;

  yaw = 0.62;
  pitch = 0.21;
  distance = 6.2;
  targetY = 0.72;
  private autoRotate = true;

  constructor(assets: AssetStore) {
    this.assets = assets;
    this.group.name = 'StudioShowroom';
    this.group.visible = false;

    // 暗色消光磨砂石墨展台（抑制地面鏡面眩光，凸顯車漆濃郁原色與清漆輪廓）
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(200, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x070a0f, roughness: 0.78, metalness: 0.1 })
    );
    floor.position.y = -0.34;
    floor.receiveShadow = true;

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(34, 34.8, 0.34, 72),
      new THREE.MeshStandardMaterial({
        color: 0x0f151e,
        roughness: 0.56,
        metalness: 0.22
      })
    );
    disc.position.y = -0.17;
    disc.receiveShadow = true;

    // 轉台外圈柔和金色導光細環
    const accentRing = new THREE.Mesh(
      new THREE.RingGeometry(33.7, 33.95, 72).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xd4a853, transparent: true, opacity: 0.42 })
    );
    accentRing.position.y = 0.005;

    // 攝影棚大型頂燈柔光箱（為清漆車頂與飛機蒙皮提供修長連續高光反射帶）
    const softbox = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 10).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xeaf2ff })
    );
    softbox.position.y = 28;

    const rimLight = new THREE.DirectionalLight(0xaad0f8, 1.05);
    rimLight.position.set(-20, 14, -18);
    const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.28);
    keyLight.position.set(16, 20, 18);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 90;
    const d = 36;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;

    const sideFill = new THREE.DirectionalLight(0xd8e8ff, 0.75);
    sideFill.position.set(-14, 7, 16);
    const fill = new THREE.HemisphereLight(0x88aad8, 0x181f2b, 0.78);

    this.group.add(floor, disc, accentRing, softbox, rimLight, keyLight, sideFill, fill, this.turntable);
  }

  enter(scene: THREE.Scene, pmrem: THREE.PMREMGenerator): void {
    this.group.visible = true;
    scene.background = new THREE.Color(0x0b1018);
    scene.fog = new THREE.FogExp2(0x0b1018, 0.0045);
    const room = new RoomEnvironment();
    if (this.pmremRT) this.pmremRT.dispose();
    this.pmremRT = pmrem.fromScene(room, 0.035);
    scene.environment = this.pmremRT.texture;
    scene.environmentIntensity = 0.68;
    room.dispose();
  }

  exit(): void {
    this.group.visible = false;
  }

  async showCar(spec: CarSpec): Promise<void> {
    const seq = ++this.loadSeq;
    this.distance = 6.0;
    this.targetY = 0.68;
    this.pitch = 0.2;
    this.yaw = 2.38; // 前 3/4 迎面黃金展示角
    try {
      const glb = await this.assets.loadGlb(spec.glb);
      if (seq !== this.loadSeq) return;
      this.clearModel();
      const rig = assembleRealisticCar(glb, spec);
      this.model = rig.root;
      this.turntable.add(rig.root);
    } catch (err) {
      console.warn('Studio car load failed:', err);
    }
  }

  async showAircraft(spec: AircraftSpec): Promise<void> {
    const seq = ++this.loadSeq;
    const sizeScale = spec.id === 'b789' ? 62 : spec.id === 'a320neo' ? 39 : spec.id === 'f16v' ? 16.5 : 19;
    this.distance = sizeScale;
    this.targetY = spec.id === 'b789' ? 4.6 : spec.id === 'a320neo' ? 3.3 : spec.id === 'f16v' ? 1.8 : 2.1;
    this.pitch = 0.2;
    this.yaw = 2.48; // 前 3/4 迎面機頭視角：清晰展現曲面風擋、流線機鼻與 22 葉渦扇引擎
    try {
      const rig = await createRealisticAircraftRig(spec, this.assets);
      if (seq !== this.loadSeq) return;
      this.clearModel();
      this.model = rig.root;
      this.turntable.add(rig.root);
    } catch (err) {
      console.warn('Studio aircraft load failed:', err);
    }
  }

  drag(dx: number, dy: number): void {
    this.autoRotate = false;
    this.yaw -= dx * 0.008;
    this.pitch = Math.max(0.05, Math.min(1.15, this.pitch + dy * 0.006));
  }

  zoom(delta: number): void {
    this.distance = Math.max(3.4, Math.min(115, this.distance * (1 + delta * 0.0012)));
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
