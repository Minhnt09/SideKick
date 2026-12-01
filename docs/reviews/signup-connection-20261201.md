# Đăng ký: kết nối API và kiểm tra đầu vào — 01/12/2026

Ảnh mới đã có giao diện đăng ký dùng ngay nhưng vẫn hiện lỗi dịch vụ. Truy vấn Auth không có lỗi 5xx tương ứng; email chính chưa tồn tại trong auth.users. Chưa xác định được HTTP gốc từ chính trình duyệt chủ dự án vì không có browser kết nối để kiểm tra. Không kết luận người dùng nhập sai mật khẩu hoặc cache là nguyên nhân duy nhất.

Đã sửa hai điểm:

- Production dùng custom fetch của Supabase qua `/api/supabase` trên cùng origin SideKick, Vercel chuyển tiếp đến đúng project hiện có. Tránh phụ thuộc vào kết nối trực tiếp của trình duyệt tới tên miền Supabase. Giữ nguyên Supabase URL logic, storage key, token và RLS; không dùng service-role key trong proxy, không retry kép các mutation. Response API có private/no-store và tắt cache CDN. Công cụ packaging tạo rewrite đúng backend Production, bỏ rewrite ở staging.
- Form kiểm tra email và mật khẩu ít nhất 8 ký tự trước khi gọi server; ghi rõ yêu cầu, giữ dữ liệu nhập và xóa thông báo cũ khi chỉnh sửa. Lỗi 5xx hiển thị mã HTTP, không mặc định quy lỗi cho SMTP khi signup đã bỏ xác minh.

Kiểm tra local: build và lint; 22 kiểm thử Angular; 17 kiểm thử công cụ; 20 kiểm thử tài khoản/guest, gồm 4 signup thật qua proxy giả lập trong khi chặn đường trực tiếp tới local API, resume form, Note sync, email trùng và đăng nhập browser trống. Kiểm tra đầu vào thêm 2 trường hợp Chromium/WebKit. Không tạo tài khoản chủ hay thay mật khẩu chủ để tái hiện.

Kiểm tra Production qua rewrite thật ghi ở `staging/signup-proxy-live.json`. Mọi tài khoản dùng cho kiểm tra đều là alias riêng, được dọn đúng ID. Việc kiểm thử từ máy chạy tác vụ chưa chứng minh đã sửa được kết nối ở trình duyệt riêng của chủ dự án.
