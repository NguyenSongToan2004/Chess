import React from 'react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 bg-stone-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl max-h-[88vh] overflow-y-auto custom-scroll">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-extrabold text-amber-300">Luật chơi &amp; Phím tắt</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 flex items-center justify-center"
          >
            ✕
          </button>
        </div>
        <ul className="space-y-2.5 text-sm text-stone-300 leading-relaxed list-disc pl-5">
          <li>
            <strong className="text-amber-100">Bảo vệ Vua chuẩn luật:</strong> Không thể di chuyển quân làm lộ Vua bị chiếu (quân bị ghim) và Vua không thể tự bước vào ô đang bị đối thủ khống chế. Hết nước đi khi đang bị chiếu là <strong>Chiếu bí</strong>; hết nước đi khi không bị chiếu là <strong>Hòa bí nước (Stalemate)</strong>.
          </li>
          <li>
            <strong className="text-amber-100">3 Thể thức:</strong> <strong>Cờ Vua Úp</strong> (15 quân ẩn mỗi bên), <strong>Cờ Úp Mù Màu</strong> (trộn chung 30 quân Trắng + Đen úp đồng màu, mở ra có thể gặp gián điệp), và <strong>Cờ Vua Thường</strong>.
          </li>
          <li>
            <strong className="text-amber-100">Chiêu thức &amp; Rung chấn:</strong> Hậu (Thiên Lôi), Xe (Hỏa Xung Kích), Tượng (Quang Tiễn), Mã (Giẫm Rung Đất), Tốt (Trảm Phong), Vua (Sóng Hoàng Kim).
          </li>
          <li>
            <strong className="text-amber-100">Chơi Online nhanh:</strong> Bấm <strong>Tạo phòng ngay</strong> để lấy mã 4 số hoặc <strong>Copy Link mời</strong> gửi bạn bè — mở link là tự động kết nối vào bàn chơi.
          </li>
        </ul>

        <div className="mt-4 pt-3 border-t border-stone-800">
          <div className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2">Phím tắt nhanh</div>
          <div className="flex flex-wrap gap-2 text-xs text-stone-300">
            <span className="px-2 py-1 rounded-lg bg-stone-900 border border-stone-700">
              <kbd className="font-mono font-bold text-amber-300">F</kbd> Xoay bàn
            </span>
            <span className="px-2 py-1 rounded-lg bg-stone-900 border border-stone-700">
              <kbd className="font-mono font-bold text-amber-300">Z</kbd> Đi lại
            </span>
            <span className="px-2 py-1 rounded-lg bg-stone-900 border border-stone-700">
              <kbd className="font-mono font-bold text-amber-300">M</kbd> Tắt/bật tiếng
            </span>
          </div>
        </div>

        <div className="mt-5 text-right">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-stone-950 transition"
          >
            Đã hiểu, vào chiến!
          </button>
        </div>
      </div>
    </div>
  );
};
