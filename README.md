# Cờ Vua Úp & Chiêu Thức (React + TypeScript + Vite)

Game cờ vua nhiều thể thức viết bằng **React 18 + TypeScript + Tailwind CSS + HTML5 Canvas + Web Audio API + WebRTC P2P**.

## Tính năng chính
- **3 Thể thức:** Cờ Vua Úp (`mystery`), Cờ Úp Mù Màu (`blind_mystery` — trộn 30 quân úp đồng màu, mở ra có thể gặp gián điệp), và Cờ Vua Thường (`classic`).
- **3 Chế độ chơi:** Đấu với AI (Minimax 2 lớp công bằng), 2 Người chung máy, và Chơi Online P2P trực tiếp qua WebRTC DataChannel (không cần backend).
- **Đồng hồ tính giờ:** `1+0`, `3+2`, `5+0`, `10+0`, và `Không giới hạn` với cảnh báo dưới 10 giây.
- **Đánh tới khi ăn Vua:** Không tự dừng khi chiếu bí — lao quân ăn trực tiếp Vua để kích hoạt hiệu ứng kết liễu.
- **Chiêu thức nguyên tố & Âm thanh:** Bộ quân Staunton SVG sắc nét, Mã giẫm nứt đất lan sóng rung, Hậu giáng thiên lôi, Xe hỏa xung kích, Tượng quang tiễn, Tốt trảm phong, Vua sóng hoàng kim + nút bật/tắt hiệu ứng và thanh gửi icon biểu cảm.

## Chạy local
```bash
npm install
npm run dev
```

## Build để deploy (Vercel / Netlify / Cloudflare Pages / GitHub Pages)
```bash
npm run build
```
Thư mục `dist/` sau khi build có thể deploy trực tiếp lên mọi nền tảng static hosting.
