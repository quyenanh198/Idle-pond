export type TimeOfDay = 'morning' | 'noon' | 'sunset' | 'night';

export type WeatherMode = 'clear' | 'rain';

export type ActiveTool = 'ripple' | 'feed';

export type ModalType = 'fish' | 'breed' | 'shop' | 'audio' | null;

export type KoiPatternType =
  | 'kohaku' | 'sanke' | 'showa'
  | 'tancho' | 'tanchoSanke' | 'tanchoShowa'
  | 'shiroBekko' | 'akaBekko' | 'kiBekko'
  | 'utsuri' | 'hiUtsuri' | 'kiUtsuri'
  | 'asagi' | 'shusui'
  | 'koromo' | 'goshiki' | 'showaKoromo'
  | 'ogon' | 'platinum' | 'orenji' | 'kinMatsuba' | 'ginMatsuba'
  | 'hariwake' | 'sakuraOgon' | 'yamato' | 'kujaku' | 'ginBekko'
  | 'kinShowa' | 'ginShiro' | 'kinKiUtsuri'
  | 'shiroMuji' | 'benigoi' | 'kigoi' | 'kiKohaku' | 'chagoi' | 'soragoi' | 'ochiba'
  | 'kumonryu' | 'beniKumonryu' | 'kikokuryu' | 'kinKikokuryu' | 'karasu';

export type KoiGroup =
  | 'gosanke' | 'tancho' | 'bekko' | 'utsurimono' | 'asagi' | 'koromo'
  | 'hikariMuji' | 'hikariMoyo' | 'hikariUtsuri' | 'kawarimono';

/** Copies of each gene a koi carries. */
export type GeneCopies = 0 | 1 | 2;

export interface KoiGenes {
  /** 0 white, 1 red in patches, 2 red all over. */
  red: GeneCopies;
  /** Two copies turn red to yellow. */
  yellow: GeneCopies;
  /** Small black spots on the back. */
  bekko: GeneCopies;
  /** Large black bands that wrap the body and head. */
  utsuri: GeneCopies;
  metal: GeneCopies;
  /** One copy nets the pattern (Koromo), two make an Asagi. */
  net: GeneCopies;
  /** Two copies leave the skin without scales (Doitsu). */
  bare: GeneCopies;
  /** Glittering scales. */
  ginrin: GeneCopies;
}

/** Show qualities, 0 to 1. Young take after the average of their parents. */
export interface KoiTraits {
  /** Depth of the red or yellow. */
  hi: number;
  /** Depth of the black. */
  sumi: number;
  /** Purity of the white. */
  white: number;
  /** Sharpness of the pattern's edges. */
  kiwa: number;
  /** Lustre of the skin. */
  skin: number;
  /** Size and build. */
  body: number;
  /** How much of the body the red covers; not a quality in itself. */
  cover: number;
}

export type KoiRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type GrowthStage = 'fry' | 'juvenile' | 'adult';

export interface KoiGenome {
  /** The variety its genes show; see classify(). */
  patternType: KoiPatternType;
  genes: KoiGenes;
  traits: KoiTraits;
  /** Red gathered into a single spot on the head. */
  tancho: boolean;
  spotSeed: number;
  finLength: number; // 0.85..1.45
  rarity: KoiRarity;
}

export interface KoiRecord {
  id: string;
  name: string;
  genome: KoiGenome;
  growth: number; // 0.32 newly hatched, 0.78 adult, then slowly on towards FULL_GROWN
  bornAt: number;
  parentIds?: [string, string];
  mealsEaten: number;
}

export interface PondDecorCounts {
  lotusCount: number;
  turtleCount: number;
  frogCount: number;
  butterflyCount: number;
}

export interface RippleEvent {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  strength: number;
  speed: number;
  tint: number;
}

export type PhotoFilter = 'natural' | 'warm' | 'nostalgia' | 'jade';

export interface AudioVolumes {
  muted: boolean;
  master: number;
  water: number;
  rain: number;
  sfx: number;
  chimes: number;
}

export type PondThemeId =
  | 'default'
  | 'bg0'
  | 'bg1'
  | 'bg2'
  | 'bg3'
  | 'bg4'
  | 'bg5'
  | 'bg6';

export interface PondThemeMeta {
  id: PondThemeId;
  label: string;
  subtitle: string;
  thumb: string;
}

export const POND_THEMES: PondThemeMeta[] = [
  { id: 'default', label: 'Mặc Định', subtitle: 'Đáy động', thumb: import.meta.env.BASE_URL + 'art/zen-garden/bed.webp' },
  { id: 'bg0', label: 'Zen Garden', subtitle: 'Vườn Thiền', thumb: import.meta.env.BASE_URL + 'art/zen-garden/bg0.webp' },
  { id: 'bg1', label: 'Lotus Sanctuary', subtitle: 'Đầm Sen', thumb: import.meta.env.BASE_URL + 'art/zen-garden/bg1.webp' },
  { id: 'bg2', label: 'Bamboo Forest', subtitle: 'Rừng Trúc', thumb: import.meta.env.BASE_URL + 'art/zen-garden/bg2.webp' },
  { id: 'bg3', label: 'Moonlight Pond', subtitle: 'Hồ Trăng', thumb: import.meta.env.BASE_URL + 'art/zen-garden/bg3.webp' },
  { id: 'bg4', label: 'Autumn Serenity', subtitle: 'Thu Vàng', thumb: import.meta.env.BASE_URL + 'art/zen-garden/bg4.webp' },
  { id: 'bg5', label: 'Snow Garden', subtitle: 'Vườn Tuyết', thumb: import.meta.env.BASE_URL + 'art/zen-garden/bg5.webp' },
  { id: 'bg6', label: 'Celestial Pond', subtitle: 'Ngân Hà', thumb: import.meta.env.BASE_URL + 'art/zen-garden/bg6.webp' },
];

