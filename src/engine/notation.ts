import { GameState, GameVariant } from '../types/chess';
import { FILES } from './constants';

export function boardToFEN(state: GameState): string {
  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let rowStr = '';
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          rowStr += String(empty);
          empty = 0;
        }
        const ch = p.realType;
        rowStr += p.color === 'w' ? ch.toUpperCase() : ch.toLowerCase();
      }
    }
    if (empty > 0) rowStr += String(empty);
    rows.push(rowStr);
  }

  // Castling availability
  let castling = '';
  const wk = state.board[7][4];
  if (wk && wk.color === 'w' && wk.realType === 'K' && !wk.hasMoved) {
    const wrH = state.board[7][7];
    const wrA = state.board[7][0];
    if (wrH && wrH.color === 'w' && wrH.realType === 'R' && !wrH.hasMoved) castling += 'K';
    if (wrA && wrA.color === 'w' && wrA.realType === 'R' && !wrA.hasMoved) castling += 'Q';
  }
  const bk = state.board[0][4];
  if (bk && bk.color === 'b' && bk.realType === 'K' && !bk.hasMoved) {
    const brH = state.board[0][7];
    const brA = state.board[0][0];
    if (brH && brH.color === 'b' && brH.realType === 'R' && !brH.hasMoved) castling += 'k';
    if (brA && brA.color === 'b' && brA.realType === 'R' && !brA.hasMoved) castling += 'q';
  }
  if (!castling) castling = '-';

  const ep = state.enPassant ? `${FILES[state.enPassant.c]}${8 - state.enPassant.r}` : '-';
  const fullMove = Math.floor(state.moveLog.length / 2) + 1;

  return `${rows.join('/')} ${state.turn} ${castling} ${ep} 0 ${fullMove}`;
}

export function exportPGN(
  state: GameState,
  meta: { white: string; black: string; variant: GameVariant }
): string {
  const now = new Date();
  const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  const result = !state.gameOver
    ? '*'
    : state.winner === 'w'
      ? '1-0'
      : state.winner === 'b'
        ? '0-1'
        : '1/2-1/2';

  const eventName =
    meta.variant === 'classic'
      ? 'Vua Co - Classic'
      : meta.variant === 'mystery'
        ? 'Vua Co - Co Up'
        : 'Vua Co - Up Mu Mau';

  const headers = [
    `[Event "${eventName}"]`,
    `[Site "Vua Co Web"]`,
    `[Date "${dateStr}"]`,
    `[White "${meta.white}"]`,
    `[Black "${meta.black}"]`,
    `[Result "${result}"]`,
  ];

  const movesTokens: string[] = [];
  for (let i = 0; i < state.moveLog.length; i++) {
    const item = state.moveLog[i];
    // Convert readable Vietnamese log to clean PGN-friendly token
    const cleanDesc = item.desc
      .replace(/\s*\[.*?\]/g, '')
      .replace(/→/g, '-')
      .replace(/×/g, 'x')
      .replace(/[♔♕♖♗♘♙♚♛♜♝♞♟]/g, (sym) => {
        const map: Record<string, string> = {
          '♔': 'K', '♚': 'K',
          '♕': 'Q', '♛': 'Q',
          '♖': 'R', '♜': 'R',
          '♗': 'B', '♝': 'B',
          '♘': 'N', '♞': 'N',
          '♙': '', '♟': '',
        };
        return map[sym] ?? '';
      })
      .replace(/\s+/g, '');

    if (i % 2 === 0) {
      movesTokens.push(`${Math.floor(i / 2) + 1}. ${cleanDesc}`);
    } else {
      movesTokens.push(cleanDesc);
    }
  }
  movesTokens.push(result);

  return `${headers.join('\n')}\n\n${movesTokens.join(' ')}`;
}
