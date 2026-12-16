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
    <div className="relative z-10 w-[330px] sm:w-[410px] lg:w-[445px] flex flex-col items-center gap-2 px-2">
      {/* Piles Row: Draw Pile + Draw Check Spotlight + Discard Pile */}
      <div className="flex items-center justify-center gap-3 sm:gap-5 w-full">
        {/* Draw Pile */}
        <div className="flex flex-col items-center">
          <div className="relative w-[84px] h-[120px] sm:w-[96px] sm:h-[136px] rounded-lg border-2 border-amber-600/80 bg-gradient-to-br from-[#5c2c12] via-[#3c1c0a] to-[#231005] shadow-[4px_4px_0_#120803,0_8px_20px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center select-none">
            <div className="w-[82%] h-[84%] rounded border border-amber-400/35 flex flex-col items-center justify-center gap-1 bg-[radial-gradient(circle,rgba(212,161,62,0.16),transparent)]">
              <span className="font-western text-amber-300 text-sm tracking-wider">BANG!</span>
              <span className="text-[10px] text-amber-200/80 uppercase tracking-widest">Bài Rút</span>
              <span className="mt-1 px-2 py-0.5 rounded-full bg-black/55 border border-amber-500/60 text-xs font-bold text-amber-200">
                {deckCount} lá
              </span>
            </div>
          </div>
          <span className="mt-1 text-[10px] text-amber-200/75 font-semibold uppercase tracking-wider">
            Chồng Rút
          </span>
        </div>

        {/* Center Draw Check Spotlight */}
        {lastDrawCheck?.card ? (
          <div className="flex flex-col items-center max-w-[140px]">
            <div
              className={`px-2.5 py-2 rounded-lg border-2 text-center shadow-lg transition-all ${
                lastDrawCheck.success
                  ? 'bg-emerald-950/90 border-emerald-400/80 text-emerald-100'
                  : 'bg-rose-950/90 border-rose-400/80 text-rose-100'
              }`}
            >
              <div className="text-[9.5px] uppercase tracking-wider font-bold opacity-85">
                Kiểm tra: {lastDrawCheck.reason}
              </div>
              {checkPlayer && (
                <div className="text-[10px] truncate text-amber-200 font-semibold">
                  {checkPlayer.name}
                </div>
              )}
              <div className="my-1 mx-auto w-11 h-14 rounded parchment-card border border-amber-900 flex flex-col items-center justify-center shadow">
                <span
                  className={`text-sm font-bold leading-none ${
                    isRedSuit(lastDrawCheck.card) ? 'text-red-700' : 'text-stone-900'
                  }`}
                >
                  {lastDrawCheck.card.rank}
                </span>
                <span
                  className={`text-base leading-none ${
                    isRedSuit(lastDrawCheck.card) ? 'text-red-700' : 'text-stone-900'
                  }`}
                >
                  {SUIT_SYMBOLS[lastDrawCheck.card.suit] || ''}
                </span>
              </div>
              <div className="text-[10px] font-bold leading-tight">
                {lastDrawCheck.label}
              </div>
            </div>
          </div>
        ) : (
          <div className="hidden sm:flex flex-col items-center justify-center text-center px-2 opacity-65">
            <div className="text-lg">🤠</div>
            <div className="text-[10px] font-display uppercase tracking-widest text-amber-300">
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
              <PlayingCard card={topDiscard} compact />
            </div>
          ) : (
            <div className="w-[84px] h-[120px] sm:w-[96px] sm:h-[136px] rounded-lg border-2 border-dashed border-amber-700/45 bg-black/25 flex flex-col items-center justify-center text-center p-2 text-[10px] text-amber-200/50">
              <span>Chồng Bỏ</span>
              <span>(Trống)</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowDiscards((s) => !s)}
            className="mt-1 text-[10px] text-amber-200/80 hover:text-amber-100 font-semibold uppercase tracking-wider"
          >
            Chồng Bỏ ({discardCount})
          </button>

          {showDiscards && recentDiscards.length > 0 && (
            <div className="absolute top-0 left-full ml-2 z-50 w-52 bg-[#1c1008]/95 border border-amber-600/70 rounded-lg p-2.5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-amber-800/60 pb-1 mb-1.5">
                <span className="text-xs font-bold text-amber-200">Bài bỏ gần đây</span>
                <button
                  type="button"
                  onClick={() => setShowDiscards(false)}
                  className="text-xs text-amber-400 hover:text-amber-200"
                >
                  ✕
                </button>
              </div>
              <div className="space-y-1 max-h-44 overflow-y-auto text-xs">
                {recentDiscards.map((c, idx) => (
                  <div
                    key={`${c.id}_${idx}`}
                    className="flex items-center justify-between bg-stone-900/80 px-2 py-1 rounded text-amber-100"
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
      <div className="w-full rounded-xl bg-[#130a04]/85 border border-amber-800/60 shadow-inner overflow-hidden">
        <div className="px-3 py-1 bg-[#26150a]/90 border-b border-amber-800/50 flex items-center justify-between">
          <span className="text-[11px] font-display font-bold uppercase tracking-wider text-amber-300">
            📜 ACTION LOG
          </span>
          <span className="text-[10px] text-amber-200/60">Thời gian thực</span>
        </div>
        <div className="h-[104px] sm:h-[118px] overflow-y-auto px-2.5 py-1.5 space-y-1 text-[11px] leading-snug">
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
