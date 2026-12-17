import React from 'react';
import {
  CARD_META,
  CARD_NAMES,
  PHASES,
  ROLE_META,
  SUIT_SYMBOLS,
} from '../engine/constants.js';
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
  mobile = false,
  previewCard = null,
  onMobileCardTap,
  onUsePreview,
  hideStatusBanner = false,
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
  const equipment = humanPlayer.equipment || [];

  const getCheckFor = (card) => {
    const useAsBang =
      isCalamity && calamityAsBang && card.name === CARD_NAMES.MISSED;
    if (isPlayPhase) {
      return canPlayCardInPlayPhase(view, humanPlayer.id, card, { asBang: useAsBang });
    }
    return { playable: false, reason: 'Chưa tới lượt chơi bài của bạn.' };
  };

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

  const previewCheck = previewCard ? getCheckFor(previewCard) : null;
  const overlapPx =
    !mobile && humanPlayer.hand.length > 5
      ? -26
      : !mobile && humanPlayer.hand.length > 4
        ? -12
        : 0;

  const rootStyle = mobile ? { height: '40dvh' } : { height: '38dvh' };
  const panelPadding = mobile ? 'p-1.5 gap-1' : 'p-2 gap-1.5';
  const statusTextSize = mobile
    ? 'text-[clamp(10px,3vh,13px)]'
    : 'text-[clamp(10px,1.65vh,12.5px)]';
  const buttonBase = mobile
    ? 'min-h-[44px] px-2 py-1.5 rounded-xl text-[clamp(10.5px,3vh,13.5px)] leading-tight font-bold cursor-pointer shrink-0'
    : 'min-h-[40px] px-2.5 py-1.5 rounded-lg text-[clamp(10px,1.65vh,12px)] font-bold cursor-pointer shrink-0';

  return (
    <div
      className="relative w-full max-w-[1500px] mx-auto px-1.5 sm:px-2 pb-1.5 pt-0 shrink-0 z-20"
      style={rootStyle}
    >
      {/* Mobile zoom preview (tap once to inspect, tap again / button to use) */}
      {mobile && previewCard && (
        <div
          data-mobile-preview
          className="pointer-events-none fixed left-1/2 -translate-x-1/2 z-[55] w-[min(370px,62vw)] rounded-xl border-2 border-amber-400 bg-[#1a0e06]/97 px-2.5 py-1.5 shadow-[0_12px_44px_rgba(0,0,0,0.8)]"
          style={{ bottom: 'calc(40dvh + 4px)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-amber-200 text-[clamp(11px,3.4vh,14px)] truncate">
              {previewCard.name} {previewCard.rank}
              {SUIT_SYMBOLS[previewCard.suit] || ''}
            </span>
            <span className="text-[clamp(9px,2.6vh,11px)] text-amber-300/80 shrink-0">
              {CARD_META[previewCard.name]?.viName || (previewCard.type === 'blue' ? 'Trang bị' : 'Hành động')}
            </span>
          </div>
          <div className="text-[clamp(9.5px,2.9vh,12px)] text-amber-100/90 leading-snug">
            {CARD_META[previewCard.name]?.description}
          </div>
          <div
            className={`mt-0.5 text-[clamp(9px,2.7vh,11px)] font-semibold leading-snug ${
              previewCheck?.playable ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {previewCheck?.playable
              ? 'Chạm lần nữa hoặc nhấn “Đánh bài” để sử dụng'
              : previewCheck?.reason || 'Không thể sử dụng lúc này'}
          </div>
        </div>
      )}

      <div
        className={`h-full min-h-0 rounded-xl border-2 border-amber-800/80 bg-gradient-to-b from-[#2a170c]/97 to-[#140a05]/99 shadow-[0_-8px_30px_rgba(0,0,0,0.7)] flex flex-col ${panelPadding}`}
      >
        {/* Status Banner + Error Toast (desktop; mobile renders it in the middle band) */}
        {!hideStatusBanner && (
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            <div
              className={`flex-1 min-w-0 px-2 py-1 rounded-md border font-semibold leading-tight line-clamp-1 ${statusTextSize} ${statusTone}`}
              title={statusText}
            >
              {statusText}
            </div>
            {errorMsg && (
              <div className="px-2 py-1 rounded-md bg-red-900/90 border border-red-400 text-red-100 text-[10px] font-semibold shrink-0 max-w-[46%] truncate">
                ⚠️ {errorMsg}
              </div>
            )}
          </div>
        )}

        <div className="flex-1 min-h-0 flex items-stretch gap-1.5 sm:gap-2">
          {/* Left: equipment cards (blue border) + player summary */}
          <div
            className={`shrink-0 rounded-lg bg-[#1d1008]/90 border border-amber-800/60 flex flex-col gap-1 min-h-0 ${
              mobile ? 'w-[72px] p-1' : 'w-[clamp(170px,15vw,220px)] p-1.5'
            }`}
          >
            <div className="flex items-center gap-1 min-w-0">
              <div className={`rounded-md bg-amber-950 border border-amber-600/60 ${mobile ? 'p-0.5' : 'p-1'}`}>
                <RoleEmblem role={humanPlayer.role} className={mobile ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              </div>
              <div className="min-w-0 flex-1">
                <div className={`font-bold text-amber-100 truncate ${mobile ? 'text-[9px]' : 'text-[10.5px]'}`}>
                  {mobile ? roleMeta?.viName || humanPlayer.role : `${humanPlayer.name} • ${roleMeta?.viName || humanPlayer.role}`}
                </div>
                {!mobile && (
                  <div className="text-[9px] text-amber-200/70 truncate" title={roleMeta?.goal}>
                    {roleMeta?.goal}
                  </div>
                )}
              </div>
              {!mobile && (
                <div className="flex items-center gap-0.5 shrink-0">
                  {Array.from({ length: humanPlayer.maxHp }).map((_, i) => (
                    <BulletIcon key={i} filled={i < humanPlayer.hp} className="w-2.5 h-3" />
                  ))}
                </div>
              )}
            </div>

            {!mobile && (
              <div className="flex items-center justify-between text-[9px] border-t border-amber-900/40 pt-1">
                <button
                  type="button"
                  onClick={() => onInspectCharacter?.(humanPlayer.character)}
                  className="text-left hover:text-amber-200 truncate min-w-0 cursor-pointer"
                  title={humanPlayer.character?.ability}
                >
                  <span className="font-display font-bold text-amber-300">
                    {humanPlayer.character?.name}
                  </span>
                  <span className="text-amber-200/60"> · {weaponRange} tầm</span>
                </button>
                <span className="text-amber-200/75 shrink-0">
                  {humanPlayer.hand.length}/{humanPlayer.hp} bài
                </span>
              </div>
            )}

            {/* Equipment cards (blue border) */}
            <div
              className={`flex-1 min-h-0 ${
                mobile
                  ? 'flex flex-col items-center gap-1 overflow-y-auto overflow-x-hidden no-scrollbar'
                  : 'flex flex-wrap content-start items-start gap-1 overflow-y-auto overflow-x-hidden'
              }`}
              title="Bài trang bị trước mặt bạn (viền xanh)"
            >
              {equipment.length === 0 ? (
                <div className="w-full text-center text-[8.5px] text-amber-200/45 leading-tight py-1">
                  {mobile ? 'Trống' : 'Chưa có bài trang bị'}
                </div>
              ) : (
                equipment.map((eq) => <PlayingCard key={eq.id} card={eq} mini />)
              )}
            </div>
          </div>

          {/* Middle: hand cards */}
          <div
            className={`flex-1 min-w-0 flex items-end min-h-0 ${
              mobile
                ? 'mobile-hand-scroll overflow-x-auto overflow-y-hidden gap-1.5 px-1 pt-3 pb-0.5'
                : 'overflow-x-auto overflow-y-hidden gap-0 px-2 pt-4 pb-0.5'
            }`}
          >
            {humanPlayer.hand.length === 0 ? (
              <div className="w-full text-center text-xs text-amber-200/50 italic py-4">
                Không có lá bài nào trên tay.
              </div>
            ) : (
              humanPlayer.hand.map((card, index) => {
                const multiMode = sidKetchumMode || isDiscardPhase;
                if (multiMode) {
                  const isPicked = multiSelectIds.includes(card.id);
                  return (
                    <div
                      key={card.id}
                      className={mobile ? 'snap-center shrink-0' : 'relative shrink-0 hover:z-30'}
                      style={{ zIndex: index }}
                    >
                      <PlayingCard
                        card={card}
                        size={mobile ? 'mobile' : 'hand'}
                        selected={isPicked}
                        playable={!isPicked}
                        badgeText={isPicked ? '✓ Bỏ' : null}
                        onClick={() => onToggleMultiSelect(card.id)}
                        onMouseEnter={onHoverCard}
                        onMouseLeave={() => onHoverCard(null)}
                      />
                    </div>
                  );
                }

                const check = getCheckFor(card);
                const isSelected = selectedCard?.id === card.id;
                const isPreviewed = previewCard?.id === card.id;

                return (
                  <div
                    key={card.id}
                    className={mobile ? 'snap-center shrink-0' : 'relative shrink-0 hover:z-30'}
                    style={{
                      zIndex: isSelected || isPreviewed ? 40 : index,
                      marginLeft: index === 0 ? 0 : overlapPx,
                    }}
                  >
                    <PlayingCard
                      card={card}
                      size={mobile ? 'mobile' : 'hand'}
                      playable={check.playable}
                      selected={isSelected || (mobile && isPreviewed)}
                      disabled={mobile ? false : !check.playable}
                      disabledReason={check.reason}
                      badgeText={
                        isCalamity && calamityAsBang && card.name === CARD_NAMES.MISSED
                          ? 'Như Bang!'
                          : !check.playable && mobile && isPreviewed
                            ? 'Không dùng được'
                            : null
                      }
                      onClick={() => {
                        if (mobile) {
                          (onMobileCardTap || onCardClick)?.(card, check);
                        } else {
                          onCardClick(card, check);
                        }
                      }}
                      onMouseEnter={() => onHoverCard(card, check)}
                      onMouseLeave={() => onHoverCard(null)}
                    />
                  </div>
                );
              })
            )}
          </div>

          {/* Right: action buttons */}
          <div
            className={`shrink-0 flex flex-col justify-end overflow-y-auto no-scrollbar ${
              mobile ? 'w-[104px] gap-1' : 'w-[clamp(118px,9.5vw,150px)] gap-1.5'
            }`}
          >
            {mobile && previewCard && (
              <button
                type="button"
                disabled={!previewCheck?.playable}
                onClick={() => onUsePreview?.(previewCard, previewCheck)}
                className={`${buttonBase} bg-gradient-to-b from-emerald-500 to-emerald-700 border border-emerald-200/80 text-stone-950 shadow-lg disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                {previewCheck?.playable ? '▶ Đánh bài' : 'Không hợp lệ'}
              </button>
            )}

            {selectedCard && (
              <button
                type="button"
                onClick={onCancelSelection}
                className={`${buttonBase} bg-stone-800 hover:bg-stone-700 border border-amber-600/60 text-amber-100`}
              >
                {mobile ? '✕ Hủy chọn' : '✕ Hủy chọn bài'}
              </button>
            )}

            {isCalamity && isPlayPhase && (
              <button
                type="button"
                onClick={() => setCalamityAsBang((v) => !v)}
                className={`${buttonBase} border transition-all ${
                  calamityAsBang
                    ? 'bg-amber-600 border-amber-300 text-stone-950 shadow'
                    : 'bg-stone-800 border-amber-700/60 text-amber-200 hover:bg-stone-700'
                }`}
              >
                {calamityAsBang
                  ? mobile ? '✓ Missed=Bang' : '✓ Missed! như Bang!'
                  : mobile ? '⚡ Missed=Bang' : '⚡ Missed! như Bang!'}
              </button>
            )}

            {canUseSid && !sidKetchumMode && (
              <button
                type="button"
                onClick={() => {
                  onCancelSelection?.();
                  setSidKetchumMode(true);
                }}
                className={`${buttonBase} bg-emerald-800 hover:bg-emerald-700 border border-emerald-400 text-emerald-50 transition-all`}
              >
                {mobile ? '💊 Bỏ 2 hồi 1' : '💊 Bỏ 2 lá hồi 1 máu'}
              </button>
            )}

            {sidKetchumMode && (
              <>
                <button
                  type="button"
                  disabled={multiSelectIds.length !== 2}
                  onClick={onConfirmSidKetchum}
                  className={`${buttonBase} bg-emerald-600 disabled:opacity-45 hover:bg-emerald-500 text-stone-950`}
                >
                  ✓ Hồi máu ({multiSelectIds.length}/2)
                </button>
                <button
                  type="button"
                  onClick={() => setSidKetchumMode(false)}
                  className={`${buttonBase} bg-stone-800 border border-stone-600 text-stone-200`}
                >
                  Hủy
                </button>
              </>
            )}

            {isDiscardPhase && (
              <button
                type="button"
                disabled={multiSelectIds.length !== requiredDiscard}
                onClick={onConfirmDiscard}
                className={`${buttonBase} bg-gradient-to-b from-rose-600 to-rose-800 hover:from-rose-500 hover:to-rose-700 disabled:opacity-45 border border-rose-300/70 text-white shadow-lg`}
              >
                🗑️ {mobile ? `Bỏ ${multiSelectIds.length}/${requiredDiscard}` : `Bỏ ${multiSelectIds.length}/${requiredDiscard} & Kết thúc`}
              </button>
            )}

            {isPlayPhase && (
              <button
                type="button"
                onClick={onEndTurn}
                className={`${buttonBase} bg-gradient-to-b from-amber-600 to-amber-800 hover:from-amber-500 hover:to-amber-700 border border-amber-300/70 text-stone-950 shadow-lg transition-all`}
              >
                {humanPlayer.hand.length > humanPlayer.hp
                  ? mobile
                    ? `Kết thúc (bỏ ${humanPlayer.hand.length - humanPlayer.hp})`
                    : `Kết thúc (Bỏ ${humanPlayer.hand.length - humanPlayer.hp} lá)`
                  : mobile
                    ? 'Kết thúc lượt'
                    : 'Kết thúc lượt ➔'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
