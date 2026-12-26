// 高精度 GLB / Draco 資產快取載入器與寫實級汽車清漆 PBR 材質管線
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export class AssetStore {
  private readonly loader = new GLTFLoader();
  private readonly draco = new DRACOLoader();
  private readonly cache = new Map<string, Promise<THREE.Group>>();

  constructor() {
    this.draco.setDecoderPath('./draco/');
    this.loader.setDRACOLoader(this.draco);
  }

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
                // 確保細分曲面法線平滑自然
                if (mesh.geometry && !mesh.geometry.attributes.normal) {
                  mesh.geometry.computeVertexNormals();
                }
                const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                for (const m of mats) {
                  if (m instanceof THREE.MeshStandardMaterial) {
                    m.envMapIntensity = 1.15;
                    if ('transmission' in m && (m as THREE.MeshPhysicalMaterial).transmission > 0.05) {
                      const pm = m as THREE.MeshPhysicalMaterial;
                      pm.transmission = 0;
                      pm.transparent = true;
                      pm.opacity = 0.78;
                      pm.depthWrite = true;
                      pm.roughness = 0.05;
                      pm.metalness = 0.25;
                      pm.clearcoat = 1.0;
                      pm.clearcoatRoughness = 0.03;
                      pm.envMapIntensity = 1.55;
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
      const matMap = new Map<THREE.Material, THREE.Material>();
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          const cloneOne = (src: THREE.Material) => {
            let c = matMap.get(src);
            if (!c) {
              c = src.clone();
              matMap.set(src, c);
            }
            return c;
          };
          if (Array.isArray(m.material)) {
            m.material = m.material.map(cloneOne);
          } else if (m.material) {
            m.material = cloneOne(m.material);
          }
        }
      });
      return clone;
    });
  }

  dispose(): void {
    this.draco.dispose();
  }
}

/** 對已載入的模型計算包圍盒並確保底部剛好落在 y = 0、水平居中（防止懸空、沉地或偏軸） */
export function groundModelToZero(root: THREE.Object3D, centerXZ = false): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (isFinite(box.min.y)) {
    root.position.y -= box.min.y;
    if (centerXZ) {
      const c = new THREE.Vector3();
      box.getCenter(c);
      root.position.x -= c.x;
      root.position.z -= c.z;
    }
    root.updateMatrixWorld(true);
    box.setFromObject(root);
  }
  return box;
}
