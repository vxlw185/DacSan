# Kịch bản demo website đặc sản Thanh Hóa

Demo chính: https://dacsan.onrender.com. Thời lượng gợi ý: 10–12 phút. Không đưa mật khẩu, token hoặc màn hình Environment vào trình chiếu. Dùng người nhận và đơn được đánh dấu rõ là dữ liệu demo, không dùng thông tin khách thật để minh họa.

## Chuẩn bị trước buổi trình bày

- Xác nhận Render đã chọn Branch `Dacsan`, deploy phiên bản cần trình bày và health trả đúng PostgreSQL/Supabase.
- Mở website trước buổi báo cáo, thử danh mục/ảnh để phát hiện dịch vụ đang khởi động hoặc lỗi mạng.
- Chuẩn bị tài khoản khách và tài khoản quản lý/nhân viên riêng; trao thông tin truy cập bằng kênh riêng nếu hội đồng cần thao tác.
- Kiểm tra một sản phẩm demo có tồn phù hợp, ghi tồn ban đầu. Không xóa đơn/lịch sử thực sau demo; xử lý đơn demo đúng trạng thái.
- Chuẩn bị câu hỏi chatbot, kiểm tra model thực tế nếu dự định trình bày AI. Không dùng fast-path làm bằng chứng model đã chạy.
- Có sẵn PDF, ảnh chụp minh chứng và báo cáo kiểm thử để tiếp tục giải thích nếu mạng/cloud gặp lỗi.

## Trình tự trình bày

| Thời gian | Thao tác | Điều cần giải thích và quan sát |
| --- | --- | --- |
| 0:00–1:00 | Giới thiệu bài toán, mở URL/QR | Website bán hàng và quản trị; Render chạy app, Supabase lưu DB/ảnh. |
| 1:00–2:00 | Tìm món, lọc nhóm, mở chi tiết | Thông tin giá/đơn vị/tồn; ảnh nằm trong khung riêng. |
| 2:00–3:00 | Thêm giỏ, tăng/giảm số lượng | Giỏ nằm ở trình duyệt, không giữ chỗ kho. |
| 3:00–4:00 | Đăng nhập tài khoản khách demo, xác nhận đơn demo | Máy chủ tính lại giá và kiểm tồn; ghi mã đơn, tổng tiền và tồn sau đặt. |
| 4:00–5:00 | Mở đơn của tôi | Chỉ đơn gắn đúng tài khoản, đặt khi đã đăng nhập mới hiển thị. |
| 5:00–7:00 | Mở quản trị, xem chi tiết/lịch sử đơn | API phân quyền và trạng thái; có thể hủy đơn demo để cho thấy hoàn kho. Không vừa hủy vừa hoàn tất cùng một đơn. |
| 7:00–8:00 | Xem tồn và phiếu kho; kiểm tra lại tồn ban đầu | Trừ/hoàn kho có log; hủy lại không được hoàn lần hai. |
| 8:00–9:30 | Hỏi giá một món, rồi hỏi tư vấn | Phân biệt fast-path với model; giới hạn AI và phản hồi khi bận. |
| 9:30–10:30 | Mở sơ đồ và bảng kiểm thử | Transaction, schema, test local 47 đạt/1 bỏ qua, restore local 20 đạt. |
| 10:30–12:00 | Kết luận và giới hạn | Chưa có thanh toán tích hợp, tải cloud chưa đo, backup tự động chưa cài; trình bày đúng việc đã làm. |

## Ví dụ câu hỏi chatbot

1. “Giá [tên món đang hiển thị] bao nhiêu?” — kiểm tra khớp API hiện tại.
2. “Món đó còn hàng không?” — minh họa câu nối tiếp, nếu ngữ cảnh được định tuyến đúng.
3. “So sánh hai món [A] và [B] để làm quà biếu?” — dùng để thử nhánh tư vấn; xác nhận route/model khi cần chứng minh.
4. “Đơn hàng của tôi đang ở trạng thái nào?” — chỉ trình bày với tài khoản demo, không chiếu dữ liệu người khác.

Nếu model chưa khả dụng, nói rõ đang có lỗi dịch vụ hoặc nhánh dự phòng; không ghi câu trả lời được soạn trước là kết quả AI trực tiếp. Không đưa lời tư vấn sức khỏe/an toàn thực phẩm thành khẳng định chuyên môn.

## Xử lý sự cố trong demo

| Sự cố | Cách xử lý |
| --- | --- |
| Trang đang khởi động/chậm | Chờ kiểm tra health, tải lại một lần; trình bày sơ đồ trong lúc chờ, không cam kết thời gian cố định. |
| Không có mạng | Dùng PDF và ảnh chụp được ghi nguồn; nói rõ đây là minh chứng đã ghi, không phải web đang phản hồi. |
| Không đăng nhập được | Kiểm tra tài khoản demo qua kênh riêng; không reset tài khoản người dùng thật để cứu demo. |
| Hết tồn món demo | Chọn món demo khác hoặc giải thích chặn vượt tồn; không sửa kho thật tùy tiện. |
| AI trả 429/503 | Chỉ ra thông báo bận, giới hạn tác vụ; dùng ca fast-path riêng và tránh gửi dồn thêm. |
| Giảng viên hỏi sức tải cloud | Chỉ trình bày benchmark local có môi trường và giới hạn, không suy ra 50 khách production đều dùng AI đồng thời. |

## Câu hỏi bảo vệ dự kiến

- Vì sao tách PostgreSQL/ảnh ra khỏi Render? — để dữ liệu không phụ thuộc filesystem tạm của instance; backup vẫn cần riêng.
- Vì sao không tin giá từ client? — client có thể sửa request; server đọc giá/tồn từ DB trong transaction.
- Vì sao có khóa hàng? — tránh hai giao dịch cùng đọc một tồn cũ và bán vượt số lượng.
- Vì sao không dùng AI để tính tiền? — tiền/tồn/trạng thái cần kết quả xác định và kiểm toán được.
- Fast-path có phải mô hình AI không? — là mã định tuyến và tra cứu xác định; khác với gọi LLM.
- Có đảm bảo mọi câu chatbot đều đúng không? — không; dữ liệu, truy xuất và model đều có giới hạn, có cơ chế giám sát và dự phòng.
- Backup đã phục hồi chưa? — đã phục hồi archive thật vào PostgreSQL local, 20 kiểm tra đạt; chưa restore vào project Supabase cloud mới.
- Dữ liệu local có giống production không? — không mặc định; SQLite trong repo không đại diện các đơn mới của Supabase.

## Sau demo

Ghi kết quả của đơn/tài khoản demo, giữ lại lịch sử để đối chiếu; kiểm tra tồn đúng sau hủy. Không tự xóa dữ liệu ứng dụng. Thu hồi tài khoản demo nếu đã cấp truy cập tạm thời và có quy trình được thống nhất.
