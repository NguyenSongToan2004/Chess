# Checklist Tính năng Mới — Vua cờ

Tài liệu tổng hợp toàn bộ tính năng đã bổ sung và danh sách kiểm tra nhanh trước khi đẩy lên GitHub / Deploy.

---

## 1. Chơi Online 100% qua Firebase Realtime Database
- [x] Đồng bộ nước đi, biểu cảm, hồ sơ, đầu hàng, xin hòa và tái đấu trực tiếp qua Firebase RTDB (hoạt động ổn định qua 4G / NAT chặt).
- [x] Tạo phòng nhận **mã 4 số** + nút **Copy link mời** (`?room=XXXX`), mở link là tự động kết nối vào phòng.
- [x] Tách cấu hình bảo mật Firebase sang file `.env` + `.env.example` + `.gitignore`.
- [x] **Tự khôi phục khi F5 tải lại trang** cho cả **Chủ phòng** (`sessionStorage`) lẫn **Khách**, tự động đồng bộ lại nguyên trạng bàn cờ hiện tại.
- [x] **Skeleton Loading** khi mở/tải lại trang và khi đang đồng bộ bàn cờ Online.
- [x] **Đầu hàng (Resign)** có xác nhận 2 chạm, đồng bộ kết quả tức thì cho cả 2 bên.
- [x] **Xin hòa (Offer Draw)** với hộp *Đồng ý hòa / Từ chối* đồng bộ 2 bên.
- [x] **Tái đấu (Rematch)** tự động đổi bên **Trắng ↔ Đen** và xoay bàn cờ.
- [x] **Tỉ số & Lịch sử đối đầu (Head-to-Head)** giữa 2 người chơi trong bảng Online.

## 2. Giao diện, Thẩm mỹ & Trải nghiệm Chơi
- [x] Đặt **Cờ Thường** làm chế độ mặc định (giữ thêm *Cờ Úp* và *Mù Màu*).
- [x] Tinh giản thanh tiêu đề và gộp cột phải thành 2 khung gọn gàng + bỏ các emoji dư thừa, thay bằng icon SVG nét mảnh.
- [x] Logo & Favicon mới đồng bộ (`public/favicon.png`).
- [x] Phóng to khung bàn cờ (`max-w-[680px]`, bố cục 8/4) và popup chọn quân phong cấp (`96×96 px`).
- [x] Bộ **3 chủ đề bàn cờ** (Gỗ Cổ Điển, Lục Bảo, Đá Tối) lưu trong `localStorage`.
- [x] Bộ tượng 3D hiển thị cỡ lớn ở **Popup Phong cấp Tốt** và **Khung Kết thúc ván** (bàn cờ mặc định dùng bộ Vector Cổ điển sắc nét, có nút chuyển sang Tượng 3D).
- [x] Thanh người chơi nổi bật khi tới lượt đi + huy hiệu chênh lệch điểm quân (`+3`, `+5`...).
- [x] Sửa cảm giác bấm chọn quân cờ đứng êm giữa ô (chỉ kéo nổi khi di chuột quá `6px`).
- [x] **Xem lại nước đi (Replay)** trong Nhật ký sau khi hết trận (`⏮ ◀ ▶ ⏭`, click từng nước, phím `←` / `→` / `Esc`); khóa xem lại trong lúc trận đang diễn ra.

## 3. Hồ sơ người chơi (`localStorage`, không cần Database)
- [x] Lưu tên hiển thị, biểu tượng đại diện, tổng số ván, Thắng / Thua / Hòa, chuỗi thắng và 20 ván gần nhất.
- [x] Mặc định tắt hiệu ứng chiêu thức (`vfxEnabled: false`).
- [x] Lưu đồng bộ cấu hình **Hiệu ứng**, **Âm thanh**, **Bộ quân cờ**, **Độ khó AI** và **Tiến độ Giải đố** vào hồ sơ.
- [x] Tự động trao đổi tên & avatar giữa 2 người khi đấu Online.

## 4. Tính năng Chơi Cờ Chuyên Nghiệp
- [x] **Vẽ mũi tên & khoanh tròn ô bằng chuột phải** (mặc định Cam vàng, giữ `Shift` = Đỏ, giữ `Alt` = Xanh dương; click chuột trái để xóa).
- [x] **Chế độ Giải thế cờ (Chess Puzzles)** với 12 thế cờ chiến thuật (Dễ / Vừa / Khó), tự đi nước đáp trả của đối thủ, có nút **Gợi ý** và lưu tiến độ đã giải.
- [x] **Xuất biên bản PGN & chuỗi FEN** ngay trong góc khung Nhật ký.
- [x] **Gợi ý nước đi (Hint)** bằng mũi tên xanh ngọc trên bàn cờ (chỉ bật ở chế độ AI / 2 Người / Giải đố, ẩn ở Online).
- [x] **4 mức độ khó AI (`Dễ | Vừa | Khó | Cao thủ`)** với bảng điểm vị trí (PST), Sách khai cuộc chuẩn, Alpha-Beta fail-soft và Quiescence Search.

---

## 5. Checklist Tự Kiểm Tra Nhanh (QA)
- [ ] Mở chế độ **Đấu AI → Khó / Cao thủ**, đánh thử 5 nước xem AI phát triển Mã/Tượng và ăn quân treo chính xác.
- [ ] Chuột phải click 1 ô và kéo vẽ mũi tên (thử giữ `Shift` / `Alt`), click chuột trái để xóa.
- [ ] Chuyển sang chế độ **Giải đố**, thử giải 1–2 thế cờ và bấm **Gợi ý**.
- [ ] Bấm **PGN** và **FEN** ở khung Nhật ký rồi dán kiểm tra định dạng.
- [ ] Mở 2 tab test **Online**: Tạo phòng → mở link mời → đi vài nước → thử **F5 cả bên Chủ phòng lẫn bên Khách** → thử **Xin hòa / Đầu hàng / Tái đấu**.
- [ ] Kiểm tra `git status` chắc chắn không hiện file `.env` trước khi `git push`.
