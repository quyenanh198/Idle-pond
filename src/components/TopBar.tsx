import { VolumeX } from 'lucide-react';
import { SHOP_LIMITS, usePondStore } from '../store/usePondStore';
import type { TimeOfDay } from '../engine/types';
import { ZenIcon, type ZenIconId } from './ZenIcon';

const TIME_META: Record<TimeOfDay, { label: string; iconId: ZenIconId }> = {
  morning: { label: 'Sáng', iconId: 'ui-sun' },
  noon: { label: 'Trưa', iconId: 'ui-sun' },
  sunset: { label: 'Hoàng hôn', iconId: 'ui-moon' },
  night: { label: 'Đêm', iconId: 'ui-moon' },
};

export function TopBar() {
  const dewDrops = usePondStore((s) => s.dewDrops);
  const koiCount = usePondStore((s) => s.koiList.length);
  const timeOfDay = usePondStore((s) => s.timeOfDay);
  const weather = usePondStore((s) => s.weather);
  const audio = usePondStore((s) => s.audio);
  const activeModal = usePondStore((s) => s.activeModal);

  const cycleTimeOfDay = usePondStore((s) => s.cycleTimeOfDay);
  const toggleWeather = usePondStore((s) => s.toggleWeather);
  const setActiveModal = usePondStore((s) => s.setActiveModal);
  const setPhotoMode = usePondStore((s) => s.setPhotoMode);

  const { label, iconId } = TIME_META[timeOfDay];

  return (
    <header className="pointer-events-none fixed top-0 inset-x-0 z-20 flex items-center justify-between gap-2 px-3 py-3 sm:px-5 sm:py-4">
      {/* Left: Currency & Koi Count */}
      <div className="pointer-events-auto flex items-center gap-2">
        <div className="glass-pill flex items-center gap-1.5 rounded-full px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-medium text-teal-50 tabular-nums">
          <ZenIcon id="ui-dew" className="w-4 h-4 text-cyan-300 shrink-0" />
          <span>{dewDrops.toLocaleString('vi-VN')}</span>
          <span className="hidden sm:inline text-teal-100/70 font-normal">
            Giọt Sương
          </span>
        </div>

        <button
          type="button"
          onClick={() => setActiveModal(activeModal === 'fish' ? null : 'fish')}
          className="glass-pill glass-btn flex items-center gap-1.5 rounded-full px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-medium text-stone-100 tabular-nums cursor-pointer"
          title="Xem đàn cá"
        >
          <ZenIcon id="ui-koi" className="w-4 h-4 text-amber-200 shrink-0" />
          <span>
            {koiCount}/{SHOP_LIMITS.maxKoi}
          </span>
        </button>
      </div>

      {/* Right: Atmosphere, Audio & Photo Mode */}
      <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={cycleTimeOfDay}
          className="glass-pill glass-btn flex items-center gap-1.5 rounded-full px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm text-stone-100 cursor-pointer"
          title="Đổi thời gian trong ngày"
        >
          <ZenIcon id={iconId} className="w-4 h-4 text-amber-200 shrink-0" />
          <span className="hidden md:inline">{label}</span>
        </button>

        <button
          type="button"
          onClick={toggleWeather}
          className={`glass-pill glass-btn flex items-center justify-center rounded-full p-2 sm:px-3 sm:py-2 gap-1.5 text-xs sm:text-sm cursor-pointer ${
            weather === 'rain'
              ? 'border-sky-300/50 text-sky-200 bg-sky-500/20'
              : 'text-stone-100'
          }`}
          title={weather === 'rain' ? 'Tắt mưa nhẹ' : 'Bật mưa nhẹ'}
        >
          <ZenIcon id="ui-rain" className="w-4 h-4 shrink-0" />
          <span className="hidden md:inline">
            {weather === 'rain' ? 'Mưa' : 'Quang'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal(activeModal === 'audio' ? null : 'audio')}
          className={`glass-pill glass-btn flex items-center justify-center rounded-full p-2 cursor-pointer ${
            activeModal === 'audio'
              ? 'border-teal-200/50 text-teal-100 bg-teal-400/20'
              : 'text-stone-100'
          }`}
          title="Âm thanh thư giãn"
        >
          {audio.muted ? (
            <VolumeX className="w-4 h-4 text-rose-200" />
          ) : (
            <ZenIcon id="ui-audio" className="w-4 h-4 text-teal-100 shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setPhotoMode(true)}
          className="glass-pill glass-btn flex items-center justify-center rounded-full p-2 sm:px-3 sm:py-2 gap-1.5 text-xs sm:text-sm text-stone-100 cursor-pointer"
          title="Chế độ chụp ảnh"
        >
          <ZenIcon id="ui-camera" className="w-4 h-4 text-stone-100 shrink-0" />
          <span className="hidden md:inline">Chụp</span>
        </button>
      </div>
    </header>
  );
}
