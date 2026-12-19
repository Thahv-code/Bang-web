import React from 'react';
import { CARD_META, ROLE_META, ROLES, SUIT_SYMBOLS } from '../engine/constants.js';
import { getDistanceDetails, getWeaponRange } from '../engine/distance.js';
import { BulletIcon, CardArtIcon, PixelIcon, RoleEmblem } from './WesternIcons.jsx';

export function PlayerSeat({
  player,
  allPlayers,
  viewerId,
  isCurrentTurn,
  isPendingResponder,
  targetingInfo, // { card, validTargetIds, isSelectedMode } | null
  vfxPopups = [],
  onSelectTarget,
  onInspectCharacter,
  positionStyle,
  compact = false,
  inline = false,
  dense = false,
}) {
  const isSelf = player.id === viewerId;
  const isSheriff = player.role === ROLES.SHERIFF;
  const roleMeta = player.role ? ROLE_META[player.role] : null;
  const weaponRange = getWeaponRange(player);

  const isTargetable = targetingInfo?.validTargetIds?.includes(player.id);
  const showDistanceOverlay = Boolean(targetingInfo) && player.isAlive && !isSelf;
  const distDetails =
    player.isAlive && !isSelf ? getDistanceDetails(allPlayers, viewerId, player.id) : null;

  const seatStateClass = !player.isAlive
    ? 'is-dead'
    : isTargetable
      ? 'is-targetable'
      : isPendingResponder
        ? 'is-responder'
        : isCurrentTurn
          ? 'is-turn active-turn-glow'
          : isSelf
            ? 'is-self'
            : 'is-other';

  const placementClass = inline ? 'px-seat--inline' : 'px-seat--abs';
  const sizeClass = inline
    ? 'px-seat--inline-size'
    : compact
      ? 'px-seat--compact'
      : 'px-seat--full';

  return (
    <div
      style={positionStyle}
      data-opponent-card={player.id}
      onClick={() => isTargetable && onSelectTarget?.(player.id)}
      className={`px-seat ${placementClass} ${sizeClass} ${dense ? 'is-dense' : ''} ${seatStateClass}`}
    >
      {/* Floating VFX Popups */}
      {vfxPopups.map((pop) => (
        <div
          key={pop.id}
          className={`px-vfx ${pop.colorClass || 'is-parchment'}`}
        >
          {pop.icon && <PixelIcon name={pop.icon} className="px-icon-sm" />}
          <span>{pop.text}</span>
        </div>
      ))}

      {/* Distance / Targeting Banner (compact cards) */}
      {compact && distDetails && (
        <div
          className={`px-dist-banner ${
            !showDistanceOverlay
              ? 'is-neutral'
              : isTargetable
                ? 'is-ok'
                : 'is-bad'
          }`}
        >
          <span className="px-dist-text">
            Kcách: <b>{distDetails.effective}</b>
            {(distDetails.defenseMod > 0 || distDetails.offenseMod > 0) && (
              <span className="px-dist-mod">
                {' '}({distDetails.base}
                {distDetails.defenseMod ? `+${distDetails.defenseMod}` : ''}
                {distDetails.offenseMod ? `-${distDetails.offenseMod}` : ''})
              </span>
            )}
          </span>
          <span className="px-dist-hint">
            {showDistanceOverlay ? (
              isTargetable ? (
                <>
                  <PixelIcon name="target" className="px-icon-xs" /> Bắn
                </>
              ) : (
                <>
                  <PixelIcon name="close" className="px-icon-xs" /> Ngoài tầm
                </>
              )
            ) : (
              `Tầm ${weaponRange}`
            )}
          </span>
        </div>
      )}

      {/* Distance / Targeting Overlay Banner (full-size seats) */}
      {!compact && showDistanceOverlay && distDetails && (
        <div className={`px-dist-banner ${isTargetable ? 'is-ok' : 'is-bad'}`}>
          <span className="px-dist-text">
            Kcách: <b>{distDetails.effective}</b>
            {(distDetails.defenseMod > 0 || distDetails.offenseMod > 0) && (
              <span className="px-dist-mod">
                {' '}({distDetails.base}
                {distDetails.defenseMod ? `+${distDetails.defenseMod}` : ''}
                {distDetails.offenseMod ? `-${distDetails.offenseMod}` : ''})
              </span>
            )}
          </span>
          <span className="px-dist-hint">
            {isTargetable ? (
              <>
                <PixelIcon name="check" className="px-icon-xs" /> Bắn/Chọn
              </>
            ) : (
              <>
                <PixelIcon name="close" className="px-icon-xs" /> Ngoài tầm
              </>
            )}
          </span>
        </div>
      )}

      {/* Header: Name + Role Badge */}
      <div className="px-seat-head">
        <div className="px-seat-head-main">
          <div className="px-seat-name-row">
            {isCurrentTurn && player.isAlive && <span className="px-turn-dot" aria-hidden="true" />}
            <span className="px-seat-name">{player.name}</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspectCharacter?.(player.character);
            }}
            title={player.character?.ability}
            className="px-seat-char-btn"
          >
            <span className="px-seat-char-name">{player.character?.name}</span>
            <PixelIcon name="info" className="px-icon-xs" />
          </button>
        </div>

        {/* Role Badge */}
        <div
          title={
            roleMeta
              ? `${roleMeta.id} (${roleMeta.viName}): ${roleMeta.goal}`
              : 'Vai trò bí mật (chỉ lộ khi bị loại)'
          }
          className={`px-role-badge ${
            roleMeta ? (isSheriff ? 'is-sheriff' : 'is-revealed') : 'is-hidden'
          }`}
        >
          <RoleEmblem role={player.role} className="px-icon-xs" />
          <span>{player.role ? (isSheriff ? 'Sheriff' : player.role) : '?'}</span>
        </div>
      </div>

      {/* HP Bullets + Hand Card Count */}
      <div className="px-seat-stats">
        <div className="px-bullet-row" title={`Máu: ${player.hp}/${player.maxHp}`}>
          {Array.from({ length: player.maxHp }).map((_, idx) => (
            <BulletIcon
              key={idx}
              filled={idx < player.hp}
              className={compact || dense ? 'px-bullet-sm' : 'px-bullet'}
            />
          ))}
          <span className="px-hp-text">
            {player.hp}/{player.maxHp}
          </span>
        </div>

        <div className="px-hand-count" title={`Số lá bài trên tay: ${player.handCount}`}>
          <PixelIcon name="cardBack" className="px-icon-xs" />
          <span>{player.handCount}</span>
        </div>
      </div>

      {/* Weapon + Blue Equipment in Play */}
      <div className="px-seat-gear">
        <div
          className={`px-weapon-row ${player.weapon ? 'is-armed' : ''}`}
          title={
            player.weapon
              ? `${player.weapon.name}: ${CARD_META[player.weapon.name]?.description}`
              : 'Súng mặc định Colt .45 (Tầm bắn 1)'
          }
        >
          <span className="px-weapon-name">
            <PixelIcon name="pistol" className="px-icon-xs" />
            <span>{player.weapon ? player.weapon.name : 'Colt .45'}</span>
          </span>
          <span className="px-weapon-range">Tầm {weaponRange}</span>
        </div>

        {player.equipment && player.equipment.length > 0 && (
          <div
            className="px-equip-list"
            title={`Trang bị: ${player.equipment.map((eq) => eq.name).join(', ')}`}
          >
            {player.equipment.map((eq) => {
              const isDanger = eq.name === 'Jail' || eq.name === 'Dynamite';
              return (
                <div
                  key={eq.id}
                  title={`${eq.name} (${eq.rank}${SUIT_SYMBOLS[eq.suit] || ''}): ${CARD_META[eq.name]?.description}`}
                  className={`px-equip-pill ${isDanger ? 'is-danger' : ''}`}
                >
                  <CardArtIcon cardName={eq.name} className="px-icon-xs" />
                  <span>{eq.name}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Eliminated Stamp */}
      {!player.isAlive && (
        <div className="px-eliminated">
          <PixelIcon name="skull" className="px-icon-sm" /> ĐÃ BỊ LOẠI
        </div>
      )}
    </div>
  );
}
