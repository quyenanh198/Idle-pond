import { useEffect, useState } from 'react';
import { Check, Dna, Pencil, X } from 'lucide-react';
import { usePondStore } from '../store/usePondStore';
import {
  FULL_GROWN,
  getGrowthLabel,
  getGrowthStage,
  KOI_BREEDS,
  koiLength,
  koiScore,
  qualityParts,
  RARITY_META,
} from '../engine/koi/koiGenetics';
import { hiddenGenes, LOCUS_LABEL, varietyName } from '../engine/koi/koiVarieties';
import { KoiSwatch } from './KoiSwatch';

export function KoiInspectDrawer() {
  const selectedKoiId = usePondStore((s) => s.selectedKoiId);
  const koiList = usePondStore((s) => s.koiList);
  const selectKoi = usePondStore((s) => s.selectKoi);
  const renameKoi = usePondStore((s) => s.renameKoi);
  const setParentSlot = usePondStore((s) => s.setParentSlot);
  const setActiveModal = usePondStore((s) => s.setActiveModal);
  const parentSlotA = usePondStore((s) => s.parentSlotA);

  const koi = koiList.find((k) => k.id === selectedKoiId) ?? null;

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState('');

  useEffect(() => {
    setEditing(false);
    setDraftName(koi?.name ?? '');
  }, [koi?.id, koi?.name]);

  if (!koi) return null;

  const breed = KOI_BREEDS[koi.genome.patternType];
  const rarity = RARITY_META[koi.genome.rarity];
  const hidden = hiddenGenes(koi.genome.genes);
  const isAdult = getGrowthStage(koi.growth) === 'adult';
  const pct = Math.round((koi.growth / FULL_GROWN) * 100);

  const saveName = () => {
    renameKoi(koi.id, draftName);
    setEditing(false);
  };

  const handleAssignParent = () => {
    if (!parentSlotA || parentSlotA === koi.id) {
      setParentSlot('A', koi.id);
    } else {
      setParentSlot('B', koi.id);
    }
    setActiveModal('breed');
  };

  return (
    <aside className="fixed left-3 sm:left-5 bottom-20 sm:bottom-24 z-30 w-[calc(100vw-24px)] max-w-xs glass-panel rounded-2xl p-4 text-stone-100">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="rounded-xl bg-teal-950/60 border border-white/10 p-1.5 shrink-0">
            <KoiSwatch genome={koi.genome} className="w-16 h-8" />
          </div>
          <div className="min-w-0">
            {editing ? (
              <div className="flex items-center gap-1">
                <input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveName();
                    if (e.key === 'Escape') setEditing(false);
                  }}
                  maxLength={18}
                  autoFocus
                  className="w-28 rounded-lg bg-white/10 border border-white/25 px-2 py-0.5 text-sm text-white outline-none"
                />
                <button
                  type="button"
                  onClick={saveName}
                  className="p-1 rounded-lg bg-emerald-400/25 text-emerald-100 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <h3 className="text-base font-semibold truncate">{koi.name}</h3>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="text-stone-300/80 hover:text-white cursor-pointer"
                  title="Đổi tên cá"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <p className="text-xs text-stone-300/90 truncate">
              {varietyName(koi.genome)} · <span className="opacity-75">{breed.jpName}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => selectKoi(null)}
          className="rounded-full p-1 text-stone-300 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs">
        <span
          className={`rounded-full border px-2 py-0.5 font-medium ${rarity.badgeBg} ${rarity.colorClass}`}
        >
          {rarity.label}
        </span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-stone-200">
          {getGrowthLabel(koi.growth)}
        </span>
        <span className="ml-auto text-stone-300/85 tabular-nums">
          Đã ăn: {koi.mealsEaten}
        </span>
      </div>

      {/* Growth bar */}
      <div className="mt-3">
        <div className="flex items-center justify-between text-xs text-stone-300 mb-1">
          <span>Chiều dài</span>
          <span className="tabular-nums">{koiLength(koi)} cm</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-300 to-emerald-300 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Show qualities */}
      <div className="mt-3 rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-xs text-stone-200">
        <div className="flex items-center justify-between font-medium">
          <span>Điểm đẹp</span>
          <span className="text-sm text-amber-100 tabular-nums">{koiScore(koi.genome)}</span>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1">
          {qualityParts(koi.genome).map((part) => (
            <div key={part.label} className="flex items-center gap-1.5">
              <span className="w-15 shrink-0 text-[11px] text-stone-300">{part.label}</span>
              <div className="h-1 flex-1 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full rounded-full bg-amber-200" style={{ width: `${Math.round(part.value * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
        {hidden.length > 0 && (
          <p className="mt-1.5 text-[11px] text-stone-300">
            Gen ẩn: {hidden.map((l) => LOCUS_LABEL[l].toLowerCase()).join(', ')}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={handleAssignParent}
        disabled={!isAdult}
        className={`mt-3 w-full flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
          isAdult
            ? 'bg-rose-300/25 hover:bg-rose-300/35 border border-rose-200/40 text-rose-50 cursor-pointer'
            : 'bg-white/5 border border-white/10 text-stone-400 cursor-not-allowed'
        }`}
      >
        <Dna className="w-3.5 h-3.5" />
        <span>{isAdult ? 'Chọn làm cá bố/mẹ lai tạo' : 'Cần trưởng thành để lai tạo'}</span>
      </button>
    </aside>
  );
}
