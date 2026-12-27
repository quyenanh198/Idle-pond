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

