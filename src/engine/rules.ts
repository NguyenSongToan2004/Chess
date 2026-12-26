import {
  Board,
  Color,
  GameSnapshot,
  GameState,
  GameVariant,
  Move,
  Piece,
  PieceType,
  Square,
} from '../types/chess';
import { BACK_RANK_TYPES, FILES } from './constants';

export function shuffle<T>(arr: T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function parseTimeControl(tcStr: string): { baseMs: number; incMs: number } {
  const parts = (tcStr || '0+0').split('+');
  return {
    baseMs: (parseInt(parts[0], 10) || 0) * 1000,
    incMs: (parseInt(parts[1], 10) || 0) * 1000,
  };
}

export function formatClock(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '∞';
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (clamped < 20000 && clamped > 0) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function clonePiece(p: Piece | null): Piece | null {
  return p ? { ...p } : null;
}

export function cloneBoard(b: Board): Board {
  return b.map((row) => row.map(clonePiece));
}

export function snapshotState(st: GameState): GameSnapshot {
  return {
    board: cloneBoard(st.board),
    turn: st.turn,
    enPassant: st.enPassant ? { ...st.enPassant } : null,
    captured: {
      w: st.captured.w.map((p) => ({ ...p })),
      b: st.captured.b.map((p) => ({ ...p })),
    },
    moveLog: st.moveLog.slice(),
    lastMove: st.lastMove ? { ...st.lastMove } : null,
    clocks: st.clocks ? { ...st.clocks } : null,
    clockRunning: st.clockRunning,
    gameOver: st.gameOver,
    resultText: st.resultText,
    winner: st.winner,
  };
}

export function effectiveType(piece: Piece): PieceType {
  return piece.revealed ? piece.realType : piece.pseudoType;
}

export function actingSide(piece: Piece): Color {
  return piece.revealed ? piece.color : piece.homeSide || piece.color;
}

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function coordName(r: number, c: number): string {
  return FILES[c] + String(8 - r);
}

export function createInitialState(variant: GameVariant, timeControl: string): GameState {
  const board: Board = Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null));
  const isMystery = variant === 'mystery' || variant === 'blind_mystery';
  const isBlind = variant === 'blind_mystery';
  const poolTemplate: PieceType[] = ['Q', 'R', 'R', 'B', 'B', 'N', 'N', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'];

  if (isBlind) {
    const combinedPool = shuffle([
      ...poolTemplate.map((t) => ({ color: 'w' as Color, realType: t })),
      ...poolTemplate.map((t) => ({ color: 'b' as Color, realType: t })),
    ]);
    let idx = 0;
    (['w', 'b'] as Color[]).forEach((side) => {
      const backRow = side === 'w' ? 7 : 0;
      const pawnRow = side === 'w' ? 6 : 1;
      for (let c = 0; c < 8; c++) {
        const pseudo = BACK_RANK_TYPES[c];
        if (pseudo === 'K') {
          board[backRow][c] = { color: side, homeSide: side, realType: 'K', pseudoType: 'K', revealed: true, hasMoved: false };
        } else {
          const picked = combinedPool[idx++];
          board[backRow][c] = { color: picked.color, homeSide: side, realType: picked.realType, pseudoType: pseudo, revealed: false, hasMoved: false };
        }
      }
      for (let c = 0; c < 8; c++) {
        const picked = combinedPool[idx++];
        board[pawnRow][c] = { color: picked.color, homeSide: side, realType: picked.realType, pseudoType: 'P', revealed: false, hasMoved: false };
      }
    });
  } else {
    (['w', 'b'] as Color[]).forEach((color) => {
      const backRow = color === 'w' ? 7 : 0;
      const pawnRow = color === 'w' ? 6 : 1;
      const shuffled = isMystery ? shuffle(poolTemplate) : null;
      let idx = 0;

      for (let c = 0; c < 8; c++) {
        const pseudo = BACK_RANK_TYPES[c];
        if (!isMystery || pseudo === 'K') {
          board[backRow][c] = { color, homeSide: color, realType: pseudo, pseudoType: pseudo, revealed: true, hasMoved: false };
        } else {
          board[backRow][c] = { color, homeSide: color, realType: shuffled![idx++], pseudoType: pseudo, revealed: false, hasMoved: false };
        }
      }
      for (let c = 0; c < 8; c++) {
        board[pawnRow][c] = {
          color,
          homeSide: color,
          realType: isMystery ? shuffled![idx++] : 'P',
          pseudoType: 'P',
          revealed: !isMystery,
          hasMoved: false,
        };
      }
    });
  }

  const tc = parseTimeControl(timeControl);
  return {
    board,
    turn: 'w',
    enPassant: null,
    captured: { w: [], b: [] },
    moveLog: [],
    lastMove: null,
    history: [],
    clocks: tc.baseMs > 0 ? { w: tc.baseMs, b: tc.baseMs } : null,
    clockRunning: false,
    gameOver: false,
    resultText: '',
    winner: null,
  };
}

export function findKing(board: Board, color: Color): Square | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.realType === 'K') return { r, c };
    }
  }
  return null;
}

export function isSquareAttacked(board: Board, targetR: number, targetC: number, byColor: Color): boolean {
  const pawnDir = byColor === 'w' ? -1 : 1;
  const fromPawnR = targetR - pawnDir;
  for (const dc of [-1, 1]) {
    const fc = targetC + dc;
    if (inBounds(fromPawnR, fc)) {
      const p = board[fromPawnR][fc];
      if (p && actingSide(p) === byColor && effectiveType(p) === 'P') return true;
    }
  }

  const knightDeltas = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  for (const [dr, dc] of knightDeltas) {
    const nr = targetR + dr;
    const nc = targetC + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && actingSide(p) === byColor && effectiveType(p) === 'N') return true;
    }
  }

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = targetR + dr;
      const nc = targetC + dc;
      if (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && actingSide(p) === byColor && effectiveType(p) === 'K') return true;
      }
    }
  }

  const ortho = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dr, dc] of ortho) {
    let nr = targetR + dr;
    let nc = targetC + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        const et = effectiveType(p);
        if (actingSide(p) === byColor && (et === 'R' || et === 'Q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
  for (const [dr, dc] of diag) {
    let nr = targetR + dr;
    let nc = targetC + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        const et = effectiveType(p);
        if (actingSide(p) === byColor && (et === 'B' || et === 'Q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isInCheck(board: Board, color: Color): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king.r, king.c, color === 'w' ? 'b' : 'w');
}

export function generatePseudoMoves(
  st: Pick<GameState, 'board' | 'enPassant'>,
  r: number,
  c: number
): Move[] {
  const board = st.board;
  const p = board[r][c];
  if (!p) return [];
  const moves: Move[] = [];
  const color = actingSide(p);
  const enemy: Color = color === 'w' ? 'b' : 'w';
  const et = effectiveType(p);

  if (et === 'P') {
    const dir = color === 'w' ? -1 : 1;
    const startRow = color === 'w' ? 6 : 1;
    const nr = r + dir;
    if (inBounds(nr, c) && !board[nr][c]) {
      moves.push({ fromR: r, fromC: c, toR: nr, toC: c });
      const nr2 = r + 2 * dir;
      if (!p.hasMoved && r === startRow && inBounds(nr2, c) && !board[nr2][c]) {
        moves.push({ fromR: r, fromC: c, toR: nr2, toC: c, isDoublePawn: true });
      }
    }
    for (const dc of [-1, 1]) {
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const target = board[nr][nc];
      if (target && actingSide(target) === enemy) {
        moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
      } else if (st.enPassant && st.enPassant.r === nr && st.enPassant.c === nc) {
        moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, isEnPassant: true });
      }
    }
  } else if (et === 'N') {
    const deltas = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dr, dc] of deltas) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const target = board[nr][nc];
      if (!target || actingSide(target) === enemy) moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
    }
  } else if (et === 'B' || et === 'R' || et === 'Q') {
    const dirs: [number, number][] = [];
    if (et === 'B' || et === 'Q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
    if (et === 'R' || et === 'Q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) {
          moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
        } else {
          if (actingSide(target) === enemy) moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (et === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const target = board[nr][nc];
        if (!target || actingSide(target) === enemy) moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
      }
    }
    const homeRow = color === 'w' ? 7 : 0;
    if (!p.hasMoved && r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, enemy)) {
      const hCorner = board[homeRow][7];
      if (hCorner && actingSide(hCorner) === color && !hCorner.hasMoved && effectiveType(hCorner) === 'R') {
        if (
          !board[homeRow][5] &&
          !board[homeRow][6] &&
          !isSquareAttacked(board, homeRow, 5, enemy) &&
          !isSquareAttacked(board, homeRow, 6, enemy)
        ) {
          moves.push({ fromR: homeRow, fromC: 4, toR: homeRow, toC: 6, isCastle: 'K' });
        }
      }
      const aCorner = board[homeRow][0];
      if (aCorner && actingSide(aCorner) === color && !aCorner.hasMoved && effectiveType(aCorner) === 'R') {
        if (
          !board[homeRow][1] &&
          !board[homeRow][2] &&
          !board[homeRow][3] &&
          !isSquareAttacked(board, homeRow, 3, enemy) &&
          !isSquareAttacked(board, homeRow, 2, enemy)
        ) {
          moves.push({ fromR: homeRow, fromC: 4, toR: homeRow, toC: 2, isCastle: 'Q' });
        }
      }
    }
  }

  return moves;
}

export function applyMoveOnBoard(board: Board, move: Move, promoChoice?: PieceType | null) {
  const next = cloneBoard(board);
  const moving = next[move.fromR][move.fromC]!;
  let captured = next[move.toR][move.toC];

  if (move.isEnPassant) {
    captured = next[move.fromR][move.toC];
    next[move.fromR][move.toC] = null;
  }

  next[move.fromR][move.fromC] = null;
  moving.hasMoved = true;
  const justRevealed = !moving.revealed;
  moving.revealed = true;

  const promoRow = moving.color === 'w' ? 0 : 7;
  let promotedTo: PieceType | null = null;
  if (moving.realType === 'P' && move.toR === promoRow) {
    promotedTo = promoChoice || 'Q';
    moving.realType = promotedTo;
  }

  next[move.toR][move.toC] = moving;

  let castleCornerRevealed: PieceType | null = null;
  if (move.isCastle) {
    const row = move.fromR;
    const rookFromC = move.isCastle === 'K' ? 7 : 0;
    const rookToC = move.isCastle === 'K' ? 5 : 3;
    const corner = next[row][rookFromC]!;
    next[row][rookFromC] = null;
    corner.hasMoved = true;
    if (!corner.revealed) {
      corner.revealed = true;
      castleCornerRevealed = corner.realType;
    }
    next[row][rookToC] = corner;
  }

  return { nextBoard: next, captured, justRevealed, promotedTo, castleCornerRevealed, movedPiece: moving };
}

export function getLegalMovesForSquare(
  st: Pick<GameState, 'board' | 'turn' | 'enPassant'>,
  r: number,
  c: number
): Move[] {
  const p = st.board[r][c];
  if (!p || actingSide(p) !== st.turn) return [];
  const color = st.turn;
  const pseudo = generatePseudoMoves(st, r, c);

  // Filter out any move that leaves own King in check (pinned piece, King walking into check, or ignoring check)
  return pseudo.filter((mv) => {
    const simBoard = cloneBoard(st.board);
    const moving = simBoard[mv.fromR][mv.fromC];
    // For unrevealed pieces (e.g. blind_mystery), don't leak spy identity before moving
    if (moving && !moving.revealed) {
      moving.color = color;
    }
    const { nextBoard } = applyMoveOnBoard(simBoard, mv, 'Q');
    return !isInCheck(nextBoard, color);
  });
}

export function getAllLegalMoves(
  st: Pick<GameState, 'board' | 'turn' | 'enPassant'>,
  color: Color
): Move[] {
  const all: Move[] = [];
  const temp = { ...st, turn: color };
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = st.board[r][c];
      if (p && actingSide(p) === color) {
        all.push(...getLegalMovesForSquare(temp, r, c));
      }
    }
  }
  return all;
}

export function needsPromotionPrompt(st: GameState, move: Move): boolean {
  const p = st.board[move.fromR][move.fromC];
  if (!p) return false;
  const promoRow = p.color === 'w' ? 0 : 7;
  return p.realType === 'P' && move.toR === promoRow;
}

export function countHiddenOnBoard(board: Board, color: Color): number {
  let n = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && actingSide(p) === color && !p.revealed) n++;
    }
  }
  return n;
}

export function createStateFromFEN(fen: string): GameState {
  const parts = fen.trim().split(/\s+/);
  const placement = parts[0] || '';
  const turn: Color = parts[1] === 'b' ? 'b' : 'w';
  const castling = parts[2] || '-';

  const board: Board = Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null));
  const ranks = placement.split('/');

  for (let r = 0; r < 8 && r < ranks.length; r++) {
    let c = 0;
    for (const ch of ranks[r]) {
      if (ch >= '1' && ch <= '8') {
        c += parseInt(ch, 10);
      } else if (c < 8) {
        const isWhite = ch === ch.toUpperCase();
        const color: Color = isWhite ? 'w' : 'b';
        const upper = ch.toUpperCase() as PieceType;
        if (['K', 'Q', 'R', 'B', 'N', 'P'].includes(upper)) {
          let hasMoved = true;
          if (upper === 'K') {
            hasMoved = isWhite ? !(castling.includes('K') || castling.includes('Q')) : !(castling.includes('k') || castling.includes('q'));
          } else if (upper === 'R') {
            if (isWhite && r === 7 && c === 7 && castling.includes('K')) hasMoved = false;
            else if (isWhite && r === 7 && c === 0 && castling.includes('Q')) hasMoved = false;
            else if (!isWhite && r === 0 && c === 7 && castling.includes('k')) hasMoved = false;
            else if (!isWhite && r === 0 && c === 0 && castling.includes('q')) hasMoved = false;
          } else if (upper === 'P') {
            hasMoved = isWhite ? r !== 6 : r !== 1;
          }
          board[r][c] = {
            color,
            homeSide: color,
            realType: upper,
            pseudoType: upper,
            revealed: true,
            hasMoved,
          };
          c++;
        }
      }
    }
  }

  return {
    board,
    turn,
    enPassant: null,
    captured: { w: [], b: [] },
    moveLog: [],
    lastMove: null,
    history: [],
    clocks: null,
    clockRunning: false,
    gameOver: false,
    resultText: '',
    winner: null,
  };
}

export function moveToUci(move: Move, promoChoice: PieceType | null = null): string {
  const base = `${FILES[move.fromC]}${8 - move.fromR}${FILES[move.toC]}${8 - move.toR}`;
  return promoChoice ? `${base}${promoChoice.toLowerCase()}` : base;
}

export function findMoveByUci(st: GameState, uci: string): { move: Move; promo: PieceType | null } | null {
  if (uci.length < 4) return null;
  const fromC = FILES.indexOf(uci[0] as (typeof FILES)[number]);
  const fromR = 8 - parseInt(uci[1], 10);
  const toC = FILES.indexOf(uci[2] as (typeof FILES)[number]);
  const toR = 8 - parseInt(uci[3], 10);
  const promoChar = uci[4]?.toUpperCase() as PieceType | undefined;
  const promo: PieceType | null =
    promoChar && ['Q', 'R', 'B', 'N'].includes(promoChar) ? promoChar : null;

  const legal = getLegalMovesForSquare(st, fromR, fromC);
  const match = legal.find((m) => m.toR === toR && m.toC === toC);
  return match ? { move: match, promo } : null;
}
