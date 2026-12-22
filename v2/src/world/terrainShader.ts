// 陸空雙層地形 PBR 著色器：
// 高空（AGL > 900m）呈現清晰航拍色帶與大氣層次；
// 低空與地面駕駛平滑過渡為海拔／坡度程序化 PBR（海岸沙灘、翠綠丘陵、深綠針葉林、合歡山箭竹草甸、大理石岩壁 + 雨夜濕潤反射）
import * as THREE from 'three';

export interface TerrainShaderUniforms {
  uAgl: { value: number };
  uWetness: { value: number };
  uOceanLevel: { value: number };
  uAlpineBase: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uAmbientLift: { value: number };
}

export function createTerrainMaterial(uniforms: TerrainShaderUniforms): THREE.MeshStandardMaterial {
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
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float hAbs = vWPos.y;
        float hSea = hAbs - uOceanLevel;
        float slope = 1.0 - clamp(vWNorm.y, 0.0, 1.0);
        float camDist = length(vViewPosition);

        // 陸空雙層切換權重：地面/低空 = 1.0，AGL > 900m 漸入高空航拍融合層
        float detailBlend = 1.0 - smoothstep(180.0, 960.0, uAgl);
        float closeMask = 1.0 - smoothstep(280.0, 2200.0, camDist);

        // 多尺度抗重複程序化紋理（無衛星像素發糊）
        float nMacro = tFbm(vWPos.xz * 0.0022);
        float nMid = tFbm(vWPos.xz * 0.018);
        float nMicro = tFbm(vWPos.xz * 0.14);
        float nStrata = tNoise(vec2(vWPos.y * 0.11 + nMacro * 3.0, (vWPos.x + vWPos.z) * 0.012));

        // 台灣垂直海拔色帶（相對於高山基準 uAlpineBase 或海平面）
        vec3 colSand = vec3(0.42, 0.37, 0.25);
        vec3 colLowGrass = vec3(0.16, 0.28, 0.10);
        vec3 colForest = vec3(0.065, 0.15, 0.058);
        vec3 colBamboo = vec3(0.28, 0.33, 0.125); // 合歡山橄欖綠箭竹草甸
        vec3 colAlpineRock = vec3(0.27, 0.26, 0.245);
        vec3 colMarbleCliff = vec3(0.35, 0.34, 0.32);

        vec3 groundCol;
        if (uAlpineBase > 1500.0) {
          // 高山景觀（武嶺 3275m）：深綠谷林 → 橄欖綠箭竹草坡 → 灰褐岩峰
          float rel = hAbs - uAlpineBase;
          float meadowW = smoothstep(-280.0, 60.0, rel);
          float crestW = smoothstep(220.0, 560.0, rel);
          vec3 valley = mix(colForest * 1.08, colBamboo * 0.85, nMacro * 0.65);
          vec3 meadow = mix(colBamboo * 0.82, colBamboo * 1.18, nMid);
          groundCol = mix(valley, meadow, meadowW);
          groundCol = mix(groundCol, colAlpineRock * (0.85 + 0.3 * nStrata), crestW * 0.65);
        } else {
          // 盆地與海岸景觀（松山 / 九份 / 太麻里）
          float sandW = 1.0 - smoothstep(1.2, 8.5, hSea);
          float forestW = smoothstep(45.0, 220.0, hSea);
          vec3 hillGrass = mix(colLowGrass * 0.86, colLowGrass * 1.2, nMacro);
          vec3 forest = mix(colForest * 0.85, colForest * 1.25, nMid);
          groundCol = mix(hillGrass, forest, forestW);
          groundCol = mix(groundCol, colSand * (0.88 + 0.22 * nMid), sandW);
          // 台北盆地低窪區域加入有機柔和街區色塊（取代棋盤格紋）
          if (uAlpineBase < 0.0 && hSea > 1.0 && hSea < 26.0) {
            float blockA = tFbm(vWPos.xz * 0.012);
            float blockB = tNoise(vWPos.xz * 0.045);
            float cityPatch = smoothstep(0.28, 0.68, nMacro + 0.25) * (1.0 - smoothstep(1800.0, 3600.0, length(vWPos.xz)));
            vec3 urbanCol = mix(vec3(0.20, 0.23, 0.19), vec3(0.32, 0.31, 0.29), smoothstep(0.32, 0.68, blockA * 0.6 + blockB * 0.4));
            groundCol = mix(groundCol, urbanCol, cityPatch * 0.72);
          }
        }

        // 陡峭岩壁自動露出層狀岩紋
        float cliffW = smoothstep(0.22, 0.52, slope);
        vec3 cliff = mix(colAlpineRock, colMarbleCliff, nStrata) * (0.82 + 0.32 * nMicro);
        groundCol = mix(groundCol, cliff, cliffW * 0.92);

        // 微細節浮雕增強（徹底告別近景發糊）
        float microGain = mix(1.0, 0.78 + 0.44 * nMicro + 0.16 * (nMid - 0.5), closeMask * detailBlend);
        groundCol *= microGain;

        // 高空航拍層：柔和的大尺度地貌對比與微藍大氣通透感
        vec3 aerialCol = mix(colForest * 0.9, colLowGrass * 1.1, nMacro * 0.8 + 0.2);
        aerialCol = mix(aerialCol, colAlpineRock, cliffW * 0.65);
        vec3 finalAlbedo = mix(aerialCol, groundCol, 0.35 + 0.65 * detailBlend);

        // 雨夜微濕暗化效果
        finalAlbedo *= mix(1.0, 0.72, uWetness * 0.65);
        // 夜晚適度提亮環境底色，避免地形完全死黑
        finalAlbedo += vec3(0.018, 0.024, 0.032) * uAmbientLift;

        diffuseColor.rgb = finalAlbedo;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float tSlopeR = 1.0 - clamp(vWNorm.y, 0.0, 1.0);
        float tBaseR = mix(0.92, 0.78, smoothstep(0.25, 0.55, tSlopeR));
        roughnessFactor = mix(tBaseR, 0.24, uWetness * 0.78);`
      );
  };

  mat.customProgramCacheKey = () => 'skybound-v2-dual-terrain';
  return mat;
}
