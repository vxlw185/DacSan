# Bàn giao dự án DacSan cho phiên Codex tiếp theo

Cập nhật: **2026-12-03, Asia/Bangkok**. Đây là tóm tắt những quyết định và công việc trong cuộc trò chuyện, không phải bản chép nguyên văn. Người dùng yêu cầu lưu để không phải nhắc lại ngữ cảnh khi mở Codex lần sau.

## Repo và cách làm việc

- Workspace: `C:\Users\admin\Project\DoAn1\Dacsan`.
- Repo cá nhân: `https://github.com/vxlw185/DacSan.git`, remote `origin`, nhánh **`Vỹ`**.
- Repo trước đây của bạn người dùng: `https://github.com/Trungdang123/Dacsan.git`. Đã chuyển remote sang repo cá nhân để các chỉnh sửa không ảnh hưởng bạn của người dùng.
- Ban đầu đưa code vào nhánh `Dang-new`, sau đó đổi thành `Vỹ` theo yêu cầu. Nhánh `main` cá nhân giữ phiên bản khác, không bị ghi đè.
- Người dùng muốn Codex trực tiếp thực hiện phần việc đã giao, kiểm tra và báo kết quả, thay vì chỉ đưa kế hoạch. Những lần sửa trước đã commit/push vào `Vỹ`; luôn kiểm tra yêu cầu hiện tại trước các thao tác có tác động bên ngoài.

## Dự án và triển khai hiện tại

- Website bán đặc sản Thanh Hóa, frontend HTML/CSS/JS thuần trong `frontend/`.
- Backend Express 5 trong `backend/`, entry `backend/server.js`.
- Web công khai đã kiểm tra: **https://dacsan.onrender.com**.
- Render dùng gói **Free**; vì filesystem tạm nên đã chuyển DB và ảnh ra ngoài Render.
- Supabase project ref: **`qdkdowlylxqfpripjtfk`**; Project URL: `https://qdkdowlylxqfpripjtfk.supabase.co`.
- Production: PostgreSQL của Supabase, schema riêng **`dacsan`**; ảnh tải mới trong bucket public **`product-images`**.
- Giữ SQLite để chạy local; file mẫu/dữ liệu ban đầu `backend/shop.db`. Không đồng nhất file này với dữ liệu Supabase đang chạy.
- Health endpoint `/api/health` đã trả `{"ok":true,"database":"postgres","imageStorage":"supabase"}`. Trường imageStorage cho biết cấu hình; người dùng cũng đã xác nhận đăng nhập, đặt hàng, quản trị và tải ảnh hoạt động.
- AI hỗ trợ Ollama local hoặc API tương thích OpenAI; đã hướng dẫn dùng Groq `https://api.groq.com/openai/v1`, model `openai/gpt-oss-20b`. Không có xác nhận riêng về model đang được người dùng đặt trong Render. Không coi câu trả lời fast-path thành bằng chứng model thật đang hoạt động.

## Thiết lập Render đã dùng

```text
Branch: Vỹ
Root Directory: để trống
Build Command: npm --prefix backend ci
Start Command: node backend/server.js
```

- Node trên Render từng được xác nhận là `24.22.1`; local dùng `24.22.0`. Nên dùng Node 24.x; dependency better-sqlite3 hiện cần Node >=22.
- Biến production: `DB_PROVIDER=postgres`, `DATABASE_URL` là URI **Session pooler** từ Supabase Connect, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=product-images`.
- Tài khoản quản lý mới lấy `ADMIN_USER` và `ADMIN_PASSWORD` khi DB chưa có nhân viên. Đổi các biến này sau đó không reset tài khoản đã tồn tại. Nếu không đặt, username mặc định `quanly`, mật khẩu ngẫu nhiên in một lần trong Logs.
- Không biết và không lưu bất kỳ mật khẩu hoặc secret thật nào. Không yêu cầu người dùng gửi secret vào chat.
- Với `LLM_PROVIDER=openai_compatible`, `LLM_MODEL` được ưu tiên; `OLLAMA_MODEL` dành cho Ollama.

## Những vấn đề đã xử lý

1. Điện thoại không gọi được AI/DB: `main.js` và `common.js` hard-code `http://localhost:3000`. Đã dùng `window.location.origin` để frontend gọi API cùng origin.
2. Deploy lỗi `server.js: command not found`: sửa Start Command trên Render thành `node backend/server.js`.
3. Render Free mất dữ liệu local: thêm PostgreSQL và Supabase Storage, giữ SQLite cho local. Các truy vấn API/chat/metrics đã chuyển sang async.
4. PostgreSQL có transaction trên cùng connection, khóa hàng khi sửa tồn/hủy đơn, giữ giá từ DB, chống bán vượt tồn và hoàn kho hai lần.
5. Có seed danh mục một lần từ SQLite vào Supabase mới; không tự nhập tài khoản/đơn trong repo lên cloud. Có CLI nhập snapshot vào DB trống, từ chối ghi đè dữ liệu hiện có.
6. Lỗi `SELF_SIGNED_CERT_IN_CHAIN`: thêm CA công khai Supabase, vẫn xác thực TLS/hostname; chuẩn hóa URI để `sslmode` không ghi đè CA. Có `PGSSL_CA` nếu cần CA khác. Không dùng cách tắt xác thực TLS.
7. Lỗi `28P01`: người dùng đã sửa mật khẩu DB trong URI Session pooler rồi báo chạy được. Mật khẩu thay cho toàn bộ `[YOUR-DATABASE-PASSWORD]`, bỏ cả dấu ngoặc, mã hóa URL phần mật khẩu nếu cần.

## Tối ưu và kiểm thử tải gần nhất

Người dùng yêu cầu tối ưu để nhiều người dùng cùng lúc, đã hoàn tất và push commit **`d350dd3`**:

- Scrypt runtime chuyển async, tối đa 2 công việc và 64 công việc chờ; giữ tương thích hash cũ. Sync chỉ còn dùng cho khởi tạo/CLI.
- Giảm truy vấn thừa khi đăng nhập; dọn phiên hết hạn tối đa một lần/phút; thêm index theo `HetHan`.
- AI chung cho JSON và streaming: tối đa 3 công việc, hàng đợi 12, timeout chờ 10 giây, tối đa 20 lượt bắt đầu trong 60 giây. Có cooldown khi nhà cung cấp trả 429.
- Frontend không gửi request fallback ngay sau khi streaming báo 429/503.
- Cache tối đa 200 mục/2 MiB dữ liệu JSON, TTL 10 phút. Không cache chung câu trả lời của người đã đăng nhập; khóa cache thay đổi theo danh mục sản phẩm.
- Các giới hạn là trên từng instance, không phải bộ điều phối phân tán. Không tăng pool PostgreSQL tùy tiện; pool vẫn 5.

Kiểm thử gần nhất: **37 đạt, 1 bỏ qua** (backup SQLite không áp dụng PostgreSQL), không có test lỗi.

Benchmark local dùng backend process riêng, DB PostgreSQL WASM/PGlite và AI giả lập. Không tải thử lên web thật, không gọi Groq/Supabase thật, không dùng dữ liệu người dùng:

- 10/30/50 người mô phỏng: luồng xem hàng → chat nhanh → đặt hàng đều không lỗi HTTP; mức 50 có 450 request.
- 50 đăng nhập cùng lúc: health P95 trước ~2299 ms, sau ~13 ms; login P95 ~2321 → 1460 ms.
- 50 câu AI dồn (25 JSON + 25 stream): bản mới xử lý 15, chủ động báo bận 35; nhà cung cấp giả lập không bị gọi vượt 3 lượt đồng thời. Đây không phải tất cả 50 người đều hỏi AI thành công ngay.
- Không kết luận mọi endpoint nhanh hơn: P95 luồng mua tại 10/30 người trong một mẫu có tăng. Không dùng số liệu này để cam kết sức tải Render Free hoặc hạn mức Groq thật.
- Web thật đã xác nhận có frontend tối ưu (`noFallback`) và health vẫn PostgreSQL/Supabase sau lần push này.

## File và lệnh quan trọng

- `SUPABASE_SETUP.md`: hướng dẫn đúng project, biến môi trường, migration, TLS, kiểm tra deployment.
- `DEPLOY_RENDER.md`: triển khai và cách lưu dữ liệu; phần disk dành cho dịch vụ thực sự có persistent disk.
- `backend/performance/README.md`, `results.json`: phương pháp, số đo và giới hạn benchmark.
- `backend/database/`: schema PostgreSQL, adapter, khởi tạo, metadata và cấu hình CA/TLS.
- `backend/db.js`: chọn provider; `db-sqlite.js`: khởi tạo SQLite; `media.js`: upload ảnh.
- `backend/limits.js`: limiter và cache; `security.js`: password/token.

```sh
cd backend
npm ci
npm start
# http://localhost:3000

npm test
npm run perf
npm run admin -- quanly
npm run backup -- <file-sao-luu-SQLite-moi>
npm run migrate:supabase -- <snapshot.db> <thu-muc-anh>
```

- Windows PowerShell từng chặn `npm.ps1`: có thể dùng `npm.cmd` hoặc CMD; không cần thay chính sách hệ thống.
- `npm run admin` thay đổi DB đang được cấu hình: kiểm tra provider trước khi dùng. Nếu chỉ muốn quản lý local thì dùng SQLite, không trỏ DATABASE_URL vào production.
- Chạy local không cần Supabase nếu không đặt DATABASE_URL/DB_PROVIDER; có thể đặt `DB_PROVIDER=sqlite`. Muốn AI chuyên sâu phải cấu hình Groq hoặc Ollama.
- Backup CLI chỉ hỗ trợ SQLite và từ chối nếu cấu hình PostgreSQL. Supabase cần công cụ backup PostgreSQL/Supabase tương ứng.

## Mốc commit trước bản ghi này

| Commit | Công việc |
| --- | --- |
| `ea1de43` | Sửa API cùng origin để dùng trên điện thoại/Render |
| `317174d` | Kiểm thử nghiệp vụ, ảnh cấu hình được, backup SQLite |
| `93c0b66` | PostgreSQL + Supabase Storage, công cụ migration |
| `af3dbd3` | Sửa CA/TLS PostgreSQL Supabase |
| `d350dd3` | Tối ưu auth/AI/cache và benchmark |

## Trạng thái tiếp tục

Không có lỗi đang mở được người dùng báo sau bản tối ưu. Việc gần nhất là người dùng hỏi cách tải về chạy local, rồi yêu cầu lưu bàn giao này. Khi bắt đầu phiên mới, đọc file này, kiểm tra trạng thái Git/remote và tiếp nhận yêu cầu mới; không tự chạy lại migration/reset DB hoặc benchmark web thật.
