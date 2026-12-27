import { useState } from 'react';
import { genesOf, GROUPS, recipeHint, varietyName } from '../engine/koi/koiVarieties';
import { BookOpen, Fish, Lock, X } from 'lucide-react';
import { SHOP_LIMITS, usePondStore } from '../store/usePondStore';
import {
  ALL_PATTERN_TYPES,
  FULL_GROWN,
  KOI_BREEDS,
  koiLength,
  koiScore,
  makeGenome,
  RARITY_META,
} from '../engine/koi/koiGenetics';
import type { KoiPatternType } from '../engine/types';
import { KoiSwatch } from './KoiSwatch';

/** A fine example of a variety for its page in the Koi Dex. */
const specimen = (type: KoiPatternType) => {
  const tancho = KOI_BREEDS[type].group === 'tancho';
  const traits = { hi: 0.85, sumi: 0.9, white: 0.9, kiwa: 0.85, skin: 0.8, body: 0.8, cover: tancho ? 0.15 : 0.5 };
  return makeGenome(genesOf(type), traits, tancho, 505, 1.1);
};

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
                      {varietyName(k.genome)} · {koiLength(k)} cm · {koiScore(k.genome)} điểm
                    </div>
                    <div className="mt-1.5 h-1 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-300 to-emerald-300"
                        style={{ width: `${Math.round((k.growth / FULL_GROWN) * 100)}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 space-y-4 overflow-y-auto pond-scroll pr-1">
            {GROUPS.map((group) => {
              const types = ALL_PATTERN_TYPES.filter((t) => KOI_BREEDS[t].group === group.id);
              return (
                <section key={group.id}>
                  <h3 className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-amber-100">
                    {group.label}
                    <span className="text-xs font-normal text-stone-300">{group.note}</span>
                    <span className="ml-auto text-xs font-normal tabular-nums text-stone-300">
                      {types.filter((t) => koiDex.includes(t)).length}/{types.length}
                    </span>
                  </h3>
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {types.map((type) => {
                      const info = KOI_BREEDS[type];
                      const rarity = RARITY_META[info.baseRarity];
                      const unlocked = koiDex.includes(type);
                      return (
                        <div
                          key={type}
                          className={`flex items-center gap-3 rounded-2xl border p-3 ${
                            unlocked ? 'bg-white/6 border-white/12' : 'bg-white/3 border-white/6'
                          }`}
                        >
                          <div className="rounded-xl bg-teal-950/70 border border-white/10 p-1.5 shrink-0 flex items-center justify-center w-24 h-13">
                            {unlocked ? (
                              <KoiSwatch genome={specimen(type)} className="w-full h-auto" />
                            ) : (
                              <Lock className="w-5 h-5 text-stone-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h4 className={`text-sm font-semibold ${unlocked ? '' : 'text-stone-300'}`}>{info.label}</h4>
                              <span
                                className={`rounded-full border px-1.5 py-0.5 text-[10px] ${rarity.badgeBg} ${rarity.colorClass}`}
                              >
                                {rarity.label}
                              </span>
                            </div>
                            <p className="text-xs text-stone-300 mt-0.5 leading-snug">
                              {unlocked ? info.description : `Gợi ý lai: ${recipeHint(type)}`}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
