# Hướng dẫn cho Codex làm việc với repo này

- Khi bắt đầu phiên mới, đọc [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) để tiếp tục từ bản bàn giao; kiểm tra `git status`, branch và remote trước khi sửa.
- Trao đổi với người dùng bằng tiếng Việt, giải thích ngắn gọn kết quả, cách kiểm tra và phần còn chưa xác minh.
- Repo cá nhân đang dùng: `https://github.com/vxlw185/DacSan.git`. Nhánh làm việc: **`Dacsan`** (đúng chữ hoa/thường), đã đổi từ `Vỹ` theo yêu cầu người dùng và xóa nhánh remote cũ. Không sửa/push vào repo gốc của bạn người dùng: `Trungdang123/Dacsan`.
- Nhánh `main` của repo cá nhân có phiên bản khác và đã được giữ nguyên. Không ghi đè, force-push hoặc merge nhánh này khi chưa có yêu cầu tương ứng.
- Thực hiện kiểm tra phù hợp trước khi báo hoàn tất. Phân biệt rõ kiểm thử local/giả lập với kết quả trên Render/Supabase/Groq thật.
- Không đưa `.env`, mật khẩu, URI DB có mật khẩu hoặc key bí mật vào Git, tài liệu, log công khai hay bộ nhớ bàn giao. Người dùng điền secret trực tiếp trong Render Environment.
- Sau thay đổi đáng kể, cập nhật `PROJECT_CONTEXT.md` với trạng thái và việc còn lại; giữ ghi chú đủ gọn để phiên sau đọc được ngay.
- Bảo toàn dữ liệu ứng dụng đang chạy. Xác nhận "chỉ dữ liệu thử" trong lần chuyển Supabase trước không có nghĩa các dữ liệu phát sinh sau đó có thể bị xóa.

Các hướng dẫn này không tự tạo quyền thực hiện thao tác ngoài phạm vi yêu cầu hiện tại của người dùng.
