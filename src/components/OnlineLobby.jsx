import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ROLE_DISTRIBUTIONS,
  ROLE_META,
  ROLES,
} from '../engine/constants.js';
import { PlayingCard } from './PlayingCard.jsx';
import { CardArtIcon, RoleEmblem } from './WesternIcons.jsx';

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy fallback
  }
  try {
    const tempInput = document.createElement('textarea');
    tempInput.value = text;
    tempInput.style.position = 'fixed';
    tempInput.style.opacity = '0';
    document.body.appendChild(tempInput);
    tempInput.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(tempInput);
    return ok;
  } catch {
    return false;
  }
}

function LobbyTopBar({
  badgeText = '🟢 Online: Firebase (bang-boardgame1)',
  badgeTone = 'online',
  roomCode = '',
  muted = false,
  onToggleMute,
  onOpenRules,
  onLeave,
}) {
  const badgeClass =
    badgeTone === 'online'
      ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/70'
      : badgeTone === 'offline'
        ? 'bg-amber-950/90 text-amber-300 border-amber-500/70'
        : 'bg-red-950/90 text-red-300 border-red-500/70';

  return (
    <header className="w-full border-b border-amber-800/60 bg-[#150b05]/95 backdrop-blur-md px-3 sm:px-6 py-2.5 sticky top-0 z-30">
      <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-2.5 py-1 rounded-lg bg-gradient-to-b from-amber-500 to-amber-700 text-stone-950 font-western text-lg sm:text-xl shadow border border-amber-200">
            BANG!
          </div>
          <div className="hidden sm:block leading-tight">
            <div className="text-xs font-display font-bold text-amber-200">
              Cao Bồi Miền Tây
            </div>
            <div className="text-[10px] text-amber-200/65">Spaghetti Western Card Game</div>
          </div>
          <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${badgeClass}`}>
            {badgeText}
          </span>
          {roomCode && (
            <span className="text-xs font-bold bg-amber-900/90 text-amber-200 px-2.5 py-0.5 rounded border border-amber-500/60">
              Phòng: <span className="font-western tracking-widest text-amber-300">{roomCode}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className="px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-amber-800/70 text-xs font-bold text-amber-200 cursor-pointer"
          >
            {muted ? '🔇 Tắt tiếng' : '🔊 Âm thanh'}
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            className="px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-amber-800/70 text-xs font-bold text-amber-200 cursor-pointer"
          >
            📖 Luật &amp; Nhân Vật
          </button>
          {onLeave && (
            <button
              type="button"
              onClick={onLeave}
              className="px-2.5 py-1.5 rounded-lg bg-red-900/80 hover:bg-red-800 border border-red-500/50 text-xs font-bold text-red-100 cursor-pointer"
            >
              🚪 Rời phòng
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

function ErrorBanner({ error, showRulesHint = false, onDismiss }) {
  if (!error) return null;
  return (
    <div className="rounded-xl border-2 border-red-500/80 bg-red-950/95 p-4 text-red-100 shadow-lg space-y-2 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="font-bold text-sm text-red-200">🚨 Lỗi Kết Nối / Hành Động</div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="px-2 py-0.5 rounded bg-red-800 hover:bg-red-700 text-xs text-white cursor-pointer"
          >
            Đóng
          </button>
        )}
      </div>
      <p className="text-xs leading-relaxed">{error}</p>
      {showRulesHint && (
        <div className="bg-black/50 p-2.5 rounded-lg border border-red-500/50 text-[11px] font-mono text-amber-200 overflow-x-auto">
          <div className="text-red-300 font-sans font-semibold mb-1">
            💡 Mở Firebase Console → Firestore Database → tab Rules và dán đoạn sau rồi bấm Publish:
          </div>
          <pre className="whitespace-pre">{`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /rooms/{roomCode} {
      allow read, write: if true;
      match /actions/{actionId} {
        allow read, write: if true;
      }
    }
  }
}`}</pre>
        </div>
      )}
    </div>
  );
}

export function LandingScreen({
  playerName,
  onNameChange,
  onCreate,
  onJoin,
  onPlayOffline,
  busy = false,
  error = '',
  errorRulesHint = false,
  onDismissError,
  dbReady = true,
  muted = false,
  onToggleMute,
  onOpenRules,
}) {
  const initialInviteRoom = useMemo(() => {
    try {
      const invite = new URLSearchParams(window.location.search).get('room');
      return invite ? invite.trim().toUpperCase().slice(0, 4) : '';
    } catch {
      return '';
    }
  }, []);
  const [codeInput, setCodeInput] = useState(initialInviteRoom);

  const handleCreate = () => {
    onNameChange(playerName);
    onCreate();
  };

  const handleJoin = (e) => {
    e.preventDefault();
    onJoin(codeInput);
  };

  return (
    <div className="min-h-screen wood-surface flex flex-col">
      <LobbyTopBar
        badgeText={dbReady ? '🟢 Online: Firebase (bang-boardgame1)' : '🔴 Firebase chưa sẵn sàng'}
        badgeTone={dbReady ? 'online' : 'offline'}
        muted={muted}
        onToggleMute={onToggleMute}
        onOpenRules={onOpenRules}
      />

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-3 sm:px-5 py-6 lg:py-10 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-5 lg:gap-8 items-stretch">
          {/* Hero / Western visual */}
          <section className="relative rounded-3xl border-2 border-amber-700/70 bg-[radial-gradient(circle_at_50%_35%,#3b2110_0%,#211108_58%,#120803_100%)] p-5 sm:p-8 overflow-hidden shadow-2xl flex flex-col justify-between min-h-[360px]">
            <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:repeating-linear-gradient(90deg,rgba(255,210,150,0.05)_0px,rgba(255,210,150,0.05)_2px,transparent_2px,transparent_54px)]" />
            <div className="relative">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-900/70 border border-amber-500/50 text-[11px] font-bold tracking-widest uppercase text-amber-200">
                Spaghetti Western Online Multiplayer
              </div>
              <h1 className="mt-3 font-western text-4xl sm:text-5xl lg:text-6xl text-amber-300 drop-shadow-[0_4px_0_rgba(0,0,0,0.45)] tracking-wide">
                BANG!
              </h1>
              <p className="mt-2 font-display text-base sm:text-lg text-amber-100 font-bold">
                Huyền Thoại Cao Bồi Miền Tây
              </p>
              <p className="mt-2 text-sm text-amber-100/75 leading-relaxed max-w-lg">
                Tạo phòng trực tuyến, gửi link mời bạn bè hoặc thêm AI Bots để đủ 4–7 tay súng.
                Toàn bộ luật chuẩn BANG!, 80 lá bài, 16 nhân vật và âm thanh súng đạn Viễn Tây.
              </p>
            </div>

            {/* Decorative fanned cards */}
            <div className="relative mt-6 mb-2 flex items-end justify-center h-[168px] sm:h-[192px] select-none">
              <div className="absolute -rotate-[18deg] -translate-x-[132px] translate-y-2 opacity-90 drop-shadow-2xl">
                <PlayingCard
                  card={{
                    id: 'showcase_missed',
                    name: 'Missed!',
                    type: 'brown',
                    subType: 'action',
                    suit: 'Hearts ♥',
                    rank: 'Q',
                  }}
                  compact
                />
              </div>
              <div className="absolute rotate-[18deg] translate-x-[132px] translate-y-2 opacity-90 drop-shadow-2xl">
                <PlayingCard
                  card={{
                    id: 'showcase_beer',
                    name: 'Beer',
                    type: 'brown',
                    subType: 'action',
                    suit: 'Hearts ♥',
                    rank: '6',
                  }}
                  compact
                />
              </div>
              <div className="relative z-10 -translate-y-1 drop-shadow-2xl">
                <PlayingCard
                  card={{
                    id: 'showcase_bang',
                    name: 'Bang!',
                    type: 'brown',
                    subType: 'action',
                    suit: 'Hearts ♥',
                    rank: 'A',
                  }}
                  compact
                />
              </div>
            </div>

            <div className="relative grid grid-cols-3 gap-2 mt-4 text-center">
              {[
                { icon: '🃏', title: '80 Lá Bài', sub: 'Đủ 22 loại chuẩn' },
                { icon: '🤠', title: '16 Nhân Vật', sub: 'Kỹ năng độc đáo' },
                { icon: '🔊', title: 'Âm Thanh', sub: 'Súng đạn & VFX' },
              ].map((it) => (
                <div
                  key={it.title}
                  className="rounded-xl bg-black/35 border border-amber-800/60 px-2 py-2"
                >
                  <div className="text-lg leading-none">{it.icon}</div>
                  <div className="mt-1 text-[11px] sm:text-xs font-bold text-amber-200">{it.title}</div>
                  <div className="text-[9.5px] sm:text-[10px] text-amber-200/60">{it.sub}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Entry panel */}
          <section className="parchment-card rounded-3xl border-2 border-amber-700/80 p-5 sm:p-7 shadow-2xl flex flex-col gap-4">
            <div className="text-center">
              <h2 className="font-western text-2xl sm:text-3xl text-[#3b1c06]">Vào Bàn</h2>
              <p className="text-xs sm:text-sm text-[#5c3416] mt-1">
                Chơi online qua Firebase Firestore hoặc thử ngay với AI Bots.
              </p>
            </div>

            <ErrorBanner error={error} showRulesHint={errorRulesHint} onDismiss={onDismissError} />

            <div className="bg-amber-950/10 p-3.5 rounded-xl border border-amber-900/30">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5c3416] mb-1">
                Tên Tay Súng Của Bạn
              </label>
              <input
                type="text"
                maxLength={22}
                value={playerName}
                onChange={(e) => onNameChange(e.target.value)}
                placeholder="Nhập biệt danh cao bồi..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/95 border-2 border-amber-900/40 text-stone-900 font-bold text-sm focus:outline-none focus:border-amber-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
              {/* Create */}
              <div className="bg-amber-950/10 p-3.5 rounded-xl border border-amber-900/30 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-sm sm:text-base text-[#3b1c06]">
                    🤠 Tạo Phòng Online Mới
                  </h3>
                  <p className="text-[11.5px] text-[#5c3416] mt-1 leading-snug">
                    Khởi tạo phòng trên máy chủ, lấy mã 4 ký tự và link mời bạn bè.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreate}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-b from-amber-600 to-amber-800 hover:from-amber-500 hover:to-amber-700 disabled:opacity-50 text-amber-50 font-display font-bold text-xs sm:text-sm shadow-lg border border-amber-300/50 transition-all cursor-pointer"
                >
                  {busy ? '⏳ Đang xử lý...' : '➕ Tạo Phòng Trực Tuyến'}
                </button>
              </div>

              {/* Join */}
              <form
                onSubmit={handleJoin}
                className="bg-amber-950/10 p-3.5 rounded-xl border border-amber-900/30 flex flex-col justify-between gap-3"
              >
                <div>
                  <h3 className="font-display font-bold text-sm sm:text-base text-[#3b1c06]">
                    🔗 Vào Phòng Bằng Mã
                  </h3>
                  <p className="text-[11.5px] text-[#5c3416] mt-1 leading-snug">
                    Nhập mã phòng 4 ký tự do chủ phòng gửi cho bạn:
                  </p>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    placeholder="ABCD"
                    className="w-24 px-2 py-2 rounded-xl bg-white/95 border-2 border-amber-900/40 text-stone-900 font-western text-center text-base uppercase tracking-widest focus:outline-none focus:border-amber-700"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 disabled:opacity-50 text-white font-display font-bold text-xs sm:text-sm shadow-lg border border-emerald-400/40 transition-all cursor-pointer"
                  >
                    🚪 Vào Phòng
                  </button>
                </div>
              </form>
            </div>

            <div className="pt-1 border-t border-amber-900/25 text-center space-y-2">
              <button
                type="button"
                onClick={onPlayOffline}
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#6b3410] to-[#4a220a] hover:from-[#7d3f16] hover:to-[#5a2a0d] text-amber-100 font-display font-bold text-xs sm:text-sm shadow border border-amber-500/40 transition-all cursor-pointer"
              >
                ⚡ Chơi Offline Với AI Bots (Không cần mạng)
              </button>
              <p className="text-[10.5px] text-[#5c3416]/85">
                Chế độ offline có đầy đủ 4–7 người, chọn vai trò, chia 2 nhân vật chọn 1 và 16 nhân vật.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export function OnlineChatPanel({
  chats = [],
  clientId,
  onSend,
  onClose = null,
  className = '',
  heightClass = 'h-[132px]',
  compact = false,
}) {
  const [text, setText] = useState('');
  const listRef = useRef(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chats.length]);

  const submit = (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    onSend?.(clean);
    setText('');
  };

  const sendQuick = (msg) => onSend?.(msg);

  return (
    <div className={`rounded-xl bg-[#130a04]/85 border border-amber-800/60 overflow-hidden flex flex-col ${className}`}>
      <div className="px-3 py-1 bg-[#26150a]/90 border-b border-amber-800/50 flex items-center justify-between shrink-0">
        <span className="text-[11px] font-display font-bold uppercase tracking-wider text-amber-300">
          💬 Trò chuyện
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-amber-200/55">{chats.length} tin nhắn</span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-1.5 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-amber-200 text-[10px] font-bold cursor-pointer"
              title="Đóng chat"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div
        ref={listRef}
        className={`${heightClass} overflow-y-auto px-2.5 py-1.5 space-y-1 text-[11px] leading-snug`}
      >
        {chats.length === 0 ? (
          <div className="text-amber-200/45 italic py-2 text-center">
            Gửi tin nhắn tới cả bàn...
          </div>
        ) : (
          chats.map((c) => {
            const mine = c.senderClientId && c.senderClientId === clientId;
            return (
              <div
                key={c.id || `${c.ts}_${c.senderName}_${c.text}`}
                className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] px-2 py-1 rounded-lg border ${
                    mine
                      ? 'bg-amber-900/70 border-amber-600/60 text-amber-50'
                      : 'bg-stone-900/85 border-stone-700/70 text-amber-100'
                  }`}
                >
                  <span className={`font-bold ${mine ? 'text-amber-200' : 'text-amber-400'}`}>
                    {mine ? 'Bạn' : c.senderName}:
                  </span>{' '}
                  <span className="break-words">{c.text}</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={submit} className="flex gap-1 px-2 pt-1.5 border-t border-amber-900/40 shrink-0">
        <input
          type="text"
          maxLength={120}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nhắn tin..."
          className="flex-1 min-w-0 px-2 py-1 rounded bg-stone-900 border border-amber-700/60 text-[11px] text-amber-100 focus:outline-none focus:border-amber-400"
        />
        <button
          type="submit"
          className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-[10.5px] cursor-pointer"
        >
          Gửi
        </button>
      </form>

      {!compact && (
        <div className="grid grid-cols-2 gap-1 px-2 py-1.5 shrink-0">
          {['🤠 Yeehaw!', '🙏 Đừng bắn!', '🔫 Bắn đi!', '🍺 Cụng ly!'].map((msg) => (
            <button
              key={msg}
              type="button"
              onClick={() => sendQuick(msg)}
              className="px-1.5 py-1 rounded bg-amber-950/90 hover:bg-amber-800 text-[10px] text-amber-200 border border-amber-700/50 truncate cursor-pointer"
            >
              {msg}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function WaitingRoom({
  room,
  clientId,
  isHost,
  onAddBot,
  onRemoveBot,
  onStartMatch,
  onLeave,
  onSendChat,
  error = '',
  errorRulesHint = false,
  onDismissError,
  muted = false,
  onToggleMute,
  onOpenRules,
}) {
  const [copied, setCopied] = useState('');
  if (!room) return null;

  const members = room.members || [];
  const count = members.length;
  const roleDist = ROLE_DISTRIBUTIONS[count] || [];
  const roleCounts = roleDist.reduce((acc, r) => {
    acc[r] = (acc[r] || 0) + 1;
    return acc;
  }, {});
  const botCount = members.filter((m) => m.isBot).length;
  const canStart = isHost && count >= 4 && count <= 7;

  const inviteUrl = `${window.location.href.split('?')[0].split('#')[0]}?room=${room.roomCode}`;

  const flashCopied = (key) => {
    setCopied(key);
    setTimeout(() => setCopied((cur) => (cur === key ? '' : cur)), 1800);
  };

  const handleCopyCode = async () => {
    const ok = await copyText(room.roomCode);
    flashCopied(ok ? 'code' : 'fail');
  };

  const handleCopyLink = async () => {
    const ok = await copyText(inviteUrl);
    flashCopied(ok ? 'link' : 'fail');
  };

  return (
    <div className="min-h-screen wood-surface flex flex-col">
      <LobbyTopBar
        badgeText="🟢 Online: Đang chờ trong phòng"
        badgeTone="online"
        roomCode={room.roomCode}
        muted={muted}
        onToggleMute={onToggleMute}
        onOpenRules={onOpenRules}
        onLeave={onLeave}
      />

      <main className="flex-1 w-full max-w-[1180px] mx-auto px-3 sm:px-5 py-6 flex items-center justify-center">
        <div className="w-full rounded-3xl border-2 border-amber-700/80 bg-gradient-to-b from-[#2b180c]/97 to-[#150a05]/98 shadow-2xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-amber-800/60 pb-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-amber-400/85 font-bold">
                Phòng Trực Tuyến
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-1.5">
                <span className="font-western text-4xl sm:text-5xl text-amber-300 tracking-[0.22em] drop-shadow">
                  {room.roomCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs shadow transition cursor-pointer"
                >
                  {copied === 'code' ? '✅ Đã chép mã!' : '📋 Sao chép mã'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs shadow border border-emerald-300/60 transition cursor-pointer"
                >
                  {copied === 'link' ? '✅ Đã chép link!' : '🔗 Sao chép link mời'}
                </button>
                {copied === 'fail' && (
                  <span className="text-[11px] text-rose-300">Không thể sao chép tự động.</span>
                )}
              </div>
              <p className="text-xs text-amber-100/65 mt-2">
                Chia sẻ mã hoặc link mời. Cần từ 4 đến 7 tay súng để bắt đầu ván đấu.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {isHost && (
                <>
                  <button
                    type="button"
                    onClick={onAddBot}
                    disabled={count >= 7}
                    className="px-3.5 py-2.5 rounded-xl bg-sky-800 hover:bg-sky-700 disabled:opacity-45 text-white font-bold text-xs border border-sky-400/50 transition cursor-pointer"
                  >
                    🤖 + Thêm AI Bot
                  </button>
                  <button
                    type="button"
                    onClick={onRemoveBot}
                    disabled={botCount === 0}
                    className="px-3.5 py-2.5 rounded-xl bg-stone-700 hover:bg-stone-600 disabled:opacity-45 text-stone-100 font-bold text-xs border border-stone-500/50 transition cursor-pointer"
                  >
                    ➖ Bớt Bot
                  </button>
                </>
              )}
            </div>
          </div>

          <ErrorBanner error={error} showRulesHint={errorRulesHint} onDismiss={onDismissError} />

          <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.65fr] gap-4 items-start">
            <div className="space-y-4">
              {/* Role distribution */}
              <div className="rounded-2xl bg-black/30 border border-amber-800/50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="font-display font-bold text-sm text-amber-200">
                    🎯 Cơ Cấu Vai Trò ({count}/7 tay súng)
                  </span>
                  <span className="text-[11px] font-semibold text-amber-300/85">
                    {count < 4
                      ? `Cần thêm ${4 - count} người nữa để bắt đầu`
                      : `Sẵn sàng với ${count} người chơi`}
                  </span>
                </div>
                {count >= 4 ? (
                  <div className="flex flex-wrap gap-2">
                    {Object.values(ROLES).map((role) => {
                      const n = roleCounts[role] || 0;
                      if (n === 0) return null;
                      return (
                        <span
                          key={role}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-950/70 border border-amber-700/60 text-xs font-bold text-amber-100"
                        >
                          <RoleEmblem role={role} className="w-4 h-4" />
                          {n}× {ROLE_META[role].viName}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 opacity-60">
                    {Object.values(ROLES).map((role) => (
                      <div
                        key={role}
                        className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-stone-900/70 border border-stone-700/60 text-[11px] text-amber-100/80"
                      >
                        <RoleEmblem role={role} className="w-3.5 h-3.5" />
                        {ROLE_META[role].viName}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Roster */}
              <div className="rounded-2xl bg-black/30 border border-amber-800/50 p-3.5">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="font-display font-bold text-sm text-amber-200">
                    🤠 Danh Sách Tay Súng
                  </span>
                  <span className="text-[11px] text-amber-200/60">
                    {members.filter((m) => !m.isBot).length} người • {botCount} bot
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {members.map((m, idx) => {
                    const isMe = m.clientId === clientId;
                    return (
                      <div
                        key={m.clientId}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border ${
                          m.isHost
                            ? 'bg-amber-950/60 border-amber-500/70'
                            : 'bg-stone-900/75 border-stone-700/70'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 border ${
                              m.isBot
                                ? 'bg-sky-950 border-sky-500/60 text-sky-200'
                                : 'bg-amber-900 border-amber-500/60 text-amber-100'
                            }`}
                          >
                            {m.isBot ? '🤖' : '🤠'}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-amber-100 truncate">
                              {idx + 1}. {m.name}{' '}
                              {isMe && <span className="text-emerald-400 text-xs">(Bạn)</span>}
                            </div>
                            <div className="text-[10.5px] text-amber-200/60">
                              {m.isHost ? 'Chủ phòng' : m.isBot ? 'AI Bot' : 'Tay súng trực tuyến'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                            m.isHost
                              ? 'bg-amber-500 text-stone-950'
                              : m.isBot
                                ? 'bg-sky-700 text-white'
                                : 'bg-stone-700 text-stone-100'
                          }`}
                        >
                          {m.isHost ? '⭐ Chủ phòng' : m.isBot ? '🤖 AI Bot' : '🔫 Sẵn sàng'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Start / waiting action */}
              {isHost ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={onStartMatch}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-red-900 via-amber-700 to-red-900 disabled:opacity-45 hover:from-red-800 hover:via-amber-600 hover:to-red-800 text-amber-50 font-western text-lg tracking-wide shadow-xl border border-amber-400/60 transition-all cursor-pointer"
                  >
                    🔫 BẮT ĐẦU VÁN ĐẤU
                  </button>
                  {!canStart && (
                    <p className="text-center text-[11px] text-amber-200/65">
                      Cần từ 4 đến 7 người chơi. Hãy mời thêm bạn bè hoặc thêm AI Bot.
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl bg-amber-950/45 border border-amber-700/50 p-4 text-center">
                  <div className="text-sm font-bold text-amber-200">
                    ⏳ Đang chờ chủ phòng bắt đầu ván đấu...
                  </div>
                  <p className="text-[11px] text-amber-100/60 mt-1">
                    Bạn có thể trò chuyện với mọi người trong lúc chờ.
                  </p>
                </div>
              )}
            </div>

            {/* Lobby chat */}
            <div className="space-y-3">
              <OnlineChatPanel
                chats={room.chats || []}
                clientId={clientId}
                onSend={onSendChat}
                heightClass="h-[280px] sm:h-[320px]"
              />
              <div className="rounded-xl bg-black/30 border border-amber-800/45 p-3 text-[11px] text-amber-100/70 leading-relaxed">
                <div className="font-bold text-amber-300 mb-1">💡 Mẹo nhanh</div>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Mỗi người chơi nhận 1 vai trò bí mật; Cảnh sát trưởng lộ mặt và +1 máu.</li>
                  <li>AI Bot có thể được thêm/bớt ở góc trên bên phải.</li>
                  <li>Link mời tự điền mã phòng khi bạn bè mở lên.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
