# Chạy trên Render và điện thoại

Triển khai một **Web Service** để Express phục vụ cả frontend và API trên cùng địa chỉ HTTPS.

- Repository: `https://github.com/vxlw185/DacSan`
- Branch: `Vỹ`
- Root Directory: để trống (gốc repo)
- Build Command: `npm --prefix backend ci`
- Start Command: `node backend/server.js`

Render cung cấp biến `PORT`; server đã sử dụng biến này. Không dùng Static Site để chạy backend Node.js.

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

Khi dùng cấu hình này, bỏ biến `OLLAMA_MODEL` trên Render vì code hiện tại ưu tiên biến đó trước `LLM_MODEL`. Không đưa API key vào frontend hoặc Git. Nếu dùng Ollama trên máy chủ riêng, cấu hình `LLM_PROVIDER=ollama`, `OLLAMA_HOST` và `OLLAMA_MODEL` tương ứng.

Chatbot có luồng trả lời nhanh từ DB và tìm tài liệu dự phòng khi mô hình AI chưa sẵn sàng. Một câu trả lời nhanh thành công chưa chứng minh API mô hình hoạt động.

## Dữ liệu SQLite

Backend đọc `backend/shop.db` mặc định; dữ liệu trên Render độc lập với máy tính cá nhân. Muốn giữ các thay đổi sau khi restart hoặc deploy, gắn persistent disk và đặt `DB_FILE` tới file SQLite trên disk (thư mục cha phải tồn tại). Sao chép dữ liệu hiện có sang đó trước khi đổi đường dẫn nếu muốn giữ dữ liệu cũ.

Ảnh tải lên được lưu trong `backend/images`; muốn giữ ảnh cũng cần đưa thư mục này vào vùng lưu trữ bền vững. Tham khảo https://render.com/docs/disks.

## Kiểm tra sau deploy

1. Mở `/api/products` trên URL Web Service: phải nhận mảng JSON sản phẩm.
2. Mở trang chủ trên điện thoại, thử tải sản phẩm, đăng nhập và hỏi chatbot về giá một món.
3. Thử câu hỏi cần mô hình AI và xem Render Logs để kiểm tra kết nối nhà cung cấp.
4. Nếu trình duyệt còn dùng JavaScript cũ, tải lại trang hoặc thử cửa sổ riêng tư.
