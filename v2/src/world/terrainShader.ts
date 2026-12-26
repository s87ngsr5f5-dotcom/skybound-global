// 陸空雙層寫實地形 PBR 著色器：
// 1. 逐像素有限差分微法線凹凸擾動（草甸絨毛光影 + 陡坡大理石／板岩斷層立體裂紋，徹底告別塑膠泥坡）
// 2. Clipmap 遠近雙層無縫挖空（徹底消除陡坡海岸遠近網格穿插撕裂）
// 3. 徹底移除平面假畫城市色塊（城市全部由 TaipeiCitySystem 真實 3D 立體建築蓋出）
import * as THREE from 'three';

export interface TerrainShaderUniforms {
  uAgl: { value: number };
  uWetness: { value: number };
  uOceanLevel: { value: number };
  uAlpineBase: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uAmbientLift: { value: number };
  /** 近景高精度瓦片已完整覆蓋的核心包圍盒 (minX, minZ, maxX, maxZ)，供遠景層精確挖空防穿模 */
  uTileBounds: { value: THREE.Vector4 };
}

export function createTerrainMaterial(
  uniforms: TerrainShaderUniforms,
  isFarLayer = false
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.02
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAgl = uniforms.uAgl;
    shader.uniforms.uWetness = uniforms.uWetness;
    shader.uniforms.uOceanLevel = uniforms.uOceanLevel;
    shader.uniforms.uAlpineBase = uniforms.uAlpineBase;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uAmbientLift = uniforms.uAmbientLift;
    shader.uniforms.uTileBounds = uniforms.uTileBounds;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWPos;
        varying vec3 vWNorm;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uAgl;
        uniform float uWetness;
        uniform float uOceanLevel;
        uniform float uAlpineBase;
        uniform vec3 uSunDir;
        uniform float uAmbientLift;
        uniform vec4 uTileBounds;
        varying vec3 vWPos;
        varying vec3 vWNorm;

        float tHash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float tNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x),
            mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float tFbm(vec2 p) {
          float s = 0.0;
          float a = 0.5;
          mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            s += tNoise(p) * a;
            p = r * p * 2.04 + vec2(13.1, 7.7);
            a *= 0.5;
          }
          return s;
        }
        float tMicroField(vec3 wp, float cliffMask) {
          float grassH = tFbm(wp.xz * 0.22) * 0.35 + tNoise(wp.xz * 0.95) * 0.12;
          float strata = tNoise(vec2(wp.y * 0.28 + tNoise(wp.xz * 0.03) * 2.4, (wp.x - wp.z) * 0.06));
          float cracks = tFbm(wp.xz * 0.16 + vec2(wp.y * 0.14, -wp.y * 0.09));
          float rockH = strata * 0.65 + cracks * 0.55;
          return mix(grassH, rockH, cliffMask);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${
          isFarLayer
            ? `if (vWPos.x > uTileBounds.x && vWPos.x < uTileBounds.z && vWPos.z > uTileBounds.y && vWPos.z < uTileBounds.w) {
                 discard;
               }`
            : ''
        }
        float hAbs = vWPos.y;
        float hSea = hAbs - uOceanLevel;
        float slope = 1.0 - clamp(vWNorm.y, 0.0, 1.0);
        float camDist = length(vViewPosition);

        float detailBlend = 1.0 - smoothstep(220.0, 1150.0, uAgl);
        float closeMask = 1.0 - smoothstep(180.0, 1800.0, camDist);

        float nMacro = tFbm(vWPos.xz * 0.0022);
        float nMid = tFbm(vWPos.xz * 0.018);
        float nMicro = tFbm(vWPos.xz * 0.16);
        float nFine = tNoise(vWPos.xz * 0.85);
        float nStrata = tNoise(vec2(vWPos.y * 0.14 + nMacro * 3.2, (vWPos.x + vWPos.z) * 0.015));

        vec3 colSand = vec3(0.44, 0.39, 0.28);
        vec3 colUrbanPark = vec3(0.17, 0.25, 0.13);
        vec3 colLowGrass = vec3(0.15, 0.27, 0.095);
        vec3 colForest = vec3(0.06, 0.145, 0.055);
        vec3 colBamboo = vec3(0.26, 0.32, 0.12);
        vec3 colAlpineRock = vec3(0.28, 0.27, 0.255);
        vec3 colMarbleCliff = vec3(0.39, 0.38, 0.36);

        vec3 groundCol;
        if (uAlpineBase > 1500.0) {
          float rel = hAbs - uAlpineBase;
          float meadowW = smoothstep(-280.0, 60.0, rel);
          float crestW = smoothstep(210.0, 540.0, rel);
          vec3 valley = mix(colForest * 1.06, colBamboo * 0.84, nMacro * 0.65);
          vec3 meadow = mix(colBamboo * 0.82, colBamboo * 1.18, nMid);
          groundCol = mix(valley, meadow, meadowW);
          groundCol = mix(groundCol, colAlpineRock * (0.84 + 0.32 * nStrata), crestW * 0.68);
        } else {
          float sandW = uAlpineBase < 0.0 ? 0.0 : (1.0 - smoothstep(1.0, 7.5, hSea));
          float forestW = smoothstep(32.0, 195.0, hSea);
          vec3 baseGrass = uAlpineBase < 0.0 ? colUrbanPark : colLowGrass;
          vec3 hillGrass = mix(baseGrass * 0.88, baseGrass * 1.18, nMacro * 0.7 + nMid * 0.3);
          vec3 forest = mix(colForest * 0.85, colForest * 1.24, nMid);
          groundCol = mix(hillGrass, forest, forestW);
          groundCol = mix(groundCol, colSand * (0.88 + 0.22 * nMid), sandW);
        }

        // 陡峭岩壁自動露出寫實層狀岩脈與裂隙色差
        float cliffW = smoothstep(0.20, 0.48, slope);
        vec3 cliff = mix(colAlpineRock, colMarbleCliff, nStrata) * (0.78 + 0.36 * nMicro);
        groundCol = mix(groundCol, cliff, cliffW * 0.94);

        // 近景超細緻草葉與碎石顆粒對比
        float microGain = mix(1.0, 0.76 + 0.36 * nMicro + 0.16 * nFine + 0.12 * (nMid - 0.5), closeMask * detailBlend);
        groundCol *= microGain;

        vec3 aerialCol = mix(colForest * 0.92, colLowGrass * 1.08, nMacro * 0.8 + 0.2);
        aerialCol = mix(aerialCol, colAlpineRock, cliffW * 0.68);
        vec3 finalAlbedo = mix(aerialCol, groundCol, 0.38 + 0.62 * detailBlend);

        finalAlbedo *= mix(1.0, 0.72, uWetness * 0.65);
        finalAlbedo += vec3(0.018, 0.024, 0.032) * uAmbientLift;

        diffuseColor.rgb = finalAlbedo;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float bDist = length(vViewPosition);
        float bWeight = (1.0 - smoothstep(140.0, 1450.0, bDist));
        if (bWeight > 0.01) {
          float bSlope = 1.0 - clamp(vWNorm.y, 0.0, 1.0);
          float bCliff = smoothstep(0.20, 0.48, bSlope);
          float eps = 0.42;
          float hC = tMicroField(vWPos, bCliff);
          float hX = tMicroField(vWPos + vec3(eps, 0.0, 0.0), bCliff);
          float hZ = tMicroField(vWPos + vec3(0.0, 0.0, eps), bCliff);
          float amp = mix(0.24, 0.68, bCliff) * bWeight;
          vec3 wPerturb = vec3(-(hX - hC) / eps, 0.0, -(hZ - hC) / eps) * amp;
          vec3 vPerturb = normalize(mat3(viewMatrix) * (vWNorm + wPerturb));
          normal = normalize(mix(normal, vPerturb, 0.82 * bWeight));
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float tSlopeR = 1.0 - clamp(vWNorm.y, 0.0, 1.0);
        float tBaseR = mix(0.90, 0.72, smoothstep(0.22, 0.52, tSlopeR));
        roughnessFactor = mix(tBaseR, 0.22, uWetness * 0.78);`
      );
  };

  mat.customProgramCacheKey = () => (isFarLayer ? 'skybound-v2-far-terrain' : 'skybound-v2-near-terrain');
  return mat;
}
