import React, { useEffect, useRef, useState } from 'react';
import { isRedSuit, SUIT_SYMBOLS } from '../engine/constants.js';
import { PixelIcon, renderPixelText } from './WesternIcons.jsx';
import { PlayingCard } from './PlayingCard.jsx';

export function CenterTable({
  deckCount,
  discardCount,
  topDiscard,
  recentDiscards = [],
  lastDrawCheck,
  actionLog = [],
  players = [],
  extraContent = null,
}) {
  const logEndRef = useRef(null);
  const [showDiscards, setShowDiscards] = useState(false);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
  }, [actionLog.length]);

  const logCategoryClass = (cat) => {
    switch (cat) {
      case 'combat':
        return 'is-combat';
      case 'heal':
        return 'is-heal';
      case 'check':
        return 'is-check';
      case 'ability':
        return 'is-ability';
      case 'death':
        return 'is-death';
      case 'system':
        return 'is-system';
      default:
        return 'is-default';
    }
  };

  const checkPlayer = lastDrawCheck
    ? players.find((p) => p.id === lastDrawCheck.playerId)
    : null;

  return (
    <div className="px-center-table">
      {/* Piles Row: Draw Pile + Draw Check Spotlight + Discard Pile */}
      <div className="px-piles-row">
        {/* Draw Pile */}
        <div className="px-pile-col">
          <div className="px-draw-pile">
            <div className="px-draw-pile-inner">
              <span className="px-draw-logo">BANG!</span>
              <span className="px-draw-label">Bài Rút</span>
              <span className="px-draw-count">{deckCount} lá</span>
            </div>
          </div>
          <span className="px-pile-label">Chồng Rút</span>
        </div>

        {/* Center Draw Check Spotlight */}
        {lastDrawCheck?.card ? (
          <div className="px-check-wrap">
            <div className={`px-check-box ${lastDrawCheck.success ? 'is-success' : 'is-fail'}`}>
              <div className="px-check-reason">Kiểm tra: {lastDrawCheck.reason}</div>
              {checkPlayer && <div className="px-check-player">{checkPlayer.name}</div>}
              <div className="px-mini-card">
                <span className={`px-mini-rank ${isRedSuit(lastDrawCheck.card) ? 'is-red' : ''}`}>
                  {lastDrawCheck.card.rank}
                </span>
                <span className={`px-mini-suit ${isRedSuit(lastDrawCheck.card) ? 'is-red' : ''}`}>
                  {SUIT_SYMBOLS[lastDrawCheck.card.suit] || ''}
                </span>
              </div>
              <div className="px-check-label">{renderPixelText(lastDrawCheck.label)}</div>
            </div>
          </div>
        ) : (
          <div className="px-high-noon">
            <PixelIcon name="cowboy" className="px-icon-lg" />
            <div className="px-high-noon-text">High Noon</div>
          </div>
        )}

        {/* Discard Pile */}
        <div className="px-pile-col px-discard-col">
          {topDiscard ? (
            <div
              onClick={() => setShowDiscards((s) => !s)}
              title="Nhấn để xem các lá bài vừa bỏ"
              className="px-discard-click"
            >
              <PlayingCard card={topDiscard} size="mini" />
            </div>
          ) : (
            <div className="px-discard-empty">
              <span>Chồng Bỏ</span>
              <span>(Trống)</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowDiscards((s) => !s)}
            className="px-pile-label px-pile-label-btn"
          >
            Chồng Bỏ ({discardCount})
          </button>

          {showDiscards && recentDiscards.length > 0 && (
            <div className="px-discard-popover">
              <div className="px-discard-popover-head">
                <span className="px-discard-popover-title">Bài bỏ gần đây</span>
                <button
                  type="button"
                  onClick={() => setShowDiscards(false)}
                  className="px-icon-btn"
                  aria-label="Đóng danh sách bài bỏ"
                >
                  <PixelIcon name="close" className="px-icon-xs" />
                </button>
              </div>
              <div className="px-discard-list">
                {recentDiscards.map((c, idx) => (
                  <div key={`${c.id}_${idx}`} className="px-discard-row">
                    <span className="px-discard-name">{c.name}</span>
                    <span className={`px-discard-suit ${isRedSuit(c) ? 'is-red' : ''}`}>
                      {c.rank}
                      {SUIT_SYMBOLS[c.suit] || ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Action Log */}
      <div className="px-action-log">
        <div className="px-action-log-head">
          <span className="px-action-log-title">
            <PixelIcon name="scroll" className="px-icon-xs" /> ACTION LOG
          </span>
          <span className="px-action-log-sub">Thời gian thực</span>
        </div>
        <div className="px-action-log-body">
          {actionLog.map((entry) => (
            <div key={entry.id} className={`px-log-line ${logCategoryClass(entry.category)}`}>
              {renderPixelText(entry.text)}
            </div>
          ))}
          <div ref={logEndRef} />
        </div>
      </div>

      {/* Optional slot (online chat panel, etc.) */}
      {extraContent}
    </div>
  );
}
