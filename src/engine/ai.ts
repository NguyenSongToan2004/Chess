import { AIDifficulty, Board, Color, GameState, GameVariant, Move } from '../types/chess';
import { PIECE_VALUES } from './constants';
import { actingSide, applyMoveOnBoard, cloneBoard, getAllLegalMoves, isInCheck } from './rules';

export function evaluateBoard(board: Board, aiColor: Color): number {
  const hiddenVal = 235;
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      let val = 0;
      if (p.revealed) {
        val = PIECE_VALUES[p.realType];
        const centerDist = Math.abs(3.5 - r) + Math.abs(3.5 - c);
        val += (7 - centerDist) * 5;
        if (p.realType === 'P') {
          const advance = p.color === 'w' ? 7 - r : r;
          val += advance * 14;
        }
      } else {
        val = hiddenVal + (p.pseudoType === 'Q' ? 25 : p.pseudoType === 'R' ? 15 : 0);
      }
      score += actingSide(p) === aiColor ? val : -val;
    }
  }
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
  if (attacker && !attacker.revealed) s += 20;
  return s;
}

function alphaBeta(
  board: Board,
  turn: Color,
  aiColor: Color,
  variant: GameVariant,
  depth: number,
  alpha: number,
  beta: number
): number {
  const moves = getAllLegalMoves({ board, turn, enPassant: null }, turn);
  if (moves.length === 0) return 0;

  // Immediate king capture check
  for (const mv of moves) {
    const target = board[mv.toR][mv.toC];
    if (target && target.realType === 'K') {
      return turn === aiColor ? 100000 + depth * 100 : -100000 - depth * 100;
    }
  }

  if (depth <= 0) {
    return evaluateBoard(board, aiColor);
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
      const val = alphaBeta(nextBoard, nextTurn, aiColor, variant, depth - 1, alpha, beta);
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
      const val = alphaBeta(nextBoard, nextTurn, aiColor, variant, depth - 1, alpha, beta);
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
      let score = evaluateBoard(nextBoard, aiColor) + (Math.random() - 0.5) * 140;
      if (isInCheck(nextBoard, aiColor)) score -= 50000;
      return { mv, score };
    });
    scored.sort((a, b) => b.score - a.score);
    const poolSize = Math.min(4, scored.length);
    return scored[Math.floor(Math.random() * poolSize)].mv;
  }

  // Hard: 3-ply Minimax with Alpha-Beta pruning
  if (difficulty === 'hard') {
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

      let score = alphaBeta(nextBoard, oppColor, aiColor, variant, 2, alpha, beta);
      if (wasHidden) score += 10;
      score += (Math.random() - 0.5) * 3;

      if (score > bestScore + 1e-6) {
        bestScore = score;
        bestMoves = [mv];
      } else if (Math.abs(score - bestScore) <= 1e-6) {
        bestMoves.push(mv);
      }
      if (bestScore > alpha) alpha = bestScore;
    }

    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  // Medium: 2-ply evaluation
  let bestScore = -Infinity;
  let bestMoves: Move[] = [];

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

    const oppMoves = getAllLegalMoves({ board: nextBoard, turn: oppColor, enPassant: null }, oppColor);
    let worstReply = Infinity;
    for (const omv of oppMoves) {
      const { nextBoard: b2 } = applyMoveOnBoard(nextBoard, omv, 'Q');
      let ev = evaluateBoard(b2, aiColor);
      if (wasHidden) ev += 12;
      if (ev < worstReply) worstReply = ev;
    }
    const score = (oppMoves.length === 0 ? 0 : worstReply) + (Math.random() - 0.5) * 6;

    if (score > bestScore + 1e-6) {
      bestScore = score;
      bestMoves = [mv];
    } else if (Math.abs(score - bestScore) <= 1e-6) {
      bestMoves.push(mv);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
