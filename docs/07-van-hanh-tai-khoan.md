# Vận hành tài khoản SideKick

## Môi trường và khóa

Bản mặc định vẫn là bản cục bộ (`public/account-config.json`: `enabled: false`). Không có database hoặc tài khoản production nào được sửa trong đợt triển khai này.

Dùng hai Supabase project độc lập cho staging và production. Preview Vercel chỉ trỏ staging. Không dùng cùng database rồi phân biệt bằng tên bảng. Lưu khóa quản trị trong secret của công cụ quản trị/CI; frontend chỉ nhận khóa `sb_publishable_…`. Không đưa service role hoặc mật khẩu Postgres vào Vercel frontend. Tất cả migration nằm trong `supabase/migrations/`.

Chuẩn bị một deployment tài khoản bằng:

```sh
SIDEKICK_ENVIRONMENT=staging \
SIDEKICK_SUPABASE_URL=https://PROJECT.supabase.co \
SIDEKICK_SUPABASE_PUBLISHABLE_KEY=sb_publishable_EXAMPLE \
SIDEKICK_REGISTRATION=private \
node scripts/configure-accounts.mjs --hosting
npm run build
```

Chạy bước cấu hình **trước** khi Vercel đọc `vercel.json`; script ghi đúng origin vào CSP `connect-src`. Giá trị công khai không phải secret. Kiểm tra diff trước khi deploy; không dùng cấu hình staging cho production. Cấu hình `account-config.json` được lấy mới khi online, có bản dự phòng theo origin để tải lại offline. Service worker chỉ cache giao diện, không cache API Auth/database.

Khởi động local bằng Supabase CLI 3.4.0 và Docker:

```sh
npx supabase start -x studio,imgproxy,edge-runtime,logflare,vector,realtime,storage-api,supavisor
npx supabase migration up
npm run test:database
```

Không chạy `supabase db reset` lên dữ liệu cần giữ. Các test database chặn mọi URL khác `127.0.0.1`, tạo tài khoản fixture riêng và chỉ dọn các fixture đó. Bài phục hồi tạo database tạm riêng, không thay thế database nguồn.

## Chuyển mốc

1. **Dùng riêng:** tắt `Allow new users to sign up` trong Supabase Auth; bật email confirmation. Tạo chủ dự án từ công cụ quản trị. Không cung cấp secret cho app. Đăng nhập bằng trình duyệt mới, nhập fixture v1, xuất và đối chiếu cả bốn nhóm trước khi xin phép chuyển dữ liệu thật.
2. **Mời:** giữ signup tắt ở máy chủ; dùng Auth Admin `inviteUserByEmail` hoặc Dashboard. Cài template `supabase/templates/invite.html`, đặt Site URL và redirect allowlist chính xác. Lời mời cần sự chấp thuận trước khi gửi thật. UI `registration: invite` không tự bảo vệ API signup; cấu hình Supabase mới là ranh giới quyền.
3. **Công khai:** sau khi nghiệm thu bản mời trên thiết bị thật, cấu hình SMTP, domain gửi, giới hạn tần suất và sao lưu. Thử nhận email ở địa chỉ ngoài nhóm. Chỉ sau khi được xác nhận mới bật signup Supabase và `registration: public` ở deployment production. Không bật chỉ vì test local đã đạt.

Template xác minh, recovery và invite dùng `token_hash` với nút xác nhận trong app; có thể mở từ trình duyệt khác, không phụ thuộc PKCE verifier ở máy yêu cầu email. Liên kết được xóa khỏi URL sau khi app đọc. Không bật theo dõi click trong SMTP provider. Template local có thể cài giống hệt trên hosted Supabase; thay Site URL theo môi trường.

Local có hai chế độ thử (không tác động hosted):

```sh
node scripts/local-auth-mode.mjs public
npx supabase stop
npx supabase start -x studio,imgproxy,edge-runtime,logflare,vector,realtime,storage-api,supavisor
npm run build
npm run test:accounts
npm run test:account-pwa
# Sau diễn tập, đóng signup lại:
node scripts/local-auth-mode.mjs private
npx supabase stop
npx supabase start -x studio,imgproxy,edge-runtime,logflare,vector,realtime,storage-api,supavisor
```

Sau khi đóng signup và khởi động lại, chạy `npm run verify:private` để xác nhận API Auth trực tiếp từ chối đăng ký. Các lệnh E2E dùng chung artifact production: build một lần trước khi chạy và không build lại khi server kiểm thử còn hoạt động.

Mailpit local (`127.0.0.1:54324`) giữ email thử, không gửi ra Internet. Chế độ public chỉ dành cho diễn tập. Local tăng giới hạn đăng nhập vì nhiều fixture cùng IP; production cần cấu hình giới hạn riêng. Giới hạn ghi là 120 lệnh/phút/tài khoản, tối đa 2.000 thay đổi và 10 MB/lệnh. Lệnh gửi lại cùng ID và nội dung không tính là lệnh mới. Giới hạn email do Auth áp dụng; cần kiểm chứng lại trên SMTP thật.

## Chuyển dữ liệu v1

Xuất JSON từ từng trình duyệt cũ, lưu bản mã hóa ngoài thiết bị và chỉ chuyển dữ liệu cá nhân khi được phép. Bản cục bộ `lich-ai` được giữ nguyên khi bật tài khoản. Màn Sao lưu của tài khoản kiểm tra Zod, hiện bốn số lượng, bỏ qua nội dung giống nhau và yêu cầu chọn từng ID trùng khác nội dung. Không có thay thế âm thầm toàn bộ dữ liệu tài khoản. Bản nhập giữ ID và được đưa vào hàng đợi nguyên tử; việc gửi lại dùng cùng ID lệnh. Nếu file có hơn 2.000 bản ghi thay đổi, chia thành nhiều file JSON v1 hợp lệ trước khi nhập.

Sau khi trạng thái là “Đã đồng bộ”, đăng nhập từ trình duyệt trống, đối chiếu ID, ngày, giờ, VND, nội dung và xuất JSON lại. Không dọn bản cũ trước khi đối chiếu xong. Xuất JSON trong app chụp bản trên thiết bị, gồm cả thay đổi đang chờ. Khi đang có xung đột, giao diện cho xem thêm bản máy chủ và giữ bản sửa cục bộ; chọn giải quyết áp dụng cho **toàn bộ nhóm chờ**, gồm các lệnh phụ thuộc. App xuất bản sao cục bộ trước lựa chọn.

## Sự cố đồng bộ và chế độ chỉ đọc

- Mỗi tài khoản có database `sidekick-account-USER_ID`, outbox, lịch sử Hoàn tác và bản nháp riêng. Đăng xuất đóng scope khỏi UI, giữ dữ liệu chờ để gửi khi đăng nhập lại. Không tự chuyển dữ liệu tài khoản cũ sang tài khoản mới.
- Khi mất mạng hoặc mất phản hồi, giữ outbox và thử lại khi online, mở app, sau 30 giây hoặc bấm thử lại. Receipt không bị dọn tự động để lần gửi lại muộn vẫn an toàn. Cần theo dõi dung lượng receipt trước khi thiết kế chính sách nén/lưu trữ mới.
- Khi phiên hết hạn, đăng nhập lại; không xóa outbox. Nếu hai máy cùng sửa, giữ hai bản; người dùng chọn máy chủ hoặc áp dụng bản cục bộ, bao gồm xác nhận tạo lại bản đã xóa.
- Để ngừng ghi trên máy chủ: quản trị chạy `update private.controls set read_only=true where id=true;`. API đọc/xuất tiếp tục hoạt động, lệnh chờ còn nguyên. Mở lại bằng `false`, bấm đồng bộ lại. Không cần sửa RLS hoặc cấp quyền ghi bảng cho frontend.
- Có thể chuẩn bị deployment giao diện với `SIDEKICK_READ_ONLY=1`, nhưng phải chặn ghi ở máy chủ trước; một cờ frontend không thay thế kiểm soát phía server.
- Theo dõi `private.technical_events`: chỉ có mã trạng thái, số lệnh chờ, thời điểm và ID tài khoản, không có email, nội dung hay token. Đọc bằng quyền quản trị. Ví dụ: `select code,count(*),max(pending) from private.technical_events where created_at>now()-interval '1 hour' group by code;`. Lỗi đăng nhập ở UI dùng thông báo chung; cần nối số liệu Auth của Supabase vào cảnh báo vận hành hosted sau khi có quyền. Chưa có đích cảnh báo hosted được cấu hình.

## Sao lưu, khôi phục và xóa

`npm run test:database` có diễn tập `pg_dump`/`pg_restore` vào database tạm: Auth, ba bảng, receipt, revision, policy RLS và kiểm tra hai danh tính SQL sau khôi phục. Không áp dụng việc phục hồi đè lên nguồn. Default ACL của các role quản trị Supabase được loại khỏi danh sách restore local vì role `postgres` không sở hữu chúng; quyền bảng và policy ứng dụng vẫn được phục hồi và kiểm tra. Đối với hosted phải dùng quy trình backup/PITR của project và diễn tập trên staging riêng trước khi phục hồi production.

Chính sách trước khi mở production: chủ dự án cần chốt lịch backup, RPO/RTO và thời hạn giữ bản sao thực tế theo gói Supabase. Hiện chưa có production project để kiểm chứng các giá trị này. UI vì vậy không hứa thời hạn xóa khỏi backup chưa được cấu hình. Sau khi chốt, công bố thời hạn rõ ràng trước khi mở đăng ký.

Xóa tài khoản yêu cầu nhập lại mật khẩu và xác nhận. RPC kiểm tra phương thức `password` gần đây trong AMR; refresh JWT đơn thuần không đủ. Xóa Auth user kéo theo ba bảng, receipts, versions và telemetry, rồi xóa bộ nhớ tài khoản trên trình duyệt hiện tại. JWT cũ không thể đọc snapshot hoặc ghi dù chưa hết hạn. Bộ nhớ offline trên thiết bị khác và các file đã tải về có vòng đời riêng; người dùng phải đăng xuất/dọn trên các thiết bị đó. Không thể thu hồi từ xa một bản sao đang offline.

## Phạm vi nghiệm thu bên ngoài

Supabase hosted staging hiện đã được liên kết và kiểm tra migration/API (xem cập nhật cuối tài liệu). Vercel Preview đã triển khai và có nghiệm thu UI ở cập nhật cuối tài liệu. Các phần còn lại cần môi trường phục hồi hosted riêng, SMTP/domain/hộp thư thử, xác nhận dữ liệu thật và thiết bị thật để nghiệm thu phát hành. Test Chromium/WebKit và mô phỏng cảm ứng không thay cho kiểm tra iOS/Android thật. Không đánh dấu mốc mời hoặc công khai hoàn thành chỉ từ kết quả local.

Tài liệu tham chiếu: [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [template email](https://supabase.com/docs/guides/auth/auth-email-templates), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

## Triển khai staging từ trạng thái hiện tại

**Lịch sử lượt chuẩn bị trước khi liên kết project:** đợt kiểm tra quyền ngày 30/11/2026 chưa có Supabase hosted token, phiên Vercel, liên kết project, SMTP/hộp thư thử hoặc browser dashboard được kết nối. Supabase/Vercel được tìm thấy trong danh mục kết nối nhưng chưa xác nhận cài/kết nối thành công. **Ở thời điểm lượt chuẩn bị đó chưa có kết quả hosted. Supabase migration/API và Vercel Preview UI đã được xác minh ở các lượt sau, ghi tại cuối tài liệu; email và backup hosted chưa được nghiệm thu.** Xem checklist hosted riêng ở [kế hoạch](06-ke-hoach-tai-khoan-va-database.md).

### Chuẩn bị gói triển khai riêng

Sau khi xác định target được phép sử dụng, cấp các biến công khai sau trong môi trường làm việc:

```sh
export SIDEKICK_STAGING_PROJECT_REF=YOUR_APPROVED_PROJECT_REF
export SIDEKICK_STAGING_SUPABASE_URL=https://YOUR_APPROVED_PROJECT_REF.supabase.co
export SIDEKICK_STAGING_APP_URL=https://YOUR_APPROVED_STAGING_DOMAIN
export SIDEKICK_STAGING_PUBLISHABLE_KEY=sb_publishable_EXAMPLE
# Nếu đã có project/app production, khai báo thêm để kiểm tra không trùng:
export SIDEKICK_PRODUCTION_PROJECT_REF=YOUR_PRODUCTION_PROJECT_REF
export SIDEKICK_PRODUCTION_APP_URL=https://YOUR_PRODUCTION_DOMAIN
npm run prepare:staging
```

Giá trị minh họa không phải target thật. Script chỉ chấp nhận ref 20 ký tự chữ thường/số và HTTPS origin sạch, kiểm tra ref khớp host, chặn hostname production hiện biết (`sidekick-theta-eight.vercel.app`) và các target production được khai báo. Tên môi trường hoặc tên project không đủ chứng minh cách ly: vẫn phải đọc metadata của cả Supabase và Vercel bằng quyền được cấp trước khi áp dụng thay đổi.

Gói ở `tmp/staging-release-*` là bản sao source hiện tại với config staging riêng, đăng ký private và CSP chỉ cho đúng origin Supabase. `staging-release.json` ghi target và SHA-256 của hai migration để đối chiếu khi áp dụng. Không chứa credential quản trị. `.env*` và `.vercel/` tại root được ignore khỏi Git. Không chỉnh account config/CSP ở checkout hiện dùng cho production để tạo staging.

Đăng nhập Vercel hoặc dùng kết nối đã được cấp quyền; liên kết **gói staging** với project Preview được xác nhận, kiểm tra org/project và target trước khi deploy. Deploy Preview theo [Vercel CLI](https://vercel.com/docs/cli/deploy); không dùng `--prod`, không gắn lại alias production và không tạo deployment tạm vô chủ để thay cho quyền truy cập. Nếu Preview có Deployment Protection, cấp lối truy cập kiểm thử được phép; không tắt bảo vệ để làm cho test qua.

### Migration và xác minh sau deploy

1. Đọc metadata project và cấu hình Auth hosted. Giữ signup tắt, cài các template email, Site URL và redirect allowlist theo domain staging thực tế. Chỉ dùng secret trong kết nối/secret store được cấp quyền.
2. Kiểm tra migration history, áp dụng 001 rồi 002 vào project staging được xác nhận. Không liên kết repo gốc với production; không chạy reset hoặc restore đè lên staging nguồn. Ghi migration ID, project ref và digest source vào bằng chứng.
3. Chạy SQL chỉ đọc `supabase/verification/staging.sql` để lấy ledger, RLS, quyền trực tiếp/anon, kiểu cột, hàm SECURITY DEFINER và trạng thái readonly. Đối chiếu kết quả; file SQL không tự đánh dấu đạt.
4. Deploy Preview từ package đã chuẩn bị, rồi chạy `npm run verify:staging` với cùng target. Công cụ không đăng nhập, tạo user hay sửa dữ liệu. Nó kiểm tra URL/config/CSP/Auth signup/anon/PWA; lỗi bảo vệ Vercel, target sai hoặc cấu hình local/production đều chặn. Không đưa token quản trị vào request frontend.
5. Sau preflight, tạo hoặc dùng hai tài khoản **thử** được phép. Chạy nghiệm thu UI/API trên đúng URL, kiểm tra bốn nhóm dữ liệu, gửi lại cùng command ID sau mất phản hồi, CAS và offline queue. Các suite local hiện có vẫn chặn remote; không bỏ chốt localhost để tái sử dụng thao tác xóa fixture từ xa. Ghi rõ Playwright desktop/WebKit, desktop thật và điện thoại thật thành các dòng khác nhau.

### Vận hành cần kiểm chứng với quyền hosted

- SMTP: đọc cấu hình hiện có trước khi sửa; dùng sender/domain và hộp thư thử được cho phép. Nhận reset hoặc xác minh thực tế và ghi mã/thời điểm kết quả, không lưu token/hash liên kết, mật khẩu SMTP hoặc nội dung hộp thư vào repo. Tham khảo [SMTP Supabase](https://supabase.com/docs/guides/auth/auth-smtp).
- Backup: đọc loại backup/PITR đang có và quyền restore của gói dịch vụ. Chọn nguồn backup chỉ có fixture; phục hồi sang project/branch thử riêng được cho phép, không đè lên staging nguồn. Đối chiếu Auth, ba bảng, ID/nội dung fixture, rev, receipts, RLS và khả năng đăng nhập từ trình duyệt trống. Ghi nguồn/target, thời điểm backup/restore và kết quả. Không dùng test local làm bằng chứng phục hồi hosted. Tham khảo [backup Supabase](https://supabase.com/docs/guides/platform/backups).
- Cảnh báo: cần đích thử được cấp quyền và quyền cấu hình lịch gửi/cảnh báo. `private.technical_events` hiện chỉ lưu trạng thái kỹ thuật; có hàng trong bảng không chứng minh thông báo đã đến người nhận. Phải tạo lỗi đồng bộ bằng fixture và xác minh thông báo thật. Không cấu hình webhook/email vào đích suy đoán.
- Readonly: trên project staging đã xác nhận, giữ giá trị cũ của `private.controls`, bật readonly, kiểm tra xem/xuất và giữ queue từ tài khoản thử; phục hồi giá trị cũ rồi xác minh gửi tiếp. Đây là thay đổi server; preflight chỉ đọc không thay thế diễn tập này.
- Thiết bị: chỉ ghi đạt điện thoại/máy tính thật sau khi có thiết bị được cấp quyền và đã chạy các bước. Test headless hoặc viewport mô phỏng không đủ.

Lượt chuẩn bị ban đầu: `npm run test:staging-tools` đạt 7/7 bằng fixture local, chưa có target. Lượt Preview sau đó đã mở rộng thành 9/9 và chạy preflight hosted thật; xem cập nhật cuối tài liệu.

Đã kiểm tra thêm build production tại checkout và build từ source package staging với target fixture: đều đạt, không gọi API/deploy và không sửa account config/CSP ở checkout. SQL xác minh được chạy thử trên local trong giao dịch chỉ đọc, rồi rollback. Chưa có kết quả tương ứng từ hosted.

## Cập nhật đã thực hiện trên Supabase hosted staging · 30/11/2026

Project đã xác minh từ cả repo link và danh sách hosted: **sidekick-staging**, ref **fcnosvzmzwtqlufpbelr**, trạng thái `ACTIVE_HEALTHY`, region `ap-northeast-2`. API endpoint: `https://fcnosvzmzwtqlufpbelr.supabase.co`. Lượt migration/API chưa deploy frontend; URL Preview và kết quả UI ở cập nhật bên dưới.

Đã chạy dry-run, sau đó áp dụng đúng hai migration theo thứ tự:

```sh
npx supabase db push --remote=fcnosvzmzwtqlufpbelr --skip-vault --dry-run
npx supabase db push --remote=fcnosvzmzwtqlufpbelr --skip-vault --yes
npx supabase migration list --remote=fcnosvzmzwtqlufpbelr
npm run test:hosted-rls
```

Ledger hiện có `202611300001` (`accounts`) và `202611300002` (`sync_controls`). CLI có thể in nhãn `production` cho nhánh chính của project Supabase; nhãn đó không đổi target thành production SideKick. Các lệnh trên ghim rõ project ref staging, không dùng `--prod` hoặc target suy đoán.

**Đã sửa trạng thái signup trên staging:** API ban đầu trả `disable_signup: false`. Tạo config tạm chỉ khai báo `auth.enable_signup=false` trong thư mục `tmp/staging-auth-closed`, chạy `config diff` rồi `config push` với ref cố định. Diff/push xác nhận đúng một thuộc tính Auth thay đổi; 11 thuộc tính không khai báo giữ nguyên. Không push file cấu hình local của repo lên hosted. Kiểm tra API trước/sau test đều xác nhận `disable_signup: true`, email confirmation vẫn bật (`mailer_autoconfirm: false`).

**Test hosted đạt 8/8:** xác minh ledger/schema/RLS/quyền/RPC, signup đóng, chặn anon, A/B trên ba bảng, rollback nguyên tử và chống gửi trùng command. A đọc được dữ liệu mình qua REST và tạo/sửa/xóa qua RPC. A không đọc được hàng B; ghi trực tiếp vào B hoặc giả owner bị từ chối; hàng B không đổi. Test dùng Supabase Auth/PostgREST hosted thật, không dùng mock. Service-role chỉ tạo/dọn fixture; mọi thao tác nghiệp vụ A/B dùng phiên user riêng.

Script `tests/hosted/staging-rls.test.mjs` giữ target cố định, kiểm tra lại link và tên project trước khi tạo user, lấy key qua CLI vào bộ nhớ tiến trình, không in/lưu key, password hoặc token. Hai user giả dùng domain `example.test`, được xác nhận qua Admin API nên không gửi email Internet. User fixture đã dọn; SQL chỉ đọc sau đó xác nhận không còn user, bản ghi, receipt hoặc version của chúng. Không dọn tài khoản/dữ liệu khác. Các test local vẫn giữ bảo vệ `127.0.0.1`.

Bằng chứng có thể đọc và đối chiếu: [report hosted](reviews/staging/fcnosvzmzwtqlufpbelr-rls.json), gồm tên/ref, migration ledger, SHA-256 hai source migration, kiểu cột, policy, quyền, từng nhóm test và kết quả dọn fixture. Lint của repo đạt sau khi thêm bộ test. Đây là nghiệm thu **database/Auth/API**; không thay thế UI/Vercel, SMTP, restore backup hosted, cảnh báo hoặc thiết bị thật. Production SideKick giữ nguyên.

Sau test đã chạy lại dry-run migration: `upToDate: true`, không còn migration chờ. Config diff của thay đổi Auth tối thiểu có 0 update; 11 mục remote-only là thuộc tính không khai báo và không bị thay đổi.

## Vercel Preview hosted · 30/11/2026

URL: **https://sidekick-cxaejomrh-minh-nt.vercel.app**. Team `minh-nt`, project `sidekick` (`prj_0jMgpFrjw3WuJYoyNG6CNQoFRR8X`), deployment `dpl_D9E7HVWHPtULLXQe186h9GTJ1jyo`, target **Preview**, build Angular/Node 24 đạt `READY`. Supabase duy nhất là `fcnosvzmzwtqlufpbelr`. Không promote production hoặc sửa alias production.

Deployment dùng source package tách riêng từ checkout hiện tại, các biến build `SIDEKICK_ENVIRONMENT=staging`, `SIDEKICK_REGISTRATION=private`, URL staging và publishable key staging. So sánh khóa thực tế từ `/account-config.json` với khóa project qua CLI đạt; báo cáo chỉ lưu SHA-256 của publishable key. Không có secret quản trị trong frontend hoặc gói upload. CSP `connect-src` chỉ có `'self'` và `https://fcnosvzmzwtqlufpbelr.supabase.co`.

Auth Site URL là URL Preview trên, redirect allowlist chỉ có `https://sidekick-cxaejomrh-minh-nt.vercel.app/`. Push config tối thiểu chỉ sửa hai URL; 9 thuộc tính không khai báo được giữ nguyên. Diff sau push có 0 update. API Auth xác nhận signup đóng; không gửi email và không mở signup để tạo fixture. Khi redeploy có URL mới, cập nhật lại cả hai giá trị bằng config tạm tối thiểu, kiểm tra diff trước push, rồi chạy lại preflight.

**Sửa lỗi nghiệm thu:** Toolbar Vercel tự chèn script vào `index.html`, làm hash khác `ngsw.json`. Gói staging hiện đặt `VERCEL_PREVIEW_FEEDBACK_ENABLED=0` riêng deployment. Không sửa setting Toolbar/bảo vệ của project hoặc production. Sau deploy, hash SHA-1 khớp và không có Toolbar injection. Preflight hiện kiểm tra luôn hash. Ca PWA đợi toàn bộ asset prefetch hoàn tất trước khi ngắt mạng; có controller chưa chứng minh cài xong trên kết nối hosted. Tham khảo [cấu hình Toolbar theo môi trường](https://vercel.com/docs/vercel-toolbar/managing-toolbar).

Nghiệm thu trên **URL thật, Auth/PostgREST hosted thật**:

| Ca | Kết quả | Cách chạy |
| --- | --- | --- |
| Đăng nhập hai tài khoản giả, cấu hình/key/CSP và signup đóng | Đạt | Playwright Chromium và WebKit |
| Nhập JSON v1, thấy số lượng 4 nhóm trước ghi, mất phản hồi sau commit rồi gửi lại không trùng | Đạt | Playwright Chromium và WebKit; chỉ chặn phản hồi mạng, không mock server |
| Trình duyệt trống đăng nhập lại, xuất và đối chiếu cả bốn nhóm, ID, ngày/giờ, VND và Note | Đạt | Context mới, không chép session hoặc IndexedDB ứng dụng |
| API mất kết nối, reload giữ bản sửa; A → B → A cùng trình duyệt, queue không đi sang B | Đạt | Playwright Chromium và WebKit |
| Ngắt mạng trình duyệt thật, lưu Note, reload offline, nối lại đồng bộ một lần và máy trống lấy lại Note | Đạt | Playwright Chrome, service worker bản build production; không phải điện thoại thật |
| Hai phiên xung đột, xem cả hai bản, giữ bản cục bộ rồi nhận xóa từ phiên khác | Đạt, 2/2 | Playwright Chromium và WebKit; [report](reviews/staging/vercel-preview-consistency.json) |
| Máy tính tương tác trực tiếp và iPhone/Android thật | Chưa chạy | Không có thiết bị được cấp quyền |
| Email reset/xác minh qua SMTP staging | Chưa chạy | Chưa có SMTP/domain và hộp thư thử được phép sử dụng |

Lệnh kiểm thử dùng `SIDEKICK_STAGING_APP_URL` như trên và `SIDEKICK_PREVIEW_COOKIES_FILE` trỏ file phiên Vercel riêng tư rồi chạy `npm run test:preview`. Bộ 3 luồng chính đạt **3/3**; ca hai phiên chạy riêng đạt **2/2**. Test hai phiên phải đợi nội dung mới sau pull trước khi xóa; nhãn “Đã đồng bộ” cũ có thể còn hiển thị khi tác vụ đang chờ browser lock. Đã sửa chờ này và chạy lại cả hai engine thành công. `npm run test:staging-tools` đạt **9/9**, lint đạt. Deployment thực tế đã chạy `npm run build` thành công. Các bộ core/Angular/local trước đó giữ kết quả lịch sử, không ghi lại là đã chạy hosted.

Preview vẫn có Vercel Authentication: chủ team đăng nhập Vercel để mở. Test dùng share link hết hạn chỉ cho deployment cụ thể, đổi thành cookie `_vercel_jwt` gửi đúng host Preview, không gửi sang Supabase. Không tạo automation bypass cấp project và không tắt Deployment Protection. Đã xác minh cả hai link kiểm thử tạm không còn cấp phiên sau nghiệm thu và xóa file phiên; truy cập không đăng nhập trả 302 về `vercel.com`, xem [dọn quyền tạm](reviews/staging/vercel-preview-access-cleanup.json). File cookie/link nằm trong `tmp/` mode 0600, không commit; không đưa chúng vào tài liệu hoặc chat. Context “trống” chỉ được cấp cookie bảo vệ hạ tầng Vercel, dữ liệu/auth của SideKick vẫn trống.

Bằng chứng: [deployment và Auth redirect](reviews/staging/vercel-preview-deployment.json), [preflight](reviews/staging/vercel-preview-preflight.json), [hash PWA](reviews/staging/vercel-preview-pwa-assets.json), [từng ca UI/offline](reviews/staging/vercel-preview-browser.json), [đối chiếu production](reviews/staging/vercel-production-unchanged.json). Fixture dùng email `example.test`, nội dung giả, Admin API chỉ tạo/dọn fixture; đường nghiệp vụ dùng phiên user. Không nhập dữ liệu cá nhân thật.

Điều kiện còn thiếu trước phát hành riêng: tài khoản chủ được cấp đúng cách và nghiệm thu email khôi phục, quy trình backup hosted phục hồi sang target riêng, kiểm chứng cảnh báo/readonly hosted và thiết bị được cấp quyền. Không coi việc trình duyệt trống lấy lại dữ liệu là đã restore backup Postgres. Không đánh dấu mốc mời hoặc công khai hoàn tất. Production giữ nguyên.

Chốt cuối: [SQL chỉ đọc sau dọn](reviews/staging/vercel-preview-fixture-cleanup.json) xác nhận không còn tài khoản `preview-…@example.test`, ledger đủ hai migration và `read_only_enabled: 0`. Một fixture giả của lượt PWA bị gián đoạn đã được xác minh rồi dọn riêng. Không dọn tài khoản hoặc dữ liệu người dùng khác.


## Preview mới và diễn tập vận hành · 30/11/2026

**URL hiện hành:** https://sidekick-av4rfkbhm-minh-nt.vercel.app (`dpl_Ev7m1e4wvzbmbacdHhKgKeegg5tB`), cùng project/team, target Preview. URL `cxaejomrh` phía trên là bằng chứng lượt trước. Auth Site URL và redirect allowlist hiện đã chuyển đúng URL mới; signup đóng, diff sau push 0 update. CSP chỉ có origin Supabase staging, publishable key khớp và hash HTML/PWA khớp. [Deployment](reviews/staging/vercel-preview-deployment.json), [preflight](reviews/staging/vercel-preview-preflight.json).

Phát hiện và sửa lỗi telemetry trên URL cũ: SDK Supabase tạo builder nhưng `void rpc(...)` không gửi request; UI readonly đúng nhưng sự kiện không đến database. Đã chuyển sang `AccountTransport.report()` có `await`, ghim owner token và bắt lỗi để không cản đường dữ liệu. Angular 9/9 gồm regression cho lazy request và mất mạng; core 127/127, lint/build đạt. Đã deploy lại và nghiệm thu readonly trên hosted Chromium/WebKit 2/2: giá trị gốc `false`, bật readonly, giữ queue, vẫn đọc/xuất được cả dữ liệu cũ và bản chờ, thấy sự kiện readonly, trả control về `false`, gửi queue thành công. Fixture được dọn trong `finally`. [Từng bước](reviews/staging/vercel-preview-operations.json).

Bài `npm run test:hosted-restore-local` lấy **backup logic từ hosted staging** vào archive riêng tư, phục hồi schema/Auth/4 nhóm/receipt/revision vào **database local mới**, kiểm tra owner A/B bằng SQL role và snapshot/RLS, sau đó drop target và dọn hai fixture nguồn. Digest archive và phạm vi nằm ở [report](reviews/staging/hosted-source-restore-local.json). Không ghi đè nguồn và không xuất dữ liệu thật. Bài này chưa chứng minh restore-to-new-project/PITR hoặc đăng nhập Auth HTTP ở target hosted. `backups list` hiện rỗng, PITR tắt, không có branch phục hồi; chưa có đích hosted được phép dùng và chưa tạo tài nguyên trả phí.

SMTP probe dùng config tạm chỉ chạy **diff**, không push: remote khớp `enabled=false`, host/user/sender trống. Không có hộp thư thử được phép gửi. Cần người quản trị đặt SMTP trong Authentication → Email/SMTP, cung cấp địa chỉ được phép nhận và xác nhận gửi; không đưa password vào chat. Chưa gửi reset email hoặc sửa template hosted. Cảnh báo cũng chưa gửi vì thiếu đích và xác nhận người nhận.

`npm run check:staging-health` đã chạy trên hosted, chỉ tổng hợp kỹ thuật trong 10 phút. Công cụ gửi webhook có chốt xác nhận đích, HTTPS và không theo redirect; test staging tools 11/11. Chưa có schedule hosted, chưa bao phủ log Auth cấp dịch vụ hoặc chứng minh cảnh báo thực nhận. Hướng dẫn dùng secret và tiêu chí nhận nằm ở [kịch bản phát hành](08-nghiem-thu-thiet-bi-va-phat-hanh.md). Không coi HTTP 2xx hay telemetry là đã hoàn thành giám sát.

Audit hiện không thấy Supabase production của SideKick: chỉ staging và project `fc-chep-chep`; không tự dùng project khác. Vercel vẫn là project hiện có, URL production `https://sidekick-vn.vercel.app`, baseline `dpl_9brqZgqTDkD4iRmtoTNQ8iSQEFX9`. Chưa áp migration, deploy Production, tạo chủ, nhập dữ liệu thật, gửi lời mời hoặc mở signup. Gói duyệt lần đầu cần ref production được xác nhận cùng SMTP/backup/cảnh báo và email chủ, sau đó mới trình thay đổi cụ thể. [Audit quyền/cấu hình](reviews/staging/release-access-audit.json).

Thiết bị thật: chạy [kịch bản 10 phút](08-nghiem-thu-thiet-bi-va-phat-hanh.md) bằng fixture trên URL Preview hiện hành, cài PWA rồi ngắt mạng/đóng/mở lại/nối mạng và đối chiếu máy tính. Chờ chủ dự án cho biết iPhone hay Android và kết quả; chưa cấp tài khoản/đánh dấu đạt thiết bị thật khi chưa có người thực hiện. Các mốc mời và công khai giữ mở trong checklist.


Kết quả chốt lượt này: core **127/127**, Angular **9/9**, E2E nền **116/116**, staging tools **11/11**, RLS hosted chạy lại **8/8**, lint/build/format đạt. Preview mới có **7/7 ca đạt ở lần chạy cuối từng ca**: [tổng hợp](reviews/staging/vercel-preview-final.json). Báo cáo tổng hợp giữ đường dẫn các lần chạy gốc; WebKit phải sửa locator giới hạn vùng Note khi chuyển route và chờ hosted login 30 giây rồi chạy lại đạt. Chưa thực hiện SMTP email hoặc thiết bị thật. [Validation](reviews/staging/release-validation.json).

Cả ba mốc phát hành còn mở theo [checklist 06](06-ke-hoach-tai-khoan-va-database.md). Các đầu vào đã được hỏi một lần: ref production/target restore được phép, SMTP/hộp thư và quyền gửi, đích cảnh báo, loại điện thoại và email chủ. Khi có thông tin, tiếp tục phần phụ thuộc và trình gói Production cụ thể; chưa xin duyệt một deployment thiếu cấu hình. Không phát hành hay đánh dấu đạt vì đã có quyền CLI.

Trạng thái cuối đã kiểm chứng: [SQL chỉ đọc](reviews/staging/release-final-state.json) cho thấy 0 user/0 bản ghi fixture và `read_only=false`; [link tạm](reviews/staging/vercel-preview-access-cleanup.json) không còn cấp phiên, file cookie đã xóa, truy cập Preview không có phiên trả 302 về đăng nhập Vercel. Production và cả bốn alias giữ nguyên theo report cuối.


## Chuẩn bị nghiệm thu iPhone thật · 30/11/2026

Chủ dự án xác nhận dùng iPhone; mẫu máy/iOS và kết quả thực chạy còn chờ. Preview `https://sidekick-av4rfkbhm-minh-nt.vercel.app` đã kiểm tra lại READY/target Preview. Đã tạo **một tài khoản giả riêng được giữ có chủ đích**, seed đủ bốn nhóm qua user API, signup vẫn đóng, không gửi email. File đăng nhập chỉ ở `tmp/iphone-pwa/` mode 0600/thư mục 0700, không lưu secret trong checklist. Kết quả “0 fixture” của lượt trước là lịch sử, không áp dụng sau lần cấp tài khoản iPhone này.

Đã kiểm tra tài khoản mới qua giao diện Preview bằng Playwright Chrome context trống: đăng nhập, xuất JSON, đủ ID bốn nhóm và khoản chi 45.000 VND. Link bảo vệ tạm riêng deployment đã thu hồi ngay sau kiểm tra; người thử dùng đăng nhập Vercel của team. Chưa tương tác iPhone thật và chưa đánh dấu ca offline đạt. [Report chuẩn bị](reviews/staging/iphone-pwa-preparation.json).

Đã bổ sung công cụ quan sát server chỉ đọc `scripts/check-iphone-test.mjs`: giữ riêng phiên quan sát, signout scope local, không đăng xuất điện thoại; báo số lượng và phần tăng so baseline, không in token/password/nội dung. [Report server](reviews/staging/iphone-server-observation.json) ban đầu có 1 việc có lịch, 1 chưa lịch, 1 chi, 1 Note, chưa có bản thêm. Report server không chứng minh iPhone đã đóng/mở offline.

Kịch bản iPhone cụ thể và mẫu trả kết quả ở [tài liệu 08](08-nghiem-thu-thiet-bi-va-phat-hanh.md). Giữ tài khoản/dữ liệu giả tới khi đối chiếu xong; không dọn nhầm bằng cách xóa hàng loạt user `example.test`. Các thông tin Production, đích restore hosted, SMTP và cảnh báo sẽ do chủ dự án bổ sung sau; không hỏi lại hoặc thay đổi những môi trường đó trong lượt chuẩn bị iPhone. Các mốc phát hành giữ mở.

## Bổ sung ngày 01/12/2026 · khách và OAuth

Bản tài khoản cho khách xem giao diện trống; Menu trên đầu trang mở Đăng nhập và Đăng ký (chỉ khi môi trường public). Mọi đường bắt đầu nhập mở hộp tài khoản trước. Hủy trả focus; đăng nhập tiếp tục thao tác. Nhập backup yêu cầu chọn file sau xác thực. Scope khách không mở database cục bộ cũ hoặc đọc draft/quick của tài khoản. Bản local-only hiện hành tiếp tục theo cấu hình cũ.

Google mặc định tắt. `SIDEKICK_GOOGLE_ENABLED=1` chỉ dùng sau khi provider Supabase/Google OAuth Client đã cấu hình. Với private/invite còn cần `SIDEKICK_GOOGLE_PRIVATE_VERIFIED=1` sau nghiệm thu API thực tế người ngoài bị từ chối; cờ frontend không thay kiểm soát signup trên máy chủ. Lưu secret trong cấu hình provider, không đưa vào frontend. Callback Google về Supabase; SideKick return URL phải ở Auth allowlist. PKCE giữ ngữ cảnh tối thiểu trong sessionStorage tối đa 10 phút; không lưu nội dung nhập. Callback được dọn bằng Angular Router để tránh initial navigation đưa query OAuth trở lại URL.

Migration `202612010003_oauth_reauthentication.sql` cho phép xóa sau AMR password gần đây hoặc AMR oauth gần đây kèm Google identity trên server. Token refresh không thay xác nhận lại. Tài khoản chỉ Google bấm “Xác nhận lại với Google”, quay về đúng cùng user rồi mở Xóa tài khoản và xác nhận lần nữa. Không tự xóa sau redirect. Bộ test database dùng JWT/identity fixture local để kiểm tra quyền; bộ test trình duyệt mô phỏng provider kiểm tra callback/tiếp tục/hủy. Chúng chưa chứng minh Google thật, liên kết email cùng user, Google cancel thật hoặc iPhone PWA OAuth; các ca đó còn cần provider đã cấu hình và người thử.

Khi deploy Preview, truyền rõ cả `--env VERCEL_PREVIEW_FEEDBACK_ENABLED=0 --build-env VERCEL_PREVIEW_FEEDBACK_ENABLED=0`. Chỉ `env` trong vercel.json chưa đủ ở lượt CLI này. Xác minh HTML/hash service worker bằng preflight sau deploy, không thêm header bỏ toolbar riêng cho test để coi PWA người dùng đã đạt. [Cấu hình toolbar của Vercel](https://vercel.com/docs/vercel-toolbar/managing-toolbar).

CLI có thể cache phiên bản PostgREST hosted chưa có trên registry local. Lượt này đã dùng lại image local `public.ecr.aws/supabase/postgrest:v16.6` bằng cache `supabase/.temp/rest-version`; không thay phiên bản hosted. Không chạy stop/start local đồng thời với diễn tập restore sử dụng local PostgreSQL. Giữ log có cấu hình/khóa local trong tmp được ignore, không đưa vào bằng chứng công khai.

## Giám sát đã chuẩn bị

`check:staging-health` đọc telemetry đồng bộ và log Auth error/warn qua CLI có quyền đọc, chỉ xuất số lượng kỹ thuật. Log Auth bị giới hạn 1.000 dòng/10 phút và báo `capped` khi chạm trần; nguồn không đọc được được ghi `available=false` và bật trạng thái cần xử lý. Không lưu raw log vào report.

Đường `--send` dùng state bền ở `SIDEKICK_ALERT_STATE_FILE` (mặc định `tmp/monitor/staging-health.json`): khóa chống chạy đồng thời, tối đa một cảnh báo cùng nhóm lỗi/đích trong 10 phút, không gửi lúc khỏe, gửi phục hồi một lần và thử lại khi HTTP lỗi. Chỉ state kỹ thuật và hash đích được lưu, không có URL/token. Lịch vận hành đề xuất mỗi 5 phút trên runner được xác nhận, giữ state qua các lượt; chưa cài lịch hoặc gửi thật khi chưa có đích nhận được duyệt. HTTP 2xx và test fixture không thay xác nhận người nhận đã thấy cảnh báo.


Preview ưu tiên sau đợt 01/12: **https://sidekick-7e4zl24k9-minh-nt.vercel.app**, deployment `dpl_HuZmEPnvZTYvuqh3AmLoqSd3v4Kf`. Auth Site URL là host này; redirect root host này và host iPhone cũ `sidekick-av4rfkbhm-minh-nt.vercel.app/` vẫn được cho phép. Supabase staging và signup đóng không đổi. Google callback trong mã dùng root đã allowlist, còn màn/ngày và thao tác được khôi phục từ metadata phiên; hủy chỉ khôi phục điều hướng. Chủ dự án ưu tiên email, chưa bật Google.


## Trạng thái hiện hành sau triển khai · 01/12/2026

**Website mới đã được triển khai trên URL chính https://sidekick-vn.vercel.app.** Backend `fcnosvzmzwtqlufpbelr` đã chuyển từ `sidekick-staging` thành `sidekick-production` theo đồng ý của chủ dự án; database/dữ liệu không bị tạo lại. Không dùng project này để chạy fixture staging nữa. Mã đã lên GitHub main `66b27f0`; signup vẫn đóng vì chưa có SMTP, Google tắt. Khách xem giao diện và đăng nhập email hiện có để lưu/đồng bộ. Không cần Vercel login trên URL chính.

Ưu tiên đọc [báo cáo Production](reviews/production-release-20261201.md) và bằng chứng rollout mới; các phần “Production giữ nguyên/chưa triển khai” phía trên là lịch sử trước lần đồng ý triển khai. Tự đăng ký/recovery email, tài khoản chủ/dữ liệu thật, thiết bị thật và các mốc mở rộng chưa được ghi đạt. Chưa có secret SMTP hoặc email chủ được cung cấp; không tự tạo mật khẩu chủ hoặc nhập dữ liệu cá nhân.


## Cập nhật mở đăng ký sau SMTP · 01/12/2026

Gmail SMTP đã gửi được email qua Supabase sau khi chủ dự án sửa App password. Chủ dự án báo đã thấy thông báo email và không tiện phản hồi từng bước; tác vụ tiếp tục theo quyền mở công khai đã cấp. Xác minh dùng token vừa phát hành của đúng user thử (đọc backend có scope, không đọc hộp thư); recovery gửi qua SMTP thật, mở callback ở browser trống, đổi mật khẩu, chặn mật khẩu cũ và đăng nhập đúng user bằng mật khẩu mới đều đạt. Không tuyên bố người dùng đã tự thao tác xác minh hoặc nhận thư recovery chỉ từ HTTP gửi thành công.

Supabase đã mở signup với email verification bắt buộc, cooldown 60 giây, giới hạn gửi email 30/giờ; Google tiếp tục tắt. Frontend `registration=public` được chuẩn bị và đưa lên main. [Bằng chứng bật signup](reviews/staging/public-signup-opened.json), [confirmation](reviews/staging/hosted-email-confirmation.json), [recovery qua SMTP](reviews/staging/hosted-recovery-smtp-acceptance.json). Các mốc restore hosted riêng, cảnh báo thực nhận, iPhone thật và dữ liệu chủ chưa được ghi đạt chỉ vì đã mở signup.


## Kết quả hiện hành · đăng ký công khai đã mở

URL **https://sidekick-vn.vercel.app** đã phục vụ commit `c954c65b66533443076bec3c60ef6fe6d4a194e9`, deployment `dpl_A9fHHoLvkfCHtjnNto7KAfwBPLQc`. Supabase production `fcnosvzmzwtqlufpbelr` và frontend đều mở signup; bắt buộc xác minh email, Gmail SMTP hoạt động, Google tắt. Smoke test signup trên Chromium, verified login/resume form/sync trên WebKit mobile và logout về guest trống đều đạt. Recovery SMTP/callback/đổi mật khẩu/chặn mật khẩu cũ đã đạt. Chủ dự án báo thấy thông báo email; kiểm chứng token callback là tự động có scope trên user thử, không đọc hộp thư, không tuyên bố recovery đã được người nhận đọc riêng.

Tài khoản thử lượt email/signup đã được dọn đúng ID, giữ fixture điện thoại cũ và dữ liệu trước chuyển. [Report hiện hành](reviews/staging/public-release-final.json), [smoke đăng ký](reviews/staging/public-registration-smoke.json). Các dòng “signup còn đóng” ở trên là trạng thái lịch sử trước cấu hình SMTP. Việc rollout công khai không tự đánh dấu hoàn thành cả ba mốc: dữ liệu thật/tài khoản chủ, thiết bị thật, hosted restore riêng và cảnh báo thực nhận vẫn cần bằng chứng riêng.

## Trạng thái mới nhất · đăng ký dùng ngay · 01/12/2026

Theo yêu cầu chủ dự án, bỏ xác minh email bắt buộc: đăng ký trả phiên ngay, tự đóng hộp thoại và tiếp tục thao tác. Cấu hình Production `mailer_autoconfirm=true`, mật khẩu tối thiểu 8 ký tự; frontend `emailConfirmationRequired=false`. Email được tự đánh dấu xác nhận, không phải xác thực quyền sở hữu hộp thư. Quên mật khẩu vẫn qua email; SMTP, rate limit, project và dữ liệu cũ giữ nguyên. Các đoạn yêu cầu xác minh ở trên là lịch sử hoặc hướng dẫn môi trường khác. Chi tiết và kiểm tra ở [báo cáo đăng ký dùng ngay](reviews/instant-signup-20261201.md).

## Cập nhật đồng bộ và dung lượng · 01/12/2026

Migration `202612010004_sync_capacity.sql` giữ RPC cũ và thay receipt chứa nội dung bằng SHA-256 của JSONB, ID lệnh và kết quả. Payload cũ được chuyển sang hash trong transaction; không xóa receipt/tombstone tùy tiện vì cần nhận diện retry offline. Việc bỏ payload khỏi hàng hiện hành không cam kết xóa ngay nội dung trong WAL hoặc các bản sao đã có. Sự kiện kỹ thuật trên 30 ngày của chính tài khoản được dọn khi tài khoản báo sự kiện mới; không tạo lịch backup hay tài nguyên mới.

Frontend kiểm tra tối đa 2.000 thay đổi và 9 MB UTF-8 của dữ liệu lệnh trước khi nhập vào tài khoản, chừa phần dư dưới giới hạn JSONB 10 MB ở server. File đầu vào vẫn tối đa 10 MB, nhưng file hợp lệ có thể cần chia nhỏ để thành lệnh đồng bộ hợp lệ. Nhập bị từ chối sẽ không thay đổi dữ liệu/hàng đợi. Xử lý xung đột chia nhóm theo cả số lượng và byte; nếu một nhóm mất phản hồi, gửi lại đúng ID để chống ghi trùng. Hàng đợi cũ chỉ được tự chia sau khi server xác nhận `invalid_batch`, không tự đổi ID vì mất mạng.

`account_sync_state()` trả cursor tài khoản và trạng thái chỉ đọc. Poll không thay đổi sẽ không tải lại toàn bộ nội dung; lần mở app đầu tiên hoặc khi có thay đổi vẫn lấy snapshot nhất quán đầy đủ. Cursor tăng trong cùng transaction với `apply_command`, không tăng khi retry receipt. Mọi sửa dữ liệu quản trị trực tiếp ngoài RPC phải đồng thời tăng `private.account_state.cursor` của đúng tài khoản. Snapshot đầy đủ và receipt dạng gọn vẫn tăng theo lượng dữ liệu/lệnh; tiếp tục theo dõi dung lượng, chưa triển khai đồng bộ delta/phân trang toàn bộ.

Kiểm thử bổ sung chạy bằng `npm run test:database-sync`, chỉ chấp nhận local 127.0.0.1. Bao gồm hai lỗi đã tái hiện, lệnh cũ đã commit nhưng mất phản hồi, cập nhật cùng bản ghi sau lệnh cũ, cursor/RLS, retention và chuyển receipt cũ trên database local riêng.
