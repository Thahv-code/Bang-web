import React, { useEffect, useRef, useState } from 'react';
import { isRedSuit, SUIT_SYMBOLS } from '../engine/constants.js';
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
    logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [actionLog.length]);

  const logCategoryStyle = (cat) => {
    switch (cat) {
      case 'combat':
        return 'text-rose-200 border-l-2 border-rose-500 pl-2';
      case 'heal':
        return 'text-emerald-200 border-l-2 border-emerald-500 pl-2';
      case 'check':
        return 'text-amber-200 border-l-2 border-amber-400 pl-2';
      case 'ability':
        return 'text-sky-200 border-l-2 border-sky-400 pl-2';
      case 'death':
        return 'text-red-300 font-bold border-l-2 border-red-600 pl-2 bg-red-950/35 py-0.5 rounded-r';
      case 'system':
        return 'text-amber-300/95 font-semibold';
      default:
        return 'text-stone-200/90';
    }
  };

  const checkPlayer = lastDrawCheck
    ? players.find((p) => p.id === lastDrawCheck.playerId)
    : null;

  return (
    <div className="relative z-10 w-[clamp(270px,27vw,380px)] flex flex-col items-center gap-1.5 px-2">
      {/* Piles Row: Draw Pile + Draw Check Spotlight + Discard Pile */}
      <div className="flex items-center justify-center gap-2.5 sm:gap-4 w-full">
        {/* Draw Pile */}
        <div className="flex flex-col items-center">
          <div className="relative w-[64px] h-[88px] sm:w-[72px] sm:h-[100px] rounded-lg border-2 border-amber-600/80 bg-gradient-to-br from-[#5c2c12] via-[#3c1c0a] to-[#231005] shadow-[3px_3px_0_#120803,0_6px_16px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center select-none">
            <div className="w-[82%] h-[84%] rounded border border-amber-400/35 flex flex-col items-center justify-center gap-0.5 bg-[radial-gradient(circle,rgba(212,161,62,0.16),transparent)]">
              <span className="font-western text-amber-300 text-[11px] tracking-wider">BANG!</span>
              <span className="text-[8px] text-amber-200/80 uppercase tracking-widest">Bài Rút</span>
              <span className="mt-0.5 px-1.5 py-0.5 rounded-full bg-black/55 border border-amber-500/60 text-[10px] font-bold text-amber-200">
                {deckCount} lá
              </span>
            </div>
          </div>
          <span className="mt-0.5 text-[9px] text-amber-200/75 font-semibold uppercase tracking-wider">
            Chồng Rút
          </span>
        </div>

        {/* Center Draw Check Spotlight */}
        {lastDrawCheck?.card ? (
          <div className="flex flex-col items-center max-w-[120px]">
            <div
              className={`px-2 py-1.5 rounded-lg border-2 text-center shadow-lg transition-all ${
                lastDrawCheck.success
                  ? 'bg-emerald-950/90 border-emerald-400/80 text-emerald-100'
                  : 'bg-rose-950/90 border-rose-400/80 text-rose-100'
              }`}
            >
              <div className="text-[8.5px] uppercase tracking-wider font-bold opacity-85">
                Kiểm tra: {lastDrawCheck.reason}
              </div>
              {checkPlayer && (
                <div className="text-[9px] truncate text-amber-200 font-semibold">
                  {checkPlayer.name}
                </div>
              )}
              <div className="my-0.5 mx-auto w-9 h-12 rounded parchment-card border border-amber-900 flex flex-col items-center justify-center shadow">
                <span
                  className={`text-xs font-bold leading-none ${
                    isRedSuit(lastDrawCheck.card) ? 'text-red-700' : 'text-stone-900'
                  }`}
                >
                  {lastDrawCheck.card.rank}
                </span>
                <span
                  className={`text-sm leading-none ${
                    isRedSuit(lastDrawCheck.card) ? 'text-red-700' : 'text-stone-900'
                  }`}
                >
                  {SUIT_SYMBOLS[lastDrawCheck.card.suit] || ''}
                </span>
              </div>
              <div className="text-[9px] font-bold leading-tight">
                {lastDrawCheck.label}
              </div>
            </div>
          </div>
        ) : (
          <div className="hidden sm:flex flex-col items-center justify-center text-center px-1 opacity-65">
            <div className="text-base">🤠</div>
            <div className="text-[9px] font-display uppercase tracking-widest text-amber-300">
              High Noon
            </div>
          </div>
        )}

        {/* Discard Pile */}
        <div className="flex flex-col items-center relative">
          {topDiscard ? (
            <div
              onClick={() => setShowDiscards((s) => !s)}
              title="Nhấn để xem các lá bài vừa bỏ"
              className="cursor-pointer"
            >
              <PlayingCard card={topDiscard} size="mini" />
            </div>
          ) : (
            <div className="w-[64px] h-[88px] sm:w-[72px] sm:h-[100px] rounded-lg border-2 border-dashed border-amber-700/45 bg-black/25 flex flex-col items-center justify-center text-center p-2 text-[9px] text-amber-200/50">
              <span>Chồng Bỏ</span>
              <span>(Trống)</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowDiscards((s) => !s)}
            className="mt-0.5 text-[9px] text-amber-200/80 hover:text-amber-100 font-semibold uppercase tracking-wider cursor-pointer"
          >
            Chồng Bỏ ({discardCount})
          </button>

          {showDiscards && recentDiscards.length > 0 && (
            <div className="absolute top-0 left-full ml-2 z-50 w-48 bg-[#1c1008]/95 border border-amber-600/70 rounded-lg p-2 shadow-2xl">
              <div className="flex items-center justify-between border-b border-amber-800/60 pb-1 mb-1">
                <span className="text-[11px] font-bold text-amber-200">Bài bỏ gần đây</span>
                <button
                  type="button"
                  onClick={() => setShowDiscards(false)}
                  className="text-xs text-amber-400 hover:text-amber-200"
                >
                  ✕
                </button>
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto text-[10px]">
                {recentDiscards.map((c, idx) => (
                  <div
                    key={`${c.id}_${idx}`}
                    className="flex items-center justify-between bg-stone-900/80 px-2 py-0.5 rounded text-amber-100"
                  >
                    <span className="truncate font-medium">{c.name}</span>
                    <span
                      className={`font-bold shrink-0 ${
                        isRedSuit(c) ? 'text-red-400' : 'text-stone-300'
                      }`}
                    >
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
      <div className="w-full rounded-lg bg-[#130a04]/85 border border-amber-800/60 shadow-inner overflow-hidden">
        <div className="px-2 py-0.5 bg-[#26150a]/90 border-b border-amber-800/50 flex items-center justify-between">
          <span className="text-[9.5px] font-display font-bold uppercase tracking-wider text-amber-300">
            📜 ACTION LOG
          </span>
          <span className="text-[9px] text-amber-200/60">Thời gian thực</span>
        </div>
        <div className="h-[clamp(46px,7.2dvh,76px)] overflow-y-auto px-2 py-1 space-y-0.5 text-[10px] leading-snug">
          {actionLog.map((entry) => (
            <div key={entry.id} className={logCategoryStyle(entry.category)}>
              {entry.text}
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
