import React from 'react';
import { CARD_META, isRedSuit, SUIT_SYMBOLS } from '../engine/constants.js';
import { CardArtIcon } from './WesternIcons.jsx';

export function PlayingCard({
  card,
  playable = false,
  selected = false,
  disabled = false,
  disabledReason = '',
  compact = false,
  mini = false,
  size = 'normal',
  badgeText = null,
  onClick,
  onMouseEnter,
  onMouseLeave,
}) {
  if (!card) return null;
  const meta = CARD_META[card.name] || {};
  const isBlue = card.type === 'blue';
  const red = isRedSuit(card);
  const suitSymbol = SUIT_SYMBOLS[card.suit] || '';
  const isSmall = compact || mini || size === 'mini' || size === 'mobile';

  const borderClass = isBlue
    ? 'border-[#1d4ed8] ring-1 ring-sky-900/30'
    : 'border-[#7c3f16] ring-1 ring-amber-950/30';

  const headerBg = isBlue
    ? 'bg-gradient-to-r from-[#1e3a8a] via-[#1d4ed8] to-[#1e3a8a] text-sky-100'
    : 'bg-gradient-to-r from-[#6b3410] via-[#8a4518] to-[#6b3410] text-amber-100';

  const interactiveClass = selected
    ? 'ring-3 ring-amber-400 -translate-y-3 shadow-[0_14px_28px_rgba(251,191,36,0.45)] z-20'
    : playable
      ? 'hover:-translate-y-2.5 hover:shadow-[0_12px_24px_rgba(245,158,11,0.35)] cursor-pointer ring-2 ring-amber-400/70'
      : disabled
        ? 'opacity-60 cursor-not-allowed'
        : 'hover:-translate-y-1 cursor-pointer';

  const sizeClass =
    size === 'mini' || mini
      ? 'w-[58px] h-[82px] rounded-md'
      : size === 'mobile'
        ? 'w-[84px] h-[118px] rounded-lg'
        : size === 'hand'
          ? 'w-[clamp(96px,7.6vw,120px)] h-[clamp(136px,19.5dvh,172px)] rounded-xl'
          : compact
            ? 'w-[96px] h-[136px] rounded-lg'
            : 'w-[120px] h-[174px] sm:w-[132px] sm:h-[188px] rounded-xl';

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      title={disabledReason || `${card.name} (${card.rank}${suitSymbol}): ${meta.description || ''}`}
      onClick={() => !disabled && onClick?.(card)}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick?.(card);
        }
      }}
      onMouseEnter={() => onMouseEnter?.(card)}
      onMouseLeave={() => onMouseLeave?.(card)}
      className={`relative select-none parchment-card border-[2.5px] ${borderClass} ${sizeClass} ${interactiveClass} transition-all duration-150 flex flex-col justify-between overflow-hidden shadow-lg shrink-0`}
    >
      {/* Top Card Title Ribbon */}
      <div className={`${headerBg} ${mini ? 'px-0.5 py-0.5' : 'px-1.5 py-1'} text-center border-b border-black/25`}>
        <div className={`font-display font-bold tracking-tight truncate ${isSmall ? 'text-[9px]' : 'text-[11px] sm:text-xs'}`}>
          {card.name}
        </div>
        {!isSmall && (
          <div className="text-[9px] opacity-85 truncate leading-tight">
            {meta.viName || ''}
          </div>
        )}
      </div>

      {/* Center Art + Corner Rank/Suit */}
      <div className={`relative flex-1 flex flex-col items-center justify-center ${mini ? 'px-0.5 py-0.5' : 'px-1.5 py-1'}`}>
        {/* Top-left rank & suit */}
        <div
          className={`absolute top-1 left-1.5 font-bold leading-none flex flex-col items-center ${
            red ? 'text-[#b91c1c]' : 'text-[#1c1917]'
          }`}
        >
          <span className={isSmall ? 'text-[10px]' : 'text-xs sm:text-sm'}>{card.rank}</span>
          <span className={isSmall ? 'text-[10px]' : 'text-xs sm:text-sm'}>{suitSymbol}</span>
        </div>

        {/* Art */}
        <CardArtIcon
          cardName={card.name}
          className={mini ? 'w-5 h-5' : isSmall ? 'w-8 h-8' : 'w-10 h-10 sm:w-11 sm:h-11'}
        />

        {/* Bottom-right mirrored rank & suit */}
        <div
          className={`absolute bottom-1 right-1.5 font-bold leading-none flex flex-col items-center rotate-180 ${
            red ? 'text-[#b91c1c]' : 'text-[#1c1917]'
          }`}
        >
          <span className={isSmall ? 'text-[9px]' : 'text-[11px]'}>{card.rank}</span>
          <span className={isSmall ? 'text-[9px]' : 'text-[11px]'}>{suitSymbol}</span>
        </div>
      </div>

      {/* Bottom concise rule text */}
      {!mini && (
        <div
          className={`px-1.5 py-1 text-center border-t ${
            isBlue ? 'border-sky-800/30 bg-sky-950/10' : 'border-amber-900/25 bg-amber-900/10'
          }`}
        >
          <p className={`text-[#3b200e] leading-tight line-clamp-2 ${isSmall ? 'text-[8px]' : 'text-[9.5px]'}`}>
            {meta.description}
          </p>
        </div>
      )}

      {badgeText && (
        <div className={`absolute ${mini ? 'top-4 right-0.5' : 'top-7 right-1'} bg-amber-500 text-stone-950 font-bold text-[8px] px-1 py-0.5 rounded shadow`}>
          {badgeText}
        </div>
      )}
    </div>
  );
}
