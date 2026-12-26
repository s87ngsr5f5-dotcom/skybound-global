// 飛機 3D 視覺外殼：高細分超橢圓放樣真機模型 + 高精搜救直升機 GLB 融合、渦扇/旋翼殘影、起落架收放與航行頻閃燈
import * as THREE from 'three';
import { AssetStore, groundModelToZero } from '../engine/Assets.ts';
import type { AircraftSpec } from './catalog.ts';
import type { FlightState } from './FlightModel.ts';
import { buildProceduralAircraft, buildRotorBlurDisc, type BuiltAircraftRig } from './ProceduralAircraft.ts';

export async function createRealisticAircraftRig(spec: AircraftSpec, assets: AssetStore): Promise<BuiltAircraftRig> {
  // 直升機優先載入 2.2 MB 高精 AW101 搜救機 GLB 並升級清漆與旋翼殘影；客機與 F-16V 採用高細分超橢圓真機模型
  if (spec.kind === 'helicopter' && spec.glb) {
    try {
      const glb = await assets.loadGlb(spec.glb);
      let mainRotor: THREE.Object3D | null = null;
      let tailRotor: THREE.Object3D | null = null;

      glb.traverse((o) => {
        if (/propellar|main_rotor/i.test(o.name) && !mainRotor) mainRotor = o;
        if (/backrotor|tail_rotor/i.test(o.name) && !tailRotor) tailRotor = o;
        if ((o as THREE.Mesh).isMesh) {
          const mesh = o as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mesh.material = mats.map((m) => {
            const nm = (m?.name || '').toLowerCase();
            if (nm.includes('window')) {
              return new THREE.MeshPhysicalMaterial({
                color: 0x0c1824,
                roughness: 0.05,
                metalness: 0.25,
                clearcoat: 1.0,
                envMapIntensity: 1.7
              });
            }
            if (m instanceof THREE.MeshStandardMaterial) {
              const pm = new THREE.MeshPhysicalMaterial({
                color: m.color,
                map: m.map,
                normalMap: m.normalMap,
                roughness: 0.26,
                metalness: 0.24,
                clearcoat: 0.85,
                envMapIntensity: 1.25
              });
              return pm;
            }
            return m;
          });
        }
      });

      const root = new THREE.Group();
      glb.rotation.y = Math.PI;
      root.add(glb);
      const box = groundModelToZero(glb, true);
      const rotorBlur = buildRotorBlurDisc(7.2);
      rotorBlur.position.set(0, box.max.y - 0.35, -0.4);
      root.add(rotorBlur);

      return {
        root,
        fans: [],
        mainRotor,
        tailRotor,
        rotorBlur,
        gearNodes: [],
        strobeMats: [],
        beaconMats: [],
        afterburnerMesh: null
      };
    } catch {
      return buildProceduralAircraft(spec);
    }
  }

  return buildProceduralAircraft(spec);
}

export class AircraftVisual {
  readonly group = new THREE.Group();
  spec: AircraftSpec;
  private rig: BuiltAircraftRig | null = null;
  private loadSeq = 0;

  constructor(spec: AircraftSpec) {
    this.spec = spec;
    this.group.name = 'PlayerAircraft';
    this.rig = buildProceduralAircraft(spec);
    this.group.add(this.rig.root);
  }

  async loadSpec(spec: AircraftSpec, assets: AssetStore): Promise<void> {
    this.spec = spec;
    const seq = ++this.loadSeq;
    const rig = await createRealisticAircraftRig(spec, assets);
    if (seq !== this.loadSeq) return;
    this.clearModel();
    this.rig = rig;
    this.group.add(rig.root);
  }

  sync(st: FlightState): void {
    this.group.position.set(st.x, st.y, st.z);
    // 統一歐拉順序 YXZ：heading=+PI/2 -> rotation.y=-PI/2 朝向 +X
    this.group.rotation.order = 'YXZ';
    this.group.rotation.set(st.pitch, -st.heading, -st.roll);

    if (!this.rig) return;
    for (const f of this.rig.fans) f.rotation.z = st.fanSpin;
    if (this.rig.mainRotor) this.rig.mainRotor.rotation.y = st.fanSpin * 1.25;
    if (this.rig.tailRotor) this.rig.tailRotor.rotation.x = st.fanSpin * 3.8;
    if (this.rig.rotorBlur) {
      const blurMat = this.rig.rotorBlur.material as THREE.MeshBasicMaterial;
      blurMat.opacity = Math.min(0.62, 0.15 + st.throttle * 0.5);
    }
    for (const g of this.rig.gearNodes) g.visible = st.gearDown || st.onGround;

    // 雙閃頻閃燈與防撞紅燈動態脈衝
    const t = performance.now() * 0.001;
    const strobeOn = (t % 1.2) < 0.08 || ((t % 1.2) > 0.16 && (t % 1.2) < 0.22);
    const beaconOn = Math.sin(t * 5.2) > 0.35;
    for (const m of this.rig.strobeMats) m.color.setHex(strobeOn ? 0xffffff : 0x334155);
    for (const m of this.rig.beaconMats) m.color.setHex(beaconOn ? 0xff2424 : 0x450a0a);

    if (this.rig.afterburnerMesh) {
      const ab = Math.max(0, (st.throttle - 0.62) / 0.38);
      this.rig.afterburnerMesh.visible = ab > 0.02;
      const pulse = 0.92 + Math.sin(t * 42) * 0.08;
      this.rig.afterburnerMesh.scale.set(0.85 + ab * 0.25, 0.85 + ab * 0.25, (0.4 + ab * 0.95) * pulse);
      (this.rig.afterburnerMesh.material as THREE.MeshBasicMaterial).opacity = ab * 0.82;
    }
  }

  private clearModel(): void {
    if (this.rig) {
      this.group.remove(this.rig.root);
      this.rig = null;
    }
  }
}
