# Nghiệm thu Preview và trạng thái bản dùng riêng · 01/12/2026

Ưu tiên mới của chủ dự án: chốt dùng riêng qua email, thử iPhone thật, giữ Production hiện tại. Google OAuth để sau; restore hosted và cảnh báo thực nhận thuộc mốc sau. Báo cáo này không phải xác nhận phát hành Production.

## Phiên bản và môi trường

- Preview: **https://sidekick-7e4zl24k9-minh-nt.vercel.app**; deployment `dpl_HuZmEPnvZTYvuqh3AmLoqSd3v4Kf`; Vercel `sidekick`, project `prj_0jMgpFrjw3WuJYoyNG6CNQoFRR8X`, team `minh-nt`.
- Supabase: `sidekick-staging`, ref `fcnosvzmzwtqlufpbelr`; migration 001/002/003; signup server đóng; Google provider tắt. Auth redirect và CSP được kiểm lại sau deploy.
- Source SHA-256: `c375ee93b932e62452859616102d4c00aae606a1ae06652ab790d8d26ce9a007`. [Manifest](guest-source-manifest.json).
- Gói dựng lại: [`tmp/releases/guest-preview-c375ee93b932e624.tar.gz`](../../../tmp/releases/guest-preview-c375ee93b932e624.tar.gz); archive SHA-256 `4de0fa95a96b05dc05ac466415bcbaa3073e1adf6389b816968fabc971c780d3`. Giải nén, `cd app`, `npm ci`, `npm run build`. Ba migration SQL ở `supabase/migrations` bên cạnh app trong archive. Config của gói này là staging; không dùng nguyên gói cho Production.
- Git base: `daa1af41bac7173fa51f12c97ea383ec2d4f3f6c` trên `main`; giữ các thay đổi workspace trước lượt và thay đổi mới, không push hoặc đổi branch/index. Source digest bao gồm cả phần tài khoản đã có trước lượt. Mốc Git cục bộ `release/20261201-email-preview` lưu toàn bộ source và bằng chứng hiện có; hash commit ở [bản ghi snapshot](guest-git-snapshot.json).

## Hành vi đã kiểm

Khách vào thẳng Lịch, Chưa xếp lịch, Chi tiêu và Note với trạng thái trống, chọn ngày và Sáng/Tối. Menu ☰ có nhãn “Menu” trên desktop/mobile; chủ động mở Đăng nhập hoặc Đăng ký đúng chế độ. Đăng ký chỉ hiện khi cấu hình public, còn hosted staging tiếp tục private.

Ô lịch, thêm việc/chi/Note, Nhập nhanh, thêm nhanh việc chưa lịch và bắt đầu nhập backup đều yêu cầu tài khoản trước nhận nội dung. Hủy đóng hộp và trả focus; thành công chỉ tiếp tục thao tác sau scope đã sẵn sàng. Ô lịch giữ ngày/giờ; backup cho chọn file sau đăng nhập. Khi đăng xuất/đổi tài khoản, DB, draft, quick result, undo và queue không đi sang UI khách/B. Ca đọc backup bị trì hoãn ở A rồi đổi B đã chứng minh kết quả A bị bỏ.

Email đã diễn tập xác minh/resend/recovery, lời mời, đăng nhập từ phiên mới và xóa sau xác nhận lại trên Supabase local/Mailpit. Chưa gửi email thật qua SMTP hosted. Google được chuẩn bị sau cờ cấu hình, callback root/PKCE/metadata phiên và AMR server đã test bằng mô phỏng/fixture; không ghi đạt Google thật, liên kết cùng email hoặc xóa Google thật. Theo phản hồi chủ dự án, giữ Google tắt và hoãn nghiệm thu provider.

## Kết quả

| Kiểm tra | Kết quả và phạm vi |
| --- | --- |
| Lint | Đạt; `tmp/playwright/guest-lint-final.log` |
| Core | 127/127; IndexedDB/queue/CAS/backup |
| Angular | 11/11 sau thay đổi callback/router; `guest-angular-final.log` |
| Build | Production build đạt; initial 494,45 kB, dưới 500 kB |
| Database/API local | 15/15, gồm RLS A/B, atomicity, retry receipt, giới hạn email/ghi, xóa và OAuth AMR fixture |
| Staging tools | 12/12, gồm target guard, chống gửi lặp, lỗi HTTP và thông báo phục hồi bằng fixture |
| Accounts đầy đủ | 28/28 ở đợt nền; sau sửa chạy lại 10/10 ca khách/focus/scope/backup muộn và 2/2 ca OAuth browse/cancel mới trên Chromium/WebKit |
| E2E local | 116/116; chạy lại 27 ca app/backup/quick/PWA sau Router và 10 ca quick sau scope reset |
| Account PWA local | 1/1 sau mã cuối; offline thật, reload, reconnect và máy trống |
| Hosted RLS | 8/8 trên ref staging với ledger 001/002/003 |
| Hosted Preview cuối | **passed**; [report theo engine](guest-preview-acceptance.json), `tmp/playwright/guest-preview-acceptance.log` |
| Backup | Hosted staging → database local riêng đạt, fixture đã dọn và target local đã drop; chưa phải hosted→hosted/PITR |
| iPhone thật | Chờ chủ dự án; không suy từ WebKit/viewport mô phỏng |

Mỗi suite hosted dùng dữ liệu giả và dọn đúng user fixture. Tài khoản iPhone là fixture riêng được giữ để chờ chủ dự án, có đủ baseline 1 việc có lịch, 1 chưa lịch, 1 khoản chi, 1 Note. Credential chỉ ở file riêng tư `tmp/iphone-pwa/THONG-TIN-DANG-NHAP.md` (0600, thư mục 0700). [Chuẩn bị iPhone](iphone-pwa-preparation.json), [quan sát server](iphone-server-observation.json).

## Lỗi đã xử lý và giới hạn bằng chứng

- Đóng hộp từ menu: đóng dialog native trước khi trả focus vì nút menu con đã bị gỡ khỏi DOM. Test cuối kiểm focus trên hai engine.
- Backup khách: chỉ hiện nút yêu cầu tài khoản; file input và xuất JSON thuộc scope đã mở. Kết quả đọc file muộn bị bỏ khi đổi scope.
- OAuth: initial Angular navigation có thể đưa query trở lại sau `history.replaceState`; nay dọn qua Router. Callback root dùng metadata phiên để giữ màn/ngày, hủy chỉ khôi phục điều hướng, không mở form. Ca provider là mô phỏng.
- Vercel feedback toolbar làm index lệch manifest; deploy truyền cả runtime/build env bằng 0, preflight kiểm hash thật. Không bỏ toolbar riêng trong request test để coi PWA người dùng đã đạt. [Hướng dẫn Vercel](https://vercel.com/docs/vercel-toolbar/managing-toolbar).
- WebKit cache readiness: dùng URL tuyệt đối, trả chưa sẵn sàng khi Cache API lỗi tạm và tiếp tục chờ đủ toàn bộ shell; vẫn phải vượt ca offline/reopen thật trong browser.
- Test hosted guest ban đầu dùng nhãn “Tên” cho khoản chi; đã sửa sang “Nội dung”. Các đợt fail trung gian nằm trong log riêng, không dùng để đánh dấu đạt.
- Một restore thử bị ngắt do local stack khởi động lại; chạy lại sau khi local sẵn sàng đã đạt. CLI cache PostgREST hosted chưa có trên registry; local dùng image v16.6 đã có, không thay dịch vụ hosted.

## Ba mốc và bước chờ

| Mốc | Trạng thái |
| --- | --- |
| 1. Dùng riêng | Chuẩn bị kỹ thuật/Preview và gói dựng lại; chờ iPhone thật, ref Supabase production riêng, email chủ, SMTP/hộp thư thử. Sau đó mới hoàn thiện gói duyệt ghi Production lần đầu. Dữ liệu thật chưa được nhập |
| 2. Mời thử | Đã có diễn tập local và matrix phản hồi/lời mời trong tài liệu 08; chưa SMTP thật, danh sách người nhận được duyệt hoặc phản hồi nhóm. Hoãn sau mốc riêng |
| 3. Công khai | Có nền test local, backup hosted→local và công cụ giám sát/chống lặp; chưa restore hosted riêng, lịch/đích cảnh báo thực nhận hoặc duyệt signup. Hoãn theo ưu tiên chủ dự án |

Production giữ **https://sidekick-vn.vercel.app**, baseline `dpl_9brqZgqTDkD4iRmtoTNQ8iSQEFX9`. [Đối chiếu Production](guest-production-unchanged.json). Không ghi Production, nhập dữ liệu thật, gửi email/lời mời thật, tạo tài nguyên trả phí hoặc mở signup công khai trong lượt này.

Bước tiếp theo: chủ dự án thử iPhone theo [tài liệu 08](../../08-nghiem-thu-thiet-bi-va-phat-hanh.md), rồi cung cấp ref production/email chủ/SMTP khi có. Codex sẽ đọc target và ledger trước, chuẩn bị dry-run/cấu hình/backup/rollback cụ thể để duyệt; chưa xin duyệt một gói Production thiếu target. Các phần còn lại phụ thuộc đầu vào hoặc thiết bị của chủ dự án.

[Đối chiếu kiểm thử và cấu hình cuối](guest-validation.json). Đã thu hồi năm grant Preview tạm, xóa cookie/khóa quản trị tạm, giữ bảo vệ Vercel và giữ đúng một fixture iPhone; [bằng chứng dọn quyền](guest-access-cleanup.json).


## Quyết định tiếp theo của chủ dự án

Chủ dự án hoãn ca iPhone vì Preview yêu cầu đăng nhập Vercel và yêu cầu tiếp tục chốt phần độc lập. Không nhắc lại yêu cầu thử thiết bị ở bước này. Xem [gói chuẩn bị phát hành riêng](private-release-packet.md): source đã chốt, Production giữ nguyên, còn chờ ref production/email chủ/SMTP để làm dry-run và gói duyệt trên target thật. iPhone vẫn chưa được nghiệm thu.
