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
import { CardArtIcon, PixelIcon, RoleEmblem } from './WesternIcons.jsx';

function ModalTitle({ icon, children, center = false }) {
  return (
    <h2 className={`px-modal-title ${center ? 'is-center' : ''}`}>
      {icon && <PixelIcon name={icon} className="px-icon-lg" />}
      <span>{children}</span>
    </h2>
  );
}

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

  const charModes = [
    { id: 'DRAFT_2', label: 'Chia 2 chọn 1 (Chuẩn)', icon: 'cards' },
    { id: 'RANDOM', label: 'Ngẫu nhiên nhanh', icon: 'dice' },
    { id: 'CUSTOM', label: 'Tự chọn nhân vật', icon: 'cowboy' },
  ];

  return (
    <div className="px-modal-overlay is-scroll">
      <form onSubmit={handleSubmit} className="px-modal px-modal--setup">
        <div className="px-modal-head">
          <div>
            <ModalTitle icon="cowboy">BANG! - SET UP THE BOARD</ModalTitle>
            <p className="px-modal-sub">
              Đấu súng sinh tồn Viễn Tây • 80 Lá Bài • 16 Nhân Vật • AI Thông Minh
            </p>
          </div>
          {canCancel && (
            <button
              type="button"
              onClick={onClose}
              className="px-btn px-btn-wood px-btn-sm"
            >
              <PixelIcon name="close" className="px-icon-xs" /> ĐÓNG
            </button>
          )}
        </div>

        <div className="px-form-grid">
          {/* Player Name */}
          <div>
            <label className="px-label">Tên Cao Bồi Của Bạn</label>
            <input
              type="text"
              maxLength={22}
              value={humanName}
              onChange={(e) => setHumanName(e.target.value)}
              className="px-input"
            />
          </div>

          {/* Player Count */}
          <div>
            <label className="px-label">Số Người Chơi (4–7 người)</label>
            <div className="px-choice-grid is-4">
              {[4, 5, 6, 7].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPlayerCount(n)}
                  className={`px-choice-btn ${playerCount === n ? 'is-active' : ''}`}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="px-form-hint">
              Phân bổ: {counts[ROLES.SHERIFF]} Sheriff • {counts[ROLES.OUTLAW]} Outlaw
              {counts[ROLES.DEPUTY] ? ` • ${counts[ROLES.DEPUTY]} Deputy` : ''} •{' '}
              {counts[ROLES.RENEGADE]} Renegade
            </div>
          </div>

          {/* Preferred Role */}
          <div>
            <label className="px-label">Vai Trò Của Bạn</label>
            <select
              value={preferredRole}
              onChange={(e) => setPreferredRole(e.target.value)}
              className="px-input px-select"
            >
              <option value="RANDOM">Ngẫu nhiên (Đúng luật chuẩn)</option>
              <option value={ROLES.SHERIFF}>Cảnh sát trưởng (Sheriff)</option>
              {playerCount >= 5 && (
                <option value={ROLES.DEPUTY}>Phó cảnh sát (Deputy)</option>
              )}
              <option value={ROLES.OUTLAW}>Kẻ ngoài vòng pháp luật (Outlaw)</option>
              <option value={ROLES.RENEGADE}>Kẻ phản bội (Renegade)</option>
            </select>
          </div>

          {/* AI Speed */}
          <div>
            <label className="px-label">Tốc Độ AI Bots</label>
            <div className="px-choice-grid is-3">
              {[
                { label: 'Chậm', ms: 1050 },
                { label: 'Vừa', ms: 650 },
                { label: 'Nhanh', ms: 300 },
              ].map((opt) => (
                <button
                  key={opt.ms}
                  type="button"
                  onClick={() => setBotDelayMs(opt.ms)}
                  className={`px-choice-btn ${botDelayMs === opt.ms ? 'is-active' : ''}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Character Selection Mode */}
        <div className="px-form-section">
          <label className="px-label">Chọn Nhân Vật</label>
          <div className="px-choice-grid is-3">
            {charModes.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setCharMode(m.id)}
                className={`px-choice-btn px-choice-btn-icon ${charMode === m.id ? 'is-active' : ''}`}
              >
                <PixelIcon name={m.icon} className="px-icon-sm" />
                <span>{m.label}</span>
              </button>
            ))}
          </div>

          {charMode === 'CUSTOM' && (
            <div className="px-char-grid">
              {CHARACTERS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setCustomCharId(ch.id)}
                  title={ch.ability}
                  className={`px-char-btn ${customCharId === ch.id ? 'is-active' : ''}`}
                >
                  <div className="px-char-name">{ch.name}</div>
                  <div className="px-char-hp">{ch.hp} máu</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-modal-footer is-between">
          <div className="px-modal-hint">
            <PixelIcon name="plug" className="px-icon-sm" />
            Chế độ Offline • AI thông minh • Không cần kết nối mạng
          </div>
          <button type="submit" className="px-btn px-modal-start-btn">
            <PixelIcon name="pistol" className="px-icon-md" /> START
          </button>
        </div>
      </form>
    </div>
  );
}

export function CharacterDraftModal({ candidates, onSelect }) {
  if (!candidates || candidates.length === 0) return null;
  return (
    <div className="px-modal-overlay">
      <div className="px-modal px-modal--xl">
        <ModalTitle icon="cowboy" center>
          CHỌN NHÂN VẬT RA TRẬN
        </ModalTitle>
        <p className="px-modal-sub is-center px-modal-sub-gap">
          Theo luật chuẩn BANG!, bạn được chia 2 nhân vật — hãy chọn 1 người đồng hành!
        </p>
        <div className="px-draft-grid">
          {candidates.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => onSelect(ch.id)}
              className="px-pick-card"
            >
              <div>
                <div className="px-pick-card-head">
                  <span className="px-pick-name">{ch.name}</span>
                  <span className="px-hp-badge">{ch.hp} Máu</span>
                </div>
                <div className="px-pick-title">{ch.title}</div>
                <p className="px-pick-desc">{ch.ability}</p>
              </div>
              <div className="px-pick-cta">
                Chọn {ch.name} <PixelIcon name="arrowRight" className="px-icon-sm" />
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
    let titleIcon = 'pistol';
    let titleText = '';
    let desc = '';
    if (pending.type === PENDING_TYPES.DEFEND_BANG) {
      titleIcon = 'pistol';
      titleText = 'YOU ARE BEING SHOT!';
      desc = `${attackerName} bắn [Bang!] vào bạn! Cần thêm ${pending.neededMissed} lá Missed! để né đòn.`;
    } else if (pending.type === PENDING_TYPES.DEFEND_GATLING) {
      titleIcon = 'fire';
      titleText = 'GATLING GUN!';
      desc = `${attackerName} xả súng máy Gatling! Đánh 1 lá Missed! để né hoặc nhận 1 sát thương.`;
    } else if (pending.type === PENDING_TYPES.DEFEND_INDIANS) {
      titleIcon = 'bow';
      titleText = 'THỔ DÂN TẬP KÍCH!';
      desc = `${attackerName} kích hoạt Indians! Hãy đánh 1 lá Bang! để chống trả hoặc mất 1 máu.`;
    } else {
      titleIcon = 'swords';
      titleText = 'QUYẾT ĐẤU (DUEL)!';
      desc = `Đến lượt bạn đáp trả ${attackerName} trong trận Duel! Đánh 1 lá Bang! để phản công hoặc nhận 1 sát thương.`;
    }

    return (
      <div className="px-modal-overlay">
        <div className="px-modal px-modal--lg px-modal--danger pending-modal-panel">
          <ModalTitle icon={titleIcon} center>
            {titleText}
          </ModalTitle>
          <p className="px-modal-desc">{desc}</p>

          {validCards.length > 0 ? (
            <div className="px-card-section">
              <div className="px-card-section-label">Chọn lá bài trên tay để phản ứng:</div>
              <div className="px-modal-cards pending-modal-cards">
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
            <div className="px-inset-note is-danger">
              Bạn không có lá {isBangOrGatling ? 'Missed!' : 'Bang!'} phù hợp trên tay.
            </div>
          )}

          <div className="px-modal-center">
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: ACTION_TYPES.RESPOND_DEFENSE,
                  playerId: humanPlayer.id,
                  payload: { cardId: null },
                })
              }
              className="px-btn px-btn-red"
            >
              <PixelIcon name="burst" className="px-icon-sm" />
              Chấp nhận nhận 1 sát thương ({Math.max(0, humanPlayer.hp - 1)}/{humanPlayer.maxHp} máu)
            </button>
          </div>
        </div>
      </div>
    );
  }

  // General Store Pick
  if (pending.type === PENDING_TYPES.GENERAL_STORE_PICK) {
    return (
      <div className="px-modal-overlay">
        <div className="px-modal px-modal--xl pending-modal-panel">
          <ModalTitle icon="store" center>
            GENERAL STORE
          </ModalTitle>
          <p className="px-modal-desc">
            Chọn lấy 1 lá bài từ quầy hàng đưa lên tay bạn:
          </p>
          <div className="px-modal-cards pending-modal-cards">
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
      <div className="px-modal-overlay">
        <div className="px-modal px-modal--lg pending-modal-panel">
          <ModalTitle icon="compass" center>
            KỸ NĂNG KIT CARLSON
          </ModalTitle>
          <p className="px-modal-desc">
            Xem 3 lá trên cùng chồng bài. Chọn <b>2 lá</b> giữ lên tay (lá còn lại trả lên đỉnh chồng bài):
          </p>
          <div className="px-modal-cards pending-modal-cards px-modal-cards-gap">
            {pending.cards.map((c) => {
              const isPicked = kitPicked.includes(c.id);
              return (
                <PlayingCard
                  key={c.id}
                  card={c}
                  compact
                  playable
                  selected={isPicked}
                  badgeText={isPicked ? 'GIỮ' : null}
                  onClick={() => togglePick(c.id)}
                />
              );
            })}
          </div>
          <div className="px-modal-center">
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
              className="px-btn px-btn-amber"
            >
              <PixelIcon name="check" className="px-icon-sm" /> Lấy {kitPicked.length}/2 lá đã chọn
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
        <div className="px-modal-overlay">
          <div className="px-modal px-modal--lg pending-modal-panel">
            <ModalTitle icon="detective" center>
              KỸ NĂNG JESSE JONES
            </ModalTitle>
            <p className="px-modal-desc">
              Chọn người chơi để rút ngẫu nhiên lá bài đầu tiên từ tay họ, hoặc rút bình thường 2 lá từ chồng bài:
            </p>
            <div className="px-target-grid">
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
                    className="px-target-btn"
                  >
                    <div className="px-target-name">{target?.name}</div>
                    <div className="px-target-meta">
                      {target?.character?.name} • {target?.handCount} lá trên tay
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="px-modal-center">
              <button
                type="button"
                onClick={() =>
                  onDispatch({
                    type: ACTION_TYPES.JESSE_CHOOSE_TARGET,
                    playerId: humanPlayer.id,
                    payload: { targetId: null },
                  })
                }
                className="px-btn px-btn-wood"
              >
                <PixelIcon name="cards" className="px-icon-sm" /> Rút cả 2 lá từ Chồng Bài Rút
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (pending.mode === 'pedro') {
      return (
        <div className="px-modal-overlay">
          <div className="px-modal px-modal--md pending-modal-panel px-modal-center-text">
            <ModalTitle icon="coffin" center>
              KỸ NĂNG PEDRO RAMIREZ
            </ModalTitle>
            <p className="px-modal-desc">
              Bạn có muốn lấy lá trên cùng của Chồng Bài Bỏ làm lá rút đầu tiên không?
            </p>
            <div className="px-modal-center px-card-preview-row">
              <PlayingCard card={pending.topDiscard} compact playable={false} />
            </div>
            <div className="px-modal-center px-modal-wrap-gap">
              <button
                type="button"
                onClick={() =>
                  onDispatch({
                    type: ACTION_TYPES.PEDRO_CHOOSE_SOURCE,
                    playerId: humanPlayer.id,
                    payload: { useDiscard: true },
                  })
                }
                className="px-btn px-btn-amber"
              >
                <PixelIcon name="check" className="px-icon-sm" /> Lấy từ Chồng Bỏ + 1 lá rút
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
                className="px-btn px-btn-wood"
              >
                <PixelIcon name="cards" className="px-icon-sm" /> Rút 2 lá từ Chồng Rút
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
      <div className="px-modal-overlay">
        <div className="px-modal px-modal--lg px-modal--green pending-modal-panel px-modal-center-text">
          <ModalTitle icon="clover" center>
            LUCKY DUKE — RÚT KIỂM TRA ({pending.reason})
          </ModalTitle>
          <p className="px-modal-desc">
            {pending.reason === 'Dynamite'
              ? 'Tránh chọn 2–9 Bích (♠) để Dynamite không phát nổ!'
              : 'Chọn lá chất Cơ (♥) để kích hoạt thành công!'}
          </p>
          <div className="px-modal-cards px-lucky-row">
            {pending.cards.map((c) => {
              const isGood =
                pending.reason === 'Dynamite'
                  ? !isDynamiteExplosionCard(c)
                  : isHearts(c);
              return (
                <div key={c.id} className="px-lucky-item">
                  <PlayingCard
                    card={c}
                    compact
                    playable
                    badgeText={isGood ? 'CÓ LỢI' : 'BẤT LỢI'}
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
      <div className="px-modal-overlay">
        <div className="px-modal px-modal--lg pending-modal-panel">
          <ModalTitle icon={isPanic ? 'grab' : 'bomb'} center>
            {isPanic ? 'PANIC! — CHỌN BÀI CƯỚP' : 'CAT BALOU — CHỌN BÀI PHÁ'}
          </ModalTitle>
          <p className="px-modal-desc">
            Chọn lấy/phá 1 lá bài của <b>{targetName}</b>:
          </p>

          <div className="px-modal-cards pending-modal-cards">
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
                className="px-hidden-card-btn"
              >
                <PixelIcon name="cardBack" className="px-icon-lg" />
                <span className="px-hidden-card-title">1 Lá Trên Tay</span>
                <span className="px-hidden-card-sub">({pending.handCount} lá ẩn)</span>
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
    <div className="px-modal-overlay">
      <div className="px-modal px-modal--xl">
        <div className="px-gameover-head">
          <div className="px-kicker">Tin Đặc Biệt Viễn Tây</div>
          <ModalTitle icon="trophy" center>
            PHE {view.winner.faction.toUpperCase()} CHIẾN THẮNG!
          </ModalTitle>
          <p className="px-modal-sub is-center px-modal-sub-gap">{view.winner.reason}</p>
        </div>

        <div className="px-result-list">
          {view.players.map((p) => {
            const isWinner = view.winner.winningRoles.includes(p.role);
            return (
              <div key={p.id} className={`px-result-row ${isWinner ? 'is-winner' : ''}`}>
                <div className="px-result-left">
                  <RoleEmblem role={p.role} className="px-icon-md" />
                  <div className="px-result-info">
                    <div className="px-result-name">
                      {p.name}{' '}
                      {(p.id === viewerId || p.isHuman) && (
                        <span className="px-result-you">(Bạn)</span>
                      )}
                    </div>
                    <div className="px-result-meta">
                      {p.character.name} • {ROLE_META[p.role]?.viName}
                    </div>
                  </div>
                </div>
                <div className="px-result-right">
                  <span className={`px-result-status ${p.isAlive ? 'is-alive' : 'is-dead'}`}>
                    <PixelIcon name={p.isAlive ? 'heart' : 'skull'} className="px-icon-xs" />
                    {p.isAlive ? `Còn sống (${p.hp}/${p.maxHp})` : 'Bị loại'}
                  </span>
                  {isWinner && <span className="px-roster-badge px-result-winner">THẮNG</span>}
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-modal-footer is-between">
          <div className="px-result-stats">
            Tổng số lượt: <b>{view.stats?.turnsPlayed}</b> • Bài đã đánh:{' '}
            <b>{view.stats?.cardsPlayed}</b> • Phát súng: <b>{view.stats?.shotsFired}</b>
          </div>
          <div className="px-modal-actions">
            {isOnline ? (
              isHost ? (
                <>
                  <button
                    type="button"
                    onClick={onLeave}
                    className="px-btn px-btn-wood px-btn-sm"
                  >
                    <PixelIcon name="door" className="px-icon-xs" /> Rời phòng
                  </button>
                  <button
                    type="button"
                    onClick={onPlayAgain}
                    className="px-btn px-btn-sm"
                  >
                    <PixelIcon name="refresh" className="px-icon-xs" /> VỀ SẢNH CHỜ CHƠI TIẾP
                  </button>
                </>
              ) : (
                <>
                  <span className="px-wait-note">
                    <PixelIcon name="hourglass" className="px-icon-sm" /> Chờ chủ phòng bắt đầu ván mới...
                  </span>
                  <button
                    type="button"
                    onClick={onLeave}
                    className="px-btn px-btn-wood px-btn-sm"
                  >
                    <PixelIcon name="door" className="px-icon-xs" /> Rời phòng
                  </button>
                </>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenSetup}
                  className="px-btn px-btn-wood px-btn-sm"
                >
                  <PixelIcon name="gear" className="px-icon-xs" /> Tùy Chỉnh Bàn
                </button>
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="px-btn px-btn-sm"
                >
                  <PixelIcon name="refresh" className="px-icon-xs" /> CHƠI LẠI NGAY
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

  const tabs = [
    { id: 'rules', label: 'Luật & Khoảng Cách' },
    { id: 'cards', label: '22 Loại Bài (80 lá)' },
    { id: 'chars', label: '16 Nhân Vật' },
  ];

  return (
    <div className="px-modal-overlay">
      <div className="px-modal px-modal--3xl px-modal--rules">
        <div className="px-rules-head">
          <ModalTitle icon="book">CẨM NANG LUẬT CHƠI BANG!</ModalTitle>
          <button type="button" onClick={onClose} className="px-btn px-btn-wood px-btn-sm">
            <PixelIcon name="close" className="px-icon-xs" /> ĐÓNG
          </button>
        </div>

        <div className="px-rules-tabs">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-choice-btn px-rules-tab ${tab === t.id ? 'is-active' : ''}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="px-rules-body">
          {tab === 'rules' && (
            <>
              <div className="px-rules-card">
                <h4 className="px-rules-title">
                  <PixelIcon name="target" className="px-icon-sm" /> Điều Kiện Chiến Thắng
                </h4>
                <ul className="px-rules-list is-disc">
                  <li><b>Sheriff &amp; Deputy:</b> Tiêu diệt hết Outlaw và Renegade. (Nếu Sheriff bắn nhầm Deputy, Sheriff mất toàn bộ bài trên tay và trước mặt!).</li>
                  <li><b>Outlaw:</b> Hạ gục Sheriff! (Ai giết 1 Outlaw được rút ngay 3 lá thưởng).</li>
                  <li><b>Renegade:</b> Là người cuối cùng sống sót sau khi hạ Sheriff cuối cùng.</li>
                </ul>
              </div>
              <div className="px-rules-card">
                <h4 className="px-rules-title">
                  <PixelIcon name="ruler" className="px-icon-sm" /> Công Thức Khoảng Cách
                </h4>
                <p className="px-rules-p">
                  Khoảng cách cơ bản là số bước ngắn nhất trên vòng tròn người chơi <b>còn sống</b>.
                  <br />
                  <code className="px-code">Khoảng cách thực tế = max(1, Cơ bản + Mustang/Paul Regret - Scope/Rose Doolan)</code>
                  <br />
                  Bắn được <b>Bang!</b> khi <code className="px-code">Tầm vũ khí (mặc định 1) &gt;= Khoảng cách thực tế</code>.
                </p>
              </div>
              <div className="px-rules-card">
                <h4 className="px-rules-title">
                  <PixelIcon name="refresh" className="px-icon-sm" /> Thứ Tự Một Lượt Chơi
                </h4>
                <ol className="px-rules-list is-num">
                  <li><b>Đầu lượt:</b> Kiểm tra Dynamite (2–9♠ nổ 3 sát thương) trước, rồi kiểm tra Jail (♥ thoát tù).</li>
                  <li><b>Rút bài:</b> Rút 2 lá (hoặc theo kỹ năng nhân vật).</li>
                  <li><b>Chơi bài:</b> Đánh bài tùy thích (tối đa 1 Bang!/lượt trừ Volcanic hoặc Willy the Kid).</li>
                  <li><b>Bỏ bài:</b> Kết thúc lượt, bỏ bớt bài sao cho số bài trên tay ≤ máu hiện tại.</li>
                </ol>
              </div>
            </>
          )}

          {tab === 'cards' && (
            <div className="px-rules-grid">
              {Object.entries(CARD_META).map(([name, meta]) => (
                <div key={name} className="px-rules-item">
                  <div className="px-rules-icon-box">
                    <CardArtIcon cardName={name} className="px-icon-lg" />
                  </div>
                  <div className="px-rules-item-info">
                    <div className="px-rules-item-head">
                      <span className="px-rules-item-name">{name}</span>
                      <span className={`px-type-chip ${meta.type === 'blue' ? 'is-blue' : 'is-brown'}`}>
                        {meta.type === 'blue' ? 'Xanh' : 'Nâu'}
                      </span>
                    </div>
                    <p className="px-rules-item-desc">{meta.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'chars' && (
            <div className="px-rules-grid">
              {CHARACTERS.map((ch) => (
                <div key={ch.id} className="px-rules-item is-char">
                  <div className="px-rules-char-head">
                    <span className="px-rules-char-name">{ch.name}</span>
                    <span className="px-hp-badge">{ch.hp} Máu</span>
                  </div>
                  <div className="px-rules-char-title">{ch.title}</div>
                  <p className="px-rules-item-desc">{ch.ability}</p>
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
    <div className="px-modal-overlay" onClick={onClose}>
      <div className="px-parchment-panel" onClick={(e) => e.stopPropagation()}>
        <div className="px-inspect-head">
          <div>
            <h3 className="px-inspect-name">{character.name}</h3>
            <div className="px-inspect-title">{character.title}</div>
          </div>
          <span className="px-hp-badge">{character.hp} Máu gốc</span>
        </div>
        <p className="px-inspect-ability">{character.ability}</p>
        <button type="button" onClick={onClose} className="px-btn px-btn-wood px-btn-block">
          ĐÓNG
        </button>
      </div>
    </div>
  );
}
