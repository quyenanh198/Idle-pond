import type { KoiGenes, KoiGenome, KoiPatternType, KoiRecord, KoiTraits } from '../types';
import { clamp, lerp } from '../utils/random';
import { asCopies, createKoiId, generateKoiName, makeGenome } from './koiGenetics';
import { classify, LOCI, type Locus } from './koiVarieties';

/** Young in one clutch. The breeder keeps one, as real breeders cull a brood for the best. */
export const CLUTCH_SIZE = 4;

/** Chance that a fry carries a gene neither parent had. */
const MUTATION = 0.04;
const MUTABLE: Locus[] = ['yellow', 'metal', 'net', 'bare', 'ginrin'];

export interface BreedingOutcomeOdd {
  type: KoiPatternType;
  chance: number; // 0..1
}

export interface BreedingForecast {
  varieties: BreedingOutcomeOdd[];
  ginrin: number;
  doitsu: number;
}

/** Chances of a fry getting 0, 1 or 2 copies: each parent passes on one of its two at random. */
function copyOdds(a: number, b: number): [number, number, number] {
  const p = a / 2;
  const q = b / 2;
  return [(1 - p) * (1 - q), p * (1 - q) + q * (1 - p), p * q];
}

/** A lone head spot is luck, but likelier from parents with little red, and more so from Tancho. */
function tanchoChance(a: KoiGenome, b: KoiGenome, cover: number): number {
  return clamp(0.03 + (a.tancho ? 0.12 : 0) + (b.tancho ? 0.12 : 0) + Math.max(0, 0.4 - cover) * 0.6, 0, 0.45);
}

/** Exact odds from the parents' genes, leaving out rare mutations. */
export function previewBreedingOdds(parentA: KoiRecord, parentB: KoiRecord): BreedingForecast {
  const a = parentA.genome;
  const b = parentB.genome;
  const odds = LOCI.map((l) => copyOdds(a.genes[l], b.genes[l]));
  const pTancho = tanchoChance(a, b, (a.traits.cover + b.traits.cover) / 2);
  const varieties = new Map<KoiPatternType, number>();
  const add = (type: KoiPatternType, p: number) => varieties.set(type, (varieties.get(type) ?? 0) + p);

  const genes = {} as KoiGenes;
  // Glitter shows in the name, not the variety, so it is counted apart.
  const shown = LOCI.filter((l) => l !== 'ginrin');
  const walk = (i: number, p: number) => {
    if (p === 0) return;
    if (i === shown.length) {
      genes.ginrin = 0;
      const plain = classify(genes, false);
      const spotted = classify(genes, true);
      add(plain, spotted === plain ? p : p * (1 - pTancho));
      if (spotted !== plain) add(spotted, p * pTancho);
      return;
    }
    const locus = shown[i];
    for (const n of [0, 1, 2] as const) {
      genes[locus] = n;
      walk(i + 1, p * odds[LOCI.indexOf(locus)][n]);
    }
  };
  walk(0, 1);

  return {
    varieties: [...varieties].map(([type, chance]) => ({ type, chance })).sort((x, y) => y.chance - x.chance),
    ginrin: 1 - odds[LOCI.indexOf('ginrin')][0],
    doitsu: odds[LOCI.indexOf('bare')][2],
  };
}

const spread = () => Math.random() + Math.random() + Math.random() - 1.5; // about -1.5..1.5, mostly small

export function breedGenome(a: KoiGenome, b: KoiGenome): KoiGenome {
  const pass = (copies: number) => (Math.random() < copies / 2 ? 1 : 0);
  const genes = Object.fromEntries(LOCI.map((l) => [l, asCopies(pass(a.genes[l]) + pass(b.genes[l]))])) as unknown as KoiGenes;
  if (Math.random() < MUTATION) {
    const locus = MUTABLE[Math.floor(Math.random() * MUTABLE.length)];
    genes[locus] = asCopies(genes[locus] + 1);
  }

  const blend = (key: keyof KoiTraits) => lerp(a.traits[key], b.traits[key], 0.3 + Math.random() * 0.4) + spread() * 0.17;
  const traits: KoiTraits = {
    hi: clamp(blend('hi'), 0, 1),
    sumi: clamp(blend('sumi'), 0, 1),
    white: clamp(blend('white'), 0, 1),
    kiwa: clamp(blend('kiwa'), 0, 1),
    skin: clamp(blend('skin'), 0, 1),
    body: clamp(blend('body'), 0, 1),
    cover: clamp(blend('cover'), 0.12, 0.68),
  };
  const tancho = Math.random() < tanchoChance(a, b, (a.traits.cover + b.traits.cover) / 2);
  const finLength = clamp(lerp(a.finLength, b.finLength, Math.random()) + spread() * 0.07, 0.85, 1.45);
  return makeGenome(genes, traits, tancho, Math.floor(Math.random() * 1_000_000), finLength);
}

export function breedClutch(parentA: KoiRecord, parentB: KoiRecord): KoiRecord[] {
  return Array.from({ length: CLUTCH_SIZE }, () => ({
    id: createKoiId(),
    name: generateKoiName(),
    genome: breedGenome(parentA.genome, parentB.genome),
    growth: 0.32,
    bornAt: Date.now(),
    parentIds: [parentA.id, parentB.id] as [string, string],
    mealsEaten: 0,
  }));
}
