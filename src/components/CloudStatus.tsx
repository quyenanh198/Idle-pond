import { useCloudStatus } from '../store/cloudSave';

const IN_CHAT = import.meta.env.BASE_URL === '/pond/';

/** One line in the settings panel: whose pond this is and where it is kept. */
export function CloudStatusLine() {
  const { mode, name } = useCloudStatus();
  if (mode === 'guest' && !IN_CHAT) return null;
  return (
    <p className="mt-3 pb-3 border-b border-white/10 text-xs text-stone-200/90">
      {mode === 'account' && `Hồ của ${name || 'bạn'}, lưu theo tài khoản Chat.`}
      {mode === 'offline' && 'Chưa nối được máy chủ. Hồ đang lưu trên máy này, tải lại trang khi có mạng để đồng bộ.'}
      {mode === 'guest' && (
        <>
          Hồ chỉ lưu trên máy này.{' '}
          <a href="/" className="underline text-teal-100 hover:text-white">
            Đăng nhập Chat
          </a>{' '}
          rồi mở lại để giữ hồ trên mọi máy.
        </>
      )}
    </p>
  );
}

/** Covers the pond once this page may no longer save it. */
export function StoppedNotice() {
  const stopped = useCloudStatus((s) => s.stopped);
  if (!stopped) return null;
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="stopped-title" className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
      <div className="glass-panel w-full max-w-xs rounded-2xl p-5 text-center text-stone-100">
        <h2 id="stopped-title" className="text-base font-semibold">
          {stopped === 'opened_elsewhere' ? 'Hồ đang mở ở nơi khác' : 'Tài khoản Chat đã đổi'}
        </h2>
        <p className="mt-2 text-sm text-stone-200/90">
          {stopped === 'opened_elsewhere'
            ? 'Trang này đã ngừng lưu để không ghi đè hồ bên kia.'
            : 'Trang này đã ngừng lưu. Tải lại để mở hồ của tài khoản hiện tại.'}
        </p>
        <button
          type="button"
          autoFocus
          onClick={() => window.location.reload()}
          className="mt-4 w-full rounded-xl border border-teal-200/35 bg-teal-300/20 py-2.5 text-sm font-semibold text-teal-50 cursor-pointer"
        >
          {stopped === 'opened_elsewhere' ? 'Chơi tiếp ở đây' : 'Tải lại'}
        </button>
      </div>
    </div>
  );
}
