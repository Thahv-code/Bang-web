import React, { useState } from 'react';

/**
 * Portrait-phone gate. Hidden by CSS everywhere except coarse-pointer portrait
 * screens, where it asks the player to rotate and offers a one-tap fullscreen +
 * landscape orientation lock (with graceful fallbacks for iOS/Safari).
 */
export function OrientationGate() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const handleRotate = async () => {
    setBusy(true);
    setNote('');

    try {
      const root = document.documentElement;
      if (!document.fullscreenElement && typeof root.requestFullscreen === 'function') {
        await root.requestFullscreen();
      }
    } catch {
      // iOS Safari does not support fullscreen on arbitrary elements.
    }

    let locked = false;
    try {
      if (screen.orientation?.lock) {
        await screen.orientation.lock('landscape');
        locked = true;
      }
    } catch {
      locked = false;
    }

    setBusy(false);
    if (!locked) {
      setNote('Nếu màn hình chưa tự xoay, hãy xoay ngang điện thoại bằng tay.');
    }
  };

  return (
    <div
      className="orientation-gate fixed inset-0 z-[9999] hidden flex-col items-center justify-center gap-4 px-6 text-center wood-surface"
      role="dialog"
      aria-modal="true"
      aria-label="Xoay ngang điện thoại"
    >
      <div className="text-5xl animate-pulse" aria-hidden="true">
        📱↻
      </div>
      <div className="font-western text-2xl text-amber-300 leading-snug max-w-sm">
        Vui lòng xoay ngang điện thoại để có trải nghiệm chơi tốt nhất
      </div>
      <div className="text-xs text-amber-100/70 max-w-xs leading-relaxed">
        Bàn đấu BANG! được thiết kế riêng cho màn hình ngang, thao tác chạm lớn và không cần cuộn trang.
      </div>
      <button
        type="button"
        onClick={handleRotate}
        disabled={busy}
        className="mt-1 min-h-[48px] min-w-[240px] px-5 py-3 rounded-2xl bg-gradient-to-b from-amber-400 to-amber-700 border-2 border-amber-200 text-stone-950 font-bold text-sm shadow-[0_8px_30px_rgba(245,158,11,0.4)] active:scale-95 disabled:opacity-60 cursor-pointer"
      >
        {busy ? '⏳ Đang xoay...' : '🔄 Mở toàn màn hình & Xoay ngang'}
      </button>
      {note && (
        <div className="text-[11px] text-amber-200/85 max-w-[280px] leading-relaxed">{note}</div>
      )}
    </div>
  );
}
