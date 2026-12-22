// GLB 資產快取載入器與材質 PBR 增強（所有 GLB 統一為 -Z 朝前、輪胎底 y = 0）
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class AssetStore {
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<string, Promise<THREE.Group>>();

  loadGlb(url: string): Promise<THREE.Group> {
    let p = this.cache.get(url);
    if (!p) {
      p = new Promise<THREE.Group>((resolve, reject) => {
        this.loader.load(
          url,
          (gltf) => {
            const root = gltf.scene;
            root.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const mesh = obj as THREE.Mesh;
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                for (const m of mats) {
                  if (m instanceof THREE.MeshStandardMaterial) {
                    m.envMapIntensity = 0.85;
                    // 降低 WebGL2 下 transmission 造成黑窗/掉幀的風險，轉為深色高反光不透底玻璃
                    if ('transmission' in m && (m as THREE.MeshPhysicalMaterial).transmission > 0.1) {
                      const pm = m as THREE.MeshPhysicalMaterial;
                      pm.transmission = 0;
                      pm.transparent = true;
                      pm.opacity = 0.86;
                      pm.depthWrite = true;
                      pm.roughness = 0.1;
                      pm.metalness = 0.35;
                      pm.envMapIntensity = 1.05;
                    }
                    if (/glass_windows|windshield/i.test(m.name)) {
                      m.color.setHex(0x132030);
                      m.transparent = false;
                      m.depthWrite = true;
                      m.roughness = 0.08;
                      m.metalness = 0.55;
                      m.envMapIntensity = 1.0;
                    }
                  }
                }
              }
            });
            resolve(root);
          },
          undefined,
          (err) => reject(err)
        );
      });
      this.cache.set(url, p);
    }
    return p.then((tpl) => {
      const clone = tpl.clone(true);
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (Array.isArray(m.material)) {
            m.material = m.material.map((mat) => mat.clone());
          } else if (m.material) {
            m.material = m.material.clone();
          }
        }
      });
      return clone;
    });
  }
}

/** 對已載入的模型計算包圍盒並確保底部剛好落在 y = 0（防止懸空或沉地） */
export function groundModelToZero(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (isFinite(box.min.y)) {
    root.position.y -= box.min.y;
    root.updateMatrixWorld(true);
    box.setFromObject(root);
  }
  return box;
}
