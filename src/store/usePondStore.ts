import { create } from 'zustand';
import {
  createKoiId,
  createStarterKoiList,
  generateKoiName,
  generateRandomGenome,
  growByMeal,
  growByTime,
  RARITY_META,
  upgradeKoiRecord,
} from '../engine/koi/koiGenetics';
import { breedClutch } from '../engine/koi/koiBreeding';
import { loadSave, storeSave } from './cloudSave';
import type {
  ActiveTool,
  AudioVolumes,
  KoiPatternType,
  KoiRecord,
  ModalType,
  PhotoFilter,
  PondDecorCounts,
  PondThemeId,
  TimeOfDay,
  WeatherMode,
} from '../engine/types';

export const SHOP_PRICES = {
  koiEgg: 45,
  lotus: 35,
  turtle: 90,
  frog: 70,
  butterfly: 55,
  breed: 60,
} as const;

export const SHOP_LIMITS: PondDecorCounts & { maxKoi: number } = {
  maxKoi: 18,
  lotusCount: 20,
  turtleCount: 6,
  frogCount: 6,
  butterflyCount: 8,
};

interface SavedState {
  dewDrops: number;
  koiList: KoiRecord[];
  decor: PondDecorCounts;
  koiDex: KoiPatternType[];
  /** Fry waiting for the player to choose one. */
  clutch: KoiRecord[];
  /** When adults were last given their growth over time. */
  agedAt: number;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  pondTheme: PondThemeId;
  audio: AudioVolumes;
}

const DEFAULT_AUDIO: AudioVolumes = {
  muted: false,
  master: 0.72,
  water: 0.65,
  rain: 0.55,
  sfx: 0.75,
  chimes: 0.65,
};

/** The most time away that counts, so a wrong clock cannot make giants. */
const MAX_AWAY_MS = 30 * 86_400_000;

const aged = (koi: KoiRecord[], ms: number): KoiRecord[] =>
  koi.map((k) => ({ ...k, growth: growByTime(k.growth, Math.min(ms, MAX_AWAY_MS)) }));

function loadInitialState(): SavedState {
  const starterKoi = createStarterKoiList();
  const defaults: SavedState = {
    dewDrops: 180,
    koiList: starterKoi,
    decor: {
      lotusCount: 12,
      turtleCount: 2,
      frogCount: 2,
      butterflyCount: 3,
    },
    koiDex: Array.from(new Set(starterKoi.map((k) => k.genome.patternType))),
    clutch: [],
    agedAt: Date.now(),
    timeOfDay: 'noon',
    weather: 'clear',
    pondTheme: 'default',
    audio: DEFAULT_AUDIO,
  };

  try {
    const parsed = loadSave() as Partial<SavedState> | null;
    if (!parsed || !Array.isArray(parsed.koiList) || parsed.koiList.length === 0) {
      return defaults;
    }
    // Time away counts too. This is not saved here: opening a pond must not by itself be a change to send.
    const now = Date.now();
    const agedAt = typeof parsed.agedAt === 'number' ? parsed.agedAt : now;
    return {
      dewDrops: typeof parsed.dewDrops === 'number' ? parsed.dewDrops : defaults.dewDrops,
      koiList: aged(parsed.koiList.map(upgradeKoiRecord), now - agedAt),
      decor: {
        lotusCount: parsed.decor?.lotusCount ?? defaults.decor.lotusCount,
        turtleCount: parsed.decor?.turtleCount ?? defaults.decor.turtleCount,
        frogCount: parsed.decor?.frogCount ?? defaults.decor.frogCount,
        butterflyCount: parsed.decor?.butterflyCount ?? defaults.decor.butterflyCount,
      },
      koiDex: Array.isArray(parsed.koiDex) ? parsed.koiDex : defaults.koiDex,
      clutch: Array.isArray(parsed.clutch) ? parsed.clutch.map(upgradeKoiRecord) : [],
      agedAt: now,
      timeOfDay: parsed.timeOfDay ?? defaults.timeOfDay,
      weather: parsed.weather ?? defaults.weather,
      pondTheme: parsed.pondTheme ?? defaults.pondTheme,
      audio: { ...DEFAULT_AUDIO, ...(parsed.audio ?? {}) },
    };
  } catch {
    return defaults;
  }
}

export interface PondStoreState extends SavedState {
  selectedKoiId: string | null;
  activeTool: ActiveTool;
  activeModal: ModalType;
  zenMode: boolean;
  photoMode: boolean;
  photoTimeScale: 0 | 0.25 | 1;
  photoFilter: PhotoFilter;
  photoFrame: boolean;
  parentSlotA: string | null;
  parentSlotB: string | null;
  lastHatchedKoiId: string | null;

  // Actions
  addDew: (amount: number) => void;
  recordKoiMeal: (koiId: string) => number;
  /** Adds the growth of the time since the last call, for a pond left open. */
  ageKoi: () => void;
  selectKoi: (id: string | null) => void;
  renameKoi: (id: string, name: string) => void;
  /** Pays for a clutch and lays it; false when it cannot be paid for. */
  layClutch: (parentA: KoiRecord, parentB: KoiRecord) => boolean;
  /** Keeps one fry of the clutch and lets the others go. */
  keepFry: (id: string) => void;
  setActiveTool: (tool: ActiveTool) => void;
  setActiveModal: (modal: ModalType) => void;
  toggleZenMode: () => void;
  setTimeOfDay: (time: TimeOfDay) => void;
  cycleTimeOfDay: () => void;
  toggleWeather: () => void;
  setPondTheme: (theme: PondThemeId) => void;
  setPhotoMode: (enabled: boolean) => void;
  setPhotoTimeScale: (scale: 0 | 0.25 | 1) => void;
  setPhotoFilter: (filter: PhotoFilter) => void;
  togglePhotoFrame: () => void;
  setParentSlot: (slot: 'A' | 'B', id: string | null) => void;
  updateAudio: (patch: Partial<AudioVolumes>) => void;
  clearLastHatched: () => void;

  // Shop actions
  buyKoiEgg: () => KoiRecord | null;
  buyDecor: (kind: keyof PondDecorCounts) => boolean;
}

const initial = loadInitialState();

const saveSnapshot = (state: PondStoreState) => {
  storeSave({
    dewDrops: state.dewDrops,
    koiList: state.koiList,
    decor: state.decor,
    koiDex: state.koiDex,
    clutch: state.clutch,
    agedAt: state.agedAt,
    timeOfDay: state.timeOfDay,
    weather: state.weather,
    pondTheme: state.pondTheme,
    audio: state.audio,
  });
};

const TIME_ORDER: TimeOfDay[] = ['morning', 'noon', 'sunset', 'night'];

export const usePondStore = create<PondStoreState>((set, get) => ({
  ...initial,
  selectedKoiId: null,
  activeTool: 'ripple',
  activeModal: null,
  zenMode: false,
  photoMode: false,
  photoTimeScale: 1,
  photoFilter: 'natural',
  photoFrame: true,
  parentSlotA: null,
  parentSlotB: null,
  lastHatchedKoiId: null,

  addDew: (amount) =>
    set((state) => {
      const next = { ...state, dewDrops: Math.max(0, state.dewDrops + Math.round(amount)) };
      saveSnapshot(next);
      return { dewDrops: next.dewDrops };
    }),

  recordKoiMeal: (koiId) => {
    let earned = 8;
    set((state) => {
      const koiList = state.koiList.map((k) => {
        if (k.id !== koiId) return k;
        const mult = RARITY_META[k.genome.rarity].dewMultiplier;
        earned = Math.round(6 * mult + 2);
        return {
          ...k,
          mealsEaten: k.mealsEaten + 1,
          growth: growByMeal(k.growth),
        };
      });
      const next = {
        ...state,
        koiList,
        dewDrops: state.dewDrops + earned,
      };
      saveSnapshot(next);
      return { koiList, dewDrops: next.dewDrops };
    });
    return earned;
  },

  ageKoi: () =>
    set((state) => {
      const now = Date.now();
      const next = { koiList: aged(state.koiList, now - state.agedAt), agedAt: now };
      saveSnapshot({ ...state, ...next });
      return next;
    }),

  selectKoi: (id) => set({ selectedKoiId: id }),

  renameKoi: (id, name) =>
    set((state) => {
      const trimmed = name.trim().slice(0, 18);
      if (!trimmed) return {};
      const koiList = state.koiList.map((k) =>
        k.id === id ? { ...k, name: trimmed } : k,
      );
      saveSnapshot({ ...state, koiList });
      return { koiList };
    }),

  layClutch: (parentA, parentB) => {
    const state = get();
    if (state.clutch.length || state.dewDrops < SHOP_PRICES.breed || state.koiList.length >= SHOP_LIMITS.maxKoi) return false;
    const next = { dewDrops: state.dewDrops - SHOP_PRICES.breed, clutch: breedClutch(parentA, parentB) };
    saveSnapshot({ ...state, ...next });
    set(next);
    return true;
  },

  keepFry: (id) =>
    set((state) => {
      const record = state.clutch.find((k) => k.id === id);
      if (!record || state.koiList.length >= SHOP_LIMITS.maxKoi) return {};
      const next = {
        koiList: [...state.koiList, record],
        koiDex: state.koiDex.includes(record.genome.patternType)
          ? state.koiDex
          : [...state.koiDex, record.genome.patternType],
        clutch: [],
        lastHatchedKoiId: record.id,
      };
      saveSnapshot({ ...state, ...next });
      return next;
    }),

  setActiveTool: (tool) => set({ activeTool: tool }),
  setActiveModal: (modal) => set({ activeModal: modal }),
  toggleZenMode: () => set((s) => ({ zenMode: !s.zenMode, activeModal: null })),

  setTimeOfDay: (time) =>
    set((state) => {
      const next = { ...state, timeOfDay: time };
      saveSnapshot(next);
      return { timeOfDay: time };
    }),

  cycleTimeOfDay: () => {
    const idx = TIME_ORDER.indexOf(get().timeOfDay);
    const nextTime = TIME_ORDER[(idx + 1) % TIME_ORDER.length];
    get().setTimeOfDay(nextTime);
  },

  toggleWeather: () =>
    set((state) => {
      const weather: WeatherMode = state.weather === 'clear' ? 'rain' : 'clear';
      saveSnapshot({ ...state, weather });
      return { weather };
    }),

  setPondTheme: (pondTheme) =>
    set((state) => {
      saveSnapshot({ ...state, pondTheme });
      return { pondTheme };
    }),

  setPhotoMode: (enabled) =>
    set({
      photoMode: enabled,
      activeModal: null,
      selectedKoiId: null,
      photoTimeScale: enabled ? 1 : 1,
    }),

  setPhotoTimeScale: (scale) => set({ photoTimeScale: scale }),
  setPhotoFilter: (filter) => set({ photoFilter: filter }),
  togglePhotoFrame: () => set((s) => ({ photoFrame: !s.photoFrame })),

  setParentSlot: (slot, id) =>
    set(slot === 'A' ? { parentSlotA: id } : { parentSlotB: id }),

  updateAudio: (patch) =>
    set((state) => {
      const audio = { ...state.audio, ...patch };
      saveSnapshot({ ...state, audio });
      return { audio };
    }),

  clearLastHatched: () => set({ lastHatchedKoiId: null }),

  buyKoiEgg: () => {
    const state = get();
    if (
      state.dewDrops < SHOP_PRICES.koiEgg ||
      state.koiList.length >= SHOP_LIMITS.maxKoi
    ) {
      return null;
    }
    const genome = generateRandomGenome();
    const newKoi: KoiRecord = {
      id: createKoiId(),
      name: generateKoiName(),
      genome,
      growth: 0.34,
      bornAt: Date.now(),
      mealsEaten: 0,
    };
    const koiList = [...state.koiList, newKoi];
    const koiDex = state.koiDex.includes(genome.patternType)
      ? state.koiDex
      : [...state.koiDex, genome.patternType];
    const next = {
      ...state,
      dewDrops: state.dewDrops - SHOP_PRICES.koiEgg,
      koiList,
      koiDex,
      lastHatchedKoiId: newKoi.id,
    };
    saveSnapshot(next);
    set({
      dewDrops: next.dewDrops,
      koiList,
      koiDex,
      lastHatchedKoiId: newKoi.id,
    });
    return newKoi;
  },

  buyDecor: (kind) => {
    const state = get();
    const priceMap: Record<keyof PondDecorCounts, number> = {
      lotusCount: SHOP_PRICES.lotus,
      turtleCount: SHOP_PRICES.turtle,
      frogCount: SHOP_PRICES.frog,
      butterflyCount: SHOP_PRICES.butterfly,
    };
    const cost = priceMap[kind];
    if (state.dewDrops < cost || state.decor[kind] >= SHOP_LIMITS[kind]) {
      return false;
    }
    const decor = { ...state.decor, [kind]: state.decor[kind] + 1 };
    const dewDrops = state.dewDrops - cost;
    saveSnapshot({ ...state, dewDrops, decor });
    set({ dewDrops, decor });
    return true;
  },
}));
