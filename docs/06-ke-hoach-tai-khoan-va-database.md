# SideKick · Kế hoạch triển khai tài khoản và database

[Thứ tự thực hiện từ trạng thái hiện tại](09-ke-hoach-chot-ba-moc-phat-hanh.md) xác định việc có thể chạy song song và thời điểm cần chủ dự án. Tài liệu này giữ checklist và bằng chứng đã ghi.

Kế hoạch dựa trên SideKick `v0.2.3`. Mục tiêu đầu tiên là đăng nhập trên một máy mới và lấy lại đầy đủ việc có lịch, việc chưa xếp lịch, chi tiêu và Note. Database được thiết kế cho nhiều tài khoản ngay từ đầu. Bản đầu cấp quyền cho chủ dự án, sau đó mở theo lời mời rồi mới cho đăng ký công khai.

Kiến trúc đề xuất gồm Angular trên Vercel, Supabase Auth để đăng nhập, Postgres để lưu dữ liệu theo tài khoản và Dexie/IndexedDB để dùng offline. Mỗi tài khoản có dữ liệu riêng. Lịch dùng chung và chia sẻ ghi chú nằm ngoài phạm vi kế hoạch này.

| Mốc | Phạm vi | Điều kiện hoàn thành |
| --- | --- | --- |
| 1. Dùng riêng | Đăng nhập, lưu trên máy chủ, chuyển dữ liệu v1, sao lưu | Đăng nhập từ trình duyệt trống và lấy lại đủ dữ liệu |
| 2. Mời dùng thử | Nhiều tài khoản, đồng bộ online/offline | Hai tài khoản dùng chung trình duyệt vẫn tách biệt. Hai thiết bị của cùng tài khoản đồng bộ được sau khi mất mạng |
| 3. Mở công khai | Tự đăng ký, lấy lại quyền truy cập, xuất và xóa dữ liệu | Người dùng tự quản lý được tài khoản. Chủ dự án đã thử khôi phục dữ liệu và có quy trình xử lý sự cố |

> Phạm vi bằng chứng được ghi theo từng mục; không suy rộng kết quả local thành hosted. Kết quả migration, Auth, API và UI/Vercel Preview trên hosted staging được cập nhật riêng ở cuối tài liệu; SMTP, backup hosted và thiết bị thật chưa nghiệm thu.

## Mốc 1 · Dùng riêng

### 1.1. Schema, môi trường và quyền truy cập

- [ ] Tách môi trường thử nghiệm và production. Lưu schema, quyền truy cập và dữ liệu thử trong các migration và fixture có thể chạy lại. Preview dùng database thử nghiệm.
  - Bằng chứng 30/11/2026: Đã có local riêng và hosted staging/Preview đã kiểm chứng. Quyền CLI hiện hoạt động. Production Supabase riêng chưa được xác định trong danh sách được cấp quyền; chưa triển khai production nên giữ mục mở. Xem `docs/07-van-hanh-tai-khoan.md`.
- [x] Tạo ba bảng `tasks`, `expenses`, `notes` theo schema hiện có. Thêm `user_id` liên kết với Supabase Auth. Dùng khóa `(user_id, id)` và giữ `id` dạng text để tương thích file cũ. Giữ `created_at`, `updated_at` và `rev` cho từng bản ghi.
  - Bằng chứng 30/11/2026: `supabase/migrations/202611300001_accounts.sql`; test API hai user giữ cùng legacy ID mà dữ liệu vẫn riêng.
- [x] Dùng kiểu `date` cho ngày lịch, số phút nguyên cho giờ và số nguyên VND cho khoản chi. Thêm ràng buộc cho cặp giờ bắt đầu và kết thúc, trạng thái, nhóm chi tiêu và các giới hạn dữ liệu chính. Tạo index theo `user_id` và các trường thường dùng để truy vấn lịch, chi tiêu và Note.
  - Bằng chứng 30/11/2026: Migration 001: date, phút integer, VND integer, CHECK và index. `tests/database/accounts.test.mjs` chặn ngày sai, thiếu cặp giờ, enum sai, tiền lẻ và Note quá dài.
- [x] Bật RLS trên cả ba bảng. Quyền đọc dựa vào tài khoản đang đăng nhập. Đường ghi lấy danh tính từ phiên xác thực, kiểm tra chủ sở hữu và đối chiếu phiên bản bản ghi. Giới hạn quyền ghi trực tiếp để các thao tác đi qua đường ghi có kiểm tra. Frontend chỉ dùng khóa publishable.
  - Bằng chứng 30/11/2026: Migration 001: SELECT theo `auth.uid()`, thu hồi INSERT/UPDATE/DELETE trực tiếp, RPC SECURITY DEFINER có search_path rỗng và CAS. Frontend bắt buộc `sb_publishable_`.
- [x] Viết test xác nhận phiên chưa đăng nhập bị chặn và tài khoản A không thể đọc, tạo, sửa hoặc xóa dữ liệu dưới danh tính của B, kể cả khi gọi API trực tiếp. Kiểm tra tài khoản A vẫn thao tác được trên dữ liệu của mình.
  - Bằng chứng 30/11/2026: `npm run test:database`: gọi Supabase Auth/PostgREST thật trên local; anon bị chặn, A không đọc/tạo/sửa/xóa dưới B trên cả ba bảng, CRUD của A đạt.

[Schema SideKick](../src/core/db/schemas.ts) · [RLS và quyền truy cập](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Khóa API Supabase](https://supabase.com/docs/guides/getting-started/api-keys)

### 1.2. Đăng nhập và nối các thao tác hiện có

- [ ] Dùng email và mật khẩu. Tạo sẵn tài khoản chủ dự án, tắt đăng ký công khai và làm các màn đăng nhập, đăng xuất, đặt lại mật khẩu. Cấu hình địa chỉ chuyển hướng riêng cho môi trường thử nghiệm và production.
  - Bằng chứng 30/11/2026: Đăng nhập/đăng xuất/reset đã đạt trên Chromium và WebKit; local tắt signup sau diễn tập. Tài khoản chủ production và redirect hosted chưa tạo vì thiếu quyền, không tự tạo mật khẩu chủ dự án.
- [x] Thêm lớp truy cập dữ liệu tại `DataService` để UI dùng chung đường đọc và ghi. Nối form, kéo thả, Nhập nhanh và Hoàn tác. Dùng giao dịch Postgres cho mỗi nhóm thao tác để một câu Nhập nhanh tạo nhiều khoản chi được áp dụng trọn nhóm.
  - Bằng chứng 30/11/2026: `DataService` → `Operations` → outbox → `apply_command`; E2E tài khoản kiểm tra form, kéo thả, hai khoản Nhập nhanh và Hoàn tác qua API. Test rollback cả nhóm tại IndexedDB và Postgres đạt.
- [x] Khi lưu sửa hoặc xóa, gửi `rev` của bản mà người dùng đã đọc. Nếu phiên bản trên máy chủ đã đổi, báo xung đột và giữ nội dung đang sửa. Hoàn tác cũng đi qua đường ghi có kiểm tra phiên bản.
  - Bằng chứng 30/11/2026: Form giữ rev lúc mở; kéo thả, xóa, tích, bỏ lịch và Hoàn tác có CAS. `tests/core/sync.test.ts` và E2E hai browser context giữ hai bản Note xung đột, không ghi đè im lặng.
- [x] Mở bản dùng tài khoản ở môi trường riêng. Mốc này cần mạng để ghi vào tài khoản. Tiếp tục sử dụng bản cục bộ hiện tại cho nhu cầu ghi offline đến khi mốc 2 đạt. Nếu Angular gọi trực tiếp Supabase, cập nhật `connect-src` cho đúng máy chủ dự án. Service worker tiếp tục cache tài nguyên giao diện.
  - Bằng chứng 30/11/2026: Bản tài khoản chạy riêng ở local port 43179/43180, bản mặc định vẫn local-only. PWA cache giao diện, không cache API; `configure-accounts.mjs --hosting` chuẩn bị CSP đúng host. Đã deploy Vercel Preview trỏ Supabase staging riêng; preflight exact-origin CSP và PWA đạt. Xem cập nhật URL mới cuối tài liệu.

[DataService](../src/app/services/data.service.ts) · [Luồng ghi và Hoàn tác](../src/core/operations/operations.ts) · [Cấu hình Vercel](../vercel.json) · [Cấu hình service worker](../ngsw-config.json) · [Cấu hình chuyển hướng đăng nhập](https://supabase.com/docs/guides/auth/redirect-urls) · [Hàm Postgres trên Supabase](https://supabase.com/docs/guides/database/functions)

### 1.3. Chuyển dữ liệu cũ và thử khôi phục

1. Xuất JSON v1 từ từng trình duyệt đã dùng. Lưu bản sao có mã hóa bên ngoài thiết bị trước khi chuyển dữ liệu thật.
2. Dùng file mẫu để thử luồng nhập. Tái sử dụng Zod để kiểm tra nội dung, hiện số lượng việc có lịch, việc chưa xếp lịch, khoản chi và ghi chú. Yêu cầu xác nhận trước khi gửi dữ liệu lên tài khoản.
3. Giữ ID gốc. Thêm bản ghi chưa có và bỏ qua bản giống hệt. Nếu trùng ID nhưng nội dung khác, hiện cả hai bản để người dùng chọn. Thử gửi lại sau khi mất mạng và kiểm tra dữ liệu chỉ được ghi một lần.
4. Đăng nhập từ trình duyệt trống. Đối chiếu số lượng và mở một vài bản ghi của mỗi nhóm để kiểm tra ngày, giờ, số tiền và nội dung. Thử xuất và phục hồi bản sao vào môi trường thử nghiệm. Giữ dữ liệu cũ trên thiết bị cho đến khi đối chiếu xong.

[Luồng sao lưu hiện tại](../src/core/backup/backup.ts) · [Ca kiểm thử sao lưu](../tests/e2e/backup.spec.ts) · [Sao lưu Postgres trên Supabase](https://supabase.com/docs/guides/platform/backups)

## Mốc 2 · Mời dùng thử

- [x] **Tách dữ liệu trên thiết bị theo tài khoản.** Tách IndexedDB, bản nháp, Hoàn tác và hàng đợi gửi theo `user_id`. Khi đăng xuất hoặc đổi tài khoản, dừng tiến trình đồng bộ và đóng dữ liệu tài khoản cũ khỏi giao diện. Nếu còn thay đổi chưa gửi, cho người dùng giữ lại để gửi khi đăng nhập lại hoặc xuất bản sao trước khi rời.
  - Bằng chứng 30/11/2026: Database `sidekick-account-USER_ID`; outbox và undo cùng scope, draft/quick text có khóa user. Core, Angular và E2E đổi A → B → A với lệnh offline xác nhận không lẫn dữ liệu và gửi tiếp khi quay lại.
- [x] **Lưu offline và gửi lại an toàn.** Ghi bản sửa và lệnh chờ gửi trong cùng một giao dịch IndexedDB. Mỗi lệnh có ID riêng, để máy chủ nhận ra lần gửi lại sau khi mất kết nối và trả về kết quả cũ. Đồng bộ khi mở app, khi có mạng lại và khi bấm thử lại. Hiện rõ **Đã lưu trên máy**, **Đã đồng bộ** và **Cần xử lý**.
  - Bằng chứng 30/11/2026: Operations ghi data/outbox trong cùng transaction; RPC receipt theo `(user_id, command_id)` trả kết quả cũ. Test mất phản hồi sau khi server đã nhận đạt. PWA production lưu lúc offline thật, reload và tự gửi lại sau reconnect (có fallback chu kỳ 30 giây).
- [x] **Nhận thay đổi từ thiết bị khác.** Tải trạng thái máy chủ theo tài khoản rồi áp dụng lên dữ liệu cục bộ, giữ các bản đang chờ gửi. Bản ghi bị xóa trên máy khác phải biến mất sau đồng bộ. Nếu có bản sửa offline dựa trên bản ghi đã bị xóa, giữ bản sửa và hỏi trước khi tạo lại.
  - Bằng chứng 30/11/2026: Snapshot nhất quán ba bảng; giữ các ID có lệnh chờ, nhận xóa từ máy khác. Core test giữ bản sửa khi server xóa, xác nhận tạo lại dùng revision tombstone kể cả bản local cũ hơn nhiều phiên bản.
- [x] **Giữ hai bản khi có xung đột.** Nếu hai máy cùng sửa một Note, hiển thị bản trên máy chủ và giữ bản chỉnh sửa cục bộ để người dùng chọn. Hoàn tác sau đồng bộ là một lần ghi mới có kiểm tra phiên bản.
  - Bằng chứng 30/11/2026: Màn xung đột cho xem server và local; lựa chọn cho toàn bộ nhóm phụ thuộc được xác nhận và xuất bản sao local trước khi áp dụng. Core/E2E hai thiết bị mô phỏng đạt; undo là lệnh có ID và rev mới.
- [ ] **Kiểm thử trên điện thoại thật và máy tính.** Thử đổi tài khoản trong một trình duyệt, hai máy sửa cùng một Note, sửa offline rồi tải lại, mất mạng sau khi máy chủ nhận lệnh, xóa từ máy khác và hết phiên khi còn dữ liệu chờ gửi. Chỉ mở lời mời khi các ca này đạt.
  - Bằng chứng 30/11/2026: Đã đạt trên Chromium và WebKit, hai browser context, mô phỏng cảm ứng của bộ E2E hiện có; có ca mất phản hồi, offline reload, xóa từ xa, hết phiên còn queue và đổi tài khoản. Chưa có iPhone/Android thật; chưa gửi lời mời thật.

[Ca kiểm thử PWA hiện tại](../tests/e2e/pwa.spec.ts)

## Mốc 3 · Mở đăng ký công khai

- [ ] Bật đăng ký sau khi bản theo lời mời đã ổn. Thử xác minh email, gửi lại email và đặt lại mật khẩu bằng địa chỉ ngoài nhóm thử. Cấu hình SMTP production và giới hạn tần suất cho các luồng email.
  - Bằng chứng 30/11/2026: Diễn tập public local/Mailpit đạt trên hai engine: chặn đăng nhập chưa xác minh, resend, xác minh, reset ở trình duyệt khác; lời mời và đặt mật khẩu đạt. Local đóng signup lại sau diễn tập. SMTP/domain thật, địa chỉ ngoài nhóm và bật production còn chặn bởi quyền/cần xác nhận.
- [ ] Thêm **Xuất dữ liệu của tôi** và **Xóa tài khoản**. Khi xóa, xác nhận lại danh tính, xử lý dữ liệu gắn với tài khoản và thu hồi quyền truy cập. Giải thích dữ liệu nào được lưu trên máy chủ, dữ liệu nào còn trên thiết bị và thời hạn giữ bản sao lưu.
  - Bằng chứng 30/11/2026: UI xuất/xóa và nhập lại mật khẩu đã đạt E2E. Migration 002 kiểm tra AMR password gần đây; API test JWT refresh từ mật khẩu cũ bị chặn và JWT của tài khoản đã xóa không đọc/ghi được. Đã giải thích server/device/file riêng; thời hạn backup production chưa được cấu hình nên mục vẫn mở.
- [ ] Theo dõi lỗi đăng nhập, lỗi đồng bộ và lệnh chờ xử lý. Chỉ ghi mã lỗi và trạng thái kỹ thuật vào log. Thử khôi phục backup và chuẩn bị chế độ chỉ đọc để người dùng còn xem hoặc xuất dữ liệu khi đường ghi gặp sự cố.
  - Bằng chứng 30/11/2026: Migration 002 có telemetry chỉ mã kỹ thuật/số queue, test từ chối nội dung ngoài enum. `pg_dump`/`pg_restore` vào DB tạm đạt, kiểm tra Auth, ba bảng, receipts, rev, RLS với hai danh tính. Chỉ đọc vẫn xem/xuất, giữ queue và mở lại gửi tiếp đã đạt core/API. Chưa nối cảnh báo Auth/đồng bộ hosted và chưa diễn tập backup hosted vì thiếu project/quyền.
- [ ] Nếu cần tên hiển thị hoặc tùy chọn cá nhân, thêm `profiles` sau khi luồng khôi phục ba bảng chính đã ổn. Đưa ảnh giấy tờ và tệp đính kèm vào một hạng mục riêng có quyền truy cập và sao lưu tệp.
  - Bằng chứng 30/11/2026: Không phát sinh nhu cầu profiles/tệp đính kèm trong phạm vi này; giữ hạng mục tùy chọn ngoài triển khai, không thêm bảng hoặc quyền không cần thiết.

[Cấu hình email Supabase](https://supabase.com/docs/guides/auth/auth-smtp) · [Phạm vi sao lưu Supabase](https://supabase.com/docs/guides/platform/backups)

## Kết quả chuyển dữ liệu mẫu (1.3)

- [ ] Dữ liệu cá nhân thật: chưa nhập, chưa xóa bản cũ; cần chủ dự án xuất và lưu bản mã hóa rồi xác nhận trước khi chuyển.
- [x] Fixture JSON v1: `tests/accounts/fixtures/v1.json` có đủ hai loại việc, khoản chi VND và Note; preview hiện số lượng trước khi gửi, giữ ID. Core kiểm tra ID khác nội dung cần chọn; giống nhau bỏ qua; nhập lại không nhân đôi.
- [x] Trình duyệt trống lấy đủ dữ liệu từ Supabase local; E2E xuất JSON đối chiếu ID và nội dung Note. Core đối chiếu toàn bộ bản ghi cả ba bảng, gồm ngày/giờ/tiền, sau xuất và phục hồi vào database trống.
- [x] Phục hồi database thử nghiệm riêng: `tests/database/restore.test.mjs`; không khôi phục đè lên nguồn và không dùng dữ liệu thật.

## Trạng thái nghiệm thu ngày 30/11/2026

| Mốc | Kết quả kiểm chứng | Trạng thái phát hành |
| --- | --- | --- |
| Dùng riêng | Khôi phục bốn nhóm trên trình duyệt trống đạt ở local và Vercel Preview + Supabase hosted staging | Chưa hoàn tất toàn bộ checklist/phát hành: cần tài khoản chủ, email khôi phục và vận hành hosted |
| Mời dùng thử | Nhiều tài khoản, nhập/gửi lại và offline đạt trên Preview Chromium/WebKit; các ca hết phiên có bằng chứng local | Chưa hoàn thành mốc: thiếu SMTP/hộp thư thử và thiết bị thật; chưa gửi lời mời thật |
| Mở công khai | Diễn tập tự đăng ký/email/reset/xuất/xóa, backup và chỉ đọc đạt trên local | Chưa hoàn thành mốc: thiếu SMTP, chính sách backup và cảnh báo hosted; production chưa mở signup |

Không đánh dấu hoàn thành toàn bộ mốc chỉ dựa trên test local. Các mục chưa đánh dấu ở trên ghi rõ phần đã làm và phần còn chặn. Quy trình cấu hình, khôi phục và chuyển mốc nằm trong [hướng dẫn vận hành](07-van-hanh-tai-khoan.md).

## Kiểm tra đã chạy

| Kiểm tra | Kết quả đã xác minh | Môi trường |
| --- | --- | --- |
| `npm run lint` | Đạt | Repo hiện tại |
| `npm run test:core` | 127/127 | Vitest + fake-indexeddb |
| `npm test -- --watch=false` | 8/8 | Angular/Vitest |
| `npm run build` | Đạt; initial bundle 488,45 kB, dưới budget 500 kB | Production build local |
| `npm run test:database` | 14/14, gồm cooldown email 429, giới hạn ghi, RLS/API và restore | Supabase local + Postgres 17 |
| `npm run test:accounts` | 20/20, gồm khôi phục bản nháp đúng màn hình sau reload | Chromium và WebKit + Auth/PostgREST/Mailpit local |
| `npm run test:account-pwa` | 1/1; offline thật, reload, reconnect và máy mới | Chrome + service worker production |
| `npx playwright test` | 116/116; sau build cuối chạy lại drag/theme/PWA 15/15, riêng kéo biên ngày lặp 5/5 | Chromium, WebKit, production PWA |
| `npm run verify:private` | Đạt sau diễn tập cuối: API từ chối signup với `signup_disabled` | Supabase local |

Đã đi qua điểm kiểm tra API hai tài khoản trước khi kiểm chứng luồng tài khoản và nhập JSON. Các ca lỗi được tái hiện, sửa và chạy lại: lỗi localStorage không được chặn bản cục bộ; test kéo phải đưa lưới vào màn hình và đợi bố cục sau cuộn; tọa độ thả ngoài viewport bị ứng dụng hủy đúng quy tắc; request của queue cũ phải giữ token của chủ queue; mở lại bản nháp phải hoàn tất điều hướng trước khi bật guard form.


## Đợt nghiệm thu hosted staging · 30/11/2026

**Trạng thái mới nhất: Supabase hosted staging đã áp dụng đủ hai migration, đạt nghiệm thu quyền qua API và đã có Vercel Preview.** Xem bảng nghiệm thu Preview ở cuối tài liệu. Kết quả chỉ áp dụng cho `sidekick-staging` (`fcnosvzmzwtqlufpbelr`); production SideKick không thay đổi.

### Kiểm tra quyền ban đầu — trước khi repo được liên kết

Bảng sau giữ lịch sử blocker của lượt trước. Quyền Supabase và liên kết project đã được cấp sau đó; xem kết quả mới nhất bên dưới.

| Nguồn kiểm tra | Kết quả thực tế | Hệ quả |
| --- | --- | --- |
| `npx supabase projects list -o json` | `Access token not provided` | Chưa đọc được danh sách project hosted hoặc áp dụng migration |
| `npx vercel whoami` | `Logged out` | Chưa đọc được project/environment hoặc deploy Preview có chủ sở hữu |
| Biến môi trường của phiên | Không có tên biến Supabase, Vercel, staging, SMTP hoặc dịch vụ cảnh báo | Chưa có target/secret được cấp quyền; không ghi giá trị secret vào tài liệu |
| Liên kết repo | Không có `.vercel/project.json` và `supabase/.temp/project-ref` | Không suy đoán project staging từ production |
| Trình duyệt được kết nối | Không có browser/app được cung cấp cho phiên | Không có session dashboard hoặc điện thoại thật để dùng thay CLI |
| Kết nối dịch vụ | Tìm thấy Supabase và Vercel có thể kết nối; trạng thái kiểm tra là chưa cài/kết nối | Đã đề nghị kết nối, chưa có bằng chứng kết nối thành công |

### Checklist chỉ dành cho hosted

- [x] Xác nhận đầy đủ Supabase staging và Vercel Preview tách biệt production.
  - [x] Supabase: file liên kết và danh sách hosted khớp tên `sidekick-staging`, ref `fcnosvzmzwtqlufpbelr`, trạng thái `ACTIVE_HEALTHY`. Tất cả lệnh ghi ghim rõ ref này.
  - [x] Vercel project `sidekick` trong team `minh-nt`, deployment `dpl_D9E7HVWHPtULLXQe186h9GTJ1jyo` có target `preview`, `READY`; config/API ghim Supabase staging. Đối chiếu production target, bốn alias và bảo vệ trước/sau: không đổi; xem `vercel-production-unchanged.json`.
- [x] Áp dụng `202611300001_accounts.sql`, rồi `202611300002_sync_controls.sql` trên hosted staging. Dry-run chỉ có hai file này; `db push --remote=fcnosvzmzwtqlufpbelr --skip-vault --yes` thành công đúng thứ tự. Ledger và `migration list` đều xác nhận `202611300001`, `202611300002`. SQL chỉ đọc và test hosted xác minh schema, PK `(user_id,id)`, RLS, policy, quyền bảng và bốn RPC. Digest nguồn và kết quả nằm trong [bằng chứng JSON](reviews/staging/fcnosvzmzwtqlufpbelr-rls.json).
- [x] Deploy Angular Preview; preflight 5/5 trên URL thật xác minh `environment: staging`, đúng ref/publishable key và CSP. Auth Site URL/redirect đúng URL Preview, config diff 0 update; signup vẫn đóng. Bằng chứng `vercel-preview-deployment.json`, `vercel-preview-preflight.json`.
- [x] Hai tài khoản thử qua **API hosted thật**: `npm run test:hosted-rls` đạt 8/8 (7 nhóm kiểm tra và test tổng). Trên cả `tasks`, `expenses`, `notes`, A đọc và tạo/sửa/xóa dữ liệu của mình qua đường ghi RPC; đọc dữ liệu B trả rỗng, ghi trực tiếp/giả owner bị chặn (`42501`/`22023`), sửa/xóa bản chỉ thuộc B bị chặn (`40001`), bản B giữ nguyên. Anon bị chặn; rollback nguyên tử và receipt chống ghi trùng đạt. Không dùng mock hoặc tài khoản service-role cho thao tác dữ liệu A/B.
- [x] Signup hosted đóng: phát hiện `disable_signup: false` lúc đầu; config diff xác nhận chỉ cập nhật `auth.enable_signup: true → false`. Push cấu hình tối thiểu giữ nguyên 11 thuộc tính không khai báo. API `/auth/v1/settings` xác nhận `disable_signup: true`, `mailer_autoconfirm: false` trước và sau test.
- [x] Hai tài khoản thử qua **UI hosted**: Chromium và WebKit đăng nhập A/B, dữ liệu và queue của A không xuất hiện ở B, B tạo Note riêng; A đăng nhập lại vẫn lấy đúng dữ liệu. Xem báo cáo Preview cuối tài liệu.
- [x] JSON v1: Chromium/WebKit hiện số lượng cả bốn nhóm trước khi ghi; API đã nhận lệnh rồi phản hồi bị ngắt, gửi lại không trùng; nhập lại bỏ qua cả 4 bản giống. Trình duyệt trống đăng nhập, xuất JSON đối chiếu ID, ngày/giờ, 45.000 VND và Note. Đây là phục hồi dữ liệu tài khoản, không phải restore backup database hosted.
- [x] Offline/reload/reconnect và đổi tài khoản: 3/3 bài Preview chính đạt. Xung đột hai phiên giữ cả bản máy chủ/bản cục bộ, chọn giữ bản sửa và nhận xóa từ phiên khác: 2/2 trên Chromium/WebKit. Xem `vercel-preview-browser.json` và `vercel-preview-consistency.json`. Đây là Playwright, không phải thiết bị thật.
- [ ] SMTP staging và hộp thư thử được phép sử dụng: nhận reset/xác minh; kiểm tra redirect và cooldown. Chưa có thông tin SMTP/hộp thư được cấp quyền; không gửi email Internet.
- [ ] Backup hosted phục hồi vào project/branch thử nghiệm riêng: ghi nguồn backup, target, thời điểm và so sánh fixture/schema/RLS/receipts. Bằng chứng `pg_dump`/`pg_restore` local trước đó không thay thế mục này.
- [ ] Cảnh báo lỗi thực sự được nhận ở đích thử được cấp quyền: chưa có đích/người nhận.
  - [x] Readonly hosted: bật `private.controls` thật, xem/xuất cả dữ liệu đồng bộ và bản chờ, API không nhận ghi, telemetry xuất hiện, phục hồi giá trị cũ và queue gửi một lần. Chromium/WebKit đạt 2/2; `vercel-preview-operations.json`.
- [ ] Thiết bị thật: iPhone/Android và máy tính được cấp quyền. Chưa chạy; các test Playwright trước đó là local, không phải thiết bị thật.

### Phần độc lập đã chuẩn bị trong repo

- `npm run prepare:staging` tạo source package ở `tmp/staging-release-*`, chỉ bật tài khoản staging/private, ghim đúng project và CSP, giữ cấu hình checkout hiện tại; không mang `.env`, `.vercel`, `.git`, auth CLI hay credential DB vào package. Không tự deploy.
- `npm run verify:staging` kiểm tra HTTPS/CSP, cấu hình đã deploy, signup server đóng, anon bị chặn và PWA không cache API. Thiếu target/quyền truy cập thì thất bại; không báo đạt hosted từ fixture hoặc trang đăng nhập Vercel.
- Sửa `configure-accounts.mjs`: từ chối URL hosting không hợp lệ trước khi ghi bất kỳ cấu hình nào; chặn credentials/query/path trong Supabase URL.
- `npm run test:staging-tools`: **7/7 đạt bằng fixture local**, gồm lỗi ghi đè trước validation, staging/production bị trộn, secret không được ghi ra lỗi, signup/CSP sai và package chứa credential. Đây là bằng chứng công cụ, không phải nghiệm thu hosted.
- Các test local cũ vẫn giữ chốt `127.0.0.1`; không đổi chúng để chạy thao tác dọn fixture lên database từ xa.

Quyền Supabase staging và Vercel đã được cấp, dùng cho migration/API và Preview. Đối với phần phát hành còn lại, vẫn cần target phục hồi riêng, SMTP/hộp thư thử, đích cảnh báo và thiết bị thật nếu có. Đặt bí mật trong cấu hình môi trường hoặc kết nối được cấp quyền, không gửi giá trị vào chat.

Kiểm tra bổ sung trong đợt chuẩn bị: lint và build production local đạt; source package staging với target fixture build độc lập đạt và account config/CSP của checkout giữ nguyên theo đối chiếu byte; `supabase/verification/staging.sql` chạy thành công trong transaction `READ ONLY` trên Postgres local. Các kết quả này không nghiệm thu deployment hay database hosted.

### Kết quả lượt áp dụng migration và kiểm tra API hosted

- Target: `sidekick-staging` / `fcnosvzmzwtqlufpbelr`, endpoint `https://fcnosvzmzwtqlufpbelr.supabase.co`. Đây là URL dịch vụ database/Auth, không phải URL giao diện staging.
- CLI ghi nhãn nhánh chính của project là `production`; target vẫn là đúng project staging được chỉ định. Không có lệnh ghi vào project hoặc deployment production SideKick.
- Trước áp dụng: ba bảng nghiệp vụ chưa tồn tại, ledger chưa ghi hai migration. Sau áp dụng: ledger đủ hai version; ba bảng bật RLS, anon không có quyền, authenticated chỉ SELECT trực tiếp; ghi qua RPC có owner/CAS.
- Bộ test hosted riêng không bỏ chốt localhost của các test cũ; chỉ chấp nhận liên kết đúng ref và metadata đúng tên project. Khóa quản trị chỉ dùng trong tiến trình Node để tạo/dọn hai user fixture; phiên A/B dùng publishable key và access token của chính user. Không lưu hoặc in key/password/token. Không gửi email thử ra Internet.
- Hai user fixture được tạo riêng với nội dung giả và đã dọn. Truy vấn SQL chỉ đọc sau dọn xác nhận 0 user và 0 bản ghi còn lại của hai user trong ba bảng, `private.commands`, `private.versions`; các tài khoản/dữ liệu khác không bị dọn.
- Lint đạt. Không thay đổi code ứng dụng hoặc hai file migration trong lượt này; không cần đánh dấu các mốc frontend/SMTP/backup/thiết bị đã đạt.

Kiểm tra chốt sau nghiệm thu: `db push --dry-run --skip-vault` trả `upToDate: true`, danh sách migration chờ rỗng; `migration list` khớp cả hai version local/remote; `config diff` có `update: 0`, chỉ còn 11 thuộc tính remote không khai báo được giữ nguyên.


### Vercel Preview đã nghiệm thu · 30/11/2026

**URL:** https://sidekick-cxaejomrh-minh-nt.vercel.app — team `minh-nt`, project `sidekick`, deployment `dpl_D9E7HVWHPtULLXQe186h9GTJ1jyo`, target `preview`, `READY`. Preview yêu cầu đăng nhập Vercel của team; không mở truy cập công khai. Supabase staging ref vẫn là `fcnosvzmzwtqlufpbelr`, signup đóng.

| Kiểm tra trên đúng URL Preview | Kết quả | Bằng chứng |
| --- | --- | --- |
| Angular build / Node 24, URL/key staging, CSP chính xác, Auth Site URL/redirect đúng địa chỉ Preview | Đạt; preflight 5/5, config diff 0 update | [deployment](reviews/staging/vercel-preview-deployment.json), [preflight](reviews/staging/vercel-preview-preflight.json) |
| Đăng nhập, JSON v1, mất phản hồi sau commit rồi gửi lại, nhập lặp, trình duyệt trống đối chiếu đủ 4 nhóm, xuất JSON | Đạt Chromium và WebKit | [báo cáo từng ca](reviews/staging/vercel-preview-browser.json) |
| Ghi khi API mất kết nối, tải lại giữ queue, A → B → A cùng trình duyệt | Đạt Chromium và WebKit; dữ liệu/queue không sang tài khoản khác | Cùng báo cáo trên |
| Ghi khi ngắt mạng trình duyệt, reload offline, reconnect, máy trống lấy lại Note | Đạt Chrome + service worker; không dùng mock API hoặc SW | Cùng báo cáo; [hash PWA](reviews/staging/vercel-preview-pwa-assets.json) |
| Hai phiên sửa cùng Note, giữ cả hai bản khi xung đột, chọn bản cục bộ rồi nhận xóa từ phiên kia | Đạt Chromium và WebKit, 2/2 | [báo cáo hai phiên](reviews/staging/vercel-preview-consistency.json) |
| Production target, 4 alias, cấu hình bảo vệ | Giữ nguyên so với trước deploy | [đối chiếu](reviews/staging/vercel-production-unchanged.json) |
| Máy tính tương tác trực tiếp, iPhone/Android thật | Chưa chạy, không có thiết bị được cấp quyền | Playwright desktop không thay thế bằng chứng này |
| SMTP staging / hộp thư thử | Chưa chạy, chưa có sender/domain và hộp thư được cấp quyền | Không gửi email Internet |

**Kiểm thử lượt này:** 3/3 luồng Preview chính + 2/2 ca hai phiên, `test:staging-tools` 9/9, lint đạt; Vercel build production của Angular đạt. Kết quả core/Angular/E2E local phía trên là bằng chứng lịch sử, không đổi nhãn thành hosted.

**Lỗi đã sửa và chạy lại:** Toolbar chèn HTML khiến hash shell khác manifest, sửa bằng `VERCEL_PREVIEW_FEEDBACK_ENABLED=0` chỉ trong gói Preview rồi redeploy; hash và offline reload đạt. Test PWA đợi toàn bộ asset cache cài xong trước offline; test mất phản hồi đợi server commit thực sự; test hai phiên đợi nội dung revision mới sau pull trước khi xóa. Các lỗi timing của test không được tính là đạt trước khi chạy lại thành công. Các suite local vẫn giữ chốt localhost.

Các fixture dùng email giả `example.test`, không gửi email xác minh. Admin chỉ tạo/dọn fixture, thao tác dữ liệu dùng user A/B. Link kiểm thử bảo vệ chỉ cấp riêng deployment, đã xác minh không còn cấp phiên, không tạo bypass cấp project; xem [dọn quyền tạm](reviews/staging/vercel-preview-access-cleanup.json). Không nhập dữ liệu cá nhân, gửi lời mời thật hoặc thay đổi production.

**Chưa đánh dấu mốc phát hành hoàn tất:** SMTP/reset email thực nhận, restore backup hosted vào target riêng, cảnh báo thật/readonly hosted và thiết bị thật vẫn chưa có bằng chứng. Trình duyệt trống khôi phục 4 nhóm từ tài khoản đã đạt, nhưng không thay thế khôi phục backup Postgres. Cần tài khoản chủ được cấp đúng cách trước phát hành riêng. Chi tiết tái triển khai và vận hành nằm ở [tài liệu 07](07-van-hanh-tai-khoan.md).

Chốt dọn fixture: SQL chỉ đọc xác nhận `remaining_preview_users: 0`, hai migration giữ nguyên, server không ở readonly. Có một fixture giả còn lại từ lượt PWA ban đầu bị gián đoạn; đã xác minh ID/email/thời điểm trước khi dọn riêng fixture đó. Xem [bằng chứng dọn fixture](reviews/staging/vercel-preview-fixture-cleanup.json).


## Tiếp tục hoàn thiện phát hành · 30/11/2026

**Preview hiện hành:** https://sidekick-av4rfkbhm-minh-nt.vercel.app — deployment `dpl_Ev7m1e4wvzbmbacdHhKgKeegg5tB`, cùng Vercel project `sidekick`/team `minh-nt`, target Preview, signup server vẫn tắt. Preview `cxaejomrh` ở các báo cáo trước là lịch sử; không còn là redirect Auth hiện hành. Production giữ URL `https://sidekick-vn.vercel.app` và các alias cũ.

- [x] Kiểm tra lại quyền thực tế: CLI hoạt động; danh sách Supabase chỉ có `sidekick-staging` (`fcnosvzmzwtqlufpbelr`) và `fc-chep-chep` (`gbjtvclrciqgiwvsutto`). Không coi project thứ hai là production SideKick. Vercel project hiện có không có env cấp project; production endpoint `/account-config.json` trả HTML SPA fallback, không có bằng chứng production đang dùng tài khoản. [Audit](reviews/staging/release-access-audit.json).
- [x] Sửa lỗi telemetry phát hiện từ hosted: `void client.rpc(...)` không thực thi builder lazy. `AccountTransport.report()` nay chờ request, ghim token owner và hấp thụ lỗi mạng; test Angular kiểm tra request được thực thi và không gây unhandled rejection.
- [x] Deploy lại Preview bản sửa, Auth Site URL/allowlist đúng URL mới; config diff sau push 0 update, CSP/key/ref/signup/hash PWA đạt preflight. Không đổi setting bảo vệ/alias production.
- [x] Chỉ đọc hosted **2/2 Chromium/WebKit**: bật/tắt server control thật trong `try/finally`, giữ bản chờ, đọc/xuất vẫn được, RPC từ chối ghi, ghi sự kiện readonly vào database thật; sau phục hồi control, queue gửi thành công không trùng. [Report](reviews/staging/vercel-preview-operations.json).
- [x] Bổ sung diễn tập **backup nguồn hosted → database local mới**, chạy `npm run test:hosted-restore-local`: pg_dump từ staging có Auth, đủ 4 nhóm, schema/private/receipt/version; pg_restore thành công, kiểm tra RLS theo hai danh tính SQL. Target local đã drop, hai fixture nguồn đã dọn, không restore đè nguồn. [Report/digest archive](reviews/staging/hosted-source-restore-local.json).
- [ ] Backup/PITR hoặc restore-to-new-project hosted: `backups list` trả rỗng, `pitr_enabled=false`, không có branch/đích hosted được cấp quyền. Bài nguồn hosted → local bên trên **không** chứng minh Auth HTTP login hoặc restore trên hosted target. Chưa tạo tài nguyên trả phí.
- [x] Chuẩn bị kiểm tra sức khỏe kỹ thuật và chốt không gửi khi chưa có đích được phép: `npm run check:staging-health`; đọc SQL aggregate 10 phút, không chứa email/user ID/nội dung/token. Test công cụ **11/11**, gồm authorization đích gửi và lỗi mạng. Đã chạy đọc hosted, không gửi thông báo. [Kết quả dry-run](reviews/staging/staging-health-dry-run.txt).
- [ ] Cảnh báo thực nhận và lịch giám sát hosted/Auth: thiếu đích được cấp quyền và người xác nhận. Telemetry có hàng không đồng nghĩa cảnh báo đã đến.
- [ ] SMTP/hộp thư thử: probe config **chỉ đọc** khớp `smtp.enabled=false`, host/sender trống; không có credential SMTP/đích cảnh báo trong env hoặc Supabase secret được liệt kê. Chưa gửi email Internet. Cần cấu hình dịch vụ và địa chỉ được phép gửi trước reset end-to-end.
- [x] Chuẩn bị [kịch bản điện thoại và gói duyệt Production](08-nghiem-thu-thiet-bi-va-phat-hanh.md), gồm cài PWA, offline đóng/mở lại và đối chiếu máy tính, rollback đúng project/deployment, dữ liệu thật, bản mời và mở signup có xác nhận riêng.
- [ ] Thiết bị thật: chờ chủ dự án thực hiện kịch bản và trả mẫu máy/OS/browser/kết quả. Không dùng Playwright thay cho bước này.
- [ ] Production: chờ xác định project Supabase riêng, email chủ và cấu hình SMTP/backup/cảnh báo; chưa có thay đổi đầu tiên để xin duyệt cụ thể. Không dùng staging hoặc `fc-chep-chep` thay thế.

**Các mốc vẫn chưa hoàn tất:** dùng riêng còn thiếu nghiệm thu email/vận hành/thiết bị và Production được xác nhận; mời còn thiếu nhóm người nhận được duyệt và phản hồi; công khai còn thiếu SMTP, restore hosted, giám sát và xác nhận mở signup. Không nhập dữ liệu thật, gửi lời mời thật, tạo tài nguyên trả phí hoặc bật signup. Yêu cầu các đầu vào bên ngoài đã được gom thành một câu hỏi; các quyết định này không được suy ra từ quyền CLI.


### Chốt kiểm chứng sau sửa telemetry

| Kiểm tra lượt tiếp tục | Kết quả | Phạm vi |
| --- | --- | --- |
| Lint, định dạng, `git diff --check` | Đạt | Repo |
| Core / Angular | 127/127 · 9/9 | Local; Angular có regression telemetry lazy/token owner/lỗi mạng |
| Production build Angular | Đạt, initial 488,41 kB | Artifact local và Vercel Preview, không deploy Production |
| E2E nền | 116/116 | Chromium, WebKit, PWA production build local |
| Test công cụ staging | 11/11 | Guard target, package, PWA hash, cookie scope, monitor không lộ nội dung và quyền đích gửi |
| RLS/API hosted chạy lại | 8/8 | `fcnosvzmzwtqlufpbelr`, ledger vẫn 001/002 |
| Preview mới | 7/7 ca có lần chạy cuối đạt | 5 ca tài khoản/offline/xung đột + 2 readonly/telemetry; [báo cáo tổng hợp](reviews/staging/vercel-preview-final.json) dẫn cả báo cáo gốc và lần chạy lại |
| Backup nguồn hosted phục hồi local | Đạt | Auth/schema/4 nhóm/receipt/rev/RLS A/B; không phải hosted-target/PITR |

WebKit có lần lỗi vì locator “Danh sách” khớp cả màn cũ và Note trong lúc chuyển route; đã scope đúng “Danh sách ghi chú”. Một lần retry còn chờ đăng nhập ở mốc 5 giây, đã đặt riêng ngưỡng 30 giây cho hosted login, chạy lại đạt. Không đổi giới hạn server hoặc hạ bảo vệ để làm test qua. Báo cáo gốc giữ thất bại, [tổng hợp](reviews/staging/vercel-preview-final.json) ghi rõ dùng lần chạy thành công mới nhất từng ca; không ghi cả bộ lần đầu là đạt.

[Validation](reviews/staging/release-validation.json) và [đối chiếu production cuối](reviews/staging/vercel-production-unchanged.json). Preview mới vẫn cần đăng nhập Vercel; link kiểm thử tạm không còn cấp phiên sau khi dọn. [Dọn quyền](reviews/staging/vercel-preview-access-cleanup.json). Không có lời mời/email Internet được gửi trong lượt này.

| Mốc phát hành sau lượt này | Trạng thái thực tế |
| --- | --- |
| Dùng riêng | Chưa phát hành Production; staging thêm readonly/telemetry và backup nguồn hosted → local đã đạt. Chờ SMTP/hộp thư, target restore hosted, thiết bị, ref production/email chủ và xác nhận lần ghi Production đầu tiên. |
| Mời dùng thử | Chưa hoàn tất; signup vẫn đóng, chưa có danh sách người nhận được duyệt hoặc phản hồi thử nghiệm. |
| Đăng ký công khai | Chưa hoàn tất; chưa bật signup, còn SMTP/restore hosted/cảnh báo thực nhận/chính sách backup và xác nhận mở công khai. |

Trạng thái cuối đã kiểm chứng: [SQL chỉ đọc](reviews/staging/release-final-state.json) cho thấy 0 user/0 bản ghi fixture và `read_only=false`; [link tạm](reviews/staging/vercel-preview-access-cleanup.json) không còn cấp phiên, file cookie đã xóa, truy cập Preview không có phiên trả 302 về đăng nhập Vercel. Production và cả bốn alias giữ nguyên theo report cuối.


## Chuẩn bị nghiệm thu iPhone thật · 30/11/2026

Chủ dự án xác nhận dùng iPhone; mẫu máy/iOS và kết quả thực chạy còn chờ. Preview `https://sidekick-av4rfkbhm-minh-nt.vercel.app` đã kiểm tra lại READY/target Preview. Đã tạo **một tài khoản giả riêng được giữ có chủ đích**, seed đủ bốn nhóm qua user API, signup vẫn đóng, không gửi email. File đăng nhập chỉ ở `tmp/iphone-pwa/` mode 0600/thư mục 0700, không lưu secret trong checklist. Kết quả “0 fixture” của lượt trước là lịch sử, không áp dụng sau lần cấp tài khoản iPhone này.

Đã kiểm tra tài khoản mới qua giao diện Preview bằng Playwright Chrome context trống: đăng nhập, xuất JSON, đủ ID bốn nhóm và khoản chi 45.000 VND. Link bảo vệ tạm riêng deployment đã thu hồi ngay sau kiểm tra; người thử dùng đăng nhập Vercel của team. Chưa tương tác iPhone thật và chưa đánh dấu ca offline đạt. [Report chuẩn bị](reviews/staging/iphone-pwa-preparation.json).

Đã bổ sung công cụ quan sát server chỉ đọc `scripts/check-iphone-test.mjs`: giữ riêng phiên quan sát, signout scope local, không đăng xuất điện thoại; báo số lượng và phần tăng so baseline, không in token/password/nội dung. [Report server](reviews/staging/iphone-server-observation.json) ban đầu có 1 việc có lịch, 1 chưa lịch, 1 chi, 1 Note, chưa có bản thêm. Report server không chứng minh iPhone đã đóng/mở offline.

Kịch bản iPhone cụ thể và mẫu trả kết quả ở [tài liệu 08](08-nghiem-thu-thiet-bi-va-phat-hanh.md). Giữ tài khoản/dữ liệu giả tới khi đối chiếu xong; không dọn nhầm bằng cách xóa hàng loạt user `example.test`. Các thông tin Production, đích restore hosted, SMTP và cảnh báo sẽ do chủ dự án bổ sung sau; không hỏi lại hoặc thay đổi những môi trường đó trong lượt chuẩn bị iPhone. Các mốc phát hành giữ mở.

### Kiểm thử PWA tự động trên Preview

Ngày 30/11/2026, Chromium ở kích thước màn hình điện thoại và WebKit mô phỏng iPhone 13 đều đạt. Khi ngắt mạng trình duyệt, test tạo Note, việc chưa xếp lịch và khoản chi 12.345 VND, tải lại và đóng rồi mở trang trong cùng hồ sơ trình duyệt khi vẫn offline. Khi có mạng lại, API staging trả đúng một bản ghi mỗi loại. Một hồ sơ trình duyệt mới đăng nhập và thấy đủ ba bản ghi. [Kết quả Playwright](reviews/staging/vercel-preview-iphone-emulation.json).

Ca cài từ Safari vào màn hình chính và đóng hẳn ứng dụng trên iOS vẫn chờ thiết bị thật. Lint và 11 ca kiểm thử công cụ staging đạt. Có thể tiếp tục chuẩn bị SMTP staging và luồng đặt lại mật khẩu khi có hộp thư thử được cấp quyền.


## Đợt khách/menu và ưu tiên dùng riêng · 01/12/2026

Theo phản hồi chủ dự án trong lượt này: ưu tiên bản dùng riêng qua email, tiếp tục nghiệm thu Preview và giữ Production hiện tại. Google OAuth để sau. Chủ dự án sẽ bổ sung Supabase production, email chủ và SMTP; đích restore hosted và cảnh báo thực nhận thuộc mốc sau. Các mốc 2/3 chưa được nghiệm thu hoặc mở phát hành.

| Hạng mục | Bằng chứng hiện hành |
| --- | --- |
| Preview | [https://sidekick-7e4zl24k9-minh-nt.vercel.app](https://sidekick-7e4zl24k9-minh-nt.vercel.app), deployment `dpl_HuZmEPnvZTYvuqh3AmLoqSd3v4Kf`, cùng project Vercel `sidekick` |
| Database | `sidekick-staging`, ref `fcnosvzmzwtqlufpbelr`; migration 001/002/003; signup server đóng; Google provider chưa bật |
| Source | SHA-256 `c375ee93b932e62452859616102d4c00aae606a1ae06652ab790d8d26ce9a007`; Git base `daa1af41bac7173fa51f12c97ea383ec2d4f3f6c` cộng workspace được giữ nguyên; không đổi branch/index hoặc push |
| Gói dựng lại | `tmp/releases/guest-preview-c375ee93b932e624.tar.gz`, SHA-256 `4de0fa95a96b05dc05ac466415bcbaa3073e1adf6389b816968fabc971c780d3`; manifest và ba SQL migration nằm trong gói, không có credential quản trị |
| Khách/menu | Vào thẳng màn trống; ☰/Menu trên desktop/mobile; chủ động Đăng nhập/Đăng ký theo môi trường; chặn trước nhập; hủy trả focus; email tiếp tục đúng form/ngày/giờ |
| Cách ly | Đóng DB cũ, không nạp draft/quick khách; xóa trạng thái form/quick theo scope; kết quả đọc backup muộn từ A bị bỏ sau khi đổi B; queue vẫn được giữ riêng để gửi lại đúng A |
| iPhone thật | Đã giữ nguyên tài khoản/ID/baseline, cập nhật URL trong file riêng tư; chờ chủ dự án thử. Playwright WebKit/iPhone viewport không thay thiết bị thật |
| Production | Giữ `https://sidekick-vn.vercel.app`, deployment baseline `dpl_9brqZgqTDkD4iRmtoTNQ8iSQEFX9`; chưa ghi production, nhập thật, gửi email/lời mời thật hoặc bật signup |

Bộ local đầy đủ nền đã đạt 28/28; sau các chỉnh sửa cuối chạy lại 10 ca liên quan trên hai engine, gồm delayed-read A→B. Callback OAuth được diễn tập bằng provider mô phỏng, gồm trở về root allowlist, phục hồi màn/ngày, tiếp tục đúng thao tác một lần và hủy không mở form. Chưa có bằng chứng Google thật hoặc liên kết email; giữ Google tắt theo ưu tiên mới.

Lint đạt; core 127; Angular 11; database/API 15 (gồm AMR OAuth gần đây, chặn token refresh/AMR cũ/future timestamp và thiếu Google identity); staging-tools 12 (gồm khóa/chống lặp/thử lại/phục hồi cảnh báo); hosted RLS A/B 8. E2E local 116 đã đạt; sau thay Router chạy lại 27 ca app/backup/quick/PWA, sau scope reset chạy lại 10 ca quick. Build initial 494,45 kB, dưới budget 500 kB. Log tạm nằm trong `tmp/playwright/guest-*.log`.

Kết quả hosted cuối và mức kiểm chứng từng engine được ghi ở [báo cáo nghiệm thu](reviews/staging/guest-release-acceptance.md). Không dùng các report deployment cũ hoặc test thất bại trung gian làm bằng chứng cho deployment cuối. Bản sao hosted→local mới đạt; SMTP thật, hosted→hosted, lịch giám sát và cảnh báo thực nhận còn mở. Nguồn Auth error/warn đã đọc được và bộ chống gửi lặp đã test bằng fixture; chưa gửi đến đích thật.

Hosted Preview cuối đạt **12/12**, gồm Chromium/WebKit desktop/mobile và hai ca PWA offline/reopen/reconnect. [Report từng engine](reviews/staging/guest-preview-acceptance.json). Signup staging vẫn đóng; không có thao tác Production.


## Cập nhật sau phản hồi về Vercel · 01/12/2026

Chủ dự án không thực hiện ca iPhone trên Preview đang yêu cầu đăng nhập Vercel và yêu cầu tiếp tục chốt các bước độc lập. **Hoãn iPhone thật**, không ghi đạt hoặc yêu cầu thử lại trong bước hiện tại. Điều này không cấp quyền thay bảo vệ Vercel, ghi Production hoặc suy rộng kết quả Playwright thành thiết bị thật.

Đã kiểm tra lại archive/source/migration khớp phiên bản đã nghiệm thu và dry-run staging không có migration còn thiếu. [Gói chuẩn bị phát hành riêng](reviews/staging/private-release-packet.md) chốt thứ tự đọc target → backup → artifact production riêng → duyệt lần ghi đầu → smoke test giả → xác nhận nhập thật. Production và alias vẫn ở baseline cũ. Danh sách project được cấp quyền hiện chưa có production SideKick được chủ dự án chọn; còn chờ ref production, email chủ và SMTP/hộp thư thử. Gói này chưa thể được coi là duyệt triển khai Production.


## Yêu cầu mới · website có đăng nhập/đăng ký công khai

Chủ dự án yêu cầu đồng bộ với repo/project Vercel cũ và dùng trên URL chính: khách xem giao diện, nhập dữ liệu yêu cầu đăng nhập/đăng ký. Đã xác nhận URL chính không yêu cầu Vercel login và GitHub main đang ở bản cũ `dfb1786`; source tài khoản là hậu duệ nên có thể tích hợp mà không ghi đè lịch sử. Hướng phát hành mới và các đầu vào backend/SMTP nằm trong [gói công khai](reviews/staging/public-release-handoff.md). Không tiếp tục coi ưu tiên “giữ bản riêng” ở các cập nhật trước là yêu cầu cuối cùng. Google vẫn tắt; chưa chọn backend Production hoặc SMTP thì chưa đẩy cấu hình tài khoản lên Production.


## Lần yêu cầu triển khai công khai · 01/12/2026

Đã xác minh organization Supabase đang ở Free và thử tạo `sidekick-production` không nâng cấp trả phí. API từ chối HTTP 400 `free_project_limit`: chủ tài khoản đã có đủ hai project active. Không đổi/xóa/pause project hiện có. Auth staging chưa có SMTP host/sender nên chưa thể gửi xác minh/recovery cho người ngoài. [Kết quả tạo project](reviews/staging/production-create-result.json), [SMTP readiness](reviews/staging/deployment-email-readiness.json), [trạng thái triển khai](reviews/staging/deployment-attempt.json).

Đã chuẩn bị central environment role guard để chặn hosted fixture/restore/iPhone preparation khi project được chuyển thành Production; registry hiện vẫn là staging. Chờ quyết định dùng staging làm Production hoặc cấp project khác và cấu hình hộp thư SMTP. Yêu cầu triển khai không được suy thành quyền nâng cấp trả phí, xóa/pause project khác, chuyển vai trò staging hoặc tự đặt thông tin SMTP. Chưa đổi Production/alias hoặc bật signup.


## Quyết định chuyển backend và triển khai · 01/12/2026

Chủ dự án đồng ý dùng lại `sidekick-staging` làm backend chính, giữ URL Vercel cũ và không tạo tài nguyên mới. Ref `fcnosvzmzwtqlufpbelr` được chuyển vai trò Production, đổi tên `sidekick-production`; database và dữ liệu được giữ nguyên. Đã backup schema/data trong thư mục riêng tư và dry-run migration không có thay đổi còn thiếu. Auth Site URL/redirect chuyển về `https://sidekick-vn.vercel.app/`. Các bộ fixture hosted/restore/chuẩn bị iPhone bị role guard chặn trên backend đã chuyển. Không tiếp tục sử dụng bằng chứng “Production chưa thay đổi” lịch sử cho lượt triển khai mới.

Bản Production dùng email login, Google tắt; signup vẫn đóng vì SMTP chưa cấu hình. Phần website/đăng nhập được phép triển khai ngay, phần tự đăng ký công khai còn chờ SMTP hoạt động. Không nhập dữ liệu cá nhân hoặc tự tạo mật khẩu tài khoản chủ. [Bằng chứng chuyển backend](reviews/staging/production-promotion.json). Tài khoản iPhone mẫu hiện có được giữ nguyên cho phép thử; không coi đó là tài khoản chủ đã nghiệm thu dữ liệu thật.


## Trạng thái hiện hành sau triển khai · 01/12/2026

**Website mới đã được triển khai trên URL chính https://sidekick-vn.vercel.app.** Backend `fcnosvzmzwtqlufpbelr` đã chuyển từ `sidekick-staging` thành `sidekick-production` theo đồng ý của chủ dự án; database/dữ liệu không bị tạo lại. Không dùng project này để chạy fixture staging nữa. Mã đã lên GitHub main `66b27f0`; signup vẫn đóng vì chưa có SMTP, Google tắt. Khách xem giao diện và đăng nhập email hiện có để lưu/đồng bộ. Không cần Vercel login trên URL chính.

Ưu tiên đọc [báo cáo Production](reviews/production-release-20261201.md) và bằng chứng rollout mới; các phần “Production giữ nguyên/chưa triển khai” phía trên là lịch sử trước lần đồng ý triển khai. Tự đăng ký/recovery email, tài khoản chủ/dữ liệu thật, thiết bị thật và các mốc mở rộng chưa được ghi đạt. Chưa có secret SMTP hoặc email chủ được cung cấp; không tự tạo mật khẩu chủ hoặc nhập dữ liệu cá nhân.


## Cập nhật mở đăng ký sau SMTP · 01/12/2026

Gmail SMTP đã gửi được email qua Supabase sau khi chủ dự án sửa App password. Chủ dự án báo đã thấy thông báo email và không tiện phản hồi từng bước; tác vụ tiếp tục theo quyền mở công khai đã cấp. Xác minh dùng token vừa phát hành của đúng user thử (đọc backend có scope, không đọc hộp thư); recovery gửi qua SMTP thật, mở callback ở browser trống, đổi mật khẩu, chặn mật khẩu cũ và đăng nhập đúng user bằng mật khẩu mới đều đạt. Không tuyên bố người dùng đã tự thao tác xác minh hoặc nhận thư recovery chỉ từ HTTP gửi thành công.

Supabase đã mở signup với email verification bắt buộc, cooldown 60 giây, giới hạn gửi email 30/giờ; Google tiếp tục tắt. Frontend `registration=public` được chuẩn bị và đưa lên main. [Bằng chứng bật signup](reviews/staging/public-signup-opened.json), [confirmation](reviews/staging/hosted-email-confirmation.json), [recovery qua SMTP](reviews/staging/hosted-recovery-smtp-acceptance.json). Các mốc restore hosted riêng, cảnh báo thực nhận, iPhone thật và dữ liệu chủ chưa được ghi đạt chỉ vì đã mở signup.


## Kết quả hiện hành · đăng ký công khai đã mở

URL **https://sidekick-vn.vercel.app** đã phục vụ commit `c954c65b66533443076bec3c60ef6fe6d4a194e9`, deployment `dpl_A9fHHoLvkfCHtjnNto7KAfwBPLQc`. Supabase production `fcnosvzmzwtqlufpbelr` và frontend đều mở signup; bắt buộc xác minh email, Gmail SMTP hoạt động, Google tắt. Smoke test signup trên Chromium, verified login/resume form/sync trên WebKit mobile và logout về guest trống đều đạt. Recovery SMTP/callback/đổi mật khẩu/chặn mật khẩu cũ đã đạt. Chủ dự án báo thấy thông báo email; kiểm chứng token callback là tự động có scope trên user thử, không đọc hộp thư, không tuyên bố recovery đã được người nhận đọc riêng.

Tài khoản thử lượt email/signup đã được dọn đúng ID, giữ fixture điện thoại cũ và dữ liệu trước chuyển. [Report hiện hành](reviews/staging/public-release-final.json), [smoke đăng ký](reviews/staging/public-registration-smoke.json). Các dòng “signup còn đóng” ở trên là trạng thái lịch sử trước cấu hình SMTP. Việc rollout công khai không tự đánh dấu hoàn thành cả ba mốc: dữ liệu thật/tài khoản chủ, thiết bị thật, hosted restore riêng và cảnh báo thực nhận vẫn cần bằng chứng riêng.
