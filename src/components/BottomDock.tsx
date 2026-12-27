import { usePondStore } from '../store/usePondStore';
import { ZenIcon } from './ZenIcon';

export function BottomDock() {
  const activeTool = usePondStore((s) => s.activeTool);
  const activeModal = usePondStore((s) => s.activeModal);
  const setActiveTool = usePondStore((s) => s.setActiveTool);
  const setActiveModal = usePondStore((s) => s.setActiveModal);
  const toggleZenMode = usePondStore((s) => s.toggleZenMode);

  const isFeed = activeTool === 'feed';

  return (
    <nav className="pointer-events-none fixed bottom-3 sm:bottom-5 inset-x-0 z-20 flex justify-center px-3">
      <div className="pointer-events-auto glass-panel flex items-center gap-1 sm:gap-1.5 rounded-full p-1.5 max-w-full overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTool('ripple')}
          className={`glass-btn flex items-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer ${
            !isFeed
              ? 'bg-teal-300/25 text-teal-50 border border-teal-200/40'
              : 'text-stone-200/90 border border-transparent'
          }`}
          title="Chạm nước tạo gợn sóng"
        >
          <ZenIcon id="ui-ripple" className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Gợn sóng</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTool('feed')}
          className={`glass-btn flex items-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer ${
            isFeed
              ? 'bg-amber-300/25 text-amber-50 border border-amber-200/45'
              : 'text-stone-200/90 border border-transparent'
          }`}
          title="Rải thức ăn cho đàn cá"
        >
          <ZenIcon id="ui-feed" className="w-4 h-4 shrink-0 text-amber-200" />
          <span>Cho ăn</span>
        </button>

        <div className="w-px h-5 bg-white/15 mx-0.5 shrink-0" />

        <button
          type="button"
          onClick={() => setActiveModal(activeModal === 'fish' ? null : 'fish')}
          className={`glass-btn flex items-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer ${
            activeModal === 'fish'
              ? 'bg-white/20 text-white border border-white/30'
              : 'text-stone-200/90 border border-transparent'
          }`}
        >
          <ZenIcon id="ui-koi" className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Đàn cá</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal(activeModal === 'breed' ? null : 'breed')}
          className={`glass-btn flex items-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer ${
            activeModal === 'breed'
              ? 'bg-rose-300/25 text-rose-50 border border-rose-200/40'
              : 'text-stone-200/90 border border-transparent'
          }`}
        >
          <ZenIcon id="ui-breed" className="w-4 h-4 shrink-0 text-rose-200" />
          <span className="hidden sm:inline">Lai tạo</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal(activeModal === 'shop' ? null : 'shop')}
          className={`glass-btn flex items-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer ${
            activeModal === 'shop'
              ? 'bg-emerald-300/25 text-emerald-50 border border-emerald-200/40'
              : 'text-stone-200/90 border border-transparent'
          }`}
        >
          <ZenIcon id="ui-lotus" className="w-4 h-4 shrink-0 text-emerald-200" />
          <span className="hidden sm:inline">Trang trí</span>
        </button>

        <button
          type="button"
          onClick={toggleZenMode}
          className="glass-btn flex items-center justify-center rounded-full p-2 text-stone-200/80 border border-transparent cursor-pointer"
          title="Ẩn giao diện (Zen Mode)"
        >
          <ZenIcon id="ui-hide" className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </nav>
  );
}
