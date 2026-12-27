import type {
  KoiGenome,
  KoiPatternType,
  KoiRarity,
  KoiRecord,
} from '../types';
import { clamp, lerp, lerpColor } from '../utils/random';
import {
  createKoiId,
  generateKoiName,
  KOI_BREEDS,
} from './koiGenetics';

export interface BreedingOutcomeOdd {
  type: KoiPatternType;
  chance: number; // 0..100
  isMutation: boolean;
}

const MUTATION_RECIPES: Array<{
  a: KoiPatternType;
  b: KoiPatternType;
  result: KoiPatternType;
  weight: number;
}> = [
  { a: 'kohaku', b: 'showa', result: 'tancho', weight: 18 },
  { a: 'kohaku', b: 'showa', result: 'asagi', weight: 8 },
  { a: 'kohaku', b: 'sanke', result: 'tancho', weight: 16 },
  { a: 'tancho', b: 'ogon', result: 'asagi', weight: 14 },
  { a: 'showa', b: 'utsuri', result: 'ogon', weight: 16 },
  { a: 'sanke', b: 'utsuri', result: 'showa', weight: 20 },
  { a: 'kohaku', b: 'ogon', result: 'tancho', weight: 14 },
  { a: 'ogon', b: 'utsuri', result: 'asagi', weight: 14 },
  { a: 'tancho', b: 'showa', result: 'asagi', weight: 12 },
];

export function previewBreedingOdds(
  parentA: KoiRecord,
  parentB: KoiRecord,
): BreedingOutcomeOdd[] {
  const tA = parentA.genome.patternType;
  const tB = parentB.genome.patternType;
  const weights = new Map<KoiPatternType, { weight: number; isMutation: boolean }>();

  const add = (type: KoiPatternType, w: number, isMutation: boolean) => {
    const existing = weights.get(type);
    if (existing) {
      existing.weight += w;
      existing.isMutation = existing.isMutation && isMutation;
    } else {
      weights.set(type, { weight: w, isMutation });
    }
  };

  // Direct inheritance from both parents
  add(tA, 38, false);
  add(tB, 38, false);

  // Pair-specific mutation recipes
  for (const r of MUTATION_RECIPES) {
    if ((r.a === tA && r.b === tB) || (r.a === tB && r.b === tA)) {
      add(r.result, r.weight, true);
    }
  }

  // Always a gentle chance for rare golden Ogon / Asagi discovery
  if (!weights.has('ogon')) add('ogon', 7, true);
  if (!weights.has('asagi')) add('asagi', 4, true);

  const total = Array.from(weights.values()).reduce((sum, v) => sum + v.weight, 0);
  return Array.from(weights.entries())
    .map(([type, v]) => ({
      type,
      chance: Math.round((v.weight / total) * 100),
      isMutation: v.isMutation,
    }))
    .sort((a, b) => b.chance - a.chance);
}

function upgradeRarity(base: KoiRarity, sheen: number, finLength: number): KoiRarity {
  const order: KoiRarity[] = ['common', 'rare', 'epic', 'legendary'];
  let idx = order.indexOf(base);
  if (sheen > 0.75) idx = Math.min(order.length - 1, idx + 1);
  if (finLength > 1.28) idx = Math.min(order.length - 1, idx + 1);
  return order[idx];
}

export function breedKoi(parentA: KoiRecord, parentB: KoiRecord): KoiRecord {
  const odds = previewBreedingOdds(parentA, parentB);
  const total = odds.reduce((sum, o) => sum + o.chance, 0);
  let roll = Math.random() * total;
  let chosenType = odds[0].type;

  for (const o of odds) {
    roll -= o.chance;
    if (roll <= 0) {
      chosenType = o.type;
      break;
    }
  }

  const breed = KOI_BREEDS[chosenType];
  const blendFactor = 0.25 + Math.random() * 0.5;

  // Inherit color traits gently around the chosen breed's iconic palette
  const inheritedBase =
    chosenType === parentA.genome.patternType || chosenType === parentB.genome.patternType
      ? lerpColor(parentA.genome.baseColor, parentB.genome.baseColor, blendFactor)
      : breed.sampleBase;
  const inheritedSecondary =
    chosenType === parentA.genome.patternType || chosenType === parentB.genome.patternType
      ? lerpColor(parentA.genome.secondaryColor, parentB.genome.secondaryColor, blendFactor)
      : breed.sampleSecondary;

  const metallicSheen = clamp(
    lerp(parentA.genome.metallicSheen, parentB.genome.metallicSheen, Math.random()) +
      (Math.random() * 0.18 - 0.04) +
      (chosenType === 'ogon' ? 0.35 : 0),
    0,
    1,
  );
  const finLength = clamp(
    lerp(parentA.genome.finLength, parentB.genome.finLength, Math.random()) +
      (Math.random() * 0.16 - 0.06),
    0.85,
    1.45,
  );

  const genome: KoiGenome = {
    baseColor: inheritedBase,
    secondaryColor: inheritedSecondary,
    accentColor: breed.sampleAccent,
    patternType: chosenType,
    spotSeed: Math.floor(Math.random() * 1_000_000),
    metallicSheen,
    finLength,
    rarity: upgradeRarity(breed.baseRarity, metallicSheen, finLength),
  };

  return {
    id: createKoiId(),
    name: generateKoiName(),
    genome,
    growth: 0.32,
    bornAt: Date.now(),
    parentIds: [parentA.id, parentB.id],
    mealsEaten: 0,
  };
}
