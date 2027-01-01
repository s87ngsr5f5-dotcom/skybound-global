// 大氣散射天空（Three r188 Sky 含動態雲層）、PMREM 環境光照、3D 星空銀河、月亮、雲海、雨絲與十分天燈
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { DEG2RAD, hash2 } from '../core/math.ts';
import type { AtmospherePreset } from './presets.ts';

function makeSoftCircleTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class AtmosphereSystem {
  readonly group = new THREE.Group();
  readonly sky: Sky;
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly sunDir = new THREE.Vector3(0.5, 0.4, 0.5).normalize();

  private readonly stars: THREE.Points;
  private readonly sunOrb: THREE.Sprite;
  private readonly moon: THREE.Sprite;
  private readonly cloudSea: THREE.Mesh;
  private readonly volClouds: THREE.Mesh;
  private readonly volCloudUniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uCoverage: { value: number };
    uLightColor: { value: THREE.Color };
    uShadowColor: { value: THREE.Color };
    uOpacity: { value: number };
  };
  private readonly rainLines: THREE.LineSegments;
  private readonly rainPositions: Float32Array;
  private readonly skyLanterns: THREE.InstancedMesh;
  private readonly lanternSeeds: { angle: number; r: number; h0: number; spd: number; ph: number }[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];

  private pmremRT: THREE.WebGLRenderTarget | null = null;
  private elapsed = 0;
  private preset: AtmospherePreset;

  constructor(initial: AtmospherePreset, shadowMapSize: number) {
    this.preset = initial;
    this.group.name = 'Atmosphere';

    // 1. Preetham 大氣散射天空 + 動態雲層 + HDR 高光軟肩壓縮（徹底消除太陽周邊慘白過曝大光斑）
    this.sky = new Sky();
    this.sky.scale.setScalar(26000);
    const skyMat = this.sky.material;
    skyMat.fragmentShader = skyMat.fragmentShader.replace(
      '#include <dithering_fragment>',
      `// 柔和壓縮太陽方向超高 HDR 峰值，保留蔚藍天頂與琥珀晚霞色彩飽和度，杜絕整片天空燒成死白
       gl_FragColor.rgb = (gl_FragColor.rgb * 0.92) / (vec3(1.0) + gl_FragColor.rgb * 0.64);
       #include <dithering_fragment>`
    );
    skyMat.needsUpdate = true;
    this.group.add(this.sky);

    // 1b. 溫潤柔和暖金太陽圓盤 Sprite（取代刺眼過曝白斑，直視亦柔和舒適）
    const sunTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(64, 64, 3, 64, 64, 62);
      g.addColorStop(0, 'rgba(255, 244, 214, 0.92)');
      g.addColorStop(0.22, 'rgba(255, 206, 132, 0.72)');
      g.addColorStop(0.55, 'rgba(255, 158, 82, 0.22)');
      g.addColorStop(1, 'rgba(255, 130, 60, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const sunOrbMat = new THREE.SpriteMaterial({
      map: sunTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      fog: false
    });
    this.sunOrb = new THREE.Sprite(sunOrbMat);
    this.sunOrb.scale.set(1650, 1650, 1);
    this.group.add(this.sunOrb);
    this.disposables.push(sunTex, sunOrbMat);

    // 1c. 高空體積感多層光影雲穹（FBM 視差厚雲 + 太陽前向 Mie 銀邊高光 + 隨風演化）
    this.volCloudUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.5, 0.35, 0.5).normalize() },
      uCoverage: { value: 0.45 },
      uLightColor: { value: new THREE.Color(0xfff1d6) },
      uShadowColor: { value: new THREE.Color(0x52647e) },
      uOpacity: { value: 0.82 }
    };
    const volGeo = new THREE.SphereGeometry(18500, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.48);
    const volMat = new THREE.ShaderMaterial({
      uniforms: this.volCloudUniforms,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.BackSide,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uCoverage;
        uniform vec3 uLightColor;
        uniform vec3 uShadowColor;
        uniform float uOpacity;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.52;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = rot * p * 2.04 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }
        void main() {
          vec3 dir = normalize(vDir);
          float elev = dir.y;
          if (elev < 0.03) discard;
          // 投影到平緩曲率雲底高度平面
          vec2 uv = dir.xz / (elev + 0.19) * 1.45;
          vec2 drift = vec2(uTime * 0.014, uTime * 0.008);
          float base = fbm(uv + drift);
          float detail = fbm(uv * 2.3 - drift * 1.4);
          float density = smoothstep(0.64 - uCoverage * 0.34, 0.90 - uCoverage * 0.18, base * 0.72 + detail * 0.28);
          if (density < 0.01) discard;

          // 向太陽方向位移取樣模擬雲層自陰影與體積厚度
          vec2 sunStep = uSunDir.xz / max(0.25, uSunDir.y + 0.28) * 0.18;
          float occ = fbm(uv + drift + sunStep);
          float lit = clamp(1.0 - smoothstep(0.35, 0.82, occ) * 0.75 + (1.0 - density) * 0.25, 0.15, 1.0);

          // 太陽前向 Mie 銀邊高光（柔化避免爆白）
          float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
          float silver = pow(sunDot, 12.0) * (1.0 - density * 0.55) * 0.55;

          vec3 col = mix(uShadowColor, uLightColor, lit) + uLightColor * silver;
          float horizonFade = smoothstep(0.03, 0.22, elev);
          float alpha = density * horizonFade * uOpacity;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    this.volClouds = new THREE.Mesh(volGeo, volMat);
    this.volClouds.renderOrder = -2;
    this.group.add(this.volClouds);
    this.disposables.push(volGeo, volMat);

    // 2. 主光源（太陽／月光）與柔和陰影
    this.sun = new THREE.DirectionalLight(0xffffff, 2.8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 1600;
    const d = 140;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.08;
    this.group.add(this.sun);
    this.group.add(this.sun.target);

    // 3. 半球環境光
    this.hemi = new THREE.HemisphereLight(0x88b8ea, 0x4c4438, 1.0);
    this.group.add(this.hemi);

    // 4. 3D 星空銀河穹頂
    const starCount = 1800;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const col = new THREE.Color();
    for (let i = 0; i < starCount; i++) {
      const isBand = i < 700;
      const theta = hash2(i, 17) * Math.PI * 2;
      const phi = isBand
        ? Math.PI * 0.25 + (hash2(i, 31) - 0.5) * 0.28
        : Math.acos(0.06 + hash2(i, 43) * 0.94);
      const r = 12000;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.max(200, Math.cos(phi) * r);
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
      const warmth = hash2(i, 79);
      col.setHSL(0.56 + warmth * 0.14, isBand ? 0.35 : 0.2, 0.72 + hash2(i, 97) * 0.28);
      starCol[i * 3] = col.r;
      starCol[i * 3 + 1] = col.g;
      starCol[i * 3 + 2] = col.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starMat = new THREE.PointsMaterial({
      size: 26,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false
    });
    starMat.size = 2.2;
    this.stars = new THREE.Points(starGeo, starMat);
    this.group.add(this.stars);
    this.disposables.push(starGeo, starMat);

    // 5. 明月 Sprite
    const moonTex = makeSoftCircleTexture('rgba(240,248,255,1)', 'rgba(180,210,255,0)');
    const moonMat = new THREE.SpriteMaterial({
      map: moonTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false
    });
    this.moon = new THREE.Sprite(moonMat);
    this.moon.scale.set(950, 950, 1);
    this.group.add(this.moon);
    this.disposables.push(moonTex, moonMat);

    // 6. 高山月光/晚霞雲海層
    const cloudTex = makeSoftCircleTexture('rgba(255,255,255,0.65)', 'rgba(255,255,255,0)');
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = cloudCanvas.height = 256;
    const cCtx = cloudCanvas.getContext('2d')!;
    cCtx.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      const x = hash2(i, 11) * 256;
      const y = hash2(i, 23) * 256;
      const rad = 28 + hash2(i, 41) * 58;
      const g = cCtx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, 'rgba(255,255,255,0.22)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      cCtx.fillStyle = g;
      cCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    const seaTex = new THREE.CanvasTexture(cloudCanvas);
    seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping;
    seaTex.repeat.set(6, 6);
    const seaGeo = new THREE.PlaneGeometry(18000, 18000, 1, 1);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshBasicMaterial({
      map: seaTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.cloudSea = new THREE.Mesh(seaGeo, seaMat);
    this.group.add(this.cloudSea);
    this.disposables.push(cloudTex, seaTex, seaGeo, seaMat);

    // 7. 九份雨夜斜落細雨絲（LineSegments，避免方形點精靈）
    const rainCount = 420;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 85;
      const ry = Math.random() * 44;
      const rz = (Math.random() - 0.5) * 85;
      const b = i * 6;
      this.rainPositions[b] = rx;
      this.rainPositions[b + 1] = ry;
      this.rainPositions[b + 2] = rz;
      this.rainPositions[b + 3] = rx - 0.14;
      this.rainPositions[b + 4] = ry + 1.9;
      this.rainPositions[b + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xc2d8f5,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.group.add(this.rainLines);
    this.disposables.push(rainGeo, rainMat);

    // 8. 十分天燈緩升粒子群（夜空與雨夜專屬）
    const lanternCount = 48;
    const lGeo = new THREE.CylinderGeometry(0.65, 0.38, 1.35, 6);
    const lMat = new THREE.MeshBasicMaterial({
      color: 0xffa43b,
      transparent: true,
      opacity: 0.94
    });
    this.skyLanterns = new THREE.InstancedMesh(lGeo, lMat, lanternCount);
    this.skyLanterns.frustumCulled = false;
    for (let i = 0; i < lanternCount; i++) {
      this.lanternSeeds.push({
        angle: hash2(i, 71) * Math.PI * 2,
        r: 45 + hash2(i, 89) * 290,
        h0: 12 + hash2(i, 97) * 160,
        spd: 2.0 + hash2(i, 107) * 2.8,
        ph: hash2(i, 113) * Math.PI * 2
      });
    }
    this.skyLanterns.visible = false;
    this.group.add(this.skyLanterns);
    this.disposables.push(lGeo, lMat);
  }

  applyPreset(
    preset: AtmospherePreset,
    scene: THREE.Scene,
    pmrem: THREE.PMREMGenerator,
    cloudSeaY: number
  ): void {
    this.preset = preset;
    const el = preset.sunElevationDeg * DEG2RAD;
    const az = preset.sunAzimuthDeg * DEG2RAD;

    // 天空著色器使用真實太陽高度（包含地平線以下黃昏/夜晚）
    const skySun = new THREE.Vector3(
      Math.cos(el) * Math.sin(az),
      Math.sin(el),
      -Math.cos(el) * Math.cos(az)
    ).normalize();

    // 照明方向在夜晚改為向上仰角月光，確保地形與車輛始終清晰立體
    const lightEl = preset.sunElevationDeg < 2 ? 32 * DEG2RAD : el;
    this.sunDir.set(
      Math.cos(lightEl) * Math.sin(az),
      Math.sin(lightEl),
      -Math.cos(lightEl) * Math.cos(az)
    ).normalize();

    const u = this.sky.material.uniforms;
    u['sunPosition'].value.copy(skySun);
    if (u['turbidity']) u['turbidity'].value = preset.skyTurbidity;
    if (u['showSunDisc']) u['showSunDisc'].value = 0;
    u['rayleigh'].value = preset.skyRayleigh;
    u['mieCoefficient'].value = preset.skyMie;
    u['mieDirectionalG'].value = preset.skyMieG;
    u['cloudCoverage'].value = preset.cloudCoverage;
    u['cloudDensity'].value = preset.cloudDensity;
    u['cloudElevation'].value = preset.cloudElevation;

    const isDaySun = preset.sunElevationDeg > 0;
    this.sunOrb.visible = isDaySun;
    (this.sunOrb.material as THREE.SpriteMaterial).color.setHex(preset.sunColor);
    (this.sunOrb.material as THREE.SpriteMaterial).opacity = preset.sunElevationDeg < 15 ? 0.88 : 0.76;
    this.sunOrb.position.set(skySun.x * 11500, skySun.y * 11500, skySun.z * 11500);

    this.sun.color.setHex(preset.sunColor);
    this.sun.intensity = preset.sunIntensity;
    this.hemi.color.setHex(preset.hemiSky);
    this.hemi.groundColor.setHex(preset.hemiGround);
    this.hemi.intensity = preset.hemiIntensity;

    scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);
    scene.background = new THREE.Color(preset.fogColor);

    (this.stars.material as THREE.PointsMaterial).opacity = preset.starOpacity;
    this.stars.visible = preset.starOpacity > 0.02;

    (this.moon.material as THREE.SpriteMaterial).opacity = preset.moonOpacity;
    this.moon.visible = preset.moonOpacity > 0.02;
    this.moon.position.set(this.sunDir.x * 9500, this.sunDir.y * 9500 + 800, this.sunDir.z * 9500);

    const seaMat = this.cloudSea.material as THREE.MeshBasicMaterial;
    seaMat.opacity = preset.cloudSeaOpacity * 0.68;
    seaMat.color.setHex(preset.cloudSeaTint);
    this.cloudSea.visible = preset.cloudSeaOpacity > 0.05;
    this.cloudSea.position.y = cloudSeaY;

    (this.rainLines.material as THREE.LineBasicMaterial).opacity = preset.rain * 0.34;
    this.rainLines.visible = preset.rain > 0.05;

    this.skyLanterns.visible = preset.skyLanterns;

    // 同步高空體積感雲層色調與太陽方向
    this.volCloudUniforms.uSunDir.value.copy(this.sunDir);
    this.volCloudUniforms.uCoverage.value = preset.cloudCoverage;
    this.volCloudUniforms.uLightColor.value.setHex(
      preset.sunElevationDeg < 0 ? 0x6b84a8 : preset.sunColor
    );
    this.volCloudUniforms.uShadowColor.value.setHex(
      preset.sunElevationDeg < 0 ? 0x162236 : preset.fogColor
    );
    this.volCloudUniforms.uOpacity.value = preset.sunElevationDeg < 0 ? 0.55 : 0.78;

    // 烘焙乾淨的天空 PMREM 環境貼圖，讓車漆、玻璃與濕柏油產生真實天空倒影
    const envScene = new THREE.Scene();
    const envSky = new Sky();
    envSky.scale.setScalar(200);
    const eu = envSky.material.uniforms;
    eu['sunPosition'].value.copy(skySun);
    if (eu['turbidity']) eu['turbidity'].value = preset.skyTurbidity;
    eu['rayleigh'].value = preset.skyRayleigh;
    eu['mieCoefficient'].value = preset.skyMie;
    eu['mieDirectionalG'].value = preset.skyMieG;
    eu['showSunDisc'].value = 0;
    eu['cloudCoverage'].value = preset.cloudCoverage * 0.7;
    envScene.add(envSky);

    // 夜晚加入暖色底部反光球體避免車漆過黑
    const floorLight = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: preset.hemiGround })
    );
    floorLight.position.y = -40;
    envScene.add(floorLight);

    if (this.pmremRT) this.pmremRT.dispose();
    this.pmremRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = this.pmremRT.texture;
    scene.environmentIntensity = preset.sunElevationDeg < 0 ? 0.85 : 0.55;
    envSky.dispose();
    floorLight.geometry.dispose();
    (floorLight.material as THREE.Material).dispose();
  }

  /** 跟隨觀察者更新陰影視錐、天空時間、雨滴與天燈 */
  update(focusX: number, focusY: number, focusZ: number, dt: number): void {
    this.elapsed += dt;
    this.sky.position.set(focusX, focusY * 0.2, focusZ);
    this.sky.material.uniforms['time'].value = this.elapsed * 0.25;
    this.volClouds.position.set(focusX, focusY * 0.15, focusZ);
    this.volCloudUniforms.uTime.value = this.elapsed;

    // 陰影相機跟隨主體並對齊 texel，避免陰影邊緣閃爍
    const snap = 1.5;
    const sx = Math.round(focusX / snap) * snap;
    const sz = Math.round(focusZ / snap) * snap;
    this.sun.target.position.set(sx, focusY, sz);
    this.sun.position.set(
      sx + this.sunDir.x * 380,
      focusY + this.sunDir.y * 380,
      sz + this.sunDir.z * 380
    );

    if (this.stars.visible) {
      this.stars.position.set(focusX, 0, focusZ);
    }
    if (this.sunOrb.visible) {
      const el = this.preset.sunElevationDeg * DEG2RAD;
      const az = this.preset.sunAzimuthDeg * DEG2RAD;
      this.sunOrb.position.set(
        focusX + Math.cos(el) * Math.sin(az) * 11500,
        focusY + Math.sin(el) * 11500,
        focusZ - Math.cos(el) * Math.cos(az) * 11500
      );
    }
    if (this.moon.visible) {
      this.moon.position.set(
        focusX + this.sunDir.x * 9000,
        focusY + this.sunDir.y * 9000 + 800,
        focusZ + this.sunDir.z * 9000
      );
    }
    if (this.cloudSea.visible) {
      const mat = this.cloudSea.material as THREE.MeshBasicMaterial;
      if (mat.map) {
        mat.map.offset.x += dt * 0.008;
        mat.map.offset.y += dt * 0.004;
      }
      this.cloudSea.position.x = focusX;
      this.cloudSea.position.z = focusZ;
    }

    if (this.rainLines.visible) {
      const arr = this.rainPositions;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= 36 * dt;
        arr[i + 4] -= 36 * dt;
        arr[i] += 2.2 * dt;
        arr[i + 3] += 2.2 * dt;
        if (arr[i + 1] < -4) {
          const rx = (Math.random() - 0.5) * 85;
          const ry = 42;
          const rz = (Math.random() - 0.5) * 85;
          arr[i] = rx;
          arr[i + 1] = ry;
          arr[i + 2] = rz;
          arr[i + 3] = rx - 0.14;
          arr[i + 4] = ry + 1.9;
          arr[i + 5] = rz;
        }
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      this.rainLines.position.set(focusX, focusY - 4, focusZ);
    }

    if (this.skyLanterns.visible) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < this.lanternSeeds.length; i++) {
        const s = this.lanternSeeds[i];
        const rise = (s.h0 + this.elapsed * s.spd) % 190;
        const sway = Math.sin(this.elapsed * 0.65 + s.ph) * 5.2;
        dummy.position.set(
          focusX + Math.cos(s.angle) * s.r + sway,
          focusY + rise - 4,
          focusZ + Math.sin(s.angle) * s.r
        );
        dummy.rotation.set(0, s.ph + this.elapsed * 0.25, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        this.skyLanterns.setMatrixAt(i, dummy.matrix);
      }
      this.skyLanterns.instanceMatrix.needsUpdate = true;
    }
  }

  getPreset(): AtmospherePreset {
    return this.preset;
  }

  dispose(): void {
    this.sky.dispose();
    this.pmremRT?.dispose();
    for (const d of this.disposables) d.dispose();
  }
}
