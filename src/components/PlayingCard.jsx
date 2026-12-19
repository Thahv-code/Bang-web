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
  const rawSuit = card.suit || '';
  const matchedSymbol = ['♥', '♦', '♣', '♠'].find((symbol) => rawSuit.includes(symbol));
  const suitSymbol = SUIT_SYMBOLS[rawSuit] || matchedSymbol || '';
  const red = isRedSuit(card) || rawSuit.includes('♥') || rawSuit.includes('♦');
  const isMini = size === 'mini' || mini;
  const isSmall = compact || isMini || size === 'mobile';

  const sizeClass = isMini
    ? 'px-card--mini'
    : size === 'mobile'
      ? 'px-card--mobile'
      : size === 'hand'
        ? 'px-card--hand'
        : compact
          ? 'px-card--compact'
          : 'px-card--normal';

  const stateClass = selected
    ? 'is-selected'
    : playable
      ? 'is-playable'
      : disabled
        ? 'is-disabled'
        : 'is-idle';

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
      className={`px-card ${isBlue ? 'px-card--blue' : 'px-card--brown'} ${sizeClass} ${stateClass}`}
    >
      {/* Top Card Title Ribbon */}
      <div className="px-card-head">
        <div className="px-card-name">{card.name}</div>
        {!isSmall && <div className="px-card-subname">{meta.viName || ''}</div>}
      </div>

      {/* Center Art + Corner Rank/Suit */}
      <div className="px-card-body">
        <div className={`px-card-corner px-card-corner--tl ${red ? 'is-red' : ''}`}>
          <span className="px-card-rank">{card.rank}</span>
          <span className="px-card-suit">{suitSymbol}</span>
        </div>

        <CardArtIcon cardName={card.name} className="px-card-art" />

        <div className={`px-card-corner px-card-corner--br ${red ? 'is-red' : ''}`}>
          <span className="px-card-rank">{card.rank}</span>
          <span className="px-card-suit">{suitSymbol}</span>
        </div>
      </div>

      {/* Bottom concise rule text */}
      {!isMini && (
        <div className="px-card-foot">
          <p className="px-card-desc">{meta.description}</p>
        </div>
      )}

      {badgeText && <div className="px-card-badge">{badgeText}</div>}
    </div>
  );
}
