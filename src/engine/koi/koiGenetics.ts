import type {
  GeneCopies,
  GrowthStage,
  KoiGenes,
  KoiGenome,
  KoiPatternType,
  KoiRarity,
  KoiRecord,
  KoiTraits,
} from '../types';
import { clamp, createRng } from '../utils/random';
import { ALL_PATTERN_TYPES, classify, genesOf, KOI_BREEDS } from './koiVarieties';
import { patternBalance } from './koiPattern';

export { ALL_PATTERN_TYPES, KOI_BREEDS };

export const RARITY_META: Record<
  KoiRarity,
  { label: string; colorClass: string; badgeBg: string; dewMultiplier: number }
> = {
  common: {
    label: 'Phổ thông',
    colorClass: 'text-emerald-200',
    badgeBg: 'bg-emerald-500/20 border-emerald-300/30',
    dewMultiplier: 1,
  },
  rare: {
    label: 'Hiếm',
    colorClass: 'text-sky-200',
    badgeBg: 'bg-sky-500/20 border-sky-300/30',
    dewMultiplier: 1.45,
  },
  epic: {
    label: 'Quý hiếm',
    colorClass: 'text-amber-200',
    badgeBg: 'bg-amber-500/20 border-amber-300/30',
    dewMultiplier: 2,
  },
  legendary: {
    label: 'Huyền thoại',
    colorClass: 'text-rose-200',
    badgeBg: 'bg-rose-500/25 border-rose-300/35',
    dewMultiplier: 2.8,
  },
};

const POETIC_NAMES = [
  'Aoi',
  'Hana',
  'Koiro',
  'Momo',
  'Ren',
  'Sora',
  'Yuki',
  'Akari',
  'Haru',
  'Kaede',
  'Kiku',
  'Nami',
  'Sakura',
  'Taki',
  'Umi',
  'Yume',
  'Kaze',
  'Hoshi',
  'Mizuki',
  'Koharu',
  'Sen',
  'Kin',
  'Beni',
  'Asa',
];

let nameCounter = 0;

export function generateKoiName(seed?: number): string {
  if (seed !== undefined) {
    return POETIC_NAMES[Math.abs(Math.floor(seed)) % POETIC_NAMES.length];
  }
  const name = POETIC_NAMES[nameCounter % POETIC_NAMES.length];
  nameCounter++;
  return name;
}

export function getGrowthStage(growth: number): GrowthStage {
  if (growth < 0.42) return 'fry';
  if (growth < ADULT) return 'juvenile';
  return 'adult';
}

/** Growth at which a koi can breed. */
export const ADULT = 0.78;
/** What a koi's growth creeps up to over the years; 1 is a young adult raised on food alone. */
export const FULL_GROWN = 1.75;

/** Growth after a meal: quick for the young, slight for adults. */
export function growByMeal(growth: number): number {
  return growth < ADULT ? growth + 0.045 : growth + (FULL_GROWN - growth) * 0.008;
}

/** An adult keeps growing on its own, ever more slowly: a third of what is left in about three days. */
export function growByTime(growth: number, ms: number): number {
  if (growth < ADULT || ms <= 0) return growth;
  return FULL_GROWN - (FULL_GROWN - growth) * Math.exp(-ms / (7.4 * 86_400_000));
}

/** Length a koi of this size would have in a real pond. */
export function koiLength(record: KoiRecord): number {
  return Math.round((16 + (record.growth - 0.32) * 54) * (0.94 + 0.12 * record.genome.traits.body));
}

export function getGrowthLabel(growth: number): string {
  const stage = getGrowthStage(growth);
  if (stage === 'fry') return 'Cá con';
  if (stage === 'juvenile') return 'Đang lớn';
  return growth > 1.25 ? 'Cá lớn' : 'Trưởng thành';
}

export function createKoiId(): string {
  return `koi_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const RARITIES: KoiRarity[] = ['common', 'rare', 'epic', 'legendary'];

export interface QualityPart {
  label: string;
  value: number; // 0..1
}

/** What a show judge would look at in this fish; a plain fish is not judged on a pattern it does not have. */
export function qualityParts(genome: KoiGenome): QualityPart[] {
  const { genes, traits } = genome;
  const black = genes.utsuri > 0 || genes.bekko > 0;
  const plain = !black && genes.red !== 1 && genes.net !== 2;
  const parts: QualityPart[] = [
    { label: 'Dáng', value: traits.body },
    { label: 'Da', value: traits.skin },
  ];
  if (genes.red > 0 || genes.net === 2) parts.push({ label: genes.yellow === 2 ? 'Sắc vàng' : 'Sắc đỏ', value: traits.hi });
  if (genes.red < 2 && genes.net < 2) parts.push({ label: 'Nền trắng', value: traits.white });
  if (black) parts.push({ label: 'Mực đen', value: traits.sumi });
  if (!plain) {
    parts.push({ label: 'Viền sắc', value: traits.kiwa });
    parts.push({ label: 'Bố cục', value: patternBalance(genome) });
  }
  return parts;
}

/** Beauty score, 0 to 100. */
export function koiScore(genome: KoiGenome): number {
  const parts = qualityParts(genome);
  return Math.round((parts.reduce((sum, p) => sum + p.value, 0) / parts.length) * 100);
}

/** Puts genes and qualities together into a fish, working out its variety and rarity. */
export function makeGenome(genes: KoiGenes, traits: KoiTraits, tancho: boolean, spotSeed: number, finLength: number): KoiGenome {
  const patternType = classify(genes, tancho);
  const genome: KoiGenome = {
    patternType,
    genes,
    traits,
    tancho: tancho && patternType.startsWith('tancho'),
    spotSeed,
    finLength,
    rarity: 'common',
  };
  const score = koiScore(genome);
  const steps = (score >= 78 ? 1 : 0) + (score >= 90 ? 1 : 0) + (genes.ginrin > 0 ? 1 : 0);
  genome.rarity = RARITIES[Math.min(RARITIES.length - 1, RARITIES.indexOf(KOI_BREEDS[patternType].baseRarity) + steps)];
  return genome;
}

const EGG_WEIGHT: Record<KoiRarity, number> = { common: 10, rare: 4, epic: 0.8, legendary: 0.1 };

/** A fish as sold in the shop: sound, but with plenty of room for a breeder to improve on. */
export function generateRandomGenome(preferredType?: KoiPatternType, seedInput?: number): KoiGenome {
  const rng = createRng(seedInput ?? Math.floor(Math.random() * 1_000_000));

  let type = preferredType;
  if (!type) {
    let roll = rng() * ALL_PATTERN_TYPES.reduce((sum, t) => sum + EGG_WEIGHT[KOI_BREEDS[t].baseRarity], 0);
    type = ALL_PATTERN_TYPES.find((t) => (roll -= EGG_WEIGHT[KOI_BREEDS[t].baseRarity]) <= 0) ?? 'kohaku';
  }

  // Genes that cannot be seen from outside.
  const genes = genesOf(type);
  for (const locus of ['bekko', 'utsuri', 'metal'] as const) if (genes[locus] === 1 && rng() < 0.3) genes[locus] = 2;
  if (genes.yellow === 0 && rng() < 0.22) genes.yellow = 1;
  if (genes.bare === 0 && rng() < 0.15) genes.bare = 1;
  if (!preferredType && rng() < 0.04) genes.ginrin = 1;

  const q = () => clamp(0.46 + (rng() + rng() - 1) * 0.28, 0.1, 0.9);
  const tancho = KOI_BREEDS[type].group === 'tancho';
  const traits: KoiTraits = {
    hi: q(), sumi: q(), white: q(), kiwa: q(), skin: q(), body: q(),
    cover: tancho ? 0.14 + rng() * 0.08 : 0.32 + rng() * 0.26,
  };
  return makeGenome(genes, traits, tancho, Math.floor(rng() * 100_000), 0.9 + rng() * 0.4);
}

/** Koi saved before genes existed had seven varieties and fixed colours. They keep their variety, fins and rarity. */
export function upgradeKoiRecord(record: KoiRecord): KoiRecord {
  const old = record.genome as KoiGenome & { metallicSheen?: number };
  if (old.genes && old.traits) return record;
  const type = KOI_BREEDS[old.patternType] ? old.patternType : 'kohaku';
  const seed = Math.abs(Math.floor(old.spotSeed)) || 1;
  const genome = generateRandomGenome(type, seed);
  if (typeof old.metallicSheen === 'number') genome.traits.skin = clamp(Math.max(genome.traits.skin, old.metallicSheen), 0, 1);
  return {
    ...record,
    genome: {
      ...genome,
      finLength: old.finLength ?? genome.finLength,
      rarity: RARITIES[Math.max(RARITIES.indexOf(old.rarity), RARITIES.indexOf(genome.rarity))],
    },
  };
}

export const asCopies = (n: number): GeneCopies => clamp(n, 0, 2) as GeneCopies;

export function createStarterKoiList(): KoiRecord[] {
  const now = Date.now();
  const presets: Array<{ name: string; type: KoiPatternType; growth: number; seed: number }> = [
    { name: 'Akari', type: 'kohaku', growth: 0.96, seed: 101 },
    { name: 'Sora', type: 'tancho', growth: 0.88, seed: 202 },
    { name: 'Kuro', type: 'showa', growth: 0.92, seed: 303 },
    { name: 'Kin', type: 'ogon', growth: 0.84, seed: 404 },
    { name: 'Hana', type: 'sanke', growth: 0.68, seed: 505 },
    { name: 'Yuki', type: 'utsuri', growth: 0.82, seed: 606 },
  ];

  return presets.map((p, i) => ({
    id: `starter_${i + 1}`,
    name: p.name,
    genome: generateRandomGenome(p.type, p.seed),
    growth: p.growth,
    bornAt: now - (presets.length - i) * 60_000,
    mealsEaten: 3 + i * 2,
  }));
}
