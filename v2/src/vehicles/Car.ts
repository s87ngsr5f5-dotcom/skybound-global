// 車輛 3D 視覺外殼：GLB 載入、四輪轉動/前輪轉向、貫穿尾燈條發光、九份雨夜真實車頭燈光錐
import * as THREE from 'three';
import { AssetStore, groundModelToZero } from '../engine/Assets.ts';
import type { CarSpec } from './catalog.ts';
import type { CarState } from './CarModel.ts';

export class CarVisual {
  readonly group = new THREE.Group();
  spec: CarSpec;
  private model: THREE.Object3D | null = null;
  private wheels: THREE.Object3D[] = [];
  private frontWheels: THREE.Object3D[] = [];
  private headlightMats: THREE.MeshStandardMaterial[] = [];
  private taillightMats: THREE.MeshStandardMaterial[] = [];
  private readonly headSpot: THREE.SpotLight;
  private readonly headTarget = new THREE.Object3D();
  private loadSeq = 0;

  constructor(spec: CarSpec) {
    this.spec = spec;
    this.group.name = 'PlayerCar';

    // 真實車頭照明光錐（照亮武嶺黃昏與九份雨夜濕柏油）
    this.headSpot = new THREE.SpotLight(0xfff1d6, 0, 58, Math.PI * 0.24, 0.55, 1.35);
    this.headSpot.position.set(0, 0.85, -2.0);
    this.headTarget.position.set(0, 0.2, -24);
    this.group.add(this.headSpot, this.headTarget);
    this.headSpot.target = this.headTarget;

    this.buildFallback();
  }

  private buildFallback(): void {
    this.clearModel();
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.72, 4.4),
      new THREE.MeshStandardMaterial({ color: this.spec.colorHint, roughness: 0.22, metalness: 0.55 })
    );
    body.position.y = 0.68;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.55, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.08, metalness: 0.6 })
    );
    cabin.position.set(0, 1.24, 0.25);
    g.add(body, cabin);
    this.model = g;
    this.group.add(g);
  }

  async loadSpec(spec: CarSpec, assets: AssetStore): Promise<void> {
    this.spec = spec;
    const seq = ++this.loadSeq;
    try {
      const glb = await assets.loadGlb(spec.glb);
      if (seq !== this.loadSeq) return;
      this.clearModel();
      groundModelToZero(glb);

      this.wheels = [];
      this.frontWheels = [];
      this.headlightMats = [];
      this.taillightMats = [];

      glb.traverse((o) => {
        if (/^Wheel_(FL|FR|RL|RR)$/i.test(o.name)) {
          this.wheels.push(o);
          if (/^Wheel_(FL|FR)$/i.test(o.name)) this.frontWheels.push(o);
        }
        if ((o as THREE.Mesh).isMesh) {
          const mats = Array.isArray((o as THREE.Mesh).material)
            ? ((o as THREE.Mesh).material as THREE.Material[])
            : [(o as THREE.Mesh).material as THREE.Material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              if (/headlight/i.test(m.name)) this.headlightMats.push(m);
              if (/taillight/i.test(m.name)) this.taillightMats.push(m);
              if (/body_paint/i.test(m.name)) {
                m.roughness = 0.26;
                m.metalness = 0.5;
                m.envMapIntensity = 0.95;
                if (spec.id === 'gt3rs') m.color.setHex(0x4b7496); // 鯊魚藍灰，搭配高光與山景對比銳利不過曝
              }
            }
          }
        }
      });

      this.model = glb;
      this.group.add(glb);
    } catch (err) {
      console.warn('Car GLB load failed, using fallback:', err);
      if (seq === this.loadSeq) this.buildFallback();
    }
  }

  sync(st: CarState, lightsOn: boolean): void {
    this.group.position.set(st.x, st.y, st.z);
    this.group.rotation.order = 'YXZ';
    this.group.rotation.set(st.pitch, -st.heading, -st.roll);

    // 輪胎轉動與前輪轉向（保留原始局部軸順序）
    for (const w of this.wheels) {
      const isFront = this.frontWheels.includes(w);
      w.rotation.order = 'YXZ';
      w.rotation.y = isFront ? -st.steerAngle : 0;
      w.rotation.x = -st.wheelSpin;
    }

    // 頭燈與貫穿式尾燈條（溫和發光，觸發細緻光暈而非白屏）
    this.headSpot.intensity = lightsOn ? 160 : 0;
    for (const m of this.headlightMats) {
      m.emissive.setHex(0xfff1cf);
      m.emissiveIntensity = lightsOn ? 2.2 : 0.2;
    }
    for (const m of this.taillightMats) {
      m.emissive.setHex(0xff231f);
      m.emissiveIntensity = st.braking ? 3.2 : lightsOn ? 1.85 : 0.5;
    }
  }

  private clearModel(): void {
    if (this.model) {
      this.group.remove(this.model);
      this.model = null;
    }
    this.wheels = [];
    this.frontWheels = [];
    this.headlightMats = [];
    this.taillightMats = [];
  }
}
