# Bộ ảnh minh họa thực phẩm

Bộ ảnh được chọn bằng tìm kiếm ảnh công khai theo tên món. Người dùng yêu cầu dùng ảnh chụp, không dùng ảnh tạo; các ảnh thử từ công cụ tạo ảnh không được đưa vào bộ này. 47 mã thực phẩm nằm trong `catalog-image-plan.json`; các mục ngoài phạm vi đó được giữ nguyên.

Ảnh Commons có tên tác giả/giấy phép theo metadata. Các ảnh web khác có liên kết trang và URL ảnh gốc; trạng thái giấy phép chưa được xác minh được ghi đúng trong nguồn, không tự gắn CC hoặc nhận tác quyền. Ảnh chỉ minh họa loại món, không chứng minh bao bì, trọng lượng hay xuất xứ của lô hàng. Không xóa watermark hoặc gắn thương hiệu mới lên ảnh.

## Dữ liệu local và chuẩn bị

Các file tải về, catalog đối chiếu, bảng xem trước và nhật ký thao tác nằm trong `backups/product-images/`, được Git bỏ qua. Không tải DB/ảnh backup thật lên Git. Các file nguồn lựa chọn/tìm kiếm chỉ chứa thông tin công khai.

1. `find-catalog-images.cjs` và `find-wiki-product-images.cjs` hỗ trợ tìm ứng viên; cần kiểm tra đúng món bằng mắt trước khi chọn.
2. `download-catalog-images.cjs` tải các lựa chọn Commons; `download-catalog-external-images.cjs` tải lựa chọn web khác, ghi nguồn thật và kiểm định dạng.
3. `prepare-catalog-images.py` kiểm SHA-256 đầu vào, mã hóa WebP và giữ hướng ảnh theo EXIF, không tạo hoặc chỉnh nội dung ảnh.
4. `node tools/apply-catalog-images.cjs prepare` kiểm đủ bộ ảnh và tạo `frontend/product-image-sources.json`; lệnh này chỉ xử lý file local.

## Cập nhật có kiểm soát

Triển khai trang `image-credits.html`, script và JSON nguồn trước. Chỉ sau khi metadata công khai khớp bộ ảnh đã duyệt mới chạy:

```powershell
node tools/apply-catalog-images.cjs apply
```

Lệnh apply đọc secret riêng trong `backend/.env`, kiểm đúng project đã định danh, upload ảnh có tên theo hash với upsert=false, kiểm tra byte qua URL public, rồi mới cập nhật DB trong transaction. Đích hiện tại được cố định theo repo; không sửa guard project để thử trên production khác.

DB chỉ sửa `HinhAnh` và `NgayCapNhat` của các mã đã duyệt. Các dòng được khóa và đối chiếu ảnh cũ để tránh ghi đè nếu người dùng vừa đổi ảnh trong lúc upload. Các trường khác của món được kiểm tra không đổi trước commit. Không sửa bảng khách/đơn/kho và không xóa ảnh cũ hoặc dữ liệu ứng dụng. Nhắc lại: prepare không ghi cloud; apply có ghi cloud và chỉ chạy khi được giao cập nhật ảnh.

Kết quả riêng lưu tại `backups/product-images/apply-*/result.json`. Nếu upload lỗi trước giao dịch, DB chưa thay đổi; một số object mới có thể đã tồn tại, retry dùng cùng tên theo hash và kiểm bytes. Không tự động xóa dữ liệu hoặc khôi phục ảnh cũ. Sau commit phải kiểm tra cả API công khai lẫn trình duyệt để bảo đảm ảnh đọc được và không tràn khung.

`node tools/check-live-catalog-images.cjs` mở profile Edge mới, kiểm tra toàn bộ 47 ảnh ở viewport 1440 và 390, khung ảnh/nội dung/nút mua và 47 mục nguồn; không đăng nhập/gửi đơn. Ảnh chụp và kết quả chỉ ghi trong `backups/product-images/`.

Lượt áp dụng ngày 04/12/2026 đã đạt: 47 ảnh upload/hash public/API, các trường khác giữ nguyên trong giao dịch; trình duyệt desktop/mobile tải đủ 47 ảnh và không tràn/che nội dung. Đây là cập nhật ảnh production thật; không phải dữ liệu giả lập hoặc ảnh tạo.
