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
Branch: Vỹ
Root Directory: để trống
Build Command: npm --prefix backend ci
Start Command: node backend/server.js
```

Sau khi lưu Environment, triển khai commit mới nhất trên nhánh `Vỹ`.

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
