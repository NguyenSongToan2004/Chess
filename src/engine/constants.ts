import { BoardTheme, Color, PieceType } from '../types/chess';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const BACK_RANK_TYPES: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];

export const PIECE_NAMES_VI: Record<PieceType, string> = {
  K: 'Vua',
  Q: 'Hậu',
  R: 'Xe',
  B: 'Tượng',
  N: 'Mã',
  P: 'Tốt',
};

export const PSEUDO_SHORT_VI: Record<PieceType, string> = {
  Q: 'H',
  R: 'X',
  B: 'T',
  N: 'M',
  P: 'C',
  K: 'V',
};

export const PIECE_UNICODE: Record<Color, Record<PieceType, string>> = {
  w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' },
  b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' },
};

export const PIECE_VALUES: Record<PieceType, number> = {
  K: 20000,
  Q: 900,
  R: 500,
  B: 330,
  N: 320,
  P: 100,
};

export const EMOTE_ITEMS = [
  { icon: '⚡', label: 'Sấm sét!' },
  { icon: '🔥', label: 'Cháy quá!' },
  { icon: '😎', label: 'Dễ ợt!' },
  { icon: '😱', label: 'Ối giời ơi!' },
  { icon: '😂', label: 'Haha!' },
  { icon: '👏', label: 'Nước hay!' },
  { icon: '💀', label: 'Toang rồi!' },
  { icon: '🤯', label: 'Ảo thật đấy!' },
] as const;

export const AI_EMOTE_REPLIES = [
  { icon: '😎', label: 'Căng đấy!' },
  { icon: '⚡', label: 'Đỡ chiêu này!' },
  { icon: '😂', label: 'Haha!' },
  { icon: '🔥', label: 'Hết nước chấm!' },
  { icon: '🤯', label: 'Ghê thật!' },
] as const;

export const TIME_CONTROLS = [
  { value: '300+0', label: 'Chớp 5 phút (5+0)' },
  { value: '180+2', label: 'Chớp 3 phút +2s (3+2)' },
  { value: '60+0', label: 'Siêu chớp 1 phút (1+0)' },
  { value: '600+0', label: 'Nhanh 10 phút (10+0)' },
  { value: '0+0', label: 'Không giới hạn' },
] as const;

export const BOARD_THEMES: Record<
  BoardTheme,
  { label: string; light: string; dark: string; coordLight: string; coordDark: string }
> = {
  wood: {
    label: 'Gỗ Cổ Điển',
    light: '#ebd9ba',
    dark: '#a97b55',
    coordLight: '#8d5f3b',
    coordDark: '#f3e3c6',
  },
  emerald: {
    label: 'Lục Bảo',
    light: '#eeeed2',
    dark: '#769656',
    coordLight: '#5a783e',
    coordDark: '#f4f4de',
  },
  slate: {
    label: 'Đá Tối',
    light: '#cbd5e1',
    dark: '#475569',
    coordLight: '#334155',
    coordDark: '#e2e8f0',
  },
};

export const MATERIAL_POINTS: Record<PieceType, number> = {
  K: 0,
  Q: 9,
  R: 5,
  B: 3,
  N: 3,
  P: 1,
};
