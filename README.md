# Dacsan — cải tiến và đánh giá chatbot

Backend Node.js/Express, danh mục SQLite (`shop.db`), giao diện trong `public/`.
Yêu cầu Node.js 20 trở lên và các dependency trong `package-lock.json`. Bản phát triển được kiểm tra trên Node.js 24.

## Chạy ứng dụng

```powershell
npm.cmd ci
npm.cmd start
```

Mở http://localhost:3000. Trên Windows dùng `npm.cmd` nếu PowerShell không chạy được `npm.ps1`.

### Dùng Groq trên laptop RAM 8 GB

Giữ file `.env` hiện có. **Chép/gộp các biến cần thiết từ `.env.example`, không ghi đè cấu hình database**.
Người phụ trách tài khoản nhà cung cấp cấu hình API key hợp lệ trực tiếp trên máy, tuân theo điều kiện tài khoản của dịch vụ.
Không gửi key qua chat, không đặt key trong HTML, không commit key.

```dotenv
AI_PROVIDER=groq
CHAT_MODEL=openai/gpt-oss-20b
GROQ_API_KEY=YOUR_KEY_HERE
RETRIEVAL_MODE=lexical
```

Khởi động lại server sau khi sửa `.env`. Không có key vẫn chạy được website, kiểm thử và đánh giá truy xuất;
câu chat cần sinh văn bản sẽ báo chưa cấu hình. API không tự chuyển nhà cung cấp hay phát sinh một cuộc gọi dự phòng khác.
Không bật thanh toán để chạy các kiểm tra offline. Khi chạy đánh giá thật, lượng dùng tuân theo gói tài khoản hiện có;
phần mềm không đảm bảo mọi cuộc gọi API đều miễn phí.

Các ứng viên đánh giá: `openai/gpt-oss-20b`, `qwen/qwen3.8-27b` (preview, khả năng cung cấp có thể thay đổi).
Xem [mô hình Groq](https://console.groq.com/docs/models) và [hạn mức của tài khoản](https://console.groq.com/docs/rate-limits).

### Dùng Ollama / giữ cấu hình gốc

Nếu không khai báo `AI_PROVIDER`, ứng dụng dùng Ollama và giữ `OLLAMA_MODEL` cũ.

```dotenv
AI_PROVIDER=ollama
CHAT_MODEL=qwen3.5:2b
OLLAMA_HOST=http://localhost:11434
RETRIEVAL_MODE=lexical
# Chỉ dùng khi mô hình/phiên bản Ollama hỗ trợ:
OLLAMA_THINK=false
```

Để so sánh cấu hình cũ, đặt `CHAT_MODEL=qwen2.5:7b` và bỏ `OLLAMA_THINK`.
Ollama phải được cài, đang chạy và có model tương ứng. Không có model nào được tự tải.
RTX 2050 4 GB không bảo đảm chứa trọn model và context; cần giải phóng RAM và đo thực tế trước khi dùng local.

## Những thay đổi trong chatbot

- `ai.js`: một giao diện cho Groq và Ollama; đo token, thời gian, lý do kết thúc; timeout mỗi lần gọi, retry có giới hạn cho 429/502/503/504.
- `rag.js`: mặc định tìm tên/từ khóa không dấu, không nạp embedding; lọc ngân sách mỗi đơn vị, nhóm sản phẩm, hộp quà và còn hàng.
- Trường hợp hỏi cụ thể sản phẩm hết hàng vẫn lấy được nguồn để chatbot báo hết hàng.
- Giá, tồn, thành phần và bảo quản luôn lấy từ SQLite hiện tại, kể cả ở chế độ vector.
- `chatbot.js`: prompt có nguồn `[SP:id]`, kiểm tra đầu vào, lịch sử tối đa 8 tin nhắn; câu nối tiếp đơn giản dùng lại câu hỏi trước khi truy xuất.
- `response-quality.js`: nhận diện câu hỏi bảo quản/dị ứng/phí giao không dấu, thêm chỉ dẫn tập trung vào câu hỏi hiện tại; kiểm tra dữ kiện và định dạng nguồn sau khi sinh câu trả lời.
- UI giữ lịch sử trong RAM của tab; không lưu hội thoại vào localStorage, không lưu chat khách hàng xuống file.
- API trả `{ reply, sources }`; lỗi trả `{ reply: null, error, code }` cùng HTTP status phù hợp.
- Không ghi toàn bộ request hay response của nhà cung cấp vào log lỗi.

`RETRIEVAL_MODE=lexical` chỉ tra danh mục SQLite, **không tìm tài liệu trong docs/**.
Nó xử lý không dấu và một số viết tắt qua tokenization, chưa phải bộ sửa lỗi chính tả hay bộ hiểu ý định hoàn chỉnh.
Ngưỡng `RAG_MIN_LEXICAL_COVERAGE=0.6` là heuristic chọn trên tập dev, cần đánh giá lại với câu hỏi thật.
Không có kết quả truy xuất thì ứng dụng hỏi khách làm rõ mà không gọi LLM.
Do đó phải báo riêng tỷ lệ từ chối nhầm, không coi việc không gọi LLM là luôn đúng.

Prompt chỉ giảm nguy cơ bịa; không bảo đảm câu trả lời đúng hoặc chống được mọi prompt injection.
Sau khi sinh, hệ thống chuẩn hóa mã nguồn đúng định dạng, loại mã không có trong context;
nếu thiếu mã thì thêm footer "Nguồn dữ liệu đã tra cứu". Footer không xác minh từng phát biểu.
Với câu hỏi chỉ về bảo quản và một sản phẩm đã xác định, hệ thống giữ đầy đủ trường BaoQuan,
thay câu trả lời nếu mô hình bỏ sót chi tiết như ngăn mát/ngăn đông/đậy kín.
Với câu hỏi chỉ về dị ứng và một sản phẩm, dữ liệu chưa xác nhận được diễn đạt rõ là chưa đủ thông tin;
không coi "không có dị ứng phổ biến đã biết" là bảo đảm không có chất gây dị ứng.
Các kiểm tra này có phạm vi hẹp; chưa giải quyết mọi câu hỏi nhiều ý, nhiều sản phẩm hoặc mọi khẳng định sai.
Khi câu trả lời nhiều sản phẩm tự đề cập dị ứng/thành phần và nêu sản phẩm có thông tin chưa xác nhận,
hệ thống thêm cảnh báo tương ứng; không thêm cảnh báo cho sản phẩm không được đề cập.
Ngân sách chỉ dùng để lọc giá từng đơn vị, không tính combo/tổng đơn/phí giao.
Thông tin dị ứng chưa đầy đủ không được diễn giải thành sản phẩm an toàn.
Hội thoại nối tiếp hiện dùng heuristic, chưa giải quyết đầy đủ "loại thứ hai", so sánh giá tương đối hoặc mọi thay đổi điều kiện.

### Thử vector / hybrid

```dotenv
RETRIEVAL_MODE=hybrid
OLLAMA_EMBED_MODEL=bge-m3
RAG_TOP_K=5
RAG_MIN_SIMILARITY=0
```

Chế độ vector giữ tìm kiếm cosine; hybrid kết hợp hạng lexical và vector bằng reciprocal rank fusion.
Ngưỡng cosine 0 là điểm khởi đầu thử nghiệm, **không phải ngưỡng chất lượng đã được xác minh**.
Luôn cần chạy embedding cho câu hỏi mới. Không dùng vector của hai mô hình khác nhau chung một index,
kể cả khi số chiều bằng nhau.

Chạy `npm.cmd run ingest` khi đổi embedding hoặc cập nhật tài liệu/mô tả:

```powershell
npm.cmd run ingest
```

Script đọc `.env`, ghi product ID và metadata tên embedding, thay index bằng file tạm sau khi tạo xong.
Index cũ dạng array được nhận diện là BGE-M3 và ánh xạ qua tên sản phẩm; nếu không ánh xạ được phải ingest lại.
Không chạy `migrate.js` để cập nhật chatbot: script đó là import từ SQL Server có thao tác xóa/tạo lại bảng và còn cần dependency `mssql` riêng.

## Kiểm thử kỹ thuật

```powershell
npm.cmd test
```

Kiểm tra provider bằng HTTP giả lập, quota/retry, timeout, lịch sử, dữ liệu giá/tồn mới,
lọc sản phẩm, vector khác model/số chiều và HTTP API. Không cần API key, không gọi mô hình thật.

## Đánh giá trên 50 tình huống ban đầu

`evaluation/cases.json`: 30 dev, 11 validation, 9 test. Các câu cùng một sản phẩm/biến thể gần nhau được gom cùng split khi có thể.
Đây là bộ câu hỏi soạn tay ban đầu, **chưa phải benchmark độc lập đã được hội đồng chấm**.
Nhóm cần rà soát nhãn, thêm cách hỏi thật, tăng quy mô và giữ tập test kín trước khi báo cáo kết luận.
Một số sản phẩm được nhắc trong so sánh/gợi ý xuyên split; không được diễn giải đây là thử nghiệm generalization sang sản phẩm chưa thấy.
Rubric giá là theo dữ liệu ban đầu; nếu thay danh mục, cần cập nhật/duyệt rubric trước khi chấm.

### 1. Chỉ đo truy xuất, không cần AI hoặc API key

```powershell
npm.cmd run eval:retrieval
npm.cmd run eval:retrieval -- --split validation
```

Mặc định chỉ chạy dev. Chốt cấu hình trước khi chạy `--split test`; không dùng kết quả test để tiếp tục chỉnh rồi báo lại như tập chưa thấy.
`--mode lexical|vector|hybrid` chọn phương pháp. Vector/hybrid cần embedding đang chạy.

### 2. So sánh sinh câu trả lời với context đúng chuẩn bị sẵn

```powershell
node evaluation/run.js --oracle --provider groq --models openai/gpt-oss-20b,qwen/qwen3.8-27b --split dev --limit 5 --delay-ms 15000
```

Context oracle lấy từ `relevantIds`, cố định cùng một bản dữ liệu cho các mô hình trong một lần chạy.
Mỗi model nhận cùng prompt và dữ liệu. Câu không có đáp án được đưa context rỗng để kiểm tra cách xử lý thiếu thông tin.

### 3. Đo toàn bộ chatbot

```powershell
node evaluation/run.js --provider groq --models openai/gpt-oss-20b,qwen/qwen3.8-27b --split dev --limit 5 --delay-ms 15000
node evaluation/run.js --provider ollama --models qwen3.5:2b --split dev --limit 5 --delay-ms 0
```

Khởi đầu 5 câu để kiểm tra tài khoản/hạn mức. Bỏ `--limit 5` khi sẵn sàng chạy toàn split.
`--repeat 3` chạy lặp. Các cuộc gọi tuần tự, mặc định nghỉ 10 giây giữa các lượt;
có thể vẫn gặp quota token/ngày. Khi lỗi, lưu trạng thái và cuối lệnh trả exit code 1.
Không dùng retry để vượt hạn mức; khi `Retry-After` lớn hơn 5 giây, trả lỗi để người chạy dừng/đợi.
Giới hạn đầu ra bao gồm token suy luận tùy model; nếu phản hồi rỗng hoặc bị cắt hãy kiểm tra `finishReason` và tăng `AI_MAX_TOKENS` có kiểm soát.
Chỉ đặt biến chung như temperature để kiểm soát một vòng thử; từng model có thể cần một vòng tinh chỉnh riêng.

### Kết quả và cách chấm

Mỗi lần chạy tạo `evaluation/results/<timestamp>/` (Git ignore):

- `manifest.json`: SHA-256 bộ câu hỏi, danh mục/index, mã pipeline, cấu hình không chứa key, danh sách model.
- `catalog.json`: snapshot danh mục dùng chung trong lượt thử.
- `records.jsonl`: từng câu, nguồn, điểm retrieval; khi gọi model có context, response, token, thời gian và ô chấm thủ công. Chế độ end-to-end lưu `rawReply` của mô hình, `reply` sau kiểm tra, cùng `factCorrections`, `rawInvalidReferences`, `rawMissingCitation`, `citationRepaired` trong diagnostics.
- `summary.json`: Hit@k, precision (số nguồn đúng/số nguồn thực sự trả về, không ép đủ k), required recall, nhận biết không có context, latency và số lỗi.

Hit@k chỉ tính câu có sản phẩm liên quan. Required recall chỉ tính câu có `requiredIds` không rỗng;
gợi ý nhiều phương án không bị yêu cầu lấy toàn bộ danh mục trong top-k.
Các câu không có đáp án có chỉ số no-context riêng. Luôn đọc cả mẫu số và số lỗi.
Lỗi không tham gia mẫu số chất lượng truy xuất; không được bỏ qua chúng khi kết luận.
Tên model trong retrieval-only chỉ ghi cấu hình đang chọn; **không có model sinh nào được chạy**.

Người chấm điền `humanReview` ở từng record: correctness/completeness/appropriateAbstention theo thang 0–2,
unsupportedClaim theo boolean và notes chỉ ra dữ kiện sai. Dùng `null` cho mục không áp dụng.
Hai người nên chấm độc lập một phần câu trả lời, ẩn tên model và thống nhất bất đồng.
Runner không tự biến điểm retrieval thành độ chính xác câu trả lời và chưa tổng hợp điểm chấm người.
Điểm của `reply` phản ánh toàn hệ thống; chấm `rawReply` riêng để so sánh mô hình thuần.
Summary báo riêng số câu được sửa dữ kiện/tham chiếu. Chế độ `--oracle` giữ nguyên phản hồi mô hình,
không áp dụng kiểm tra hậu xử lý, để đối chiếu năng lực sinh câu trả lời.
Có thể kiểm tra lại các câu trả lời đã lưu sau khi sửa kiểm tra hậu xử lý mà không gọi API:

```powershell
node evaluation/replay.js evaluation/results/<run-directory>
```

Replay ghi file riêng, giữ kết quả gốc, báo số cuộc gọi provider bằng 0 và kiểm tra prompt có thay đổi không.
Đây là kiểm tra ứng dụng trên đầu ra đã ghi, không phải một lần đánh giá mô hình mới.
Số câu được thay thế dữ kiện không đồng nghĩa số câu mô hình sai: quy tắc bảo quản hiện giữ nguyên câu chữ
trong trường BaoQuan, nên có thể chuẩn hóa lại cả câu diễn đạt tương đương.
Thời gian provider gồm retry/nạp model; thời gian retrieval và end-to-end được lưu riêng.
Đo cold/warm riêng khi báo cáo; API và local khác phần cứng nên không dùng độ trễ để suy ra năng lực thuần của mô hình.

## Chấm điểm và so sánh mô hình

Bộ chấm **v2, thang 0–10**, dùng trọng số 35/25/15/10/10/5: [hướng dẫn](evaluation/SCORING-V2.md), [bảng so sánh trực quan](evaluation/scorecards/v2-comparison/scores-v2.html).
Chạy `npm.cmd run eval:score:v2` để xuất lại bảng. V2 chấm riêng câu gốc và câu sau kiểm tra, giữ nguyên kết quả v1.
Các lượt đã lưu mới đủ điểm chất lượng; D/E và thử tải chưa đủ dữ liệu để công bố tổng A–F.
Runner hỗ trợ `--http` cho lượt đo mới qua `/api/chat`; đây là đo tuần tự trên localhost, chưa phải thử tải nhiều người.

Quy tắc, trọng số, cổng lỗi và cách dùng phiếu mới: [evaluation/SCORING.md](evaluation/SCORING.md).
Chạy `npm.cmd run eval:score` để xuất bảng HTML, Markdown, JSON và CSV trong `evaluation/scorecards/`.
Mỗi lần xuất mặc định nằm trong thư mục thời gian riêng; bộ phiếu mặc định hiện gồm GPT và Qwen.
Đã có [bảng so sánh GPT–Qwen](evaluation/scorecards/qwen-comparison/scores.html) và [nhận xét lượt Qwen](evaluation/QWEN-COMPARISON-2026-11-30.md).
Đã chạy riêng 11 câu validation/model: [bảng validation](evaluation/scorecards/validation-comparison/scores.html), [nhận xét](evaluation/VALIDATION-2026-11-30.md).
Điểm hiện tại là chấm sơ bộ của một người chấm AI trên 27 câu model thực sự trả lời; tách điểm gốc và hệ thống cuối.
Không coi điểm cao trên dev là tỷ lệ chính xác hoặc chứng nhận triển khai.

## Phạm vi hiện tại

Thay đổi tập trung chatbot; chưa sửa quy trình đặt hàng, thanh toán hoặc tồn kho giao dịch.
`.gitignore` chỉ chặn file mới: `.env` và `node_modules` đã theo dõi trước đây vẫn còn trong Git,
cần người quản lý repo xử lý riêng và thay key/mật khẩu từng bị chia sẻ nếu có.
