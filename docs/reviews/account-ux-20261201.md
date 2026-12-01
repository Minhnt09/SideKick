# Hoàn thiện giao diện tài khoản — 01/12/2026

Áp dụng trên dự án SideKick hiện có, URL `https://sidekick-vn.vercel.app`.

- Đăng nhập thành công đóng hộp thoại và hiện thông báo có thể đóng. Thông báo tồn tại qua chuyển bộ dữ liệu; thao tác thêm dữ liệu trước đó được tiếp tục.
- Đăng ký chờ xác minh chuyển sang màn hình kết quả: địa chỉ nhận, hướng dẫn mở email/Spam, gửi lại sau 60 giây và quay về đăng nhập. Chưa xác minh không được báo đã đăng nhập.
- Nút ☰ có biểu tượng khách hoặc chữ viết tắt tài khoản. Menu cho biết email đang dùng; thông tin tài khoản chi tiết chỉ mở khi yêu cầu. Đóng menu bằng Esc hoặc bấm ngoài.
- Có hiện/ẩn mật khẩu, trạng thái đang xử lý, xóa mật khẩu khi chuyển chế độ và hướng dẫn khi bị giới hạn gửi email.

Kiểm tra: build Production, ESLint, 13 kiểm thử Angular, 127 core, 17 công cụ vận hành, 9 giao diện/theme; 36 kiểm thử tài khoản trên Chromium/WebKit, gồm màn hình rộng 1280/390; PWA ghi offline, tải lại và kết nối lại. Kiểm thử email thật chỉ chạy Supabase local/Mailpit. Không thay cấu hình Auth/SMTP hoặc gửi thêm email Production cho thay đổi giao diện này.

Bằng chứng trên URL chính ghi riêng ở `staging/account-ux-live.json`: đăng nhập/đăng xuất thật bằng fixture iPhone đã có, chỉ đọc dữ liệu; kết quả đăng ký giả lập phản hồi để kiểm tra giao diện, không ghi nhận là nghiệm thu gửi thư mới. Ảnh trong thư mục tạm; chưa khẳng định kiểm thử iPhone vật lý.

Đề xuất tiếp: nghiệm thu iPhone thật khi thuận tiện; sau đó chốt sao lưu/khôi phục hosted và cảnh báo lỗi đồng bộ theo mốc vận hành còn lại. Không tự tạo thêm dự án staging hoặc thay URL.
