// 渲染器核心：WebGL2 4x MSAA 多重採樣抗鋸齒 PBR + ACES Filmic + UnrealBloom + 動態解析度 (DRS)
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { clamp } from '../core/math.ts';
import { resolveQuality, type QualityId, type QualitySpec } from './quality.ts';

/** 地平線級極速徑向動態模糊 + 氮氣邊緣拉絲 + 電影柔暗角著色器（中心 100% 銳利，零重影） */
const SPEED_BLUR_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uBlur: { value: 0.0 },
    uNitro: { value: 0.0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uBlur;
    uniform float uNitro;
    varying vec2 vUv;
    void main() {
      vec2 center = vec2(0.5, 0.48);
      vec2 dir = vUv - center;
      float dist = length(dir);
      // 畫面中心半徑 0.22 內保持 100% 銳利不模糊，邊緣才拉出速度感
      float edgeMask = smoothstep(0.22, 0.78, dist);
      float strength = uBlur * edgeMask * 0.022;
      vec4 col = texture2D(tDiffuse, vUv);
      if (strength > 0.0005) {
        vec4 acc = col * 0.28;
        acc += texture2D(tDiffuse, vUv - dir * strength * 0.35) * 0.22;
        acc += texture2D(tDiffuse, vUv - dir * strength * 0.70) * 0.18;
        acc += texture2D(tDiffuse, vUv - dir * strength * 1.05) * 0.14;
        acc += texture2D(tDiffuse, vUv - dir * strength * 1.45) * 0.10;
        acc += texture2D(tDiffuse, vUv - dir * strength * 1.85) * 0.08;
        col = acc;
      }
      // 氮氣增壓瞬間極輕微青金邊緣提亮 + 電影級低干擾暗角
      float vig = 1.0 - smoothstep(0.55, 1.05, dist) * (0.14 + uBlur * 0.10);
      col.rgb *= vig;
      if (uNitro > 0.01) {
        col.rgb += vec3(0.03, 0.07, 0.12) * uNitro * edgeMask;
      }
      gl_FragColor = col;
    }
  `
};

export class EngineRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly gl: THREE.WebGLRenderer;
  readonly pmrem: THREE.PMREMGenerator;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private speedPass: ShaderPass | null = null;
  private qualityId: QualityId = 'auto';
  spec: QualitySpec;
  private drsScale = 1.0;
  private fpsSamples: number[] = [];
  private drsTimer = 0;
  private baseExposure = 0.5;
  private userBrightness = 1.0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.gl = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false
    });
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 0.98;
    this.gl.shadowMap.type = THREE.PCFSoftShadowMap;

    this.pmrem = new THREE.PMREMGenerator(this.gl);
    this.pmrem.compileEquirectangularShader();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.35, 36000);
    this.spec = resolveQuality('auto');
    this.applyQuality('auto');

    window.addEventListener('resize', () => this.resize());
  }

  getQualityId(): QualityId {
    return this.qualityId;
  }

  applyQuality(id: QualityId): void {
    this.qualityId = id;
    this.spec = resolveQuality(id);
    this.drsScale = 1.0;
    this.gl.shadowMap.enabled = this.spec.shadowsEnabled;
    this.setupComposer();
    this.resize();
  }

  private setupComposer(): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
      this.speedPass = null;
    }
    if (!this.spec.bloomEnabled) return;
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const maxSamples = this.gl.capabilities.maxSamples ?? 0;
    const rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: Math.min(maxSamples, this.spec.msaaSamples)
    });
    this.composer = new EffectComposer(this.gl, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.34, 0.52, 0.92);
    this.composer.addPass(this.bloomPass);
    this.speedPass = new ShaderPass(SPEED_BLUR_SHADER);
    this.composer.addPass(this.speedPass);
    this.composer.addPass(new OutputPass());
  }

  /** 即時驅動高速徑向動態模糊與氮氣脈衝（低畫質自動關閉，不額外耗能） */
  setSpeedEffect(blurAmount: number, nitroPulse = 0): void {
    if (!this.speedPass) return;
    this.speedPass.uniforms.uBlur.value = clamp(blurAmount, 0, 1);
    this.speedPass.uniforms.uNitro.value = clamp(nitroPulse, 0, 1);
  }

  setBloom(strength: number, threshold: number): void {
    if (!this.bloomPass) return;
    this.bloomPass.strength = strength;
    this.bloomPass.threshold = threshold;
  }

  setExposure(exposure: number): void {
    this.baseExposure = exposure;
    this.gl.toneMappingExposure = this.baseExposure * this.userBrightness;
  }

  setUserBrightness(mult: number): void {
    this.userBrightness = clamp(mult, 0.55, 1.45);
    this.gl.toneMappingExposure = this.baseExposure * this.userBrightness;
  }

  getUserBrightness(): number {
    return this.userBrightness;
  }

  resize(): void {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.spec.pixelRatioCap) * this.drsScale;
    this.gl.setPixelRatio(Math.max(0.8, dpr));
    this.gl.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setPixelRatio(Math.max(0.8, dpr));
      this.composer.setSize(w, h);
    }
  }

  render(dt: number): void {
    if (dt > 0.001 && dt < 0.5) {
      this.fpsSamples.push(1 / dt);
      if (this.fpsSamples.length > 45) this.fpsSamples.shift();
      this.drsTimer += dt;
      if (this.qualityId === 'auto' && this.drsTimer > 1.8 && this.fpsSamples.length >= 24) {
        this.drsTimer = 0;
        const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
        const next =
          avg < 35
            ? clamp(this.drsScale - 0.1, 0.78, 1.0)
            : avg > 56
              ? clamp(this.drsScale + 0.06, 0.78, 1.0)
              : this.drsScale;
        if (Math.abs(next - this.drsScale) > 0.02) {
          this.drsScale = next;
          this.resize();
        }
      }
    }

    if (this.composer && this.spec.bloomEnabled) {
      this.composer.render();
    } else {
      this.gl.render(this.scene, this.camera);
    }
  }

  getFps(): number {
    if (!this.fpsSamples.length) return 60;
    const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
    return Math.round(avg);
  }

  getDrawStats(): { calls: number; triangles: number; drs: number } {
    return {
      calls: this.gl.info.render.calls,
      triangles: this.gl.info.render.triangles,
      drs: Number(this.drsScale.toFixed(2))
    };
  }

  dispose(): void {
    this.composer?.dispose();
    this.pmrem.dispose();
    this.gl.dispose();
  }
}
