# Render Free + Supabase

Web/backend chạy trên Render; sản phẩm, tài khoản, đơn hàng, tồn kho và lịch sử chat lưu trong PostgreSQL của Supabase. Ảnh mới được tải thẳng từ backend lên Supabase Storage. Khi bật chế độ này, backend không dùng SQLite trên Render làm DB và không tự rơi về ổ tạm nếu Supabase lỗi.

## 1. Chuẩn bị Supabase

Project hiện tại: `qdkdowlylxqfpripjtfk`.

- Project URL: `https://qdkdowlylxqfpripjtfk.supabase.co`
- Trong **Storage**, tạo bucket tên `product-images`, bật **Public bucket**. Chỉ dùng bucket public cho ảnh sản phẩm.
- Vào **Connect**, chọn kết nối PostgreSQL **Session pooler**, sao chép URI. Dùng URI thực tế trong Dashboard, không tự đoán hostname/vùng. Session pooler hỗ trợ IPv4. Nếu tự thay mật khẩu vào URI, phải percent-encode ký tự đặc biệt trong mật khẩu.
- Trong **Project Settings → API Keys**, lấy **service_role key** ở mục legacy keys. Đây là key phía server, không phải anon/publishable key. Lưu trực tiếp trong Render Environment.

Không đưa URI có mật khẩu, service_role key hoặc file `.env` lên Git/chat. Frontend chỉ gọi backend, không nhận secret Supabase. Bucket public cho phép đọc ảnh; thao tác ghi do backend đã kiểm tra quyền nhân viên thực hiện.

## 2. Cấu hình Render

Vào Web Service → Environment, đặt:

| Biến | Giá trị |
| --- | --- |
| `DB_PROVIDER` | `postgres` |
| `DATABASE_URL` | URI **Session pooler** từ Supabase Connect, có mật khẩu DB thật |
| `SUPABASE_URL` | `https://qdkdowlylxqfpripjtfk.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key của project |
| `SUPABASE_STORAGE_BUCKET` | `product-images` |
| `ADMIN_USER` | Tên đăng nhập quản lý bạn chọn |
| `ADMIN_PASSWORD` | Mật khẩu quản lý mới, dài và riêng cho dự án |

`ADMIN_PASSWORD` chỉ dùng khi tạo quản lý đầu tiên, không thay mật khẩu tài khoản đã có. Đổi mật khẩu qua trang quản trị hoặc lệnh quản trị khi cần. Nếu không đặt biến này, backend tạo mật khẩu ngẫu nhiên và in một lần trong Logs.

Giữ cấu hình Groq/AI đã có. `LLM_MODEL` được ưu tiên khi `LLM_PROVIDER=openai_compatible`. `DB_FILE` và `IMAGES_DIR` không cần thiết khi dùng PostgreSQL + Supabase Storage. Giữ TLS mặc định; không đặt `PGSSL=disable` cho Supabase. Có thể dùng `PGSSL_CA` để cung cấp PEM của CA nếu Supabase yêu cầu chứng chỉ riêng.

Trong Settings:

```text
Branch: Dacsan
Root Directory: để trống
Build Command: npm --prefix backend ci
Start Command: node backend/server.js
```

Sau khi lưu Environment, triển khai commit mới nhất trên nhánh `Dacsan`. Nhánh cũ đã được xóa theo yêu cầu; kiểm tra Settings → Build & Deploy → Branch của Render để bảo đảm dùng tên mới.

## 3. Dữ liệu khởi tạo

Với Supabase mới, backend tự tạo schema riêng **`dacsan`**, danh mục sản phẩm lấy từ `backend/shop.db` đúng một lần và tài khoản quản lý mới. Không tự nhập tài khoản, đơn hàng hoặc phiên đăng nhập trong repo. Sau này restart/deploy không ghi đè sản phẩm đã sửa; xóa hết danh mục cũng không tự nạp lại.

Không thêm schema `dacsan` vào các schema được expose qua Data API và không cấp quyền anon/authenticated vào schema này. App dùng kết nối PostgreSQL phía backend. Ảnh đã đi kèm Git vẫn được phục vụ từ `/images`; ảnh tải mới có URL HTTPS của Supabase.

Nếu chỉ có dữ liệu thử, có thể bắt đầu với DB mới như trên. Nếu có dữ liệu SQLite thật cần giữ, phải lấy snapshot trước khi deploy rồi dùng mục tiếp theo; file SQLite trong Git không chứa các đơn mới phát sinh trên Render.

## 4. Nhập snapshot SQLite cũ (tùy chọn)

Chỉ chạy trước lần khởi động app đầu tiên trên Supabase, vào DB chưa có dữ liệu ứng dụng. Thiết lập các biến Supabase ở backend `.env` local (file đã được Git bỏ qua), sau đó từ gốc repo chạy:

```sh
npm --prefix backend run migrate:supabase -- /duong/dan/snapshot.db /duong/dan/thu-muc-anh
```

Lệnh chuyển bảng, ID, mật khẩu đã băm, đơn hàng, tồn kho, phiên đăng nhập, lịch sử chat và ảnh tham chiếu trong sản phẩm. Các ảnh local phải có trong thư mục đã chỉ định. Lệnh dùng transaction PostgreSQL, kiểm tra snapshot và từ chối ghi đè nếu target đã có dữ liệu. Ảnh nhập có tên dựa trên hash nên retry không ghi đè ảnh khác. Nếu import lỗi sau khi upload ảnh, object chưa được tham chiếu có thể còn trong bucket; dữ liệu DB vẫn rollback.

## 5. Kiểm tra sau deploy

1. Mở `/api/health`: kết quả cần có `ok: true`, `database: "postgres"`, `imageStorage: "supabase"`. Endpoint kiểm tra kết nối DB; trường imageStorage chỉ cho biết nhà cung cấp ảnh đã cấu hình.
2. Mở `/api/products`: phải có danh mục sản phẩm. Trong Supabase Table Editor, chọn schema `dacsan` để xem dữ liệu.
3. Đăng nhập quản lý bằng tài khoản vừa tạo. Tải ảnh một món lên; URL ảnh mới phải bắt đầu bằng Project URL Supabase và đọc được trong cửa sổ riêng tư.
4. Đăng ký khách thử, đặt một đơn; kiểm tra tồn kho và đơn trong trang quản trị. Hủy đơn thử để hoàn kho, hoặc xử lý đủ các trạng thái.
5. Restart/redeploy Render rồi kiểm tra đơn, tài khoản và ảnh vẫn còn. AI dùng Groq không phụ thuộc máy tính cá nhân.

Supabase Free có hạn mức và có thể pause sau thời gian không hoạt động. Giữ bản sao lưu riêng bằng công cụ Supabase/`pg_dump`; `npm run backup` chỉ dành cho SQLite và sẽ từ chối khi app cấu hình PostgreSQL.

Quy trình dành cho DB/ảnh hiện tại và cách diễn tập khôi phục nằm ở mục 7 bên dưới.

## 6. Chạy local và kiểm thử

Kết quả kiểm thử tải 10/30/50 khách và giới hạn vận hành: [báo cáo hiệu năng](backend/performance/README.md). Đây là số liệu local với DB/AI thử nghiệm, không phải cam kết sức tải của gói Free.

### Lỗi SELF_SIGNED_CERT_IN_CHAIN

Backend có sẵn CA công khai Supabase Root 2021 và tự dùng cho hostname PostgreSQL của Supabase. URI chứa `sslmode` không ghi đè cấu hình CA. Giữ `PGSSL` ở mặc định; không đặt `NODE_TLS_REJECT_UNAUTHORIZED=0`.

Nếu project chuyển sang CA khác, tải chứng chỉ CA tại Supabase → Database Settings → SSL Configuration, mở file PEM và đặt toàn bộ nội dung vào biến `PGSSL_CA` trên Render. Không cần private key. Triển khai lại bản mới rồi kiểm tra `/api/health`.

Không đặt `DATABASE_URL`/`DB_PROVIDER` thì app chạy SQLite local như trước. Có thể đặt `DB_PROVIDER=sqlite` để chọn rõ chế độ local. Để kiểm thử:

```sh
npm --prefix backend test
```

Test dùng DB tạm: SQLite và PostgreSQL WASM (PGlite), không đụng project Supabase thật. Kiểm thử Storage dùng HTTP giả lập; việc upload và quyền đọc bucket thật phải xác nhận theo bước 5.

Nguồn: [Supabase PostgreSQL connections](https://supabase.com/docs/guides/database/connecting-to-postgres), [Storage uploads](https://supabase.com/docs/guides/storage/uploads/standard-uploads), [Storage access control](https://supabase.com/docs/guides/storage/security/access-control).

## 7. Sao lưu DB và ảnh Supabase

### Phạm vi và điều kiện

`backup:supabase` chỉ đọc Supabase, ghi bản sao vào máy chạy lệnh. Công cụ xuất schema **dacsan** bằng `pg_dump` định dạng custom, tải toàn bộ object của bucket cấu hình (cả thư mục con, phân trang), tạo manifest gồm tên gốc, kích thước và SHA-256. Không dùng `backend/shop.db` thay cho dữ liệu production.

Theo [Supabase Database Backups](https://supabase.com/docs/guides/platform/backups), backup DB không chứa nội dung object Storage. Vì vậy phải giữ cả `database.dump`, `objects/` và `manifest.json` cùng nhau. Công cụ không sao lưu Supabase Auth, role/grant toàn project, chính sách bucket, cấu hình Render hay secret. Tài khoản của app nằm trong schema `dacsan`, nên có trong dump. Giữ riêng mã nguồn đúng phiên bản cùng thư mục `backend/images` để phục hồi các URL `/images/...`.

Chuẩn bị trên máy cá nhân tin cậy:

1. Node 24 và dependency backend đã cài (`npm.cmd --prefix backend ci`).
2. Cài PostgreSQL client tools từ [PostgreSQL Downloads](https://www.postgresql.org/download/), thêm thư mục `bin` vào PATH. Cần `pg_dump`, `pg_restore`, `psql`. Dùng cùng major version với DB nguồn và đích cho lần diễn tập đầu tiên; `pg_dump` không được cũ hơn server nguồn. Kiểm tra bằng `pg_dump --version`, `pg_restore --version`; xem server version trong Dashboard hoặc `SHOW server_version`.
3. Cấu hình riêng trong `backend/.env` (đã được Git bỏ qua): `DATABASE_URL` của Session pooler, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=product-images`. Tự lấy giá trị từ Dashboard/Render Environment; không gửi secret vào chat hoặc ghi vào lệnh shell. Không thay cấu hình của website đang chạy. Nếu CA của project khác CA kèm repo, cung cấp PEM trong `PGSSL_CA`.
4. Đối chiếu project ref trong kết nối DB và `SUPABASE_URL`: cả hai phải thuộc cùng project cần sao lưu. Với URL chuẩn `REF.supabase.co`, công cụ từ chối trước khi tạo backup nếu host DB trực tiếp hoặc hậu tố username không khớp ref này. Kiểm tra này không chứng minh service_role key thuộc đúng project; quyền thực tế được kiểm tra khi gọi Storage.

TLS của `pg_dump` luôn là `verify-full`; URI có `sslmode=require` cũng không làm tắt xác minh hostname. Có thể đặt `PG_DUMP_BIN`/`PG_RESTORE_BIN` thành đường dẫn tuyệt đối đến executable nếu không thêm PATH. Không tắt xác minh TLS để vượt lỗi CA.

Riêng máy hiện tại đã có công cụ portable trong `backups/tools/postgresql-18/bin`. Chạy từ gốc repo, đặt cho cửa sổ PowerShell hiện tại trước khi dùng các lệnh backup/verify/export:

```powershell
$env:PG_DUMP_BIN = (Resolve-Path backups/tools/postgresql-18/bin/pg_dump.exe).Path
$env:PG_RESTORE_BIN = (Resolve-Path backups/tools/postgresql-18/bin/pg_restore.exe).Path
```

Bộ executable và dữ liệu trong `backups/` không được đưa lên Git. Khi tải repo ở máy khác, cài PostgreSQL client tools như bước 2 hoặc cấu hình hai đường dẫn trong `.env` riêng theo mẫu `backend/.env.example`.

### Tạo và kiểm tra bản sao

Để DB và ảnh khớp nhau, chọn cửa sổ bảo trì, tạm dừng mọi nguồn ghi (backend Render, máy local trỏ production, quản trị Dashboard). Không chỉ đóng trình duyệt: người khác vẫn có thể đặt hàng. Chờ thao tác đang chạy hoàn tất rồi mới sao lưu; bật lại sau khi lệnh thành công. Việc dừng dịch vụ thật là thao tác vận hành riêng, công cụ không tự thực hiện.

Nếu vẫn cho app ghi, riêng dump PostgreSQL có snapshot nhất quán nhưng DB và Storage không có snapshot chung: ảnh có thể đổi hoặc biến mất khi tải, phân trang có thể bỏ sót object khi danh sách biến động. Không coi bản đó là ảnh chụp đồng bộ đã được xác nhận.

Chạy từ gốc repo, dùng tên thư mục mới cho mỗi lần:

```powershell
npm.cmd --prefix backend run backup:supabase -- ../backups/2026-12-04-01
if ($LASTEXITCODE -ne 0) { throw 'Sao lưu thất bại' }
npm.cmd --prefix backend run backup:verify -- ../backups/2026-12-04-01
if ($LASTEXITCODE -ne 0) { throw 'Kiểm tra backup thất bại' }
```

Đường dẫn trên được npm tính từ thư mục `backend`, nên kết quả nằm ở `backups/` tại gốc repo. Thư mục này và file `*.dump` đã được Git bỏ qua. Công cụ từ chối thư mục đích đã tồn tại; nếu lỗi, giữ dấu `INCOMPLETE` và dùng tên mới khi thử lại. Không tự xóa dấu để hợp thức hóa bản lỗi.

`backup:verify` đọc lại toàn bộ dump/ảnh, so kích thước và SHA-256, gọi `pg_restore --list` để đọc danh mục archive. Lệnh không cần kết nối Supabase. Đây là kiểm tra tính toàn vẹn file, **chưa chứng minh SQL khôi phục thành công hoặc ảnh nguồn đã được tải đủ**. SHA-256 không chứng minh nguồn gốc khi manifest cũng bị sửa; chỉ dùng backup từ nơi tin cậy. Ghi lại số object trong manifest và đối chiếu nguồn trong cửa sổ bảo trì.

Checksum file được tính theo luồng để không nạp toàn bộ dump vào RAM. Manifest mới ghi thời gian bắt đầu/kết thúc và lưu ý DB/Storage được sao chép riêng; các backup định dạng v1 cũ vẫn kiểm tra được. CLI trả exit code khác 0 khi lỗi, phân loại lỗi cấu hình, TLS/xác thực DB, phiên bản, quyền Storage hoặc dung lượng; không in stderr gốc của PostgreSQL hay giá trị secret.

Lưu thêm mã commit (`git rev-parse HEAD`) và thời gian bảo trì trong ghi chú riêng của bản sao. Dump chứa thông tin khách hàng, hash mật khẩu và phiên đăng nhập: lưu ở thư mục cá nhân có quyền truy cập giới hạn; mã hóa khi sao chép sang ổ ngoài/kho riêng. Không đính kèm dump, manifest hoặc ảnh dữ liệu thật vào PR/log công khai. Giữ ít nhất một bản khác máy; đề xuất giữ 7 bản ngày và 4 bản tuần, chỉ dọn bản cũ sau khi đã kiểm tra bản mới. Chưa có lịch backup tự động được cài đặt.

### Diễn tập khôi phục vào project riêng

1. Tạo Supabase project thử riêng, tuyệt đối không dùng project đang phục vụ website. Chưa khởi động backend vào project này vì backend sẽ tự tạo schema/seed. Trong SQL Editor của **project thử**, chạy:

   ```sql
   SELECT current_database(), current_user;
   SELECT schema_name FROM information_schema.schemata WHERE schema_name = 'dacsan';
   ```

   Câu thứ hai phải trả 0 dòng. Nếu schema đã tồn tại, chọn project thử mới; không xóa schema để tiếp tục. Kiểm tra tên/ref trên Dashboard để xác nhận đích; `current_database()` thường là `postgres` và không đủ để phân biệt project.

2. Chạy `backup:verify` trước. Trong cửa sổ PowerShell mới, cấu hình libpq theo thông tin **project thử** trong Connect → Session pooler. Các giá trị mẫu dưới đây cần thay bằng thông tin đích, không có mật khẩu:

   ```powershell
   $env:PGHOST = 'HOST-SESSION-POOLER-CUA-PROJECT-THU'
   $env:PGPORT = '5432'
   $env:PGUSER = 'postgres.REF-PROJECT-THU'
   $env:PGDATABASE = 'postgres'
   $env:PGSSLMODE = 'verify-full'
   $env:PGSSLROOTCERT = (Resolve-Path backend/database/certs/supabase-root-2021.crt).Path
   Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
   Remove-Item Env:PGHOSTADDR -ErrorAction SilentlyContinue
   Remove-Item Env:PGSERVICE -ErrorAction SilentlyContinue
   Remove-Item Env:PGOPTIONS -ErrorAction SilentlyContinue
   pg_restore --dbname=postgres --password --no-owner --no-privileges --single-transaction --exit-on-error backups/2026-12-04-01/database.dump
   if ($LASTEXITCODE -ne 0) { throw 'Khôi phục DB thất bại; dừng tại đây' }
   ```

   Nhập mật khẩu khi chương trình hỏi, không gõ mật khẩu vào dòng lệnh. Dùng CA tải từ cấu hình SSL của project thử nếu cần. `--single-transaction` hoàn tác toàn bộ SQL nếu lỗi; không thêm `--clean`, `--create` hay lệnh DROP. Nếu vô tình chọn DB có schema `dacsan`, việc tạo schema sẽ lỗi và transaction rollback. Chỉ dùng archive tin cậy vì restore thực thi SQL trong archive. Tham khảo [pg_restore](https://www.postgresql.org/docs/current/app-pgrestore.html).

3. Trong Dashboard của **project thử**, tạo bucket public cùng tên `bucket` trong manifest (thường `product-images`). Không nhập trực tiếp hàng vào `storage.objects`. Xuất ảnh ra tên gốc trên máy:

   ```powershell
   npm.cmd --prefix backend run backup:export-images -- ../backups/2026-12-04-01 ../backups/2026-12-04-01-images
   if ($LASTEXITCODE -ne 0) { throw 'Xuất ảnh thất bại' }
   ```

   Công cụ chỉ tạo thư mục local mới, kiểm tra backup trước khi xuất và từ chối ghi đè. Nếu sao chép ảnh lỗi, thư mục xuất giữ dấu `INCOMPLETE`; không dùng thư mục đó để upload, chọn thư mục mới khi thử lại. Trong Storage Dashboard, tải các file bên trong thư mục kết quả vào bucket thử; giữ chính xác tên/đường dẫn con, không thêm tên thư mục `2026-12-04-01-images` vào object path. Ảnh app hiện tải lên ở gốc bucket. Nếu backup có thư mục con, tạo và tải vào đúng thư mục tương ứng. Đối chiếu tổng số file với `manifest.objects.length`, mở thử ảnh. Không thay ảnh trong bucket production.

4. URL ảnh trong DB vẫn mang project nguồn. Trên SQL Editor của **project thử**, thay hai origin mẫu bằng `sourceOrigin` trong manifest và origin project thử; giữ đúng bucket. Chỉ đổi tiền tố URL Storage, giữ tên object:

   ```sql
   BEGIN;
   UPDATE dacsan."MonAn"
   SET "HinhAnh" = 'https://REF-PROJECT-THU.supabase.co/storage/v1/object/public/product-images/'
     || substr("HinhAnh", length('https://REF-NGUON.supabase.co/storage/v1/object/public/product-images/') + 1)
   WHERE starts_with("HinhAnh", 'https://REF-NGUON.supabase.co/storage/v1/object/public/product-images/');
   COMMIT;
   ```

   URL `/images/...` được phục vụ từ mã nguồn/ảnh local đã giữ riêng. Không đổi URL bên ngoài khác. Project thử phải giữ schema `dacsan` riêng, không expose qua Data API hay cấp quyền anon/authenticated như lưu ý ở mục 3.

5. Kiểm tra số lượng sản phẩm, tài khoản, đơn, chi tiết đơn và tồn kho so với số liệu đã ghi ở thời điểm backup. Ví dụ:

   ```sql
   SELECT 'MonAn' AS bang, count(*) AS so_dong FROM dacsan."MonAn"
   UNION ALL SELECT 'KhachHang', count(*) FROM dacsan."KhachHang"
   UNION ALL SELECT 'DonHang', count(*) FROM dacsan."DonHang"
   UNION ALL SELECT 'ChiTietDonHang', count(*) FROM dacsan."ChiTietDonHang";
   ```

   Chạy câu đếm này ở nguồn trong cửa sổ bảo trì để có mốc so sánh. Khởi động backend riêng với DB/Storage của project thử, cùng mã nguồn đã lưu. Không đổi Environment của Render production. Xác nhận health, đăng nhập bằng tài khoản kiểm thử đã có, xem đơn cũ và ảnh trong cửa sổ riêng tư; tạo rồi hủy đơn thử để kiểm tra sequence, quan hệ bảng và hoàn kho. Tránh gọi AI thật nếu không cần. Ghi ngày backup, phiên bản công cụ, số dòng/object và kết quả diễn tập vào ghi chú riêng.

### Khi cần khôi phục website thật

Đã diễn tập ngày **04/12/2026** với bản `backups/supabase-20261204-100558` trên **PostgreSQL native 18.7 local** (nguồn Supabase 17.12): **20 kiểm tra đạt**. Khôi phục bằng `pg_restore --single-transaction --exit-on-error`, đối chiếu đủ 14 bảng với dữ liệu COPY trong archive, xác nhận constraint và 2 view; phục hồi 1 ảnh và kiểm SHA-256 khi đọc qua backend. API đọc được đơn cũ; tài khoản thử mới đăng nhập được, đặt/hủy đơn và sequence/tồn kho đúng; restart giữ phiên, đơn và tồn. Ảnh được chuyển sang URL local chỉ trong DB khôi phục. Không dùng mật khẩu khách hàng/quản trị cũ và không sửa tài khoản cũ để thử đăng nhập.

Báo cáo riêng trên máy: `backups/restore-drill-2026-12-04T03-21-38-833Z/report.json` (Git bỏ qua). Backend và PostgreSQL thử đã dừng sau bài kiểm tra; backup gốc giữ nguyên checksum. Đây là khôi phục thật từ archive vào PostgreSQL local, chưa kiểm thử upload/quyền bucket trên project Supabase mới, chưa xác nhận restore vào server cùng major 17 và không chứng minh DB/Storage được chụp đồng thời. Dữ liệu trong DB thử có thêm tài khoản/đơn diễn tập sau khi đối chiếu snapshot; không dùng DB thử này thay cho backup gốc.

Khôi phục và xác minh trên project riêng trước, rồi chọn cửa sổ bảo trì để chuyển DB/Storage đích trong Render Environment và deploy. Việc đổi production phải được quyết định riêng; hướng dẫn này không tự chuyển dịch vụ. Giữ project cũ và backup; không DROP/TRUNCATE dữ liệu đang chạy.

Nếu production vẫn phát sinh đơn sau thời điểm backup, phải ghi nhận và đối soát phần chênh lệch trước khi chuyển. Khôi phục snapshot cũ sẽ thiếu các đơn/tài khoản/đổi tồn kho mới hơn; không coi việc trỏ lại cấu hình cũ là rollback an toàn khi hai nơi đã có dữ liệu phát sinh khác nhau.
