import { ALL_PATTERN_TYPES, generateRandomGenome } from '../koi/koiGenetics';
import { getCachedKoiTextureCount } from '../koi/koiTexture';
import type { KoiRendererMode } from '../config/graphicsConfig';
import type {
  KoiRecord,
  PondDecorCounts,
  TimeOfDay,
  WeatherMode,
} from '../types';

export type FixtureId = 'S1' | 'S2' | 'S3' | 'S4';

export interface PondFixture {
  id: FixtureId;
  koiList: KoiRecord[];
  decor: PondDecorCounts;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  foodDrops?: Array<{ nx: number; ny: number }>;
}

export interface DebugLayerToggles {
  riverbed: boolean;
  caustics: boolean;
  refraction: boolean;
  wakes: boolean;
  hud: boolean;
}

export interface FrameMetrics {
  samples: number;
  avgMs: number;
  p95Ms: number;
  worstMs: number;
  fps: number;
  headOverlaps: number;
  cachedKoiTextures: number;
}

export function getActiveFixtureId(): FixtureId | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search)
    .get('fixture')
    ?.toUpperCase();
  if (raw === 'S1' || raw === 'S2' || raw === 'S3' || raw === 'S4') {
    return raw;
  }
  return null;
}

export function isDebugHarnessEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.has('debug') || getActiveFixtureId() !== null;
}

export function buildFixture(id: FixtureId): PondFixture {
  const now = 1_700_000_000_000;

  if (id === 'S1') {
    const heroTypes = [
      { name: 'Akari', type: 'kohaku' as const, seed: 101 },
      { name: 'Sora', type: 'tancho' as const, seed: 202 },
      { name: 'Kin', type: 'ogon' as const, seed: 404 },
    ];
    return {
      id,
      koiList: heroTypes.map((h, i) => ({
        id: `fix_s1_${i + 1}`,
        name: h.name,
        genome: generateRandomGenome(h.type, h.seed),
        growth: 0.94,
        bornAt: now - i * 1000,
        mealsEaten: 12,
      })),
      decor: { lotusCount: 8, turtleCount: 1, frogCount: 1, butterflyCount: 2 },
      timeOfDay: 'noon',
      weather: 'clear',
    };
  }

  // S2 / S3 / S4 share 18 deterministic koi of the first 18 varieties + max decor
  const koiList: KoiRecord[] = Array.from({ length: 18 }, (_, i) => {
    const patternType = ALL_PATTERN_TYPES[i % ALL_PATTERN_TYPES.length];
    return {
      id: `fix_${id.toLowerCase()}_${i + 1}`,
      name: `Koi ${i + 1}`,
      genome: generateRandomGenome(patternType, 1000 + i * 137),
      growth: 0.45 + ((i * 29) % 55) / 100,
      bornAt: now - i * 1000,
      mealsEaten: i % 10,
    };
  });

  const maxDecor: PondDecorCounts = {
    lotusCount: 20,
    turtleCount: 6,
    frogCount: 6,
    butterflyCount: 8,
  };

  if (id === 'S3') {
    return {
      id,
      koiList,
      decor: maxDecor,
      timeOfDay: 'noon',
      weather: 'clear',
      foodDrops: [
        { nx: 0.48, ny: 0.5 },
        { nx: 0.53, ny: 0.48 },
        { nx: 0.82, ny: 0.25 },
        { nx: 0.18, ny: 0.72 },
      ],
    };
  }

  if (id === 'S4') {
    return {
      id,
      koiList,
      decor: maxDecor,
      timeOfDay: 'night',
      weather: 'rain',
    };
  }

  return {
    id,
    koiList,
    decor: maxDecor,
    timeOfDay: 'noon',
    weather: 'clear',
  };
}

/**
 * Lightweight monotonic frame-time ring buffer for G0 / G7 benchmarking.
 */
export class FrameMetricsTracker {
  private readonly capacity: number;
  private readonly buffer: Float32Array;
  private count = 0;
  private cursor = 0;
  private lastTs = 0;

  constructor(capacity = 360) {
    this.capacity = capacity;
    this.buffer = new Float32Array(capacity);
  }

  recordNow(ts = performance.now()): void {
    if (this.lastTs > 0) {
      const dt = ts - this.lastTs;
      if (dt > 0 && dt < 500) {
        this.buffer[this.cursor] = dt;
        this.cursor = (this.cursor + 1) % this.capacity;
        if (this.count < this.capacity) this.count++;
      }
    }
    this.lastTs = ts;
  }

  reset(): void {
    this.count = 0;
    this.cursor = 0;
    this.lastTs = 0;
  }

  getSnapshot(headOverlaps: number): FrameMetrics {
    if (this.count === 0) {
      return {
        samples: 0,
        avgMs: 0,
        p95Ms: 0,
        worstMs: 0,
        fps: 0,
        headOverlaps,
        cachedKoiTextures: getCachedKoiTextureCount(),
      };
    }

    const sorted = Array.from(this.buffer.subarray(0, this.count)).sort(
      (a, b) => a - b,
    );
    const sum = sorted.reduce((acc, v) => acc + v, 0);
    const avgMs = sum / sorted.length;
    const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    const p95Ms = sorted[p95Idx];
    const worstMs = sorted[sorted.length - 1];

    return {
      samples: sorted.length,
      avgMs: Number(avgMs.toFixed(2)),
      p95Ms: Number(p95Ms.toFixed(2)),
      worstMs: Number(worstMs.toFixed(2)),
      fps: avgMs > 0 ? Number((1000 / avgMs).toFixed(1)) : 0,
      headOverlaps,
      cachedKoiTextures: getCachedKoiTextureCount(),
    };
  }
}

export interface IdlePondDebugHandle {
  getMetrics: () => FrameMetrics;
  resetMetrics: () => void;
  getHeadOverlaps: () => number;
  getCachedTextures: () => number;
  setLayers: (patch: Partial<DebugLayerToggles>) => void;
  setKoiRenderer: (mode: KoiRendererMode) => void;
  /** Where the animals are, for scripts that watch them move. */
  getAnimals: () => Record<'koi' | 'turtles' | 'frogs', Array<{ x: number; y: number; angle: number }>>;
}

declare global {
  interface Window {
    __IDLE_POND_DEBUG__?: IdlePondDebugHandle;
  }
}
