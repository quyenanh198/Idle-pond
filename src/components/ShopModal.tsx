import { Droplets, Egg, Flower2, Sparkles, X } from 'lucide-react';
import {
  SHOP_LIMITS,
  SHOP_PRICES,
  usePondStore,
} from '../store/usePondStore';
import { POND_THEMES, type PondDecorCounts } from '../engine/types';

interface ShopModalProps {
  onHatchKoi?: (koiId: string) => void;
  onPurchaseChime?: () => void;
}

export function ShopModal({ onHatchKoi, onPurchaseChime }: ShopModalProps) {
  const activeModal = usePondStore((s) => s.activeModal);
  const dewDrops = usePondStore((s) => s.dewDrops);
  const koiCount = usePondStore((s) => s.koiList.length);
  const decor = usePondStore((s) => s.decor);
  const pondTheme = usePondStore((s) => s.pondTheme);

  const setActiveModal = usePondStore((s) => s.setActiveModal);
  const setPondTheme = usePondStore((s) => s.setPondTheme);
  const buyKoiEgg = usePondStore((s) => s.buyKoiEgg);
  const buyDecor = usePondStore((s) => s.buyDecor);

  if (activeModal !== 'shop') return null;

  const items: Array<{
    key: 'koiEgg' | keyof PondDecorCounts;
    title: string;
    desc: string;
    price: number;
    current: number;
    limit: number;
    emoji: string;
    action: () => void;
  }> = [
    {
      key: 'koiEgg',
      title: 'Trứng Cá Koi Mới',
      desc: 'Ấp ngẫu nhiên một bé koi con (có cơ hội ra giống hiếm).',
      price: SHOP_PRICES.koiEgg,
      current: koiCount,
      limit: SHOP_LIMITS.maxKoi,
      emoji: '🥚',
      action: () => {
        const hatched = buyKoiEgg();
        if (hatched) {
          onHatchKoi?.(hatched.id);
          onPurchaseChime?.();
        }
      },
    },
    {
      key: 'lotusCount',
      title: 'Cụm Hoa & Lá Sen',
      desc: 'Thêm lá sen giọt nước và hoa sen nở điểm xuyết quanh bờ.',
      price: SHOP_PRICES.lotus,
      current: decor.lotusCount,
      limit: SHOP_LIMITS.lotusCount,
      emoji: '🪷',
      action: () => {
        if (buyDecor('lotusCount')) onPurchaseChime?.();
      },
    },
    {
      key: 'turtleCount',
      title: 'Rùa Nhỏ Bơi Lội',
      desc: 'Một chú rùa con hiền lành bơi lững lờ dưới đáy hồ.',
      price: SHOP_PRICES.turtle,
      current: decor.turtleCount,
      limit: SHOP_LIMITS.turtleCount,
      emoji: '🐢',
      action: () => {
        if (buyDecor('turtleCount')) onPurchaseChime?.();
      },
    },
    {
      key: 'frogCount',
      title: 'Ếch Xanh Lá Sen',
      desc: 'Ngồi trên lá sen, chạm vào sẽ nhảy tõm tạo gợn sóng.',
      price: SHOP_PRICES.frog,
      current: decor.frogCount,
      limit: SHOP_LIMITS.frogCount,
      emoji: '🐸',
      action: () => {
        if (buyDecor('frogCount')) onPurchaseChime?.();
      },
    },
    {
      key: 'butterflyCount',
      title: 'Bướm Bay Trên Hồ',
      desc: 'Thêm cánh bướm sặc sỡ chao lượn và đậu lên hoa sen.',
      price: SHOP_PRICES.butterfly,
      current: decor.butterflyCount,
      limit: SHOP_LIMITS.butterflyCount,
      emoji: '🦋',
      action: () => {
        if (buyDecor('butterflyCount')) onPurchaseChime?.();
      },
    },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/30 backdrop-blur-[2px]">
      <div className="glass-panel w-full max-w-lg rounded-3xl p-5 text-stone-100 max-h-[82vh] flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Flower2 className="w-5 h-5 text-emerald-200" />
            <h2 className="text-lg font-semibold">Trang Trí & Sinh Vật</h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 text-sm text-cyan-200 tabular-nums">
              <Droplets className="w-4 h-4" />
              {dewDrops.toLocaleString('vi-VN')}
            </span>
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="rounded-full p-1.5 text-stone-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="mt-3.5 overflow-y-auto pond-scroll pr-1 space-y-3.5">
          {/* ART-10: 7 Pond Theme Switcher */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-teal-100/80 mb-2">
              Khung Cảnh Hồ (7 Chủ Đề)
            </h3>
            <div className="grid grid-cols-4 gap-2">
              {POND_THEMES.map((theme) => {
                const active = pondTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      setPondTheme(theme.id);
                      onPurchaseChime?.();
                    }}
                    className={`group relative rounded-xl overflow-hidden border text-left transition cursor-pointer ${
                      active
                        ? 'border-emerald-300 ring-2 ring-emerald-300/40'
                        : 'border-white/15 hover:border-white/40'
                    }`}
                    title={`${theme.label} — ${theme.subtitle}`}
                  >
                    <img
                      src={theme.thumb}
                      alt={theme.label}
                      className="w-full aspect-video object-cover block"
                      loading="lazy"
                    />
                    <div className="px-1.5 py-1 bg-slate-950/75 text-[10px] leading-tight truncate">
                      <span className={active ? 'text-emerald-200 font-semibold' : 'text-stone-200'}>
                        {theme.subtitle}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
          {items.map((item) => {
            const isFull = item.current >= item.limit;
            const canAfford = dewDrops >= item.price && !isFull;
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white/5 border border-white/10 p-3.5 hover:bg-white/8 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-teal-950/70 border border-white/10 flex items-center justify-center text-2xl shrink-0">
                    {item.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold truncate">{item.title}</h3>
                      <span className="text-[11px] text-stone-300/80 tabular-nums shrink-0">
                        {item.current}/{item.limit}
                      </span>
                    </div>
                    <p className="text-xs text-stone-300/80 mt-0.5 leading-snug">
                      {item.desc}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={item.action}
                  className={`shrink-0 flex items-center gap-1 rounded-full px-3.5 py-2 text-xs font-semibold tabular-nums transition ${
                    isFull
                      ? 'bg-white/5 text-stone-400 border border-white/10 cursor-not-allowed'
                      : canAfford
                        ? 'bg-emerald-300/25 hover:bg-emerald-300/35 text-emerald-50 border border-emerald-200/40 cursor-pointer'
                        : 'bg-white/5 text-stone-400 border border-white/10 cursor-not-allowed'
                  }`}
                >
                  {isFull ? (
                    'Đã đầy'
                  ) : (
                    <>
                      <Droplets className="w-3.5 h-3.5 text-cyan-200" />
                      {item.price}
                    </>
                  )}
                </button>
              </div>
            );
          })}
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center gap-2 text-xs text-stone-300/80">
          {koiCount < SHOP_LIMITS.maxKoi ? (
            <Egg className="w-3.5 h-3.5 text-amber-200 shrink-0" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" />
          )}
          <span>Mẹo: Rải thức ăn cho cá hoặc chạm mặt nước để thu thập thêm Giọt Sương.</span>
        </div>
      </div>
    </div>
  );
}
