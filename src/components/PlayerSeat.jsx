import React from 'react';
import { CARD_META, ROLE_META, ROLES, SUIT_SYMBOLS } from '../engine/constants.js';
import { getDistanceDetails, getWeaponRange } from '../engine/distance.js';
import { BulletIcon, CardArtIcon, RoleEmblem } from './WesternIcons.jsx';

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
}) {
  const isSelf = player.id === viewerId;
  const isSheriff = player.role === ROLES.SHERIFF;
  const roleMeta = player.role ? ROLE_META[player.role] : null;
  const weaponRange = getWeaponRange(player);

  const isTargetable = targetingInfo?.validTargetIds?.includes(player.id);
  const showDistanceOverlay =
    Boolean(targetingInfo) && player.isAlive && !isSelf;
  const distDetails =
    player.isAlive && !isSelf
      ? getDistanceDetails(allPlayers, viewerId, player.id)
      : null;

  const seatClasses = !player.isAlive
    ? 'bg-stone-950/85 border-stone-700/60 opacity-65 grayscale'
    : isTargetable
      ? 'bg-gradient-to-b from-amber-950/95 to-stone-950/95 border-emerald-400 ring-2 ring-emerald-400/70 cursor-pointer hover:scale-[1.03] shadow-[0_0_24px_rgba(52,211,153,0.45)]'
      : isPendingResponder
        ? 'bg-gradient-to-b from-rose-950/95 to-stone-950/95 border-rose-400 ring-2 ring-rose-500/80 shadow-[0_0_20px_rgba(244,63,94,0.5)]'
        : isCurrentTurn
          ? 'bg-gradient-to-b from-[#3c2312]/95 to-[#1f1209]/95 border-amber-400 active-turn-glow'
          : isSelf
            ? 'bg-gradient-to-b from-[#332013]/95 to-[#1a0f08]/95 border-amber-600/80'
            : 'bg-gradient-to-b from-[#2b1a0f]/92 to-[#170d06]/95 border-amber-900/70';

  const placementClass = inline
    ? 'relative shrink-0 snap-center'
    : 'absolute -translate-x-1/2 -translate-y-1/2';
  const widthClass = inline
    ? 'w-[clamp(126px,23vw,158px)] min-h-[132px] p-1.5 rounded-lg'
    : compact
      ? 'w-[clamp(136px,11.6vw,164px)] p-1.5 rounded-lg'
      : 'w-[178px] sm:w-[205px] p-2.5 rounded-xl';

  return (
    <div
      style={positionStyle}
      data-opponent-card={player.id}
      onClick={() => isTargetable && onSelectTarget?.(player.id)}
      className={`${placementClass} ${widthClass} border-2 backdrop-blur-sm transition-all duration-200 select-none ${seatClasses}`}
    >
      {/* Floating VFX Popups */}
      {vfxPopups.map((pop) => (
        <div
          key={pop.id}
          className={`pointer-events-none absolute left-1/2 -top-3 z-40 px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap shadow-lg animate-float-badge ${pop.colorClass}`}
        >
          {pop.text}
        </div>
      ))}

      {/* Distance / Targeting Banner (always shown on compact cards, with range/target hint) */}
      {compact && distDetails && (
        <div
          className={`mb-1 px-1.5 py-0.5 rounded text-[8.5px] font-bold flex items-center justify-between gap-1 border ${
            !showDistanceOverlay
              ? 'bg-stone-900/80 border-amber-800/50 text-amber-200/90'
              : isTargetable
                ? 'bg-emerald-950/90 border-emerald-500/70 text-emerald-200'
                : 'bg-red-950/85 border-red-700/60 text-red-200'
          }`}
        >
          <span className="truncate">
            Kcách: <b>{distDetails.effective}</b>
            {(distDetails.defenseMod > 0 || distDetails.offenseMod > 0) && (
              <span className="opacity-80 font-normal">
                {' '}({distDetails.base}
                {distDetails.defenseMod ? `+${distDetails.defenseMod}` : ''}
                {distDetails.offenseMod ? `-${distDetails.offenseMod}` : ''})
              </span>
            )}
          </span>
          <span className="shrink-0">
            {showDistanceOverlay
              ? isTargetable
                ? '🎯 Bắn'
                : '✕ Ngoài tầm'
              : `Tầm ${weaponRange}`}
          </span>
        </div>
      )}

      {/* Distance / Targeting Overlay Banner (full-size seats) */}
      {!compact && showDistanceOverlay && distDetails && (
        <div
          className={`mb-1 px-1.5 py-0.5 rounded text-[8.5px] font-bold flex items-center justify-between border ${
            isTargetable
              ? 'bg-emerald-950/90 border-emerald-500/70 text-emerald-200'
              : 'bg-red-950/85 border-red-700/60 text-red-200'
          }`}
        >
          <span>
            Kcách: <b>{distDetails.effective}</b>
            {(distDetails.defenseMod > 0 || distDetails.offenseMod > 0) && (
              <span className="opacity-80 font-normal">
                {' '}({distDetails.base}
                {distDetails.defenseMod ? `+${distDetails.defenseMod}` : ''}
                {distDetails.offenseMod ? `-${distDetails.offenseMod}` : ''})
              </span>
            )}
          </span>
          <span>{isTargetable ? '✓ Bắn/Chọn' : '✕ Ngoài tầm'}</span>
        </div>
      )}

      {/* Header: Name + Role Badge */}
      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            {isCurrentTurn && player.isAlive && (
              <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0" />
            )}
            <span className={`font-display font-bold text-amber-100 truncate ${compact ? 'text-[10.5px]' : 'text-xs sm:text-[13px]'}`}>
              {player.name}
            </span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspectCharacter?.(player.character);
            }}
            title={player.character?.ability}
            className="mt-0.5 flex items-center gap-1 text-[9.5px] text-amber-300/90 hover:text-amber-200 text-left truncate max-w-full cursor-pointer"
          >
            <span className="truncate underline decoration-amber-600/50 decoration-dotted">
              {player.character?.name}
            </span>
            <span className="text-[9px] text-amber-400/70 shrink-0">ⓘ</span>
          </button>
        </div>

        {/* Role Badge */}
        <div
          title={
            roleMeta
              ? `${roleMeta.id} (${roleMeta.viName}): ${roleMeta.goal}`
              : 'Vai trò bí mật (chỉ lộ khi bị loại)'
          }
          className={`px-1 py-0.5 rounded border text-[8.5px] font-bold flex items-center gap-0.5 shrink-0 ${
            roleMeta
              ? isSheriff
                ? 'bg-amber-900/80 border-amber-400/80 text-amber-100'
                : 'bg-stone-900/90 border-amber-700/60 text-amber-100'
              : 'bg-stone-900/80 border-stone-700 text-stone-400'
          }`}
        >
          <RoleEmblem role={player.role} className="w-3 h-3" />
          <span>{player.role ? (isSheriff ? 'Sheriff' : player.role) : '?'}</span>
        </div>
      </div>

      {/* HP Bullets + Hand Card Count */}
      <div className={`${compact ? 'mt-1' : 'mt-2'} flex items-center justify-between gap-1`}>
        <div className="flex items-center gap-0.5 flex-wrap" title={`Máu: ${player.hp}/${player.maxHp}`}>
          {Array.from({ length: player.maxHp }).map((_, idx) => (
            <BulletIcon
              key={idx}
              filled={idx < player.hp}
              className={compact ? 'w-2.5 h-3' : 'w-3.5 h-4'}
            />
          ))}
          <span className={`ml-0.5 font-bold text-amber-200/85 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
            {player.hp}/{player.maxHp}
          </span>
        </div>

        <div
          className="flex items-center gap-0.5 bg-stone-900/85 border border-amber-800/50 rounded px-1 py-0.5 text-[9px] text-amber-200"
          title={`Số lá bài trên tay: ${player.handCount}`}
        >
          <span>🂠</span>
          <span className="font-bold">{player.handCount}</span>
        </div>
      </div>

      {/* Weapon + Blue Equipment in Play */}
      <div className={`${compact ? 'mt-1 pt-1' : 'mt-1.5 pt-1.5'} border-t border-amber-900/40 flex flex-col gap-0.5`}>
        {/* Weapon Slot */}
        <div
          className={`flex items-center justify-between text-[8.5px] px-1 py-0.5 rounded border ${
            player.weapon
              ? 'bg-sky-950/75 border-sky-500/60 text-sky-100'
              : 'bg-stone-900/60 border-stone-700/50 text-stone-300/80'
          }`}
          title={
            player.weapon
              ? `${player.weapon.name}: ${CARD_META[player.weapon.name]?.description}`
              : 'Súng mặc định Colt .45 (Tầm bắn 1)'
          }
        >
          <span className="truncate font-semibold">
            🔫 {player.weapon ? player.weapon.name : 'Colt .45'}
          </span>
          <span className="shrink-0 font-bold text-amber-300">
            Tầm {weaponRange}
          </span>
        </div>

        {/* Blue Equipment Pills */}
        {player.equipment && player.equipment.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {player.equipment.map((eq) => {
              const isDanger = eq.name === 'Jail' || eq.name === 'Dynamite';
              return (
                <div
                  key={eq.id}
                  title={`${eq.name} (${eq.rank}${SUIT_SYMBOLS[eq.suit] || ''}): ${CARD_META[eq.name]?.description}`}
                  className={`flex items-center gap-0.5 px-1 py-0.5 rounded border text-[8px] font-semibold ${
                    isDanger
                      ? 'bg-red-950/85 border-red-500/70 text-red-100'
                      : 'bg-blue-950/85 border-sky-400/60 text-sky-100'
                  }`}
                >
                  <CardArtIcon cardName={eq.name} className="w-2.5 h-2.5" />
                  <span>{eq.name}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Eliminated Stamp */}
      {!player.isAlive && (
        <div className="mt-1.5 text-center bg-red-950/90 border border-red-700/80 rounded py-0.5 text-[10px] font-western tracking-wider text-red-300">
          ✕ ĐÃ BỊ LOẠI ✕
        </div>
      )}
    </div>
  );
}
