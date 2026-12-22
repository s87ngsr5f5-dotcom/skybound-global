// 飛機 3D 視覺外殼：載入 GLB、旋轉渦扇/旋翼、起落架收放、航行燈與備援模型
import * as THREE from 'three';
import { AssetStore, groundModelToZero } from '../engine/Assets.ts';
import type { AircraftSpec } from './catalog.ts';
import type { FlightState } from './FlightModel.ts';

export class AircraftVisual {
  readonly group = new THREE.Group();
  spec: AircraftSpec;
  private model: THREE.Object3D | null = null;
  private fans: THREE.Object3D[] = [];
  private mainRotor: THREE.Object3D | null = null;
  private tailRotor: THREE.Object3D | null = null;
  private gearNodes: THREE.Object3D[] = [];
  private loadSeq = 0;

  constructor(spec: AircraftSpec) {
    this.spec = spec;
    this.group.name = 'PlayerAircraft';
    this.buildFallback();
  }

  private buildFallback(): void {
    this.clearModel();
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xecf1f7, roughness: 0.35, metalness: 0.3 });
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 24, 14).rotateX(Math.PI / 2), mat);
    fuse.position.y = 2.6;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(28, 0.35, 3.8), mat);
    wing.position.set(0, 2.4, 0.5);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.8, 3.5), mat);
    tail.position.set(0, 5.2, 10.2);
    g.add(fuse, wing, tail);
    this.model = g;
    this.group.add(g);
  }

  async loadSpec(spec: AircraftSpec, assets: AssetStore): Promise<void> {
    this.spec = spec;
    const seq = ++this.loadSeq;
    try {
      const glb = await assets.loadGlb(spec.glb);
      if (seq !== this.loadSeq) return;
      this.clearModel();
      groundModelToZero(glb);
      this.fans = [];
      this.mainRotor = null;
      this.tailRotor = null;
      this.gearNodes = [];
      glb.traverse((o) => {
        if (/fan_blades/i.test(o.name)) this.fans.push(o);
        if (/main_rotor/i.test(o.name)) this.mainRotor = o;
        if (/tail_rotor/i.test(o.name)) this.tailRotor = o;
        if (/landing_gear|tires/i.test(o.name)) this.gearNodes.push(o);
      });
      this.model = glb;
      this.group.add(glb);
    } catch (err) {
      console.warn('Aircraft GLB load failed, using fallback:', err);
      if (seq === this.loadSeq) this.buildFallback();
    }
  }

  sync(st: FlightState): void {
    this.group.position.set(st.x, st.y, st.z);
    // 統一歐拉順序 YXZ：heading=+PI/2 -> rotation.y=-PI/2 朝向 +X
    this.group.rotation.order = 'YXZ';
    this.group.rotation.set(st.pitch, -st.heading, -st.roll);
    for (const f of this.fans) f.rotation.z = st.fanSpin;
    if (this.mainRotor) this.mainRotor.rotation.y = st.fanSpin * 1.1;
    if (this.tailRotor) this.tailRotor.rotation.x = st.fanSpin * 3.8;
    for (const g of this.gearNodes) g.visible = st.gearDown || st.onGround;
  }

  private clearModel(): void {
    if (this.model) {
      this.group.remove(this.model);
      this.model = null;
    }
    this.fans = [];
    this.mainRotor = null;
    this.tailRotor = null;
    this.gearNodes = [];
  }
}
