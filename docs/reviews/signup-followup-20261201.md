# Đăng ký và cập nhật bản đã lưu — 01/12/2026

Ảnh phản hồi của chủ dự án có giao diện cũ (chưa có avatar/nút hiện mật khẩu) và thông báo Có bản mới. Hộp tài khoản dạng modal khiến nút tải lại phía sau không thao tác được. Ảnh đồng thời báo đăng ký thất bại; không đủ bằng chứng kết luận nguyên nhân HTTP của lần thất bại đó. Không coi cache là lời giải thích cho mọi lỗi đăng ký.

Kiểm tra lại trên Production bằng signup thật: tạo alias dùng hộp thư chủ đã được phép gửi, HTTP 200, giao diện chuyển sang hướng dẫn xác minh. Mở token được cấp từ signup trên trình duyệt trống, xác nhận thành công và đóng modal; đăng nhập/đăng xuất trên WebKit mobile đạt. Không truy cập inbox, không khẳng định người nhận đã đọc thư; user thử đã xóa. Chi tiết: [signup-real-flow-20261201.json](staging/signup-real-flow-20261201.json).

Bản sửa bổ sung nút cập nhật bên trong modal; chờ service worker kích hoạt bản mới rồi tải lại, chặn bấm lặp và cho retry khi kích hoạt thất bại. Không lưu mật khẩu vào bộ nhớ để phục hồi khi cập nhật. Giữ chặn cập nhật khi có thay đổi dữ liệu chưa lưu. Phiên bản cũ cần đóng modal rồi bấm Tải lại một lần để nhận mã mới.

Thông báo lỗi đăng ký phân biệt mật khẩu yếu, email không hợp lệ/đã có tài khoản, đăng ký tạm đóng, giới hạn email, mất mạng và lỗi dịch vụ. Thất bại giữ form để thử lại; chỉ chuyển màn kết quả khi server chấp nhận. Không đổi SMTP, giảm bảo vệ xác minh email hay xóa dữ liệu người dùng.

Kiểm tra bản sửa: build Production và ESLint đạt; 20 kiểm thử Angular, 16 kiểm thử tài khoản/khách trên Chromium/WebKit, 1 PWA offline và 1 PWA cập nhật trong modal đều đạt. Kiểm thử cập nhật xác nhận nút có thể thao tác trong dialog và mật khẩu không được giữ sau reload.
