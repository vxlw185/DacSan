# Minh chứng kiểm thử và triển khai

Mốc tổng hợp: 04/12/2026. Tài liệu không chứa secret, số điện thoại khách, token hoặc dump dữ liệu. Các kết quả được phân biệt theo môi trường.

| Mã | Nội dung | Kết quả | Nguồn/giới hạn |
| --- | --- | --- | --- |
| MC01 | Bộ test Node | 47 đạt, 1 bỏ qua, 0 lỗi; 48 case được runner đếm | `npm --prefix backend test`, SQLite/PGlite, HTTP local; Storage/AI giả lập. |
| MC02 | Backup production | Archive DB và 1 object, checksum hợp lệ | Bản riêng `supabase-20261204-100558`; dump/manifest thật không đưa lên Git. |
| MC03 | Khôi phục native | 20 kiểm tra đạt; 14 bảng, 2 view và ảnh | PostgreSQL 18.7 loopback; nguồn 17.12; không phải project cloud mới. |
| MC04 | Sửa ảnh tràn | Trước khoảng 508 px trong ô 130 px; sau 130/96/180 px theo vị trí | Edge local dùng ảnh 900×2030; hit-test nút mua đạt; người dùng xác nhận web ổn sau push. |
| MC05 | Health production | HTTP 200, ok=true, database=postgres, imageStorage=supabase | GET công khai ngày 04/12; provider Storage không phải phép thử upload. |
| MC06 | Danh mục production | HTTP 200, 50 sản phẩm tại lần quan sát | GET `/api/products`; số lượng có thể thay đổi theo thao tác quản trị. |
| MC07 | Ảnh minh họa | Trang chủ, màn nhỏ 390×844, chi tiết, đăng nhập, biểu mẫu trước gửi | Fresh browser công khai; ảnh tải lên có thông tin ngoài đề tài được thay ô có nhãn trong DOM khi chụp; không đổi cloud, không đăng nhập/gửi đơn; metadata `hinh-anh/nguon-anh.json`. |
| MC08 | Xác nhận luồng web | Người dùng nói đã kiểm tra ổn | Bằng chứng thủ công, không có danh sách đầy đủ từng case và thiết bị nên không quy đổi thành test tự động. |
| MC09 | Benchmark tải | 10/30/50 khách mô phỏng; số liệu trước/sau đã lưu | `backend/performance/README.md` và `results.json`; DB/AI giả lập, không đo cloud. |

## Lệnh tái kiểm tra an toàn

```powershell
npm.cmd --prefix backend test
node backend/supabase-backup.js verify backups/supabase-20261204-100558
```

Lệnh verify cần `pg_restore` trong PATH hoặc `PG_RESTORE_BIN` được cấu hình. Không dùng lệnh restore production như một bước kiểm thử. Không chạy đánh giá AI live, benchmark lên cloud hoặc tạo đơn thật chỉ để làm đẹp số liệu báo cáo.

## Phân biệt số liệu chatbot cũ

Tài liệu `BAO_CAO_KY_THUAT_CHATBOT_RAG.md` có các số đo của một lần đánh giá trước và mô tả lựa chọn local. Không dùng các tỷ lệ đó làm kết quả đánh giá model Groq/Render hiện tại khi chưa có log chạy tương ứng. Báo cáo đồ án chính mô tả cơ chế và phạm vi, không tuyên bố model cloud cụ thể đã được xác minh.
