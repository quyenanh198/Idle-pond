import { useState } from 'react';
import { BookOpen, Fish, Lock, X } from 'lucide-react';
import { SHOP_LIMITS, usePondStore } from '../store/usePondStore';
import {
  ALL_PATTERN_TYPES,
  getGrowthLabel,
  KOI_BREEDS,
  RARITY_META,
} from '../engine/koi/koiGenetics';
import { KoiSwatch } from './KoiSwatch';

export function FishCollectionModal() {
  const activeModal = usePondStore((s) => s.activeModal);
  const koiList = usePondStore((s) => s.koiList);
  const koiDex = usePondStore((s) => s.koiDex);
  const setActiveModal = usePondStore((s) => s.setActiveModal);
  const selectKoi = usePondStore((s) => s.selectKoi);

  const [tab, setTab] = useState<'pond' | 'dex'>('pond');

  if (activeModal !== 'fish') return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/30 backdrop-blur-[2px]">
      <div className="glass-panel w-full max-w-2xl rounded-3xl p-5 text-stone-100 max-h-[84vh] flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Fish className="w-5 h-5 text-amber-200" />
            <h2 className="text-lg font-semibold">Đàn Cá & Bộ Sưu Tập</h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="rounded-full p-1.5 text-stone-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('pond')}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
              tab === 'pond'
                ? 'bg-teal-300/25 border border-teal-200/40 text-white'
                : 'bg-white/5 border border-white/10 text-stone-300 hover:bg-white/10'
            }`}
          >
            <Fish className="w-3.5 h-3.5" />
            Trong hồ ({koiList.length}/{SHOP_LIMITS.maxKoi})
          </button>
          <button
            type="button"
            onClick={() => setTab('dex')}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
              tab === 'dex'
                ? 'bg-amber-300/25 border border-amber-200/40 text-white'
                : 'bg-white/5 border border-white/10 text-stone-300 hover:bg-white/10'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Koi Dex ({koiDex.length}/{ALL_PATTERN_TYPES.length})
          </button>
        </div>

        {tab === 'pond' ? (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pond-scroll pr-1">
            {koiList.map((k) => {
              const breed = KOI_BREEDS[k.genome.patternType];
              const rarity = RARITY_META[k.genome.rarity];
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => {
                    selectKoi(k.id);
                    setActiveModal(null);
                  }}
                  className="flex items-center gap-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 p-3 text-left transition cursor-pointer"
                >
                  <div className="rounded-xl bg-teal-950/70 border border-white/10 p-1.5 shrink-0">
                    <KoiSwatch genome={k.genome} className="w-16 h-8" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold truncate">{k.name}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] shrink-0 ${rarity.badgeBg} ${rarity.colorClass}`}
                      >
                        {rarity.label}
                      </span>
                    </div>
                    <div className="text-xs text-stone-300/85 truncate mt-0.5">
                      {breed.label} · {getGrowthLabel(k.growth)}
                    </div>
                    <div className="mt-1.5 h-1 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-300 to-emerald-300"
                        style={{ width: `${Math.round(k.growth * 100)}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pond-scroll pr-1">
            {ALL_PATTERN_TYPES.map((type) => {
              const info = KOI_BREEDS[type];
              const rarity = RARITY_META[info.baseRarity];
              const unlocked = koiDex.includes(type);
              return (
                <div
                  key={type}
                  className={`flex items-center gap-3 rounded-2xl border p-3 ${
                    unlocked
                      ? 'bg-white/6 border-white/12'
                      : 'bg-white/3 border-white/6 opacity-65'
                  }`}
                >
                  <div className="rounded-xl bg-teal-950/70 border border-white/10 p-1.5 shrink-0 flex items-center justify-center w-19 h-11">
                    {unlocked ? (
                      <KoiSwatch
                        genome={{
                          baseColor: info.sampleBase,
                          secondaryColor: info.sampleSecondary,
                          accentColor: info.sampleAccent,
                          patternType: type,
                          spotSeed: 1,
                          metallicSheen: type === 'ogon' ? 0.9 : 0.2,
                          finLength: 1,
                          rarity: info.baseRarity,
                        }}
                        className="w-16 h-8"
                      />
                    ) : (
                      <Lock className="w-5 h-5 text-stone-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-semibold truncate">
                        {unlocked ? info.label : 'Chưa khám phá'}
                      </h3>
                      <span
                        className={`rounded-full border px-1.5 py-0.5 text-[10px] ${rarity.badgeBg} ${rarity.colorClass}`}
                      >
                        {rarity.label}
                      </span>
                    </div>
                    <p className="text-xs text-stone-300/80 mt-0.5 leading-snug">
                      {unlocked
                        ? info.description
                        : 'Lai tạo hoặc ấp trứng để mở khoá giống cá này.'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
