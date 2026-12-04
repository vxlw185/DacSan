# Tóm tắt

Đồ án xây dựng website bán đặc sản Thanh Hóa, kết hợp quản lý bán hàng và chatbot hỗ trợ tra cứu, tư vấn sản phẩm. Hệ thống phục vụ khách mua hàng, nhân viên và quản lý trên trình duyệt máy tính hoặc thiết bị di động. Các nhóm chức năng gồm danh mục sản phẩm, tìm kiếm và lọc, giỏ hàng, đặt đơn, quản lý trạng thái đơn, quản lý tồn kho, tài khoản và hội thoại.

Website được triển khai tại **https://dacsan.onrender.com**. Render chạy ứng dụng Node.js/Express và phục vụ frontend HTML/CSS/JavaScript. Dữ liệu nghiệp vụ được lưu trong PostgreSQL của Supabase, schema `dacsan`; ảnh tải mới được lưu trong Supabase Storage. Chatbot kết hợp trả lời xác định từ dữ liệu với truy xuất tài liệu và tầng mô hình ngôn ngữ có thể cấu hình. Bản chạy local hỗ trợ SQLite và Ollama cho phát triển, kiểm thử và dự phòng.

Đến ngày 04/12/2026, bộ kiểm thử local có **47 kiểm tra đạt, 1 bỏ qua**, không có kiểm tra thất bại. Diễn tập khôi phục bản backup production vào PostgreSQL native riêng trên máy đạt **20 kiểm tra**. Website công khai trả health thành công với PostgreSQL/Supabase Storage và cung cấp 50 sản phẩm tại lần quan sát. Những kết quả này có phạm vi khác nhau: kiểm thử tự động local và diễn tập khôi phục không thay cho đo tải hoặc kiểm thử toàn bộ dịch vụ cloud.

Từ khóa: thương mại điện tử, đặc sản Thanh Hóa, Express, PostgreSQL, Supabase, chatbot, RAG, sao lưu dữ liệu.

# Mục lục

1. Giới thiệu đề tài.
2. Phân tích yêu cầu.
3. Thiết kế hệ thống.
4. Xây dựng các chức năng.
5. Triển khai website và vận hành.
6. Kiểm thử và đánh giá.
7. Kết luận và hướng phát triển.
8. Tài liệu tham khảo.
9. Phụ lục: bản phát hành, API, demo và cơ sở dữ liệu.

# Chương 1 Giới thiệu đề tài

## 1.1 Bài toán

Các sản phẩm đặc sản có sự khác nhau về giá, đơn vị đóng gói, nguồn gốc, cách dùng, thời hạn sử dụng và điều kiện bảo quản. Người mua cần xem thông tin tập trung, lựa chọn theo nhu cầu và gửi đơn hàng rõ ràng. Phía cửa hàng cần theo dõi đơn, tồn kho và lịch sử xử lý thay cho việc ghi nhận rời rạc qua nhiều kênh.

Đề tài lựa chọn website làm kênh tương tác chính. Trình duyệt có thể truy cập qua HTTPS, không yêu cầu cài ứng dụng riêng. Chatbot bổ sung kênh tra cứu bằng ngôn ngữ tự nhiên, nhưng các quyết định nghiệp vụ như giá bán, tồn kho và trạng thái đơn vẫn được xử lý bằng dữ liệu và mã chương trình xác định.

## 1.2 Mục tiêu

- Xây dựng cửa hàng trực tuyến có danh mục, tìm kiếm, lọc và giỏ hàng.
- Tiếp nhận đơn, ghi nhận giá tại lúc đặt, trừ tồn kho và theo dõi quá trình xử lý.
- Phân quyền khách hàng, nhân viên và quản lý ở phía máy chủ.
- Hỗ trợ tư vấn sản phẩm và tra cứu thông tin bằng chatbot có truy xuất dữ liệu.
- Triển khai bản demo công khai, tách dữ liệu bền vững khỏi ổ đĩa tạm của dịch vụ web.
- Có kiểm thử, sao lưu và bằng chứng khôi phục để đánh giá hệ thống.

## 1.3 Đối tượng và phạm vi

Đối tượng sử dụng gồm khách vãng lai, khách có tài khoản, nhân viên và quản lý cửa hàng. Website tập trung vào bán hàng và quản lý nội bộ quy mô đồ án. Khách vãng lai có thể gửi đơn; khách đăng nhập có thêm chức năng xem đơn được đặt trong phiên đã xác thực và lưu hội thoại theo tài khoản.

Phạm vi hiện tại chưa bao gồm cổng thanh toán trực tuyến, đối soát giao dịch ngân hàng, kết nối đơn vị vận chuyển, hóa đơn điện tử hoặc vận hành nhiều chi nhánh. Chính sách thanh toán có thể được hiển thị qua tài liệu cửa hàng; điều đó không đồng nghĩa hệ thống đã tích hợp dịch vụ thanh toán. Không đặt mục tiêu huấn luyện mô hình nền tảng mới; tầng AI dùng mô hình đã có qua API hoặc runtime cấu hình.

## 1.4 Phương pháp thực hiện

Quy trình thực hiện gồm phân tích các luồng nghiệp vụ; thiết kế bảng và quyền truy cập; xây dựng frontend/backend; kiểm thử chức năng và đồng thời trên môi trường riêng; triển khai Render/Supabase; ghi nhận lỗi thực tế và sửa; sao lưu và diễn tập khôi phục. Mã nguồn, schema, test và báo cáo kết quả được dùng làm bằng chứng kỹ thuật. Thông tin từ các nhà cung cấp được đối chiếu với tài liệu chính thức ở phần tham khảo.

# Chương 2 Phân tích yêu cầu

## 2.1 Các tác nhân

| Tác nhân | Quyền và nhu cầu chính |
| --- | --- |
| Khách vãng lai | Xem/tìm/lọc sản phẩm, xem chi tiết, thêm giỏ, gửi đơn và hỏi chatbot công khai. |
| Khách có tài khoản | Đăng nhập, quản lý phiên, xem đơn đặt khi đã đăng nhập, lưu và xem hội thoại của mình. |
| Nhân viên | Quản lý danh mục, ảnh, đơn, khách hàng, nhập kho và kiểm kê theo quyền backend cấp. |
| Quản lý | Quyền nhân viên và các chức năng quản lý nhân sự, reset mật khẩu nhân viên, xóa món theo điều kiện và cập nhật chỉ mục chatbot. |

![Hình 2.1 Các tác nhân và nhóm chức năng](hinh-anh/use-case.png)

## 2.2 Yêu cầu chức năng

| Mã | Chức năng | Đầu vào và kết quả |
| --- | --- | --- |
| CN01 | Xem danh mục | API trả các món đang hiển thị, giá, đơn vị, thông tin và tồn kho. |
| CN02 | Tìm kiếm và lọc | Từ khóa, nhóm món, mức giá, còn hàng và quà biếu; frontend cập nhật danh sách. |
| CN03 | Giỏ hàng | Thêm, tăng, giảm, bỏ món; lưu lựa chọn ở trình duyệt. |
| CN04 | Đặt hàng | Kiểm tra thông tin người nhận và số lượng; backend lấy giá, kiểm tồn và tạo đơn. |
| CN05 | Tài khoản | Đăng ký, đăng nhập, đăng xuất, đổi mật khẩu; quản lý phiên phía server. |
| CN06 | Tra cứu đơn cá nhân | Chỉ khách được xác thực đọc đơn gắn đúng tài khoản và được đặt khi đã đăng nhập. |
| CN07 | Xử lý đơn | Kiểm tra chuyển trạng thái, ghi lịch sử; hủy hợp lệ hoàn kho đúng một lần. |
| CN08 | Quản lý sản phẩm | Tạo/sửa, bật/tắt hiển thị, tải ảnh; xóa theo quyền và ràng buộc lịch sử bán hàng. |
| CN09 | Quản lý kho | Nhập hàng, điều chỉnh, kiểm kê, xem tồn và lịch sử biến động. |
| CN10 | Quản lý khách hàng/nhân viên | Tra cứu và cập nhật hồ sơ theo quyền; quản lý nhân viên chỉ dành cho quản lý. |
| CN11 | Chatbot | Tra cứu nhanh, truy xuất tri thức, gọi mô hình khi cần, phản hồi JSON hoặc streaming. |
| CN12 | Sao lưu và khôi phục | Xuất DB và ảnh, manifest/checksum, kiểm tra file và hướng dẫn khôi phục riêng. |

## 2.3 Yêu cầu phi chức năng

Tính đúng đắn nghiệp vụ được ưu tiên ở giao dịch đặt đơn và kho. Các dòng đơn phải dùng giá từ DB, không tin giá do client gửi lên; số lượng phải dương và tổng thay đổi phải rollback khi có lỗi. Hai yêu cầu mua đồng thời không được làm tồn kho âm. Hủy lặp không được hoàn kho hai lần.

Hệ thống cần dùng HTTPS khi truy cập công khai, bảo vệ API quản trị, lưu mật khẩu bằng hàm băm có muối, không chuyển key dịch vụ xuống frontend và không lưu secret vào Git. Dữ liệu khách hàng và backup được xem là dữ liệu riêng. Giao diện cần hoạt động ở màn hình lớn và nhỏ, giữ tên, giá và thao tác mua rõ ràng khi ảnh sản phẩm có tỷ lệ khác nhau.

Khả năng đáp ứng được hỗ trợ bằng bất đồng bộ, hạn chế hàng đợi AI và cache có giới hạn. Các ngưỡng phần mềm áp dụng theo từng instance, không thay cho điều phối phân tán. Báo cáo không cam kết một số người dùng đồng thời trên cloud khi chưa có phép đo cloud tương ứng.

## 2.4 Đặc tả use case đặt hàng

| Thành phần | Nội dung |
| --- | --- |
| Tác nhân | Khách vãng lai hoặc khách đã đăng nhập. |
| Tiền điều kiện | Có món trong giỏ và thông tin người nhận hợp lệ. |
| Luồng chính | Gửi giỏ; kiểm tra tham số; bắt đầu transaction; lấy và khóa hàng tồn liên quan; tính tiền theo DB; ghi đơn/chi tiết/phiếu kho/lịch sử; commit; trả mã đơn. |
| Ngoại lệ | Giỏ rỗng, số lượng sai, món không hợp lệ/không hiển thị, vượt tồn hoặc lỗi DB: từ chối và rollback phần giao dịch. |
| Hậu điều kiện | Đơn mới và tồn kho thay đổi nhất quán; khách đăng nhập đọc được đơn của mình. |

## 2.5 Đặc tả use case hủy đơn

Nhân viên hoặc quản lý chọn đơn và gửi trạng thái hủy trong luồng được cho phép. Máy chủ khóa đơn, kiểm tra trạng thái hiện tại và quy tắc chuyển trạng thái. Khi đủ điều kiện, hệ thống hoàn kho theo chi tiết đơn, ghi phiếu kho và lịch sử trong transaction. Yêu cầu hủy lại đơn đã hủy bị từ chối. Các trạng thái kết thúc không được chuyển tùy ý về trạng thái trước.

# Chương 3 Thiết kế hệ thống

## 3.1 Kiến trúc tổng thể

![Hình 3.1 Kiến trúc triển khai website](hinh-anh/kien-truc.png)

Trình duyệt tải giao diện và gọi API cùng origin trên Render. Express phục vụ file frontend và xử lý nghiệp vụ. Backend kết nối PostgreSQL qua Session pooler, dùng schema `dacsan`; backend cũng dùng key phía server để upload ảnh vào bucket `product-images`. Trình duyệt đọc URL ảnh public, nhưng không nhận quyền ghi bucket. Cách tổ chức Web Service phù hợp với mô hình frontend và API cùng ứng dụng [1]. Kết nối pooler và dịch vụ object Storage được mô tả trong tài liệu Supabase [2], [3].

Tầng AI được gọi từ backend. `LLM_PROVIDER` chọn Ollama hoặc API tương thích OpenAI. Groq là một lựa chọn cấu hình đã được hướng dẫn; không ghi một model cloud cụ thể là cấu hình production đã xác minh khi chưa kiểm tra Environment và một lượt gọi model thực sự [4], [5]. Các câu hỏi xác định có thể đi thẳng qua fast-path, không gọi mô hình.

## 3.2 Tổ chức mã nguồn

| Thành phần | Trách nhiệm |
| --- | --- |
| `frontend/index.html`, `main.js`, `main.css` | Cửa hàng, giỏ hàng, chi tiết, đặt hàng và giao diện chat. |
| `frontend/login.*`, `common.js` | Đăng nhập/đăng ký và trạng thái xác thực của trình duyệt. |
| `frontend/admin.*` | Giao diện quản trị theo nhóm quyền. |
| `backend/server.js` | Khởi động Express, phục vụ frontend, API sản phẩm/chat/health. |
| `backend/api.js` | Xác thực, phân quyền, đơn, khách hàng, sản phẩm và kho. |
| `backend/database/` | Adapter, schema, khởi tạo PostgreSQL và cấu hình TLS. |
| `backend/fast.js`, `rag.js`, `ollama.js` | Định tuyến câu hỏi, truy xuất và giao tiếp mô hình. |
| `backend/chatStore.js`, `metrics.js`, `limits.js` | Hội thoại, số đo, giới hạn tác vụ và cache. |
| `backend/media.js`, `supabase-backup.js` | Lưu ảnh và công cụ sao lưu/kiểm tra/xuất ảnh. |

## 3.3 Thiết kế cơ sở dữ liệu

Schema PostgreSQL có **14 bảng nghiệp vụ và 2 view**, được định nghĩa tại `backend/database/schema.sql`. Khóa định danh dùng identity khi phù hợp; một số bảng cấu hình/phiên dùng khóa văn bản. Định nghĩa chi tiết các cột trong phụ lục CSDL được lấy trực tiếp từ schema, không sao chép dữ liệu người dùng.

![Hình 3.2 Quan hệ dữ liệu bán hàng và kho](hinh-anh/erd-ban-hang.png)

![Hình 3.3 Quan hệ hội thoại, phiên và cấu hình](hinh-anh/erd-hoi-thoai.png)

| Bảng | Khóa chính | Vai trò |
| --- | --- | --- |
| `MonAn` | `MaMon` | Thông tin sản phẩm, giá, ảnh, tồn, hiển thị và ngưỡng cảnh báo. |
| `NhanVien` | `MaNV` | Tài khoản nhân viên/quản lý, vai trò và tình trạng hoạt động. |
| `KhachHang` | `MaKH` | Hồ sơ khách và mật khẩu băm nếu có tài khoản. |
| `PhienDangNhap` | `MaToken` | Hash token, loại tài khoản, mã tài khoản và thời hạn phiên. |
| `DonHang` | `MaDon` | Người nhận, tổng tiền, trạng thái và thời điểm. |
| `ChiTietDonHang` | `MaCT` | Món, giá, tên, đơn vị và số lượng chụp tại lúc đặt. |
| `LichSuDonHang` | `MaLS` | Trạng thái trước/sau, nhân viên và thời gian xử lý. |
| `PhieuKho` | `MaPhieu` | Biến động tồn có dấu, tồn trước/sau, nguyên nhân và liên hệ đơn. |
| `KiemKe` | `MaKiemKe` | Đợt kiểm kê, nhân viên, số món và số lệch. |
| `ChiTietKiemKe` | `MaCT` | Số sổ sách, thực tế và chênh lệch của từng món. |
| `CauHinh` | `Khoa` | Cấu hình/metadata, gồm dấu khởi tạo danh mục một lần. |
| `CuocTroChuyen` | `MaCTC` | Hội thoại thuộc khách hàng. |
| `TinNhanChat` | `MaTN` | Tin nhắn user/assistant thuộc hội thoại. |
| `ChatMetrics` | `MaLog` | Tuyến trả lời, độ trễ và các số đo AI/truy xuất được ghi nhận. |

`DonHang.MaKH`, `DonHang.MaNVXuLy`, `ChiTietDonHang.MaDon`, các liên kết lịch sử/nhân viên/kiểm kê và quan hệ khách–hội thoại–tin nhắn có foreign key theo schema. Một số liên hệ `MaMon` trong chi tiết đơn, phiếu kho và chi tiết kiểm kê là **liên hệ nghiệp vụ chưa có foreign key tới MonAn**. `PhienDangNhap.MaTK` là liên kết đa hình theo `LoaiTK`, không có FK trực tiếp tới hai bảng tài khoản. Sơ đồ phân biệt các liên hệ này bằng đường nét đứt, tránh thể hiện ràng buộc vật lý chưa được cài đặt.

Hai view `V_TonKho` và `V_ThongKeKhachHang` hỗ trợ tổng hợp tồn và hành vi mua. Chỉ mục trên trạng thái, ngày đơn, khách, phiên hết hạn và khóa liên quan hỗ trợ các truy vấn thông dụng. Kiểu giá/tổng tiền hiện là `DOUBLE PRECISION`; đây là hạn chế cần xem xét chuyển sang số nguyên theo đơn vị đồng hoặc `NUMERIC` khi phát triển nghiệp vụ tài chính chặt chẽ hơn.

## 3.4 Thiết kế giao dịch và trạng thái đơn

![Hình 3.4 Luồng tạo đơn và xử lý lỗi](hinh-anh/dat-hang.png)

`db.transaction` trên PostgreSQL giữ các câu lệnh trong cùng connection. Các thao tác kho dùng khóa hàng `FOR UPDATE` trước khi đọc–ghi tồn. Cơ chế này cần đi cùng transaction; khóa đơn lẻ không đảm bảo cả chuỗi thao tác nguyên tử [6]. Nếu một món không đủ số lượng hoặc một bước thất bại, đơn, chi tiết, lịch sử và tồn của giao dịch phải rollback.

![Hình 3.5 Các trạng thái đơn hợp lệ](hinh-anh/trang-thai-don.png)

Luồng chính là `moi → dang_chuan_bi → dang_giao → hoan_tat`. Ba trạng thái chưa kết thúc có thể chuyển sang `da_huy` theo kiểm tra của backend. `hoan_tat` và `da_huy` là trạng thái kết thúc trong cấu hình hiện tại. Giá và tên món được lưu ở chi tiết đơn để lịch sử không phụ thuộc hoàn toàn vào dữ liệu sản phẩm có thể sửa sau đó.

## 3.5 Thiết kế xác thực và quyền

Mật khẩu được băm bằng scrypt với muối ngẫu nhiên. Token đăng nhập được sinh ngẫu nhiên, client nhận token gốc và DB lưu SHA-256 của token. API đọc Bearer token, đối chiếu phiên và kiểm tra thời hạn cùng tài khoản còn hoạt động. `needCustomer`, `needStaff` và `needManager` áp dụng quyền tại backend; ẩn một nút trên giao diện không được xem là cơ chế bảo vệ API.

Giỏ hàng, yêu thích và trạng thái xác thực được lưu trong localStorage. Giỏ phía client là lựa chọn tạm; server luôn kiểm tra lại khi tạo đơn. Lưu token trong localStorage có rủi ro khi xảy ra XSS; cần tiếp tục rà soát đầu vào/đầu ra, chính sách nội dung và cân nhắc cookie HttpOnly ở phiên bản sau. Dự án không dùng Supabase Auth cho tài khoản người mua; tài khoản ứng dụng do backend và schema `dacsan` quản lý.

# Chương 4 Xây dựng các chức năng

## 4.1 Danh mục, chi tiết và giỏ hàng

API sản phẩm chỉ trả món đang hiển thị. Frontend tổ chức theo nhóm, hỗ trợ tìm kiếm, sắp xếp theo giá/tên, lọc quà biếu, giá và còn hàng. Mỗi thẻ có ô ảnh riêng phía trên, phần tên, đơn vị, giá và thao tác mua phía dưới. Ảnh được giới hạn theo khung, dùng `object-fit: cover`, giúp ảnh dọc không che tên hay nút mua. Ảnh có thể bị cắt để phủ khung nhưng không làm thay đổi thông tin sản phẩm.

![Hình 4.1 Trang cửa hàng trên website thật](hinh-anh/web-trang-chu.png)

![Hình 4.2 Chi tiết sản phẩm trên website thật](hinh-anh/web-chi-tiet.png)

Giỏ hàng lưu mã món và số lượng trên trình duyệt. Khi mở lại danh mục, các mã không còn hợp lệ được loại bỏ theo danh sách hiện có. Thao tác thêm giỏ chưa tạo đơn hay giữ chỗ tồn kho; số lượng còn hàng được kiểm tra lại tại lúc xác nhận.

![Hình 4.3 Giao diện màn hình nhỏ trên website thật](hinh-anh/web-man-hinh-nho.png)

## 4.2 Đăng ký, đăng nhập và gửi đơn

Khách đăng ký bằng họ tên, điện thoại, mật khẩu và thông tin tùy chọn. Các quy tắc kiểm tra đầu vào, trùng tài khoản, thời hạn và giới hạn đăng nhập thất bại nằm ở backend. Đăng xuất hủy phiên tương ứng. Quản trị sử dụng cùng cơ chế phiên nhưng được phân biệt loại tài khoản và vai trò.

![Hình 4.4 Giao diện đăng nhập trên website thật](hinh-anh/web-dang-nhap.png)

Biểu mẫu đặt hàng nhận thông tin người nhận và ghi chú. Request gửi danh sách món/số lượng. Backend gộp dòng trùng mã, giới hạn số dòng và số lượng, lấy giá thực từ DB và kiểm tồn. Ví dụ client gửi giá giả `1` không khiến đơn được tính theo giá đó. Không cần đăng nhập để gửi đơn; chỉ đơn đặt trong trạng thái đã đăng nhập được gắn cờ hiển thị trong danh sách đơn cá nhân.

![Hình 4.5 Biểu mẫu đặt hàng trên website thật trước khi gửi](hinh-anh/web-dat-hang.png)

Các ảnh chụp website trong chương này dùng giao diện công khai; nội dung ảnh sản phẩm tải lên có thông tin cá nhân ngoài đề tài đã được thay bằng ô ghi rõ “Ảnh đã ẩn khi chụp minh chứng” chỉ trong trình duyệt chụp. Việc này không sửa ảnh hay dữ liệu trên website. Ảnh biểu mẫu được chụp khi chưa điền người nhận và chưa xác nhận, không tạo đơn production để làm minh chứng.

## 4.3 Quản trị đơn, danh mục và kho

Nhân viên xem danh sách đơn theo bộ lọc, mở chi tiết và chuyển trạng thái theo luồng. Lịch sử ghi nhận người xử lý và thời điểm. Hủy đơn hợp lệ sinh điều chỉnh kho tương ứng; hủy lại bị từ chối. Chức năng sửa/xóa sản phẩm được giới hạn theo quyền; món đã xuất hiện trong đơn không được xóa tùy tiện, có thể tắt hiển thị để ngừng bán.

Quản lý kho gồm nhập, điều chỉnh và kiểm kê. `PhieuKho` lưu số lượng thay đổi có dấu cùng tồn trước/sau để tra cứu nguyên nhân. Đợt kiểm kê có header và nhiều dòng chi tiết. Đây là cơ sở để giải thích chênh lệch thay vì chỉ ghi đè một con số tồn mà không có dấu vết.

Giao diện quản trị chứa dữ liệu riêng nên không công bố ảnh có khách hàng/đơn thật. Trong buổi bảo vệ, dùng tài khoản demo cấp riêng và dữ liệu có ghi nhãn; kịch bản ở phụ lục hướng dẫn các thao tác và kết quả cần quan sát. Bộ test local và diễn tập khôi phục đã kiểm tra các API liên quan; xác nhận của người dùng về thao tác trên web được ghi riêng, không gán thành kết quả test tự động.

## 4.4 Chatbot và truy xuất tri thức

![Hình 4.6 Luồng xử lý câu hỏi của chatbot](hinh-anh/chatbot.png)

Tầng fast-path xử lý các câu hỏi xác định như giá, tồn, danh mục, thông tin món và một số tra cứu có ngữ cảnh từ dữ liệu đã chuẩn bị. Mục đích là hạn chế việc mô hình suy diễn các số liệu nghiệp vụ. Khi fast-path không xử lý, hệ thống tìm ngữ cảnh từ dữ liệu sản phẩm đang hiển thị và tài liệu cửa hàng.

`rag.js` chuẩn hóa tiếng Việt, mở rộng từ đồng nghĩa theo miền, xây dựng tín hiệu BM25 và xếp lại theo nghiệp vụ. Khi có chỉ mục vector phù hợp và điều kiện truy xuất yêu cầu, tầng embedding có thể tham gia; kết quả được hợp nhất bằng RRF và rerank. Sự tồn tại mã Hybrid RAG không chứng minh embedding đang hoạt động trên Render: vector/index và dịch vụ embedding phải khả dụng. Nếu không có, nhánh BM25 và dữ liệu trực tiếp vẫn là cơ chế quan trọng.

Backend gửi ngữ cảnh được chọn tới mô hình qua `ollama.js`, hỗ trợ JSON và streaming. Groq cung cấp giao diện tương thích OpenAI theo tài liệu [4]; model thực tế do `LLM_MODEL` quyết định. Ollama có API riêng và có thể chạy local theo [5]. Không đánh đồng các khả năng cấu hình với một phép đo so sánh chất lượng mô hình đã được thực hiện.

Hội thoại khách đăng nhập được lưu theo `MaKH`, với kiểm tra chủ sở hữu khi đọc/xóa. Hội thoại khách vãng lai có cơ chế riêng theo phiên. Các số đo như thời gian truy xuất, thời gian phản hồi và token được ghi nhận khi nhánh tương ứng cung cấp dữ liệu. Kiểm tra giá trong `metrics.js` là tín hiệu giám sát; không được mô tả như bảo đảm loại bỏ mọi câu trả lời sai hoặc rủi ro về an toàn thực phẩm.

## 4.5 Giới hạn tải và cache

Mặc định scrypt bất đồng bộ có tối đa 2 công việc thực thi và 64 công việc chờ. Tầng AI dùng chung giới hạn cho JSON/stream: tối đa 3 công việc, 12 lượt chờ, timeout chờ 10 giây và 20 lượt bắt đầu trong cửa sổ 60 giây. Khi nhà cung cấp trả 429, có cooldown. Giao diện giữ thông báo quá tải và không tự gửi request fallback ngay sau 429/503.

Cache bị giới hạn 200 mục/2 MiB và TTL 10 phút. Không dùng cache chung cho câu trả lời của khách đăng nhập; khóa cache thay đổi theo dữ liệu sản phẩm. Các giới hạn hiện là theo instance; nếu scale ngang cần cơ chế điều phối chung. Pool DB vẫn 5 connection; tăng pool không được xem là cách giải quyết mặc định cho mọi tình huống tải.

# Chương 5 Triển khai website và vận hành

## 5.1 Cấu hình triển khai

| Mục | Cấu hình |
| --- | --- |
| Demo chính | https://dacsan.onrender.com |
| Repository cá nhân | https://github.com/vxlw185/DacSan |
| Nhánh làm việc mới | `Dacsan` |
| Web Service | Render, chạy frontend và API cùng origin. |
| Root Directory | Gốc repo, để trống. |
| Build Command | `npm --prefix backend ci` |
| Start Command | `node backend/server.js` |
| Runtime đề nghị cho dự án | Node 24.x; xác nhận tương thích bằng package/lockfile và bộ test. |
| Database | PostgreSQL Supabase, schema `dacsan`, kết nối Session pooler. |
| Kho ảnh | Supabase Storage, bucket public `product-images`. |

Render triển khai từ nhánh Git được cấu hình [1]. Sau khi đổi từ tên nhánh cũ sang `Dacsan`, cần đặt chính xác Branch trong Settings của dịch vụ; việc đổi tên Git không tự chứng minh Render đã thay cấu hình. Không cần đổi URL website hoặc chuyển DB khi đổi tên nhánh. Bản hướng dẫn chi tiết tại `DEPLOY_RENDER.md` và `SUPABASE_SETUP.md`.

## 5.2 Biến môi trường và dữ liệu

| Nhóm | Tên biến | Cách quản lý |
| --- | --- | --- |
| Database | `DB_PROVIDER`, `DATABASE_URL` | Provider postgres và URI Session pooler; URI có mật khẩu chỉ lưu ở Environment/file riêng. |
| Ảnh | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | Key chỉ được backend sử dụng; URL/bucket có thể công khai. |
| AI | `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` | Nhà cung cấp/model đúng tài khoản triển khai; key không đưa vào client. |
| Khởi tạo quản lý | `ADMIN_USER`, `ADMIN_PASSWORD` | Chỉ tạo tài khoản đầu tiên khi chưa có nhân viên; không reset tài khoản đã tồn tại bằng cách đổi env. |

Không công bố giá trị thực của secret, ảnh chụp Environment chưa che, token đăng nhập hoặc backup chứa dữ liệu người dùng. TLS xác thực hostname và CA; không tắt kiểm tra chứng chỉ để vượt lỗi kết nối. Không expose schema nghiệp vụ `dacsan` qua Data API công khai. Tài khoản frontend truy cập backend, không truy cập DB bằng service_role key.

## 5.3 Kiểm tra bản triển khai

Trong lần kiểm tra công khai ngày 04/12/2026, `GET /api/health` trả HTTP 200 với `ok: true`, `database: postgres`, `imageStorage: supabase`. `GET /api/products` trả HTTP 200 và 50 sản phẩm. Trường `imageStorage` mô tả cấu hình provider, không phải phép thử upload thật. Ảnh giao diện của báo cáo được chụp qua trình duyệt từ website công khai, không có thông tin đăng nhập cá nhân.

Người sử dụng đã xác nhận giao diện ảnh và các luồng mua hàng kiểm tra trên web hoạt động ổn. Đây là xác nhận thủ công của người dùng; báo cáo không tự suy ra tất cả trường hợp biên, model AI hay sức tải cloud đã đạt. Trước buổi demo cần mở lại health, danh mục, ảnh, tài khoản demo và một câu hỏi cần model nếu trình bày phần AI.

## 5.4 Sao lưu và khôi phục

DB dump không chứa nội dung object Storage, vì vậy sao lưu cần hai phần [7]. Công cụ `backup:supabase` xuất schema `dacsan` bằng `pg_dump` custom và tải toàn bộ object trong bucket có phân trang/thư mục con. Manifest ghi tên gốc, kích thước và SHA-256. Bản lỗi giữ `INCOMPLETE`, không ghi đè bản trước. `backup:verify` kiểm tra file và đọc catalog archive; `backup:export-images` phục hồi tên ảnh vào thư mục mới.

Bản backup thực ngày 04/12/2026 đã được kiểm tra và diễn tập khôi phục riêng. Để có snapshot DB/ảnh đồng thời cần phối hợp dừng các nguồn ghi; bản đang có được tạo khi website chạy, nên chỉ khẳng định snapshot DB nhất quán và đối chiếu tham chiếu ảnh tại lần quan sát. Chưa thiết lập backup định kỳ hoặc kho lưu thứ hai, theo lựa chọn hiện tại của người dùng.

Khi phục hồi, dùng môi trường riêng chưa có dữ liệu ứng dụng, không chạy `DROP`, `TRUNCATE` hoặc restore đè production. Kiểm tra dữ liệu, ảnh, tài khoản, sequence và đơn trước khi cân nhắc chuyển dịch vụ. Nếu đã có dữ liệu phát sinh sau thời điểm backup, phải đối soát phần chênh lệch. Phụ lục hướng dẫn vận hành không thay cho quyết định chuyển production.

## 5.5 Demo chính và phương án dự phòng

Demo chính sử dụng website HTTPS. Chạy local chỉ là phương án dự phòng khi mất mạng hoặc cloud không sẵn sàng, và phục vụ kiểm thử biệt lập. Không cần chuyển dữ liệu website về SQLite để bảo vệ đồ án. QR cuối báo cáo trỏ tới web chính; link GitHub dùng nhánh `Dacsan` để người xem truy cập đúng phiên bản mã nguồn.

# Chương 6 Kiểm thử và đánh giá

## 6.1 Phân loại bằng chứng

| Mức bằng chứng | Môi trường | Kết quả và giới hạn |
| --- | --- | --- |
| Test tự động | SQLite/PGlite, process HTTP local và Storage/AI giả lập | 47 đạt, 1 bỏ qua; không đo Render/Supabase/Groq thật. |
| Diễn tập khôi phục | Archive production → PostgreSQL native 18.7 local | 20 kiểm tra đạt; nguồn server 17.12, chưa thử cloud bucket/target major 17. |
| Kiểm tra web công khai | Render, API health/products và trình duyệt | HTTP 200, PostgreSQL/Supabase, 50 sản phẩm; ảnh chụp UI, không test tải. |
| Xác nhận người dùng | Thao tác thủ công trên web | Người dùng xác nhận ảnh và luồng mua hàng ổn; không có log ca chi tiết để quy đổi thành test tự động. |
| Benchmark đã lưu | Backend local, PGlite, AI trễ giả lập | So sánh trước/sau theo `backend/performance/results.json`; chỉ áp dụng môi trường đã ghi. |

Một test bỏ qua là sao lưu SQLite khi đang chạy provider PostgreSQL, do không áp dụng. Số lượng test là tổng case Node test runner, không phải số người dùng hay số lần giao dịch production.

## 6.2 Các ca kiểm thử nghiệp vụ chính

| Mã | Ca kiểm thử | Kết quả mong đợi | Bằng chứng |
| --- | --- | --- | --- |
| KT01 | Đăng ký/đăng nhập hợp lệ | Phiên hợp lệ, đúng tài khoản | Test local đạt. |
| KT02 | Khách truy cập API quản trị | Từ chối 401/403 | Test local đạt. |
| KT03 | Client sửa giá gửi lên | Tổng tiền dùng giá DB | Test local và diễn tập đạt. |
| KT04 | Đặt vượt tồn | Từ chối, tồn và đơn không đổi | Test local đạt. |
| KT05 | Số lượng âm, món sai | Từ chối, rollback toàn giao dịch | Test local đạt. |
| KT06 | Hai lần mua cạnh tranh | Không bán vượt tồn | Test HTTP local đạt. |
| KT07 | Hủy đơn hai lần | Lần hai bị từ chối, không hoàn kho thêm | Test local và diễn tập đạt. |
| KT08 | Chuyển trạng thái sai thứ tự | Từ chối, lịch sử không sai | Test local đạt. |
| KT09 | Nhân viên đọc quản lý nhân sự | Từ chối nếu không phải quản lý | Test local đạt. |
| KT10 | Người khác đọc hội thoại | Không đọc được hội thoại không thuộc mình | Test local đạt. |
| KT11 | Restart backend | Giữ đơn, tồn, ảnh và phiên theo lưu trữ | Test local và diễn tập đạt. |
| KT12 | Ảnh dọc kích thước lớn | Ảnh trong khung; tên/giá/nút bấm không bị che | Edge local trước/sau và người dùng xác nhận web. |
| KT13 | AI quá tải | Có thông báo, không fallback gửi lại ngay | Test limiter/client local đạt. |
| KT14 | Backup thiếu/hỏng | Verify thất bại, không xác nhận bản lỗi | Test backup đạt. |
| KT15 | DB và Storage khác project | Từ chối trước khi backup/gọi mạng | Test backup đạt. |
| KT16 | CLI gặp lỗi cấu hình/tool | Exit code khác 0, không lộ secret | Test subprocess đạt. |

## 6.3 Diễn tập khôi phục

Archive được phục hồi bằng `pg_restore --single-transaction --exit-on-error` vào cluster mới chỉ listen loopback. Đủ 14 bảng khớp số dòng dữ liệu COPY trong archive; ràng buộc được validate, 2 view được tạo. Một ảnh được xuất đúng tên và đọc qua backend local có SHA-256 trùng bản sao lưu. Tại snapshot có 50 sản phẩm và 2 đơn; các con số này mô tả bản backup, không phải dữ liệu cố định của ứng dụng.

Sau khi đối chiếu snapshot, bài kiểm tra tạo tài khoản thử mới trong clone, kiểm tra sequence và đăng nhập, đọc đơn cũ, đặt đơn lấy giá từ DB, trừ kho, hủy và hoàn kho một lần, rồi restart để kiểm tra phiên/đơn/tồn. Không đổi mật khẩu tài khoản cũ và không kết nối production trong diễn tập. Backend/cluster thử đã dừng; backup gốc không đổi checksum. Tổng cộng 20 kiểm tra đạt. Báo cáo riêng chứa kết quả trong `backups/`, không được đưa lên Git cùng dữ liệu người dùng.

## 6.4 Đánh giá hiệu năng local

| Khách mô phỏng | Login P95 trước → sau (ms) | Health P95 khi login trước → sau (ms) |
| --- | --- | --- |
| 10 | 918,8 → 384,7 | 872,9 → 77,0 |
| 30 | 1767,2 → 922,9 | 1721,7 → 29,1 |
| 50 | 2321,0 → 1460,3 | 2298,6 → 13,1 |

Tại mẫu đã lưu, thay scrypt đồng bộ bằng bất đồng bộ giảm mức chặn xử lý các yêu cầu khác khi nhiều người đăng nhập. Không diễn giải bảng này thành thời gian đáp ứng cloud vì phép đo dùng loopback và PGlite với cơ chế test pool riêng.

| Khách mô phỏng | Request luồng mua | P95 trước → sau (ms) | Lỗi HTTP trước/sau |
| --- | --- | --- | --- |
| 10 | 90 | 154,7 → 158,9 | 0 / 0 |
| 30 | 270 | 246,6 → 298,4 | 0 / 0 |
| 50 | 450 | 425,4 → 360,3 | 0 / 0 |

P95 luồng mua tăng ở mức 10 và 30 trong một mẫu, vì vậy không kết luận mọi API đều nhanh hơn. Trong phép dồn 50 câu AI (25 JSON + 25 stream), phiên bản mới xử lý 15 lượt qua mô hình giả lập và chủ động báo bận 35; không gọi nhà cung cấp giả lập vượt 3 lượt đồng thời. Đây là điều tiết quá tải, không phải 50 câu AI đều được trả lời ngay. Kết quả không chứng minh hạn mức Groq hoặc sức tải Render Free.

## 6.5 Đánh giá chatbot

Repo có bộ 30 mẫu tại `backend/dataset/qa_eval.json` và script `eval.js` để đánh giá định tuyến, từ khóa, truy xuất, độ trễ và khi được bật thì gọi model. Báo cáo chatbot cũ có các số liệu ở phiên bản trước; chúng không được tự chuyển thành kết quả production hiện tại. Khi báo cáo chất lượng model, cần ghi model/provider, phiên bản dữ liệu, cách chấm, số mẫu, thời điểm và kết quả chạy tương ứng.

Phần AI trong buổi demo nên có một câu hỏi dữ liệu xác định và một câu tư vấn cần model. Cần đối chiếu route/provider hoặc log phù hợp để biết có gọi model hay chỉ fast-path/cache/fallback. Việc câu trả lời có văn phong tự nhiên không đủ để xác định model đã chạy.

## 6.6 Các hạn chế

- Chưa có phép đo tải và độ ổn định dài hạn trên Render/Supabase/Groq production.
- Chất lượng tư vấn phụ thuộc dữ liệu, cấu hình model và nguồn tri thức; chưa có đánh giá độc lập diện rộng.
- Lưu token localStorage và khóa chống đăng nhập/AI theo instance còn giới hạn khi mở rộng.
- Một số liên kết mã món chưa có FK vật lý; kiểu tiền và một số thời gian văn bản cần chuẩn hóa khi mở rộng.
- Chưa có thanh toán online, tích hợp vận chuyển, backup tự động và kho bản sao thứ hai.
- Diễn tập restore local không xác nhận upload/quyền bucket mới trên cloud hoặc snapshot đồng thời DB/ảnh.

# Chương 7 Kết luận và hướng phát triển

## 7.1 Kết quả đạt được

Đồ án đã xây dựng hệ thống bán đặc sản có website công khai, backend phân quyền, quản lý đơn/tồn kho và chatbot nhiều tầng. Dữ liệu nghiệp vụ và ảnh được tách khỏi filesystem tạm của dịch vụ web. Các quy tắc quan trọng về giá, tồn, trạng thái và quyền được kiểm tra ở backend; bộ test tự động và diễn tập restore cung cấp bằng chứng cho nhiều luồng nghiệp vụ.

Website là bản demo chính; mã nguồn, hướng dẫn triển khai, báo cáo kiểm thử và kịch bản trình bày là tài liệu hỗ trợ đánh giá. Kiểm thử local, kiểm tra web và benchmark được trình bày riêng để giữ đúng phạm vi kết luận. Kết quả đã có không thay cho yêu cầu vận hành thực tế nếu ứng dụng được dùng thương mại.

## 7.2 Hướng phát triển

Ưu tiên tiếp theo gồm backup định kỳ có cảnh báo và bản lưu mã hóa ngoài máy; kiểm thử staging gần cấu hình production; chuẩn hóa tiền/timestamp và quan hệ dữ liệu; tăng cường bảo vệ phiên/XSS, logging và giám sát. Tùy nhu cầu có thể bổ sung tích hợp thanh toán, vận chuyển và đối soát. Với AI, cần quản lý phiên bản tri thức, bộ câu hỏi đánh giá có nhãn và đo riêng chất lượng/độ trễ theo provider thật. Các mục này là hướng phát triển, chưa được ghi là chức năng đã hoàn thành.

# Tài liệu tham khảo

Ngày truy cập các tài liệu trực tuyến: 04/12/2026. Nội dung mô tả cài đặt cụ thể được đối chiếu với mã nguồn phiên bản `0e61fb2` và bản sửa ảnh `3f00613`; tài liệu này được quản lý trên nhánh `Dacsan`.

[1] Render, Web Services: https://render.com/docs/web-services.

[2] Supabase, Connect to your database: https://supabase.com/docs/guides/database/connecting-to-postgres.

[3] Supabase, Storage: https://supabase.com/docs/guides/storage.

[4] Groq, OpenAI Compatibility: https://console.groq.com/docs/openai.

[5] Ollama, API Introduction: https://docs.ollama.com/api/introduction.

[6] PostgreSQL 17, SELECT và locking clauses: https://www.postgresql.org/docs/17/sql-select.html.

[7] Supabase, Database Backups: https://supabase.com/docs/guides/platform/backups.

[8] Express, Routing: https://expressjs.com/en/guide/routing/.

[9] Node.js, About Node.js: https://nodejs.org/en/about.

[10] Mã nguồn đồ án: https://github.com/vxlw185/DacSan/tree/Dacsan; schema, test và benchmark nằm trong repo, không bao gồm secret hoặc backup người dùng.

# Phụ lục Hướng dẫn sử dụng tài liệu

## A Truy cập demo và mã nguồn

Website: https://dacsan.onrender.com. Mã nguồn: https://github.com/vxlw185/DacSan/tree/Dacsan. Nếu QR không quét được, gõ URL trực tiếp.

![Mã QR mở website demo chính](hinh-anh/qr-demo.png)

Trang quản trị tại `/admin.html`, đăng nhập tại `/login.html`. Không đính kèm mật khẩu quản trị trong bản báo cáo công khai. Tài khoản demo cần cấp riêng khi bảo vệ, hạn chế quyền phù hợp và không dùng tài khoản chứa dữ liệu cá nhân.

## B Các tài liệu đi kèm

- `KICH_BAN_DEMO.md`: kịch bản 10–12 phút, các bước trình bày và cách xử lý lỗi dịch vụ.
- `PHU_LUC_CSDL.md`: từ điển cột và ràng buộc lấy từ schema PostgreSQL.
- `MINH_CHUNG_KIEM_THU.md`: nguồn bằng chứng, môi trường, ngày và giới hạn diễn giải.
- Thư mục `so-do/`: nguồn Mermaid cho kiến trúc, use case, ERD, trạng thái và luồng đơn/chat.
- `README.md` trong thư mục báo cáo: cách chỉnh sửa, tạo Word/PDF và phần thông tin hành chính để người nộp tự thêm.

## C Nhóm API tiêu biểu

| API | Quyền | Mục đích |
| --- | --- | --- |
| `GET /api/health`, `GET /api/products` | Công khai | Health và danh mục. |
| `POST /api/auth/register`, `/api/auth/login` | Công khai theo kiểm tra đầu vào | Đăng ký và tạo phiên. |
| `GET /api/auth/me` | Có phiên hợp lệ | Thông tin tài khoản hiện tại. |
| `POST /api/orders` | Khách vãng lai hoặc có phiên | Tạo đơn theo dữ liệu server. |
| `GET /api/me/orders` | Khách đăng nhập | Đơn được đặt trong phiên đã xác thực. |
| `GET /api/admin/orders/:id` | Nhân viên/quản lý | Chi tiết và lịch sử đơn. |
| `PATCH /api/admin/orders/:id/status` | Nhân viên/quản lý | Chuyển trạng thái hợp lệ. |
| `POST /api/admin/upload-image` | Nhân viên/quản lý | Upload ảnh sau xác thực. |
| `POST /api/admin/inventory/receive`, `/audit` | Nhân viên/quản lý | Nhập kho và kiểm kê. |
| `/api/admin/staff` | Quản lý | Quản lý nhân sự. |
| `POST /api/chat`, `/api/chat-stream` | Theo phiên/ngữ cảnh tương ứng | Chat JSON/stream có giới hạn tác vụ. |
| `/api/chat/conversations` | Khách đăng nhập | Quản lý hội thoại thuộc tài khoản. |
| `GET /api/admin/chatbot/metrics` | Nhân viên/quản lý | Số đo chatbot; không công khai engine theo giả định. |

## D Phương án chạy dự phòng riêng

Dùng Node 24.x và `npm --prefix backend ci`. Cấu hình DB/ảnh riêng, bảo đảm không kế thừa `DATABASE_URL` hoặc key production. Chạy backend từ cùng origin để frontend gọi đúng API. SQLite local là môi trường phát triển, không phải bản sao mặc định của dữ liệu Supabase đang chạy. Hướng dẫn chi tiết nằm ở README gốc và các tài liệu triển khai; phương án này không thay bản demo web chính.
