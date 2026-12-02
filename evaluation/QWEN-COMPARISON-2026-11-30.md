# Qwen3.8 27B và GPT-OSS 20B — so sánh sơ bộ

Ngày đánh giá/chấm: 30/11/2026, giờ Asia/Bangkok.

## Kết quả thực thi

Qwen `qwen/qwen3.8-27b` chạy qua Groq: **30/30 tình huống hoàn tất, 0 lỗi API**.
27 câu gọi mô hình, 3 câu fallback không gọi AI. Không tải model về laptop hoặc đổi cấu hình chat mặc định.
Lượt một câu kiểm tra kết nối được lưu riêng, không cộng vào điểm của lượt 30 câu.

- Qwen: `results/2026-11-29T17-43-08-414Z-13c704`.
- GPT sau sửa: `results/2026-11-29T17-09-10-544Z-57900b`.
- Phiếu Qwen: `reviews/qwen-dev-ratings.json`.
- Phiếu tổng hợp: `reviews/model-comparison-dev.json`.
- Bảng HTML/CSV/JSON: `scorecards/qwen-comparison/`.

## Điều kiện đối chiếu

Hash dataset và catalog giống nhau; cùng 30 câu dev, lịch sử dựng sẵn, lexical retrieval,
temperature 0.3 và giới hạn đầu ra 1024 token. Không thay prompt hoặc quy tắc ứng dụng trong lúc chạy.
Mỗi model chạy một lượt, không phải thử nghiệm lặp hoặc chạy xen kẽ kiểm soát tải nhà cung cấp.

Adapter gửi `reasoning_effort=low` cho GPT-OSS và không gửi tùy chọn này cho Qwen.
Đây là so sánh hai cấu hình ứng dụng đã khai báo, chưa phải tối ưu riêng mọi tham số cho mỗi model.
Mã nhóm so sánh của các câu gốc khớp: `e920cbd37d34`.

Cả hai câu cuối được đối chiếu qua replay cùng phiên bản kiểm tra, mã nhóm khớp: `74ad62c9b180`.
Replay Qwen có 0 cuộc gọi provider và không đổi câu nào so với kết quả cuối lượt API.
Lịch sử hội thoại dùng các tin nhắn cố định trong bộ test, chưa kiểm tra chuỗi hội thoại tự sinh hoàn toàn.

## Điểm theo rubric 1.0

Do Codex chấm từng câu và đối chiếu snapshot, một người chấm AI, trạng thái sơ bộ.
Chỉ chấm cùng 27 câu gọi mô hình; 3 fallback không được tính điểm cho model.

| Chỉ số | GPT-OSS 20B | Qwen3.8 27B |
|---|---:|---:|
| Điểm câu gốc /100 | 97,60 | **99,07** |
| Câu gốc đạt tất cả tiêu chí áp dụng ≥3/4 | 23/27 | **27/27** |
| Điểm hệ thống cuối /100 | 99,53 | 99,58 |
| Câu cuối đạt tất cả tiêu chí áp dụng ≥3/4 | 26/27 | 27/27 |
| Thời gian gọi AI trung bình | 743 ms | 568 ms |
| p95 cuộc gọi AI | 1345 ms | 1165 ms |
| Input token | 24.921 | 21.201 |
| Output token | 2.783 | 2.669 |
| Lỗi thực thi/API | 0 | 0 |

Không đọc điểm tổng như phần trăm chính xác. 27/27 đạt ngưỡng 3/4 vẫn cho phép lỗi nhỏ;
không có nghĩa cả 27 câu đều hoàn hảo. Điểm final đã bao gồm kiểm tra bằng code, không phải năng lực model thuần.
Không quy đổi token thành chi phí khi chưa đối chiếu gói và hóa đơn thực tế.

## Nhận xét theo nội dung

- Qwen trả đúng giá, đơn vị, tồn và các lựa chọn trong nhóm gợi ý đã thử.
- Qwen giữ cảnh báo chưa có thông tin lạc/vừng của bánh nhãn ngay trong bảng gợi ý gốc;
  GPT gốc ở lượt đối chiếu bỏ sót cảnh báo đó.
- Qwen không tạo mã tham chiếu ngoài context. Lượt rawMissingCitation=1 là câu thiếu dữ liệu phí giao;
  citations được chấm N/A theo cùng quy tắc với GPT vì câu đó không nêu dữ kiện sản phẩm.
- Qwen hiểu câu bảo quản không dấu và các câu nối tiếp trong bộ dev.
- Một câu bảo quản nem tự thêm mốc "sau khi mua" cho "vài ngày" mà nguồn chưa xác nhận mốc bắt đầu;
  đã trừ điểm dữ kiện/giới hạn và bản cuối chuẩn hóa theo nguồn.
- Qwen thường thêm mô tả, hương vị, tồn kho hoặc lời kết ngoài yêu cầu, nên mất điểm độ gọn.
- Qwen có 7 câu bị hệ thống thay/chuẩn hóa, nhưng phần lớn là giữ nguyên văn bảo quản hoặc thêm cảnh báo
  đã có trong raw; không được coi 7 câu này là 7 lỗi mô hình.
- Chênh final 0,05 điểm quá nhỏ để kết luận khác biệt thực tế từ một lượt và một người chấm.

## Bước tiếp theo

Chạy 11 câu validation cho cả hai cấu hình trước khi đổi model mặc định; kiểm tra thêm câu nhiều điều kiện,
không có dữ liệu, injection và lỗi nguồn. Sau khi chọn cấu hình, bổ sung tập test độc lập, lặp nhiều lượt,
nhờ người trong nhóm chấm ẩn tên model. Chưa kết luận Qwen tốt nhất chỉ từ bộ dev đã được dùng để cải tiến.
