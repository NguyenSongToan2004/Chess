export interface ChessPuzzle {
  id: string;
  title: string;
  difficulty: 'Dễ' | 'Vừa' | 'Khó';
  fen: string;
  /** UCI move sequence: player move, optional opponent reply, player move... */
  solution: string[];
  hint: string;
}

export const CHESS_PUZZLES: ChessPuzzle[] = [
  {
    id: 'p1',
    title: 'Chiếu bí hàng cuối #1',
    difficulty: 'Dễ',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    hint: 'Dùng Xe đột kích xuống hàng 8 để chiếu bí ngay lập tức.',
  },
  {
    id: 'p2',
    title: 'Nụ hôn của Hậu',
    difficulty: 'Dễ',
    fen: '6k1/5ppp/6b1/8/8/2B5/5PPP/4Q1K1 w - - 0 1',
    solution: ['e1e8'],
    hint: 'Hậu có thể lao thẳng xuống hàng 8 chiếu bí không cần che chắn.',
  },
  {
    id: 'p3',
    title: 'Đòn chiếu bí học giả',
    difficulty: 'Dễ',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1',
    solution: ['f3f7'],
    hint: 'Ô f7 chỉ có Vua Đen bảo vệ — Hậu kết hợp Tượng c4 đánh thẳng vào f7.',
  },
  {
    id: 'p4',
    title: 'Hậu phối hợp Tốt chiếu bí',
    difficulty: 'Dễ',
    fen: '5rk1/5p1p/5Pp1/8/8/8/6PP/4Q2K w - - 0 1',
    solution: ['e1e8'],
    hint: 'Tốt f6 đang khóa chặt đường chạy của Vua Đen — đưa Hậu xuống hàng 8.',
  },
  {
    id: 'p5',
    title: 'Mã chiếu bí ngạt (Smothered Mate)',
    difficulty: 'Vừa',
    fen: '6rk/6pp/7N/8/8/8/5PPP/6K1 w - - 0 1',
    solution: ['h6f7'],
    hint: 'Vua Đen bị vây kín bởi chính quân mình — nhảy Mã vào f7 để chiếu bí ngạt!',
  },
  {
    id: 'p6',
    title: 'Bắt Hậu treo giữa bàn',
    difficulty: 'Vừa',
    fen: 'r3k2r/ppp2ppp/2n5/3q4/3P4/2N5/PPP2PPP/R1B1K2R w KQkq - 0 1',
    solution: ['c3d5'],
    hint: 'Quân Hậu Đen ở d5 không có quân bảo vệ — ăn gọn bằng Mã c3.',
  },
  {
    id: 'p7',
    title: 'Đòn xiên Tượng bắt Xe',
    difficulty: 'Vừa',
    fen: '4k3/8/8/3r4/8/1B6/8/4K3 w - - 0 1',
    solution: ['b3d5'],
    hint: 'Tượng b3 đang ngắm thẳng vào Xe d5 trên đường chéo sáng.',
  },
  {
    id: 'p8',
    title: 'Chiếu bí 2 nước: Hy sinh Hậu',
    difficulty: 'Vừa',
    fen: '3r2k1/5ppp/8/8/8/8/4QPPP/3R2K1 w - - 0 1',
    solution: ['e2e8', 'd8e8', 'd1d8'],
    hint: 'Hy sinh Hậu xuống e8 để kéo Xe Đen rời khỏi ô d8, sau đó Xe d1 kết liễu.',
  },
  {
    id: 'p9',
    title: 'Phong cấp chiếu bí',
    difficulty: 'Vừa',
    fen: '6k1/4Pppp/8/8/8/8/5PPP/6K1 w - - 0 1',
    solution: ['e7e8q'],
    hint: 'Đẩy Tốt e7 xuống hàng 8 phong Hậu để chiếu bí ngay trên hàng cuối.',
  },
  {
    id: 'p10',
    title: 'Chiếu bí 2 nước: Đánh lạc hướng',
    difficulty: 'Khó',
    fen: '2r3k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
    solution: ['e2e8', 'c8e8', 'e1e8'],
    hint: 'Đưa Hậu xuống e8 buộc Xe c8 phải ăn, mở đường cho Xe e1 chiếu bí.',
  },
  {
    id: 'p11',
    title: 'Chiếu bí 2 nước: Phá phòng tuyến',
    difficulty: 'Khó',
    fen: 'r1b2rk1/pppp1ppp/8/4Q3/8/8/PPPP1PPP/4R1K1 w - - 0 1',
    solution: ['e5e8', 'f8e8', 'e1e8'],
    hint: 'Hy sinh Hậu xuống e8 để Xe e1 kết liễu ở hàng 8.',
  },
  {
    id: 'p12',
    title: 'Quân Đen phản công chiếu bí',
    difficulty: 'Khó',
    fen: '6k1/5ppp/8/8/8/3r4/5PPP/6K1 b - - 0 1',
    solution: ['d3d1'],
    hint: 'Bạn cầm Đen — dùng Xe d3 đột kích xuống hàng 1 để chiếu bí Vua Trắng!',
  },
];
