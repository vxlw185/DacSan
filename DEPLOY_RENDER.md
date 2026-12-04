# Chạy trên Render và điện thoại

**Render Free:** dùng hướng dẫn [Supabase](SUPABASE_SETUP.md) để DB và ảnh không phụ thuộc ổ tạm. Phần persistent disk bên dưới chỉ dành cho dịch vụ có disk thật.

Triển khai một **Web Service** để Express phục vụ cả frontend và API trên cùng địa chỉ HTTPS.

- Repository: `https://github.com/vxlw185/DacSan`
- Branch: `Dacsan`
- Root Directory: để trống (gốc repo)
- Build Command: `npm --prefix backend ci`
- Start Command: `node backend/server.js`

Render cung cấp biến `PORT`; server đã sử dụng biến này. Không dùng Static Site để chạy backend Node.js.

Nhánh cũ đã được đổi sang `Dacsan` và xóa trên remote theo yêu cầu. Vào Settings → Build & Deploy → Branch để chọn `Dacsan` trước lần deploy tiếp theo; đổi tên nhánh trong Git không tự xác nhận cấu hình Render đã được cập nhật. Không đổi URL website hoặc biến kết nối DB khi chỉ đổi nhánh.

Frontend sử dụng `window.location.origin` cho API. Mở URL Web Service trên cả máy tính và điện thoại; không mở trực tiếp file HTML hoặc dùng Live Server ở cổng khác. Khi chạy local, dùng `npm start` trong thư mục `backend` rồi mở `http://localhost:3000`.

## AI trên Render

Ollama chạy trên máy tính cá nhân không tự đi kèm khi deploy. `localhost:11434` trên Render trỏ tới máy chủ Render.

Để dùng API tương thích OpenAI, đặt các biến sau trong Render → Environment theo nhà cung cấp đang sử dụng:

```text
LLM_PROVIDER=openai_compatible
LLM_BASE_URL=<URL API của nhà cung cấp, gồm tiền tố phiên bản nếu có>
LLM_API_KEY=<API key của bạn>
LLM_MODEL=<tên model của nhà cung cấp>
```

Khi dùng cấu hình này, `LLM_MODEL` là model của API; `OLLAMA_MODEL` chỉ được dùng cho chế độ Ollama. Không đưa API key vào frontend hoặc Git. Nếu dùng Ollama trên máy chủ riêng, cấu hình `LLM_PROVIDER=ollama`, `OLLAMA_HOST` và `OLLAMA_MODEL` tương ứng.

Chatbot có luồng trả lời nhanh từ DB và tìm tài liệu dự phòng khi mô hình AI chưa sẵn sàng. Một câu trả lời nhanh thành công chưa chứng minh API mô hình hoạt động.

## Dữ liệu SQLite

Backend đọc `backend/shop.db` mặc định; dữ liệu trên Render độc lập với máy tính cá nhân. Có file DB trong Git chưa đủ để giữ đơn hàng mới trên Render.

**Sao lưu dữ liệu đang chạy trước khi thêm disk hoặc redeploy.** Việc thêm disk sẽ kích hoạt deploy. Không dùng bản DB trong Git thay cho bản đang chạy nếu đã có đơn hàng mới. Nếu chưa xuất được DB/ảnh hiện có, chưa thực hiện chuyển vùng lưu trữ.

Khi có quyền Shell/SSH, có thể sao lưu SQLite đang chạy bằng lệnh sau từ gốc repo (thay tên file đích mỗi lần):

```sh
npm --prefix backend run backup -- /tmp/shop-backup-20261202.db
```

Lệnh dùng SQLite backup API để lấy cả dữ liệu WAL và từ chối ghi đè file đã tồn tại. Tải file sao lưu và thư mục ảnh hiện có về máy trước khi redeploy. Bản sao lưu có thông tin khách hàng và phiên đăng nhập, nên lưu riêng, không commit vào Git. File trong `/tmp` cũng không phải lưu trữ bền vững.

Để giữ SQLite và ảnh, dùng Web Service có persistent disk, ví dụ mount tại `/var/data`, rồi đặt:

```text
DB_FILE=/var/data/shop.db
IMAGES_DIR=/var/data/images
```

Khôi phục file DB đã sao lưu và ảnh vào đúng vị trí trước khi chạy app với cấu hình mới. Backend tạo thư mục cha còn thiếu nhưng **không tự chép dữ liệu cũ**: nếu đường dẫn DB mới chưa có file, nó sẽ tạo DB mới, không tự mang sản phẩm/đơn hàng từ DB cũ sang. Ảnh đi kèm repo vẫn được phục vụ dự phòng từ `backend/images`.

Thư mục tồn tại không chứng minh có persistent disk: phải kiểm tra mục **Disks** trên Render và Mount Path thực tế. Với gói không có disk, dùng DB/kho ảnh bên ngoài theo [hướng dẫn Supabase](SUPABASE_SETUP.md); backend hiện có adapter PostgreSQL và Supabase Storage, được chọn bằng cấu hình provider tương ứng. Tham khảo [Persistent Disks](https://render.com/docs/disks) và [Free instances](https://render.com/docs/free).

Sau khi chuyển, tạo một đơn thử rồi restart/redeploy, kiểm tra đơn, tồn kho và ảnh vẫn còn. Kiểm thử local chỉ chứng minh app giữ dữ liệu khi cùng thư mục được giữ lại; không chứng minh disk đã gắn trên Render.

## Kiểm thử nghiệp vụ tự động

```sh
npm --prefix backend test
```

Bộ kiểm thử tự tạo DB và thư mục ảnh tạm, chạy backend thật, kiểm tra đăng ký/đăng nhập, phân quyền, tính tiền theo DB, trừ kho, rollback đơn lỗi, hủy đơn hoàn kho một lần, xử lý trạng thái, mua đồng thời, ảnh tải lên, backup SQLite và restart. Không tạo đơn trên web thật hoặc sửa `backend/shop.db` hiện tại.

## Kiểm tra sau deploy

1. Mở `/api/products` trên URL Web Service: phải nhận mảng JSON sản phẩm.
2. Mở trang chủ trên điện thoại, thử tải sản phẩm, đăng nhập và hỏi chatbot về giá một món.
3. Thử câu hỏi cần mô hình AI và xem Render Logs để kiểm tra kết nối nhà cung cấp.
4. Nếu trình duyệt còn dùng JavaScript cũ, tải lại trang hoặc thử cửa sổ riêng tư.
