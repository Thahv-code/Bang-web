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
import { BulletIcon, PixelIcon, RoleEmblem } from './WesternIcons.jsx';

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

  const getCheckFor = (card) => {
    const useAsBang =
      isCalamity && calamityAsBang && card.name === CARD_NAMES.MISSED;
    if (isPlayPhase) {
      return canPlayCardInPlayPhase(view, humanPlayer.id, card, { asBang: useAsBang });
    }
    return { playable: false, reason: 'Chưa tới lượt chơi bài của bạn.' };
  };

  let statusIcon = 'hourglass';
  let statusText = '';
  let statusTone = 'is-neutral';

  if (view.phase === PHASES.GAME_OVER) {
    statusIcon = 'trophy';
    statusText = `Trận đấu kết thúc — Phe ${view.winner?.faction} chiến thắng!`;
    statusTone = 'is-amber';
  } else if (!humanPlayer.isAlive) {
    statusIcon = 'skull';
    statusText = 'Bạn đã bị loại khỏi bàn đấu. Đang theo dõi các tay súng còn lại...';
    statusTone = 'is-red';
  } else if (sidKetchumMode) {
    statusIcon = 'heal';
    statusText = `Sid Ketchum: Chọn đúng 2 lá bài trên tay để bỏ và hồi 1 máu (${multiSelectIds.length}/2 lá).`;
    statusTone = 'is-green';
  } else if (isDiscardPhase) {
    statusIcon = 'trash';
    statusText = `Kết thúc lượt: Máu hiện tại là ${humanPlayer.hp}, hãy chọn bỏ ${requiredDiscard} lá bài thừa (${multiSelectIds.length}/${requiredDiscard}).`;
    statusTone = 'is-red';
  } else if (selectedCard) {
    statusIcon = 'target';
    statusText = `Đã chọn [${selectedCard.name}] — Nhấn vào một người chơi được đánh dấu xanh trên bàn để bắn/sử dụng!`;
    statusTone = 'is-green';
  } else if (view.pending) {
    const responder = view.players.find((p) => p.id === view.pending.playerId);
    const mine = view.pending.playerId === humanPlayer.id;
    statusIcon = mine ? 'bolt' : 'hourglass';
    statusText = mine
      ? 'ĐẾN LƯỢT BẠN PHẢN HỒI! Xem hộp thoại hành động.'
      : `Đang chờ ${responder?.name || 'người chơi'} phản hồi...`;
    statusTone = mine ? 'is-red' : 'is-neutral';
  } else if (isPlayPhase) {
    statusIcon = 'cowboy';
    statusText = `Lượt của bạn! Đánh bài hoặc kích hoạt kỹ năng. (Bang! đã dùng: ${humanPlayer.bangsPlayedThisTurn}/${unlimitedBang ? '∞' : '1'})`;
    statusTone = 'is-amber';
  } else {
    statusIcon = 'hourglass';
    statusText = `Đang đến lượt của ${turnOwner?.name || '...'} (${turnOwner?.character?.name || ''})`;
  }

  const previewCheck = previewCard ? getCheckFor(previewCard) : null;
  const overlapPx =
    !mobile && humanPlayer.hand.length > 5
      ? -24
      : !mobile && humanPlayer.hand.length > 4
        ? -12
        : 0;

  const rootStyle = { height: '38dvh' };
  const controlBtnClass = `px-btn px-control-btn ${mobile ? 'is-mobile' : ''}`;

  return (
    <div className={`px-control-root ${mobile ? 'is-mobile' : ''}`} style={rootStyle}>
      {/* Mobile zoom preview (tap once to inspect, tap again / button to use) */}
      {mobile && previewCard && (
        <div
          data-mobile-preview
          className="px-preview-box"
          style={{ bottom: 'calc(38dvh + 4px)' }}
        >
          <div className="px-preview-head">
            <span className="px-preview-name">
              {previewCard.name} {previewCard.rank}
              {SUIT_SYMBOLS[previewCard.suit] || ''}
            </span>
            <span className="px-preview-type">
              {CARD_META[previewCard.name]?.viName || (previewCard.type === 'blue' ? 'Trang bị' : 'Hành động')}
            </span>
          </div>
          <div className="px-preview-desc">{CARD_META[previewCard.name]?.description}</div>
          <div className={`px-preview-hint ${previewCheck?.playable ? 'is-ok' : 'is-bad'}`}>
            {previewCheck?.playable
              ? 'Chạm lần nữa hoặc nhấn “Đánh bài” để sử dụng'
              : previewCheck?.reason || 'Không thể sử dụng lúc này'}
          </div>
        </div>
      )}

      <div className={`px-control-panel ${mobile ? 'is-mobile' : ''}`}>
        {/* Status Banner + Error Toast (desktop; mobile renders it in the middle band) */}
        {!hideStatusBanner && (
          <div className="px-status-row">
            <div className={`px-status-banner ${statusTone}`} title={statusText}>
              <PixelIcon name={statusIcon} className="px-icon-sm" />
              <span className="px-status-text">{statusText}</span>
            </div>
            {errorMsg && (
              <div className="px-error-chip" title={errorMsg}>
                <PixelIcon name="warning" className="px-icon-xs" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        )}

        <div className="px-control-cols">
          {/* Left: equipment cards + player summary */}
          <div className={`px-summary-panel ${mobile ? 'is-mobile' : ''}`}>
            <div className="px-summary-head">
              <div className="px-role-box">
                <RoleEmblem role={humanPlayer.role} className={mobile ? 'px-icon-sm' : 'px-icon-sm'} />
              </div>
              <div className="px-summary-info">
                <div className="px-summary-name">
                  {mobile
                    ? roleMeta?.viName || humanPlayer.role
                    : `${humanPlayer.name} • ${roleMeta?.viName || humanPlayer.role}`}
                </div>
                {!mobile && (
                  <div className="px-summary-goal" title={roleMeta?.goal}>
                    {roleMeta?.goal}
                  </div>
                )}
              </div>
              {!mobile && (
                <div className="px-summary-bullets">
                  {Array.from({ length: humanPlayer.maxHp }).map((_, i) => (
                    <BulletIcon key={i} filled={i < humanPlayer.hp} className="px-bullet-sm" />
                  ))}
                </div>
              )}
            </div>

            {!mobile && (
              <div className="px-summary-meta">
                <button
                  type="button"
                  onClick={() => onInspectCharacter?.(humanPlayer.character)}
                  className="px-char-link"
                  title={humanPlayer.character?.ability}
                >
                  <span className="px-char-link-name">{humanPlayer.character?.name}</span>
                  <span className="px-char-link-range"> · {weaponRange} tầm</span>
                </button>
                <span className="px-summary-hand">
                  {humanPlayer.hand.length}/{humanPlayer.hp} bài
                </span>
              </div>
            )}

            {/* Equipment cards */}
            <div
              className={`px-equip-zone ${mobile ? 'is-mobile' : ''}`}
              title="Bài trang bị trước mặt bạn"
            >
              {humanPlayer.equipment.length === 0 ? (
                <div className="px-empty-note">
                  {mobile ? 'Trống' : 'Chưa có bài trang bị'}
                </div>
              ) : (
                humanPlayer.equipment.map((eq) => <PlayingCard key={eq.id} card={eq} mini />)
              )}
            </div>
          </div>

          {/* Middle: hand cards */}
          <div
            className={`px-hand-zone ${
              mobile
                ? 'mobile-hand-scroll is-mobile'
                : 'is-desktop'
            }`}
          >
            {humanPlayer.hand.length === 0 ? (
              <div className="px-hand-empty">Không có lá bài nào trên tay.</div>
            ) : (
              humanPlayer.hand.map((card, index) => {
                const multiMode = sidKetchumMode || isDiscardPhase;
                if (multiMode) {
                  const isPicked = multiSelectIds.includes(card.id);
                  return (
                    <div
                      key={card.id}
                      className={mobile ? 'snap-center shrink-0' : 'px-hand-slot'}
                      style={{ zIndex: index }}
                    >
                      <PlayingCard
                        card={card}
                        size={mobile ? 'mobile' : 'hand'}
                        selected={isPicked}
                        playable={!isPicked}
                        badgeText={isPicked ? 'BỎ' : null}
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
                    className={mobile ? 'snap-center shrink-0' : 'px-hand-slot'}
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
          <div className={`px-action-col ${mobile ? 'is-mobile' : ''}`}>
            {mobile && previewCard && (
              <button
                type="button"
                disabled={!previewCheck?.playable}
                onClick={() => onUsePreview?.(previewCard, previewCheck)}
                className={`${controlBtnClass} px-btn-green`}
              >
                {previewCheck?.playable ? (
                  <>
                    <PixelIcon name="pistol" className="px-icon-sm" /> Đánh bài
                  </>
                ) : (
                  'Không hợp lệ'
                )}
              </button>
            )}

            {selectedCard && (
              <button
                type="button"
                onClick={onCancelSelection}
                className={`${controlBtnClass} px-btn-wood`}
              >
                <PixelIcon name="close" className="px-icon-xs" />
                {mobile ? 'Hủy chọn' : 'Hủy chọn bài'}
              </button>
            )}

            {isCalamity && isPlayPhase && (
              <button
                type="button"
                onClick={() => setCalamityAsBang((v) => !v)}
                className={`${controlBtnClass} ${calamityAsBang ? 'px-btn-amber' : 'px-btn-wood'}`}
              >
                <PixelIcon name={calamityAsBang ? 'check' : 'bolt'} className="px-icon-xs" />
                {calamityAsBang
                  ? mobile
                    ? 'Missed=Bang'
                    : 'Missed! như Bang!'
                  : mobile
                    ? 'Missed=Bang'
                    : 'Missed! như Bang!'}
              </button>
            )}

            {canUseSid && !sidKetchumMode && (
              <button
                type="button"
                onClick={() => {
                  onCancelSelection?.();
                  setSidKetchumMode(true);
                }}
                className={`${controlBtnClass} px-btn-green`}
              >
                <PixelIcon name="heal" className="px-icon-xs" />
                {mobile ? 'Bỏ 2 hồi 1' : 'Bỏ 2 lá hồi 1 máu'}
              </button>
            )}

            {sidKetchumMode && (
              <>
                <button
                  type="button"
                  disabled={multiSelectIds.length !== 2}
                  onClick={onConfirmSidKetchum}
                  className={`${controlBtnClass} px-btn-green`}
                >
                  <PixelIcon name="check" className="px-icon-xs" /> Hồi máu ({multiSelectIds.length}/2)
                </button>
                <button
                  type="button"
                  onClick={() => setSidKetchumMode(false)}
                  className={`${controlBtnClass} px-btn-wood`}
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
                className={`${controlBtnClass} px-btn-red`}
              >
                <PixelIcon name="trash" className="px-icon-xs" />
                {mobile
                  ? `Bỏ ${multiSelectIds.length}/${requiredDiscard}`
                  : `Bỏ ${multiSelectIds.length}/${requiredDiscard} & Kết thúc`}
              </button>
            )}

            {isPlayPhase && (
              <button
                type="button"
                onClick={onEndTurn}
                className={`${controlBtnClass} px-btn-orange`}
              >
                {humanPlayer.hand.length > humanPlayer.hp
                  ? mobile
                    ? `Kết thúc (bỏ ${humanPlayer.hand.length - humanPlayer.hp})`
                    : `Kết thúc (Bỏ ${humanPlayer.hand.length - humanPlayer.hp} lá)`
                  : mobile
                    ? 'Kết thúc lượt'
                    : 'Kết thúc lượt'}
                {!mobile && <PixelIcon name="arrowRight" className="px-icon-xs" />}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
