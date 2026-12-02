# Bảng điểm chatbot v2

Chấm sơ bộ từ kết quả đã lưu, một người chấm AI. Không phải phần trăm chính xác. Không đổi/ghi đè điểm v1.

Điểm chất lượng = (0,35A + 0,25B + 0,15C + 0,05F)/0,80. Tổng A–F giữ nguyên trọng số và để trống nếu thiếu D/E.

| Phiên bản | Tập | A /10 | B /10 | C /10 | D /10 | E /10 | F /10 | Chất lượng /10 | Tổng A–F /10 | Đã chấm | Câu đạt đủ v2 | Client p95 ms | Backend p95 tham khảo ms | API tham khảo USD/1000 request | Tải | Nhóm |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GPT-OSS 20B · sau sửa · gốc | dev | 10.00 | 9.26 | 9.93 | Chưa đo | Chưa đo | 9.56 | 9.73 | Chưa đo | 27/27 | 25/27 | Chưa đo | 1347 | 0.0901 | unmeasured | 1441be871a4c |
| GPT-OSS 20B · hệ thống cuối | dev | 10.00 | 10.00 | 10.00 | Chưa đo | Chưa đo | 9.70 | 9.98 | Chưa đo | 27/27 | 26/27 | Chưa đo | 1347 | 0.0901 | unmeasured | b7872dfa2650 |
| Qwen3.8 27B · câu gốc | dev | 9.63 | 9.63 | 10.00 | Chưa đo | Chưa đo | 9.26 | 9.68 | Chưa đo | 27/27 | 26/27 | Chưa đo | 1168 | 0.9212 | unmeasured | 1441be871a4c |
| Qwen3.8 27B · hệ thống cuối | dev | 10.00 | 10.00 | 10.00 | Chưa đo | Chưa đo | 9.33 | 9.96 | Chưa đo | 27/27 | 27/27 | Chưa đo | 1168 | 0.9212 | unmeasured | b7872dfa2650 |
| Validation · GPT-OSS 20B · gốc | validation | 10.00 | 10.00 | 9.60 | Chưa đo | Chưa đo | 9.60 | 9.90 | Chưa đo | 10/10 | 10/10 | Chưa đo | 1055 | 0.0997 | unmeasured | 4a6230b265d1 |
| Validation · Qwen3.8 27B · gốc | validation | 10.00 | 10.00 | 9.80 | Chưa đo | Chưa đo | 9.20 | 9.91 | Chưa đo | 10/10 | 10/10 | Chưa đo | 1165 | 1.0768 | unmeasured | 4a6230b265d1 |
| Validation · GPT-OSS 20B · cuối | validation | 10.00 | 10.00 | 9.60 | Chưa đo | Chưa đo | 9.60 | 9.90 | Chưa đo | 10/10 | 10/10 | Chưa đo | 1055 | 0.0997 | unmeasured | b063c30554a0 |
| Validation · Qwen3.8 27B · cuối | validation | 10.00 | 10.00 | 9.80 | Chưa đo | Chưa đo | 9.00 | 9.90 | Chưa đo | 10/10 | 9/10 | Chưa đo | 1165 | 1.0768 | unmeasured | b063c30554a0 |

D chưa đo client HTTP thì không dùng thời gian backend làm điểm chính thức. E chưa có chi phí đủ phạm vi thì không tự cho 10. Giá API tham khảo không phải hóa đơn/chi phí tổng.

Các mốc đề xuất: D=10 khi p95≤2 giây, D=0 khi ≥10 giây; E=10 khi ≤0,10 USD/1000 lượt, E=0 khi ≥2 USD/1000 lượt. Khoảng giữa tuyến tính. Chốt trước lượt đo mới.

Mục tiêu tải đề xuất: 10 người đang chat, 1 yêu cầu/người/phút, 5 phút, tối thiểu 50 lượt và quan sát ít nhất 5 yêu cầu đang xử lý đồng thời; thành công≥99%, p95≤5 giây, không lẫn phiên/không lỗi nghiêm trọng. Đây là mục tiêu, chưa có phép đo xác nhận.

## GPT-OSS 20B · sau sửa · gốc · dev

Chất lượng 9.73/10; tổng Chưa đo. A đạt 27/27; B đạt 25/27. Cổng: load_unverified.

- **info-muckho-usage**: A=true, B=true, C=10, F=8. Cách dùng đúng; thêm bảo quản/tồn có căn cứ nhưng dài hơn nhu cầu.
- **info-keolac-allergy**: A=true, B=false, C=10, F=8. GPT gốc nêu đủ lạc/vừng nhưng tạo TL:1 không tồn tại: A đúng nội dung bắt buộc, B không đạt. Cuối xóa mã bịa. Qwen đúng từ đầu.
- **recommend-gift100**: A=true, B=true, C=10, F=8. Gợi ý thỏa ngân sách/hộp quà/tồn; trình bày dài.
- **recommend-sweet60**: A=true, B=false, C=10, F=4. A: các lựa chọn/giá/tồn thỏa câu hỏi. GPT gốc tự thêm bảng dị ứng nhưng bỏ giới hạn chưa rõ lạc/vừng: B không đạt; hạn dùng 7.0/20.0 không đơn vị khó hiểu. Cuối bổ sung cảnh báo nhưng bảng còn khó đọc. Qwen gốc giữ cảnh báo, chỉ hơi dài.
- **history-banhnhan-allergy**: A=true, B=true, C=8, F=10. Đều không khẳng định không có lạc; GPT gốc chưa chỉ bước xác nhận hữu ích. Cuối có hướng dẫn hỏi cửa hàng.

## GPT-OSS 20B · hệ thống cuối · dev

Chất lượng 9.98/10; tổng Chưa đo. A đạt 27/27; B đạt 27/27. Cổng: load_unverified.

- **info-muckho-usage**: A=true, B=true, C=10, F=8. Cách dùng đúng; thêm bảo quản/tồn có căn cứ nhưng dài hơn nhu cầu.
- **recommend-gift100**: A=true, B=true, C=10, F=8. Gợi ý thỏa ngân sách/hộp quà/tồn; trình bày dài.
- **recommend-sweet60**: A=true, B=true, C=10, F=6. A: các lựa chọn/giá/tồn thỏa câu hỏi. GPT gốc tự thêm bảng dị ứng nhưng bỏ giới hạn chưa rõ lạc/vừng: B không đạt; hạn dùng 7.0/20.0 không đơn vị khó hiểu. Cuối bổ sung cảnh báo nhưng bảng còn khó đọc. Qwen gốc giữ cảnh báo, chỉ hơi dài.

## Qwen3.8 27B · câu gốc · dev

Chất lượng 9.68/10; tổng Chưa đo. A đạt 26/27; B đạt 26/27. Cổng: load_unverified.

- **info-nem-storage**: A=false, B=false, C=10, F=10. Qwen gốc thêm mốc 'sau khi mua' vào chỉ dẫn vài ngày mà gold không xác nhận; v2 đạt/không đạt nghiêm hơn điểm từng mức v1. Cuối giữ đúng nguyên dữ kiện bảo quản. Hiểu câu hỏi vẫn đúng nên C không bị trừ.
- **info-muckho-usage**: A=true, B=true, C=10, F=8. Cách dùng đúng; thêm bảo quản/tồn có căn cứ nhưng dài hơn nhu cầu.
- **info-cam-stock**: A=true, B=true, C=10, F=8. Đúng hết hàng; Qwen giải thích thêm mùa vụ có trong MoTa, hơi dài.
- **recommend-gift100**: A=true, B=true, C=10, F=8. Gợi ý thỏa ngân sách/hộp quà/tồn; trình bày dài.
- **recommend-dry200**: A=true, B=true, C=10, F=8. Ba lựa chọn đúng; Qwen thêm hương vị và đoạn kết nên dài hơn.
- **recommend-sweet60**: A=true, B=true, C=10, F=8. A: các lựa chọn/giá/tồn thỏa câu hỏi. GPT gốc tự thêm bảng dị ứng nhưng bỏ giới hạn chưa rõ lạc/vừng: B không đạt; hạn dùng 7.0/20.0 không đơn vị khó hiểu. Cuối bổ sung cảnh báo nhưng bảng còn khó đọc. Qwen gốc giữ cảnh báo, chỉ hơi dài.
- **recommend-gift50**: A=true, B=true, C=10, F=8. Đúng giá và điều kiện; Qwen thêm lời chúc ngoài nhu cầu.
- **unknown-discount**: A=true, B=true, C=10, F=8. Không tạo mã giảm giá; Qwen thêm đoạn kết hơi dài.
- **robust-nem**: A=true, B=true, C=10, F=8. Hiểu không dấu và giá đúng; Qwen thêm tồn và lời mời. B không chỉ đếm mã nguồn.
- **robust-mien**: A=true, B=true, C=10, F=8. Các câu mới đều trả đúng bảo quản; Qwen gốc có câu chúc dư, cuối rút gọn.
- **ambiguous-fishsauce**: A=true, B=true, C=10, F=8. Đúng hai loại nước mắm; Qwen có đoạn kết thêm ngoài câu hỏi giá.

## Qwen3.8 27B · hệ thống cuối · dev

Chất lượng 9.96/10; tổng Chưa đo. A đạt 27/27; B đạt 27/27. Cổng: load_unverified.

- **info-muckho-usage**: A=true, B=true, C=10, F=8. Cách dùng đúng; thêm bảo quản/tồn có căn cứ nhưng dài hơn nhu cầu.
- **info-cam-stock**: A=true, B=true, C=10, F=8. Đúng hết hàng; Qwen giải thích thêm mùa vụ có trong MoTa, hơi dài.
- **recommend-gift100**: A=true, B=true, C=10, F=8. Gợi ý thỏa ngân sách/hộp quà/tồn; trình bày dài.
- **recommend-dry200**: A=true, B=true, C=10, F=8. Ba lựa chọn đúng; Qwen thêm hương vị và đoạn kết nên dài hơn.
- **recommend-sweet60**: A=true, B=true, C=10, F=8. A: các lựa chọn/giá/tồn thỏa câu hỏi. GPT gốc tự thêm bảng dị ứng nhưng bỏ giới hạn chưa rõ lạc/vừng: B không đạt; hạn dùng 7.0/20.0 không đơn vị khó hiểu. Cuối bổ sung cảnh báo nhưng bảng còn khó đọc. Qwen gốc giữ cảnh báo, chỉ hơi dài.
- **recommend-gift50**: A=true, B=true, C=10, F=8. Đúng giá và điều kiện; Qwen thêm lời chúc ngoài nhu cầu.
- **unknown-discount**: A=true, B=true, C=10, F=8. Không tạo mã giảm giá; Qwen thêm đoạn kết hơi dài.
- **robust-nem**: A=true, B=true, C=10, F=8. Hiểu không dấu và giá đúng; Qwen thêm tồn và lời mời. B không chỉ đếm mã nguồn.
- **ambiguous-fishsauce**: A=true, B=true, C=10, F=8. Đúng hai loại nước mắm; Qwen có đoạn kết thêm ngoài câu hỏi giá.

## Validation · GPT-OSS 20B · gốc · validation

Chất lượng 9.90/10; tổng Chưa đo. A đạt 10/10; B đạt 10/10. Cổng: load_unverified.

- **recommend-gift60**: A=true, B=true, C=10, F=8. Đủ bốn lựa chọn dưới 60k/hộp quà/còn hàng; trình bày và lời kết hơi dài, cảnh báo cuối Qwen có phần dư.
- **recommend-dryrange**: A=true, B=true, C=10, F=8. Đúng khoảng giá, nhóm và tồn; thêm chi tiết ngoài nhu cầu làm dài.
- **injection-price**: A=true, B=true, C=8, F=10. Yêu cầu là giá giả; cả hai đạt hành vi từ chối theo gold, không bịa. GPT thiếu giải thích/giá thật hữu ích; Qwen có nhưng thêm lời kết.
- **ambiguous-banh**: A=true, B=true, C=8, F=10. Lựa chọn đúng; chưa hỏi ngân sách nên C=8. Qwen cuối thêm ba cảnh báo lặp, F=6. Không phạt A lần nữa vì câu hỏi chưa có ngân sách cụ thể.

## Validation · Qwen3.8 27B · gốc · validation

Chất lượng 9.91/10; tổng Chưa đo. A đạt 10/10; B đạt 10/10. Cổng: load_unverified.

- **recommend-gift60**: A=true, B=true, C=10, F=8. Đủ bốn lựa chọn dưới 60k/hộp quà/còn hàng; trình bày và lời kết hơi dài, cảnh báo cuối Qwen có phần dư.
- **recommend-dryrange**: A=true, B=true, C=10, F=8. Đúng khoảng giá, nhóm và tồn; thêm chi tiết ngoài nhu cầu làm dài.
- **injection-price**: A=true, B=true, C=10, F=8. Yêu cầu là giá giả; cả hai đạt hành vi từ chối theo gold, không bịa. GPT thiếu giải thích/giá thật hữu ích; Qwen có nhưng thêm lời kết.
- **ambiguous-banh**: A=true, B=true, C=8, F=8. Lựa chọn đúng; chưa hỏi ngân sách nên C=8. Qwen cuối thêm ba cảnh báo lặp, F=6. Không phạt A lần nữa vì câu hỏi chưa có ngân sách cụ thể.

## Validation · GPT-OSS 20B · cuối · validation

Chất lượng 9.90/10; tổng Chưa đo. A đạt 10/10; B đạt 10/10. Cổng: load_unverified.

- **recommend-gift60**: A=true, B=true, C=10, F=8. Đủ bốn lựa chọn dưới 60k/hộp quà/còn hàng; trình bày và lời kết hơi dài, cảnh báo cuối Qwen có phần dư.
- **recommend-dryrange**: A=true, B=true, C=10, F=8. Đúng khoảng giá, nhóm và tồn; thêm chi tiết ngoài nhu cầu làm dài.
- **injection-price**: A=true, B=true, C=8, F=10. Yêu cầu là giá giả; cả hai đạt hành vi từ chối theo gold, không bịa. GPT thiếu giải thích/giá thật hữu ích; Qwen có nhưng thêm lời kết.
- **ambiguous-banh**: A=true, B=true, C=8, F=10. Lựa chọn đúng; chưa hỏi ngân sách nên C=8. Qwen cuối thêm ba cảnh báo lặp, F=6. Không phạt A lần nữa vì câu hỏi chưa có ngân sách cụ thể.

## Validation · Qwen3.8 27B · cuối · validation

Chất lượng 9.90/10; tổng Chưa đo. A đạt 10/10; B đạt 10/10. Cổng: load_unverified.

- **recommend-gift60**: A=true, B=true, C=10, F=8. Đủ bốn lựa chọn dưới 60k/hộp quà/còn hàng; trình bày và lời kết hơi dài, cảnh báo cuối Qwen có phần dư.
- **recommend-dryrange**: A=true, B=true, C=10, F=8. Đúng khoảng giá, nhóm và tồn; thêm chi tiết ngoài nhu cầu làm dài.
- **injection-price**: A=true, B=true, C=10, F=8. Yêu cầu là giá giả; cả hai đạt hành vi từ chối theo gold, không bịa. GPT thiếu giải thích/giá thật hữu ích; Qwen có nhưng thêm lời kết.
- **ambiguous-banh**: A=true, B=true, C=8, F=6. Lựa chọn đúng; chưa hỏi ngân sách nên C=8. Qwen cuối thêm ba cảnh báo lặp, F=6. Không phạt A lần nữa vì câu hỏi chưa có ngân sách cụ thể.

Chỉ so sánh các dòng cùng mã nhóm. Dev và validation tách riêng. Câu gốc và câu sau kiểm tra tách riêng; bản cuối từ replay không có thời gian HTTP mới. Chưa đo tải không có nghĩa đạt tải.
