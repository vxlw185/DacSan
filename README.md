# Website bán đặc sản Thanh Hóa

Website bán hàng và quản trị tích hợp chatbot. **Demo chính: https://dacsan.onrender.com**. Frontend HTML/CSS/JavaScript, backend Express 5 chạy trên Render; production dùng PostgreSQL và Storage của Supabase. SQLite/Ollama là lựa chọn phát triển local, không đại diện dữ liệu production.

Repo cá nhân: https://github.com/vxlw185/DacSan. Nhánh làm việc: **Dacsan**, đã đổi từ tên cũ và xóa nhánh remote cũ theo yêu cầu. Nhánh main giữ phiên bản khác.

## Tiếp tục công việc ở phiên sau

Cập nhật bàn giao ngày **04/12/2026**. Đây là tóm tắt để tiếp tục công việc, không phải bản chép nguyên văn cuộc trò chuyện. Xem phần bàn giao chi tiết ở cuối README và đọc [AGENTS.md](AGENTS.md) để biết quy tắc; kiểm tra Git status, nhánh và remote trước khi sửa.

- Nhánh hiện tại **Dacsan**, commit đã push gần nhất **dc2fe6b**; nhánh cũ đã xóa theo yêu cầu, giữ nguyên main. Người dùng đã xác nhận đổi Branch Render sang Dacsan. Demo chính là website Render ở trên.
- Đã thay **47 ảnh chụp thực phẩm thật** trên website, không dùng ảnh AI; giữ nguyên 3 mục đồ uống có cồn. Kiểm tra API và trình duyệt desktop/mobile xác nhận đủ 47 ảnh, không che tên, giá hoặc nút mua. Nguồn ảnh ở [trang ghi nguồn](https://dacsan.onrender.com/image-credits.html). Chỉ thay trường ảnh và ngày cập nhật, giữ dữ liệu bán hàng.
- Yêu cầu về ảnh: tìm ảnh web, không tạo ảnh; không cần khôi phục ảnh cũ. Không tự xóa dữ liệu hoặc ảnh khác trong Storage.
- Báo cáo Word/PDF đã có, **không có trang bìa** theo yêu cầu. Ảnh chụp trong báo cáo vẫn thuộc phiên bản trước khi thay ảnh sản phẩm.
- Việc tiếp theo **mới được đề xuất, chưa được giao**: cập nhật ảnh trong báo cáo, sau đó làm slide bảo vệ 10–12 trang và luyện demo. Khi cập nhật ảnh báo cáo, cần chỉnh logic che ảnh cũ trong `tools/capture-report.cjs` cho phù hợp với ảnh thực phẩm hiện tại.
- Công cụ backup và diễn tập restore đã hoàn tất; người dùng nói **chưa cần backup tự động**. Backup hiện có được tạo trước lần thay 47 ảnh. Không coi đó là bản backup đầy đủ của bộ ảnh mới.
- Kết quả kiểm thử local: **47 đạt, 1 bỏ qua**; diễn tập restore PostgreSQL local: **20 đạt**. Chưa xác minh riêng model Groq production hoặc sức tải cloud thật.
- Đã gộp bản bàn giao từ `PROJECT_CONTEXT.md` vào README và cập nhật AGENTS.md để phiên sau đọc một nơi. Người dùng yêu cầu commit/push bản tài liệu này ngày 04/12/2026. Không lưu secret hoặc nội dung `.env` trong tài liệu.

## Báo cáo và kịch bản demo

Bộ tài liệu tại [TaiLieu/BaoCaoDoAn](TaiLieu/BaoCaoDoAn/README.md): báo cáo 7 chương có Word/PDF, sơ đồ, ảnh web, QR, phụ lục CSDL, minh chứng kiểm thử và kịch bản demo. **Không có trang bìa**, người nộp tự bổ sung. Xem hướng dẫn trong thư mục để chỉnh sửa hoặc tạo lại tài liệu.

## Triển khai và dữ liệu

- [DEPLOY_RENDER.md](DEPLOY_RENDER.md): Web Service, nhánh Dacsan, build/start và kiểm tra deploy.
- [SUPABASE_SETUP.md](SUPABASE_SETUP.md): PostgreSQL, Storage, TLS, migration có bảo vệ, backup và restore riêng.
- Sau đổi nhánh, cần đặt Branch Dacsan trong Render Settings. Không đổi DB/URL website chỉ vì đổi tên nhánh.
- Không commit .env, API key, URI có mật khẩu hoặc backup thật. Không chạy migration/reset/restore đè DB đang có dữ liệu.

## Cấu trúc chính

| Thành phần | Nội dung |
| --- | --- |
| frontend/ | Cửa hàng, đăng nhập và giao diện quản trị. |
| backend/server.js, api.js | Phục vụ frontend/API, xác thực, phân quyền và nghiệp vụ. |
| backend/database/ | Adapter, schema PostgreSQL và TLS. |
| backend/fast.js, rag.js, ollama.js | Fast-path, truy xuất và kết nối mô hình cấu hình. |
| backend/docs/, dataset/ | Tri thức cửa hàng và mẫu đánh giá chatbot. |
| backend/tests/, performance/ | Test local và kết quả tải giả lập có ghi môi trường. |
| backend/supabase-backup.js | Backup DB/ảnh, verify và export ảnh. |
| TaiLieu/BaoCaoDoAn/, tools/ | Báo cáo và công cụ tạo tài liệu. |

## Chạy local để phát triển hoặc dự phòng

Dùng Node 24.x cho dependency hiện tại. Ollama chỉ cần khi dùng nhánh AI local, không bắt buộc cho API mua hàng và fast-path.

```powershell
git clone --branch Dacsan https://github.com/vxlw185/DacSan.git
cd DacSan
npm.cmd --prefix backend ci
$env:DB_PROVIDER = 'sqlite'
$env:DATABASE_URL = ''
$env:SUPABASE_URL = ''
$env:SUPABASE_SERVICE_ROLE_KEY = ''
npm.cmd --prefix backend start
```

Mở http://localhost:3000, /login.html hoặc /admin.html. Không mở frontend bằng file:// hoặc Live Server khác origin. Với checkout đã có .env riêng, kiểm tra cả DB_FILE, IMAGES_DIR và biến AI; không tái sử dụng cấu hình production để thử thay đổi dữ liệu. Tạo quản lý bằng lệnh admin chỉ sau khi xác nhận DB đích là local.

Để dùng Ollama local, xem backend/.env.example; lệnh setup có thể tải model/index và cần tài nguyên/mạng tương ứng. Để dùng API cloud, cấu hình provider/model/key ở backend riêng. Khả năng cấu hình một model không đồng nghĩa model đó đã được kiểm tra trên Render.

## Kiểm thử và backup

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix backend run backup:supabase -- ../backups/ten-ban-moi
npm.cmd --prefix backend run backup:verify -- ../backups/ten-ban-moi
npm.cmd --prefix backend run backup:export-images -- ../backups/ten-ban-moi ../backups/anh-xuat-moi
```

Test dùng DB tạm SQLite/PGlite và giả lập Storage/AI, không sửa production. Kết quả gần nhất: **47 đạt, 1 bỏ qua**. Diễn tập native restore từ backup production vào PostgreSQL local: **20 đạt**, chưa phải restore project Supabase cloud mới.

Backup Supabase cần PostgreSQL client tools, cấu hình kết nối riêng và đường dẫn mới; đọc mục 7 của hướng dẫn Supabase trước khi chạy. Lệnh backup cũ chỉ dành cho SQLite. Chưa cài lịch backup tự động.

[Báo cáo hiệu năng](backend/performance/README.md) mô tả tải loopback/PGlite/AI giả lập, không suy ra số người đồng thời Render/Groq. Công cụ eval đánh giá bộ mẫu; chế độ live gọi model cần cấu hình và đo riêng.

BAO_CAO_KY_THUAT_CHATBOT_RAG.md/.docx là tài liệu giai đoạn trước. Không dùng mô tả SQLite/Ollama hoặc số đo cũ trong đó làm xác nhận cấu hình/chất lượng model cloud hiện tại; ưu tiên báo cáo đồ án mới và bằng chứng có ghi phạm vi.

## Bàn giao chi tiết

<details>
<summary>Lịch sử xử lý, bằng chứng kiểm tra và đường dẫn công cụ</summary>

## Repo và cách làm việc

- Workspace: `C:\Users\admin\Project\DoAn1\Dacsan`.
- Repo cá nhân: `https://github.com/vxlw185/DacSan.git`, remote `origin`, nhánh **`Dacsan`** (đúng chữ hoa/thường). Nhánh local/remote `Vỹ` đã đổi/xóa theo yêu cầu ngày 04/12.
- Repo trước đây của bạn người dùng: `https://github.com/Trungdang123/Dacsan.git`. Đã chuyển remote sang repo cá nhân để các chỉnh sửa không ảnh hưởng bạn của người dùng.
- Ban đầu đưa code vào `Dang-new`, sau đó `Vỹ`, nay là `Dacsan` theo yêu cầu. Đã push `Dacsan` từ đầy đủ lịch sử `0e61fb2`, rồi xóa remote `Vỹ` theo yêu cầu riêng; remote `main` vẫn `3dc10b5`, không bị sửa.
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
Branch: Dacsan
Root Directory: để trống
Build Command: npm --prefix backend ci
Start Command: node backend/server.js
```

- Node trên Render từng được xác nhận là `24.22.1`; local dùng `24.22.0`. Nên dùng Node 24.x; dependency better-sqlite3 hiện cần Node >=22.
- **Sau đổi nhánh:** người dùng đã xác nhận “Đổi sang Dacsan rồi” trên Render. Chưa có kết nối Dashboard/API để tự đọc cấu hình; ghi nhận đây là xác nhận của người vận hành. Web trả health/products HTTP 200 sau thao tác Git. Không thay Environment hoặc dữ liệu production.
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

Kiểm thử tại mốc tối ưu này: **37 đạt, 1 bỏ qua** (backup SQLite không áp dụng PostgreSQL), không có test lỗi.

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

## Báo cáo đồ án dùng web làm demo chính ngày 04/12

- Người dùng yêu cầu đổi nhánh thành `Dacsan`, xóa `Vỹ`, rồi làm bộ báo cáo theo các bước đã đề xuất. Không có mẫu trường; theo chỉnh sửa cuối, **bỏ hẳn trang bìa**, không để trang thông tin trường/khoa trống. Nội dung bắt đầu từ Tóm tắt, người dùng tự ghép bìa sau.
- Bộ tài liệu: `TaiLieu/BaoCaoDoAn/` gồm báo cáo chính 7 chương Word/PDF/Markdown/HTML, phụ lục 14 bảng, kịch bản demo 10–12 phút, minh chứng kiểm thử, 7 sơ đồ PNG/Mermaid, QR và 5 ảnh giao diện web. Không thêm chức năng app hoặc đổi dữ liệu để làm báo cáo.
- Website thật được kiểm tra chỉ đọc: health HTTP 200 PostgreSQL/Supabase; danh mục 50 sản phẩm. Ảnh chụp bằng profile Edge mới, màn nhỏ 390×844, không đăng nhập hay gửi đơn. Ảnh sản phẩm thử chứa thông tin cá nhân ngoài đề tài nên được thay ô có nhãn trong DOM lúc chụp, không sửa cloud; metadata công bố việc che ảnh. Không đưa ảnh gốc/dump/token vào báo cáo hoặc Git.
- Báo cáo phân biệt test local 47 đạt/1 bỏ qua, restore native local 20 đạt, benchmark PGlite/AI giả lập và xác nhận thủ công của người dùng. Không khẳng định model Groq/embedding trên Render đã được xác minh. Các tài liệu chatbot cũ được ghi là tài liệu giai đoạn trước, không dùng để suy diễn kết quả production mới.
- Công cụ: `tools/build-report.py` sinh sơ đồ/phụ lục/Word/HTML; `capture-report.cjs` chụp UI công khai; `print-report.cjs` xuất PDF qua HTML/Edge; `check-report.py` kiểm PDF/Word, tiếng Việt, trang trắng và số chương. Mục lục bản Word đã được Word cập nhật/lưu; xuất PDF bằng COM Office bị chờ nên đã dừng đúng 2 tiến trình Word do công cụ tự mở và dùng phương án Edge. PDF và Word có thể khác số trang. Khi chỉnh/tạo lại Word, cập nhật field Ctrl+A/F9 rồi lưu/xuất theo nhu cầu.
- Python 3.12 hiện có ở `%LOCALAPPDATA%/Programs/Python/Python312/python.exe`. Thư viện báo cáo được cài riêng trong `backups/tools/report-python`, không thay dependency backend/Git. Kiểm tra/xem dàn trang tạm nằm ở `backups/tools/report-review` (ignored). Font Arial/Times New Roman của Windows.
- Đã cập nhật AGENTS/README/hướng dẫn triển khai theo nhánh Dacsan và kiến trúc hiện tại; giữ main và repo của bạn người dùng nguyên vẹn. Bản README cũ UTF-16LE đã chuyển UTF-8 để chỉnh và đọc đúng bằng công cụ Git.
- QA bản phát hành: PDF chính 28 trang, phụ lục CSDL 7 trang, kịch bản demo 3 trang; Word chính có mục lục native đã cập nhật. Kiểm tra đủ 7 chương, 14 bảng phụ lục, 13 hình trong Word chính, tiếng Việt và không có trang trắng; kết quả `TaiLieu/BaoCaoDoAn/KIEM_TRA_TAI_LIEU.json`. PDF xuất từ HTML, dàn trang khác Word; không khẳng định số trang hai bản trùng nhau. Đã xem contact sheet/PDF và ảnh đã che trước khi đưa vào Git.

## Thay ảnh minh họa sản phẩm ngày 04/12

- Người dùng yêu cầu tìm ảnh và thay danh mục trên web, nói không cần khôi phục ảnh cũ. Chỉ cập nhật ảnh, không có quyền xóa đơn/tài khoản hoặc reset DB.
- Người dùng bổ sung **không tạo ảnh**, chấp nhận ảnh chụp web chưa rõ giấy phép. Đã dừng lượt tạo ảnh đang chạy; không dùng bất kỳ output AI nào trong bộ ảnh áp dụng. Bộ cuối là 47 ảnh chụp thực phẩm, giữ nguyên 3 mục đồ uống có cồn (ID 7,43,45).
- Đã kiểm tra trực quan và mã hóa WebP (giữ nội dung, hướng EXIF), tổng khoảng 8 MB. File ảnh/download/preview và audit nằm trong `backups/product-images/` ignored; nguồn lựa chọn và công cụ nằm trong `tools/`, có hướng dẫn `README-catalog-images.md`.
- Công khai attribution tại `frontend/image-credits.html` và `product-image-sources.json`, footer liên kết nguồn. Ảnh Commons ghi tác giả/giấy phép theo metadata; nguồn web khác ghi chưa xác minh giấy phép, không tự gắn CC. Ảnh chỉ minh họa loại món, không bảo đảm bao bì/địa phương trong ảnh giống sản phẩm.
- Quy trình công cụ: prepare kiểm SHA/đủ 47 và tạo metadata; deploy attribution trước; apply kiểm đúng project, upload object tên theo hash và đọc public kiểm SHA; khóa/đối chiếu ảnh hiện có, chỉ sửa HinhAnh/NgayCapNhat trong transaction, kiểm các trường còn lại không đổi. Kết quả cập nhật thật xem `backups/product-images/apply-*/result.json` và ghi chú tiếp tục; không coi source Git là đã thay DB.
- **Đã áp dụng production thành công**: 47 object mới upload/đọc public đúng SHA-256, 47 dòng sản phẩm cập nhật HinhAnh/NgayCapNhat và API thật trả đúng cả 47 URL mới. Audit: `backups/product-images/apply-2026-12-04T05-40-15-773Z/result.json`. Không sửa trường khác của sản phẩm trong giao dịch, không sửa khách/đơn/kho, không xóa dữ liệu hoặc object cũ. 3 ID 7,43,45 giữ nguyên ảnh.
- **Kiểm tra trình duyệt web thật đạt**: desktop 1440 và mobile 390 tải đủ 47 ảnh, 0 ảnh tràn, 0 phần nội dung/nút bị che; trang nguồn render đủ 47 mục. Kết quả và screenshot riêng: `backups/product-images/browser-verification.json`, `desktop-after.png`, `mobile-after.png`. Không đăng nhập/gửi đơn trong kiểm tra.
- Commit `470b04d` đã push/deploy trang nguồn và công cụ trước khi ghi DB. Không sử dụng ảnh AI đã thử tạo; ảnh chính thức lấy từ Commons và trang công khai, có ghi trạng thái nguồn/giấy phép thực. Bộ ảnh WebP tổng 8.08 MB. Bản backup cũ và ảnh minh chứng báo cáo là snapshot trước lần thay ảnh này, không tự cập nhật thành backup mới.

## Mốc commit trước bản ghi này

| Commit | Công việc |
| --- | --- |
| `ea1de43` | Sửa API cùng origin để dùng trên điện thoại/Render |
| `317174d` | Kiểm thử nghiệp vụ, ảnh cấu hình được, backup SQLite |
| `93c0b66` | PostgreSQL + Supabase Storage, công cụ migration |
| `af3dbd3` | Sửa CA/TLS PostgreSQL Supabase |
| `d350dd3` | Tối ưu auth/AI/cache và benchmark |
| `3f00613` | Sửa ảnh tràn khung, người dùng xác nhận web ổn |
| `0e61fb2` | Công cụ backup, test và hướng dẫn đã push trước đổi nhánh |
| `c01e1c8` | Bộ báo cáo không bìa, hướng dẫn nhánh Dacsan |
| `470b04d` | Trang nguồn ảnh và công cụ thay ảnh chụp |
| `dc2fe6b` | Ghi kết quả đã thay 47 ảnh production, kiểm tra desktop/mobile đạt |

## Trạng thái tiếp tục

Việc gần nhất: **đã thay 47 ảnh chụp thực phẩm trên production**, không dùng ảnh tạo; kiểm tra API và trình duyệt desktop/mobile đều đạt. Nguồn ảnh công khai có liên kết ở footer; xem audit riêng trong backups/product-images nếu cần đối chiếu. Nhánh **Dacsan**, remote Vỹ đã xóa; Branch Render đã đổi theo người dùng và đợt triển khai nguồn ảnh thực tế đã lên web. Bộ báo cáo không bìa ở `c01e1c8` dùng ảnh chụp trước lần thay ảnh. Không cài lịch backup, reset/migration/restore production hoặc benchmark web thật khi chưa được giao.

Trao đổi cuối: Codex đề xuất cập nhật ảnh minh họa báo cáo, rồi làm slide và luyện demo. Người dùng chưa giao thực hiện đề xuất này, chỉ yêu cầu **sao lưu lịch sử để tiếp tục sau**. Tiếp tục bằng cách đọc phần “Tiếp tục công việc ở phiên sau” trong README và tiếp nhận yêu cầu mới, không tự triển khai phần việc được đề xuất.

</details>
