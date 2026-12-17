import React, { useState } from 'react';
import {
  ACTION_TYPES,
  CARD_META,
  CARD_NAMES,
  CHARACTERS,
  isDynamiteExplosionCard,
  isHearts,
  PENDING_TYPES,
  ROLE_DISTRIBUTIONS,
  ROLE_META,
  ROLES,
  SUIT_SYMBOLS,
} from '../engine/constants.js';
import { isCardUsableAsBang, isCardUsableAsMissed } from '../engine/engine.js';
import { PlayingCard } from './PlayingCard.jsx';
import { CardArtIcon, RoleEmblem } from './WesternIcons.jsx';

export function SetupModal({ isOpen, onClose, onStartGame, canCancel = false }) {
  const [playerCount, setPlayerCount] = useState(5);
  const [humanName, setHumanName] = useState('Cao Bồi');
  const [preferredRole, setPreferredRole] = useState('RANDOM');
  const [charMode, setCharMode] = useState('DRAFT_2'); // 'DRAFT_2' | 'RANDOM' | 'CUSTOM'
  const [customCharId, setCustomCharId] = useState(CHARACTERS[0].id);
  const [botDelayMs, setBotDelayMs] = useState(650);

  if (!isOpen) return null;

  const roles = ROLE_DISTRIBUTIONS[playerCount];
  const counts = roles.reduce((acc, r) => ({ ...acc, [r]: (acc[r] || 0) + 1 }), {});

  const handleSubmit = (e) => {
    e.preventDefault();
    onStartGame({
      playerCount,
      humanName: humanName.trim() || 'Cao Bồi',
      preferredRole: preferredRole === 'RANDOM' ? null : preferredRole,
      charMode,
      customCharId,
      botDelayMs,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl rounded-2xl border-2 border-amber-500/80 bg-gradient-to-b from-[#2b180c] to-[#170c06] shadow-2xl p-5 sm:p-6 text-amber-100 my-auto"
      >
        <div className="flex items-start justify-between border-b border-amber-800/60 pb-3 mb-4">
          <div>
            <h2 className="font-western text-2xl sm:text-3xl text-amber-300 tracking-wide">
              🤠 BANG! - SET UP THE BOARD
            </h2>
            <p className="text-xs sm:text-sm text-amber-200/75 mt-0.5">
              Đấu súng sinh tồn Viễn Tây • 80 Lá Bài • 16 Nhân Vật • AI Thông Minh
            </p>
          </div>
          {canCancel && (
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 text-xs text-amber-200 cursor-pointer"
            >
              ✕ Đóng
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Player Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-1">
              Tên Cao Bồi Của Bạn
            </label>
            <input
              type="text"
              maxLength={22}
              value={humanName}
              onChange={(e) => setHumanName(e.target.value)}
              className="w-full rounded-lg bg-[#140a04] border border-amber-700/70 px-3 py-2 text-sm text-amber-100 focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Player Count */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-1">
              Số Người Chơi (4–7 người)
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[4, 5, 6, 7].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPlayerCount(n)}
                  className={`py-2 rounded-lg font-bold text-sm border transition-all cursor-pointer ${
                    playerCount === n
                      ? 'bg-amber-600 border-amber-300 text-stone-950 shadow'
                      : 'bg-[#140a04] border-amber-800/70 text-amber-200 hover:border-amber-500'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="mt-1.5 text-[11px] text-amber-200/80">
              Phân bổ: {counts[ROLES.SHERIFF]} Sheriff • {counts[ROLES.OUTLAW]} Outlaw
              {counts[ROLES.DEPUTY] ? ` • ${counts[ROLES.DEPUTY]} Deputy` : ''} •{' '}
              {counts[ROLES.RENEGADE]} Renegade
            </div>
          </div>

          {/* Preferred Role */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-1">
              Vai Trò Của Bạn
            </label>
            <select
              value={preferredRole}
              onChange={(e) => setPreferredRole(e.target.value)}
              className="w-full rounded-lg bg-[#140a04] border border-amber-700/70 px-3 py-2 text-sm text-amber-100 focus:outline-none focus:border-amber-400"
            >
              <option value="RANDOM">🎲 Ngẫu nhiên (Đúng luật chuẩn)</option>
              <option value={ROLES.SHERIFF}>⭐ Cảnh sát trưởng (Sheriff)</option>
              {playerCount >= 5 && (
                <option value={ROLES.DEPUTY}>🛡️ Phó cảnh sát (Deputy)</option>
              )}
              <option value={ROLES.OUTLAW}>💀 Kẻ ngoài vòng pháp luật (Outlaw)</option>
              <option value={ROLES.RENEGADE}>🎭 Kẻ phản bội (Renegade)</option>
            </select>
          </div>

          {/* AI Speed */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-1">
              Tốc Độ AI Bots
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: 'Chậm', ms: 1050 },
                { label: 'Vừa', ms: 650 },
                { label: 'Nhanh', ms: 300 },
              ].map((opt) => (
                <button
                  key={opt.ms}
                  type="button"
                  onClick={() => setBotDelayMs(opt.ms)}
                  className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                    botDelayMs === opt.ms
                      ? 'bg-amber-600 border-amber-300 text-stone-950'
                      : 'bg-[#140a04] border-amber-800/70 text-amber-200 hover:border-amber-500'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Character Selection Mode */}
        <div className="mt-4">
          <label className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-1.5">
            Chọn Nhân Vật
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'DRAFT_2', label: '🃏 Chia 2 chọn 1 (Chuẩn)' },
              { id: 'RANDOM', label: '🎲 Ngẫu nhiên nhanh' },
              { id: 'CUSTOM', label: '🤠 Tự chọn nhân vật' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setCharMode(m.id)}
                className={`py-2 px-2 rounded-lg text-xs font-bold border cursor-pointer ${
                  charMode === m.id
                    ? 'bg-amber-600 border-amber-300 text-stone-950'
                    : 'bg-[#140a04] border-amber-800/70 text-amber-200 hover:border-amber-500'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {charMode === 'CUSTOM' && (
            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-44 overflow-y-auto p-2 rounded-xl bg-[#120804] border border-amber-900/60">
              {CHARACTERS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setCustomCharId(ch.id)}
                  title={ch.ability}
                  className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                    customCharId === ch.id
                      ? 'bg-amber-700/80 border-amber-300 text-white'
                      : 'bg-stone-900/80 border-stone-700/70 text-amber-100 hover:border-amber-600'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{ch.name}</div>
                  <div className="text-[10px] text-amber-300">{ch.hp} máu</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-amber-800/60">
          <div className="text-[11px] text-amber-200/70">
            🔌 Chế độ Offline • AI thông minh • Không cần kết nối mạng
          </div>
          <button
            type="submit"
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-western text-base bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950 border border-amber-200 shadow-lg cursor-pointer"
          >
            🔫 Start
          </button>
        </div>
      </form>
    </div>
  );
}

export function CharacterDraftModal({ candidates, onSelect }) {
  if (!candidates || candidates.length === 0) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl border-2 border-amber-500 bg-gradient-to-b from-[#2c190d] to-[#170c06] p-6 shadow-2xl">
        <h2 className="font-western text-2xl text-amber-300 text-center">
          🤠 CHỌN NHÂN VẬT RA TRẬN
        </h2>
        <p className="text-xs sm:text-sm text-amber-200/80 text-center mt-1 mb-4">
          Theo luật chuẩn BANG!, bạn được chia 2 nhân vật — hãy chọn 1 người đồng hành!
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {candidates.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => onSelect(ch.id)}
              className="parchment-panel rounded-xl border-2 border-amber-700 hover:border-amber-400 hover:scale-[1.02] p-4 text-left transition-all shadow-lg cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between border-b border-amber-900/30 pb-2">
                  <span className="font-display font-bold text-lg text-[#3b1c0a]">
                    {ch.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-800 text-amber-100 text-xs font-bold">
                    {ch.hp} Máu
                  </span>
                </div>
                <div className="text-xs font-semibold text-amber-900 mt-1">{ch.title}</div>
                <p className="text-sm text-[#2c180a] mt-2 leading-snug">{ch.ability}</p>
              </div>
              <div className="mt-4 text-center py-1.5 rounded-lg bg-[#6b3410] text-amber-100 font-bold text-xs">
                Chọn {ch.name} ➔
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PendingActionModal({ view, humanPlayer, onDispatch }) {
  const [kitPicked, setKitPicked] = useState([]);
  const pending = view?.pending;

  if (!pending || !humanPlayer || pending.playerId !== humanPlayer.id) return null;

  const findName = (id) => view.players.find((p) => p.id === id)?.name || 'Đối thủ';

  // Defense against Bang! / Gatling / Indians! / Duel
  if (
    pending.type === PENDING_TYPES.DEFEND_BANG ||
    pending.type === PENDING_TYPES.DEFEND_GATLING ||
    pending.type === PENDING_TYPES.DEFEND_INDIANS ||
    pending.type === PENDING_TYPES.DEFEND_DUEL
  ) {
    const isBangOrGatling =
      pending.type === PENDING_TYPES.DEFEND_BANG ||
      pending.type === PENDING_TYPES.DEFEND_GATLING;
    const validCards = humanPlayer.hand.filter((c) =>
      isBangOrGatling ? isCardUsableAsMissed(humanPlayer, c) : isCardUsableAsBang(humanPlayer, c)
    );

    const attackerName = findName(pending.attackerId || pending.otherPlayerId);
    let title = '';
    let desc = '';
    if (pending.type === PENDING_TYPES.DEFEND_BANG) {
      title = '🔫 YOU ARE BEING SHOT!';
      desc = `${attackerName} bắn [Bang!] vào bạn! Cần thêm ${pending.neededMissed} lá Missed! để né đòn.`;
    } else if (pending.type === PENDING_TYPES.DEFEND_GATLING) {
      title = '🔥GATLING GUN!';
      desc = `${attackerName} xả súng máy Gatling! Đánh 1 lá Missed! để né hoặc nhận 1 sát thương.`;
    } else if (pending.type === PENDING_TYPES.DEFEND_INDIANS) {
      title = '🏹 THỔ DÂN TẬP KÍCH!';
      desc = `${attackerName} kích hoạt Indians! Hãy đánh 1 lá Bang! để chống trả hoặc mất 1 máu.`;
    } else {
      title = '⚔️ QUYẾT ĐẤU (DUEL)!';
      desc = `Đến lượt bạn đáp trả ${attackerName} trong trận Duel! Đánh 1 lá Bang! để phản công hoặc nhận 1 sát thương.`;
    }

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div className="w-full max-w-xl rounded-2xl border-2 border-rose-500 bg-gradient-to-b from-[#33130d] to-[#170906] p-5 shadow-2xl pending-modal-panel">
          <h3 className="font-western text-xl sm:text-2xl text-rose-300 text-center">
            {title}
          </h3>
          <p className="text-sm text-amber-100 text-center mt-1.5 mb-4">{desc}</p>

          {validCards.length > 0 ? (
            <div className="mb-4">
              <div className="text-xs text-amber-300 text-center mb-2 font-semibold">
                Chọn lá bài trên tay để phản ứng:
              </div>
              <div className="pending-modal-cards flex flex-wrap justify-center gap-2.5 max-h-60 overflow-y-auto py-2">
                {validCards.map((c) => (
                  <PlayingCard
                    key={c.id}
                    card={c}
                    compact
                    playable
                    onClick={() =>
                      onDispatch({
                        type: ACTION_TYPES.RESPOND_DEFENSE,
                        playerId: humanPlayer.id,
                        payload: { cardId: c.id },
                      })
                    }
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="mb-4 p-3 rounded-lg bg-black/35 border border-rose-800/50 text-center text-xs text-rose-200">
              Bạn không có lá {isBangOrGatling ? 'Missed!' : 'Bang!'} phù hợp trên tay.
            </div>
          )}

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: ACTION_TYPES.RESPOND_DEFENSE,
                  playerId: humanPlayer.id,
                  payload: { cardId: null },
                })
              }
              className="px-5 py-2.5 rounded-xl bg-gradient-to-b from-rose-600 to-rose-800 hover:from-rose-500 hover:to-rose-700 border border-rose-300/70 text-white font-bold text-sm shadow-lg cursor-pointer"
            >
              💥 Chấp nhận nhận 1 sát thương ({Math.max(0, humanPlayer.hp - 1)}/{humanPlayer.maxHp} máu)
            </button>
          </div>
        </div>
      </div>
    );
  }

  // General Store Pick
  if (pending.type === PENDING_TYPES.GENERAL_STORE_PICK) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div className="w-full max-w-2xl rounded-2xl border-2 border-amber-500 bg-gradient-to-b from-[#2b180c] to-[#170c06] p-5 shadow-2xl pending-modal-panel">
          <h3 className="font-western text-xl text-amber-300 text-center">
            🏪 GENERAL STORE
          </h3>
          <p className="text-xs sm:text-sm text-amber-100/85 text-center mt-1 mb-4">
            Chọn lấy 1 lá bài từ quầy hàng đưa lên tay bạn:
          </p>
          <div className="pending-modal-cards flex flex-wrap justify-center gap-3">
            {pending.pool.map((c) => (
              <PlayingCard
                key={c.id}
                card={c}
                compact
                playable
                onClick={() =>
                  onDispatch({
                    type: ACTION_TYPES.GENERAL_STORE_CHOOSE,
                    playerId: humanPlayer.id,
                    payload: { cardId: c.id },
                  })
                }
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Kit Carlson Pick 2 of 3
  if (pending.type === PENDING_TYPES.KIT_CARLSON_PICK) {
    const togglePick = (id) => {
      setKitPicked((prev) =>
        prev.includes(id)
          ? prev.filter((x) => x !== id)
          : prev.length < 2
            ? [...prev, id]
            : [prev[1], id]
      );
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div className="w-full max-w-xl rounded-2xl border-2 border-sky-500 bg-gradient-to-b from-[#261a10] to-[#140b06] p-5 shadow-2xl pending-modal-panel">
          <h3 className="font-western text-xl text-amber-300 text-center">
            🧭 KỸ NĂNG KIT CARLSON
          </h3>
          <p className="text-xs sm:text-sm text-amber-100/85 text-center mt-1 mb-4">
            Xem 3 lá trên cùng chồng bài. Chọn <b>2 lá</b> giữ lên tay (lá còn lại trả lên đỉnh chồng bài):
          </p>
          <div className="pending-modal-cards flex flex-wrap justify-center gap-3 mb-4">
            {pending.cards.map((c) => {
              const isPicked = kitPicked.includes(c.id);
              return (
                <PlayingCard
                  key={c.id}
                  card={c}
                  compact
                  playable
                  selected={isPicked}
                  badgeText={isPicked ? '✓ Giữ' : null}
                  onClick={() => togglePick(c.id)}
                />
              );
            })}
          </div>
          <div className="flex justify-center">
            <button
              type="button"
              disabled={kitPicked.length !== 2}
              onClick={() => {
                const chosen = [...kitPicked];
                setKitPicked([]);
                onDispatch({
                  type: ACTION_TYPES.KIT_CARLSON_CHOOSE,
                  playerId: humanPlayer.id,
                  payload: { keepCardIds: chosen },
                });
              }}
              className="px-5 py-2 rounded-xl bg-amber-500 disabled:opacity-45 hover:bg-amber-400 text-stone-950 font-bold text-sm cursor-pointer"
            >
              ✓ Lấy {kitPicked.length}/2 lá đã chọn
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Jesse Jones / Pedro Ramirez Draw Choice
  if (pending.type === PENDING_TYPES.DRAW_CHOICE_JESSE_PEDRO) {
    if (pending.mode === 'jesse') {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border-2 border-amber-500 bg-gradient-to-b from-[#2b180c] to-[#170c06] p-5 shadow-2xl pending-modal-panel">
            <h3 className="font-western text-xl text-amber-300 text-center">
              🕵️ KỸ NĂNG JESSE JONES
            </h3>
            <p className="text-xs sm:text-sm text-amber-100/85 text-center mt-1 mb-4">
              Chọn người chơi để rút ngẫu nhiên lá bài đầu tiên từ tay họ, hoặc rút bình thường 2 lá từ chồng bài:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
              {pending.eligibleTargetIds.map((tid) => {
                const target = view.players.find((p) => p.id === tid);
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() =>
                      onDispatch({
                        type: ACTION_TYPES.JESSE_CHOOSE_TARGET,
                        playerId: humanPlayer.id,
                        payload: { targetId: tid },
                      })
                    }
                    className="p-2.5 rounded-xl bg-amber-950/80 hover:bg-amber-800/80 border border-amber-600/70 text-left text-xs cursor-pointer"
                  >
                    <div className="font-bold text-amber-200">{target?.name}</div>
                    <div className="text-amber-300/80">
                      {target?.character?.name} • {target?.handCount} lá trên tay
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() =>
                  onDispatch({
                    type: ACTION_TYPES.JESSE_CHOOSE_TARGET,
                    playerId: humanPlayer.id,
                    payload: { targetId: null },
                  })
                }
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-700 text-amber-100 text-xs font-bold cursor-pointer"
              >
                🃏 Rút cả 2 lá từ Chồng Bài Rút
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (pending.mode === 'pedro') {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-500 bg-gradient-to-b from-[#2b180c] to-[#170c06] p-5 shadow-2xl text-center pending-modal-panel">
            <h3 className="font-western text-xl text-amber-300">
              ⚰️ KỸ NĂNG PEDRO RAMIREZ
            </h3>
            <p className="text-xs sm:text-sm text-amber-100/85 mt-1 mb-3">
              Bạn có muốn lấy lá trên cùng của Chồng Bài Bỏ làm lá rút đầu tiên không?
            </p>
            <div className="flex justify-center mb-4">
              <PlayingCard card={pending.topDiscard} compact playable={false} />
            </div>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onDispatch({
                    type: ACTION_TYPES.PEDRO_CHOOSE_SOURCE,
                    playerId: humanPlayer.id,
                    payload: { useDiscard: true },
                  })
                }
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer"
              >
                ✓ Lấy từ Chồng Bỏ + 1 lá rút
              </button>
              <button
                type="button"
                onClick={() =>
                  onDispatch({
                    type: ACTION_TYPES.PEDRO_CHOOSE_SOURCE,
                    playerId: humanPlayer.id,
                    payload: { useDiscard: false },
                  })
                }
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-700 text-amber-100 font-bold text-xs cursor-pointer"
              >
                🃏 Rút 2 lá từ Chồng Rút
              </button>
            </div>
          </div>
        </div>
      );
    }
  }

  // Lucky Duke Draw Check Pick 1 of 2
  if (pending.type === PENDING_TYPES.LUCKY_DUKE_CHECK) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div className="w-full max-w-lg rounded-2xl border-2 border-emerald-500 bg-gradient-to-b from-[#1f291c] to-[#11150f] p-5 shadow-2xl text-center pending-modal-panel">
          <h3 className="font-western text-xl text-emerald-300">
            🍀 LUCKY DUKE — RÚT KIỂM TRA ({pending.reason})
          </h3>
          <p className="text-xs sm:text-sm text-amber-100/90 mt-1 mb-4">
            {pending.reason === 'Dynamite'
              ? 'Tránh chọn 2–9 Bích (♠) để Dynamite không phát nổ!'
              : 'Chọn lá chất Cơ (♥) để kích hoạt thành công!'}
          </p>
          <div className="flex justify-center gap-4">
            {pending.cards.map((c) => {
              const isGood =
                pending.reason === 'Dynamite'
                  ? !isDynamiteExplosionCard(c)
                  : isHearts(c);
              return (
                <div key={c.id} className="flex flex-col items-center gap-1.5">
                  <PlayingCard
                    card={c}
                    compact
                    playable
                    badgeText={isGood ? '✓ Có lợi' : '✕ Bất lợi'}
                    onClick={() =>
                      onDispatch({
                        type: ACTION_TYPES.LUCKY_DUKE_CHOOSE,
                        playerId: humanPlayer.id,
                        payload: { chosenCardId: c.id },
                      })
                    }
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Panic! / Cat Balou Target Card Choice
  if (pending.type === PENDING_TYPES.PICK_TARGET_CARD) {
    const targetName = findName(pending.targetId);
    const isPanic = pending.cardEffect === CARD_NAMES.PANIC;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div className="w-full max-w-xl rounded-2xl border-2 border-amber-500 bg-gradient-to-b from-[#2b180c] to-[#170c06] p-5 shadow-2xl pending-modal-panel">
          <h3 className="font-western text-xl text-amber-300 text-center">
            {isPanic ? '🤏 PANIC! — CHỌN BÀI CƯỚP' : '💣 CAT BALOU — CHỌN BÀI PHÁ'}
          </h3>
          <p className="text-xs sm:text-sm text-amber-100/85 text-center mt-1 mb-4">
            Chọn lấy/phá 1 lá bài của <b>{targetName}</b>:
          </p>

          <div className="pending-modal-cards flex flex-wrap justify-center gap-3">
            {pending.allowHand && (
              <button
                type="button"
                onClick={() =>
                  onDispatch({
                    type: ACTION_TYPES.CHOOSE_TARGET_CARD,
                    playerId: humanPlayer.id,
                    payload: { selectionType: 'hand' },
                  })
                }
                className="w-[104px] h-[136px] rounded-lg border-2 border-amber-400 bg-gradient-to-br from-[#5c2c12] to-[#231005] hover:scale-105 transition-transform flex flex-col items-center justify-center p-2 text-center shadow-lg cursor-pointer"
              >
                <span className="text-2xl mb-1">🂠</span>
                <span className="text-xs font-bold text-amber-200">1 Lá Trên Tay</span>
                <span className="text-[10px] text-amber-300/80 mt-0.5">
                  ({pending.handCount} lá ẩn)
                </span>
              </button>
            )}

            {pending.visibleCards.map((c) => (
              <PlayingCard
                key={c.id}
                card={c}
                compact
                playable
                onClick={() =>
                  onDispatch({
                    type: ACTION_TYPES.CHOOSE_TARGET_CARD,
                    playerId: humanPlayer.id,
                    payload: { selectionType: 'equipment', cardId: c.id },
                  })
                }
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export function GameOverModal({
  view,
  onPlayAgain,
  onOpenSetup,
  viewerId = null,
  isOnline = false,
  isHost = false,
  onLeave = null,
}) {
  if (!view || !view.winner) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-[#2f1a0d] to-[#140a04] p-6 shadow-2xl">
        <div className="text-center border-b border-amber-800/70 pb-4">
          <div className="text-xs uppercase tracking-[0.25em] text-amber-300 font-bold">
            Tin Đặc Biệt Viễn Tây
          </div>
          <h2 className="font-western text-3xl text-amber-300 mt-1">
            🏆 PHE {view.winner.faction.toUpperCase()} CHIẾN THẮNG!
          </h2>
          <p className="text-sm text-amber-100 mt-1.5">{view.winner.reason}</p>
        </div>

        <div className="mt-4 space-y-2 max-h-64 overflow-y-auto pr-1">
          {view.players.map((p) => {
            const isWinner = view.winner.winningRoles.includes(p.role);
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between px-3 py-2 rounded-xl border ${
                  isWinner
                    ? 'bg-amber-950/75 border-amber-500/80'
                    : 'bg-stone-900/70 border-stone-700/70'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <RoleEmblem role={p.role} className="w-5 h-5" />
                  <div>
                    <div className="text-sm font-bold text-amber-100">
                      {p.name}{' '}
                      {(p.id === viewerId || p.isHuman) && (
                        <span className="text-amber-300">(Bạn)</span>
                      )}
                    </div>
                    <div className="text-xs text-amber-200/75">
                      {p.character.name} • {ROLE_META[p.role]?.viName}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className={p.isAlive ? 'text-emerald-300' : 'text-rose-400'}>
                    {p.isAlive ? `❤️ Còn sống (${p.hp}/${p.maxHp})` : '💀 Bị loại'}
                  </span>
                  {isWinner && (
                    <span className="px-2 py-0.5 rounded bg-amber-500 text-stone-950">
                      THẮNG
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-amber-800/60 text-xs text-amber-200/80">
          <div>
            Tổng số lượt: <b>{view.stats?.turnsPlayed}</b> • Bài đã đánh: <b>{view.stats?.cardsPlayed}</b> • Phát súng: <b>{view.stats?.shotsFired}</b>
          </div>
          <div className="flex flex-wrap gap-2">
            {isOnline ? (
              isHost ? (
                <>
                  <button
                    type="button"
                    onClick={onLeave}
                    className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold cursor-pointer"
                  >
                    🚪 Rời phòng
                  </button>
                  <button
                    type="button"
                    onClick={onPlayAgain}
                    className="px-5 py-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950 font-western cursor-pointer"
                  >
                    🔄 VỀ SẢNH CHỜ CHƠI TIẾP
                  </button>
                </>
              ) : (
                <>
                  <span className="self-center text-[11px] text-amber-200/75 font-semibold">
                    ⏳ Chờ chủ phòng bắt đầu ván mới...
                  </span>
                  <button
                    type="button"
                    onClick={onLeave}
                    className="px-5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-700 text-amber-100 font-bold cursor-pointer"
                  >
                    🚪 Rời phòng
                  </button>
                </>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenSetup}
                  className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-700 text-amber-100 font-bold cursor-pointer"
                >
                  ⚙️ Tùy Chỉnh Bàn
                </button>
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="px-5 py-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950 font-western cursor-pointer"
                >
                  🔄 CHƠI LẠI NGAY
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function RulesEncyclopediaModal({ isOpen, onClose }) {
  const [tab, setTab] = useState('rules');
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3">
      <div className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-2xl border-2 border-amber-500 bg-gradient-to-b from-[#2b180c] to-[#160b05] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-amber-800/70">
          <h2 className="font-western text-xl text-amber-300">📖 CẨM NANG LUẬT CHƠI BANG!</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded bg-stone-800 hover:bg-stone-700 text-xs font-bold text-amber-100 cursor-pointer"
          >
            ✕ Đóng
          </button>
        </div>

        <div className="flex gap-1.5 px-5 pt-3 border-b border-amber-900/50 pb-2">
          {[
            { id: 'rules', label: 'Luật & Khoảng Cách' },
            { id: 'cards', label: '22 Loại Bài (80 lá)' },
            { id: 'chars', label: '16 Nhân Vật' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                tab === t.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-stone-900 text-amber-200 hover:bg-stone-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-sm text-amber-100/90 space-y-3">
          {tab === 'rules' && (
            <>
              <div className="p-3 rounded-xl bg-black/30 border border-amber-900/50">
                <h4 className="font-bold text-amber-300 mb-1">🎯 Điều Kiện Chiến Thắng</h4>
                <ul className="list-disc pl-5 space-y-1 text-xs">
                  <li><b>Sheriff & Deputy:</b> Tiêu diệt hết Outlaw và Renegade. (Nếu Sheriff bắn nhầm Deputy, Sheriff mất toàn bộ bài trên tay và trước mặt!).</li>
                  <li><b>Outlaw:</b> Hạ gục Sheriff! (Ai giết 1 Outlaw được rút ngay 3 lá thưởng).</li>
                  <li><b>Renegade:</b> Là người cuối cùng sống sót sau khi hạ Sheriff cuối cùng.</li>
                </ul>
              </div>
              <div className="p-3 rounded-xl bg-black/30 border border-amber-900/50">
                <h4 className="font-bold text-amber-300 mb-1">📏 Công Thức Khoảng Cách</h4>
                <p className="text-xs leading-relaxed">
                  Khoảng cách cơ bản là số bước ngắn nhất trên vòng tròn người chơi <b>còn sống</b>.
                  <br />
                  <code>Khoảng cách thực tế = max(1, Cơ bản + Mustang/Paul Regret - Scope/Rose Doolan)</code>
                  <br />
                  Bắn được <b>Bang!</b> khi <code>Tầm vũ khí (mặc định 1) &gt;= Khoảng cách thực tế</code>.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-black/30 border border-amber-900/50">
                <h4 className="font-bold text-amber-300 mb-1">🔄 Thứ Tự Một Lượt Chơi</h4>
                <ol className="list-decimal pl-5 space-y-1 text-xs">
                  <li><b>Đầu lượt:</b> Kiểm tra Dynamite (2–9♠ nổ 3 sát thương) trước, rồi kiểm tra Jail (♥ thoát tù).</li>
                  <li><b>Rút bài:</b> Rút 2 lá (hoặc theo kỹ năng nhân vật).</li>
                  <li><b>Chơi bài:</b> Đánh bài tùy thích (tối đa 1 Bang!/lượt trừ Volcanic hoặc Willy the Kid).</li>
                  <li><b>Bỏ bài:</b> Kết thúc lượt, bỏ bớt bài sao cho số bài trên tay ≤ máu hiện tại.</li>
                </ol>
              </div>
            </>
          )}

          {tab === 'cards' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.entries(CARD_META).map(([name, meta]) => (
                <div
                  key={name}
                  className="flex items-start gap-2.5 p-2.5 rounded-xl bg-black/30 border border-amber-900/50"
                >
                  <div className="p-1.5 rounded bg-[#f4e5c8] shrink-0">
                    <CardArtIcon cardName={name} className="w-7 h-7" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-amber-200">{name}</span>
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                          meta.type === 'blue'
                            ? 'bg-blue-900 text-sky-200'
                            : 'bg-amber-900 text-amber-200'
                        }`}
                      >
                        {meta.type === 'blue' ? 'Xanh' : 'Nâu'}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-100/80 mt-0.5 leading-snug">
                      {meta.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'chars' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CHARACTERS.map((ch) => (
                <div
                  key={ch.id}
                  className="p-3 rounded-xl bg-black/30 border border-amber-900/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-amber-300">{ch.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-900/70 text-amber-100 font-bold">
                      {ch.hp} Máu
                    </span>
                  </div>
                  <div className="text-[11px] text-amber-400/85 font-semibold">{ch.title}</div>
                  <p className="text-xs text-amber-100/85 mt-1">{ch.ability}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CharacterInspectModal({ character, onClose }) {
  if (!character) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm parchment-panel rounded-2xl border-2 border-amber-700 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-amber-900/30 pb-2">
          <div>
            <h3 className="font-western text-xl text-[#3b1c0a]">{character.name}</h3>
            <div className="text-xs font-bold text-amber-900">{character.title}</div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-amber-800 text-amber-100 text-xs font-bold">
            {character.hp} Máu gốc
          </span>
        </div>
        <p className="text-sm text-[#2c180a] mt-3 leading-relaxed">{character.ability}</p>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full py-2 rounded-xl bg-[#6b3410] hover:bg-[#824116] text-amber-100 text-xs font-bold cursor-pointer"
        >
          Đóng
        </button>
      </div>
    </div>
  );
}
