import type { KoiGenome } from '../types';
import { clamp, createRng, lerp, lerpColor } from '../utils/random';

/** Where each colour goes on a koi, worked out from its genes. Pure numbers, so it can also be judged without drawing. */

export const KOI_NUM_SEGMENTS = 14;
const LAST = KOI_NUM_SEGMENTS - 1;

/** Shared normalized top-down koi width profile (0 = snout, 1 = tail base). */
export const KOI_WIDTH_PROFILE = [0.32, 0.72, 0.96, 1.0, 0.94, 0.84, 0.71, 0.56, 0.43, 0.32, 0.23, 0.16, 0.12, 0.09];

export function widthAt(s: number): number {
  const c = clamp(s, 0, LAST);
  const i = Math.min(LAST - 1, Math.floor(c));
  return lerp(KOI_WIDTH_PROFILE[i], KOI_WIDTH_PROFILE[i + 1], c - i);
}

/** Size on screen for a given growth; 1.14 at growth 1. */
export const koiScale = (growth: number): number => 0.58 + growth * 0.56;

export interface KoiLook {
  ground: number;
  hi: number;
  sumi: number;
  /** Colour of the edge or heart of netted scales. */
  net: number;
  hiStyle: 'none' | 'patch' | 'tancho' | 'flank';
  sumiStyle: 'none' | 'spots' | 'bands' | 'full';
  /** robe: over the red only; ground: over the whole back; pale: light rims on a blue back; pine: dark hearts. */
  netStyle: 'none' | 'robe' | 'ground' | 'pale' | 'pine';
  metal: boolean;
  bare: boolean;
  ginrin: boolean;
  fin: number;
  goldFins: boolean;
}

export function lookOf(genome: KoiGenome): KoiLook {
  const { genes, traits } = genome;
  const yellow = genes.yellow === 2;
  const metal = genes.metal > 0;
  const white = metal
    ? lerpColor(0xd9d8cf, 0xf8fbff, traits.white)
    : lerpColor(0xe9d9bb, 0xfffdf8, traits.white);
  let hi = yellow
    ? lerpColor(0xe9cf86, metal ? 0xf5ac14 : 0xf7bd12, traits.hi)
    : lerpColor(0xec8f58, metal ? 0xf0521a : 0xd61f18, traits.hi);
  const sumi = lerpColor(0x5d6770, 0x0b0d12, traits.sumi);
  const blue = lerpColor(0x8ea3ae, 0x4f7fa6, traits.skin);

  let ground = genes.red === 2 ? hi : white;
  let hiStyle: KoiLook['hiStyle'] = genes.red === 1 ? (genome.tancho ? 'tancho' : 'patch') : 'none';
  let netStyle: KoiLook['netStyle'] = 'none';
  let net = 0x27324f;
  let fin = genes.red === 2 ? lerpColor(0xffffff, hi, 0.55) : 0xffffff;

  if (genes.utsuri > 0) {
    fin = lerpColor(fin, 0x59616b, 0.28);
    if (genes.net === 1 && !metal && genes.red === 1 && !yellow) netStyle = 'robe';
  } else if (metal && genes.net > 0) {
    netStyle = 'pine';
    net = genes.red === 2 ? 0x7a3d0c : 0x4a4f5c;
  } else if (genes.net === 2) {
    ground = blue;
    hiStyle = 'flank';
    netStyle = 'pale';
    hi = lerpColor(hi, 0xff7a3c, 0.55); // Asagi red leans to orange
    net = 0xe4eef2;
    fin = lerpColor(0xffffff, hi, 0.5);
  } else if (genes.net === 1) {
    netStyle = 'ground';
    net = 0x3b4855;
    if (genes.red === 0 && genes.bekko === 0) {
      ground = lerpColor(0x9aa3a6, 0x8ba4b8, traits.skin);
      fin = lerpColor(0xffffff, ground, 0.6);
    } else if (genes.red === 0) {
      netStyle = 'none';
    } else if (genes.bekko > 0) {
      ground = lerpColor(genes.red === 2 ? hi : 0xb9c1c4, 0x9fb3c2, 0.6);
      hiStyle = 'patch';
    } else if (genes.red === 2) {
      ground = yellow ? lerpColor(0xa98f52, 0xb8923f, traits.hi) : lerpColor(0x8f7655, 0xa8652f, traits.hi);
      fin = lerpColor(0xffffff, ground, 0.6);
    } else if (yellow) {
      ground = lerpColor(0xb7bfc0, 0xa3b7c4, traits.skin);
      hi = lerpColor(0xb59267, 0xa8641f, traits.hi);
      fin = lerpColor(0xffffff, ground, 0.4);
    } else {
      netStyle = 'robe';
    }
  }

  const full = genes.utsuri > 0 && genes.net === 2;
  if (full) {
    ground = sumi;
    hiStyle = 'none';
    fin = 0x4b545e;
  }
  return {
    ground,
    hi,
    sumi,
    net,
    hiStyle,
    sumiStyle: full ? 'full' : genes.utsuri > 0 ? 'bands' : genes.bekko > 0 && !(metal && genes.net) && genes.net < 2 ? 'spots' : 'none',
    netStyle,
    metal,
    bare: genes.bare === 2,
    ginrin: genes.ginrin > 0,
    fin,
    goldFins: metal && yellow && genes.red > 0,
  };
}

export interface Blob {
  /** Place along the body, in segments. */
  s: number;
  /** Place across it, -1 to 1. */
  v: number;
  /** Half length, in segments. */
  r: number;
  /** Half width, as a share of the body. */
  w: number;
}

/** Smooth random hills, about -1..1, that repeat for the same seed. */
function makeNoise(seed: number): (x: number, y: number) => number {
  const at = (x: number, y: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483629);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const one = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(at(xi, yi), at(xi + 1, yi), u), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), u), v);
  };
  return (x, y) => one(x, y) * 0.62 + one(x * 2.1 + 9, y * 2.1 + 5) * 0.27 + one(x * 4.7, y * 4.7) * 0.11;
}

export interface KoiLayout {
  hi: Blob[];
  sumi: Blob[];
  /** Strength of each colour at a place on the body; it shows where this is above `hiLevel` or `sumiLevel`. */
  hiAt: (s: number, v: number) => number;
  sumiAt: (s: number, v: number) => number;
  hiLevel: number;
  sumiLevel: number;
}

const blobField = (blobs: Blob[], s: number, v: number) => {
  let best = -2;
  for (const b of blobs) {
    const ds = (s - b.s) / b.r;
    const dv = (v - b.v) / b.w;
    best = Math.max(best, 1 - ds * ds - dv * dv);
  }
  return best;
};

/** The level that leaves the given share of the body coloured. */
function levelFor(field: (s: number, v: number) => number, share: number): number {
  const values: Array<{ f: number; area: number }> = [];
  let total = 0;
  for (let i = 0; i < 52; i++) {
    const s = (i / 51) * LAST;
    const area = widthAt(s);
    for (let j = 0; j < 13; j++) {
      values.push({ f: field(s, -0.96 + (j / 12) * 1.92), area });
      total += area;
    }
  }
  values.sort((a, b) => b.f - a.f);
  let left = total * share;
  return values.find((x) => (left -= x.area) <= 0)?.f ?? 1;
}

export function layoutOf(genome: KoiGenome, look = lookOf(genome)): KoiLayout {
  const rng = createRng(genome.spotSeed + 17);
  const noise = makeNoise(genome.spotSeed % 100_003);
  const cover = genome.traits.cover;

  const hi: Blob[] = [];
  if (look.hiStyle === 'patch') {
    // Stepped patches down the back, starting on the crown and stopping short of the tail.
    const steps = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < steps; i++) {
      hi.push({
        s: 1.7 + (i / (steps - 1)) * (7.6 + rng() * 1.8) + (i ? (rng() - 0.5) * 1.3 : 0),
        v: i ? (rng() - 0.5) * 0.9 : (rng() - 0.5) * 0.25,
        r: 1.3 + rng() * 1.1,
        w: 0.85 + rng() * 0.6,
      });
    }
  } else if (look.hiStyle === 'tancho') {
    hi.push({ s: 1.72, v: 0, r: 0.92, w: 0.6 });
  }

  const sumi: Blob[] = [];
  if (look.sumiStyle === 'spots') {
    const count = 4 + Math.floor(rng() * 4);
    for (let i = 0; i < count; i++) {
      sumi.push({ s: 2.9 + (i + rng() * 0.8) * (8 / count), v: (rng() - 0.5) * 1.1, r: 0.35 + rng() * 0.5, w: 0.25 + rng() * 0.3 });
    }
  } else if (look.sumiStyle === 'bands') {
    const count = 4 + Math.floor(rng() * 2);
    for (let i = 0; i < count; i++) {
      const side = (i % 2 ? 1 : -1) * (rng() < 0.8 ? 1 : -1);
      sumi.push({ s: 0.9 + i * (10.4 / count) + rng() * 1.1, v: side * (0.25 + rng() * 0.6), r: 0.9 + rng() * 0.8, w: 0.75 + rng() * 0.5 });
    }
  }

  const hiAt = (s: number, v: number) => {
    if (look.hiStyle === 'none') return -9;
    if (look.hiStyle === 'flank') return Math.abs(v) * 1.75 - 1 + noise(s * 1.1, v * 2) * 0.35 - Math.max(0, s - 9) * 0.12;
    if (look.hiStyle === 'tancho') return blobField(hi, s, v) + noise(s * 2, v * 3) * 0.12;
    // Clean lips and a white stop before the tail.
    const ends = Math.max(0, 1 - s / 0.9) * 2.2 + Math.max(0, s - 11.2) * 1.6;
    return blobField(hi, s, v) + noise(s * 1.15, v * 1.9) * 0.95 - ends;
  };
  const sumiAt = (s: number, v: number) => {
    if (look.sumiStyle === 'none') return -9;
    if (look.sumiStyle === 'full') return 9;
    if (look.sumiStyle === 'spots') return blobField(sumi, s, v) + noise(s * 2.6 + 40, v * 3.2) * 0.9 - Math.max(0, 2.6 - s) * 2;
    // Swirls on bare skin, slanting bands on scales.
    const slant = noise(s * (look.bare ? 0.9 : 0.75) + 40 + v * 0.8, v * 1.3) * (look.bare ? 1.9 : 1.2);
    return blobField(sumi, s, v) + slant;
  };

  return {
    hi,
    sumi,
    hiAt,
    sumiAt,
    hiLevel: look.hiStyle === 'patch' ? levelFor(hiAt, cover) : look.hiStyle === 'flank' ? 0.05 : 0,
    sumiLevel:
      look.sumiStyle === 'spots' ? levelFor(sumiAt, 0.075 + (genome.spotSeed % 7) * 0.008)
      : look.sumiStyle === 'bands' ? levelFor(sumiAt, 0.3 + (genome.spotSeed % 9) * 0.015)
      : 0,
  };
}

/**
 * How well the pattern sits, 0 to 1: even from side to side and from head to tail, a marked crown, and clean skin
 * before the tail.
 */
export function patternBalance(genome: KoiGenome): number {
  const look = lookOf(genome);
  const { hiAt, sumiAt, hiLevel, sumiLevel } = layoutOf(genome, look);
  const thirds = [0, 0, 0];
  const area = [0, 0, 0];
  let side = 0;
  let marked = 0;
  let crown = 0;
  let crownArea = 0;
  let tail = 0;
  let tailArea = 0;
  for (let i = 0; i < 39; i++) {
    const s = (i / 38) * LAST;
    const w = widthAt(s);
    for (let j = 0; j < 9; j++) {
      const v = -0.9 + (j / 8) * 1.8;
      const on = hiAt(s, v) > hiLevel || (look.sumiStyle !== 'full' && sumiAt(s, v) > sumiLevel) ? w : 0;
      const third = s < 4 ? 0 : s < 7.5 ? 1 : 2;
      thirds[third] += on;
      area[third] += w;
      side += on * v;
      marked += on;
      if (s > 1 && s < 2.4 && Math.abs(v) < 0.6) {
        crown += on;
        crownArea += w;
      }
      if (s > 11.6) {
        tail += on;
        tailArea += w;
      }
    }
  }
  if (marked === 0) return 0.5;
  const sideways = 1 - Math.min(1, Math.abs(side / marked) * 3.2);
  if (look.hiStyle === 'tancho') return 0.55 + 0.45 * sideways;
  const share = thirds.map((t, i) => t / area[i]);
  const mean = (share[0] + share[1] + share[2]) / 3;
  const even = 1 - Math.min(1, Math.max(...share.map((x) => Math.abs(x - mean))) / Math.max(0.15, mean) * 0.9);
  const head = look.sumiStyle === 'spots' && look.hiStyle === 'none' ? 1 : Math.min(1, (crown / crownArea) * 1.6);
  return clamp(0.34 * sideways + 0.34 * even + 0.18 * head + 0.14 * (1 - tail / tailArea), 0, 1);
}
