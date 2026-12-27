import { useEffect, useState } from 'react';
import { Check, Dna, Pencil, X } from 'lucide-react';
import { usePondStore } from '../store/usePondStore';
import {
  getGrowthLabel,
  getGrowthStage,
  KOI_BREEDS,
  RARITY_META,
} from '../engine/koi/koiGenetics';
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
  const isAdult = getGrowthStage(koi.growth) === 'adult';
  const pct = Math.round(koi.growth * 100);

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
              {breed.label} · <span className="opacity-75">{breed.jpName}</span>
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
          <span>Độ lớn</span>
          <span className="tabular-nums">{pct}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-300 to-emerald-300 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Traits */}
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-stone-200/90">
        <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
          <div className="text-[11px] text-stone-400">Ánh kim</div>
          <div className="font-medium tabular-nums">
            {Math.round(koi.genome.metallicSheen * 100)}%
          </div>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5">
          <div className="text-[11px] text-stone-400">Độ dài vây</div>
          <div className="font-medium tabular-nums">
            {Math.round(koi.genome.finLength * 100)}%
          </div>
        </div>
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
