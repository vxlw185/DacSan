# Bộ tài liệu báo cáo đồ án website đặc sản Thanh Hóa

Demo chính: https://dacsan.onrender.com. Nhánh mã nguồn: [Dacsan](https://github.com/vxlw185/DacSan/tree/Dacsan). Tài liệu tổng hợp theo cài đặt và bằng chứng ngày 04/12/2026.

## Các bản dùng để chỉnh sửa và in

- `BAO_CAO_DO_AN.docx`: báo cáo chính có 7 chương, tham khảo và phụ lục; mở bằng Word để chỉnh sửa.
- `BAO_CAO_DO_AN.pdf`: bản xem/in của báo cáo chính.
- `PHU_LUC_CSDL.docx`: từ điển cột và ràng buộc sinh từ schema, có thể ghép vào phụ lục báo cáo chính.
- `KICH_BAN_DEMO.docx`: kịch bản trình bày, chuẩn bị dữ liệu demo và trả lời câu hỏi bảo vệ.
- Các file `.md` là bản nguồn để quản lý thay đổi; `.html` là bản trung gian dùng xuất PDF.
- `MINH_CHUNG_KIEM_THU.md`: môi trường và phạm vi của từng bằng chứng; `hinh-anh/` chứa sơ đồ, ảnh web công khai, QR và metadata nguồn ảnh.
- `so-do/*.mmd`: nguồn Mermaid để chỉnh sửa sơ đồ; đường nét đứt của ERD biểu thị liên hệ logic chưa có FK tương ứng.

**Không có trang bìa/trang thông tin trường, khoa, sinh viên hoặc giảng viên.** Báo cáo bắt đầu từ Tóm tắt; người nộp tự tạo và ghép phần hành chính phía trước. Chưa áp dụng một mẫu trường cụ thể. Bố cục xuất hiện tại dùng A4, Times New Roman, lề trái 3 cm, phải 2 cm, trên/dưới 2 cm trong Word. Có thể điều chỉnh theo quy định của trường sau.

## Cập nhật nội dung

Sửa file Markdown nguồn rồi tạo lại Word/HTML; sửa trực tiếp Word phù hợp cho bản nộp nhưng sẽ không tự cập nhật về Markdown. Kiểm tra lại số trang/mục lục sau khi ghép bìa và phụ lục. Ảnh chụp công khai không chứng minh các màn hình quản trị có dữ liệu thật; dùng tài khoản và đơn demo riêng khi bảo vệ, không ghép dữ liệu khách thật vào ảnh minh họa.

Các kết quả 47 đạt/1 bỏ qua là test local; 20 kiểm tra restore là PostgreSQL native local. Health/danh mục và ảnh UI là quan sát website thật. Model/provider AI đang cấu hình trên Render chưa được xác minh độc lập; không tự điền một tên model cụ thể như kết quả đã đo.

## Tạo lại tài liệu trên máy hiện tại

Thư viện tạo tài liệu đã cài riêng trong `backups/tools/report-python`, không làm thay dependency website và không đưa lên Git. Dùng Python 3.12 đã chuẩn bị:

```powershell
& 'C:\Users\admin\AppData\Local\Programs\Python\Python312\python.exe' tools/build-report.py
```

Trên máy khác, cài các thư viện theo `tools/report-requirements.txt` trong môi trường Python riêng rồi chạy cùng script. Công cụ dàn trang ảnh dùng font Arial trong Windows; thay đường dẫn font nếu chuyển hệ điều hành. `tools/capture-report.cjs` chụp lại các màn hình công khai bằng Edge headless, dùng profile tạm và chỉ mở form đặt hàng, không xác nhận gửi đơn. Chạy công cụ chụp sẽ truy cập website thật; không cần chạy lại để đọc/chỉnh tài liệu đã có.

Bản Word hiện có mục lục tự động đã được cập nhật. Khi ghép bìa, chỉnh nội dung hoặc tạo lại file bằng script, mở Word, chọn toàn bộ và cập nhật field/mục lục (Ctrl+A, F9), rồi lưu/xuất PDF theo dàn trang của bạn. Bản PDF đi kèm được xuất từ HTML bằng Edge headless qua `tools/print-report.cjs`; nội dung tương ứng nhưng dàn trang/số trang có thể khác Word. `tools/check-report.py` dùng PyMuPDF để kiểm tra tiếng Việt, trang trắng, số chương và ảnh; thư viện này chỉ cần cho bước QA. Không dùng công cụ build/capture để đặt hàng, reset tài khoản hoặc thay dữ liệu production.

## Chuyển nhánh triển khai

Nhánh Git đã đổi từ tên cũ sang `Dacsan`, nhánh remote cũ được xóa theo yêu cầu. Trong Render → Settings → Build & Deploy, chọn Branch `Dacsan`. Không đổi tên repository, URL website, schema hoặc biến DB khi đổi tên nhánh. Nếu chưa cập nhật Render, bản đang chạy vẫn cần được phân biệt với cấu hình deploy cho lần push tiếp theo.
