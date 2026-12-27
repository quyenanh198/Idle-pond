import { useState } from 'react';
import {
  Camera,
  Check,
  Frame,
  Pause,
  Play,
  Rewind,
  X,
} from 'lucide-react';
import { usePondStore } from '../store/usePondStore';
import type { PhotoFilter } from '../engine/types';

export const PHOTO_FILTER_CSS: Record<PhotoFilter, string> = {
  natural: 'none',
  warm: 'sepia(0.18) saturate(1.18) contrast(1.04) brightness(1.03)',
  nostalgia: 'sepia(0.32) contrast(0.96) saturate(0.88) brightness(0.98)',
  jade: 'hue-rotate(12deg) saturate(1.16) contrast(1.06)',
};

const FILTER_META: Array<{ key: PhotoFilter; label: string }> = [
  { key: 'natural', label: 'Tự nhiên' },
  { key: 'warm', label: 'Ấm áp' },
  { key: 'nostalgia', label: 'Hoài cổ' },
  { key: 'jade', label: 'Ngọc bích' },
];

interface PhotoModeOverlayProps {
  getCanvas: () => HTMLCanvasElement | null;
  onShutterSound?: () => void;
}

export function PhotoModeOverlay({ getCanvas, onShutterSound }: PhotoModeOverlayProps) {
  const photoMode = usePondStore((s) => s.photoMode);
  const photoTimeScale = usePondStore((s) => s.photoTimeScale);
  const photoFilter = usePondStore((s) => s.photoFilter);
  const photoFrame = usePondStore((s) => s.photoFrame);

  const setPhotoMode = usePondStore((s) => s.setPhotoMode);
  const setPhotoTimeScale = usePondStore((s) => s.setPhotoTimeScale);
  const setPhotoFilter = usePondStore((s) => s.setPhotoFilter);
  const togglePhotoFrame = usePondStore((s) => s.togglePhotoFrame);

  const [flash, setFlash] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  if (!photoMode) return null;

  const handleCapture = () => {
    const srcCanvas = getCanvas();
    if (!srcCanvas) return;

    const out = document.createElement('canvas');
    out.width = srcCanvas.width;
    out.height = srcCanvas.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    // 1. Draw WebGL pond frame with active color grading filter
    ctx.save();
    ctx.filter = PHOTO_FILTER_CSS[photoFilter];
    ctx.drawImage(srcCanvas, 0, 0, out.width, out.height);
    ctx.restore();

    // 2. Optional serene gallery frame & watermark
    if (photoFrame) {
      const pad = Math.round(Math.min(out.width, out.height) * 0.032);
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.55)';
      ctx.lineWidth = Math.max(2, Math.round(pad * 0.08));
      ctx.strokeRect(pad, pad, out.width - pad * 2, out.height - pad * 2);

      const fontSize = Math.max(16, Math.round(Math.min(out.width, out.height) * 0.024));
      ctx.font = `500 ${fontSize}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = 'rgba(5, 18, 22, 0.45)';
      ctx.fillText('Idle Pond · Hồ Cá Koi', out.width - pad - 13, out.height - pad - 11);
      ctx.fillStyle = 'rgba(255, 250, 240, 0.88)';
      ctx.fillText('Idle Pond · Hồ Cá Koi', out.width - pad - 14, out.height - pad - 12);
    }

    // 3. Shutter flash & instant PNG download
    setFlash(true);
    onShutterSound?.();
    window.setTimeout(() => setFlash(false), 180);

    try {
      const dataUrl = out.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `idle-pond-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 2000);
    } catch {
      // Download failed (e.g. tainted canvas)
    }
  };

  return (
    <>
      {/* Subtle live frame preview */}
      {photoFrame && (
        <div className="pointer-events-none fixed inset-4 sm:inset-7 z-20 border border-[#fffaf0]/50 rounded-sm">
          <div className="absolute bottom-2.5 right-3.5 text-xs sm:text-sm tracking-wide text-[#fffaf0]/85 drop-shadow">
            Idle Pond · Hồ Cá Koi
          </div>
        </div>
      )}

      {/* Camera shutter flash */}
      {flash && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-white/75 transition-opacity duration-200" />
      )}

      {/* Saved confirmation toast */}
      {savedToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-40 glass-pill flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-emerald-100">
          <Check className="w-4 h-4 text-emerald-300" />
          Đã lưu ảnh PNG vào máy!
        </div>
      )}

      {/* Photo mode exit button */}
      <button
        type="button"
        onClick={() => setPhotoMode(false)}
        className="fixed top-4 right-4 z-30 glass-pill glass-btn flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-stone-100 cursor-pointer"
        title="Thoát chế độ chụp ảnh"
      >
        <X className="w-4 h-4" />
        <span className="hidden sm:inline">Thoát</span>
      </button>

      {/* Bottom floating camera toolbar */}
      <div className="pointer-events-none fixed bottom-4 sm:bottom-6 inset-x-0 z-30 flex justify-center px-3">
        <div className="pointer-events-auto glass-panel flex flex-wrap items-center justify-center gap-2 rounded-3xl px-3.5 py-2.5 max-w-full">
          {/* Time control */}
          <div className="flex items-center gap-1 rounded-full bg-white/5 p-1">
            {(
              [
                { value: 0, label: 'Dừng', Icon: Pause },
                { value: 0.25, label: 'Chậm', Icon: Rewind },
                { value: 1, label: 'Thực', Icon: Play },
              ] as const
            ).map(({ value, label, Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => setPhotoTimeScale(value)}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                  photoTimeScale === value
                    ? 'bg-teal-300/25 text-white border border-teal-200/40'
                    : 'text-stone-300 hover:text-white border border-transparent'
                }`}
                title={label}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          {/* Color filters */}
          <div className="flex items-center gap-1 overflow-x-auto max-w-full">
            {FILTER_META.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setPhotoFilter(f.key)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  photoFilter === f.key
                    ? 'bg-amber-300/25 text-amber-50 border border-amber-200/40'
                    : 'text-stone-300 hover:text-white border border-transparent bg-white/5'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Frame toggle */}
          <button
            type="button"
            onClick={togglePhotoFrame}
            className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium border transition cursor-pointer ${
              photoFrame
                ? 'bg-white/15 border-white/30 text-white'
                : 'bg-white/5 border-transparent text-stone-300'
            }`}
            title="Bật/tắt khung ảnh & chữ ký"
          >
            <Frame className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Khung</span>
          </button>

          {/* Capture button */}
          <button
            type="button"
            onClick={handleCapture}
            className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-teal-300 to-emerald-300 hover:brightness-105 text-slate-950 font-semibold px-4 py-1.5 text-xs sm:text-sm shadow-lg transition active:scale-95 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Lưu PNG</span>
          </button>
        </div>
      </div>
    </>
  );
}
