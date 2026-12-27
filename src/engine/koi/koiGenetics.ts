import type {
  GrowthStage,
  KoiGenome,
  KoiPatternType,
  KoiRarity,
  KoiRecord,
} from '../types';
import { createRng } from '../utils/random';

export interface KoiBreedInfo {
  type: KoiPatternType;
  label: string;
  jpName: string;
  description: string;
  baseRarity: KoiRarity;
  sampleBase: number;
  sampleSecondary: number;
  sampleAccent: number;
}

export const KOI_BREEDS: Record<KoiPatternType, KoiBreedInfo> = {
  kohaku: {
    type: 'kohaku',
    label: 'Kohaku',
    jpName: '紅白',
    description: 'Thân trắng ngà thanh khiết điểm mảng đỏ son rực rỡ.',
    baseRarity: 'common',
    sampleBase: 0xf7f1e6,
    sampleSecondary: 0xe34a2d,
    sampleAccent: 0xf07843,
  },
  sanke: {
    type: 'sanke',
    label: 'Taisho Sanke',
    jpName: '大正三色',
    description: 'Ba sắc trắng, đỏ cam và đốm mực đen sumi cân đối.',
    baseRarity: 'common',
    sampleBase: 0xf6efe2,
    sampleSecondary: 0xdc4427,
    sampleAccent: 0x1e2226,
  },
  showa: {
    type: 'showa',
    label: 'Showa Sanshoku',
    jpName: '昭和三色',
    description: 'Nền đen tuyền mạnh mẽ nổi bật mảng đỏ và ánh trắng.',
    baseRarity: 'rare',
    sampleBase: 0x1d2229,
    sampleSecondary: 0xd93f26,
    sampleAccent: 0xf5efe6,
  },
  tancho: {
    type: 'tancho',
    label: 'Tancho',
    jpName: '丹頂',
    description: 'Biểu tượng may mắn với chấm đỏ tròn duy nhất trên đỉnh đầu.',
    baseRarity: 'rare',
    sampleBase: 0xfbf7f0,
    sampleSecondary: 0xd82b2b,
    sampleAccent: 0xf4a896,
  },
  ogon: {
    type: 'ogon',
    label: 'Yamabuki Ogon',
    jpName: '山吹黄金',
    description: 'Cá koi vàng ánh kim quý phái tỏa sáng lấp lánh dưới nắng.',
    baseRarity: 'epic',
    sampleBase: 0xf2b738,
    sampleSecondary: 0xffe07a,
    sampleAccent: 0xc97b18,
  },
  asagi: {
    type: 'asagi',
    label: 'Asagi',
    jpName: '浅黄',
    description: 'Lưng xanh ngọc ánh bạc kết hợp vây và bụng cam san hô hiếm gặp.',
    baseRarity: 'legendary',
    sampleBase: 0x7da2b8,
    sampleSecondary: 0xe6653c,
    sampleAccent: 0xdcebf2,
  },
  utsuri: {
    type: 'utsuri',
    label: 'Shiro Utsuri',
    jpName: '白写り',
    description: 'Tương phản trắng đen nghệ thuật như nét bút thuỷ mặc.',
    baseRarity: 'epic',
    sampleBase: 0xf2ede4,
    sampleSecondary: 0x1a1e24,
    sampleAccent: 0x454d59,
  },
};

export const ALL_PATTERN_TYPES: KoiPatternType[] = [
  'kohaku',
  'sanke',
  'showa',
  'tancho',
  'ogon',
  'asagi',
  'utsuri',
];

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
  if (growth < 0.78) return 'juvenile';
  return 'adult';
}

export function getGrowthLabel(growth: number): string {
  const stage = getGrowthStage(growth);
  if (stage === 'fry') return 'Cá con';
  if (stage === 'juvenile') return 'Đang lớn';
  return 'Trưởng thành';
}

export function createKoiId(): string {
  return `koi_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateRandomGenome(
  preferredType?: KoiPatternType,
  seedInput?: number,
): KoiGenome {
  const seed = seedInput ?? Math.floor(Math.random() * 1_000_000);
  const rng = createRng(seed);

  let patternType: KoiPatternType;
  if (preferredType) {
    patternType = preferredType;
  } else {
    const roll = rng();
    if (roll < 0.28) patternType = 'kohaku';
    else if (roll < 0.48) patternType = 'sanke';
    else if (roll < 0.64) patternType = 'showa';
    else if (roll < 0.78) patternType = 'tancho';
    else if (roll < 0.89) patternType = 'utsuri';
    else if (roll < 0.96) patternType = 'ogon';
    else patternType = 'asagi';
  }

  const breed = KOI_BREEDS[patternType];
  let baseColor = breed.sampleBase;
  let secondaryColor = breed.sampleSecondary;
  let accentColor = breed.sampleAccent;

  // Natural color variations per breed
  if (patternType === 'kohaku' || patternType === 'sanke' || patternType === 'tancho') {
    const reds = [0xe43f26, 0xee5a28, 0xd63128, 0xf26930, 0xcf2f35];
    secondaryColor = reds[Math.floor(rng() * reds.length)];
    const whites = [0xfbf7f0, 0xf6efe4, 0xf4ece0, 0xfffaf2];
    baseColor = whites[Math.floor(rng() * whites.length)];
  } else if (patternType === 'ogon') {
    const golds = [0xf4be3c, 0xf0a828, 0xe8c456, 0xf7cf65];
    baseColor = golds[Math.floor(rng() * golds.length)];
    secondaryColor = 0xfff0a6;
    accentColor = 0xc97b16;
  } else if (patternType === 'asagi') {
    const blues = [0x6e98b5, 0x7ca6bd, 0x5c84a3];
    baseColor = blues[Math.floor(rng() * blues.length)];
    secondaryColor = rng() > 0.5 ? 0xe6653c : 0xe87b48;
    accentColor = 0xdff0f7;
  }

  const metallicSheen =
    patternType === 'ogon'
      ? 0.75 + rng() * 0.25
      : patternType === 'asagi'
        ? 0.45 + rng() * 0.35
        : rng() * 0.3;

  const finLength = 0.9 + rng() * 0.4;

  let rarity: KoiRarity = breed.baseRarity;
  if (metallicSheen > 0.78 && rarity === 'common') rarity = 'rare';
  if (finLength > 1.24 && rarity === 'rare') rarity = 'epic';

  return {
    baseColor,
    secondaryColor,
    accentColor,
    patternType,
    spotSeed: Math.floor(rng() * 100_000),
    metallicSheen,
    finLength,
    rarity,
  };
}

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
