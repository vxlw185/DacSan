# Kết quả kiểm tra ban đầu

Ngày chạy: 29/11/2026. Phương pháp: lexical, top-k tối đa 5, coverage tối thiểu 0.6.
Danh mục: 50 sản phẩm SQLite hiện có. **Không gọi mô hình sinh câu trả lời hoặc dịch vụ embedding.**

## Kiểm thử kỹ thuật

`npm.cmd test`: 14/14 kiểm tra qua, gồm mock Groq/Ollama, timeout, quota/retry,
đầu vào/history, truy xuất, giá/tồn mới và HTTP chat.
Kiểm tra cú pháp JavaScript backend/frontend và `git diff --check` đều qua.

## Truy xuất hồi quy trên toàn bộ 50 tình huống

Lệnh: `npm.cmd run eval:retrieval -- --split all`.

| Chỉ số | Kết quả | Mẫu số |
|---|---:|---:|
| Có ít nhất một nguồn đúng (Hit@k) | 44/44 | 44 câu có sản phẩm liên quan |
| Precision trung bình trên số nguồn trả về | 91,10% | 44 câu có sản phẩm liên quan |
| Recall nguồn bắt buộc trung bình | 100% | 36 câu có requiredIds |
| Không lấy nhầm nguồn khi không có đáp án | 6/6 | 6 câu không có nguồn phù hợp |
| Lỗi thực thi | 0 | 50 câu |
| Thời gian truy xuất p50 / p95 | 2 / 6 ms | 50 lượt trên máy hiện tại |

Chi tiết nằm trong `results/2026-11-29T16-23-57-735Z-f8181d/` (Git ignore),
gồm manifest, snapshot danh mục, từng record và summary.
Trường model ghi `qwen2.5:7b` chỉ là cấu hình hiện có; promptTokens/completionTokens bằng 0,
không phải kết quả chạy hay đánh giá Qwen2.5.

## Cách diễn giải

- Đã chỉnh heuristic dựa trên dev. Validation phát hiện lỗi token ngân sách `60k`; đã sửa và thêm hồi quy.
- Toàn bộ 50 câu đã được xem/chạy lại sau sửa. Kết quả trên là **hồi quy của bộ câu soạn tay**,
  không phải chứng minh khả năng tổng quát hóa trên tập test độc lập chưa thấy.
- Vẫn có nguồn không liên quan trong một số kết quả. Hit@k = 100% không có nghĩa mọi nguồn đều đúng.
- Không suy ra độ chính xác câu trả lời, tỷ lệ bịa hoặc khả năng chống prompt injection từ các điểm retrieval này.
- Chưa đo truy xuất vector/hybrid, tải nhiều người, cold/warm LLM hay độ trễ API.
- Chưa có GROQ_API_KEY nên chưa chạy GPT-OSS 20B/Qwen3.8 27B thật, chưa thể chọn mô hình thắng.

## Vòng tiếp theo

Người phụ trách cấu hình key hợp lệ trong `.env`, chạy 5 câu oracle kiểm tra tích hợp trước,
sau đó chạy toàn bộ dev và chấm câu trả lời theo rubric. Tạo thêm bộ câu hỏi độc lập từ người dùng thật,
đóng băng trước khi chọn cấu hình cuối. Không dùng chỉ số retrieval để thay cho việc chấm đáp án.
