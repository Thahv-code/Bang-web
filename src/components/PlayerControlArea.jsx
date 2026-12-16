import React from 'react';
import { CARD_NAMES, PHASES, ROLE_META } from '../engine/constants.js';
import { canPlayCardInPlayPhase, getWeaponRange, hasUnlimitedBang } from '../engine/distance.js';
import { PlayingCard } from './PlayingCard.jsx';
import { BulletIcon, RoleEmblem } from './WesternIcons.jsx';

export function PlayerControlArea({
  view,
  humanPlayer,
  selectedCard,
  calamityAsBang,
  setCalamityAsBang,
  sidKetchumMode,
  setSidKetchumMode,
  multiSelectIds,
  onToggleMultiSelect,
  onCardClick,
  onHoverCard,
  onEndTurn,
  onConfirmDiscard,
  onConfirmSidKetchum,
  onCancelSelection,
  onInspectCharacter,
  errorMsg,
}) {
  if (!humanPlayer) return null;

  const isMyTurn = view.currentTurnPlayerId === humanPlayer.id;
  const isPlayPhase = isMyTurn && view.phase === PHASES.PLAY && !view.pending;
  const isDiscardPhase = isMyTurn && view.phase === PHASES.DISCARD && !view.pending;
  const requiredDiscard = isDiscardPhase ? Math.max(0, humanPlayer.hand.length - humanPlayer.hp) : 0;

  const isCalamity = humanPlayer.character?.id === 'calamity_janet';
  const isSid = humanPlayer.character?.id === 'sid_ketchum';
  const canUseSid =
    isPlayPhase &&
    isSid &&
    humanPlayer.hp < humanPlayer.maxHp &&
    humanPlayer.hand.length >= 2;

  const roleMeta = humanPlayer.role ? ROLE_META[humanPlayer.role] : null;
  const weaponRange = getWeaponRange(humanPlayer);
  const unlimitedBang = hasUnlimitedBang(humanPlayer);
  const turnOwner = view.players.find((p) => p.id === view.currentTurnPlayerId);

  let statusText = '';
  let statusTone = 'bg-stone-900/90 border-amber-800/70 text-amber-100';

  if (view.phase === PHASES.GAME_OVER) {
    statusText = `🏆 Trận đấu kết thúc — Phe ${view.winner?.faction} chiến thắng!`;
    statusTone = 'bg-amber-950/90 border-amber-400 text-amber-100';
  } else if (!humanPlayer.isAlive) {
    statusText = '💀 Bạn đã bị loại khỏi bàn đấu. Đang theo dõi các tay súng còn lại...';
    statusTone = 'bg-red-950/85 border-red-700/70 text-red-200';
  } else if (sidKetchumMode) {
    statusText = `💊 Sid Ketchum: Chọn đúng 2 lá bài trên tay để bỏ và hồi 1 máu (${multiSelectIds.length}/2 lá).`;
    statusTone = 'bg-emerald-950/90 border-emerald-500 text-emerald-100';
  } else if (isDiscardPhase) {
    statusText = `🗑️ Kết thúc lượt: Máu hiện tại là ${humanPlayer.hp}, hãy chọn bỏ ${requiredDiscard} lá bài thừa (${multiSelectIds.length}/${requiredDiscard}).`;
    statusTone = 'bg-rose-950/90 border-rose-500 text-rose-100';
  } else if (selectedCard) {
    statusText = `🎯 Đã chọn [${selectedCard.name}] — Nhấn vào một người chơi được đánh dấu xanh trên bàn để bắn/sử dụng!`;
    statusTone = 'bg-emerald-950/90 border-emerald-400 text-emerald-100';
  } else if (view.pending) {
    const responder = view.players.find((p) => p.id === view.pending.playerId);
    statusText =
      view.pending.playerId === humanPlayer.id
        ? '⚡ ĐẾN LƯỢT BẠN PHẢN HỒI! Xem hộp thoại hành động.'
        : `⏳ Đang chờ ${responder?.name || 'người chơi'} phản hồi...`;
    statusTone =
      view.pending.playerId === humanPlayer.id
        ? 'bg-rose-950/95 border-rose-400 text-rose-100'
        : 'bg-stone-900/90 border-amber-700/60 text-amber-200';
  } else if (isPlayPhase) {
    statusText = `🤠 Lượt của bạn! Đánh bài hoặc kích hoạt kỹ năng. (Bang! đã dùng: ${humanPlayer.bangsPlayedThisTurn}/${unlimitedBang ? '∞' : '1'})`;
    statusTone = 'bg-amber-950/90 border-amber-500 text-amber-100';
  } else {
    statusText = `⏳ Đang đến lượt của ${turnOwner?.name || '...'} (${turnOwner?.character?.name || ''})`;
  }

  return (
    <div className="w-full max-w-[1340px] mx-auto px-2 sm:px-4 pb-3 pt-1">
      <div className="rounded-2xl border-2 border-amber-800/80 bg-gradient-to-b from-[#2a170c]/95 to-[#140a05]/98 shadow-[0_-8px_35px_rgba(0,0,0,0.75)] p-3">
        {/* Status Banner + Error Toast */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className={`flex-1 min-w-[260px] px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold ${statusTone}`}>
            {statusText}
          </div>
          {errorMsg && (
            <div className="px-3 py-1.5 rounded-lg bg-red-900/90 border border-red-400 text-red-100 text-xs font-semibold">
              ⚠️ {errorMsg}
            </div>
          )}
        </div>

        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          {/* Left: Player Summary & Active Skills */}
          <div className="lg:w-[310px] shrink-0 rounded-xl bg-[#1d1008]/90 border border-amber-800/60 p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="p-1.5 rounded-lg bg-amber-950 border border-amber-600/60">
                  <RoleEmblem role={humanPlayer.role} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-amber-100 truncate">
                    {humanPlayer.name} •{' '}
                    <span className="text-amber-300">{roleMeta?.viName || humanPlayer.role}</span>
                  </div>
                  <div className="text-[10.5px] text-amber-200/75 truncate">
                    Mục tiêu: {roleMeta?.goal}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs border-t border-amber-900/40 pt-1.5">
              <button
                type="button"
                onClick={() => onInspectCharacter?.(humanPlayer.character)}
                className="text-left hover:text-amber-200 transition-colors"
                title={humanPlayer.character?.ability}
              >
                <span className="font-display font-bold text-amber-300">
                  {humanPlayer.character?.name}
                </span>{' '}
                <span className="text-[10px] text-amber-200/70 underline">(Xem kỹ năng)</span>
              </button>
              <div className="flex items-center gap-0.5">
                {Array.from({ length: humanPlayer.maxHp }).map((_, i) => (
                  <BulletIcon key={i} filled={i < humanPlayer.hp} className="w-3 h-3.5" />
                ))}
              </div>
            </div>

            <div className="text-[11px] text-amber-100/80 leading-snug bg-black/25 rounded p-1.5 border border-amber-900/30">
              {humanPlayer.character?.ability}
            </div>

            {/* Active Skill Controls */}
            <div className="flex flex-wrap gap-1.5">
              {isCalamity && isPlayPhase && (
                <button
                  type="button"
                  onClick={() => setCalamityAsBang((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                    calamityAsBang
                      ? 'bg-amber-600 border-amber-300 text-stone-950 shadow'
                      : 'bg-stone-800 border-amber-700/60 text-amber-200 hover:bg-stone-700'
                  }`}
                >
                  {calamityAsBang ? '✓ Đang dùng Missed! như Bang!' : '⚡ Dùng Missed! như Bang!'}
                </button>
              )}

              {canUseSid && !sidKetchumMode && (
                <button
                  type="button"
                  onClick={() => {
                    onCancelSelection?.();
                    setSidKetchumMode(true);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-800 hover:bg-emerald-700 border border-emerald-400 text-emerald-50 transition-all cursor-pointer"
                >
                  💊 Kỹ năng: Bỏ 2 lá hồi 1 máu
                </button>
              )}

              {sidKetchumMode && (
                <>
                  <button
                    type="button"
                    disabled={multiSelectIds.length !== 2}
                    onClick={onConfirmSidKetchum}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 disabled:opacity-45 hover:bg-emerald-500 text-stone-950 cursor-pointer"
                  >
                    ✓ Xác nhận hồi máu ({multiSelectIds.length}/2)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidKetchumMode(false)}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold bg-stone-800 border border-stone-600 text-stone-200 cursor-pointer"
                  >
                    Hủy
                  </button>
                </>
              )}

              <div className="ml-auto text-[10.5px] text-amber-300/85 self-center font-semibold">
                Tầm bắn: {weaponRange} • Bài trên tay: {humanPlayer.hand.length}/{humanPlayer.hp}
              </div>
            </div>
          </div>

          {/* Middle: Hand Cards */}
          <div className="flex-1 min-w-0 flex items-center gap-2 sm:gap-2.5 overflow-x-auto pt-5 pb-3 px-3">
            {humanPlayer.hand.length === 0 ? (
              <div className="w-full text-center text-sm text-amber-200/50 italic py-6">
                Không có lá bài nào trên tay.
              </div>
            ) : (
              humanPlayer.hand.map((card) => {
                if (sidKetchumMode || isDiscardPhase) {
                  const isPicked = multiSelectIds.includes(card.id);
                  return (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      selected={isPicked}
                      playable={!isPicked}
                      badgeText={isPicked ? '✓ Bỏ' : null}
                      onClick={() => onToggleMultiSelect(card.id)}
                      onMouseEnter={onHoverCard}
                      onMouseLeave={() => onHoverCard(null)}
                    />
                  );
                }

                const useAsBang =
                  isCalamity && calamityAsBang && card.name === CARD_NAMES.MISSED;
                const check = isPlayPhase
                  ? canPlayCardInPlayPhase(view, humanPlayer.id, card, { asBang: useAsBang })
                  : { playable: false, reason: 'Chưa tới lượt chơi bài của bạn.' };

                const isSelected = selectedCard?.id === card.id;
                return (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    playable={check.playable}
                    selected={isSelected}
                    disabled={!check.playable}
                    disabledReason={check.reason}
                    badgeText={useAsBang ? 'Như Bang!' : null}
                    onClick={() => onCardClick(card, check)}
                    onMouseEnter={() => onHoverCard(card, check)}
                    onMouseLeave={() => onHoverCard(null)}
                  />
                );
              })
            )}
          </div>

          {/* Right: Action Buttons (End Turn / Confirm Discard / Cancel Target) */}
          <div className="lg:w-[155px] shrink-0 flex flex-row lg:flex-col gap-2 justify-end">
            {selectedCard && (
              <button
                type="button"
                onClick={onCancelSelection}
                className="px-3 py-2.5 rounded-xl font-display font-bold text-xs bg-stone-800 hover:bg-stone-700 border border-amber-600/60 text-amber-100 cursor-pointer"
              >
                ✕ Hủy chọn bài
              </button>
            )}

            {isDiscardPhase && (
              <button
                type="button"
                disabled={multiSelectIds.length !== requiredDiscard}
                onClick={onConfirmDiscard}
                className="px-3 py-3 rounded-xl font-display font-bold text-xs bg-gradient-to-b from-rose-600 to-rose-800 hover:from-rose-500 hover:to-rose-700 disabled:opacity-45 border border-rose-300/70 text-white shadow-lg cursor-pointer"
              >
                🗑️ Bỏ {multiSelectIds.length}/{requiredDiscard} lá & End turn
              </button>
            )}

            {isPlayPhase && (
              <button
                type="button"
                onClick={onEndTurn}
                className="px-4 py-3 rounded-xl font-display font-bold text-xs sm:text-sm bg-gradient-to-b from-amber-600 to-amber-800 hover:from-amber-500 hover:to-amber-700 border border-amber-300/70 text-stone-950 shadow-lg transition-all cursor-pointer"
              >
                {humanPlayer.hand.length > humanPlayer.hp
                  ? `End turn (Bỏ ${humanPlayer.hand.length - humanPlayer.hp} lá)`
                  : 'Kết thúc lượt ➔'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
