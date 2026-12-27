import { clamp } from '../utils/random';

export interface ShallowZone {
  nx: number;
  ny: number;
  /** Radius relative to max(width, height). */
  radiusRatio: number;
  intensity: number;
}

export interface LotusClusterSpot {
  nx: number;
  ny: number;
  r: number;
  flower?: 'pink' | 'white' | 'blush' | 'bud';
}

/**
 * Shared normalized pond shallow shelves (matching the sunlit top-right and
 * bottom-left rocky edges of the Zen Garden composition).
 */
export const SHALLOW_ZONES: ShallowZone[] = [
  { nx: 0.89, ny: 0.08, radiusRatio: 0.36, intensity: 0.92 },
  { nx: 0.96, ny: 0.24, radiusRatio: 0.24, intensity: 0.72 },
  { nx: 0.11, ny: 0.9, radiusRatio: 0.34, intensity: 0.92 },
  { nx: 0.03, ny: 0.72, radiusRatio: 0.24, intensity: 0.75 },
  { nx: 0.35, ny: 0.94, radiusRatio: 0.18, intensity: 0.38 },
  { nx: 0.68, ny: 0.06, radiusRatio: 0.17, intensity: 0.36 },
  { nx: 0.18, ny: 0.22, radiusRatio: 0.2, intensity: 0.34 },
];

/**
 * Shared normalized lotus cluster anchors leaving 70–80% of the central water open.
 */
export const LOTUS_CLUSTERS: LotusClusterSpot[] = [
  // Top-left hero lotus cluster
  { nx: 0.12, ny: 0.18, r: 44, flower: 'pink' },
  { nx: 0.18, ny: 0.14, r: 34 },
  { nx: 0.08, ny: 0.25, r: 36, flower: 'bud' },
  { nx: 0.05, ny: 0.16, r: 28 },
  // Bottom-right hero lotus cluster
  { nx: 0.88, ny: 0.82, r: 46, flower: 'pink' },
  { nx: 0.92, ny: 0.72, r: 34 },
  { nx: 0.81, ny: 0.87, r: 36, flower: 'bud' },
  { nx: 0.86, ny: 0.74, r: 28 },
  // Additional gentle edge pads (unlockable / default)
  { nx: 0.15, ny: 0.28, r: 26 },
  { nx: 0.79, ny: 0.79, r: 24 },
  { nx: 0.23, ny: 0.11, r: 28, flower: 'blush' },
  { nx: 0.94, ny: 0.88, r: 30, flower: 'white' },
  // Extra purchasable spots
  { nx: 0.28, ny: 0.09, r: 34, flower: 'pink' },
  { nx: 0.72, ny: 0.91, r: 34, flower: 'blush' },
  { nx: 0.07, ny: 0.62, r: 32, flower: 'white' },
  { nx: 0.93, ny: 0.42, r: 32, flower: 'pink' },
  { nx: 0.36, ny: 0.11, r: 28 },
  { nx: 0.64, ny: 0.89, r: 29 },
  { nx: 0.19, ny: 0.9, r: 32, flower: 'pink' },
  { nx: 0.81, ny: 0.14, r: 30, flower: 'bud' },
];

/**
 * Returns normalized water depth at (nx, ny) in [0..1]:
 * 0 = sunlit shallow bank, 1 = deepest center pond.
 */
export function getPondDepthAt(nx: number, ny: number): number {
  let shallowFactor = 0;
  for (const zone of SHALLOW_ZONES) {
    const d = Math.hypot(nx - zone.nx, ny - zone.ny);
    const local = clamp(1 - d / zone.radiusRatio, 0, 1);
    shallowFactor = Math.max(shallowFactor, local * zone.intensity);
  }

  // Also gently shallow along outer perimeter edges
  const edgeDist = Math.min(nx, 1 - nx, ny, 1 - ny);
  const edgeShallow = clamp(1 - edgeDist / 0.16, 0, 1) * 0.45;

  return clamp(1 - Math.max(shallowFactor, edgeShallow), 0, 1);
}
