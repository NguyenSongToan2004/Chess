import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AIDifficulty,
  BoardTheme,
  Color,
  FloatingEmote,
  GameMode,
  GameSnapshot,
  GameState,
  GameVariant,
  Move,
  OnlinePayload,
  OnlineRole,
  PieceSet,
  PieceType,
  PlayerProfile,
} from './types/chess';
import {
  AI_EMOTE_REPLIES,
  MATERIAL_POINTS,
  PIECE_NAMES_VI,
  PIECE_UNICODE,
  PIECE_VALUES,
  PSEUDO_SHORT_VI,
} from './engine/constants';
import {
  applyMoveOnBoard,
  coordName,
  countHiddenOnBoard,
  createInitialState,
  createStateFromFEN,
  effectiveType,
  findKing,
  findMoveByUci,
  getAllLegalMoves,
  isInCheck,
  moveToUci,
  needsPromotionPrompt,
  parseTimeControl,
  snapshotState,
} from './engine/rules';
import { pickAIMove } from './engine/ai';
import { CHESS_PUZZLES } from './engine/puzzles';
import { boardToFEN, exportPGN } from './engine/notation';
import { soundEngine } from './audio/soundEngine';
import { createPieceSprites } from './vfx/pieceSprites';
import { VFXEngine } from './vfx/vfxEngine';
import { WebRTCPeer } from './network/webrtcPeer';
import { ChessBoardCanvas, MoveAnim } from './components/ChessBoardCanvas';
import { PlayerBar } from './components/PlayerBar';
import { EmoteBar } from './components/EmoteBar';
import { SidePanel } from './components/SidePanel';
import { DrawOfferState, RematchState } from './components/OnlinePanel';
import { PuzzleStatus } from './components/PuzzlePanel';
import { RulesModal } from './components/RulesModal';
import { ProfileModal } from './components/ProfileModal';
import { BoardSyncSkeleton, FullPageSkeleton } from './components/AppSkeleton';
import {
  loadProfile,
  markPuzzleSolved,
  normalizeOpponentKey,
  recordMatch,
  resetProfileStats,
  saveProfile,
} from './storage/playerProfile';

const HOST_SESSION_KEY = 'co_vua_up_host_session_v1';

interface SavedHostSession {
  roomCode: string;
  variant: GameVariant;
  timeControl: string;
  hostColor: Color;
  snapshot: GameSnapshot;
}

function loadHostSession(): SavedHostSession | null {
  try {
    const raw = sessionStorage.getItem(HOST_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedHostSession;
    if (!parsed?.roomCode || !parsed?.snapshot?.board) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveHostSession(data: SavedHostSession): void {
  try {
    sessionStorage.setItem(HOST_SESSION_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

function clearHostSession(): void {
  try {
    sessionStorage.removeItem(HOST_SESSION_KEY);
  } catch {
    // Ignore
  }
}

export default function App() {
  const [initialRoomCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room')?.trim() ?? '';
  });
  const [savedHostSession] = useState<SavedHostSession | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('room')?.trim()) return null;
    return loadHostSession();
  });

  const [variant, setVariant] = useState<GameVariant>(() => savedHostSession?.variant ?? 'classic');
  const [mode, setMode] = useState<GameMode>(() => {
    if (initialRoomCode || savedHostSession) return 'online';
    return 'ai';
  });
  const [playerSide, setPlayerSide] = useState<Color>('w');
  const [boardTheme, setBoardTheme] = useState<BoardTheme>(() => {
    const saved = localStorage.getItem('co_vua_up_theme');
    return saved === 'wood' || saved === 'emerald' || saved === 'slate' ? saved : 'wood';
  });
  const [confirmNewGame, setConfirmNewGame] = useState<boolean>(false);
  const confirmTimerRef = useRef<number | null>(null);
  const [confirmResign, setConfirmResign] = useState<boolean>(false);
  const resignTimerRef = useRef<number | null>(null);
  const [timeControl, setTimeControl] = useState<string>(() => savedHostSession?.timeControl ?? '300+0');
  const [flippedView, setFlippedView] = useState<boolean>(() => savedHostSession?.hostColor === 'b');
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [vfxEnabled, setVfxEnabled] = useState<boolean>(() => profile.vfxEnabled);
  const [soundOn, setSoundOn] = useState<boolean>(() => {
    soundEngine.enabled = profile.soundOn;
    return profile.soundOn;
  });
  const [pieceSet, setPieceSet] = useState<PieceSet>(() => profile.pieceSet);
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>(() => profile.aiDifficulty);
  const [hintMove, setHintMove] = useState<Move | null>(null);
  const [puzzleIndex, setPuzzleIndex] = useState<number>(0);
  const [puzzleStep, setPuzzleStep] = useState<number>(0);
  const [puzzleStatus, setPuzzleStatus] = useState<PuzzleStatus>('solving');
  const [puzzleShowHint, setPuzzleShowHint] = useState<boolean>(false);
  const [hideCaptured, setHideCaptured] = useState<boolean>(true);
  const [showPseudoHints, setShowPseudoHints] = useState<boolean>(true);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [profileOpen, setProfileOpen] = useState<boolean>(false);
  const [opponentProfile, setOpponentProfile] = useState<{ name: string; avatar: string } | null>(null);
  const profileRef = useRef<PlayerProfile>(profile);
  const recordedGameOverRef = useRef<boolean>(false);
  useEffect(() => { profileRef.current = profile; }, [profile]);

  const [state, setState] = useState<GameState>(() =>
    savedHostSession
      ? { ...savedHostSession.snapshot, history: [] }
      : createInitialState('classic', '300+0')
  );
  const [pendingPromo, setPendingPromo] = useState<Move | null>(null);
  const [showGameOver, setShowGameOver] = useState<boolean>(false);
  const [aiThinking, setAiThinking] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [emotes, setEmotes] = useState<FloatingEmote[]>([]);
  const [redrawSignal, setRedrawSignal] = useState<number>(0);
  const [replayPly, setReplayPly] = useState<number | null>(null);
  const [replayPlaying, setReplayPlaying] = useState<boolean>(false);
  const replayPlyRef = useRef<number | null>(null);
  replayPlyRef.current = replayPly;

  // Online state
  const [onlineRole, setOnlineRole] = useState<OnlineRole>(() => (savedHostSession ? 'host' : null));
  const [hostOnlineColor, setHostOnlineColor] = useState<Color>(() => savedHostSession?.hostColor ?? 'w');
  const [drawState, setDrawState] = useState<DrawOfferState>('idle');
  const [rematchState, setRematchState] = useState<RematchState>('idle');
  const [onlineConnected, setOnlineConnected] = useState<boolean>(false);
  const [roomCode, setRoomCode] = useState<string>(() => savedHostSession?.roomCode ?? '');
  const [initialBootLoading, setInitialBootLoading] = useState<boolean>(true);
  const [syncingOnlineBoard, setSyncingOnlineBoard] = useState<boolean>(() => Boolean(initialRoomCode));
  const syncTimeoutRef = useRef<number | null>(null);
  const [onlineHint, setOnlineHint] = useState<string>(
    savedHostSession
      ? `Đã khôi phục phòng ${savedHostSession.roomCode}. Đang chờ đối thủ kết nối lại...`
      : 'Tạo phòng để lấy mã 4 số hoặc link mời, gửi cho bạn bè để chơi ngay!'
  );

  const vfxEngine = useMemo(() => new VFXEngine(), []);
  const { sprites, uris: pieceUris } = useMemo(
    () => createPieceSprites(pieceSet, () => setRedrawSignal((n) => n + 1)),
    [pieceSet]
  );

  const animRef = useRef<MoveAnim | null>(null);
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;
  const variantRef = useRef(variant);
  variantRef.current = variant;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const playerSideRef = useRef(playerSide);
  playerSideRef.current = playerSide;
  const aiDifficultyRef = useRef(aiDifficulty);
  aiDifficultyRef.current = aiDifficulty;
  const timeControlRef = useRef(timeControl);
  timeControlRef.current = timeControl;
  const flippedRef = useRef(flippedView);
  flippedRef.current = flippedView;
  const vfxEnabledRef = useRef(vfxEnabled);
  vfxEnabledRef.current = vfxEnabled;
  const onlineConnectedRef = useRef(onlineConnected);
  onlineConnectedRef.current = onlineConnected;
  const onlineRoleRef = useRef(onlineRole);
  onlineRoleRef.current = onlineRole;
  const hostOnlineColorRef = useRef<Color>(hostOnlineColor);
  hostOnlineColorRef.current = hostOnlineColor;

  const toastTimerRef = useRef<number | null>(null);
  const aiTimerRef = useRef<number | null>(null);
  const gameOverTimerRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(performance.now());
  const lastLowBeepRef = useRef<number>(-1);
  const emoteIdRef = useRef<number>(1);
  const peerRef = useRef<WebRTCPeer | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2400);
  }, []);

  const launchEmote = useCallback((icon: string, label: string, fromTop = false) => {
    const id = emoteIdRef.current++;
    const em: FloatingEmote = {
      id,
      icon,
      label,
      leftPct: 24 + Math.random() * 52,
      topPct: fromTop ? 18 : 74,
    };
    setEmotes((prev) => [...prev, em]);
    soundEngine.play('emote');
    window.setTimeout(() => {
      setEmotes((prev) => prev.filter((x) => x.id !== id));
    }, 2200);
  }, []);

  const commitMove = useCallback(
    (move: Move, promoChoice: PieceType | null = null, fromRemote = false) => {
      const curr = stateRef.current;
      const movingOrig = curr.board[move.fromR][move.fromC];
      if (!movingOrig || curr.gameOver) return;

      const snap = snapshotState(curr);
      const wasHidden = !movingOrig.revealed;
      const pseudoUsed = effectiveType(movingOrig);
      const { nextBoard, captured, justRevealed, promotedTo, castleCornerRevealed, movedPiece } =
        applyMoveOnBoard(curr.board, move, promoChoice);

      const prevColor = curr.turn;
      const nextTurn: Color = prevColor === 'w' ? 'b' : 'w';
      const nextCaptured = {
        w: prevColor === 'w' && captured ? [...curr.captured.w, captured] : curr.captured.w.slice(),
        b: prevColor === 'b' && captured ? [...curr.captured.b, captured] : curr.captured.b.slice(),
      };

      const nextEnPassant = move.isDoublePawn
        ? { r: (move.fromR + move.toR) / 2, c: move.fromC, pawnR: move.toR, pawnC: move.toC }
        : null;

      let nextClocks = curr.clocks ? { ...curr.clocks } : null;
      let nextClockRunning = curr.clockRunning;
      if (nextClocks) {
        const tc = parseTimeControl(timeControlRef.current);
        if (nextClockRunning && tc.incMs > 0 && !fromRemote) {
          nextClocks[prevColor] += tc.incMs;
        }
        nextClockRunning = true;
        lastTickRef.current = performance.now();
        lastLowBeepRef.current = -1;
      }

      if (modeRef.current === 'online' && onlineConnectedRef.current && !fromRemote) {
        peerRef.current?.send({
          type: 'move',
          move,
          promoChoice,
          clocks: nextClocks ? { ...nextClocks } : null,
        });
      }

      const kingCaptured = !!(captured && captured.realType === 'K');
      const isSpyReveal = variantRef.current === 'blind_mystery' && justRevealed && movedPiece.color !== prevColor;
      const enemyInCheck = !kingCaptured && isInCheck(nextBoard, nextTurn);
      const enemyMoves = kingCaptured
        ? []
        : getAllLegalMoves({ board: nextBoard, turn: nextTurn, enPassant: nextEnPassant }, nextTurn);
      const checkKingPos = enemyInCheck ? findKing(nextBoard, nextTurn) : null;

      const moveNum = Math.floor(curr.moveLog.length / 2) + 1;
      const sideLabel = prevColor === 'w' ? `${moveNum}.` : `${moveNum}...`;
      let desc = '';
      if (move.isCastle) {
        desc = move.isCastle === 'K' ? 'O-O' : 'O-O-O';
        if (castleCornerRevealed) desc += ` [Góc lật: ${PIECE_NAMES_VI[castleCornerRevealed]}]`;
      } else {
        const fromSq = coordName(move.fromR, move.fromC);
        const toSq = coordName(move.toR, move.toC);
        const sep = captured ? '×' : '→';
        const prefix = wasHidden
          ? `?(${PSEUDO_SHORT_VI[pseudoUsed]})`
          : PIECE_UNICODE[movedPiece.color][movedPiece.realType];
        desc = `${prefix} ${fromSq}${sep}${toSq}`;
        if (justRevealed) {
          const realSideVi = movedPiece.color === 'w' ? 'Trắng' : 'Đen';
          const spyTag = isSpyReveal ? ' [GIÁN ĐIỆP]' : '';
          desc += ` [Lật: ${PIECE_NAMES_VI[movedPiece.realType]} ${
            variantRef.current === 'blind_mystery' ? realSideVi + ' ' : ''
          }${PIECE_UNICODE[movedPiece.color][movedPiece.realType]}${spyTag}]`;
        }
        if (promotedTo) desc += ` =${PIECE_NAMES_VI[promotedTo]}`;
      }
      const checkmate = !kingCaptured && enemyInCheck && enemyMoves.length === 0;
      const stalemate = !kingCaptured && !enemyInCheck && enemyMoves.length === 0;
      if (kingCaptured) desc += ' [ĂN VUA]';
      else if (checkmate) desc += ' #';
      else if (enemyInCheck) desc += ' +';

      const gameOver = kingCaptured || checkmate || stalemate;
      const winner: Color | 'draw' | null =
        kingCaptured || checkmate ? prevColor : stalemate ? 'draw' : null;
      const resultText = kingCaptured
        ? prevColor === 'w'
          ? 'Trắng đã trực tiếp ăn Vua Đen và giành chiến thắng!'
          : 'Đen đã trực tiếp ăn Vua Trắng và giành chiến thắng!'
        : checkmate
          ? prevColor === 'w'
            ? 'Chiếu bí! Trắng giành chiến thắng!'
            : 'Chiếu bí! Đen giành chiến thắng!'
          : stalemate
            ? 'Hòa cờ (Bí nước đi hợp lệ — Stalemate)!'
            : '';

      const nextState: GameState = {
        board: nextBoard,
        turn: nextTurn,
        enPassant: nextEnPassant,
        captured: nextCaptured,
        moveLog: [...curr.moveLog, { sideLabel, color: prevColor, desc, justRevealed, captured: !!captured }],
        lastMove: { fromR: move.fromR, fromC: move.fromC, toR: move.toR, toC: move.toC },
        history: [...curr.history, snap],
        clocks: nextClocks,
        clockRunning: gameOver ? false : nextClockRunning,
        gameOver,
        resultText,
        winner,
      };

      stateRef.current = nextState;
      setState(nextState);
      setHintMove(null);
      setDrawState('idle');

      animRef.current = {
        fromR: move.fromR,
        fromC: move.fromC,
        toR: move.toR,
        toC: move.toC,
        piece: { ...movedPiece },
        wasHidden,
        isKnightLeap: movedPiece.realType === 'N' || (wasHidden && pseudoUsed === 'N'),
        startTime: performance.now(),
        duration: wasHidden ? 260 : movedPiece.realType === 'N' ? 230 : 175,
      };

      // Coordinates for VFX (estimate square from canvas width ~600 fallback)
      const boardEl = document.querySelector('canvas');
      const boardSize = boardEl ? boardEl.getBoundingClientRect().width : 560;
      const sq = boardSize / 8;
      const toXY = (r: number, c: number) => ({
        x: (flippedRef.current ? 7 - c : c) * sq + sq / 2,
        y: (flippedRef.current ? 7 - r : r) * sq + sq / 2,
      });
      const fPt = toXY(move.fromR, move.fromC);
      const tPt = toXY(move.toR, move.toC);

      if (kingCaptured || checkmate) {
        showToast(
          checkmate
            ? prevColor === 'w'
              ? 'CHIẾU BÍ! TRẮNG CHIẾN THẮNG!'
              : 'CHIẾU BÍ! ĐEN CHIẾN THẮNG!'
            : prevColor === 'w'
              ? 'TRẮNG HẠ GỤC VUA ĐEN!'
              : 'ĐEN HẠ GỤC VUA TRẮNG!'
        );
        if (checkKingPos) {
          const kPt = toXY(checkKingPos.r, checkKingPos.c);
          vfxEngine.triggerKingCapture(kPt.x, kPt.y, sq);
        } else {
          vfxEngine.triggerKingCapture(tPt.x, tPt.y, sq);
        }
        soundEngine.play('kingkill');
        if (gameOverTimerRef.current) window.clearTimeout(gameOverTimerRef.current);
        gameOverTimerRef.current = window.setTimeout(() => setShowGameOver(true), 850);
      } else if (stalemate) {
        soundEngine.play('royal');
        setShowGameOver(true);
      } else {
        if (isSpyReveal) {
          const who = prevColor === 'w' ? 'Trắng' : 'Đen';
          showToast(
            `GIÁN ĐIỆP! ${who} mở ${coordName(move.fromR, move.fromC)} → Ra ${PIECE_NAMES_VI[movedPiece.realType]} ${
              movedPiece.color === 'w' ? 'TRẮNG' : 'ĐEN'
            }!`
          );
        } else if (justRevealed) {
          const who = prevColor === 'w' ? 'Trắng' : 'Đen';
          const suf = variantRef.current === 'blind_mystery' ? (movedPiece.color === 'w' ? ' Trắng' : ' Đen') : '';
          showToast(
            `${who} mở ${coordName(move.fromR, move.fromC)} → Lật ra ${PIECE_NAMES_VI[movedPiece.realType]}${suf} ${
              PIECE_UNICODE[movedPiece.color][movedPiece.realType]
            }!`
          );
        } else if (castleCornerRevealed) {
          showToast(`${prevColor === 'w' ? 'Trắng' : 'Đen'} nhập thành → Quân góc lật ra ${PIECE_NAMES_VI[castleCornerRevealed]}!`);
        }

        if (vfxEnabledRef.current) {
          const cPt = checkKingPos ? toXY(checkKingPos.r, checkKingPos.c) : null;
          vfxEngine.triggerPieceSkill(
            movedPiece.realType,
            fPt.x,
            fPt.y,
            tPt.x,
            tPt.y,
            sq,
            !!captured,
            justRevealed,
            !!promotedTo,
            cPt
          );
        }

        if (isSpyReveal) soundEngine.play('spy');
        else soundEngine.playElemental(vfxEnabledRef.current, movedPiece.realType, !!captured, !!promotedTo, enemyInCheck, justRevealed || !!castleCornerRevealed);

        if (modeRef.current === 'ai') {
          const aiColor: Color = playerSideRef.current === 'w' ? 'b' : 'w';
          const aiIsTop = (flippedRef.current ? 'w' : 'b') === aiColor;
          if (isSpyReveal && prevColor === aiColor) {
            window.setTimeout(() => launchEmote('😱', 'Ôi gián điệp!!', aiIsTop), 280);
          } else if (isSpyReveal && prevColor === playerSideRef.current) {
            window.setTimeout(() => launchEmote('😂', 'Quân của ta haha!', aiIsTop), 280);
          } else if (prevColor === aiColor && (enemyInCheck || (captured && PIECE_VALUES[captured.realType] >= 500))) {
            window.setTimeout(() => launchEmote('⚡', enemyInCheck ? 'Chiếu tướng!' : 'Ăn gọn!', aiIsTop), 260);
          } else if (prevColor === playerSideRef.current && captured && PIECE_VALUES[captured.realType] >= 500 && Math.random() < 0.6) {
            window.setTimeout(() => launchEmote('😱', 'Á đau quá!', aiIsTop), 320);
          }
        }
      }

      setRedrawSignal((n) => n + 1);
    },
    [launchEmote, showToast, vfxEngine]
  );

  const startNewGame = useCallback(
    (
      nextVariant: GameVariant = variantRef.current,
      nextMode: GameMode = modeRef.current,
      nextSide: Color = playerSideRef.current,
      nextTc: string = timeControlRef.current,
      syncOnline = false,
      overrideHostColor?: Color
    ) => {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      if (gameOverTimerRef.current) window.clearTimeout(gameOverTimerRef.current);
      setAiThinking(false);
      setPendingPromo(null);
      setShowGameOver(false);
      setDrawState('idle');
      setRematchState('idle');
      setHintMove(null);
      setConfirmResign(false);
      animRef.current = null;
      vfxEngine.clear();
      lastLowBeepRef.current = -1;

      const fresh = createInitialState(nextVariant, nextTc);
      stateRef.current = fresh;
      setState(fresh);

      if (nextMode === 'online' && onlineConnectedRef.current) {
        const hCol = overrideHostColor ?? hostOnlineColorRef.current;
        if (overrideHostColor) {
          setHostOnlineColor(overrideHostColor);
          hostOnlineColorRef.current = overrideHostColor;
        }
        const myCol: Color = onlineRoleRef.current === 'host' ? hCol : hCol === 'w' ? 'b' : 'w';
        setFlippedView(myCol === 'b');
        if (syncOnline || onlineRoleRef.current === 'host') {
          peerRef.current?.send({
            type: 'init',
            variant: nextVariant,
            timeControl: nextTc,
            board: fresh.board,
            hostColor: hCol,
          });
        }
      } else {
        setFlippedView(nextMode === 'ai' && nextSide === 'b');
      }
      setRedrawSignal((n) => n + 1);
    },
    [vfxEngine]
  );

  // AI turn trigger
  useEffect(() => {
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    if (state.gameOver || mode !== 'ai' || state.turn === playerSide) {
      setAiThinking(false);
      return;
    }
    setAiThinking(true);
    aiTimerRef.current = window.setTimeout(() => {
      const mv = pickAIMove(stateRef.current, variantRef.current, aiDifficultyRef.current);
      setAiThinking(false);
      if (mv) commitMove(mv, 'Q');
    }, 420);
    return () => {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    };
  }, [state.turn, state.gameOver, state.moveLog.length, mode, playerSide, commitMove]);

  // Clock ticker
  useEffect(() => {
    if (!state.clocks || !state.clockRunning || state.gameOver) return;
    lastTickRef.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = now - lastTickRef.current;
      lastTickRef.current = now;
      setState((prev) => {
        if (!prev.clocks || !prev.clockRunning || prev.gameOver) return prev;
        const nextMs = Math.max(0, prev.clocks[prev.turn] - dt);
        const secLeft = Math.ceil(nextMs / 1000);
        if (secLeft <= 10 && secLeft > 0 && secLeft !== lastLowBeepRef.current) {
          lastLowBeepRef.current = secLeft;
          soundEngine.play('tick');
        }
        const nextClocks = { ...prev.clocks, [prev.turn]: nextMs };
        if (nextMs <= 0) {
          soundEngine.play('kingkill');
          setShowGameOver(true);
          return {
            ...prev,
            clocks: nextClocks,
            clockRunning: false,
            gameOver: true,
            winner: prev.turn === 'w' ? 'b' : 'w',
            resultText:
              prev.turn === 'w'
                ? 'Trắng hết giờ! Đen giành chiến thắng theo thời gian!'
                : 'Đen hết giờ! Trắng giành chiến thắng theo thời gian!',
          };
        }
        return { ...prev, clocks: nextClocks };
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [state.clockRunning, state.gameOver, state.turn]);

  const applyAgreedDraw = useCallback(() => {
    soundEngine.play('royal');
    setPendingPromo(null);
    setAiThinking(false);
    setConfirmResign(false);
    setDrawState('idle');
    setHintMove(null);
    setShowGameOver(true);
    setState((prev) => {
      if (prev.gameOver) return prev;
      return {
        ...prev,
        clockRunning: false,
        gameOver: true,
        winner: 'draw',
        resultText: 'Hai bên đã đồng ý hòa cờ!',
      };
    });
  }, []);

  const applyResign = useCallback((resigningSide: Color) => {
    const winner: Color = resigningSide === 'w' ? 'b' : 'w';
    const loserLabel = resigningSide === 'w' ? 'Trắng' : 'Đen';
    const winnerLabel = winner === 'w' ? 'Trắng' : 'Đen';
    soundEngine.play('kingkill');
    setPendingPromo(null);
    setAiThinking(false);
    setConfirmResign(false);
    setShowGameOver(true);
    setState((prev) => {
      if (prev.gameOver) return prev;
      return {
        ...prev,
        clockRunning: false,
        gameOver: true,
        winner,
        resultText: `${loserLabel} đã đầu hàng! ${winnerLabel} giành chiến thắng!`,
      };
    });
  }, []);

  const clearSyncingBoard = useCallback(() => {
    setSyncingOnlineBoard(false);
    if (syncTimeoutRef.current) {
      window.clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }
  }, []);

  // Hiệu ứng Skeleton ngắn gọn khi tải / load lại trang
  useEffect(() => {
    const t = window.setTimeout(() => setInitialBootLoading(false), 350);
    return () => window.clearTimeout(t);
  }, []);

  // Online Firebase room lifecycle
  const ensurePeer = useCallback(() => {
    if (!peerRef.current) {
      peerRef.current = new WebRTCPeer({
        onOpen: () => {
          setOnlineConnected(true);
          onlineConnectedRef.current = true;
          setRematchState('idle');
          const hCol = hostOnlineColorRef.current;
          const myCol: Color = onlineRoleRef.current === 'host' ? hCol : hCol === 'w' ? 'b' : 'w';
          setFlippedView(myCol === 'b');
          showToast('Đã kết nối phòng Online thành công');
          soundEngine.play('royal');
          peerRef.current?.send({
            type: 'profile',
            name: profileRef.current.name,
            avatar: profileRef.current.avatar,
          });
          if (onlineRoleRef.current === 'host') {
            if (stateRef.current.moveLog.length > 0 || stateRef.current.gameOver) {
              // Đối thủ hoặc chủ phòng vừa tải lại trang giữa ván -> đồng bộ nguyên trạng thái hiện tại
              peerRef.current?.send({
                type: 'sync_state',
                variant: variantRef.current,
                timeControl: timeControlRef.current,
                hostColor: hCol,
                snapshot: snapshotState(stateRef.current),
              });
            } else {
              setHostOnlineColor('w');
              hostOnlineColorRef.current = 'w';
              startNewGame(variantRef.current, 'online', playerSideRef.current, timeControlRef.current, true, 'w');
            }
          } else if (stateRef.current.moveLog.length > 0 || stateRef.current.gameOver) {
            // Nếu chủ phòng vừa F5 quay lại, khách cũng gửi trạng thái mới nhất để chủ phòng đồng bộ nếu có nước mới
            peerRef.current?.send({
              type: 'sync_state',
              variant: variantRef.current,
              timeControl: timeControlRef.current,
              hostColor: hCol,
              snapshot: snapshotState(stateRef.current),
            });
          }
        },
        onClose: () => {
          setOnlineConnected(false);
          onlineConnectedRef.current = false;
          setRematchState('idle');
          showToast('Đối thủ tạm mất kết nối — đang chờ quay lại...');
        },
        onMessage: (msg: OnlinePayload) => {
          if (msg.type === 'init') {
            setVariant(msg.variant);
            setTimeControl(msg.timeControl);
            const hCol: Color = msg.hostColor ?? 'w';
            setHostOnlineColor(hCol);
            hostOnlineColorRef.current = hCol;
            const myCol: Color = onlineRoleRef.current === 'host' ? hCol : hCol === 'w' ? 'b' : 'w';
            setFlippedView(myCol === 'b');
            const fresh = createInitialState(msg.variant, msg.timeControl);
            fresh.board = msg.board;
            stateRef.current = fresh;
            setState(fresh);
            setShowGameOver(false);
            setPendingPromo(null);
            setRematchState('idle');
            setConfirmResign(false);
            clearSyncingBoard();
            showToast('Đã bắt đầu ván mới');
          } else if (msg.type === 'sync_state') {
            clearSyncingBoard();
            const incomingMoves = msg.snapshot.moveLog.length;
            const localMoves = stateRef.current.moveLog.length;
            const shouldApply =
              incomingMoves > localMoves ||
              (incomingMoves === localMoves && (msg.snapshot.gameOver || onlineRoleRef.current === 'guest'));
            if (!shouldApply) return;
            setVariant(msg.variant);
            setTimeControl(msg.timeControl);
            setHostOnlineColor(msg.hostColor);
            hostOnlineColorRef.current = msg.hostColor;
            const myCol: Color = onlineRoleRef.current === 'host' ? msg.hostColor : msg.hostColor === 'w' ? 'b' : 'w';
            setFlippedView(myCol === 'b');
            const restored: GameState = { ...msg.snapshot, history: [] };
            stateRef.current = restored;
            setState(restored);
            setShowGameOver(restored.gameOver);
            setPendingPromo(null);
            setRematchState('idle');
            setConfirmResign(false);
            showToast('Đã đồng bộ lại bàn cờ hiện tại');
          } else if (msg.type === 'move') {
            if (msg.clocks && stateRef.current.clocks) {
              stateRef.current = { ...stateRef.current, clocks: msg.clocks };
            }
            commitMove(msg.move, msg.promoChoice, true);
          } else if (msg.type === 'emote') {
            launchEmote(msg.icon, msg.label, true);
          } else if (msg.type === 'profile') {
            setOpponentProfile({ name: msg.name, avatar: msg.avatar });
          } else if (msg.type === 'resign') {
            applyResign(msg.side);
          } else if (msg.type === 'draw_offer') {
            setDrawState('received');
            showToast('Đối thủ đề nghị hòa cờ');
            soundEngine.play('emote');
          } else if (msg.type === 'draw_accept') {
            applyAgreedDraw();
          } else if (msg.type === 'draw_decline') {
            setDrawState('idle');
            showToast('Đối thủ từ chối đề nghị hòa');
          } else if (msg.type === 'rematch_offer') {
            setRematchState('received');
            showToast('Đối thủ mời tái đấu (đổi bên)');
            soundEngine.play('emote');
          } else if (msg.type === 'rematch_accept') {
            const nextHostCol: Color = hostOnlineColorRef.current === 'w' ? 'b' : 'w';
            setHostOnlineColor(nextHostCol);
            hostOnlineColorRef.current = nextHostCol;
            setRematchState('idle');
            if (onlineRoleRef.current === 'host') {
              startNewGame(variantRef.current, 'online', playerSideRef.current, timeControlRef.current, true, nextHostCol);
            }
          }
        },
      });
    }
    return peerRef.current;
  }, [applyAgreedDraw, applyResign, clearSyncingBoard, commitMove, launchEmote, showToast, startNewGame]);

  useEffect(() => () => peerRef.current?.close(false), []);

  // Lưu trạng thái phòng chủ vào sessionStorage để F5 không bị mất phòng
  useEffect(() => {
    if (mode === 'online' && onlineRole === 'host' && roomCode) {
      saveHostSession({
        roomCode,
        variant,
        timeControl,
        hostColor: hostOnlineColor,
        snapshot: snapshotState(state),
      });
    }
  }, [mode, onlineRole, roomCode, variant, timeControl, hostOnlineColor, state]);

  // Tự động khôi phục phòng nếu chủ phòng vừa F5
  useEffect(() => {
    if (!savedHostSession) return;
    const timer = window.setTimeout(() => {
      ensurePeer()
        .rejoinAsHost(savedHostSession.roomCode)
        .catch(() => {
          clearHostSession();
          setOnlineRole(null);
          onlineRoleRef.current = null;
          setRoomCode('');
          setOnlineHint('Phòng cũ đã hết hạn. Hãy tạo phòng mới!');
        });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [savedHostSession, ensurePeer]);

  const handleBoardThemeChange = (t: BoardTheme) => {
    setBoardTheme(t);
    try { localStorage.setItem('co_vua_up_theme', t); } catch { /* noop */ }
  };

  const handleDisconnectOnline = () => {
    clearHostSession();
    peerRef.current?.close(true);
    setOnlineConnected(false);
    setOnlineRole(null);
    onlineRoleRef.current = null;
    setHostOnlineColor('w');
    setDrawState('idle');
    setRematchState('idle');
    setOpponentProfile(null);
    setRoomCode('');
    clearSyncingBoard();
    setOnlineHint('Đã thoát phòng Online.');
  };

  const myOnlineColor: Color =
    onlineRole === 'host' ? hostOnlineColor : hostOnlineColor === 'w' ? 'b' : 'w';

  const handleOfferDraw = () => {
    if (mode !== 'online' || !onlineConnected || state.gameOver || state.moveLog.length === 0) return;
    setDrawState('sent');
    peerRef.current?.send({ type: 'draw_offer' });
    showToast('Đã gửi đề nghị hòa cờ');
  };

  const handleAcceptDraw = () => {
    if (mode !== 'online' || !onlineConnected || state.gameOver) return;
    peerRef.current?.send({ type: 'draw_accept' });
    applyAgreedDraw();
  };

  const handleDeclineDraw = () => {
    if (mode !== 'online' || !onlineConnected) return;
    setDrawState('idle');
    peerRef.current?.send({ type: 'draw_decline' });
  };

  const handleAiDifficultyChange = (nextDiff: AIDifficulty) => {
    setAiDifficulty(nextDiff);
    setProfile((prev) => {
      const updated = { ...prev, aiDifficulty: nextDiff };
      saveProfile(updated);
      return updated;
    });
  };

  const loadPuzzle = useCallback(
    (idx: number) => {
      const safeIdx = ((idx % CHESS_PUZZLES.length) + CHESS_PUZZLES.length) % CHESS_PUZZLES.length;
      const puz = CHESS_PUZZLES[safeIdx];
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      if (gameOverTimerRef.current) window.clearTimeout(gameOverTimerRef.current);
      setPuzzleIndex(safeIdx);
      setPuzzleStep(0);
      setPuzzleStatus('solving');
      setPuzzleShowHint(false);
      setHintMove(null);
      setPendingPromo(null);
      setShowGameOver(false);
      animRef.current = null;
      vfxEngine.clear();
      const fresh = createStateFromFEN(puz.fen);
      stateRef.current = fresh;
      setState(fresh);
      setFlippedView(fresh.turn === 'b');
      setRedrawSignal((n) => n + 1);
    },
    [vfxEngine]
  );

  const handlePuzzleMove = useCallback(
    (mv: Move, promo: PieceType | null = null) => {
      const puz = CHESS_PUZZLES[puzzleIndex];
      if (!puz || puzzleStatus === 'solved') return;
      const expectedUci = puz.solution[puzzleStep];
      const playedUci = moveToUci(mv, promo);
      const isMatch =
        playedUci === expectedUci ||
        (!promo && expectedUci.length === 5 && playedUci === expectedUci.slice(0, 4));

      if (!isMatch) {
        setPuzzleStatus('wrong');
        soundEngine.play('spy');
        showToast('Chưa đúng — thử nước khác nhé!');
        return;
      }

      const finalPromo =
        promo ?? (expectedUci.length === 5 ? (expectedUci[4].toUpperCase() as PieceType) : null);
      commitMove(mv, finalPromo);
      const nextStep = puzzleStep + 1;

      if (nextStep >= puz.solution.length) {
        setPuzzleStep(nextStep);
        setPuzzleStatus('solved');
        setProfile((prev) => markPuzzleSolved(prev, puz.id));
        soundEngine.play('royal');
        showToast('Chính xác! Đã giải xong thế cờ.');
        return;
      }

      // Auto-play opponent's forced reply
      setPuzzleStep(nextStep + 1);
      setPuzzleStatus('solving');
      const replyUci = puz.solution[nextStep];
      window.setTimeout(() => {
        const found = findMoveByUci(stateRef.current, replyUci);
        if (found) {
          commitMove(found.move, found.promo);
        }
      }, 380);
    },
    [commitMove, puzzleIndex, puzzleStatus, puzzleStep, showToast]
  );

  const handleCopyText = useCallback(
    (text: string, label: string) => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      showToast(`Đã copy ${label}`);
    },
    [showToast]
  );

  const handleRequestHint = () => {
    if (mode === 'online' || state.gameOver || !canInteract) return;
    if (mode === 'puzzle') {
      const puz = CHESS_PUZZLES[puzzleIndex];
      const expected = puz?.solution[puzzleStep];
      setPuzzleShowHint(true);
      if (expected) {
        const found = findMoveByUci(stateRef.current, expected);
        if (found) setHintMove(found.move);
      }
      return;
    }
    const mv = pickAIMove(stateRef.current, variantRef.current, 'hard');
    if (mv) {
      setHintMove(mv);
      showToast(`Gợi ý: ${coordName(mv.fromR, mv.fromC)} → ${coordName(mv.toR, mv.toC)}`);
    }
  };

  const handleOfferRematch = () => {
    if (mode !== 'online' || !onlineConnected) return;
    setRematchState('sent');
    peerRef.current?.send({ type: 'rematch_offer' });
    showToast('Đã gửi lời mời tái đấu...');
  };

  const handleAcceptRematch = () => {
    if (mode !== 'online' || !onlineConnected) return;
    const nextHostCol: Color = hostOnlineColorRef.current === 'w' ? 'b' : 'w';
    setHostOnlineColor(nextHostCol);
    hostOnlineColorRef.current = nextHostCol;
    setRematchState('idle');
    peerRef.current?.send({ type: 'rematch_accept' });
    if (onlineRoleRef.current === 'host') {
      startNewGame(variantRef.current, 'online', playerSideRef.current, timeControlRef.current, true, nextHostCol);
    }
  };

  const handleResignClick = () => {
    if (state.gameOver || state.moveLog.length === 0) return;
    if (!confirmResign) {
      setConfirmResign(true);
      if (resignTimerRef.current) window.clearTimeout(resignTimerRef.current);
      resignTimerRef.current = window.setTimeout(() => setConfirmResign(false), 3000);
      return;
    }
    setConfirmResign(false);
    if (resignTimerRef.current) window.clearTimeout(resignTimerRef.current);
    const sideToResign: Color =
      mode === 'ai' ? playerSide : mode === 'online' ? myOnlineColor : state.turn;
    if (mode === 'online' && onlineConnected) {
      peerRef.current?.send({ type: 'resign', side: sideToResign });
    }
    applyResign(sideToResign);
  };

  // Tự động ghi nhận kết quả ván đấu (AI / Online) vào localStorage
  useEffect(() => {
    if (!state.gameOver) {
      recordedGameOverRef.current = false;
      return;
    }
    if (recordedGameOverRef.current || mode === 'pvp' || mode === 'puzzle') return;
    recordedGameOverRef.current = true;

    const mySide: Color | null =
      mode === 'ai' ? playerSide : onlineRole ? myOnlineColor : null;
    if (!mySide) return;

    const result: 'win' | 'loss' | 'draw' =
      state.winner === 'draw' || state.winner === null
        ? 'draw'
        : state.winner === mySide
          ? 'win'
          : 'loss';

    const opponentName =
      mode === 'ai' ? 'AI' : opponentProfile?.name || 'Đối thủ Online';

    setProfile((prev) =>
      recordMatch(prev, {
        variant,
        mode,
        opponent: opponentName,
        result,
        moves: state.moveLog.length,
      })
    );
  }, [state.gameOver, state.winner, state.moveLog.length, mode, playerSide, onlineRole, myOnlineColor, variant, opponentProfile]);

  const handleSaveIdentity = (
    name: string,
    avatar: string,
    nextVfx: boolean,
    nextSound: boolean,
    nextPieceSet: PieceSet
  ) => {
    setVfxEnabled(nextVfx);
    if (!nextVfx) vfxEngine.clear();
    setSoundOn(nextSound);
    soundEngine.enabled = nextSound;
    setPieceSet(nextPieceSet);
    setProfile((prev) => {
      const updated = {
        ...prev,
        name,
        avatar,
        vfxEnabled: nextVfx,
        soundOn: nextSound,
        pieceSet: nextPieceSet,
      };
      saveProfile(updated);
      return updated;
    });
    if (mode === 'online' && onlineConnected) {
      peerRef.current?.send({ type: 'profile', name, avatar });
    }
  };

  const handlePieceSetChange = (nextPieceSet: PieceSet) => {
    setPieceSet(nextPieceSet);
    setProfile((prev) => {
      const updated = { ...prev, pieceSet: nextPieceSet };
      saveProfile(updated);
      return updated;
    });
  };

  const toggleVfx = useCallback(() => {
    setVfxEnabled((prev) => {
      const next = !prev;
      if (!next) vfxEngine.clear();
      setProfile((p) => {
        const updated = { ...p, vfxEnabled: next };
        saveProfile(updated);
        return updated;
      });
      return next;
    });
  }, [vfxEngine]);

  const toggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      soundEngine.enabled = next;
      if (next) soundEngine.play('emote');
      setProfile((p) => {
        const updated = { ...p, soundOn: next };
        saveProfile(updated);
        return updated;
      });
      return next;
    });
  }, []);

  const handleJoinRoom = useCallback(
    async (code: string) => {
      try {
        setOnlineRole('guest');
        onlineRoleRef.current = 'guest';
        setSyncingOnlineBoard(true);
        if (syncTimeoutRef.current) window.clearTimeout(syncTimeoutRef.current);
        syncTimeoutRef.current = window.setTimeout(() => setSyncingOnlineBoard(false), 6000);
        setOnlineHint('Đang kết nối vào phòng...');
        await ensurePeer().joinRoom(code);
        setOnlineHint('Đang đồng bộ bàn cờ với chủ phòng...');
      } catch {
        clearSyncingBoard();
        setOnlineHint('Không tìm thấy phòng hoặc mã phòng không hợp lệ!');
      }
    },
    [clearSyncingBoard, ensurePeer]
  );

  // Tự động vào phòng nếu mở từ link mời ?room=XXXX (tránh xung đột React StrictMode)
  useEffect(() => {
    if (!initialRoomCode) return;
    const timer = window.setTimeout(() => {
      if (!onlineConnectedRef.current) {
        handleJoinRoom(initialRoomCode);
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [initialRoomCode, handleJoinRoom]);

  const handleUndo = useCallback(() => {
    if (state.history.length === 0 || aiThinking || mode === 'online') return;
    const steps = mode === 'ai' && state.turn === playerSide && state.history.length >= 2 ? 2 : 1;
    const nextHist = state.history.slice(0, Math.max(0, state.history.length - steps));
    const snap = state.history[state.history.length - steps];
    if (snap) {
      setShowGameOver(false);
      setHintMove(null);
      setState({ ...snap, history: nextHist });
    }
  }, [state.history, state.turn, aiThinking, mode, playerSide]);

  const handleNewGameClick = () => {
    if (mode === 'puzzle') {
      loadPuzzle(puzzleIndex);
      return;
    }
    const inProgress = state.moveLog.length > 0 && !state.gameOver;
    if (inProgress && !confirmNewGame) {
      setConfirmNewGame(true);
      if (confirmTimerRef.current) window.clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = window.setTimeout(() => setConfirmNewGame(false), 3000);
      return;
    }
    setConfirmNewGame(false);
    if (confirmTimerRef.current) window.clearTimeout(confirmTimerRef.current);
    startNewGame();
  };

  // Tự động thoát chế độ xem lại khi ván chưa kết thúc, có nước mới hoặc bắt đầu ván mới
  useEffect(() => {
    if (!state.gameOver) {
      setReplayPly(null);
      setReplayPlaying(false);
    }
  }, [state.gameOver, state.moveLog.length, variant, mode]);

  const goToReplayPly = useCallback((nextPly: number | null, fromAutoPlay = false) => {
    const currState = stateRef.current;
    if (!currState.gameOver || currState.moveLog.length === 0) return;

    const total = currState.moveLog.length;
    const prevPly = replayPlyRef.current === null ? total : replayPlyRef.current;
    const normalizedNext = nextPly !== null && nextPly >= total ? null : nextPly;
    const targetPly = normalizedNext === null ? total : Math.max(0, normalizedNext);

    if (!fromAutoPlay) setReplayPlaying(false);
    if (targetPly === prevPly) return;

    const getSnap = (ply: number) => (ply >= total ? currState : currState.history[ply]);
    const prevSnap = getSnap(prevPly);
    const nextSnap = getSnap(targetPly);

    if (targetPly === prevPly + 1 && prevSnap && nextSnap && nextSnap.lastMove) {
      // Trượt mượt tiến 1 nước
      const lm = nextSnap.lastMove;
      const movedPiece = nextSnap.board[lm.toR][lm.toC];
      const prevPiece = prevSnap.board[lm.fromR][lm.fromC];
      const wasCaptured = Boolean(prevSnap.board[lm.toR][lm.toC]);
      if (movedPiece) {
        let secondary: MoveAnim['secondary'] | undefined;
        if (movedPiece.realType === 'K' && Math.abs(lm.toC - lm.fromC) === 2) {
          const rookFromC = lm.toC > lm.fromC ? 7 : 0;
          const rookToC = lm.toC > lm.fromC ? 5 : 3;
          const rookPiece = nextSnap.board[lm.toR][rookToC];
          if (rookPiece) {
            secondary = { fromR: lm.toR, fromC: rookFromC, toR: lm.toR, toC: rookToC, piece: { ...rookPiece } };
          }
        }
        const wasHidden = Boolean(prevPiece && !prevPiece.revealed && movedPiece.revealed);
        animRef.current = {
          fromR: lm.fromR,
          fromC: lm.fromC,
          toR: lm.toR,
          toC: lm.toC,
          piece: { ...movedPiece },
          wasHidden,
          isKnightLeap: movedPiece.realType === 'N' || (wasHidden && prevPiece?.pseudoType === 'N'),
          startTime: performance.now(),
          duration: wasHidden ? 280 : movedPiece.realType === 'N' ? 250 : 220,
          secondary,
        };
        soundEngine.play(wasCaptured ? 'capture' : 'move');
      }
    } else if (targetPly === prevPly - 1 && prevSnap && nextSnap && prevSnap.lastMove) {
      // Trượt mượt lùi 1 nước
      const lm = prevSnap.lastMove;
      const restoredPiece = nextSnap.board[lm.fromR][lm.fromC];
      const prevMoved = prevSnap.board[lm.toR][lm.toC];
      const capturedPiece = nextSnap.board[lm.toR][lm.toC];
      if (restoredPiece) {
        let secondary: MoveAnim['secondary'] | undefined;
        if (restoredPiece.realType === 'K' && Math.abs(lm.toC - lm.fromC) === 2) {
          const rookOrigC = lm.toC > lm.fromC ? 7 : 0;
          const rookCastledC = lm.toC > lm.fromC ? 5 : 3;
          const rookPiece = nextSnap.board[lm.fromR][rookOrigC];
          if (rookPiece) {
            secondary = {
              fromR: lm.fromR,
              fromC: rookCastledC,
              toR: lm.fromR,
              toC: rookOrigC,
              piece: { ...rookPiece },
            };
          }
        }
        const isReverseFlip = Boolean(!restoredPiece.revealed && prevMoved?.revealed);
        animRef.current = {
          fromR: lm.toR,
          fromC: lm.toC,
          toR: lm.fromR,
          toC: lm.fromC,
          piece: { ...(prevMoved ?? restoredPiece) },
          wasHidden: false,
          isReverseFlip,
          isKnightLeap: restoredPiece.realType === 'N',
          startTime: performance.now(),
          duration: isReverseFlip ? 260 : 210,
          secondary,
          fadeInPiece: capturedPiece ? { r: lm.toR, c: lm.toC, piece: { ...capturedPiece } } : undefined,
        };
        soundEngine.play('move');
      }
    } else {
      animRef.current = null;
    }

    replayPlyRef.current = normalizedNext;
    setReplayPly(normalizedNext);
    setRedrawSignal((n) => n + 1);
  }, []);

  const handleToggleReplayPlay = useCallback(() => {
    const currState = stateRef.current;
    if (!currState.gameOver || currState.moveLog.length === 0) return;
    setReplayPlaying((playing) => {
      if (!playing && replayPlyRef.current === null) {
        // Nếu đang ở cuối ván, tua về đầu ván rồi tự động phát
        animRef.current = null;
        replayPlyRef.current = 0;
        setReplayPly(0);
        setRedrawSignal((n) => n + 1);
      }
      return !playing;
    });
  }, []);

  // Tự động phát lần lượt từng nước khi bật Auto-play Replay
  useEffect(() => {
    if (!replayPlaying || !state.gameOver) return;
    const total = state.moveLog.length;
    if (total === 0) {
      setReplayPlaying(false);
      return;
    }
    const id = window.setInterval(() => {
      const cur = replayPlyRef.current === null ? total : replayPlyRef.current;
      if (cur >= total) {
        setReplayPlaying(false);
        return;
      }
      const next = cur + 1 >= total ? null : cur + 1;
      goToReplayPly(next, true);
      if (next === null) setReplayPlaying(false);
    }, 650);
    return () => window.clearInterval(id);
  }, [replayPlaying, state.gameOver, state.moveLog.length, goToReplayPly]);

  // Phím tắt nhanh: F xoay bàn, Z đi lại, M tắt/bật âm thanh, ←/→/Space xem lại (chỉ sau khi hết trận)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowLeft') {
        const total = state.moveLog.length;
        if (!state.gameOver || total === 0) return;
        e.preventDefault();
        const cur = replayPlyRef.current === null ? total : replayPlyRef.current;
        goToReplayPly(Math.max(0, cur - 1));
        return;
      }
      if (e.key === 'ArrowRight') {
        const total = state.moveLog.length;
        if (!state.gameOver || total === 0) return;
        e.preventDefault();
        if (replayPlyRef.current === null) return;
        goToReplayPly(replayPlyRef.current + 1 >= total ? null : replayPlyRef.current + 1);
        return;
      }
      if (e.key === ' ' && state.gameOver && state.moveLog.length > 0) {
        e.preventDefault();
        handleToggleReplayPlay();
        return;
      }
      if (e.key === 'Escape') {
        setReplayPlaying(false);
        goToReplayPly(null);
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'f') {
        setFlippedView((v) => !v);
      } else if (key === 'z') {
        handleUndo();
      } else if (key === 'm') {
        toggleSound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, toggleSound, goToReplayPly, handleToggleReplayPlay, state.gameOver, state.moveLog.length]);

  const materialBalance = useMemo(() => {
    const scoreOf = (col: Color) =>
      state.captured[col].reduce((sum, p) => {
        if ((variant === 'mystery' || variant === 'blind_mystery') && hideCaptured && !p.revealed) return sum;
        return sum + MATERIAL_POINTS[p.realType];
      }, 0);
    const wScore = scoreOf('w');
    const bScore = scoreOf('b');
    return {
      w: Math.max(0, wScore - bScore),
      b: Math.max(0, bScore - wScore),
    };
  }, [state.captured, variant, hideCaptured]);

  const isReplaying = state.gameOver && replayPly !== null && replayPly >= 0 && replayPly < state.history.length;
  const displayState: GameState = useMemo(() => {
    if (!isReplaying || replayPly === null) return state;
    return { ...state.history[replayPly], history: state.history };
  }, [isReplaying, replayPly, state]);

  const canInteract =
    !isReplaying &&
    !state.gameOver &&
    !aiThinking &&
    !pendingPromo &&
    !(mode === 'puzzle' && puzzleStatus === 'solved') &&
    !(mode === 'ai' && state.turn !== playerSide) &&
    !(mode === 'online' && (!onlineConnected || state.turn !== myOnlineColor));

  const topColor: Color = flippedView ? 'w' : 'b';
  const bottomColor: Color = flippedView ? 'b' : 'w';
  const isMystery = variant === 'mystery' || variant === 'blind_mystery';

  const currentOpponentName = opponentProfile?.name || 'Đối thủ Online';
  const currentOppKey = normalizeOpponentKey(currentOpponentName);
  const currentH2H = profile.headToHead[currentOppKey] ?? { wins: 0, losses: 0, draws: 0 };
  const currentVsMatches = useMemo(
    () =>
      profile.recentMatches.filter(
        (m) => m.mode === 'online' && normalizeOpponentKey(m.opponent) === currentOppKey
      ),
    [profile.recentMatches, currentOppKey]
  );

  const nameFor = (col: Color) => {
    const label = col === 'w' ? 'Trắng' : 'Đen';
    if (mode === 'pvp') return label;
    if (mode === 'puzzle') {
      const solverSide: Color = CHESS_PUZZLES[puzzleIndex].fen.includes(' b ') ? 'b' : 'w';
      return col === solverSide ? `${profile.name} (${label})` : `Thế cờ (${label})`;
    }
    if (mode === 'online') {
      if (!onlineConnected) return `${label} (Online)`;
      const isMe = col === myOnlineColor;
      return isMe ? `${profile.name} (${label})` : `${currentOpponentName} (${label})`;
    }
    return col === playerSide ? `${profile.name} (${label})` : `AI (${label})`;
  };

  const avatarFor = (col: Color): string | undefined => {
    if (mode === 'pvp') return undefined;
    if (mode === 'online') {
      if (!onlineConnected) return undefined;
      const isMe = col === myOnlineColor;
      return isMe ? profile.avatar : opponentProfile?.avatar;
    }
    return col === playerSide ? profile.avatar : undefined;
  };

  if (initialBootLoading) {
    return (
      <FullPageSkeleton
        label={
          initialRoomCode || savedHostSession
            ? 'Đang khôi phục phòng Online...'
            : 'Đang tải bàn cờ...'
        }
      />
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-3 lg:py-4">
      <header className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5 pb-3 border-b border-stone-800/80">
        <div className="flex items-center gap-3">
          <img
            src="/favicon.png"
            alt="Logo BlackPro Chess — Cờ Vua & Chiêu Thức"
            width={64}
            height={64}
            decoding="async"
            className="w-14 h-14 sm:w-16 sm:h-16 object-contain drop-shadow-[0_2px_10px_rgba(245,158,11,0.4)] shrink-0"
          />
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-amber-50">
              BlackPro Chess
              <span className="sr-only"> — Chơi Cờ Vua, Cờ Úp &amp; Chiêu Thức Online</span>
            </h1>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/25">
              {variant === 'blind_mystery' ? 'Úp Mù Màu' : isMystery ? 'Cờ Úp' : 'Cờ Thường'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="Hồ sơ & Thống kê người chơi"
            onClick={() => setProfileOpen(true)}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-amber-200 border border-stone-700/80 transition max-w-[140px]"
          >
            <span className="text-sm shrink-0">{profile.avatar}</span>
            <span className="truncate">{profile.name}</span>
          </button>
          <button
            type="button"
            title={vfxEnabled ? 'Tắt hiệu ứng chiêu thức' : 'Bật hiệu ứng chiêu thức'}
            aria-label={vfxEnabled ? 'Tắt hiệu ứng chiêu thức' : 'Bật hiệu ứng chiêu thức'}
            onClick={toggleVfx}
            className={`w-8 h-8 rounded-lg flex items-center justify-center border transition ${
              vfxEnabled
                ? 'bg-violet-600/80 hover:bg-violet-500 text-white border-violet-400/40'
                : 'bg-stone-900 hover:bg-stone-800 text-stone-500 border-stone-700/80'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
            </svg>
          </button>
          <button
            type="button"
            title={soundOn ? 'Tắt âm thanh (Phím M)' : 'Bật âm thanh (Phím M)'}
            aria-label={soundOn ? 'Tắt âm thanh' : 'Bật âm thanh'}
            onClick={toggleSound}
            className={`w-8 h-8 rounded-lg flex items-center justify-center border transition ${
              soundOn
                ? 'bg-stone-900 hover:bg-stone-800 text-amber-300 border-stone-700/80'
                : 'bg-stone-900 hover:bg-stone-800 text-stone-500 border-stone-700/80'
            }`}
          >
            {soundOn ? (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            )}
          </button>
          {mode !== 'online' && !state.gameOver && (
            <button
              type="button"
              disabled={!canInteract}
              title="Gợi ý nước đi tốt nhất"
              aria-label="Gợi ý nước đi tốt nhất"
              onClick={handleRequestHint}
              className="w-8 h-8 rounded-lg flex items-center justify-center bg-stone-900 hover:bg-emerald-500/20 text-emerald-300 border border-stone-700/80 hover:border-emerald-500/40 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 18h6" />
                <path d="M10 22h4" />
                <path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
              </svg>
            </button>
          )}
          <button
            type="button"
            title="Xoay bàn cờ"
            aria-label="Xoay bàn cờ"
            onClick={() => setFlippedView((v) => !v)}
            className="w-8 h-8 rounded-lg text-sm flex items-center justify-center bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700/80 transition"
          >
            ⇅
          </button>
          <button
            type="button"
            title="Luật chơi"
            aria-label="Mở hướng dẫn luật chơi"
            onClick={() => setRulesOpen(true)}
            className="w-8 h-8 rounded-lg text-sm font-bold flex items-center justify-center bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700/80 transition"
          >
            ?
          </button>

          <div className="w-px h-5 bg-stone-800 mx-0.5" />

          {!state.gameOver && state.moveLog.length > 0 && (mode !== 'online' || onlineConnected) && (
            <button
              type="button"
              onClick={handleResignClick}
              title="Đầu hàng ván này"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                confirmResign
                  ? 'bg-rose-500 hover:bg-rose-400 text-white border-rose-400 animate-pulse'
                  : 'bg-stone-900 hover:bg-rose-500/20 text-rose-300 border-rose-500/35'
              }`}
            >
              {confirmResign ? 'Xác nhận đầu hàng?' : 'Đầu hàng'}
            </button>
          )}
          <button
            type="button"
            disabled={state.history.length === 0 || aiThinking || mode === 'online'}
            onClick={handleUndo}
            title="Đi lại (Phím Z)"
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-stone-800/90 hover:bg-stone-700 text-stone-200 border border-stone-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ↶ Đi lại
          </button>
          <button
            type="button"
            onClick={handleNewGameClick}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold shadow transition ${
              confirmNewGame
                ? 'bg-rose-500 hover:bg-rose-400 text-white animate-pulse'
                : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
            }`}
          >
            {confirmNewGame ? 'Xác nhận?' : 'Ván mới'}
          </button>
        </div>
      </header>

      <main className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        <section className="lg:col-span-8 xl:col-span-8 flex flex-col items-center gap-2">
          {syncingOnlineBoard ? (
            <BoardSyncSkeleton label="Đang đồng bộ bàn cờ với chủ phòng..." />
          ) : (
            <>
              <PlayerBar
                name={nameFor(topColor)}
                avatar={avatarFor(topColor)}
                sideColor={topColor}
                isActive={state.turn === topColor}
                isMystery={isMystery}
                hiddenCount={countHiddenOnBoard(state.board, topColor)}
                captured={state.captured[topColor]}
                materialAdvantage={materialBalance[topColor]}
                hideCaptured={hideCaptured}
                variant={variant}
                clockMs={state.clocks ? state.clocks[topColor] : null}
                clockRunning={state.clockRunning}
                gameOver={state.gameOver}
                pieceUris={pieceUris}
              />

              <ChessBoardCanvas
                state={displayState}
                variant={variant}
                boardTheme={boardTheme}
                flippedView={flippedView}
                vfxEnabled={vfxEnabled}
                showPseudoHints={showPseudoHints}
                canInteract={canInteract}
                sprites={sprites}
                pieceUris={pieceUris}
                vfxEngine={vfxEngine}
                animRef={animRef}
                redrawSignal={redrawSignal}
                emotes={emotes}
                toastMsg={toastMsg}
                pendingPromo={isReplaying ? null : pendingPromo}
                hintMove={isReplaying ? null : hintMove}
                showGameOver={isReplaying ? false : showGameOver}
                playAgainLabel={
                  mode === 'online' && onlineConnected
                    ? rematchState === 'received'
                      ? 'Chấp nhận tái đấu'
                      : rematchState === 'sent'
                        ? 'Đang chờ tái đấu...'
                        : 'Tái đấu (Đổi bên)'
                    : 'Chơi ván mới'
                }
                onFirstGesture={() => soundEngine.ensure()}
                onExecuteMove={(mv) => {
                  if (mode === 'puzzle') {
                    if (needsPromotionPrompt(state, mv)) setPendingPromo(mv);
                    else handlePuzzleMove(mv);
                    return;
                  }
                  if (needsPromotionPrompt(state, mv)) setPendingPromo(mv);
                  else commitMove(mv);
                }}
                onChoosePromo={(piece) => {
                  if (pendingPromo) {
                    const mv = pendingPromo;
                    setPendingPromo(null);
                    if (mode === 'puzzle') handlePuzzleMove(mv, piece);
                    else commitMove(mv, piece);
                  }
                }}
                onCloseGameOver={() => setShowGameOver(false)}
                onPlayAgain={() => {
                  if (mode === 'puzzle') {
                    loadPuzzle(puzzleIndex + 1);
                  } else if (mode === 'online' && onlineConnected) {
                    if (rematchState === 'received') handleAcceptRematch();
                    else if (rematchState === 'idle') handleOfferRematch();
                  } else {
                    startNewGame();
                  }
                }}
              />

              <PlayerBar
                name={nameFor(bottomColor)}
                avatar={avatarFor(bottomColor)}
                sideColor={bottomColor}
                isActive={state.turn === bottomColor}
                isMystery={isMystery}
                hiddenCount={countHiddenOnBoard(state.board, bottomColor)}
                captured={state.captured[bottomColor]}
                materialAdvantage={materialBalance[bottomColor]}
                hideCaptured={hideCaptured}
                variant={variant}
                clockMs={state.clocks ? state.clocks[bottomColor] : null}
                clockRunning={state.clockRunning}
                gameOver={state.gameOver}
                pieceUris={pieceUris}
              />

              <EmoteBar
                onSendEmote={(icon, label) => {
                  soundEngine.ensure();
                  const fromTop = mode === 'pvp' && (flippedView ? 'w' : 'b') === state.turn;
                  launchEmote(icon, label, fromTop);
                  if (mode === 'online' && onlineConnected) {
                    peerRef.current?.send({ type: 'emote', icon, label });
                  }
                  if (mode === 'ai' && Math.random() < 0.45) {
                    const reply = AI_EMOTE_REPLIES[Math.floor(Math.random() * AI_EMOTE_REPLIES.length)];
                    window.setTimeout(() => launchEmote(reply.icon, reply.label, true), 650);
                  }
                }}
              />
            </>
          )}
        </section>

        <SidePanel
          state={state}
          variant={variant}
          mode={mode}
          boardTheme={boardTheme}
          pieceSet={pieceSet}
          playerSide={playerSide}
          aiDifficulty={aiDifficulty}
          timeControl={timeControl}
          vfxEnabled={vfxEnabled}
          hideCaptured={hideCaptured}
          showPseudoHints={showPseudoHints}
          aiThinking={aiThinking}
          onlineConnected={onlineConnected}
          onlineRole={onlineRole}
          myOnlineColor={myOnlineColor}
          roomCode={roomCode}
          initialRoomCode={initialRoomCode}
          onlineHint={onlineHint}
          myName={profile.name}
          opponentName={currentOpponentName}
          headToHead={currentH2H}
          vsMatches={currentVsMatches}
          drawState={drawState}
          rematchState={rematchState}
          puzzle={CHESS_PUZZLES[puzzleIndex]}
          puzzleIndex={puzzleIndex}
          totalPuzzles={CHESS_PUZZLES.length}
          solvedPuzzlesCount={profile.solvedPuzzles.length}
          isCurrentPuzzleSolved={profile.solvedPuzzles.includes(CHESS_PUZZLES[puzzleIndex].id)}
          puzzleStatus={puzzleStatus}
          puzzleShowHint={puzzleShowHint}
          replayPly={replayPly}
          replayPlaying={replayPlaying}
          onReplayPlyChange={(ply) => goToReplayPly(ply)}
          onToggleReplayPlay={handleToggleReplayPlay}
          onVariantChange={(v) => {
            setVariant(v);
            startNewGame(v, mode, playerSide, timeControl);
          }}
          onModeChange={(m) => {
            if (mode === 'online' && m !== 'online') handleDisconnectOnline();
            setMode(m);
            if (m === 'puzzle') {
              setVariant('classic');
              loadPuzzle(puzzleIndex);
            } else {
              startNewGame(variant, m, playerSide, timeControl);
            }
          }}
          onBoardThemeChange={handleBoardThemeChange}
          onPieceSetChange={handlePieceSetChange}
          onPlayerSideChange={(c) => {
            setPlayerSide(c);
            startNewGame(variant, mode, c, timeControl);
          }}
          onAiDifficultyChange={handleAiDifficultyChange}
          onTimeControlChange={(tc) => {
            setTimeControl(tc);
            startNewGame(variant, mode, playerSide, tc);
          }}
          onToggleHideCaptured={setHideCaptured}
          onToggleShowHints={setShowPseudoHints}
          onCreateRoom={async () => {
            try {
              setOnlineRole('host');
              onlineRoleRef.current = 'host';
              setOnlineHint('Đang tạo phòng Online...');
              const code = await ensurePeer().createRoom();
              setRoomCode(code);
              setOnlineHint('Đã tạo phòng! Gửi mã hoặc link mời cho bạn bè để bắt đầu.');
            } catch {
              setOnlineHint('Không thể tạo phòng Online lúc này. Hãy thử lại.');
            }
          }}
          onJoinRoom={handleJoinRoom}
          onOfferDraw={handleOfferDraw}
          onAcceptDraw={handleAcceptDraw}
          onDeclineDraw={handleDeclineDraw}
          onOfferRematch={handleOfferRematch}
          onAcceptRematch={handleAcceptRematch}
          onDisconnectOnline={handleDisconnectOnline}
          onPuzzlePrev={() => loadPuzzle(puzzleIndex - 1)}
          onPuzzleNext={() => loadPuzzle(puzzleIndex + 1)}
          onPuzzleRetry={() => loadPuzzle(puzzleIndex)}
          onPuzzleHint={handleRequestHint}
          onCopyPGN={() =>
            handleCopyText(
              exportPGN(state, { white: nameFor('w'), black: nameFor('b'), variant }),
              'biên bản PGN'
            )
          }
          onCopyFEN={() => handleCopyText(boardToFEN(state), 'chuỗi FEN')}
        />
      </main>

      <footer className="mt-8 pt-5 border-t border-stone-800/70 text-stone-400">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
          <section>
            <h2 className="text-stone-200 font-semibold mb-1.5">
              BlackPro Chess — Cờ Vua &amp; Cờ Úp Online
            </h2>
            <p>
              Trải nghiệm 3 thể thức hấp dẫn ngay trên trình duyệt: <strong className="text-stone-300">Cờ Vua Thường</strong>,{' '}
              <strong className="text-stone-300">Cờ Vua Úp</strong> và <strong className="text-stone-300">Cờ Úp Mù Màu</strong>{' '}
              với các quân cờ ẩn đầy bất ngờ cùng luật đánh tới khi ăn trực tiếp Vua.
            </p>
          </section>
          <section>
            <h2 className="text-stone-200 font-semibold mb-1.5">
              Chế độ chơi đa dạng, hoàn toàn miễn phí
            </h2>
            <p>
              Luyện tập cùng <strong className="text-stone-300">AI nhiều cấp độ</strong>, đấu <strong className="text-stone-300">2 người chung máy</strong>,
              tạo phòng <strong className="text-stone-300">chơi Online P2P</strong> qua mã 4 số không cần tạo tài khoản,
              hoặc thử sức với bộ <strong className="text-stone-300">Giải Thế Cờ (Chess Puzzle)</strong>.
            </p>
          </section>
          <section>
            <h2 className="text-stone-200 font-semibold mb-1.5">
              Chiêu thức nguyên tố &amp; Phân tích ván đấu
            </h2>
            <p>
              Mỗi quân cờ sở hữu hiệu ứng chiêu thức và âm thanh riêng (Mã giẫm nứt đất, Hậu giáng thiên lôi, Xe hỏa xung kích, Tượng quang tiễn),
              hỗ trợ đồng hồ tính giờ, xem lại từng nước đi và sao chép biên bản PGN/FEN.
            </p>
          </section>
        </div>
        <div className="mt-4 pt-3 border-t border-stone-900 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
          <span>© {new Date().getFullYear()} BlackPro Chess — Game Cờ Vua &amp; Chiêu Thức trên trình duyệt</span>
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="text-amber-400/80 hover:text-amber-300 transition underline underline-offset-2"
          >
            Xem luật chơi &amp; hướng dẫn
          </button>
        </div>
      </footer>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <ProfileModal
        open={profileOpen}
        profile={profile}
        onSaveIdentity={handleSaveIdentity}
        onResetStats={() => setProfile((prev) => resetProfileStats(prev))}
        onClose={() => setProfileOpen(false)}
      />
    </div>
  );
}
