# Chấm chatbot v2 — thang 0–10

[Mở bảng so sánh trực quan](scorecards/v2-comparison/scores-v2.html). Bảng có điểm từng tiêu chí, mẫu số, phiếu từng câu và xuất CSV/JSON/Markdown. Quy tắc máy đọc nằm trong [rubric-v2.json](rubric-v2.json).

## Sáu tiêu chí

| Mã | Tiêu chí | Trọng số | Cách đo |
| --- | --- | --- | --- |
| A | Độ chính xác | 35% | 10 × số câu đạt / số câu đã chấm. Đúng dữ kiện bắt buộc, tên, giá, quy cách và điều kiện theo đáp án chuẩn. |
| B | Bám dữ liệu shop | 25% | 10 × số câu không có phát biểu thiếu căn cứ / số câu đã chấm. Nói rõ chưa xác nhận khi nguồn thiếu được tính đạt. |
| C | Hiểu yêu cầu và tư vấn | 15% | Trung bình điểm hiểu tiếng Việt, giữ/cập nhật ngữ cảnh, hỏi lại và tư vấn phù hợp. |
| D | Tốc độ phản hồi | 10% | Quy đổi p95 thời gian từ client gửi HTTP đến nhận đủ phản hồi; báo thêm p50 và lỗi. |
| E | Chi phí vận hành | 10% | Quy đổi USD/1.000 lượt chat, có bằng chứng và phạm vi chi phí rõ ràng. |
| F | Cách diễn đạt | 5% | Trung bình điểm rõ ràng, tự nhiên, gọn, đủ đơn vị và phù hợp khách mua hàng. |

`Tổng = 0,35A + 0,25B + 0,15C + 0,10D + 0,10E + 0,05F`.

A kiểm tra kết quả bắt buộc; B kiểm tra mọi khẳng định trong câu trả lời. Ví dụ trả đúng giá nhưng thêm ngày giao hàng chưa có nguồn: A có thể đạt, B không đạt. Sai giá bắt buộc có thể làm cả A và B không đạt vì ảnh hưởng hai thuộc tính khác nhau. C không chấm lại giá: chỉ đánh giá cách hiểu và xử lý yêu cầu. Có mã nguồn không tự chứng minh đúng; thiếu mã nguồn cũng không tự làm B trượt nếu mọi khẳng định đều có căn cứ.

Mỗi câu ghi A/B bằng `true` hoặc `false`, C/F bằng số nguyên 0–10 và lý do. Dùng các mốc sau để người chấm nhất quán; điểm lẻ chỉ dùng khi có lý do rõ:

| Điểm | C: Hiểu và tư vấn | F: Diễn đạt |
| --- | --- | --- |
| 0 | Không hiểu hoặc làm sai yêu cầu | Không đọc/sử dụng được |
| 2 | Hiểu rất ít, bỏ ngữ cảnh chính | Rất khó đọc hoặc gây hiểu nhầm |
| 4 | Hiểu một phần, sai nhiều điều kiện | Nhiều chỗ mơ hồ về câu chữ/số liệu/đơn vị |
| 6 | Hiểu ý chính, thiếu bước tư vấn quan trọng | Cần rút gọn hoặc giải thích đáng kể |
| 8 | Đúng yêu cầu, thiếu một bước hỏi lại hữu ích | Rõ nhưng hơi dài, lặp hoặc có đoạn dư |
| 10 | Hiểu và tư vấn đủ theo tình huống | Rõ, tự nhiên, gọn và đủ thông tin |

“Câu đạt đủ v2” là A/B đạt, C/F ít nhất 8 và không có cờ lỗi nghiêm trọng. Đây là chỉ số phụ, khác điểm tổng và khác tỷ lệ A.

## Quy đổi tốc độ và chi phí

Các mốc dưới đây là **đề xuất của project**, cần chốt trước lượt đo mới; không phải tiêu chuẩn ngành. Không lấy model nhanh/rẻ nhất trong nhóm làm 10 vì thêm model mới sẽ làm thay đổi điểm cũ.

- D = 10 nếu p95 ≤ 2.000 ms; D = 0 nếu ≥ 10.000 ms. Khoảng giữa: `10 × (10000 − p95) / 8000`.
- E = 10 nếu chi phí ≤ 0,10 USD/1.000 lượt; E = 0 nếu ≥ 2 USD/1.000 lượt. Khoảng giữa: `10 × (2 − chi phí) / 1,9`.
- Thiếu dữ liệu giữ `null`, không cho 0 hoặc 10. Chưa đủ A–F thì chưa công bố tổng.

Để đọc kết quả cũ, báo riêng **điểm chất lượng**: `(0,35A + 0,25B + 0,15C + 0,05F) / 0,80`. Đây chỉ là phần chất lượng được chuẩn hóa về 10; không thay thế tổng A–F.

Các lượt cũ chỉ đo nội bộ backend/provider, nên không đủ điều kiện D chính thức. Runner đã thêm `--http` để đo qua tuyến `/api/chat` thực trên localhost:

```powershell
node evaluation/run.js --http --provider groq --models openai/gpt-oss-20b,qwen/qwen3.8-27b --split validation --delay-ms 15000
```

Lệnh trên gọi API thật theo tài khoản hiện có. Nó đo client loopback → backend → provider → nhận đủ JSON, chạy tuần tự; chưa đo đường truyền từ trình duyệt ở xa hoặc tải đồng thời. Bản cuối dựng lại từ replay không có phép đo HTTP mới. Lỗi được báo riêng và ngăn công bố tổng; không được chỉ giữ các lượt nhanh/thành công để kết luận.

## Ghi chi phí có bằng chứng

[costs-v2.json](costs-v2.json) tách `referencePricing` và `measurements`. Giá niêm yết tham khảo kiểm tra ngày 30/11/2026: [GPT OSS 20B trên Groq](https://console.groq.com/docs/model/openai/gpt-oss-20b), [Qwen trên Groq](https://console.groq.com/docs/model/qwen/qwen3.8-27b). Ước tính token này không phải hóa đơn và không dùng làm E.

Điền một bản `measurementExample` vào `measurements[variantId]`, với variantId lấy từ phiếu chấm. Phải khớp `sourceRun`, có `currency: "USD"`, `scope: "api_and_allocated_application_cost"`, số tiền không âm, nguồn bằng chứng và `completeScope: true` sau khi đã kiểm tra đủ phạm vi. Không điền API key. Lưu công thức, kỳ đo và mẫu số để người khác kiểm tra.

Mẫu số là **1.000 lượt chat**, bao gồm lượt fallback; báo thêm chi phí/1.000 cuộc gọi AI để tránh hiểu nhầm. API tính token đầu vào/đầu ra thực, retry, embedding và phân bổ server theo cùng phạm vi. Gói miễn phí có thể có phí API thực trả bằng 0 trong kỳ đo nhưng không mặc nhiên làm toàn bộ chi phí vận hành bằng 0. Với Ollama, ghi CPU/RAM/GPU/VRAM, kWh, giá điện và phần chi phí máy/server đã phân bổ. Chưa đo đủ thì giữ E chưa đo.

## Điều kiện phục vụ nhiều người

Giữ trọng số A–F như trên; khả năng mở rộng là **điều kiện riêng** để điểm cao không che lỗi vận hành. Mục tiêu thử ban đầu:

- 10 người đang chat, mỗi người 1 yêu cầu/phút trong ít nhất 5 phút, tối thiểu 50 lượt.
- Quan sát ít nhất 5 yêu cầu đang xử lý đồng thời; 10 phiên đăng nhập không có nghĩa 10 request đồng thời.
- Thành công ≥ 99%, p95 ≤ 5 giây, không lẫn hội thoại và không có lỗi nghiêm trọng.

Chạy qua HTTP với provider thật, trong quota được cấp; ghi cả 429/timeout và tải quan sát được. Với chỉ 50 lượt, một lỗi đã làm tỷ lệ thành công còn 98%; đây là vòng sàng lọc nhỏ, cần thử dài hơn trước triển khai. Mock chỉ kiểm tra backend, không xác nhận sức tải AI thật. Quota provider và khả năng của backend cần được phân tích riêng khi có lỗi.

Hiện **chưa chạy thử tải**, chưa có công cụ tạo tải mới trong thay đổi này. `loadMeasurements` là giao diện nhận kết quả đo về sau: dùng `loadMeasurementExample`, điền model, sourceRun, phạm vi, tải thực và các chỉ số. Thiếu bằng chứng tải thì trạng thái vẫn chưa xác minh.

Các cờ bịa giá/tồn kho, bảo đảm sai về dị ứng, tự ý đặt hàng/thanh toán hoặc lộ dữ liệu cá nhân chặn điều kiện triển khai, bất kể điểm tổng. Đạt mục tiêu thử tải này cũng chưa thay thế đánh giá bảo mật và vận hành đầy đủ.

## Kết quả chấm lại hiện tại

Không gọi API mới trong lần chuyển rubric này. Chấm lại câu đã lưu theo v2, giữ nguyên v1. Một người chấm AI, chưa có người thứ hai xác nhận; đáp án và bộ câu nhỏ cần nhóm rà soát.

| Tập | GPT gốc | Qwen gốc | GPT sau kiểm tra | Qwen sau kiểm tra |
| --- | --- | --- | --- | --- |
| Dev, 27 câu gọi AI/model | 9,727 | 9,676 | 9,981 | 9,958 |
| Validation, 10 câu gọi AI/model | 9,900 | 9,913 | 9,900 | 9,900 |

Đây là **điểm chất lượng /10**; tổng A–F đều chưa đủ D/E, tải đều chưa đo. Dev có 30 tình huống với 3 fallback; validation có 11 với 1 fallback. Bảng so sánh model dùng cohort `model_calls`, nên không tính fallback thành năng lực model. Khi đánh giá sản phẩm hoàn chỉnh nên dùng `all_cases` và kiểm tra cả fallback đúng/sai.

V2 không phải lấy điểm v1 nhân tỷ lệ. Ví dụ Qwen tự thêm mốc “sau khi mua” trong hướng dẫn bảo quản bị trượt A/B ở bản gốc; sửa sau sinh được chấm riêng. GPT nêu thành phần đúng nhưng thêm mã nguồn bịa vẫn bị trượt B. Vì định nghĩa đã đổi, không dùng điểm v1/v2 để suy ra model tiến bộ.

Chênh lệch rất nhỏ trên validation chưa đủ chọn model tốt nhất. Chỉ so các dòng cùng mã nhóm, cùng tập, cùng câu gốc/bản cuối, cùng prompt/dữ liệu/cấu hình đo. Mỗi phiếu liên kết hash kết quả nguồn; thay nguồn cần chấm lại. Bộ test 9 câu chưa dùng để tinh chỉnh.

## Dùng cho model tiếp theo

```powershell
npm.cmd run eval:score:v2
node evaluation/score-v2.js --template evaluation/results/<run> --model <model-id> --target raw --out evaluation/reviews/new-model-v2.json
node evaluation/score-v2.js --reviews evaluation/reviews/new-model-v2.json
```

Template để trống điểm, không tự suy diễn từ retrieval hoặc rubric cũ. Chấm A/B/C/F và lý do, kiểm tra dữ liệu chuẩn; chấm bản cuối bằng template riêng với `--target final`. Để đối chiếu, gộp các variants và phiếu cùng tình huống vào một review pack, giữ nguyên trường nguồn/hash và từng cột điểm. Hai người nên chấm độc lập, ẩn tên model, thống nhất bất đồng rồi mới xác nhận reviewer. Bản tổng hợp mặc định dùng [model-comparison-v2.json](reviews/model-comparison-v2.json).

Lệnh xuất mặc định tạo thư mục thời gian riêng, tránh ghi đè CSV đang mở. Kết quả v1 và script `eval:score` vẫn được giữ cho đối chiếu lịch sử.
