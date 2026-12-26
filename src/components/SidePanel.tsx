import React, { useEffect, useRef, useState } from 'react';
import { AIDifficulty, BoardTheme, Color, GameMode, GameState, GameVariant, HeadToHeadStats, MatchRecord, OnlineRole, PieceSet, PieceType } from '../types/chess';
import { BOARD_THEMES, PIECE_UNICODE, TIME_CONTROLS } from '../engine/constants';
import { isInCheck } from '../engine/rules';
import { DrawOfferState, OnlinePanel, RematchState } from './OnlinePanel';
import { PuzzlePanel, PuzzleStatus } from './PuzzlePanel';
import { ChessPuzzle } from '../engine/puzzles';

interface SidePanelProps {
  state: GameState;
  variant: GameVariant;
  mode: GameMode;
  boardTheme: BoardTheme;
  pieceSet: PieceSet;
  playerSide: Color;
  aiDifficulty: AIDifficulty;
  timeControl: string;
  vfxEnabled: boolean;
  hideCaptured: boolean;
  showPseudoHints: boolean;
  aiThinking: boolean;
  onlineConnected: boolean;
  onlineRole: OnlineRole;
  myOnlineColor: Color;
  roomCode: string;
  initialRoomCode?: string;
  onlineHint: string;
  myName: string;
  opponentName: string;
  headToHead: HeadToHeadStats;
  vsMatches: MatchRecord[];
  drawState: DrawOfferState;
  rematchState: RematchState;
  puzzle: ChessPuzzle;
  puzzleIndex: number;
  totalPuzzles: number;
  solvedPuzzlesCount: number;
  isCurrentPuzzleSolved: boolean;
  puzzleStatus: PuzzleStatus;
  puzzleShowHint: boolean;
  replayPly: number | null;
  replayPlaying: boolean;
  onReplayPlyChange: (ply: number | null) => void;
  onToggleReplayPlay: () => void;
  onVariantChange: (v: GameVariant) => void;
  onModeChange: (m: GameMode) => void;
  onBoardThemeChange: (t: BoardTheme) => void;
  onPieceSetChange: (ps: PieceSet) => void;
  onPlayerSideChange: (c: Color) => void;
  onAiDifficultyChange: (d: AIDifficulty) => void;
  onTimeControlChange: (tc: string) => void;
  onToggleHideCaptured: (v: boolean) => void;
  onToggleShowHints: (v: boolean) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onOfferDraw: () => void;
  onAcceptDraw: () => void;
  onDeclineDraw: () => void;
  onOfferRematch: () => void;
  onAcceptRematch: () => void;
  onDisconnectOnline: () => void;
  onPuzzlePrev: () => void;
  onPuzzleNext: () => void;
  onPuzzleRetry: () => void;
  onPuzzleHint: () => void;
  onCopyPGN: () => void;
  onCopyFEN: () => void;
}

function computeHiddenPool(state: GameState, color: Color, hideCaptured: boolean) {
  const totals: Record<Exclude<PieceType, 'K'>, number> = { Q: 1, R: 2, B: 2, N: 2, P: 8 };
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (p && p.color === color && p.revealed && p.realType !== 'K') {
        totals[p.realType] = Math.max(0, totals[p.realType] - 1);
      }
    }
  }
  const opp: Color = color === 'w' ? 'b' : 'w';
  for (const p of state.captured[opp]) {
    if (p.realType !== 'K' && (!hideCaptured || p.revealed)) {
      totals[p.realType] = Math.max(0, totals[p.realType] - 1);
    }
  }
  const totalUnknown = totals.Q + totals.R + totals.B + totals.N + totals.P;
  return { totals, totalUnknown };
}

const MODE_OPTIONS: { value: GameMode; label: string }[] = [
  { value: 'ai', label: 'Đấu AI' },
  { value: 'pvp', label: '2 Người' },
  { value: 'online', label: 'Online' },
  { value: 'puzzle', label: 'Giải đố' },
];

const VARIANT_OPTIONS: { value: GameVariant; label: string }[] = [
  { value: 'classic', label: 'Cờ Thường' },
  { value: 'mystery', label: 'Cờ Úp' },
  { value: 'blind_mystery', label: 'Mù Màu' },
];

const AI_DIFFICULTY_OPTIONS: { value: AIDifficulty; label: string }[] = [
  { value: 'easy', label: 'Dễ' },
  { value: 'medium', label: 'Vừa' },
  { value: 'hard', label: 'Khó' },
  { value: 'master', label: 'Cao thủ' },
];

const THEME_KEYS: BoardTheme[] = ['wood', 'emerald', 'slate'];

export const SidePanel: React.FC<SidePanelProps> = ({
  state,
  variant,
  mode,
  boardTheme,
  pieceSet,
  playerSide,
  aiDifficulty,
  timeControl,
  hideCaptured,
  showPseudoHints,
  aiThinking,
  onlineConnected,
  onlineRole,
  myOnlineColor,
  roomCode,
  initialRoomCode,
  onlineHint,
  myName,
  opponentName,
  headToHead,
  vsMatches,
  drawState,
  rematchState,
  puzzle,
  puzzleIndex,
  totalPuzzles,
  solvedPuzzlesCount,
  isCurrentPuzzleSolved,
  puzzleStatus,
  puzzleShowHint,
  replayPly,
  replayPlaying,
  onReplayPlyChange,
  onToggleReplayPlay,
  onVariantChange,
  onModeChange,
  onBoardThemeChange,
  onPieceSetChange,
  onPlayerSideChange,
  onAiDifficultyChange,
  onTimeControlChange,
  onToggleHideCaptured,
  onToggleShowHints,
  onCreateRoom,
  onJoinRoom,
  onOfferDraw,
  onAcceptDraw,
  onDeclineDraw,
  onOfferRematch,
  onAcceptRematch,
  onDisconnectOnline,
  onPuzzlePrev,
  onPuzzleNext,
  onPuzzleRetry,
  onPuzzleHint,
  onCopyPGN,
  onCopyFEN,
}) => {
  const logRef = useRef<HTMLDivElement>(null);
  const [infoTab, setInfoTab] = useState<'log' | 'pool'>('log');
  const [copiedNotation, setCopiedNotation] = useState<'pgn' | 'fen' | null>(null);
  const isMystery = mode !== 'puzzle' && (variant === 'mystery' || variant === 'blind_mystery');
  const inCheck = !state.gameOver && isInCheck(state.board, state.turn);

  useEffect(() => {
    if (!isMystery && infoTab === 'pool') setInfoTab('log');
  }, [isMystery, infoTab]);

  useEffect(() => {
    if (logRef.current && replayPly === null) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [state.moveLog.length, infoTab, replayPly]);

  const statusText = state.gameOver
    ? state.resultText
    : aiThinking
      ? 'AI đang suy nghĩ...'
      : state.turn === 'w'
        ? 'Lượt Trắng đi'
        : 'Lượt Đen đi';

  const whitePool = isMystery ? computeHiddenPool(state, 'w', hideCaptured) : null;
  const blackPool = isMystery ? computeHiddenPool(state, 'b', hideCaptured) : null;

  return (
    <aside className="lg:col-span-4 xl:col-span-4 flex flex-col gap-3">
      {/* Card 1: Trạng thái & Cài đặt ván đấu */}
      <div className="glass-panel rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-800/80">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                state.gameOver
                  ? 'bg-emerald-400'
                  : state.turn === 'w'
                    ? 'bg-amber-300'
                    : 'bg-stone-400'
              }`}
            />
            <span className="text-sm font-bold text-amber-300 truncate">{statusText}</span>
          </div>
          {inCheck && (
            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/50 text-rose-300 text-[11px] font-bold animate-pulse shrink-0">
              CHIẾU TƯỚNG
            </span>
          )}
        </div>

        {/* Segmented Control: Chế độ */}
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-stone-950/80 border border-stone-800/90">
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onModeChange(opt.value)}
                className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
                  mode === opt.value
                    ? 'bg-amber-500 text-stone-950 shadow-sm'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Segmented Control: Thể thức (ẩn khi đang Giải đố) */}
          {mode !== 'puzzle' && (
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-950/80 border border-stone-800/90">
              {VARIANT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onVariantChange(opt.value)}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                    variant === opt.value
                      ? 'bg-stone-800 text-amber-300 border border-amber-500/35 shadow-sm'
                      : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/40 border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {mode === 'puzzle' && (
          <PuzzlePanel
            puzzle={puzzle}
            puzzleIndex={puzzleIndex}
            totalPuzzles={totalPuzzles}
            solvedCount={solvedPuzzlesCount}
            isSolvedBefore={isCurrentPuzzleSolved}
            status={puzzleStatus}
            showHintText={puzzleShowHint}
            onPrev={onPuzzlePrev}
            onNext={onPuzzleNext}
            onRetry={onPuzzleRetry}
            onShowHint={onPuzzleHint}
          />
        )}

        {mode === 'online' && (
          <OnlinePanel
            connected={onlineConnected}
            role={onlineRole}
            myOnlineColor={myOnlineColor}
            isMyTurn={state.turn === myOnlineColor}
            roomCode={roomCode}
            initialRoomCode={initialRoomCode}
            hintMsg={onlineHint}
            gameOver={state.gameOver}
            canOfferDraw={state.moveLog.length > 0}
            drawState={drawState}
            myName={myName}
            opponentName={opponentName}
            headToHead={headToHead}
            vsMatches={vsMatches}
            rematchState={rematchState}
            onCreateRoom={onCreateRoom}
            onJoinRoom={onJoinRoom}
            onOfferDraw={onOfferDraw}
            onAcceptDraw={onAcceptDraw}
            onDeclineDraw={onDeclineDraw}
            onOfferRematch={onOfferRematch}
            onAcceptRematch={onAcceptRematch}
            onDisconnect={onDisconnectOnline}
          />
        )}

        {/* Đồng hồ + Độ khó AI + Bạn cầm + Màu bàn cờ */}
        <div className="flex items-end gap-2 flex-wrap">
          {mode !== 'puzzle' && (
            <div className="flex-1 min-w-[130px]">
              <label htmlFor="timeControlSelect" className="block text-[11px] text-stone-400 mb-1">
                Đồng hồ
              </label>
              <select
                id="timeControlSelect"
                value={timeControl}
                onChange={(e) => onTimeControlChange(e.target.value)}
                className="w-full rounded-lg bg-stone-900 border border-stone-700 text-stone-100 text-xs px-2 py-1.5 focus:outline-none focus:border-amber-500"
              >
                {TIME_CONTROLS.map((tc) => (
                  <option key={tc.value} value={tc.value}>{tc.label}</option>
                ))}
              </select>
            </div>
          )}

          {mode === 'ai' && (
            <div className="w-full">
              <label className="block text-[11px] text-stone-400 mb-1">Độ khó AI</label>
              <div className="grid grid-cols-4 gap-0.5 p-0.5 h-[30px] rounded-lg bg-stone-900 border border-stone-700">
                {AI_DIFFICULTY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onAiDifficultyChange(opt.value)}
                    className={`px-1.5 rounded-md text-[11px] font-semibold transition ${
                      aiDifficulty === opt.value
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'ai' && (
            <div className="w-[104px] shrink-0">
              <label className="block text-[11px] text-stone-400 mb-1">Bạn cầm</label>
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-stone-900 border border-stone-700">
                <button
                  type="button"
                  onClick={() => onPlayerSideChange('w')}
                  className={`py-1 rounded-md text-xs font-semibold transition ${
                    playerSide === 'w' ? 'bg-amber-50 text-stone-950' : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  ♔ Trắng
                </button>
                <button
                  type="button"
                  onClick={() => onPlayerSideChange('b')}
                  className={`py-1 rounded-md text-xs font-semibold transition ${
                    playerSide === 'b' ? 'bg-stone-700 text-white' : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  ♚ Đen
                </button>
              </div>
            </div>
          )}

          <div className="shrink-0">
            <span className="block text-[11px] text-stone-400 mb-1">Quân cờ</span>
            <div className="grid grid-cols-2 gap-1 p-0.5 h-[30px] rounded-lg bg-stone-900 border border-stone-700">
              <button
                type="button"
                onClick={() => onPieceSetChange('classic')}
                className={`px-2 rounded-md text-[11px] font-semibold transition ${
                  pieceSet === 'classic' ? 'bg-amber-500 text-stone-950' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Cổ điển
              </button>
              <button
                type="button"
                onClick={() => onPieceSetChange('custom')}
                className={`px-2 rounded-md text-[11px] font-semibold transition ${
                  pieceSet === 'custom' ? 'bg-stone-700 text-white' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Tượng 3D
              </button>
            </div>
          </div>

          <div className="shrink-0">
            <span className="block text-[11px] text-stone-400 mb-1">Bàn cờ</span>
            <div className="flex items-center gap-1.5 h-[30px] px-1.5 rounded-lg bg-stone-900 border border-stone-700">
              {THEME_KEYS.map((key) => {
                const t = BOARD_THEMES[key];
                const active = boardTheme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    title={t.label}
                    onClick={() => onBoardThemeChange(key)}
                    className={`w-5 h-5 rounded-md overflow-hidden border transition ${
                      active ? 'border-amber-400 scale-110 ring-1 ring-amber-400/60' : 'border-stone-600 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="w-full h-full grid grid-cols-2 grid-rows-2">
                      <span style={{ background: t.light }} />
                      <span style={{ background: t.dark }} />
                      <span style={{ background: t.dark }} />
                      <span style={{ background: t.light }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {isMystery && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-800/80 flex-wrap">
            <label className="flex items-center gap-1.5 text-[11px] text-stone-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hideCaptured}
                onChange={(e) => onToggleHideCaptured(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-amber-500"
              />
              <span>Giữ kín quân úp bị ăn</span>
            </label>
            <label className="flex items-center gap-1.5 text-[11px] text-stone-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showPseudoHints}
                onChange={(e) => onToggleShowHints(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-amber-500"
              />
              <span>Hiện ký hiệu quân giả</span>
            </label>
          </div>
        )}
      </div>

      {/* Card 2: Nhật ký nước đi & Quân ẩn (dạng Tab gọn gàng) */}
      <div className="glass-panel rounded-2xl p-3.5 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
          <div className="flex items-center gap-1 bg-stone-900/90 p-0.5 rounded-lg border border-stone-800">
            <button
              type="button"
              onClick={() => setInfoTab('log')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                infoTab === 'log'
                  ? 'bg-stone-800 text-amber-300 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Nhật ký ({state.moveLog.length})
            </button>
            {isMystery && (
              <button
                type="button"
                onClick={() => setInfoTab('pool')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                  infoTab === 'pool'
                    ? 'bg-stone-800 text-amber-300 shadow-sm'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Quân ẩn
              </button>
            )}
          </div>

          {infoTab === 'log' && (
            <div className="flex items-center gap-1">
              {state.moveLog.length > 0 && (
                <button
                  type="button"
                  title="Copy biên bản PGN"
                  onClick={() => {
                    onCopyPGN();
                    setCopiedNotation('pgn');
                    setTimeout(() => setCopiedNotation(null), 1400);
                  }}
                  className="px-2 h-6 rounded-md text-[10px] font-semibold bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700/80 transition"
                >
                  {copiedNotation === 'pgn' ? 'Đã copy' : 'PGN'}
                </button>
              )}
              <button
                type="button"
                title="Copy chuỗi FEN hiện tại"
                onClick={() => {
                  onCopyFEN();
                  setCopiedNotation('fen');
                  setTimeout(() => setCopiedNotation(null), 1400);
                }}
                className="px-2 h-6 rounded-md text-[10px] font-semibold bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700/80 transition"
              >
                {copiedNotation === 'fen' ? 'Đã copy' : 'FEN'}
              </button>
            </div>
          )}

          {infoTab === 'log' && state.gameOver && state.moveLog.length > 0 && (() => {
            const total = state.moveLog.length;
            const currentPly = replayPly === null ? total : replayPly;
            const atStart = currentPly <= 0;
            const atEnd = replayPly === null;
            return (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title={replayPlaying ? 'Tạm dừng (Phím Space)' : 'Tự động phát lại (Phím Space)'}
                  onClick={onToggleReplayPlay}
                  className={`px-2 h-6 rounded-md text-[10px] font-semibold flex items-center justify-center border transition ${
                    replayPlaying
                      ? 'bg-amber-500 text-stone-950 border-amber-400'
                      : 'bg-stone-900 hover:bg-stone-800 text-amber-300 border-stone-700/80'
                  }`}
                >
                  {replayPlaying ? 'Dừng' : 'Phát'}
                </button>
                <button
                  type="button"
                  title="Đầu ván"
                  disabled={atStart}
                  onClick={() => onReplayPlyChange(0)}
                  className="w-6 h-6 rounded-md text-[11px] flex items-center justify-center bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700/80 disabled:opacity-35 transition"
                >
                  ⏮
                </button>
                <button
                  type="button"
                  title="Lùi 1 nước (←)"
                  disabled={atStart}
                  onClick={() => onReplayPlyChange(Math.max(0, currentPly - 1))}
                  className="w-6 h-6 rounded-md text-[11px] flex items-center justify-center bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700/80 disabled:opacity-35 transition"
                >
                  ◀
                </button>
                <button
                  type="button"
                  title="Tiến 1 nước (→)"
                  disabled={atEnd}
                  onClick={() => onReplayPlyChange(currentPly + 1 >= total ? null : currentPly + 1)}
                  className="w-6 h-6 rounded-md text-[11px] flex items-center justify-center bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700/80 disabled:opacity-35 transition"
                >
                  ▶
                </button>
                <button
                  type="button"
                  title="Về hiện tại"
                  disabled={atEnd}
                  onClick={() => onReplayPlyChange(null)}
                  className="w-6 h-6 rounded-md text-[11px] flex items-center justify-center bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700/80 disabled:opacity-35 transition"
                >
                  ⏭
                </button>
              </div>
            );
          })()}
        </div>

        {infoTab === 'log' && state.gameOver && replayPly !== null && (
          <div className="flex items-center justify-between gap-2 mb-2 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-[11px]">
            <span className="text-amber-200 font-medium">
              Đang xem lại: {replayPly === 0 ? 'Bàn đầu' : `Nước ${replayPly}/${state.moveLog.length}`}
            </span>
            <button
              type="button"
              onClick={() => onReplayPlyChange(null)}
              className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold transition"
            >
              Về hiện tại
            </button>
          </div>
        )}

        {infoTab === 'log' ? (
          <div ref={logRef} className="custom-scroll max-h-60 overflow-y-auto space-y-1 text-xs pr-1">
            {state.moveLog.length === 0 ? (
              <div className="text-stone-500 italic py-4 text-center">
                Chưa có nước đi nào. Chọn quân Trắng để bắt đầu!
              </div>
            ) : (
              state.moveLog.map((item, idx) => {
                const ply = idx + 1;
                const canReplay = state.gameOver;
                const isSelected =
                  canReplay && ((replayPly === null && ply === state.moveLog.length) || replayPly === ply);
                if (!canReplay) {
                  return (
                    <div
                      key={idx}
                      className={`flex items-center gap-2 px-2 py-1 rounded-lg ${
                        item.justRevealed ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-stone-900/50'
                      }`}
                    >
                      <span className="text-stone-500 font-mono w-8 shrink-0">{item.sideLabel}</span>
                      <span className="text-stone-200 truncate">{item.desc}</span>
                    </div>
                  );
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onReplayPlyChange(ply >= state.moveLog.length ? null : ply)}
                    className={`w-full text-left flex items-center gap-2 px-2 py-1 rounded-lg transition cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/20 border border-amber-400/50 text-amber-100'
                        : item.justRevealed
                          ? 'bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/15'
                          : 'bg-stone-900/50 border border-transparent hover:bg-stone-800/70'
                    }`}
                  >
                    <span className="text-stone-500 font-mono w-8 shrink-0">{item.sideLabel}</span>
                    <span className="text-stone-200 truncate">{item.desc}</span>
                  </button>
                );
              })
            )}
          </div>
        ) : (
          whitePool &&
          blackPool && (
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { title: 'Quân Trắng', color: 'w' as Color, pool: whitePool },
                { title: 'Quân Đen', color: 'b' as Color, pool: blackPool },
              ].map(({ title, color, pool }) => (
                <div key={color} className="rounded-xl bg-stone-900/80 border border-stone-800 p-2.5">
                  <div className="font-semibold text-stone-200 mb-1.5 flex items-center justify-between">
                    <span>{title}</span>
                    <span className="text-amber-400 font-bold">{pool.totalUnknown}</span>
                  </div>
                  <div className="flex flex-wrap gap-1 text-[11px] text-stone-300">
                    {pool.totalUnknown === 0 ? (
                      <span className="text-stone-500 italic">Đã lộ hết</span>
                    ) : (
                      (['Q', 'R', 'B', 'N', 'P'] as const).map((t) =>
                        pool.totals[t] > 0 ? (
                          <span key={t} className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-700 text-stone-200">
                            {PIECE_UNICODE[color][t]}×{pool.totals[t]}
                          </span>
                        ) : null
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </aside>
  );
};
