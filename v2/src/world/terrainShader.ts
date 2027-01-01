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
        vec3 colUrbanPave = vec3(0.165, 0.175, 0.192);
        vec3 colUrbanBlock = vec3(0.225, 0.232, 0.245);
        vec3 colUrbanPark = vec3(0.15, 0.23, 0.115);
        vec3 colLowGrass = vec3(0.145, 0.26, 0.095);
        vec3 colDryGrass = vec3(0.24, 0.25, 0.11);
        vec3 colForest = vec3(0.058, 0.142, 0.052);
        vec3 colBamboo = vec3(0.25, 0.31, 0.115);
        vec3 colAlpineRock = vec3(0.26, 0.252, 0.238);
        vec3 colMarbleCliff = vec3(0.40, 0.388, 0.365);

        vec3 groundCol;
        if (uAlpineBase > 1500.0) {
          float rel = hAbs - uAlpineBase;
          float meadowW = smoothstep(-280.0, 60.0, rel);
          float crestW = smoothstep(180.0, 480.0, rel);
          vec3 valley = mix(colForest * 1.06, colBamboo * 0.84, nMacro * 0.65);
          vec3 meadow = mix(colBamboo * 0.80, mix(colBamboo * 1.18, colDryGrass, nFine * 0.45), nMid);
          groundCol = mix(valley, meadow, meadowW);
          groundCol = mix(groundCol, colAlpineRock * (0.82 + 0.36 * nStrata), crestW * 0.74);
        } else if (uAlpineBase < 0.0) {
          // 大台北都會盆地建成區：有機不規則台灣都會航拍肌理（多尺度街廓屋頂色塊 + 公園綠斑 + 柔和街道紋理，徹底杜絕棋盤方格網）
          float cityBasin = (1.0 - smoothstep(11.0, 26.0, hAbs)) * smoothstep(0.8, 3.2, hAbs)
                          * (1.0 - smoothstep(5200.0, 7200.0, abs(vWPos.x)))
                          * (1.0 - smoothstep(4200.0, 5600.0, max(-vWPos.z - 2200.0, vWPos.z)));
          vec2 jitterPos = vWPos.xz + vec2(nMacro - 0.5, nMid - 0.5) * 42.0;
          vec2 cellId = floor(jitterPos / 78.0);
          float cellRnd = tHash(cellId);
          float cellRnd2 = tHash(cellId + vec2(17.3, 9.1));
          // 模擬台灣都市屋頂與街廓的多樣低飽和暖灰／米白／淺鐵皮綠／暗瀝青色調
          vec3 roofWarm = vec3(0.28, 0.265, 0.245);
          vec3 roofCool = vec3(0.21, 0.225, 0.245);
          vec3 roofTile = vec3(0.27, 0.23, 0.205);
          vec3 blockTint = mix(roofCool, roofWarm, cellRnd);
          blockTint = mix(blockTint, roofTile, smoothstep(0.65, 0.92, cellRnd2) * 0.45);

          // 柔和淡出的細碎街巷紋理（高空遠處自動融合成真實都市航拍顆粒，絕不形成僵硬棋盤線）
          vec2 fineUv = abs(fract(jitterPos / 39.0) - 0.5);
          float softAlley = (1.0 - smoothstep(0.02, 0.08, min(fineUv.x, fineUv.y))) * (0.28 * detailBlend + 0.12);
          vec3 urbanBase = mix(blockTint, colUrbanPave * 0.85, softAlley);
          // 河濱與大安森林公園式自然綠斑
          urbanBase = mix(urbanBase, colUrbanPark * 1.05, smoothstep(0.62, 0.78, nMid * 0.65 + nMacro * 0.35) * 0.52);
          urbanBase *= 0.86 + 0.24 * nMicro + 0.08 * nFine;

          float forestW = smoothstep(22.0, 145.0, hSea);
          vec3 subHill = mix(colLowGrass * 0.92, colForest * 1.15, forestW);
          groundCol = mix(subHill, urbanBase, cityBasin);
        } else {
          float sandW = 1.0 - smoothstep(1.2, 8.5, hSea);
          float forestW = smoothstep(28.0, 185.0, hSea);
          vec3 hillGrass = mix(colLowGrass * 0.86, mix(colLowGrass * 1.16, colDryGrass, nMacro * 0.5), nMid);
          vec3 forest = mix(colForest * 0.84, colForest * 1.26, nMid * 0.7 + nMicro * 0.3);
          groundCol = mix(hillGrass, forest, forestW);
          // 海岸潮間帶礁石與沙灘自然交錯
          vec3 shoreMix = mix(colSand * (0.86 + 0.24 * nMid), colAlpineRock * 0.85, smoothstep(0.48, 0.72, nMicro));
          groundCol = mix(groundCol, shoreMix, sandW);
        }

        // 陡峭山坡（>22°）自然露出寫實層狀板岩／大理石節理與碎石坡肌理，徹底告別光滑綠塑膠斜坡
        float cliffW = smoothstep(0.075, 0.30, slope);
        float screeW = smoothstep(0.04, 0.16, slope) * (1.0 - cliffW);
        vec3 cliff = mix(colAlpineRock * 0.88, colMarbleCliff, nStrata) * (0.72 + 0.48 * nMicro);
        groundCol = mix(groundCol, mix(groundCol, colAlpineRock, 0.45), screeW * nMicro);
        groundCol = mix(groundCol, cliff, cliffW * 0.95);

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
          float bCliff = smoothstep(0.075, 0.30, bSlope);
          float eps = 0.38;
          float hC = tMicroField(vWPos, bCliff);
          float hX = tMicroField(vWPos + vec3(eps, 0.0, 0.0), bCliff);
          float hZ = tMicroField(vWPos + vec3(0.0, 0.0, eps), bCliff);
          float amp = mix(0.32, 0.92, bCliff) * bWeight;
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
