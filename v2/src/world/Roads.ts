// 貼地寫實 3D 公路網格建構器：
// 512px 高解析瀝青骨材顆粒微紋理 + 切線空間瀝青法線貼圖（NormalMap）+ 車轍粗糙度圖 + 雙黃實線 + 白邊線 + 鋼護欄 + 6m 深插裙邊 + 跨海橋墩
import * as THREE from 'three';
import { hash2 } from '../core/math.ts';
import type { RoadPath } from './roadPath.ts';
import type { Heightfield } from './heightfield.ts';

function makeAsphaltTextures(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d')!;
  cCtx.fillStyle = '#2b2f36';
  cCtx.fillRect(0, 0, size, size);

  // 兩側混凝土排水路緣邊帶
  cCtx.fillStyle = '#6c727a';
  cCtx.fillRect(0, 0, 14, size);
  cCtx.fillRect(size - 14, 0, 14, size);

  const rghCanvas = document.createElement('canvas');
  rghCanvas.width = size;
  rghCanvas.height = size;
  const rCtx = rghCanvas.getContext('2d')!;
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  // 細密柏油碎石骨材顆粒
  for (let i = 0; i < 24000; i++) {
    const x = 14 + Math.random() * (size - 28);
    const y = Math.random() * size;
    const v = 30 + Math.floor(Math.random() * 34);
    cCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    cCtx.fillRect(x, y, 2, 2);

    const rv = 165 + Math.floor(Math.random() * 85);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  // 真實輪胎常壓車轍光澤帶（雨夜與黃昏逆光反射極為寫實）
  for (const cx of [0.24, 0.36, 0.64, 0.76]) {
    const g = rCtx.createLinearGradient(size * (cx - 0.06), 0, size * (cx + 0.06), 0);
    g.addColorStop(0, 'rgba(110,110,110,0)');
    g.addColorStop(0.5, 'rgba(85,85,85,0.55)');
    g.addColorStop(1, 'rgba(110,110,110,0)');
    rCtx.fillStyle = g;
    rCtx.fillRect(size * (cx - 0.06), 0, size * 0.12, size);
  }

  // 256x256 瀝青骨材凹凸法線貼圖
  const nSize = 256;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = nSize;
  nCanvas.height = nSize;
  const nCtx = nCanvas.getContext('2d')!;
  const img = nCtx.createImageData(nSize, nSize);
  for (let y = 0; y < nSize; y++) {
    for (let x = 0; x < nSize; x++) {
      const hL = hash2((x - 1 + nSize) % nSize, y);
      const hR = hash2((x + 1) % nSize, y);
      const hD = hash2(x, (y - 1 + nSize) % nSize);
      const hU = hash2(x, (y + 1) % nSize);
      const nx = (hL - hR) * 0.65;
      const ny = (hD - hU) * 0.65;
      const inv = 1 / Math.hypot(nx, ny, 1);
      const idx = (y * nSize + x) * 4;
      img.data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(3, 3);
  normalMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rghCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, normalMap, roughnessMap };
}

export class RoadSystem {
  readonly group = new THREE.Group();
  private readonly road: RoadPath;
  private readonly roadMat: THREE.MeshStandardMaterial;
  private readonly puddleUniform = { value: 0 };
  private readonly textures: {
    map: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  };
  private hwCars: THREE.InstancedMesh | null = null;
  private hwGlass: THREE.InstancedMesh | null = null;
  private hwWheels: THREE.InstancedMesh | null = null;
  private hwHeads: THREE.InstancedMesh | null = null;
  private hwTails: THREE.InstancedMesh | null = null;
  private readonly hwAgents: Array<{ s: number; speed: number; dir: 1 | -1; lane: number }> = [];
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(road: RoadPath, hf: Heightfield) {
    this.road = road;
    this.group.name = `Road_${road.id}`;
    this.textures = makeAsphaltTextures();
    this.roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.map,
      normalMap: this.textures.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: this.textures.roughnessMap,
      roughness: 0.82,
      metalness: 0.05,
      envMapIntensity: 1.05
    });
    // 動態天氣積水窪鏡面反射著色器：雨夜／濕滑時在車轍低窪處生成低粗糙度鏡面水窪倒影
    this.roadMat.onBeforeCompile = (shader) => {
      shader.uniforms.uPuddleWetness = this.puddleUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vRoadWorldPos;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vRoadWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uPuddleWetness;
           varying vec3 vRoadWorldPos;
           float roadHash(vec2 p) {
             p = fract(p * vec2(127.1, 311.7));
             p += dot(p, p + 19.19);
             return fract(p.x * p.y);
           }
           float roadNoise(vec2 p) {
             vec2 i = floor(p);
             vec2 f = fract(p);
             f = f * f * (3.0 - 2.0 * f);
             return mix(
               mix(roadHash(i), roadHash(i + vec2(1.0, 0.0)), f.x),
               mix(roadHash(i + vec2(0.0, 1.0)), roadHash(i + vec2(1.0, 1.0)), f.x),
               f.y
             );
           }`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           if (uPuddleWetness > 0.05) {
             float pn = roadNoise(vRoadWorldPos.xz * 0.055) * 0.62 + roadNoise(vRoadWorldPos.xz * 0.17) * 0.38;
             float puddle = smoothstep(0.56 - uPuddleWetness * 0.24, 0.70 - uPuddleWetness * 0.18, pn) * uPuddleWetness;
             roughnessFactor = mix(roughnessFactor, 0.03, puddle * 0.96);
             diffuseColor.rgb *= mix(1.0, 0.52, puddle);
             // 濕潤水窪微弱倒映路燈／紅燈籠暖光與天色波光（讓雨夜路面真實反光）
             float glint = roadNoise(vRoadWorldPos.xz * 0.34) * puddle;
             diffuseColor.rgb += vec3(0.14, 0.085, 0.055) * glint * smoothstep(0.45, 0.95, uPuddleWetness);
           }`
        );
    };
    const embMat = new THREE.MeshStandardMaterial({
      color: 0x4b4c47,
      roughness: 0.94,
      metalness: 0
    });
    const bridgeMat = new THREE.MeshStandardMaterial({
      color: 0x7e8690,
      roughness: 0.8,
      metalness: 0.08
    });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf0c243, roughness: 0.65, metalness: 0 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.65, metalness: 0 });
    const railMat = new THREE.MeshPhysicalMaterial({
      color: 0xd0d7e0,
      roughness: 0.36,
      metalness: 0.45,
      clearcoat: 0.35,
      envMapIntensity: 0.85
    });
    const reflectorMat = new THREE.MeshBasicMaterial({ color: 0xffa633 });

    this.disposables.push(
      this.textures.map,
      this.textures.normalMap,
      this.textures.roughnessMap,
      this.roadMat,
      embMat,
      bridgeMat,
      yellowMat,
      whiteMat,
      railMat,
      reflectorMat
    );

    const segs = road.segments;
    const hw = road.halfWidth;
    const roadPos: number[] = [];
    const roadUv: number[] = [];
    const embPos: number[] = [];
    const yelPos: number[] = [];
    const whtPos: number[] = [];
    const redStripPos: number[] = [];
    const jointPos: number[] = [];
    const bridgeWallPos: number[] = [];
    const deckUnderPos: number[] = [];

    const pushQuad = (
      arr: number[],
      p0: [number, number, number],
      p1: [number, number, number],
      p2: [number, number, number],
      p3: [number, number, number]
    ) => {
      arr.push(
        p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2],
        p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]
      );
    };

    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const lx0 = s.ax - s.nx * hw;
      const lz0 = s.az - s.nz * hw;
      const rx0 = s.ax + s.nx * hw;
      const rz0 = s.az + s.nz * hw;
      const lx1 = s.bx - s.nx * hw;
      const lz1 = s.bz - s.nz * hw;
      const rx1 = s.bx + s.nx * hw;
      const rz1 = s.bz + s.nz * hw;

      pushQuad(
        roadPos,
        [lx0, s.ay, lz0],
        [rx0, s.ay, rz0],
        [rx1, s.by, rz1],
        [lx1, s.by, lz1]
      );
      const v0 = s.s0 / 8;
      const v1 = s.s1 / 8;
      roadUv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);

      if (s.elevated) {
        const d = 1.65;
        pushQuad(
          deckUnderPos,
          [lx0, s.ay - 0.02, lz0],
          [lx0, s.ay - d, lz0],
          [lx1, s.by - d, lz1],
          [lx1, s.by - 0.02, lz1]
        );
        pushQuad(
          deckUnderPos,
          [rx0, s.ay - 0.02, rz0],
          [rx1, s.by - 0.02, rz1],
          [rx1, s.by - d, rz1],
          [rx0, s.ay - d, rz0]
        );
        pushQuad(
          deckUnderPos,
          [rx0, s.ay - d, rz0],
          [lx0, s.ay - d, lz0],
          [lx1, s.by - d, lz1],
          [rx1, s.by - d, rz1]
        );
        // 高架橋兩側厚實混凝土防撞護欄牆（紐澤西護欄感）
        const wH = 0.92;
        const wT = 0.36;
        for (const side of [-1, 1]) {
          const inOff = (hw - wT) * side;
          const outOff = (hw + 0.08) * side;
          const aInX = s.ax + s.nx * inOff, aInZ = s.az + s.nz * inOff;
          const aOutX = s.ax + s.nx * outOff, aOutZ = s.az + s.nz * outOff;
          const bInX = s.bx + s.nx * inOff, bInZ = s.bz + s.nz * inOff;
          const bOutX = s.bx + s.nx * outOff, bOutZ = s.bz + s.nz * outOff;
          // 頂面
          pushQuad(
            bridgeWallPos,
            [aInX, s.ay + wH, aInZ],
            [aOutX, s.ay + wH, aOutZ],
            [bOutX, s.by + wH, bOutZ],
            [bInX, s.by + wH, bInZ]
          );
          // 內側面（面對車道）
          if (side > 0) {
            pushQuad(bridgeWallPos, [aInX, s.ay, aInZ], [aInX, s.ay + wH, aInZ], [bInX, s.by + wH, bInZ], [bInX, s.by, bInZ]);
            pushQuad(bridgeWallPos, [aOutX, s.ay + wH, aOutZ], [aOutX, s.ay, aOutZ], [bOutX, s.by, bOutZ], [bOutX, s.by + wH, bOutZ]);
          } else {
            pushQuad(bridgeWallPos, [aInX, s.ay + wH, aInZ], [aInX, s.ay, aInZ], [bInX, s.by, bInZ], [bInX, s.by + wH, bInZ]);
            pushQuad(bridgeWallPos, [aOutX, s.ay, aOutZ], [aOutX, s.ay + wH, aOutZ], [bOutX, s.by + wH, bOutZ], [bOutX, s.by, bOutZ]);
          }
        }
        // 每 36m 一條金屬齒狀橋面伸縮縫
        if (i % 3 === 0) {
          const jL = 0.42;
          const jx0 = s.ax - s.nx * (hw - 0.35), jz0 = s.az - s.nz * (hw - 0.35);
          const jx1 = s.ax + s.nx * (hw - 0.35), jz1 = s.az + s.nz * (hw - 0.35);
          pushQuad(
            jointPos,
            [jx0, s.ay + 0.032, jz0],
            [jx1, s.ay + 0.032, jz1],
            [jx1 + s.ux * jL, s.ay + 0.032, jz1 + s.uz * jL],
            [jx0 + s.ux * jL, s.ay + 0.032, jz0 + s.uz * jL]
          );
        }
      } else {
        const out = road.shoulderWidth + 1.8;
        const drop = 6.0;
        pushQuad(
          embPos,
          [lx0, s.ay - 0.02, lz0],
          [lx0 - s.nx * out, s.ay - drop, lz0 - s.nz * out],
          [lx1 - s.nx * out, s.by - drop, lz1 - s.nz * out],
          [lx1, s.by - 0.02, lz1]
        );
        pushQuad(
          embPos,
          [rx0, s.ay - 0.02, rz0],
          [rx1, s.by - 0.02, rz1],
          [rx1 + s.nx * out, s.by - drop, rz1 + s.nz * out],
          [rx0 + s.nx * out, s.ay - drop, rz0 + s.nz * out]
        );
      }

      for (const off of [-0.17, 0.17]) {
        const c0 = off - 0.055;
        const c1 = off + 0.055;
        pushQuad(
          yelPos,
          [s.ax + s.nx * c0, s.ay + 0.035, s.az + s.nz * c0],
          [s.ax + s.nx * c1, s.ay + 0.035, s.az + s.nz * c1],
          [s.bx + s.nx * c1, s.by + 0.035, s.bz + s.nz * c1],
          [s.bx + s.nx * c0, s.by + 0.035, s.bz + s.nz * c0]
        );
      }

      const edgeOff = hw - 0.42;
      for (const off of [-edgeOff, edgeOff]) {
        const c0 = off - 0.075;
        const c1 = off + 0.075;
        pushQuad(
          whtPos,
          [s.ax + s.nx * c0, s.ay + 0.035, s.az + s.nz * c0],
          [s.ax + s.nx * c1, s.ay + 0.035, s.az + s.nz * c1],
          [s.bx + s.nx * c1, s.by + 0.035, s.bz + s.nz * c1],
          [s.bx + s.nx * c0, s.by + 0.035, s.bz + s.nz * c0]
        );
      }

      // 急彎前自動鋪設台灣公路紅白警示減速震動標線（Rumble Strips）
      if (i > 0 && i < segs.length - 1 && i % 2 === 0) {
        const prev = segs[i - 1];
        const curv = Math.abs(prev.ux * s.uz - prev.uz * s.ux);
        if (curv > 0.048) {
          for (let r = 0; r < 3; r++) {
            const t0 = r * 0.28 + 0.08;
            const t1 = t0 + 0.09;
            const ax = s.ax + (s.bx - s.ax) * t0;
            const az = s.az + (s.bz - s.az) * t0;
            const ay = s.ay + (s.by - s.ay) * t0 + 0.038;
            const bx = s.ax + (s.bx - s.ax) * t1;
            const bz = s.az + (s.bz - s.az) * t1;
            const by = s.ay + (s.by - s.ay) * t1 + 0.038;
            const rw = hw - 0.65;
            pushQuad(
              redStripPos,
              [ax - s.nx * rw, ay, az - s.nz * rw],
              [ax + s.nx * rw, ay, az + s.nz * rw],
              [bx + s.nx * rw, by, bz + s.nz * rw],
              [bx - s.nx * rw, by, bz - s.nz * rw]
            );
          }
        }
      }
    }

    const addGeo = (pos: number[], mat: THREE.Material, uv?: number[], cast = false, recv = true) => {
      if (!pos.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      this.disposables.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = recv;
      this.group.add(mesh);
    };

    const redStripMat = new THREE.MeshStandardMaterial({ color: 0xc93b34, roughness: 0.72, metalness: 0.02 });
    const jointMat = new THREE.MeshStandardMaterial({ color: 0x3f4650, roughness: 0.45, metalness: 0.65 });
    const bridgeWallMat = new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.82, metalness: 0.06 });
    this.disposables.push(redStripMat, jointMat, bridgeWallMat);

    addGeo(roadPos, this.roadMat, roadUv, false, true);
    addGeo(embPos, embMat, undefined, false, true);
    addGeo(deckUnderPos, bridgeMat, undefined, true, true);
    addGeo(bridgeWallPos, bridgeWallMat, undefined, true, true);
    addGeo(jointPos, jointMat, undefined, false, true);
    addGeo(yelPos, yellowMat, undefined, false, false);
    addGeo(whtPos, whiteMat, undefined, false, false);
    addGeo(redStripPos, redStripMat, undefined, false, false);

    // 都會區四車道大道：鋪設兩側立體花崗石人行道與路緣石、車道白色虛線、雙臂現代路燈與台灣綠底方向指示龍門架
    const isUrbanBoulevard = road.halfWidth >= 7.5;
    if (isUrbanBoulevard) {
      const swPos: number[] = [];
      const dashPos: number[] = [];
      const swW = 2.8;
      const curbH = 0.17;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        // 四車道分隔白虛線（偶數段繪製）
        if (i % 2 === 0) {
          for (const laneOff of [-hw * 0.48, hw * 0.48]) {
            const c0 = laneOff - 0.06;
            const c1 = laneOff + 0.06;
            pushQuad(
              dashPos,
              [s.ax + s.nx * c0, s.ay + 0.032, s.az + s.nz * c0],
              [s.ax + s.nx * c1, s.ay + 0.032, s.az + s.nz * c1],
              [s.bx + s.nx * c1, s.by + 0.032, s.bz + s.nz * c1],
              [s.bx + s.nx * c0, s.by + 0.032, s.bz + s.nz * c0]
            );
          }
        }
        // 左右兩側立體人行道頂面與路緣石立面
        for (const side of [-1, 1]) {
          const inOff = side * hw;
          const outOff = side * (hw + swW);
          const ix0 = s.ax + s.nx * inOff, iz0 = s.az + s.nz * inOff;
          const ox0 = s.ax + s.nx * outOff, oz0 = s.az + s.nz * outOff;
          const ix1 = s.bx + s.nx * inOff, iz1 = s.bz + s.nz * inOff;
          const ox1 = s.bx + s.nx * outOff, oz1 = s.bz + s.nz * outOff;
          if (side > 0) {
            pushQuad(swPos, [ix0, s.ay + curbH, iz0], [ox0, s.ay + curbH, oz0], [ox1, s.by + curbH, oz1], [ix1, s.by + curbH, iz1]);
            pushQuad(swPos, [ix0, s.ay, iz0], [ix0, s.ay + curbH, iz0], [ix1, s.by + curbH, iz1], [ix1, s.by, iz1]);
          } else {
            pushQuad(swPos, [ox0, s.ay + curbH, oz0], [ix0, s.ay + curbH, iz0], [ix1, s.by + curbH, iz1], [ox1, s.by + curbH, oz1]);
            pushQuad(swPos, [ix1, s.by, iz1], [ix1, s.by + curbH, iz1], [ix0, s.ay + curbH, iz0], [ix0, s.ay, iz0]);
          }
        }
      }
      const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x8e949c, roughness: 0.85, metalness: 0.04 });
      this.disposables.push(sidewalkMat);
      addGeo(swPos, sidewalkMat, undefined, false, true);
      addGeo(dashPos, whiteMat, undefined, false, false);

      // 都會大道現代銀灰路燈桿列與台灣綠底白字方向指示龍門架
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.62 });
      const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff1cf });
      const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 9.2, 8);
      const armGeo = new THREE.BoxGeometry(2.4, 0.12, 0.14);
      const lampHeadGeo = new THREE.BoxGeometry(0.65, 0.14, 0.28);
      this.disposables.push(poleMat, lampGlowMat, poleGeo, armGeo, lampHeadGeo);

      const lampStep = 4;
      const lampTotal = Math.ceil(segs.length / lampStep) * 2;
      const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampTotal);
      const armInst = new THREE.InstancedMesh(armGeo, poleMat, lampTotal);
      const headInst = new THREE.InstancedMesh(lampHeadGeo, lampGlowMat, lampTotal);
      const dL = new THREE.Object3D();
      let lCount = 0;
      for (let i = 0; i < segs.length; i += lampStep) {
        const s = segs[i];
        const yaw = Math.atan2(s.ux, s.uz);
        for (const side of [-1, 1]) {
          const px = s.ax + s.nx * side * (hw + 0.75);
          const pz = s.az + s.nz * side * (hw + 0.75);
          dL.position.set(px, s.ay + 4.6, pz);
          dL.rotation.set(0, yaw, 0);
          dL.updateMatrix();
          poleInst.setMatrixAt(lCount, dL.matrix);

          dL.position.set(px - s.nx * side * 1.1, s.ay + 9.05, pz - s.nz * side * 1.1);
          dL.rotation.set(0, yaw + Math.PI * 0.5, 0);
          dL.updateMatrix();
          armInst.setMatrixAt(lCount, dL.matrix);

          dL.position.set(px - s.nx * side * 2.05, s.ay + 8.95, pz - s.nz * side * 2.05);
          dL.updateMatrix();
          headInst.setMatrixAt(lCount, dL.matrix);
          lCount++;
        }
      }
      poleInst.count = armInst.count = headInst.count = lCount;
      poleInst.instanceMatrix.needsUpdate = true;
      armInst.instanceMatrix.needsUpdate = true;
      headInst.instanceMatrix.needsUpdate = true;
      this.group.add(poleInst, armInst, headInst);

      // 台灣標準綠底白字交通指示龍門架
      const gantryLabels = [
        '↑ 信義商圈 · 台北 101   ｜   仁愛圓環 ↗',
        '↑ 松山機場 RCSS   ｜   敦化北路林蔭大道 ↑',
        '↑ 大直橋 · 美麗華   ｜   內湖園區 ↗',
        '↑ 圓山大飯店   ｜   中山北路大道 ↑'
      ];
      const signMats = gantryLabels.map((txt) => {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 112;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#0c6b45';
        ctx.fillRect(0, 0, 512, 112);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 6;
        ctx.strokeRect(6, 6, 500, 100);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px "Noto Sans TC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, 256, 58);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
        this.disposables.push(tex, m);
        return m;
      });
      const gStep = Math.max(24, Math.floor(segs.length / 10));
      let gIdx = 0;
      for (let i = 10; i < segs.length - 6; i += gStep) {
        const s = segs[i];
        const gGrp = new THREE.Group();
        gGrp.position.set(s.ax, s.ay, s.az);
        gGrp.rotation.y = Math.atan2(s.ux, s.uz);
        const spanW = hw * 2 + 1.8;
        for (const side of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 7.6, 8), poleMat);
          leg.position.set(side * (hw + 0.9), 3.8, 0);
          gGrp.add(leg);
        }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.28, 0.28), poleMat);
        beam.position.y = 7.3;
        const board = new THREE.Mesh(new THREE.BoxGeometry(Math.min(13.5, spanW - 2.4), 2.15, 0.16), signMats[gIdx % signMats.length]);
        board.position.y = 7.1;
        gGrp.add(beam, board);
        this.group.add(gGrp);
        gIdx++;
      }
    } else {
      const dummy = new THREE.Object3D();
      const railGeo = new THREE.BoxGeometry(0.16, 0.36, 1.0);
      const postGeo = new THREE.BoxGeometry(0.12, 0.92, 0.12);
      const refGeo = new THREE.BoxGeometry(0.08, 0.14, 0.08);
      this.disposables.push(railGeo, postGeo, refGeo);

      const railInst = new THREE.InstancedMesh(railGeo, railMat, segs.length * 2);
      const postInst = new THREE.InstancedMesh(postGeo, railMat, segs.length * 2);
      const refInst = new THREE.InstancedMesh(refGeo, reflectorMat, segs.length * 2);
      let rIdx = 0;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const mx = (s.ax + s.bx) * 0.5;
        const my = (s.ay + s.by) * 0.5;
        const mz = (s.az + s.bz) * 0.5;
        const yaw = Math.atan2(s.ux, s.uz);
        const pitch = -Math.atan2(s.by - s.ay, s.len);
        for (const side of [-1, 1]) {
          const px = mx + s.nx * side * (hw + 0.22);
          const pz = mz + s.nz * side * (hw + 0.22);
          dummy.position.set(px, my + 0.62, pz);
          dummy.rotation.set(pitch, yaw, 0, 'YXZ');
          dummy.scale.set(1, 1, s.len + 0.35);
          dummy.updateMatrix();
          railInst.setMatrixAt(rIdx, dummy.matrix);

          dummy.position.set(s.ax + s.nx * side * (hw + 0.26), s.ay + 0.34, s.az + s.nz * side * (hw + 0.26));
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          postInst.setMatrixAt(rIdx, dummy.matrix);

          dummy.position.set(s.ax + s.nx * side * (hw + 0.14), s.ay + 0.68, s.az + s.nz * side * (hw + 0.14));
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          refInst.setMatrixAt(rIdx, dummy.matrix);
          rIdx++;
        }
      }
      railInst.instanceMatrix.needsUpdate = true;
      postInst.instanceMatrix.needsUpdate = true;
      refInst.instanceMatrix.needsUpdate = true;
      this.group.add(railInst, postInst, refInst);

      // 山海彎道外側自動佈設台灣公路黃底黑箭頭反光彎道導標牌（預警前方彎道方向）
      const chevTex = (() => {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 0, 128, 128);
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.moveTo(28, 16);
        ctx.lineTo(72, 16);
        ctx.lineTo(106, 64);
        ctx.lineTo(72, 112);
        ctx.lineTo(28, 112);
        ctx.lineTo(62, 64);
        ctx.closePath();
        ctx.fill();
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      })();
      const chevMat = new THREE.MeshStandardMaterial({ map: chevTex, roughness: 0.35 });
      const chevGeo = new THREE.BoxGeometry(0.92, 0.92, 0.08);
      const chevPts: { x: number; y: number; z: number; yaw: number }[] = [];
      for (let i = 1; i < segs.length - 1; i += 2) {
        const prev = segs[i - 1];
        const cur = segs[i];
        const cross = prev.ux * cur.uz - prev.uz * cur.ux;
        if (Math.abs(cross) > 0.038) {
          const outSide = cross > 0 ? -1 : 1;
          chevPts.push({
            x: cur.ax + cur.nx * outSide * (hw + 0.55),
            y: cur.ay + 1.35,
            z: cur.az + cur.nz * outSide * (hw + 0.55),
            yaw: Math.atan2(cur.ux, cur.uz)
          });
        }
      }
      if (chevPts.length) {
        const chevInst = new THREE.InstancedMesh(chevGeo, chevMat, chevPts.length);
        for (let i = 0; i < chevPts.length; i++) {
          const cp = chevPts[i];
          dummy.position.set(cp.x, cp.y, cp.z);
          dummy.rotation.set(0, cp.yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          chevInst.setMatrixAt(i, dummy.matrix);
        }
        chevInst.instanceMatrix.needsUpdate = true;
        this.group.add(chevInst);
      }
      this.disposables.push(chevTex, chevMat, chevGeo);
    }

    this.initHighwayTraffic();

    // 跨海高架橋墩 + 頂部混凝土承重蓋梁橫梁（Pier Cap）
    const dummyPier = new THREE.Object3D();
    const pierGeo = new THREE.CylinderGeometry(1.15, 1.45, 1, 12);
    const capGeo = new THREE.BoxGeometry(hw * 1.92, 1.45, 2.6);
    this.disposables.push(pierGeo, capGeo);
    const pierPositions: { x: number; topY: number; botY: number; z: number }[] = [];
    const capPositions: { x: number; y: number; z: number; yaw: number }[] = [];
    for (let i = 0; i < segs.length; i += 3) {
      const s = segs[i];
      if (!s.elevated) continue;
      capPositions.push({
        x: s.ax,
        y: s.ay - 1.55,
        z: s.az,
        yaw: Math.atan2(s.ux, s.uz)
      });
      for (const side of [-1, 1]) {
        const px = s.ax + s.nx * side * (hw * 0.56);
        const pz = s.az + s.nz * side * (hw * 0.56);
        const botY = Math.min(hf.sample(px, pz) - 4, -8);
        pierPositions.push({ x: px, topY: s.ay - 1.9, botY, z: pz });
      }
    }
    if (pierPositions.length) {
      const piers = new THREE.InstancedMesh(pierGeo, bridgeMat, pierPositions.length);
      for (let i = 0; i < pierPositions.length; i++) {
        const p = pierPositions[i];
        const h = Math.max(4, p.topY - p.botY);
        dummyPier.position.set(p.x, p.botY + h * 0.5, p.z);
        dummyPier.rotation.set(0, 0, 0);
        dummyPier.scale.set(1, h, 1);
        dummyPier.updateMatrix();
        piers.setMatrixAt(i, dummyPier.matrix);
      }
      piers.instanceMatrix.needsUpdate = true;
      piers.castShadow = true;
      piers.receiveShadow = true;
      this.group.add(piers);
    }
    if (capPositions.length) {
      const caps = new THREE.InstancedMesh(capGeo, bridgeMat, capPositions.length);
      for (let i = 0; i < capPositions.length; i++) {
        const c = capPositions[i];
        dummyPier.position.set(c.x, c.y, c.z);
        dummyPier.rotation.set(0, c.yaw, 0);
        dummyPier.scale.set(1, 1, 1);
        dummyPier.updateMatrix();
        caps.setMatrixAt(i, dummyPier.matrix);
      }
      caps.instanceMatrix.needsUpdate = true;
      caps.receiveShadow = true;
      this.group.add(caps);
    }
  }

  /** 全線閉合環道雙向立體轎車車流（獨立金屬車身、深色反光玻璃座艙、四顆黑輪與前後雙燈） */
  private initHighwayTraffic(): void {
    if (this.road.totalLength < 600) return;
    const count = Math.min(44, Math.max(18, Math.round(this.road.totalLength / 450)));

    // 合併標準雙層車身（下盤引擎蓋／行李箱 + 上車頂）
    const mergeBoxes = (boxes: Array<[number, number, number, number, number, number]>): THREE.BufferGeometry => {
      const pos: number[] = [];
      const nor: number[] = [];
      for (const [w, h, d, ox, oy, oz] of boxes) {
        const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
        g.translate(ox, oy, oz);
        const p = g.attributes.position.array as Float32Array;
        const n = g.attributes.normal.array as Float32Array;
        for (let i = 0; i < p.length; i++) {
          pos.push(p[i]);
          nor.push(n[i]);
        }
        g.dispose();
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      return out;
    };

    const carGeo = mergeBoxes([
      [1.82, 0.56, 4.35, 0, 0.56, 0], // 主車身腰線
      [1.48, 0.44, 2.05, 0, 1.04, -0.18] // 上層車頂
    ]);
    const glassGeo = mergeBoxes([
      [1.54, 0.36, 1.82, 0, 1.02, -0.16], // 側窗帶
      [1.42, 0.36, 2.18, 0, 1.01, -0.16] // 前後擋風玻璃
    ]);
    const wheelGeo = mergeBoxes([
      [0.24, 0.62, 0.62, -0.88, 0.32, 1.32],
      [0.24, 0.62, 0.62, 0.88, 0.32, 1.32],
      [0.24, 0.62, 0.62, -0.88, 0.32, -1.32],
      [0.24, 0.62, 0.62, 0.88, 0.32, -1.32]
    ]);
    const headGeo = mergeBoxes([
      [0.36, 0.16, 0.08, -0.62, 0.64, 2.19],
      [0.36, 0.16, 0.08, 0.62, 0.64, 2.19]
    ]);
    const tailGeo = mergeBoxes([
      [0.44, 0.15, 0.08, -0.58, 0.68, -2.19],
      [0.44, 0.15, 0.08, 0.58, 0.68, -2.19]
    ]);

    const carMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x111926, roughness: 0.12, metalness: 0.65 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.85, metalness: 0.1 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2824 });

    this.hwCars = new THREE.InstancedMesh(carGeo, carMat, count);
    this.hwGlass = new THREE.InstancedMesh(glassGeo, glassMat, count);
    this.hwWheels = new THREE.InstancedMesh(wheelGeo, wheelMat, count);
    this.hwHeads = new THREE.InstancedMesh(headGeo, headMat, count);
    this.hwTails = new THREE.InstancedMesh(tailGeo, tailMat, count);
    for (const m of [this.hwCars, this.hwGlass, this.hwWheels, this.hwHeads, this.hwTails]) {
      m.frustumCulled = false;
    }

    const colors = [0xe8b008, 0xd8dee9, 0x3b4758, 0xb91c1c, 0x1e40af, 0x94a3b8, 0x2f3742];
    const col = new THREE.Color();
    const isWide = this.road.halfWidth >= 7.5;
    for (let i = 0; i < count; i++) {
      col.setHex(colors[i % colors.length]);
      this.hwCars.setColorAt(i, col);
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const lane = isWide ? (i % 4 < 2 ? 2.4 : 5.4) : Math.min(2.45, this.road.halfWidth * 0.46);
      this.hwAgents.push({
        s: ((i + 0.5) / count) * this.road.totalLength,
        speed: (isWide ? 15 : 13) + (i % 5) * 1.9,
        dir,
        lane
      });
    }
    if (this.hwCars.instanceColor) this.hwCars.instanceColor.needsUpdate = true;
    this.group.add(this.hwCars, this.hwGlass, this.hwWheels, this.hwHeads, this.hwTails);
    this.disposables.push(carGeo, glassGeo, wheelGeo, headGeo, tailGeo, carMat, glassMat, wheelMat, headMat, tailMat);
    this.update(0);
  }

  update(dt: number): void {
    if (!this.hwCars || !this.hwGlass || !this.hwWheels || !this.hwHeads || !this.hwTails) return;
    const total = this.road.totalLength;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.hwAgents.length; i++) {
      const ag = this.hwAgents[i];
      ag.s = (((ag.s + ag.dir * ag.speed * dt) % total) + total) % total;
      const p = this.road.pointAt(ag.s);
      const fx = Math.sin(p.heading) * ag.dir;
      const fz = -Math.cos(p.heading) * ag.dir;
      const rx = Math.cos(p.heading) * ag.dir;
      const rz = Math.sin(p.heading) * ag.dir;
      const cx = p.x + rx * ag.lane;
      const cz = p.z + rz * ag.lane;
      const yaw = Math.atan2(fx, fz);

      dummy.position.set(cx, p.y + 0.01, cz);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      this.hwCars.setMatrixAt(i, dummy.matrix);
      this.hwGlass.setMatrixAt(i, dummy.matrix);
      this.hwWheels.setMatrixAt(i, dummy.matrix);
      this.hwHeads.setMatrixAt(i, dummy.matrix);
      this.hwTails.setMatrixAt(i, dummy.matrix);
    }
    this.hwCars.instanceMatrix.needsUpdate = true;
    this.hwGlass.instanceMatrix.needsUpdate = true;
    this.hwWheels.instanceMatrix.needsUpdate = true;
    this.hwHeads.instanceMatrix.needsUpdate = true;
    this.hwTails.instanceMatrix.needsUpdate = true;
  }

  setWetness(wetness: number): void {
    this.puddleUniform.value = THREE.MathUtils.clamp(wetness, 0, 1);
    this.roadMat.roughness = THREE.MathUtils.lerp(0.84, 0.18, wetness);
    this.roadMat.metalness = THREE.MathUtils.lerp(0.03, 0.28, wetness);
    this.roadMat.envMapIntensity = THREE.MathUtils.lerp(0.65, 1.62, wetness);
    this.roadMat.color.setScalar(THREE.MathUtils.lerp(0.96, 0.56, wetness));
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
