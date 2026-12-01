# Đăng ký và dùng ngay — 01/12/2026

Theo yêu cầu chủ dự án, Production chuyển sang đăng ký email/mật khẩu không chờ xác minh. Máy chủ tự xác nhận email và trả phiên đăng nhập; đây không phải bằng chứng người dùng sở hữu hộp thư. Giữ mật khẩu ít nhất 8 ký tự và các giới hạn đăng ký hiện có. Quên mật khẩu tiếp tục gửi email bằng SMTP đã cấu hình.

Frontend `emailConfirmationRequired=false`: ẩn nút gửi lại xác minh trong luồng đăng ký thông thường, giải thích cần nhập đúng email để khôi phục mật khẩu. Thành công đóng modal, hiện “Tạo tài khoản thành công. Bạn đã đăng nhập.”, cập nhật avatar và tiếp tục ý định thêm dữ liệu. Không báo đạt nếu server không trả phiên. Luồng xác minh cũ vẫn được giữ để hỗ trợ môi trường cần xác minh và tài khoản cũ còn chờ; lúc thay cấu hình Production có 0 tài khoản đang chờ, không sửa hàng loạt user cũ.

Môi trường local có chế độ `node scripts/local-auth-mode.mjs instant`; dùng riêng cho kiểm thử có signup và không yêu cầu email. Sau nghiệm thu trả local về private. Các bài mail/confirmation cũ cần chế độ public, không chạy chung với instant. Công cụ chuẩn bị Production mặc định phù hợp chế độ mới, có thể đổi bằng `SIDEKICK_EMAIL_CONFIRMATION_REQUIRED=1`; công cụ cấu hình chung giữ mặc định yêu cầu xác minh cho các môi trường khác.

Kiểm tra: build và ESLint; 22 kiểm thử Angular; 17 kiểm thử công cụ; 20 kiểm thử tài khoản/khách, trong đó 4 trường hợp signup thật không xác minh trên Chromium/WebKit tại rộng 1280/390, đồng bộ Note, email trùng, đăng xuất và đăng nhập ở browser trống. Bằng chứng thay Auth ở [instant-signup-auth.json](staging/instant-signup-auth.json); kiểm tra sau triển khai ghi ở `staging/instant-signup-live.json`.

URL vẫn là `https://sidekick-vn.vercel.app`; Supabase production giữ nguyên project, SMTP và dữ liệu. Không đánh dấu các mốc iPhone vật lý, restore hosted hoặc cảnh báo thực nhận chỉ từ thay đổi signup.
