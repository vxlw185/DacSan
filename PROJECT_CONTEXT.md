# Bàn giao dự án DacSan cho phiên Codex tiếp theo

Cập nhật: **2026-12-04, Asia/Bangkok**. Đây là tóm tắt những quyết định và công việc trong cuộc trò chuyện, không phải bản chép nguyên văn. Người dùng yêu cầu lưu để không phải nhắc lại ngữ cảnh khi mở Codex lần sau.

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
- `npm run backup` chỉ hỗ trợ SQLite. Công cụ Supabase mới và giới hạn kiểm chứng xem phần dưới.

## Quy trình sao lưu/khôi phục bổ sung ngày 04/12

- Người dùng đồng ý ưu tiên chuẩn bị quy trình sao lưu/khôi phục Supabase. Đã thêm `backend/supabase-backup.js`, các lệnh `backup:supabase`, `backup:verify`, `backup:export-images` và hướng dẫn đầy đủ ở **mục 7 `SUPABASE_SETUP.md`**.
- Backup xuất riêng schema `dacsan` qua native `pg_dump` custom, tải bucket ảnh qua Storage API có phân trang/thư mục con. Manifest lưu tên gốc, kích thước và SHA-256; không lưu key/URI DB. Từ chối đích đã tồn tại, lỗi giữ `INCOMPLETE`. TLS `verify-full`, secret chỉ truyền qua môi trường child process, không qua argv/log.
- Verify đọc checksum dump/ảnh và `pg_restore --list`; export ảnh ra tên gốc vào thư mục local mới để tải lên bucket thử. Verify chưa chứng minh restore SQL thành công. DB/Storage không có snapshot chung, cần dừng mọi nguồn ghi trong cửa sổ bảo trì để có bản đồng bộ.
- Hướng dẫn restore vào project riêng chưa có schema `dacsan`, `pg_restore --single-transaction --exit-on-error` không dùng clean/DROP; tải ảnh đúng tên và sửa tiền tố URL trên DB thử; đối chiếu số dòng/ảnh, đăng nhập và đặt/hủy đơn trước khi cân nhắc chuyển production.
- `.gitignore` đã chặn `backups/`, `*.dump` và các biến thể `.env.*` (giữ `.env.example`). Backup thật chứa dữ liệu cá nhân/hash/session, phải giữ riêng và mã hóa khi sao chép ra ngoài.
- Kiểm thử local mới nhất: **47 đạt, 1 bỏ qua**, không lỗi; 10 test backup bao gồm phân trang/thư mục, file hỏng/thiếu, lỗi CLI không lộ secret, khác project và xuất ảnh gián đoạn. Test unit dùng công cụ/Storage giả lập; kiểm chứng native và diễn tập thật xem dưới.
- Đã tạo **backup Supabase thật** lúc khoảng **10:06 ngày 04/12/2026 (Asia/Bangkok)**: `backups/supabase-20261204-100558/`, gồm `database.dump`, `objects/`, `manifest.json`, `verification.json`. Đã kiểm checksum dump/ảnh, đọc archive bằng native pg_restore; 14 bảng có dữ liệu COPY, trong đó 50 sản phẩm, 2 đơn và 2 chi tiết đơn; các số đếm chính khớp lần quan sát DB ngay sau backup. Bucket có 1 ảnh, đã tải và không thiếu ảnh Storage được DB tham chiếu tại lần đối chiếu. Không lưu thông tin khách hàng hoặc secret vào bản bàn giao.
- Đây là backup khi website vẫn chạy, **đã diễn tập restore thật vào PostgreSQL local** (phần bên dưới), chưa xác nhận snapshot DB/Storage đồng thời, chưa cài lịch backup, không thay Environment Render. Dữ liệu mới hơn thời điểm backup cần đối soát riêng nếu khôi phục.
- PostgreSQL portable 18.7 từ EDB đã đối chiếu SHA-256 và chạy được trong `backups/tools/postgresql-18/bin` (Git bỏ qua; không cài dịch vụ/PATH hệ thống). Server nguồn thực tế là PostgreSQL 17.12. Đặt `PG_DUMP_BIN`/`PG_RESTORE_BIN` tới executable portable khi dùng CLI. Đã sửa lỗi libpq: phải xóa biến PGSERVICEFILE thay vì gán chuỗi rỗng; 5 test backup đạt sau sửa, và backup thật đã chạy thành công.
- Người dùng đã tự điền secret trong `backend/.env` nhưng để dòng comment; đã bỏ comment đúng các dòng Supabase và thêm URL/bucket công khai. File vẫn bị Git bỏ qua. Không đọc/in secret ra chat hoặc đưa vào Git. Cấu hình local hiện có kết nối production: tránh chạy lệnh thay đổi DB ngoài yêu cầu.
- Bản lỗi `backups/supabase-20261204-100449` đã được **xóa theo yêu cầu người dùng**, sau khi xác nhận đường dẫn nằm trong backups, có INCOMPLETE và bản thành công còn nguyên. Không dùng SQLite local thay cho backup production.

## Sửa ảnh sản phẩm tràn khung ngày 04/12

- Người dùng báo ảnh đại diện che tên, giá và nút thêm vào giỏ. Đã sửa `frontend/main.css`: `.card-img` chặn overflow, ảnh trong `.card-img`/`.detail-img` được định vị tuyệt đối trong khung cha, giữ `object-fit: cover`; khung chi tiết có position relative và chặn overflow.
- Đã tái hiện bằng Edge headless local với đúng ảnh trong backup (900×2030): trước sửa ảnh cao khoảng 508 px trong khung 130 px và hit-test nút mua thất bại. Sau sửa: desktop viewport 1254 px ảnh nằm trong khung 130 px, màn hình nhỏ viewport 496 px khung 96 px, chi tiết 180 px; ảnh không tràn, nội dung phía dưới và hit-test nút mua đều đạt.
- Chỉ kiểm tra frontend local, không chạy backend/kết nối DB, không thay ảnh/dữ liệu Supabase. Theo yêu cầu “push đi để tôi kiểm tra”, đã commit **`3f00613`** (chỉ `frontend/main.css`) và push thành công lên `origin/Vỹ` của `vxlw185/DacSan`. Sau đó người dùng đã xác nhận giao diện ổn.

## Diễn tập khôi phục ngày 04/12

- Người dùng đồng ý làm bước 1 sau khi xác nhận bản sửa ảnh đã ổn: khôi phục backup vào môi trường riêng. Đã phục hồi archive `backups/supabase-20261204-100558/database.dump` bằng native `pg_restore` vào cluster PostgreSQL 18.7 mới, chỉ listen `127.0.0.1`, không tạo project cloud và không kết nối production trong lần diễn tập.
- Kết quả **20 kiểm tra đạt**: 14 bảng khớp số dòng snapshot, constraints được validate, 2 view, 1 ảnh khớp checksum qua HTTP local; catalog/đơn cũ đọc được; tài khoản quản lý/khách thử mới đăng nhập được, sequence ID mới, đặt đơn lấy giá DB và trừ kho, hủy hoàn kho đúng một lần; restart giữ phiên/đơn/tồn.
- Script riêng: `backups/tools/restore-rehearsal.cjs`; báo cáo: `backups/restore-drill-2026-12-04T03-21-38-833Z/report.json`. Cluster và backend đã dừng, init-password tạm đã xóa; bản backup gốc giữ nguyên checksum. Toàn bộ dữ liệu thử/log/script riêng ở backups được Git bỏ qua. Lần thử lỗi do sandbox đã dọn, chỉ giữ lần thành công.
- Backend thử dùng preload để chọn ảnh local và bind loopback, DATABASE_URL đặt riêng tới clone, AI trỏ loopback không khả dụng. Không đọc backend/.env trong runner và không đổi code/cấu hình production. Chỉ đổi URL ảnh trong clone, không đổi tài khoản/mật khẩu cũ; đăng nhập bằng tài khoản thử tạo sau khi đối chiếu snapshot.
- Giới hạn: nguồn PostgreSQL 17.12, target local 18.7; chưa thử target major 17 hoặc upload/quyền bucket cloud mới. Chưa xác nhận DB/Storage snapshot đồng thời, chưa triển khai lịch backup. DB clone có thêm dữ liệu diễn tập, luôn dùng backup gốc khi cần phục hồi.

## Hoàn thiện và phát hành công cụ backup ngày 04/12

- Người dùng yêu cầu “hoàn thiện và push công cụ backup”: phạm vi đợt phát hành trên nhánh `Vỹ` gồm CLI `backend/supabase-backup.js`, 10 test, 3 npm scripts, cấu hình mẫu client tools, mục 7 `SUPABASE_SETUP.md`, `.gitignore` và bản bàn giao này. Xác nhận commit cụ thể bằng `git log`/remote; không đưa dữ liệu backup hoặc executable lên Git.
- Bổ sung kiểm tra project ref trước khi tạo thư mục/gọi mạng, checksum file theo luồng, thời điểm bắt đầu/kết thúc và giới hạn snapshot trong manifest; giữ tương thích backup v1 cũ. Verify từ chối symlink và manifest không hợp lệ; export ảnh giữ INCOMPLETE nếu lỗi.
- Lỗi CLI được phân loại hữu ích (client thiếu/cũ, TLS, xác thực, kết nối, quyền Storage, file thiếu/đích tồn tại/dung lượng) nhưng không in raw stderr, URI hoặc secret. TLS luôn verify-full, biến libpq không liên quan bị xóa khỏi child env.
- Kiểm thử toàn bộ **47 đạt, 1 bỏ qua**, không lỗi. Verify native và export ảnh local với bản backup production đã có đều đạt sau hoàn thiện; backup gốc không đổi. Không chạy backup production mới hoặc thay DB/Storage trong lượt hoàn thiện này. Diễn tập restore native trước đó: 20 kiểm tra đạt.
- Chưa có backup định kỳ, nơi lưu thứ hai hoặc quy trình mã hóa tự động; không coi việc push mã nguồn là đã thiết lập các phần đó.

## Mốc commit trước bản ghi này

| Commit | Công việc |
| --- | --- |
| `ea1de43` | Sửa API cùng origin để dùng trên điện thoại/Render |
| `317174d` | Kiểm thử nghiệp vụ, ảnh cấu hình được, backup SQLite |
| `93c0b66` | PostgreSQL + Supabase Storage, công cụ migration |
| `af3dbd3` | Sửa CA/TLS PostgreSQL Supabase |
| `d350dd3` | Tối ưu auth/AI/cache và benchmark |

## Trạng thái tiếp tục

Việc gần nhất là hoàn thiện bộ công cụ backup để phát hành lên nhánh `Vỹ` theo yêu cầu, **47 kiểm tra đạt, 1 bỏ qua**; trạng thái commit/push cụ thể xem Git. Backup production đã có và diễn tập local trước đó đạt 20 kiểm tra. Chưa tạo lịch backup hoặc nơi lưu ngoài máy. Khi bắt đầu phiên mới, đọc file này, kiểm tra trạng thái Git/remote và tiếp nhận yêu cầu mới; không tự chạy lại migration/reset DB, restore vào production hoặc benchmark web thật.
