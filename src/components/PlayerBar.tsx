import React from 'react';
import { Color, GameVariant, Piece } from '../types/chess';
import { PIECE_NAMES_VI } from '../engine/constants';
import { formatClock } from '../engine/rules';
import { DataUriMap } from '../vfx/pieceSprites';

interface PlayerBarProps {
  name: string;
  avatar?: string;
  sideColor: Color;
  isActive: boolean;
  isMystery: boolean;
  hiddenCount: number;
  captured: Piece[];
  materialAdvantage: number;
  hideCaptured: boolean;
  variant: GameVariant;
  clockMs: number | null;
  clockRunning: boolean;
  gameOver: boolean;
  pieceUris: DataUriMap;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  name,
  avatar,
  sideColor,
  isActive,
  isMystery,
  hiddenCount,
  captured,
  materialAdvantage,
  hideCaptured,
  variant,
  clockMs,
  clockRunning,
  gameOver,
  pieceUris,
}) => {
  const isTurnNow = isActive && !gameOver;
  const isClockActive = !gameOver && clockRunning && isActive;
  const isLow = clockMs !== null && clockMs <= 20000 && clockMs > 0;

  let clockCls =
    'font-mono text-sm sm:text-base font-bold px-2.5 py-1 rounded-lg bg-stone-950/90 border border-stone-800 text-stone-400 min-w-[74px] text-center tabular-nums';
  if (clockMs === null) {
    clockCls =
      'font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-stone-950/70 border border-stone-800/80 text-stone-500 min-w-[54px] text-center';
  } else if (isLow && isClockActive) {
    clockCls =
      'font-mono text-sm sm:text-base font-bold px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-500/70 text-rose-200 min-w-[74px] text-center tabular-nums animate-pulse';
  } else if (isClockActive) {
    clockCls =
      'font-mono text-sm sm:text-base font-bold px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/60 text-amber-200 min-w-[74px] text-center tabular-nums';
  }

  return (
    <div
      className={`w-full max-w-[680px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border transition-all duration-200 ${
        isTurnNow
          ? 'bg-stone-900/95 border-amber-400/50 shadow-[0_0_16px_rgba(245,158,11,0.14)]'
          : 'bg-stone-950/55 border-stone-800/70'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <div
          className={`w-7 h-7 rounded-lg flex items-center justify-center text-base shrink-0 border ${
            sideColor === 'w'
              ? 'bg-amber-50/95 text-stone-900 border-amber-200'
              : 'bg-stone-800 text-stone-100 border-stone-600'
          }`}
        >
          {avatar ?? (sideColor === 'w' ? '♔' : '♚')}
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`text-sm font-semibold truncate ${isTurnNow ? 'text-amber-50' : 'text-stone-300'}`}>
            {name}
          </span>
          {isTurnNow && (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" title="Đang tới lượt" />
          )}
          {isMystery && (
            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-stone-800/90 text-amber-300/90 border border-stone-700/80 shrink-0">
              {hiddenCount} úp
            </span>
          )}
          {materialAdvantage > 0 && (
            <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
              +{materialAdvantage}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-0.5 flex-wrap justify-end text-sm min-h-[22px] max-w-[160px] sm:max-w-[220px]">
          {captured.map((p, idx) => {
            const keepHidden = (variant === 'mystery' || variant === 'blind_mystery') && hideCaptured && !p.revealed;
            if (keepHidden) {
              return (
                <span
                  key={idx}
                  title="Quân úp bị ăn (giữ kín)"
                  className="inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold bg-stone-800 text-amber-300 border border-amber-500/40"
                >
                  ?
                </span>
              );
            }
            return (
              <img
                key={idx}
                src={pieceUris[p.color][p.realType]}
                alt={PIECE_NAMES_VI[p.realType]}
                title={PIECE_NAMES_VI[p.realType]}
                className="w-4 h-4 sm:w-5 sm:h-5 object-contain"
              />
            );
          })}
        </div>
        <div className={clockCls}>{formatClock(clockMs)}</div>
      </div>
    </div>
  );
};
