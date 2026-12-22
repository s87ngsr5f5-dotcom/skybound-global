// 誠實畫質分檔與渲染後端偵測

export type QualityId = 'auto' | 'low' | 'high' | 'ultra';

export interface QualitySpec {
  id: Exclude<QualityId, 'auto'>;
  label: string;
  pixelRatioCap: number;
  shadowMapSize: number;
  shadowsEnabled: boolean;
  bloomEnabled: boolean;
  reflectiveWater: boolean;
  floraDensity: number;
  tileRadius: number;
  detailSegments: number;
  farSegments: number;
}

export const QUALITY_SPECS: Record<Exclude<QualityId, 'auto'>, QualitySpec> = {
  low: {
    id: 'low',
    label: '流暢',
    pixelRatioCap: 1.0,
    shadowMapSize: 1024,
    shadowsEnabled: false,
    bloomEnabled: false,
    reflectiveWater: false,
    floraDensity: 0.42,
    tileRadius: 2,
    detailSegments: 24,
    farSegments: 96
  },
  high: {
    id: 'high',
    label: '高畫質',
    pixelRatioCap: 1.75,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    bloomEnabled: true,
    reflectiveWater: true,
    floraDensity: 0.9,
    tileRadius: 2,
    detailSegments: 36,
    farSegments: 140
  },
  ultra: {
    id: 'ultra',
    label: '極致',
    pixelRatioCap: 2.0,
    shadowMapSize: 4096,
    shadowsEnabled: true,
    bloomEnabled: true,
    reflectiveWater: true,
    floraDensity: 1.35,
    tileRadius: 3,
    detailSegments: 44,
    farSegments: 176
  }
};

export function detectAutoTier(): Exclude<QualityId, 'auto'> {
  const isMobile =
    typeof navigator !== 'undefined' &&
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  const mem = typeof navigator !== 'undefined' ? (navigator as unknown as { deviceMemory?: number }).deviceMemory : undefined;
  if (isMobile || (mem !== undefined && mem <= 4)) return 'low';
  return 'high';
}

export function resolveQuality(id: QualityId): QualitySpec {
  return QUALITY_SPECS[id === 'auto' ? detectAutoTier() : id];
}

export interface RenderCapabilities {
  backend: 'WebGL2';
  webgpuAvailable: boolean;
  disclosure: string;
}

export function probeCapabilities(): RenderCapabilities {
  const webgpuAvailable = typeof navigator !== 'undefined' && 'gpu' in navigator;
  return {
    backend: 'WebGL2',
    webgpuAvailable,
    disclosure: webgpuAvailable
      ? '偵測到瀏覽器支援 WebGPU；本版統一採用 WebGL2 PBR + ACES + PMREM 管線以支援自訂雙層地形著色器（非光線追蹤）'
      : '採用 WebGL2 PBR + ACES Filmic + PMREM 環境反射管線（非光線追蹤）'
  };
}
