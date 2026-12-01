# Phát hành trên URL cũ với tài khoản công khai

Cập nhật 01/12/2026 theo yêu cầu mới: đồng bộ mã hiện có với bản trước trên GitHub/Vercel; người ngoài xem và thao tác điều hướng giao diện không cần đăng nhập Vercel, còn nhập hoặc sửa dữ liệu phải đăng nhập/đăng ký. Đây là thay đổi ưu tiên từ bản riêng sang chuẩn bị bản công khai; không tiếp tục yêu cầu người dùng thực hiện ca iPhone đang bị Vercel chặn.

## Đối chiếu đã thực hiện

- GitHub `Minhnt09/SideKick`, nhánh `main`, hiện ở `dfb178646c921c372ff845e8bdb1d2f101c82ddb` (v0.2.0). Source local v0.2.3/tài khoản là hậu duệ; không có commit remote mới cần xử lý xung đột. Mốc tài khoản đã kiểm thử ở `6619e3690d26bf7ae6bae3033cb65edcfe567594`.
- Vercel project `sidekick` nối đúng GitHub và nhánh Production `main`; deployment cũ `dpl_9brqZgqTDkD4iRmtoTNQ8iSQEFX9` vẫn đang chạy mã `dfb1786`.
- `https://sidekick-vn.vercel.app` trả HTTP 200 từ phiên không cookie, không chuyển về Vercel login. Lớp Vercel login thuộc URL Preview. Không cần tắt bảo vệ toàn project để URL chính dùng được công khai.
- Production hiện chưa có cấu hình tài khoản; `/account-config.json` trả HTML SPA của bản cũ. Push checkout hiện tại nguyên trạng sẽ vẫn tắt tài khoản (`enabled=false`), không đáp ứng yêu cầu đăng nhập/đăng ký.
- Quyền Supabase hiện thấy `sidekick-staging` và `fc-chep-chep`. Chưa có backend Production được người dùng chỉ định. Không tự chọn project khác hoặc âm thầm dùng staging cho người thật.

## Phần đã chuẩn bị

`scripts/prepare-production.mjs` tạo package tách riêng với backend/ref/publishable key được chỉ định, `environment=production`, `registration=public`, Google tắt, CSP đúng origin và migration checksum. Script không ghi database, không bật signup server, không deploy và không đổi config ở checkout. Nó từ chối thiếu đích, khóa secret, alias khác hoặc dùng staging khi chưa có quyết định chuyển môi trường. Nếu chủ dự án chọn chuyển staging thành Production, phải cập nhật baseline/guard và các script fixture trước khi dùng để tránh test phá dữ liệu thật.

Sau khi chọn backend và có SMTP, dùng:

```sh
# Giá trị do dịch vụ cung cấp; chỉ publishable key, không phải service-role/secret key.
SIDEKICK_PRODUCTION_PROJECT_REF=YOUR_PRODUCTION_REF \
SIDEKICK_PRODUCTION_PUBLISHABLE_KEY=sb_publishable_YOUR_PUBLIC_KEY \
SIDEKICK_REGISTRATION=public \
node scripts/prepare-production.mjs
```

Không dùng package fixture của test để deploy. Migration/dry-run/Auth redirect và SMTP phải được kiểm trên đúng backend đã chọn trước khi tạo artifact phát hành cuối. Signup frontend và signup Supabase phải khớp, cùng nghiệm thu email xác minh/recovery. Không tắt xác minh email để né việc chưa có SMTP.

## Đầu vào còn thiếu

1. Chọn tạo Supabase Production riêng (chỉ miễn phí, dừng nếu có phí), hoặc xác nhận chuyển `sidekick-staging` thành Production và dừng mọi fixture/cleanup tự động trên nó.
2. SMTP/sender và hộp thư thử được phép nhận email. Đặt secret trực tiếp trong Supabase. Chưa có kết nối SMTP khả dụng trong phiên; tìm plugin không cung cấp dịch vụ gửi Auth phù hợp. Không gửi email đến địa chỉ suy đoán.

Supabase mặc định chỉ gửi email Auth đến thành viên trong team dự án, vì vậy không đủ cho người ngoài tự đăng ký. [Tài liệu SMTP Supabase](https://supabase.com/docs/guides/auth/auth-smtp). Tạo dự án mới có thể chịu hạn mức/gói dịch vụ; không tự tạo tài nguyên trả phí khi chưa được cho phép. [Billing Supabase](https://supabase.com/docs/guides/platform/billing-faq).

Dữ liệu cũ trên trình duyệt vẫn được giữ. Nhập JSON cá nhân vào tài khoản là thao tác riêng, không tự đưa dữ liệu cũ vào tài khoản của người đang đăng nhập. Chưa ghi Production hoặc bật signup chỉ để làm giao diện nút Đăng ký xuất hiện.
