# Tối ưu và kiểm thử tải

So sánh bản gốc commit `af3dbd3` với bản tối ưu. Số liệu đầy đủ và thời điểm chạy nằm trong [results.json](results.json).

## Phạm vi

- Node v24.22.0, HTTP loopback trên máy phát triển; backend chạy ở process riêng.
- DB PostgreSQL WASM/PGlite trong thư mục tạm, dùng test pool tuần tự. Đây không phải phép đo pool 5 connection của Supabase thật.
- Tạo 50 khách thử và sản phẩm riêng. Không gọi Render, Supabase hay Groq thật, không thay đổi `backend/shop.db`.
- AI giả lập trễ 150 ms, tối đa 3 lượt xử lý cùng lúc; vượt mức sẽ trả 429 để mô phỏng nhà cung cấp quá tải. Không đo chất lượng câu trả lời hoặc tốc độ model thật.
- Mỗi mức 10/30/50 là số khách mô phỏng đồng thời. Luồng mua hàng của mỗi khách lặp 3 lần: tải sản phẩm → chat nhanh → đặt đơn. Đây là tải checkout dồn, không phải ước lượng số khách online hằng ngày.

## Đăng nhập đồng thời

P95 là thời gian mà 95% yêu cầu hoàn tất trong phạm vi đó, đơn vị ms.

| Khách đồng thời | Đăng nhập P95 trước | Sau | API health P95 khi đăng nhập: trước | Sau |
| --- | ---: | ---: | ---: | ---: |
| 10 | 918.8 | 384.7 | 872.9 | 77.0 |
| 30 | 1767.2 | 922.9 | 1721.7 | 29.1 |
| 50 | 2321.0 | 1460.3 | 2298.6 | 13.1 |

Tất cả lượt đăng nhập thành công. `scrypt` chuyển sang async với tối đa 2 công việc đang chạy và 64 công việc chờ. Định dạng hash và tham số crypto được giữ nguyên. Khi quá tải, API trả 503 với `Retry-After` thay vì tích lũy hàng đợi vô hạn.

Đồng thời giảm truy vấn thừa sau đăng nhập, chỉ dọn phiên hết hạn tối đa một lần/phút và thêm index `HetHan`. Việc chưa dọn một phiên không khiến nó hợp lệ: API vẫn kiểm tra thời điểm hết hạn mỗi lần nhận token.

## Xem hàng, chat nhanh và đặt hàng

| Khách đồng thời | Tổng request | P95 trước (ms) | Sau (ms) | Lỗi HTTP trước/sau |
| --- | ---: | ---: | ---: | --- |
| 10 | 90 | 154.7 | 158.9 | 0 / 0 |
| 30 | 270 | 246.6 | 298.4 | 0 / 0 |
| 50 | 450 | 425.4 | 360.3 | 0 / 0 |

Không kết luận mọi API đều nhanh hơn: ở mẫu này P95 luồng mua hàng tại 10 và 30 khách tăng. Một lượt chạy local chịu ảnh hưởng của GC và CPU của PGlite, chưa đủ để kết luận khác biệt nhỏ có ý nghĩa. Kết quả rõ nhất là giảm việc đăng nhập làm chặn các yêu cầu khác.

## Dồn 50 câu hỏi cần AI

25 request JSON và 25 request streaming, dùng chung bộ giới hạn:

| Kết quả | Trước | Sau |
| --- | ---: | ---: |
| Lượt gọi nhà cung cấp giả lập | 50 | 15 |
| Nhà cung cấp trả 429 | 47 | 0 |
| Nhận câu trả lời model giả lập | 3 | 15 |
| Trả lời dự phòng vì nhà cung cấp lỗi | 47 | 0 |
| API chủ động báo bận 429 | 0 | 35 |

Bản mới không nhận hết 50 lượt AI cùng lúc: nó xử lý tối đa 3 lượt, xếp hàng tối đa 12 lượt, chờ tối đa 10 giây. Mặc định chỉ bắt đầu tối đa 20 lượt AI mỗi cửa sổ trượt 60 giây. Khi nhà cung cấp trả 429, backend tạm dừng gọi thêm theo `Retry-After`. Luồng chat nhanh và cache hợp lệ không tiêu tốn lượt gọi model.

Client giữ thông báo bận và không gửi lại `/api/chat` ngay sau khi `/api/chat-stream` trả 429/503. Khi khách rời đi, request đang chờ AI được bỏ khỏi hàng đợi; OpenAI-compatible request đang chạy có signal hủy và thời hạn 45 giây.

## Cache

- Tối đa 200 mục và 2 MiB dữ liệu JSON mã hóa, TTL 10 phút; thay thế mục ít dùng nhất khi đầy.
- Không dùng cache chung cho câu trả lời của tài khoản đã đăng nhập, vì prompt có ngữ cảnh cá nhân.
- Khóa cache có phiên bản dữ liệu sản phẩm. Thay đổi giá/tồn kho/thông tin sản phẩm sẽ không dùng lại câu trả lời theo danh mục cũ.
- Phép thử hai tài khoản hỏi cùng câu: trước dùng 1 lượt model, sau dùng 2 lượt riêng. Khách vãng lai hỏi lại được cache; sau thay đổi kho phải gọi lại model.

## Chạy lại

```sh
npm --prefix backend test
npm --prefix backend run perf
```

Để so sánh trước/sau, dùng bản checkout/archive riêng của baseline, cài thư viện backend tương ứng, rồi:

```sh
node backend/performance/run.js /duong/dan/ban-baseline
```

Script chỉ khởi chạy app trên loopback, không nhận URL web thật. Kết quả được ghi lại vào `results.json`. Muốn kiểm thử tải deployment thật cần môi trường staging có cấu hình tương đương Render/Supabase, dữ liệu riêng và hạn mức AI được kiểm soát; số liệu ở đây không xác nhận khả năng chịu 50 người trên Render Free.

## Cấu hình vận hành

Các giá trị mặc định đã hoạt động, không cần thêm biến mới để dùng bản tối ưu:

| Biến | Mặc định |
| --- | ---: |
| `AUTH_CONCURRENCY` | 2 |
| `AUTH_MAX_QUEUE` | 64 |
| `AI_CONCURRENCY` | 3 |
| `AI_MAX_QUEUE` | 12 |
| `AI_REQUESTS_PER_MINUTE` | 20 |
| `CHAT_CACHE_ENTRIES` | 200 |

Hạn mức AI cần điều chỉnh theo cả request và token của tài khoản nhà cung cấp. Giới hạn tốc độ request không bảo đảm tránh được hạn mức token. Giới hạn áp dụng cho từng instance; nếu scale nhiều instance, cần bộ điều phối hạn mức chung. Pool PostgreSQL vẫn giữ 5 connection, không tăng tùy tiện theo số khách.
