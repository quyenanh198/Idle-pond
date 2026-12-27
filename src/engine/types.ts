export type TimeOfDay = 'morning' | 'noon' | 'sunset' | 'night';

export type WeatherMode = 'clear' | 'rain';

export type ActiveTool = 'ripple' | 'feed';

export type ModalType = 'fish' | 'breed' | 'shop' | 'audio' | null;

export type KoiPatternType =
  | 'kohaku'
  | 'sanke'
  | 'showa'
  | 'tancho'
  | 'ogon'
  | 'asagi'
  | 'utsuri';

export type KoiRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type GrowthStage = 'fry' | 'juvenile' | 'adult';

export interface KoiGenome {
  baseColor: number;
  secondaryColor: number;
  accentColor: number;
  patternType: KoiPatternType;
  spotSeed: number;
  metallicSheen: number; // 0..1
  finLength: number; // 0.85..1.45
  rarity: KoiRarity;
}

export interface KoiRecord {
  id: string;
  name: string;
  genome: KoiGenome;
  growth: number; // 0..1 (1 = full adult)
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
