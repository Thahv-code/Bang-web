import React, { useState } from 'react';
import { PixelIcon } from './WesternIcons.jsx';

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
      className="orientation-gate px-gate wood-surface"
      role="dialog"
      aria-modal="true"
      aria-label="Xoay ngang điện thoại"
    >
      <div className="px-gate-icon" aria-hidden="true">
        <PixelIcon name="phoneRotate" className="px-icon-xl" />
      </div>
      <div className="px-gate-title">
        Vui lòng xoay ngang điện thoại để có trải nghiệm chơi tốt nhất
      </div>
      <div className="px-gate-copy">
        Bàn đấu BANG! được thiết kế riêng cho màn hình ngang, thao tác chạm lớn và không cần cuộn trang.
      </div>
      <button
        type="button"
        onClick={handleRotate}
        disabled={busy}
        className="px-btn px-btn-block px-gate-btn"
      >
        <PixelIcon name={busy ? 'hourglass' : 'refresh'} className="px-icon-md" />
        {busy ? 'Đang xoay...' : 'Mở toàn màn hình & Xoay ngang'}
      </button>
      {note && <div className="px-gate-note">{note}</div>}
    </div>
  );
}
