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

const GRAPHICS_STORAGE_KEY = 'idle-pond-graphics-v1';

export const QUALITY_PRESETS: Record<
  QualityPreset,
  Omit<GraphicsConfig, 'qualityPreset'>
> = {
  eco: {
    koiRenderer: 'mesh', // cheaper than redrawing outlines, and the only one that shows every variety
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

function loadSavedPreset(): QualityPreset {
  if (typeof window === 'undefined') return 'high';
  try {
    const raw = window.localStorage.getItem(GRAPHICS_STORAGE_KEY);
    if (raw === 'eco' || raw === 'balanced' || raw === 'high') {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'high';
}

const initialPreset = loadSavedPreset();

export const graphicsConfig: GraphicsConfig = {
  qualityPreset: initialPreset,
  ...QUALITY_PRESETS[initialPreset],
};

export function setGraphicsPreset(preset: QualityPreset): void {
  const next = QUALITY_PRESETS[preset];
  graphicsConfig.qualityPreset = preset;
  graphicsConfig.koiRenderer = next.koiRenderer;
  graphicsConfig.refractionPx = next.refractionPx;
  graphicsConfig.maxDpr = next.maxDpr;
  graphicsConfig.enableRefraction = next.enableRefraction;

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GRAPHICS_STORAGE_KEY, preset);
    } catch {
      // Ignore storage access errors
    }
  }
}
