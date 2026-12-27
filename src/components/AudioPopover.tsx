import { Volume2, VolumeX, X } from 'lucide-react';
import { usePondStore } from '../store/usePondStore';

interface AudioPopoverProps {
  onTestChime?: () => void;
}

export function AudioPopover({ onTestChime }: AudioPopoverProps) {
  const activeModal = usePondStore((s) => s.activeModal);
  const audio = usePondStore((s) => s.audio);
  const updateAudio = usePondStore((s) => s.updateAudio);
  const setActiveModal = usePondStore((s) => s.setActiveModal);

  if (activeModal !== 'audio') return null;

  const sliders: Array<{
    key: 'water' | 'rain' | 'sfx' | 'chimes';
    label: string;
    emoji: string;
  }> = [
    { key: 'water', label: 'Tiếng suối chảy', emoji: '🌊' },
    { key: 'rain', label: 'Tiếng mưa rơi', emoji: '🌧️' },
    { key: 'sfx', label: 'Hiệu ứng mặt nước', emoji: '💧' },
    { key: 'chimes', label: 'Chuông gió Zen', emoji: '🎐' },
  ];

  return (
    <div className="fixed top-16 right-3 sm:right-5 z-40 w-[calc(100vw-24px)] max-w-xs glass-panel rounded-2xl p-4 text-stone-100">
      <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          {audio.muted ? (
            <VolumeX className="w-4 h-4 text-rose-200" />
          ) : (
            <Volume2 className="w-4 h-4 text-teal-200" />
          )}
          <h3 className="text-sm font-semibold">Âm Thanh Thư Giãn</h3>
        </div>
        <button
          type="button"
          onClick={() => setActiveModal(null)}
          className="rounded-full p-1 text-stone-300 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => updateAudio({ muted: !audio.muted })}
        className={`mt-3 w-full rounded-xl py-2 text-xs font-semibold border transition cursor-pointer ${
          audio.muted
            ? 'bg-rose-400/20 border-rose-300/35 text-rose-100'
            : 'bg-teal-300/20 border-teal-200/35 text-teal-50'
        }`}
      >
        {audio.muted ? 'Đang tắt tiếng — Bấm để bật lại' : 'Âm thanh đang bật — Bấm để tắt'}
      </button>

      <div className="mt-3.5 space-y-3">
        {sliders.map((s) => (
          <label key={s.key} className="block text-xs">
            <div className="flex items-center justify-between mb-1 text-stone-200/90">
              <span>
                {s.emoji} {s.label}
              </span>
              <span className="tabular-nums text-stone-300">
                {Math.round(audio[s.key] * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={audio[s.key]}
              onChange={(e) => {
                updateAudio({ [s.key]: parseFloat(e.target.value) });
                if (s.key === 'chimes' && onTestChime) {
                  onTestChime();
                }
              }}
              className="w-full accent-teal-300 cursor-pointer"
            />
          </label>
        ))}
      </div>
    </div>
  );
}
