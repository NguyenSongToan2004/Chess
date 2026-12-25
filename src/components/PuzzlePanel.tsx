import React from 'react';
import { ChessPuzzle } from '../engine/puzzles';

export type PuzzleStatus = 'solving' | 'wrong' | 'solved';

interface PuzzlePanelProps {
  puzzle: ChessPuzzle;
  puzzleIndex: number;
  totalPuzzles: number;
  solvedCount: number;
  isSolvedBefore: boolean;
  status: PuzzleStatus;
  showHintText: boolean;
  onPrev: () => void;
  onNext: () => void;
  onRetry: () => void;
  onShowHint: () => void;
}

export const PuzzlePanel: React.FC<PuzzlePanelProps> = ({
  puzzle,
  puzzleIndex,
  totalPuzzles,
  solvedCount,
  isSolvedBefore,
  status,
  showHintText,
  onPrev,
  onNext,
  onRetry,
  onShowHint,
}) => {
  const diffCls =
    puzzle.difficulty === 'Dễ'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
      : puzzle.difficulty === 'Vừa'
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
        : 'bg-rose-500/15 text-rose-300 border-rose-500/35';

  return (
    <div className="rounded-xl bg-stone-950/80 border border-amber-500/35 p-3 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-amber-300">
          Thế cờ #{puzzleIndex + 1}/{totalPuzzles}
        </span>
        <div className="flex items-center gap-1.5">
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${diffCls}`}>
            {puzzle.difficulty}
          </span>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-stone-800 text-stone-300 border border-stone-700">
            Đã giải {solvedCount}/{totalPuzzles}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="font-semibold text-stone-100">{puzzle.title}</div>
        {isSolvedBefore && (
          <span className="text-[10px] font-semibold text-emerald-400 shrink-0">Đã hoàn thành</span>
        )}
      </div>

      {status === 'solved' ? (
        <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-2 text-emerald-200 font-semibold text-center">
          Chính xác! Bạn đã giải xong thế cờ này.
        </div>
      ) : status === 'wrong' ? (
        <div className="rounded-lg bg-rose-500/15 border border-rose-500/40 px-2.5 py-1.5 text-rose-200 text-center">
          Chưa phải nước tối ưu — thử lại nhé!
        </div>
      ) : (
        <div className="text-[11px] text-stone-400">
          Tìm nước đi tốt nhất cho bên <strong className="text-stone-200">{puzzle.fen.includes(' b ') ? 'Đen' : 'Trắng'}</strong>.
        </div>
      )}

      {showHintText && (
        <div className="rounded-lg bg-stone-900 border border-stone-700/80 px-2.5 py-1.5 text-[11px] text-amber-200/90 leading-relaxed">
          {puzzle.hint}
        </div>
      )}

      <div className="grid grid-cols-4 gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={onPrev}
          className="py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-medium transition"
        >
          ◀ Trước
        </button>
        <button
          type="button"
          onClick={onShowHint}
          disabled={status === 'solved'}
          className="py-1.5 rounded-lg bg-stone-800 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-medium transition disabled:opacity-40"
        >
          Gợi ý
        </button>
        <button
          type="button"
          onClick={onRetry}
          className="py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-medium transition"
        >
          Thử lại
        </button>
        <button
          type="button"
          onClick={onNext}
          className="py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold transition"
        >
          Tiếp ▶
        </button>
      </div>
    </div>
  );
};
