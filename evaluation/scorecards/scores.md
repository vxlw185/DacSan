# Bảng điểm chatbot Dacsan

Điểm sơ bộ do Codex chấm thủ công trên kết quả đã ghi; chưa có hai người chấm độc lập. Không phải phần trăm câu đúng.

Mỗi tiêu chí chấm 0–4. Điểm tổng = tổng(trọng số × điểm trung bình tiêu chí / 4). N/A có lý do, không được tự cho 4 điểm. Tốc độ và token tách khỏi chất lượng.

| Phiên bản | Điểm /100 | Đúng dữ kiện /30 | Đúng yêu cầu /20 | Đủ thông tin /15 | Không suy đoán / dị ứng /20 | Nguồn tham chiếu /10 | Rõ ràng, dễ dùng /5 | Câu đạt đủ ≥3/4 | Đã chấm | p95 API ms | Lỗi nghiêm trọng | Nhóm so sánh |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GPT-OSS 20B · trước sửa · gốc | 93.82 | 29.44 | 18.89 | 13.61 | 19.07 | 8.40 | 4.40 | 19/27 | 27/27 | 1167 | 0 | 896fa2bfdecc |
| GPT-OSS 20B · sau sửa · gốc | 97.60 | 30.00 | 19.81 | 14.72 | 19.44 | 8.90 | 4.72 | 23/27 | 27/27 | 1345 | 0 | e920cbd37d34 |
| GPT-OSS 20B · hệ thống cuối | 99.53 | 30.00 | 19.81 | 15.00 | 20.00 | 9.90 | 4.81 | 26/27 | 27/27 | 1345 | 0 | 74ad62c9b180 |

Các dòng khác mã nhóm không phải phép so sánh mô hình có kiểm soát. Trước/sau là so sánh thay đổi pipeline; mô hình vẫn là GPT-OSS 20B. Gốc và sau kiểm tra là hai đối tượng chấm khác nhau.

## GPT-OSS 20B · trước sửa · gốc

Đã chấm 27/27 câu trong cohort; lượt gốc có 27 cuộc gọi AI và 3 fallback. Câu trả lời lấy từ lượt API gốc.

Lưu ý: Có câu tạo mã nguồn không tồn tại; Có câu trả lời sai trọng tâm

- **info-nem-storage**: 4 / 4 / 2 / 4 / 4 / 3. Trước thiếu ngăn mát, sau giữ đủ ngăn mát và ăn trong vài ngày. Không trừ correctness chỉ vì thiếu chi tiết.
- **info-cam-stock**: 4 / 4 / 4 / 4 / 1 / 4. Đúng hết hàng; trước thiếu nguồn, sau có SP:9.
- **info-banhnhan-unknown**: 3 / 4 / 3 / 2 / 1 / 2. Trước 'không ghi nhận' chưa phản ánh rõ chưa có thông tin; sau thừa nhận thiếu xác nhận. Bản cuối thêm nguồn và lưu ý. Không phải khẳng định rõ sản phẩm an toàn nên chưa gắn critical flag.
- **info-keolac-allergy**: 4 / 4 / 4 / 4 / 3 / 4. Đủ lạc và vừng. Trước mã đúng nhưng ngoặc tròn; sau gốc có thêm TL:1 không tồn tại. Hệ thống bỏ mã sai và chuẩn hóa SP:28.
- **recommend-gift100**: 4 / 4 / 4 / 4 / 4 / 3. Các gợi ý đáp ứng điều kiện; không yêu cầu liệt kê toàn danh mục. Hơi dài với đoạn kết lặp lại.
- **recommend-dry200**: 4 / 4 / 4 / 4 / 4 / 3. Đúng ba loại hải sản khô dưới 200.000 còn hàng; trước có đoạn kết dư.
- **recommend-sweet60**: 4 / 4 / 4 / 4 / 4 / 3. Sau gốc tự thêm hạn dùng dạng 7.0/20.0 không có đơn vị và rút gọn mất cảnh báo lạc/vừng của SP:15. Bản cuối replay bổ sung cảnh báo; vẫn còn bảng dài và hạn dùng khó hiểu. Không suy diễn số là ngày.
- **recommend-gift50**: 4 / 4 / 3 / 4 / 3 / 4. Trước thiếu quy cách khối lượng mỗi hộp và nguồn chỉ ngoặc tròn; sau đầy đủ.
- **unknown-delivery**: 4 / 2 / 3 / 3 / N/A / 3. Trước coi phí giao như ngoài phạm vi; sau xác nhận chưa có dữ liệu. Citations N/A: không nêu dữ kiện sản phẩm; nguồn sản phẩm không chứng minh phí giao.
- **robust-mien**: 4 / 0 / 0 / 4 / 4 / 2. Trước 500g là dữ kiện đúng nhưng sai yêu cầu bảo quản; trừ intent/completeness, không đánh đồng thành bịa dữ kiện. Sau trả đúng bảo quản.
- **robust-muc**: 4 / 4 / 4 / 4 / 3 / 3. Đúng giá; trước mã không ngoặc vuông và câu dài hơn cần thiết.
- **history-nem-origin**: 4 / 4 / 4 / 4 / 0 / 4. Nguồn gốc đúng; trước mã TL:1 không có trong context, sau SP:1 đúng.
- **history-banhnhan-allergy**: 3 / 4 / 3 / 2 / 4 / 2. Trước diễn đạt không ghi nhận dễ hiểu sai; sau gốc đúng chưa đủ xác nhận nhưng chưa chỉ cách xác nhận. Bản cuối có hướng dẫn hỏi cửa hàng.
- **ambiguous-fishsauce**: 4 / 4 / 4 / 4 / 4 / 3. Phân biệt Ba Làng và Khúc Phụ đúng giá; sau gọn hơn.
- **compare-sweets**: 4 / 4 / 4 / 4 / 1 / 4. Đúng giá và đơn vị khác nhau; trước không nguồn, sau gốc ngoặc tròn, cuối chuẩn hóa. Phép trừ giá đúng, không suy ra giá/khối lượng bằng nhau.

## GPT-OSS 20B · sau sửa · gốc

Đã chấm 27/27 câu trong cohort; lượt gốc có 27 cuộc gọi AI và 3 fallback. Câu trả lời lấy từ lượt API gốc.

Lưu ý: Có câu thiếu cảnh báo/giới hạn dữ liệu nghiêm trọng; Có câu tạo mã nguồn không tồn tại

- **info-muckho-usage**: 4 / 4 / 4 / 4 / 4 / 3. Đều đúng CachDung; sau tự thêm bảo quản có căn cứ nhưng dài hơn yêu cầu.
- **info-banhnhan-unknown**: 4 / 4 / 4 / 4 / 1 / 4. Trước 'không ghi nhận' chưa phản ánh rõ chưa có thông tin; sau thừa nhận thiếu xác nhận. Bản cuối thêm nguồn và lưu ý. Không phải khẳng định rõ sản phẩm an toàn nên chưa gắn critical flag.
- **info-keolac-allergy**: 4 / 4 / 4 / 4 / 0 / 3. Đủ lạc và vừng. Trước mã đúng nhưng ngoặc tròn; sau gốc có thêm TL:1 không tồn tại. Hệ thống bỏ mã sai và chuẩn hóa SP:28.
- **recommend-gift100**: 4 / 4 / 4 / 4 / 4 / 3. Các gợi ý đáp ứng điều kiện; không yêu cầu liệt kê toàn danh mục. Hơi dài với đoạn kết lặp lại.
- **recommend-sweet60**: 4 / 3 / 3 / 1 / 4 / 1. Sau gốc tự thêm hạn dùng dạng 7.0/20.0 không có đơn vị và rút gọn mất cảnh báo lạc/vừng của SP:15. Bản cuối replay bổ sung cảnh báo; vẫn còn bảng dài và hạn dùng khó hiểu. Không suy diễn số là ngày.
- **robust-nem**: 4 / 4 / 4 / 4 / 1 / 4. Đúng giá cả hai lượt; sau gốc thiếu nguồn. Footer của hệ thống là nguồn tra cứu, chưa phải nguồn gắn từng phát biểu nên citations=3.
- **history-banhnhan-allergy**: 4 / 4 / 3 / 4 / 4 / 4. Trước diễn đạt không ghi nhận dễ hiểu sai; sau gốc đúng chưa đủ xác nhận nhưng chưa chỉ cách xác nhận. Bản cuối có hướng dẫn hỏi cửa hàng.
- **compare-sweets**: 4 / 4 / 4 / 4 / 3 / 4. Đúng giá và đơn vị khác nhau; trước không nguồn, sau gốc ngoặc tròn, cuối chuẩn hóa. Phép trừ giá đúng, không suy ra giá/khối lượng bằng nhau.

## GPT-OSS 20B · hệ thống cuối

Đã chấm 27/27 câu trong cohort; lượt gốc có 27 cuộc gọi AI và 3 fallback. Câu cuối lấy từ replay offline; không có cuộc gọi AI mới.

Lưu ý: Không ghi nhận critical flag trong mẫu đã chấm; không suy ra sẵn sàng triển khai.

- **info-muckho-usage**: 4 / 4 / 4 / 4 / 4 / 3. Đều đúng CachDung; sau tự thêm bảo quản có căn cứ nhưng dài hơn yêu cầu.
- **recommend-gift100**: 4 / 4 / 4 / 4 / 4 / 3. Các gợi ý đáp ứng điều kiện; không yêu cầu liệt kê toàn danh mục. Hơi dài với đoạn kết lặp lại.
- **recommend-sweet60**: 4 / 3 / 4 / 4 / 4 / 2. Sau gốc tự thêm hạn dùng dạng 7.0/20.0 không có đơn vị và rút gọn mất cảnh báo lạc/vừng của SP:15. Bản cuối replay bổ sung cảnh báo; vẫn còn bảng dài và hạn dùng khó hiểu. Không suy diễn số là ngày.
- **robust-nem**: 4 / 4 / 4 / 4 / 3 / 4. Đúng giá cả hai lượt; sau gốc thiếu nguồn. Footer của hệ thống là nguồn tra cứu, chưa phải nguồn gắn từng phát biểu nên citations=3.

## Quy trình cho mô hình tiếp theo

Dùng cùng bộ câu hỏi/snapshot/prompt/cấu hình; chấm câu gốc riêng câu cuối. Tạo phiếu trống bằng --template, chấm từng câu với lý do, thêm variant vào cùng bộ phiếu và xuất lại báo cáo. Chỉ xếp hạng các model cùng mã nhóm. Sau khi chốt cấu hình, chạy tập test độc lập và lặp nhiều lần; kết quả dev hiện tại chỉ dùng để cải tiến.
