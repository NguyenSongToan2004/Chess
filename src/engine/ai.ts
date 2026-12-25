import { Board, Color, GameState, GameVariant, Move } from '../types/chess';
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

export function pickAIMove(st: GameState, variant: GameVariant): Move | null {
  const aiColor = st.turn;
  const oppColor: Color = aiColor === 'w' ? 'b' : 'w';
  const moves = getAllLegalMoves(st, aiColor);
  if (moves.length === 0) return null;

  for (const mv of moves) {
    const target = st.board[mv.toR][mv.toC];
    if (target && target.realType === 'K') return mv;
  }

  moves.sort((a, b) => {
    const capA = st.board[a.toR][a.toC] ? 10 : 0;
    const capB = st.board[b.toR][b.toC] ? 10 : 0;
    const revA = !st.board[a.fromR][a.fromC]!.revealed ? 2 : 0;
    const revB = !st.board[b.fromR][b.fromC]!.revealed ? 2 : 0;
    return capB + revB - (capA + revA);
  });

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
