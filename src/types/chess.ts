export type Color = 'w' | 'b';
export type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
export type GameVariant = 'mystery' | 'blind_mystery' | 'classic';
export type GameMode = 'ai' | 'pvp' | 'online' | 'puzzle';
export type OnlineRole = 'host' | 'guest' | null;
export type BoardTheme = 'wood' | 'emerald' | 'slate';
export type PieceSet = 'custom' | 'classic';
export type AIDifficulty = 'easy' | 'medium' | 'hard' | 'master';

export interface Piece {
  color: Color;
  homeSide: Color;
  realType: PieceType;
  pseudoType: PieceType;
  revealed: boolean;
  hasMoved: boolean;
}

export type Board = (Piece | null)[][];

export interface Square {
  r: number;
  c: number;
}

export interface Move {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  isDoublePawn?: boolean;
  isEnPassant?: boolean;
  isCastle?: 'K' | 'Q';
}

export interface EnPassantTarget {
  r: number;
  c: number;
  pawnR: number;
  pawnC: number;
}

export interface MoveLogItem {
  sideLabel: string;
  color: Color;
  desc: string;
  justRevealed: boolean;
  captured: boolean;
}

export interface Clocks {
  w: number;
  b: number;
}

export interface GameSnapshot {
  board: Board;
  turn: Color;
  enPassant: EnPassantTarget | null;
  captured: { w: Piece[]; b: Piece[] };
  moveLog: MoveLogItem[];
  lastMove: { fromR: number; fromC: number; toR: number; toC: number } | null;
  clocks: Clocks | null;
  clockRunning: boolean;
  gameOver: boolean;
  resultText: string;
  winner: Color | 'draw' | null;
}

export interface GameState extends GameSnapshot {
  history: GameSnapshot[];
}

export interface FloatingEmote {
  id: number;
  icon: string;
  label: string;
  leftPct: number;
  topPct: number;
}

export interface MatchRecord {
  id: string;
  date: number;
  variant: GameVariant;
  mode: GameMode;
  opponent: string;
  result: 'win' | 'loss' | 'draw';
  moves: number;
}

export interface HeadToHeadStats {
  wins: number;
  losses: number;
  draws: number;
}

export interface PlayerProfile {
  name: string;
  avatar: string;
  vfxEnabled: boolean;
  soundOn: boolean;
  pieceSet: PieceSet;
  aiDifficulty: AIDifficulty;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  bestStreak: number;
  recentMatches: MatchRecord[];
  headToHead: Record<string, HeadToHeadStats>;
  solvedPuzzles: string[];
}

export type OnlinePayload =
  | { type: 'init'; variant: GameVariant; timeControl: string; board: Board; hostColor?: Color }
  | { type: 'sync_state'; variant: GameVariant; timeControl: string; hostColor: Color; snapshot: GameSnapshot }
  | { type: 'move'; move: Move; promoChoice: PieceType | null; clocks: Clocks | null }
  | { type: 'emote'; icon: string; label: string }
  | { type: 'profile'; name: string; avatar: string }
  | { type: 'resign'; side: Color }
  | { type: 'draw_offer' }
  | { type: 'draw_accept' }
  | { type: 'draw_decline' }
  | { type: 'rematch_offer' }
  | { type: 'rematch_accept' };
