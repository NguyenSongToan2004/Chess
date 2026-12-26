import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BoardTheme,
  FloatingEmote,
  GameState,
  GameVariant,
  Move,
  Piece,
  PieceType,
  Square,
} from '../types/chess';
import { BOARD_THEMES, FILES, PIECE_NAMES_VI, PIECE_UNICODE, PSEUDO_SHORT_VI } from '../engine/constants';
import { actingSide, findKing, getLegalMovesForSquare, isInCheck } from '../engine/rules';
import { DataUriMap, SpriteMap } from '../vfx/pieceSprites';
import { VFXEngine } from '../vfx/vfxEngine';

export interface MoveAnim {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  piece: Piece;
  wasHidden: boolean;
  isReverseFlip?: boolean;
  isKnightLeap: boolean;
  startTime: number;
  duration: number;
  secondary?: {
    fromR: number;
    fromC: number;
    toR: number;
    toC: number;
    piece: Piece;
  };
  fadeInPiece?: {
    r: number;
    c: number;
    piece: Piece;
  };
}

interface ChessBoardCanvasProps {
  state: GameState;
  variant: GameVariant;
  boardTheme: BoardTheme;
  flippedView: boolean;
  vfxEnabled: boolean;
  showPseudoHints: boolean;
  canInteract: boolean;
  sprites: SpriteMap;
  pieceUris: DataUriMap;
  vfxEngine: VFXEngine;
  animRef: React.MutableRefObject<MoveAnim | null>;
  redrawSignal: number;
  emotes: FloatingEmote[];
  toastMsg: string | null;
  pendingPromo: Move | null;
  hintMove?: Move | null;
  showGameOver: boolean;
  playAgainLabel?: string;
  onExecuteMove: (move: Move) => void;
  onChoosePromo: (piece: PieceType) => void;
  onCloseGameOver: () => void;
  onPlayAgain: () => void;
  onFirstGesture: () => void;
}

export const ChessBoardCanvas: React.FC<ChessBoardCanvasProps> = ({
  state,
  variant,
  boardTheme,
  flippedView,
  vfxEnabled,
  showPseudoHints,
  canInteract,
  sprites,
  pieceUris,
  vfxEngine,
  animRef,
  redrawSignal,
  emotes,
  toastMsg,
  pendingPromo,
  hintMove = null,
  showGameOver,
  playAgainLabel = 'Chơi ván mới',
  onExecuteMove,
  onChoosePromo,
  onCloseGameOver,
  onPlayAgain,
  onFirstGesture,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);

  const [selected, setSelected] = useState<Square | null>(null);
  const [legalMoves, setLegalMoves] = useState<Move[]>([]);
  const cursorRef = useRef<Square>({ r: 6, c: 4 });
  const rightDragRef = useRef<{ from: Square; color: string } | null>(null);
  const marksRef = useRef<{
    squares: { r: number; c: number; color: string }[];
    arrows: { from: Square; to: Square; color: string }[];
  }>({ squares: [], arrows: [] });
  const draggingRef = useRef<{
    fromR: number;
    fromC: number;
    startX: number;
    startY: number;
    x: number;
    y: number;
    piece: Piece;
    isDragging: boolean;
  } | null>(null);

  useEffect(() => {
    setSelected(null);
    setLegalMoves([]);
    marksRef.current = { squares: [], arrows: [] };
  }, [state.turn, state.moveLog.length, variant]);

  const boardToScreen = useCallback(
    (r: number, c: number, sq: number) => ({
      x: (flippedView ? 7 - c : c) * sq,
      y: (flippedView ? 7 - r : r) * sq,
    }),
    [flippedView]
  );

  const screenToBoard = useCallback(
    (x: number, y: number, sq: number): Square | null => {
      const sc = Math.floor(x / sq);
      const sr = Math.floor(y / sq);
      if (sc < 0 || sc > 7 || sr < 0 || sr > 7) return null;
      return { r: flippedView ? 7 - sr : sr, c: flippedView ? 7 - sc : sc };
    },
    [flippedView]
  );

  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = container.getBoundingClientRect().width;
    if (!size) return;
    const sq = size / 8;
    const now = performance.now();

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    if ((vfxEnabled || state.gameOver) && vfxEngine.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * 2 * vfxEngine.shake, (Math.random() - 0.5) * 2 * vfxEngine.shake);
    }

    const theme = BOARD_THEMES[boardTheme];
    const checkKing = !state.gameOver && isInCheck(state.board, state.turn) ? findKing(state.board, state.turn) : null;

    // 1. Squares
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const { x, y } = boardToScreen(r, c, sq);
        ctx.fillStyle = (r + c) % 2 === 0 ? theme.light : theme.dark;
        ctx.fillRect(x, y, sq, sq);

        if (
          state.lastMove &&
          ((state.lastMove.fromR === r && state.lastMove.fromC === c) ||
            (state.lastMove.toR === r && state.lastMove.toC === c))
        ) {
          ctx.fillStyle = 'rgba(245, 189, 66, 0.36)';
          ctx.fillRect(x, y, sq, sq);
        }

        if (selected && selected.r === r && selected.c === c) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.45)';
          ctx.fillRect(x, y, sq, sq);
        }

        if (checkKing && checkKing.r === r && checkKing.c === c) {
          const rad = ctx.createRadialGradient(x + sq / 2, y + sq / 2, sq * 0.1, x + sq / 2, y + sq / 2, sq * 0.68);
          rad.addColorStop(0, 'rgba(244, 63, 94, 0.88)');
          rad.addColorStop(1, 'rgba(244, 63, 94, 0.05)');
          ctx.fillStyle = rad;
          ctx.fillRect(x, y, sq, sq);
        }

        if (document.activeElement === canvas && cursorRef.current.r === r && cursorRef.current.c === c) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 2, y + 2, sq - 4, sq - 4);
        }
      }
    }

    // 2. Coordinates
    ctx.font = `700 ${Math.max(10, Math.round(sq * 0.155))}px Inter, sans-serif`;
    for (let i = 0; i < 8; i++) {
      const rankIdx = flippedView ? 7 - i : i;
      const fileIdx = flippedView ? 7 - i : i;
      ctx.fillStyle = (rankIdx + (flippedView ? 7 : 0)) % 2 === 0 ? theme.coordLight : theme.coordDark;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(String(8 - rankIdx), 4, i * sq + 4);

      ctx.fillStyle = ((flippedView ? 0 : 7) + fileIdx) % 2 === 0 ? theme.coordLight : theme.coordDark;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(FILES[fileIdx], (i + 1) * sq - 4, size - 3);
    }

    // 3. Legal moves
    for (const mv of legalMoves) {
      const { x, y } = boardToScreen(mv.toR, mv.toC, sq);
      const target = state.board[mv.toR][mv.toC];
      const isKingTarget = target && target.realType === 'K';
      if (target || mv.isEnPassant) {
        ctx.beginPath();
        ctx.arc(x + sq / 2, y + sq / 2, sq * 0.42, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(3, sq * 0.078);
        ctx.strokeStyle = isKingTarget ? 'rgba(244, 63, 94, 0.9)' : 'rgba(16, 185, 129, 0.78)';
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x + sq / 2, y + sq / 2, sq * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(16, 185, 129, 0.78)';
        ctx.fill();
      }
    }

    const drawToken = (cx: number, cy: number, sqSize: number, piece: Piece, scaleX = 1, forceHidden = false) => {
      if (forceHidden || !piece.revealed) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scaleX, 1);
        const radius = sqSize * 0.4;
        const isBlind = variant === 'blind_mystery';
        const isWhite = piece.color === 'w';

        ctx.beginPath();
        ctx.arc(0, sqSize * 0.035, radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fill();

        const grad = ctx.createRadialGradient(-radius * 0.28, -radius * 0.28, radius * 0.08, 0, 0, radius);
        if (isBlind) {
          grad.addColorStop(0, '#6d5d8a');
          grad.addColorStop(0.65, '#3b3152');
          grad.addColorStop(1, '#1e182d');
        } else if (isWhite) {
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.75, '#ebe1ce');
          grad.addColorStop(1, '#c5b498');
        } else {
          grad.addColorStop(0, '#3e3a42');
          grad.addColorStop(0.7, '#201e23');
          grad.addColorStop(1, '#0e0d10');
        }
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.lineWidth = Math.max(2, sqSize * 0.038);
        ctx.strokeStyle = isBlind ? '#d4af76' : isWhite ? '#4a3d31' : '#d6c5a3';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = isBlind ? 'rgba(212, 175, 118, 0.45)' : isWhite ? 'rgba(74, 61, 49, 0.35)' : 'rgba(214, 197, 163, 0.35)';
        ctx.stroke();

        ctx.fillStyle = isBlind ? '#fde68a' : isWhite ? '#292018' : '#f3e7ce';
        ctx.font = `800 ${Math.round(sqSize * 0.38)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, sqSize * 0.015);

        if (showPseudoHints && piece.pseudoType !== 'K') {
          const badgeR = sqSize * 0.14;
          const bx = radius * 0.68;
          const by = radius * 0.62;
          ctx.beginPath();
          ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
          ctx.fillStyle = isBlind ? '#d97706' : isWhite ? '#574636' : '#c8a86b';
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = isBlind ? '#1e182d' : isWhite ? '#faf5eb' : '#18161a';
          ctx.stroke();
          ctx.fillStyle = isBlind ? '#1e182d' : isWhite ? '#faf5eb' : '#18161a';
          ctx.font = `800 ${Math.round(sqSize * 0.15)}px Inter, sans-serif`;
          ctx.fillText(PSEUDO_SHORT_VI[piece.pseudoType], bx, by + 0.5);
        }
        ctx.restore();
      } else {
        const sprite = sprites[piece.color][piece.realType];
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scaleX, 1);
        if (sprite && sprite.complete && sprite.naturalWidth > 0) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          const drawSize = sqSize * 0.95;
          ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
        } else {
          ctx.font = `400 ${Math.round(sqSize * 0.72)}px serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = piece.color === 'w' ? '#fffdf9' : '#171412';
          ctx.fillText(PIECE_UNICODE[piece.color][piece.realType], 0, sqSize * 0.03);
        }
        ctx.restore();
      }
    };

    // 4. Pieces
    const anim = animRef.current;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (!p) continue;
        if (
          draggingRef.current &&
          draggingRef.current.isDragging &&
          draggingRef.current.fromR === r &&
          draggingRef.current.fromC === c
        ) {
          continue;
        }
        if (anim && anim.toR === r && anim.toC === c) continue;
        if (anim?.secondary && anim.secondary.toR === r && anim.secondary.toC === c) continue;
        if (anim?.fadeInPiece && anim.fadeInPiece.r === r && anim.fadeInPiece.c === c) continue;
        const { x, y } = boardToScreen(r, c, sq);
        drawToken(x + sq / 2, y + sq / 2, sq, p);
      }
    }

    // 5. Animated moving piece
    if (anim) {
      const t = Math.min(1, Math.max(0, (now - anim.startTime) / anim.duration));
      const ease = 1 - Math.pow(1 - t, 4);

      // Gently fade in a restored captured piece when stepping backward
      if (anim.fadeInPiece) {
        const fPos = boardToScreen(anim.fadeInPiece.r, anim.fadeInPiece.c, sq);
        ctx.save();
        ctx.globalAlpha = ease;
        drawToken(fPos.x + sq / 2, fPos.y + sq / 2, sq, anim.fadeInPiece.piece);
        ctx.restore();
      }

      // Secondary piece (e.g. Castling Rook) glides in parallel
      if (anim.secondary) {
        const sFrom = boardToScreen(anim.secondary.fromR, anim.secondary.fromC, sq);
        const sTo = boardToScreen(anim.secondary.toR, anim.secondary.toC, sq);
        const scx = sFrom.x + (sTo.x - sFrom.x) * ease + sq / 2;
        const scy = sFrom.y + (sTo.y - sFrom.y) * ease + sq / 2;
        drawToken(scx, scy, sq, anim.secondary.piece);
      }

      const fromPos = boardToScreen(anim.fromR, anim.fromC, sq);
      const toPos = boardToScreen(anim.toR, anim.toC, sq);
      const cx = fromPos.x + (toPos.x - fromPos.x) * ease + sq / 2;
      let cy = fromPos.y + (toPos.y - fromPos.y) * ease + sq / 2;
      let drawSq = sq;
      if (anim.isKnightLeap) {
        const arc = Math.sin(t * Math.PI);
        cy -= arc * sq * 0.22;
        drawSq = sq * (1 + arc * 0.04);
      }
      let scaleX = 1;
      let forceHidden = false;
      if (anim.wasHidden) {
        if (t < 0.5) {
          scaleX = Math.max(0.08, 1 - t * 2);
          forceHidden = true;
        } else {
          scaleX = Math.max(0.08, (t - 0.5) * 2);
          forceHidden = false;
        }
      } else if (anim.isReverseFlip) {
        if (t < 0.5) {
          scaleX = Math.max(0.08, 1 - t * 2);
          forceHidden = false;
        } else {
          scaleX = Math.max(0.08, (t - 0.5) * 2);
          forceHidden = true;
        }
      }
      drawToken(cx, cy, drawSq, anim.piece, scaleX, forceHidden);
    }

    // 6. Dragged piece (only when actually dragging past threshold)
    if (draggingRef.current && draggingRef.current.isDragging) {
      drawToken(draggingRef.current.x, draggingRef.current.y, sq * 1.02, draggingRef.current.piece);
    }

    // 6b. Hint arrow overlay
    if (hintMove) {
      const fromPt = boardToScreen(hintMove.fromR, hintMove.fromC, sq);
      const toPt = boardToScreen(hintMove.toR, hintMove.toC, sq);
      const x1 = fromPt.x + sq / 2;
      const y1 = fromPt.y + sq / 2;
      const x2 = toPt.x + sq / 2;
      const y2 = toPt.y + sq / 2;
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const headLen = sq * 0.28;
      const endX = x2 - Math.cos(angle) * (sq * 0.16);
      const endY = y2 - Math.sin(angle) * (sq * 0.16);

      ctx.save();
      // Subtle ring on source & destination
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
      ctx.lineWidth = Math.max(3, sq * 0.06);
      ctx.strokeRect(fromPt.x + 3, fromPt.y + 3, sq - 6, sq - 6);

      // Arrow shaft
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.82)';
      ctx.lineWidth = Math.max(6, sq * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(endX - Math.cos(angle) * (headLen * 0.45), endY - Math.sin(angle) * (headLen * 0.45));
      ctx.stroke();

      // Arrow head
      ctx.fillStyle = 'rgba(16, 185, 129, 0.92)';
      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(endX - headLen * Math.cos(angle - Math.PI / 6), endY - headLen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(endX - headLen * Math.cos(angle + Math.PI / 6), endY - headLen * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 6c. User tactical right-click highlights & arrows
    if (marksRef.current.squares.length > 0 || marksRef.current.arrows.length > 0) {
      ctx.save();
      for (const mk of marksRef.current.squares) {
        const pt = boardToScreen(mk.r, mk.c, sq);
        ctx.beginPath();
        ctx.arc(pt.x + sq / 2, pt.y + sq / 2, sq * 0.43, 0, Math.PI * 2);
        ctx.strokeStyle = mk.color;
        ctx.lineWidth = Math.max(3.5, sq * 0.075);
        ctx.stroke();
      }
      for (const arr of marksRef.current.arrows) {
        const fromPt = boardToScreen(arr.from.r, arr.from.c, sq);
        const toPt = boardToScreen(arr.to.r, arr.to.c, sq);
        const x1 = fromPt.x + sq / 2;
        const y1 = fromPt.y + sq / 2;
        const x2 = toPt.x + sq / 2;
        const y2 = toPt.y + sq / 2;
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const headLen = sq * 0.28;
        const endX = x2 - Math.cos(angle) * (sq * 0.14);
        const endY = y2 - Math.sin(angle) * (sq * 0.14);

        ctx.strokeStyle = arr.color;
        ctx.fillStyle = arr.color;
        ctx.lineWidth = Math.max(6, sq * 0.14);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(endX - Math.cos(angle) * (headLen * 0.45), endY - Math.sin(angle) * (headLen * 0.45));
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - headLen * Math.cos(angle - Math.PI / 6), endY - headLen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(endX - headLen * Math.cos(angle + Math.PI / 6), endY - headLen * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 7. VFX
    if (vfxEnabled || state.gameOver) {
      vfxEngine.render(ctx, now, size);
    }

    ctx.restore();
  }, [state, variant, boardTheme, flippedView, vfxEnabled, showPseudoHints, selected, legalMoves, hintMove, sprites, vfxEngine, animRef, boardToScreen]);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    const step = () => {
      const now = performance.now();
      if (animRef.current && now - animRef.current.startTime >= animRef.current.duration) {
        animRef.current = null;
      }
      drawBoard();
      if (animRef.current || ((vfxEnabled || state.gameOver) && vfxEngine.isActive())) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }, [animRef, drawBoard, vfxEnabled, state.gameOver, vfxEngine]);

  useEffect(() => {
    const resize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      const size = Math.max(240, Math.floor(container.getBoundingClientRect().width));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBoard();
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [drawBoard]);

  useEffect(() => {
    drawBoard();
    if (animRef.current || vfxEngine.isActive()) startLoop();
  }, [drawBoard, startLoop, animRef, vfxEngine, redrawSignal]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleTap = (r: number, c: number) => {
    if (!canInteract) return;
    onFirstGesture();
    if (selected) {
      const match = legalMoves.find((m) => m.toR === r && m.toC === c);
      if (match) {
        onExecuteMove(match);
        return;
      }
    }
    const p = state.board[r][c];
    if (p && actingSide(p) === state.turn) {
      setSelected({ r, c });
      setLegalMoves(getLegalMovesForSquare(state, r, c));
    } else {
      setSelected(null);
      setLegalMoves([]);
    }
  };

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, size: rect.width };
  };

  const promoColor = pendingPromo ? state.board[pendingPromo.fromR][pendingPromo.fromC]?.color || 'w' : 'w';
  const isTimeout = state.resultText.includes('hết giờ');

  return (
    <div className="w-full max-w-[680px] board-frame rounded-2xl p-2.5 sm:p-3.5 relative">
      <div ref={containerRef} className="w-full aspect-square relative rounded-xl overflow-hidden">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          aria-label="Bàn cờ Vua Úp và Chiêu Thức"
          className="w-full h-full block cursor-pointer"
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            const pt = getPoint(e);
            const cell = screenToBoard(pt.x, pt.y, pt.size / 8);

            // Right-click: draw tactical circles / arrows (works anytime)
            if (e.button === 2) {
              if (!cell) return;
              const color = e.shiftKey
                ? 'rgba(244, 63, 94, 0.85)'
                : e.altKey
                  ? 'rgba(56, 189, 248, 0.85)'
                  : 'rgba(245, 158, 11, 0.85)';
              rightDragRef.current = { from: cell, color };
              return;
            }

            if (marksRef.current.squares.length > 0 || marksRef.current.arrows.length > 0) {
              marksRef.current = { squares: [], arrows: [] };
              drawBoard();
            }

            if (!canInteract) return;
            onFirstGesture();
            e.currentTarget.focus();
            if (!cell) return;
            cursorRef.current = cell;

            if (selected) {
              const match = legalMoves.find((m) => m.toR === cell.r && m.toC === cell.c);
              if (match) {
                onExecuteMove(match);
                return;
              }
            }
            const p = state.board[cell.r][cell.c];
            if (p && actingSide(p) === state.turn) {
              setSelected(cell);
              setLegalMoves(getLegalMovesForSquare(state, cell.r, cell.c));
              draggingRef.current = {
                fromR: cell.r,
                fromC: cell.c,
                startX: pt.x,
                startY: pt.y,
                x: pt.x,
                y: pt.y,
                piece: p,
                isDragging: false,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            } else {
              setSelected(null);
              setLegalMoves([]);
            }
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            const pt = getPoint(e);
            const drag = draggingRef.current;
            drag.x = pt.x;
            drag.y = pt.y;
            if (!drag.isDragging && Math.hypot(pt.x - drag.startX, pt.y - drag.startY) > 6) {
              drag.isDragging = true;
            }
            if (drag.isDragging) drawBoard();
          }}
          onPointerUp={(e) => {
            if (e.button === 2 && rightDragRef.current) {
              const { from, color } = rightDragRef.current;
              rightDragRef.current = null;
              const pt = getPoint(e);
              const to = screenToBoard(pt.x, pt.y, pt.size / 8);
              if (to) {
                if (to.r === from.r && to.c === from.c) {
                  const idx = marksRef.current.squares.findIndex((s) => s.r === to.r && s.c === to.c);
                  if (idx >= 0) marksRef.current.squares.splice(idx, 1);
                  else marksRef.current.squares.push({ r: to.r, c: to.c, color });
                } else {
                  const idx = marksRef.current.arrows.findIndex(
                    (a) => a.from.r === from.r && a.from.c === from.c && a.to.r === to.r && a.to.c === to.c
                  );
                  if (idx >= 0) marksRef.current.arrows.splice(idx, 1);
                  else marksRef.current.arrows.push({ from, to, color });
                }
                drawBoard();
              }
              return;
            }
            if (!draggingRef.current) return;
            const drag = draggingRef.current;
            draggingRef.current = null;
            const pt = getPoint(e);
            const cell = screenToBoard(pt.x, pt.y, pt.size / 8);
            if (cell && (cell.r !== drag.fromR || cell.c !== drag.fromC)) {
              const match = legalMoves.find((m) => m.toR === cell.r && m.toC === cell.c);
              if (match) {
                onExecuteMove(match);
                return;
              }
            }
            drawBoard();
          }}
          onKeyDown={(e) => {
            if (!canInteract) return;
            const step = flippedView ? -1 : 1;
            if (e.key === 'ArrowUp') { e.preventDefault(); cursorRef.current.r = Math.max(0, Math.min(7, cursorRef.current.r - step)); drawBoard(); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); cursorRef.current.r = Math.max(0, Math.min(7, cursorRef.current.r + step)); drawBoard(); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); cursorRef.current.c = Math.max(0, Math.min(7, cursorRef.current.c - step)); drawBoard(); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); cursorRef.current.c = Math.max(0, Math.min(7, cursorRef.current.c + step)); drawBoard(); }
            else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleTap(cursorRef.current.r, cursorRef.current.c); }
            else if (e.key === 'Escape') { setSelected(null); setLegalMoves([]); }
          }}
        />

        {/* Floating Emotes */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {emotes.map((em) => (
            <div
              key={em.id}
              className="emote-bubble absolute flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-950/90 border border-amber-400/50 shadow-2xl whitespace-nowrap"
              style={{ left: `${em.leftPct}%`, top: `${em.topPct}%` }}
            >
              <span className="text-2xl leading-none">{em.icon}</span>
              <span className="text-xs font-bold text-amber-200">{em.label}</span>
            </div>
          ))}
        </div>

        {/* Toast */}
        <div
          className={`pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-stone-950/90 border border-amber-400/50 text-amber-200 text-xs sm:text-sm font-semibold shadow-xl transition-opacity duration-300 whitespace-nowrap z-20 ${
            toastMsg ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {toastMsg || ''}
        </div>

        {/* Promotion Modal */}
        {pendingPromo && (
          <div className="absolute inset-0 bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-30">
            <div className="glass-panel rounded-2xl p-5 sm:p-6 max-w-lg w-full text-center shadow-2xl border border-amber-400/35">
              <h3 className="text-lg font-extrabold text-amber-300 mb-1">Phong cấp quân Tốt</h3>
              <p className="text-xs text-stone-400 mb-4">Chọn quân bạn muốn biến thành:</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(['Q', 'R', 'B', 'N'] as PieceType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onChoosePromo(t)}
                    className="group flex flex-col items-center justify-center p-3 rounded-xl bg-stone-900/90 hover:bg-amber-500/20 border border-stone-700 hover:border-amber-400 transition"
                  >
                    <img
                      src={`/pieces/${promoColor}${t}.png?v=4`}
                      onError={(e) => {
                        e.currentTarget.src = pieceUris[promoColor][t];
                      }}
                      alt={PIECE_NAMES_VI[t]}
                      className="w-24 h-24 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.7)] group-hover:scale-105 transition-transform"
                    />
                    <span className="text-xs font-bold text-stone-100 mt-1.5">{PIECE_NAMES_VI[t]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Game Over Modal */}
        {showGameOver && (() => {
          const isResign = state.resultText.toLowerCase().includes('đầu hàng');
          return (
            <div className="absolute inset-0 bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-30">
              <div className="glass-panel rounded-2xl p-6 max-w-sm w-full text-center shadow-2xl border border-amber-400/40">
                <div className="flex items-center justify-center mb-3 relative">
                  <div className="absolute w-24 h-24 rounded-full bg-amber-500/20 blur-xl pointer-events-none" />
                  {state.winner === 'draw' ? (
                    <div className="flex items-center justify-center -space-x-4 relative z-10">
                      <img
                        src="/pieces/wK.png?v=4"
                        alt="Vua Trắng"
                        className="w-20 h-20 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.7)]"
                      />
                      <img
                        src="/pieces/bK.png?v=4"
                        alt="Vua Đen"
                        className="w-20 h-20 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.7)]"
                      />
                    </div>
                  ) : (
                    <img
                      src={`/pieces/${state.winner === 'w' ? 'wK' : 'bK'}.png?v=4`}
                      alt={state.winner === 'w' ? 'Vua Trắng' : 'Vua Đen'}
                      className="w-28 h-28 object-contain relative z-10 drop-shadow-[0_8px_18px_rgba(245,158,11,0.35)]"
                    />
                  )}
                </div>
                <h2 className="text-xl font-extrabold text-amber-300 mb-1">
                  {state.winner === 'draw'
                    ? 'Hòa cờ!'
                    : isResign
                      ? 'Đầu hàng!'
                      : isTimeout
                        ? 'Hết thời gian!'
                        : state.resultText.includes('Chiếu bí')
                          ? 'Chiếu bí — Chiến thắng!'
                          : 'Chiến thắng!'}
                </h2>
                <p className="text-sm text-stone-300 mb-5">{state.resultText}</p>
                <div className="flex gap-2 justify-center">
                  <button
                    type="button"
                    onClick={onCloseGameOver}
                    className="px-4 py-2 rounded-xl text-sm font-medium bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-600 transition"
                  >
                    Xem bàn cờ
                  </button>
                  <button
                    type="button"
                    onClick={onPlayAgain}
                    className="px-4 py-2 rounded-xl text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-stone-950 transition"
                  >
                    {playAgainLabel}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
