import { useMemo, useState } from 'react';
import { Dna, Droplets, Sparkles, X } from 'lucide-react';
import { SHOP_LIMITS, SHOP_PRICES, usePondStore } from '../store/usePondStore';
import {
  getGrowthStage,
  KOI_BREEDS,
  koiScore,
  RARITY_META,
} from '../engine/koi/koiGenetics';
import { CLUTCH_SIZE, previewBreedingOdds } from '../engine/koi/koiBreeding';
import { hiddenGenes, LOCUS_LABEL, varietyName } from '../engine/koi/koiVarieties';
import { KoiSwatch } from './KoiSwatch';

interface BreedingModalProps {
  onBreedSuccess?: () => void;
}

const SHOWN_ODDS = 7;

const percent = (p: number) => (p < 0.01 ? '<1%' : `${Math.round(p * 100)}%`);

export function BreedingModal({ onBreedSuccess }: BreedingModalProps) {
  const activeModal = usePondStore((s) => s.activeModal);
  const koiList = usePondStore((s) => s.koiList);
  const dewDrops = usePondStore((s) => s.dewDrops);
  const parentSlotA = usePondStore((s) => s.parentSlotA);
  const parentSlotB = usePondStore((s) => s.parentSlotB);

  const setActiveModal = usePondStore((s) => s.setActiveModal);
  const setParentSlot = usePondStore((s) => s.setParentSlot);
  const clutch = usePondStore((s) => s.clutch);
  const koiDex = usePondStore((s) => s.koiDex);
  const layClutch = usePondStore((s) => s.layClutch);
  const keepFry = usePondStore((s) => s.keepFry);

  const [pickingSlot, setPickingSlot] = useState<'A' | 'B' | null>(null);

  const adults = useMemo(
    () => koiList.filter((k) => getGrowthStage(k.growth) === 'adult'),
    [koiList],
  );

  const parentA = adults.find((k) => k.id === parentSlotA) ?? adults[0] ?? null;
  const parentB =
    adults.find((k) => k.id === parentSlotB && k.id !== parentA?.id) ??
    adults.find((k) => k.id !== parentA?.id) ??
    null;

  const forecast = useMemo(() => {
    if (!parentA || !parentB) return null;
    return previewBreedingOdds(parentA, parentB);
  }, [parentA, parentB]);

  if (activeModal !== 'breed') return null;

  const isFull = koiList.length >= SHOP_LIMITS.maxKoi;
  const canBreed =
    Boolean(parentA && parentB) && !isFull && dewDrops >= SHOP_PRICES.breed;

  const bestScore = Math.max(0, ...clutch.map((k) => koiScore(k.genome)));

  const handleBreed = () => {
    if (parentA && parentB && layClutch(parentA, parentB)) onBreedSuccess?.();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/30 backdrop-blur-[2px]">
      <div className="glass-panel w-full max-w-lg rounded-3xl p-5 text-stone-100 max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Dna className="w-5 h-5 text-rose-200" />
            <h2 className="text-lg font-semibold">Lai Tạo Cá Koi</h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 text-sm text-cyan-200 tabular-nums">
              <Droplets className="w-4 h-4" />
              {dewDrops.toLocaleString('vi-VN')}
            </span>
            <button
              type="button"
              onClick={() => {
                setPickingSlot(null);
                setActiveModal(null);
              }}
              className="rounded-full p-1.5 text-stone-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {clutch.length > 0 ? (
          <div className="mt-4 overflow-y-auto pond-scroll pr-1">
            <p className="text-sm text-stone-200">
              Trứng đã nở! Chọn <strong>một bé</strong> để nuôi, các bé còn lại sẽ được thả về suối.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {clutch.map((k) => {
                const score = koiScore(k.genome);
                const rarity = RARITY_META[k.genome.rarity];
                return (
                  <button
                    key={k.id}
                    type="button"
                    disabled={isFull}
                    onClick={() => {
                      keepFry(k.id);
                      onBreedSuccess?.();
                    }}
                    className={`flex flex-col items-center rounded-2xl border p-3 text-center transition ${
                      isFull ? 'opacity-50 cursor-not-allowed' : 'hover:bg-white/15 cursor-pointer'
                    } ${score === bestScore ? 'bg-amber-300/15 border-amber-200/45' : 'bg-white/5 border-white/10'}`}
                  >
                    <KoiSwatch genome={k.genome} className="w-full max-w-36 h-auto" />
                    <span className="mt-1.5 text-sm font-semibold leading-tight">{varietyName(k.genome)}</span>
                    <span className="mt-1 text-xs text-stone-200 tabular-nums">Điểm đẹp {score}</span>
                    <span className="mt-1.5 flex flex-wrap justify-center gap-1 text-[11px]">
                      <span className={`rounded-full border px-1.5 py-0.5 ${rarity.badgeBg} ${rarity.colorClass}`}>
                        {rarity.label}
                      </span>
                      {!koiDex.includes(k.genome.patternType) && (
                        <span className="rounded-full border border-amber-200/50 bg-amber-300/25 px-1.5 py-0.5 text-amber-50">
                          Giống mới
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            {isFull && <p className="mt-3 text-xs text-amber-100">Hồ đã đầy, chưa thể nhận thêm cá.</p>}
          </div>
        ) : adults.length < 2 ? (
          <div className="py-10 text-center text-sm text-stone-300">
            Cần ít nhất <strong>2 chú cá koi trưởng thành</strong> để bắt đầu lai tạo. Hãy cho cá ăn để chúng lớn nhanh hơn nhé!
          </div>
        ) : (
          <div className="mt-4 space-y-4 overflow-y-auto pond-scroll pr-1">
            {/* Parent slots */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2 sm:gap-3">
              {parentA && (
                <button
                  type="button"
                  onClick={() => setPickingSlot(pickingSlot === 'A' ? null : 'A')}
                  className={`flex flex-col items-center justify-center rounded-2xl border p-3 transition cursor-pointer min-w-0 ${
                    pickingSlot === 'A'
                      ? 'bg-rose-300/20 border-rose-200/50'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <span className="text-[11px] text-stone-300 mb-1">
                    Cá Bố / Mẹ 1
                  </span>
                  <KoiSwatch genome={parentA.genome} className="w-24 h-auto" />
                  <span className="text-sm font-semibold mt-1 truncate max-w-full">
                    {parentA.name}
                  </span>
                  <span className="text-[11px] text-stone-300/80">{varietyName(parentA.genome)}</span>
                  <span className="text-[11px] text-stone-200 tabular-nums">Điểm đẹp {koiScore(parentA.genome)}</span>
                  {hiddenGenes(parentA.genome.genes).length > 0 && (
                    <span className="mt-0.5 text-[11px] text-amber-100/90">
                      Gen ẩn: {hiddenGenes(parentA.genome.genes).map((l) => LOCUS_LABEL[l].toLowerCase()).join(', ')}
                    </span>
                  )}
                </button>
              )}

              <div className="flex items-center justify-center text-rose-200/90 px-1">
                <Sparkles className="w-4 h-4" />
              </div>

              {parentB && (
                <button
                  type="button"
                  onClick={() => setPickingSlot(pickingSlot === 'B' ? null : 'B')}
                  className={`flex flex-col items-center justify-center rounded-2xl border p-3 transition cursor-pointer min-w-0 ${
                    pickingSlot === 'B'
                      ? 'bg-rose-300/20 border-rose-200/50'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <span className="text-[11px] text-stone-300 mb-1">
                    Cá Bố / Mẹ 2
                  </span>
                  <KoiSwatch genome={parentB.genome} className="w-24 h-auto" />
                  <span className="text-sm font-semibold mt-1 truncate max-w-full">
                    {parentB.name}
                  </span>
                  <span className="text-[11px] text-stone-300/80">{varietyName(parentB.genome)}</span>
                  <span className="text-[11px] text-stone-200 tabular-nums">Điểm đẹp {koiScore(parentB.genome)}</span>
                  {hiddenGenes(parentB.genome.genes).length > 0 && (
                    <span className="mt-0.5 text-[11px] text-amber-100/90">
                      Gen ẩn: {hiddenGenes(parentB.genome.genes).map((l) => LOCUS_LABEL[l].toLowerCase()).join(', ')}
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* Inline parent picker */}
            {pickingSlot && (
              <div className="rounded-2xl bg-teal-950/60 border border-white/10 p-3">
                <div className="text-xs text-stone-300 mb-2">
                  Chọn cá trưởng thành cho ô {pickingSlot === 'A' ? '1' : '2'}:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-36 overflow-y-auto pond-scroll">
                  {adults.map((k) => {
                    const otherId = pickingSlot === 'A' ? parentB?.id : parentA?.id;
                    const disabled = k.id === otherId;
                    return (
                      <button
                        key={k.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setParentSlot(pickingSlot, k.id);
                          setPickingSlot(null);
                        }}
                        className={`flex flex-col items-center rounded-xl border p-2 text-xs transition ${
                          disabled
                            ? 'opacity-40 cursor-not-allowed bg-white/5 border-white/5'
                            : 'bg-white/5 hover:bg-white/15 border-white/10 cursor-pointer'
                        }`}
                      >
                        <KoiSwatch genome={k.genome} className="w-12 h-6" />
                        <span className="font-medium mt-0.5 truncate max-w-full">
                          {k.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Offspring odds */}
            <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
              <h3 className="text-xs font-medium text-stone-300 mb-2.5">
                Khả năng ra giống của mỗi bé
              </h3>
              <div className="space-y-2">
                {forecast?.varieties.slice(0, SHOWN_ODDS).map((o) => {
                  const info = KOI_BREEDS[o.type];
                  const rarity = RARITY_META[info.baseRarity];
                  return (
                    <div key={o.type} className="flex items-center gap-2 text-xs">
                      <span className="w-32 font-medium text-stone-100">{info.label}</span>
                      <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            koiDex.includes(o.type)
                              ? 'bg-gradient-to-r from-teal-300 to-cyan-300'
                              : 'bg-gradient-to-r from-amber-300 to-rose-300'
                          }`}
                          style={{ width: `${o.chance * 100}%` }}
                        />
                      </div>
                      <span className="w-9 text-right tabular-nums text-stone-200">{percent(o.chance)}</span>
                      <span
                        className={`hidden sm:inline rounded-full border px-1.5 py-0.5 text-[10px] ${rarity.badgeBg} ${rarity.colorClass}`}
                      >
                        {koiDex.includes(o.type) ? rarity.label : 'Chưa có'}
                      </span>
                    </div>
                  );
                })}
              </div>
              {forecast && (
                <p className="mt-2.5 text-[11px] leading-relaxed text-stone-300">
                  {forecast.varieties.length > SHOWN_ODDS && `Và ${forecast.varieties.length - SHOWN_ODDS} giống khác. `}
                  {forecast.ginrin > 0 && `Vảy bạc Ginrin ${percent(forecast.ginrin)}. `}
                  {forecast.doitsu > 0 && `Da trơn Doitsu ${percent(forecast.doitsu)}. `}
                  Sắc màu, viền và dáng theo trung bình của bố mẹ, nên chọn cặp điểm cao để đời sau đẹp hơn.
                </p>
              )}
            </div>

            {/* Action button */}
            <button
              type="button"
              disabled={!canBreed}
              onClick={handleBreed}
              className={`w-full flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold transition ${
                canBreed
                  ? 'bg-gradient-to-r from-rose-400/35 to-amber-300/35 hover:from-rose-400/45 hover:to-amber-300/45 border border-rose-200/45 text-white cursor-pointer'
                  : 'bg-white/5 border border-white/10 text-stone-400 cursor-not-allowed'
              }`}
            >
              {isFull ? (
                <span>Hồ đã đầy ({koiList.length}/{SHOP_LIMITS.maxKoi})</span>
              ) : (
                <>
                  <Dna className="w-4 h-4" />
                  <span>Ấp {CLUTCH_SIZE} trứng, chọn 1 bé</span>
                  <span className="flex items-center gap-1 text-cyan-100 tabular-nums">
                    <Droplets className="w-3.5 h-3.5" />
                    {SHOP_PRICES.breed}
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
