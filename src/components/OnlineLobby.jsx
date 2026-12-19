import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ROLE_DISTRIBUTIONS,
  ROLE_META,
  ROLES,
} from '../engine/constants.js';
import { PlayingCard } from './PlayingCard.jsx';
import { RoleEmblem } from './WesternIcons.jsx';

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
  badgeText = 'Online: Firebase (bang-boardgame1)',
  badgeTone = 'online',
  roomCode = '',
  muted = false,
  onToggleMute,
  onOpenRules,
  onLeave,
}) {
  const badgeClass =
    badgeTone === 'online'
      ? 'px-chip-green'
      : badgeTone === 'offline'
        ? 'px-chip-amber'
        : 'px-chip-red';
  const dotClass = badgeTone === 'online' ? '' : 'is-off';

  return (
    <header className="px-topbar">
      <div className="px-topbar-inner">
        <div className="px-topbar-left">
          <div className="px-logo">BANG!</div>
          <div className="hidden sm:block leading-tight">
            <div className="px-topbar-title">Cao Bồi Miền Tây</div>
            <div className="px-topbar-sub">Spaghetti Western Card Game</div>
          </div>
          <span className={`px-chip ${badgeClass}`}>
            <span className={`px-status-dot ${dotClass}`} aria-hidden="true" />
            {badgeText}
          </span>
          {roomCode && (
            <span className="px-chip px-chip-amber">
              Phòng <b>{roomCode}</b>
            </span>
          )}
        </div>

        <div className="px-topbar-actions">
          <button type="button" onClick={onToggleMute} className="px-btn px-btn-wood">
            {muted ? 'TẮT TIẾNG' : 'ÂM THANH'}
          </button>
          <button type="button" onClick={onOpenRules} className="px-btn px-btn-wood">
            LUẬT
          </button>
          {onLeave && (
            <button type="button" onClick={onLeave} className="px-btn px-btn-red">
              RỜI PHÒNG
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
    <div className="px-error space-y-2 text-left">
      <div className="flex items-start justify-between gap-4">
        <div className="px-error-title">Lỗi kết nối / hành động</div>
        {onDismiss && (
          <button type="button" onClick={onDismiss} className="px-btn px-btn-parchment px-btn-sm">
            ĐÓNG
          </button>
        )}
      </div>
      <p className="px-error-text">{error}</p>
      {showRulesHint && (
        <div className="px-error-code">
          <div className="px-error-code-title">
            Mở Firebase Console → Firestore Database → tab Rules, dán đoạn sau rồi bấm Publish:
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
    <div className="px-screen min-h-screen flex flex-col">
      <LobbyTopBar
        badgeText={dbReady ? 'Online: Firebase (bang-boardgame1)' : 'Firebase chưa sẵn sàng'}
        badgeTone={dbReady ? 'online' : 'offline'}
        muted={muted}
        onToggleMute={onToggleMute}
        onOpenRules={onOpenRules}
      />

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-8 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-4 lg:gap-8 items-stretch">
          {/* Hero / Western visual */}
          <section className="px-hero flex flex-col justify-between min-h-[360px]">
            <div className="relative">
              <div className="px-kicker">Spaghetti Western Online Multiplayer</div>
              <h1 className="px-title mt-4">BANG!</h1>
              <p className="px-subtitle mt-2">Huyền Thoại Cao Bồi Miền Tây</p>
              <p className="px-copy mt-4 max-w-lg">
                Tạo phòng trực tuyến, gửi link mời bạn bè hoặc thêm AI Bots để đủ 4–7 tay súng.
              </p>
            </div>

            {/* Decorative fanned cards */}
            <div className="px-card-shelf select-none">
              <div className="absolute z-10 -rotate-[18deg] -translate-x-[132px] translate-y-2">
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
              <div className="absolute z-10 rotate-[18deg] translate-x-[132px] translate-y-2">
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
              <div className="relative z-10 -translate-y-1">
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

            <div className="px-stats">
              {[
                { icon: '80', title: '80 Lá Bài', sub: 'Đủ 22 loại chuẩn' },
                { icon: '16', title: '16 Nhân Vật', sub: 'Kỹ năng độc đáo' },
                { icon: 'SFX', title: 'Âm Thanh', sub: 'Súng đạn & VFX' },
              ].map((it) => (
                <div key={it.title} className="px-stat">
                  <div className="px-stat-icon">{it.icon}</div>
                  <div className="px-stat-title">{it.title}</div>
                  <div className="px-stat-sub">{it.sub}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Entry panel */}
          <section className="px-parchment flex flex-col gap-4">
            <div className="px-entry-head">
              <h2 className="px-entry-title">Vào Bàn</h2>
              <p className="px-entry-sub">
                Chơi online qua Firebase Firestore hoặc thử ngay với AI Bots.
              </p>
            </div>

            <ErrorBanner error={error} showRulesHint={errorRulesHint} onDismiss={onDismissError} />

            <div className="px-field">
              <label htmlFor="lobby-player-name" className="px-label">
                Tên Tay Súng Của Bạn
              </label>
              <input
                id="lobby-player-name"
                type="text"
                maxLength={22}
                value={playerName}
                onChange={(e) => onNameChange(e.target.value)}
                placeholder="Nhập biệt danh cao bồi..."
                className="px-input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
              {/* Create */}
              <div className="px-inset-parchment">
                <div>
                  <h3 className="px-inset-title">Tạo Phòng Mới</h3>
                  <p className="px-inset-copy mt-1">
                    Khởi tạo phòng trên máy chủ, lấy mã 4 ký tự và link mời bạn bè.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreate}
                  className="px-btn px-btn-block"
                >
                  {busy ? 'ĐANG XỬ LÝ...' : 'TẠO PHÒNG'}
                </button>
              </div>

              {/* Join */}
              <form onSubmit={handleJoin} className="px-inset-parchment">
                <div>
                  <h3 className="px-inset-title">Vào Phòng Bằng Mã</h3>
                  <p className="px-inset-copy mt-1">
                    Nhập mã phòng 4 ký tự do chủ phòng gửi cho bạn:
                  </p>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={codeInput}
                    onChange={(e) =>
                      setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                    }
                    placeholder="ABCD"
                    className="px-input px-input-code"
                    aria-label="Mã phòng 4 ký tự"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-btn px-btn-green flex-1"
                  >
                    VÀO PHÒNG
                  </button>
                </div>
              </form>
            </div>

            <div className="px-entry-footer">
              <button
                type="button"
                onClick={onPlayOffline}
                disabled={busy}
                className="px-btn px-btn-wood px-btn-block"
              >
                CHƠI OFFLINE VỚI AI BOTS
              </button>
              <p className="px-entry-note">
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
    <div className={`px-chat ${className}`}>
      <div className="px-chat-head">
        <span className="px-chat-title">Trò chuyện</span>
        <div className="flex items-center gap-2">
          <span className="px-chat-count">{chats.length} tin</span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-chat-close"
              title="Đóng chat"
              aria-label="Đóng chat"
            >
              X
            </button>
          )}
        </div>
      </div>

      <div ref={listRef} className={`px-chat-list ${heightClass}`}>
        {chats.length === 0 ? (
          <div className="px-chat-empty">Gửi tin nhắn tới cả bàn...</div>
        ) : (
          chats.map((c) => {
            const mine = c.senderClientId && c.senderClientId === clientId;
            return (
              <div
                key={c.id || `${c.ts}_${c.senderName}_${c.text}`}
                className={`px-chat-row ${mine ? 'is-mine' : ''}`}
              >
                <div className={`px-chat-bubble ${mine ? 'is-mine' : ''}`}>
                  <span className={`px-chat-sender ${mine ? 'is-mine' : ''}`}>
                    {mine ? 'Bạn' : c.senderName}:
                  </span>{' '}
                  <span className="break-words">{c.text}</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={submit} className="px-chat-form">
        <input
          type="text"
          maxLength={120}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nhắn tin..."
          className="px-input px-input-sm flex-1 min-w-0"
          aria-label="Nội dung tin nhắn"
        />
        <button type="submit" className="px-btn px-btn-green px-btn-sm">
          GỬI
        </button>
      </form>

      {!compact && (
        <div className="px-chat-quick">
          {['Yeehaw!', 'Đừng bắn!', 'Bắn đi!', 'Cụng ly!'].map((msg) => (
            <button
              key={msg}
              type="button"
              onClick={() => sendQuick(msg)}
              className="px-chat-quick-btn"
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
    <div className="px-screen min-h-screen flex flex-col">
      <LobbyTopBar
        badgeText="Online: Đang chờ trong phòng"
        badgeTone="online"
        roomCode={room.roomCode}
        muted={muted}
        onToggleMute={onToggleMute}
        onOpenRules={onOpenRules}
        onLeave={onLeave}
      />

      <main className="flex-1 w-full max-w-[1180px] mx-auto px-4 sm:px-6 py-8 flex items-center justify-center">
        <div className="w-full px-panel space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-4 border-[#120b06] pb-4">
            <div>
              <div className="px-panel-sub">Phòng trực tuyến</div>
              <div className="flex flex-wrap items-center gap-3 mt-2">
                <span className="px-room-code">{room.roomCode}</span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="px-btn px-btn-sm"
                >
                  {copied === 'code' ? 'ĐÃ CHÉP MÃ' : 'SAO CHÉP MÃ'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-btn px-btn-green px-btn-sm"
                >
                  {copied === 'link' ? 'ĐÃ CHÉP LINK' : 'SAO CHÉP LINK'}
                </button>
                {copied === 'fail' && (
                  <span className="px-panel-sub">Không thể sao chép tự động.</span>
                )}
              </div>
              <p className="px-panel-sub mt-2">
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
                    className="px-btn px-btn-green px-btn-sm"
                  >
                    THÊM BOT
                  </button>
                  <button
                    type="button"
                    onClick={onRemoveBot}
                    disabled={botCount === 0}
                    className="px-btn px-btn-wood px-btn-sm"
                  >
                    XÓA BOT
                  </button>
                </>
              )}
            </div>
          </div>

          <ErrorBanner error={error} showRulesHint={errorRulesHint} onDismiss={onDismissError} />

          <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.65fr] gap-4 items-start">
            <div className="space-y-4">
              {/* Role distribution */}
              <div className="px-inset">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="px-panel-title">Vai Trò ({count}/7 tay súng)</span>
                  <span className="px-panel-sub">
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
                          className="px-chip px-chip-amber"
                        >
                          <RoleEmblem role={role} className="w-4 h-4" />
                          {n}× {ROLE_META[role].viName}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 opacity-60">
                    {Object.values(ROLES).map((role) => (
                      <div
                        key={role}
                        className="px-chip whitespace-normal text-left"
                      >
                        <RoleEmblem role={role} className="w-4 h-4 shrink-0" />
                        {ROLE_META[role].viName}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Roster */}
              <div className="px-inset">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="px-panel-title">Danh Sách Tay Súng</span>
                  <span className="px-panel-sub">
                    {members.filter((m) => !m.isBot).length} người • {botCount} bot
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {members.map((m, idx) => {
                    const isMe = m.clientId === clientId;
                    return (
                      <div
                        key={m.clientId}
                        className={`px-roster-row ${m.isHost ? 'is-host' : ''} ${m.isBot ? 'is-bot' : ''}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`px-roster-avatar ${m.isBot ? 'is-bot' : ''}`}>
                            {m.isBot ? 'AI' : 'CB'}
                          </div>
                          <div className="min-w-0">
                            <div className="px-roster-name">
                              {idx + 1}. {m.name}{' '}
                              {isMe && <span className="text-[#2ea370]">(Bạn)</span>}
                            </div>
                            <div className="px-roster-meta">
                              {m.isHost ? 'Chủ phòng' : m.isBot ? 'AI Bot' : 'Tay súng trực tuyến'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-roster-badge ${
                            m.isHost ? '' : m.isBot ? 'is-bot' : 'is-ready'
                          }`}
                        >
                          {m.isHost ? 'CHỦ PHÒNG' : m.isBot ? 'AI BOT' : 'SẴN SÀNG'}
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
                    className="px-btn px-btn-red px-btn-block px-btn-start"
                  >
                    START GAME
                  </button>
                  {!canStart && (
                    <p className="px-panel-sub text-center">
                      Cần từ 4 đến 7 người chơi. Hãy mời thêm bạn bè hoặc thêm AI Bot.
                    </p>
                  )}
                </div>
              ) : (
                <div className="px-inset text-center">
                  <div className="px-panel-title">Đang chờ chủ phòng bắt đầu ván đấu...</div>
                  <p className="px-panel-sub mt-1">
                    Bạn có thể trò chuyện với mọi người trong lúc chờ.
                  </p>
                </div>
              )}
            </div>

            {/* Lobby chat */}
            <div className="space-y-4">
              <OnlineChatPanel
                chats={room.chats || []}
                clientId={clientId}
                onSend={onSendChat}
                heightClass="h-[280px] sm:h-[320px]"
              />
              <div className="px-inset">
                <div className="px-panel-title mb-1">Mẹo Nhanh</div>
                <ul className="px-tips">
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
