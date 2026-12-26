import { AIDifficulty, Board, Color, GameState, GameVariant, Move, PieceType } from '../types/chess';
import { PIECE_VALUES } from './constants';
import { actingSide, applyMoveOnBoard, cloneBoard, findMoveByUci, getAllLegalMoves, isInCheck, moveToUci } from './rules';

// Piece-Square Tables (from White's perspective, row 0 = rank 8, row 7 = rank 1)
// Encourages center pawns, Knight/Bishop development, King safety/castling, and discourages random wing-pawn pushes.
const PST: Record<PieceType, number[][]> = {
  P: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [55, 55, 55, 55, 55, 55, 55, 55],
    [10, 10, 20, 32, 32, 20, 10, 10],
    [2, 4, 10, 28, 28, 10, 4, 2],
    [-4, -2, 6, 26, 26, 6, -2, -4],
    [-2, -6, -6, 4, 4, -6, -6, -2],
    [6, 10, 10, -22, -22, 10, 10, 6],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  N: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-30, 5, 18, 22, 22, 18, 5, -30],
    [-30, 5, 22, 28, 28, 22, 5, -30],
    [-30, 0, 22, 28, 28, 22, 0, -30],
    [-30, 8, 20, 22, 22, 20, 8, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-50, -45, -30, -30, -30, -30, -45, -50],
  ],
  B: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 5, 0, 0, 0, 0, 5, -10],
    [-10, 12, 12, 12, 12, 12, 12, -10],
    [-10, 4, 14, 18, 18, 14, 4, -10],
    [-10, 10, 16, 18, 18, 16, 10, -10],
    [-10, 12, 14, 14, 14, 14, 12, -10],
    [-10, 8, 2, 0, 0, 2, 8, -10],
    [-20, -14, -14, -10, -10, -14, -14, -20],
  ],
  R: [
    [0, 0, 5, 10, 10, 5, 0, 0],
    [6, 16, 16, 16, 16, 16, 16, 6],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [0, 0, 6, 14, 14, 10, 0, 0],
  ],
  Q: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 6, 6, 6, 6, 0, -10],
    [-5, 0, 6, 8, 8, 6, 0, -5],
    [0, 0, 6, 8, 8, 6, 0, -5],
    [-10, 5, 6, 6, 6, 6, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20],
  ],
  K: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 35, 12, 0, 0, 12, 35, 20],
  ],
};

// Lightweight classic opening book keyed by space-separated UCI history
const OPENING_BOOK: Record<string, string[]> = {
  '': ['e2e4', 'd2d4', 'g1f3', 'c2c4'],
  'e2e4': ['e7e5', 'c7c5', 'e7e6', 'c7c6'],
  'd2d4': ['d7d5', 'g8f6', 'e7e6'],
  'c2c4': ['e7e5', 'g8f6', 'c7c5'],
  'g1f3': ['d7d5', 'g8f6', 'c7c5'],
  'e2e4 e7e5': ['g1f3', 'f1c4', 'b1c3'],
  'e2e4 e7e5 g1f3': ['b8c6', 'g8f6'],
  'e2e4 e7e5 g1f3 b8c6': ['f1c4', 'f1b5', 'd2d4'],
  'e2e4 e7e5 g1f3 b8c6 f1c4': ['f8c5', 'g8f6'],
  'e2e4 e7e5 g1f3 b8c6 f1b5': ['a7a6', 'g8f6'],
  'e2e4 c7c5': ['g1f3', 'b1c3'],
  'e2e4 c7c5 g1f3': ['d7d6', 'b8c6', 'e7e6'],
  'e2e4 e7e6': ['d2d4', 'g1f3'],
  'e2e4 e7e6 d2d4': ['d7d5'],
  'e2e4 c7c6': ['d2d4', 'b1c3'],
  'e2e4 c7c6 d2d4': ['d7d5'],
  'd2d4 d7d5': ['c2c4', 'g1f3', 'c1f4'],
  'd2d4 d7d5 c2c4': ['e7e6', 'c7c6', 'g8f6'],
  'd2d4 g8f6': ['c2c4', 'g1f3', 'c1f4'],
  'd2d4 g8f6 c2c4': ['e7e6', 'g7g6'],
};

function tryOpeningBook(st: GameState, variant: GameVariant): Move | null {
  if (variant !== 'classic' || st.moveLog.length > 5) return null;
  // Reconstruct UCI sequence from history snapshots + lastMove
  const uciSeq: string[] = [];
  for (let i = 1; i < st.history.length; i++) {
    const lm = st.history[i].lastMove;
    if (lm) uciSeq.push(moveToUci({ fromR: lm.fromR, fromC: lm.fromC, toR: lm.toR, toC: lm.toC }));
  }
  if (st.lastMove) {
    uciSeq.push(
      moveToUci({
        fromR: st.lastMove.fromR,
        fromC: st.lastMove.fromC,
        toR: st.lastMove.toR,
        toC: st.lastMove.toC,
      })
    );
  }
  const key = uciSeq.join(' ');
  const candidates = OPENING_BOOK[key];
  if (!candidates || candidates.length === 0) return null;

  const shuffled = candidates.slice().sort(() => Math.random() - 0.5);
  for (const uci of shuffled) {
    const found = findMoveByUci(st, uci);
    if (found) return found.move;
  }
  return null;
}

export function evaluateBoard(board: Board, aiColor: Color): number {
  const hiddenVal = 235;
  let score = 0;
  let wBishops = 0;
  let bBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      let val = 0;
      if (p.revealed) {
        val = PIECE_VALUES[p.realType];
        const pstRow = p.color === 'w' ? r : 7 - r;
        val += PST[p.realType][pstRow][c];
        if (p.realType === 'B') {
          if (p.color === 'w') wBishops++;
          else bBishops++;
        }
      } else {
        val = hiddenVal + (p.pseudoType === 'Q' ? 25 : p.pseudoType === 'R' ? 15 : 0);
      }
      score += actingSide(p) === aiColor ? val : -val;
    }
  }

  // Bishop pair bonus
  if (wBishops >= 2) score += aiColor === 'w' ? 30 : -30;
  if (bBishops >= 2) score += aiColor === 'b' ? 30 : -30;

  return score;
}

function scoreMoveOrdering(board: Board, mv: Move): number {
  const target = board[mv.toR][mv.toC];
  const attacker = board[mv.fromR][mv.fromC];
  let s = 0;
  if (target) {
    const victimVal = target.revealed ? PIECE_VALUES[target.realType] : 240;
    const atkVal = attacker && attacker.revealed ? PIECE_VALUES[attacker.realType] : 240;
    s += victimVal * 10 - atkVal;
  }
  if (mv.isCastle) s += 80;
  if (attacker && attacker.revealed && (attacker.realType === 'N' || attacker.realType === 'B')) {
    const homeRow = attacker.color === 'w' ? 7 : 0;
    if (mv.fromR === homeRow) s += 35;
  }
  if (attacker && !attacker.revealed) s += 20;
  return s;
}

function quiescence(
  board: Board,
  turn: Color,
  aiColor: Color,
  variant: GameVariant,
  qDepth: number,
  alpha: number,
  beta: number
): number {
  const standPat = evaluateBoard(board, aiColor);
  const maximizing = turn === aiColor;

  if (qDepth <= 0) return standPat;

  if (maximizing) {
    if (standPat >= beta) return standPat;
    if (standPat > alpha) alpha = standPat;
  } else {
    if (standPat <= alpha) return standPat;
    if (standPat < beta) beta = standPat;
  }

  const allMoves = getAllLegalMoves({ board, turn, enPassant: null }, turn);
  const captures = allMoves.filter((mv) => board[mv.toR][mv.toC] !== null);
  if (captures.length === 0) return standPat;

  captures.sort((a, b) => scoreMoveOrdering(board, b) - scoreMoveOrdering(board, a));
  const nextTurn: Color = turn === 'w' ? 'b' : 'w';

  if (maximizing) {
    let best = standPat;
    for (const mv of captures) {
      const target = board[mv.toR][mv.toC];
      if (target && target.realType === 'K') return 100000;
      const sim = cloneBoard(board);
      const orig = sim[mv.fromR][mv.fromC]!;
      if (variant === 'blind_mystery' && !orig.revealed) {
        orig.color = turn;
        orig.realType = 'N';
      }
      const { nextBoard } = applyMoveOnBoard(sim, mv, 'Q');
      const val = quiescence(nextBoard, nextTurn, aiColor, variant, qDepth - 1, alpha, beta);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = standPat;
    for (const mv of captures) {
      const target = board[mv.toR][mv.toC];
      if (target && target.realType === 'K') return -100000;
      const sim = cloneBoard(board);
      const orig = sim[mv.fromR][mv.fromC]!;
      if (variant === 'blind_mystery' && !orig.revealed) {
        orig.color = turn;
        orig.realType = 'N';
      }
      const { nextBoard } = applyMoveOnBoard(sim, mv, 'Q');
      const val = quiescence(nextBoard, nextTurn, aiColor, variant, qDepth - 1, alpha, beta);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function alphaBeta(
  board: Board,
  turn: Color,
  aiColor: Color,
  variant: GameVariant,
  depth: number,
  alpha: number,
  beta: number,
  useQuiescence: boolean
): number {
  const moves = getAllLegalMoves({ board, turn, enPassant: null }, turn);
  if (moves.length === 0) {
    if (isInCheck(board, turn)) {
      return turn === aiColor ? -100000 - depth * 100 : 100000 + depth * 100;
    }
    return 0;
  }

  for (const mv of moves) {
    const target = board[mv.toR][mv.toC];
    if (target && target.realType === 'K') {
      return turn === aiColor ? 100000 + depth * 100 : -100000 - depth * 100;
    }
  }

  if (depth <= 0) {
    return useQuiescence
      ? quiescence(board, turn, aiColor, variant, 2, alpha, beta)
      : evaluateBoard(board, aiColor);
  }

  moves.sort((a, b) => scoreMoveOrdering(board, b) - scoreMoveOrdering(board, a));

  const maximizing = turn === aiColor;
  const nextTurn: Color = turn === 'w' ? 'b' : 'w';

  if (maximizing) {
    let best = -Infinity;
    for (const mv of moves) {
      const sim = cloneBoard(board);
      const orig = sim[mv.fromR][mv.fromC]!;
      if (variant === 'blind_mystery' && !orig.revealed) {
        orig.color = turn;
        orig.realType = 'N';
      }
      const { nextBoard } = applyMoveOnBoard(sim, mv, 'Q');
      const val = alphaBeta(nextBoard, nextTurn, aiColor, variant, depth - 1, alpha, beta, useQuiescence);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const mv of moves) {
      const sim = cloneBoard(board);
      const orig = sim[mv.fromR][mv.fromC]!;
      if (variant === 'blind_mystery' && !orig.revealed) {
        orig.color = turn;
        orig.realType = 'N';
      }
      const { nextBoard } = applyMoveOnBoard(sim, mv, 'Q');
      const val = alphaBeta(nextBoard, nextTurn, aiColor, variant, depth - 1, alpha, beta, useQuiescence);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function pickAIMove(
  st: GameState,
  variant: GameVariant,
  difficulty: AIDifficulty = 'medium'
): Move | null {
  const aiColor = st.turn;
  const oppColor: Color = aiColor === 'w' ? 'b' : 'w';
  const moves = getAllLegalMoves(st, aiColor);
  if (moves.length === 0) return null;

  // Always capture enemy King immediately if possible
  for (const mv of moves) {
    const target = st.board[mv.toR][mv.toC];
    if (target && target.realType === 'K') return mv;
  }

  // Use opening book for Classic Chess on Medium/Hard/Master
  if (difficulty !== 'easy') {
    const bookMove = tryOpeningBook(st, variant);
    if (bookMove) return bookMove;
  }

  moves.sort((a, b) => scoreMoveOrdering(st.board, b) - scoreMoveOrdering(st.board, a));

  // Easy: 1-ply evaluation with human-like randomness
  if (difficulty === 'easy') {
    const scored = moves.map((mv) => {
      const simBoard = cloneBoard(st.board);
      const orig = simBoard[mv.fromR][mv.fromC]!;
      if (variant === 'blind_mystery' && !orig.revealed) {
        orig.color = aiColor;
        orig.realType = 'N';
      }
      const { nextBoard } = applyMoveOnBoard(simBoard, mv, 'Q');
      let score = evaluateBoard(nextBoard, aiColor) + (Math.random() - 0.5) * 110;
      if (isInCheck(nextBoard, aiColor)) score -= 50000;
      return { mv, score };
    });
    scored.sort((a, b) => b.score - a.score);
    const poolSize = Math.min(4, scored.length);
    return scored[Math.floor(Math.random() * poolSize)].mv;
  }

  // Medium (2-ply), Hard (3-ply Alpha-Beta), Master (4-ply Alpha-Beta + Quiescence)
  const searchDepth = difficulty === 'master' ? 3 : difficulty === 'hard' ? 2 : 1;
  const useQuiescence = difficulty === 'master' || difficulty === 'hard';
  const tieMargin = difficulty === 'master' ? 2 : difficulty === 'hard' ? 4 : 12;

  let bestScore = -Infinity;
  let bestMoves: Move[] = [];
  let alpha = -Infinity;
  const beta = Infinity;

  for (const mv of moves) {
    const simBoard = cloneBoard(st.board);
    const orig = simBoard[mv.fromR][mv.fromC]!;
    const wasHidden = !orig.revealed;
    if (variant === 'blind_mystery' && wasHidden) {
      orig.color = aiColor;
      orig.realType = 'N';
    }
    const { nextBoard } = applyMoveOnBoard(simBoard, mv, 'Q');

    if (isInCheck(nextBoard, aiColor)) {
      const pen = -90000 + evaluateBoard(nextBoard, aiColor);
      if (pen > bestScore) {
        bestScore = pen;
        bestMoves = [mv];
      }
      continue;
    }

    let score = alphaBeta(nextBoard, oppColor, aiColor, variant, searchDepth, alpha - tieMargin, beta, useQuiescence);
    if (wasHidden) score += 10;

    if (score > bestScore + tieMargin) {
      bestScore = score;
      bestMoves = [mv];
    } else if (score >= bestScore - tieMargin) {
      if (score > bestScore) bestScore = score;
      bestMoves.push(mv);
    }
    if (bestScore > alpha) alpha = bestScore;
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
