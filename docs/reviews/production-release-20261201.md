# Triển khai SideKick trên URL chính · 01/12/2026

> **Trạng thái cuối:** website, đăng nhập và đăng ký công khai đều hoạt động tại https://sidekick-vn.vercel.app. Source `c954c65b66533443076bec3c60ef6fe6d4a194e9`, deployment `dpl_A9fHHoLvkfCHtjnNto7KAfwBPLQc`. Gmail SMTP đã kiểm gửi, xác minh và recovery đã qua callback browser tự động. [Report cuối](staging/public-release-final.json). Những đoạn signup đóng bên dưới giữ lịch sử giai đoạn triển khai trước SMTP.

Website tài khoản đã được đưa lên **https://sidekick-vn.vercel.app** trên project Vercel cũ `sidekick`, không tạo website hoặc database thứ hai. Bản triển khai này hỗ trợ khách xem giao diện và đăng nhập email để lưu/đồng bộ; **tự đăng ký mới và recovery email chưa nghiệm thu/mở vì chưa có SMTP**.

## Quyền và phạm vi đã thực hiện

Chủ dự án đã đồng ý chuyển `sidekick-staging` thành backend chính và yêu cầu triển khai. Đã giữ ref `fcnosvzmzwtqlufpbelr`, đổi tên thành `sidekick-production`, giữ nguyên dữ liệu, không tạo tài nguyên hoặc nâng cấp trả phí, không đụng project `fc-chep-chep`. Google tiếp tục tắt. Signup server đóng khớp frontend `registration=private`.

Source đã tích hợp fast-forward vào `Minhnt09/SideKick` nhánh `main`, commit `66b27f04e44dacd133ecc842e40716dbb513950e`; [PR #1](https://github.com/Minhnt09/SideKick/pull/1) đã merged. Branch/index local và các thay đổi workspace được giữ. Vercel tự build Production từ main. Lượt CLI deploy song song đã hủy, không dùng làm bằng chứng; deployment Git là bản được nghiệm thu.

## Backend và sao lưu

- Database không bị reset/recreate. Migration ledger 001/002/003 đã đủ; dry-run không có migration cần áp dụng.
- Trước đổi cấu hình đã dump schema và data của Auth/public/private/extensions vào `tmp/production-baseline/`, quyền thư mục 0700, file 0600; không đưa credential hoặc dump vào Git. Hash và baseline số lượng ở [bằng chứng chuyển backend](staging/production-promotion.json). Đây là backup logical tại máy làm việc, không phải PITR hoặc backup hosted định kỳ.
- Baseline trước chuyển: 1 user fixture đang giữ, 2 tasks (1 có lịch/1 chưa lịch), 1 expense và 1 Note. User iPhone mẫu được giữ; không nhập dữ liệu cá nhân.
- Auth Site URL và redirect allowlist về `https://sidekick-vn.vercel.app/`. CSP frontend chỉ thêm đúng Supabase origin.
- `supabase/environment-roles.json` ghi production. Hosted RLS fixture, restore rehearsal, Preview fixture và chuẩn bị iPhone tạo user đều chặn trước khi có ghi remote. Không tiếp tục chạy các bộ staging trên backend người dùng thật.

## Nghiệm thu

[Smoke Production](staging/production-smoke.json) chạy Chromium desktop và WebKit mobile trên URL chính, không cookie Vercel: mở giao diện khách; bấm thêm Note mở login; hủy trả focus; đăng nhập tiếp tục đúng form; lưu và đồng bộ; nhập JSON v1 đủ bốn nhóm; trình duyệt trống đăng nhập và xuất đủ dữ liệu; đăng xuất/đổi A-B không lẫn dữ liệu. 4 user smoke đã được dọn đúng ID. Không dùng các user đang giữ từ trước để cleanup.

[PWA Production](staging/production-pwa-smoke.json) ghi mức kiểm chứng riêng: browser automation, không phải thiết bị iPhone thật. Kiểm tra hash HTML/service worker và shell prefetched, lưu khi mạng offline, reload/đóng-mở offline và reconnect gửi đúng một lần.

Local: lint/build đạt; 17 test release tooling/role guard đạt; 27 ca app/backup/quick/PWA đạt sau cấu hình production. Các bộ core/Angular/API/hosted trước đó được dùng lại cho mã app không đổi. Các test browser local dùng config local-only riêng để không vô tình ghi lên Production.

## Dữ liệu cũ và đăng nhập

Database `lich-ai` cũ trong trình duyệt vẫn giữ nguyên. Không tự nhập nó vào một tài khoản bất kỳ khi đăng nhập. Việc chuyển JSON cá nhân cần chọn đúng tài khoản và xác nhận nhập riêng. Tài khoản thử hiện có giữ trong `tmp/iphone-pwa/THONG-TIN-DANG-NHAP.md` (0600), đã cập nhật URL chính. Đây là tài khoản giả, không phải tài khoản chủ để nhập dữ liệu riêng.

Không cần đăng nhập Vercel ở URL chính. Với thiết bị đang giữ PWA bản cũ, tải lại/cập nhật ứng dụng để nhận bundle mới; không xóa dữ liệu trình duyệt để cập nhật.

## Phần còn chờ

Cần chủ dự án chỉ định hộp thư gửi (địa chỉ/nhà cung cấp) và cấu hình SMTP trong [Supabase Authentication](https://supabase.com/dashboard/project/fcnosvzmzwtqlufpbelr/auth/templates). Secret đặt trực tiếp trong dịch vụ, không gửi vào chat hoặc Git. Sau khi có, nghiệm thu email xác minh/recovery ở hộp thư được phép rồi mở signup trên đúng Production và frontend. Không yêu cầu mua hoặc đổi domain website; URL chính vẫn giữ nguyên.

Mốc phát hành đầy đủ chưa đạt: tài khoản chủ/dữ liệu thật chưa chuyển, signup chưa mở, iPhone thật chưa nghiệm thu; mời thử/restore hosted/cảnh báo thực nhận thuộc phần sau. Báo cáo này xác nhận rollout website và login/sync, không xác nhận toàn bộ ba mốc.


## Dịch vụ email đã chọn

Theo yêu cầu chủ dự án tự quyết định, chọn Gmail SMTP của hộp thư đang quản lý Supabase cho giai đoạn đầu. Host `smtp.gmail.com`, cổng `587` STARTTLS, sender name SideKick; không cần tên miền riêng. Địa chỉ đầy đủ và hướng dẫn đặt App password trực tiếp trong dịch vụ nằm ở `tmp/smtp-gmail/CAU-HINH.md` (0600), không đưa credential vào Git. Chưa có App password nên chưa thay SMTP trên server hoặc mở signup. Google yêu cầu 2-Step Verification cho App password; nếu loại tài khoản không hỗ trợ App password thì cần chọn nhà cung cấp khác. [Hướng dẫn Google](https://support.google.com/accounts/answer/185833), [SMTP Gmail](https://developers.google.com/workspace/gmail/imap/imap-smtp).


## Kiểm tra SMTP sau khi chủ dự án lưu

Cấu hình Gmail đã có host `smtp.gmail.com`, port 587, user/sender khớp. Gửi email xác minh thử qua Supabase bị HTTP 500; log Auth xác nhận upstream Gmail SMTP **535 BadCredentials**. Không ghi đạt gửi/nhận email hoặc mở signup. Fixture email alias của hộp thư chủ được giữ riêng để retry sau khi chủ thay đúng App password, không tạo tài khoản chủ hoặc nhập dữ liệu thật. Secret không được đưa vào repo/chat. Mẫu confirmation/recovery/invite đã chuyển sang `.TokenHash` về URL chính để hỗ trợ mở link ở trình duyệt khác. [Bằng chứng lỗi SMTP](staging/smtp-authentication-failure.json).


## Mở đăng ký sau khi SMTP hoạt động

Cấu hình mật khẩu Gmail đã được chủ dự án sửa; resend email xác minh đã thành công và chủ dự án báo thấy thông báo. Xác minh user thử trên browser trống đã đạt bằng token được phát hành cho đúng fixture, lấy có scope từ backend, không truy cập hộp thư. Recovery gửi SMTP thật và callback đổi mật khẩu/chặn mật khẩu cũ/đăng nhập bằng mật khẩu mới đã đạt. Chưa có xác nhận người nhận đã đọc riêng thư recovery; ghi đúng giới hạn này.

Signup đã bật trên Supabase và vẫn yêu cầu xác minh email. Frontend chuyển sang `registration=public`, Google tắt, URL chính giữ nguyên. SMTP cooldown 60 giây và giới hạn gửi 30 email/giờ; không nâng cấp trả phí. Mã và bằng chứng deployment công khai được ghi trong report cuối sau smoke test.
