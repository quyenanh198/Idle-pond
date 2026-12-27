export type QualityPreset = 'eco' | 'balanced' | 'high';
export type KoiRendererMode = 'mesh' | 'graphics';

export interface GraphicsConfig {
  qualityPreset: QualityPreset;
  koiRenderer: KoiRendererMode;
  /** Refraction amplitude in CSS pixels (consistent across 1x / 2x DPR). */
  refractionPx: number;
  maxDpr: number;
  enableRefraction: boolean;
}

export const QUALITY_PRESETS: Record<QualityPreset, Omit<GraphicsConfig, 'qualityPreset'>> = {
  eco: {
    koiRenderer: 'graphics',
    refractionPx: 0,
    maxDpr: 1,
    enableRefraction: false,
  },
  balanced: {
    koiRenderer: 'mesh',
    refractionPx: 1.0,
    maxDpr: 1.5,
    enableRefraction: true,
  },
  high: {
    koiRenderer: 'mesh',
    refractionPx: 1.5,
    maxDpr: 2,
    enableRefraction: true,
  },
};

export const graphicsConfig: GraphicsConfig = {
  qualityPreset: 'high',
  ...QUALITY_PRESETS.high,
};

export function setGraphicsPreset(preset: QualityPreset): void {
  const next = QUALITY_PRESETS[preset];
  graphicsConfig.qualityPreset = preset;
  graphicsConfig.koiRenderer = next.koiRenderer;
  graphicsConfig.refractionPx = next.refractionPx;
  graphicsConfig.maxDpr = next.maxDpr;
  graphicsConfig.enableRefraction = next.enableRefraction;
}
