# Nghiệm thu thiết bị thật và phát hành SideKick

> **Trạng thái hiện hành 01/12/2026:** chủ dự án hoãn thử iPhone vì lớp đăng nhập Vercel và yêu cầu tiếp tục chốt bản dùng riêng. Các kịch bản bên dưới được giữ để dùng sau; không phải việc cần chủ dự án thực hiện lúc này. Chưa có bằng chứng iPhone thật. Gói bước tiếp theo: [chuẩn bị phát hành riêng](reviews/staging/private-release-packet.md).

Các bước dưới đây là kịch bản chờ thực hiện, không phải bằng chứng đạt. Dùng Preview mới nhất ghi trong tài liệu 07, đăng nhập Vercel của team nếu được hỏi. Không dùng dữ liệu cá nhân. Tài khoản giả cho điện thoại được cấp riêng, mật khẩu chỉ lưu ở file riêng tư hoặc công cụ quản lý mật khẩu, không ghi vào tài liệu.

## Đợt iPhone đang chờ bạn thực hiện · 30/11/2026

Preview đã kiểm tra lại: **https://sidekick-av4rfkbhm-minh-nt.vercel.app**. Tài khoản thử riêng đã tạo trên Supabase staging, không gửi email. Thông tin đăng nhập ở file riêng tư `tmp/iphone-pwa/THONG-TIN-DANG-NHAP.md` (0600, thư mục 0700, Git ignore). Không dùng Quên mật khẩu cho email `example.test`. Tài khoản được giữ để chờ bạn thử, không đưa vào đợt dọn fixture tự động khác.

Đã đăng nhập bằng Playwright Chrome trong context mới và xuất JSON đối chiếu đủ **1 việc có lịch, 1 việc chưa lịch, 1 khoản chi 45.000 VND và 1 Note**. Đây là kiểm tra máy tính mô phỏng, **chưa phải iPhone thật**. Việc có lịch và khoản chi mẫu ở ngày 30/11/2026; nếu bạn mở ngày khác, chọn đúng ngày để xem.

1. **Cài:** mở Preview trong Safari thường, đăng nhập Vercel của team nếu được hỏi, rồi đăng nhập SideKick bằng file riêng tư. Chọn Chia sẻ → Thêm vào màn hình chính; bật “Mở dưới dạng ứng dụng web / Open as Web App” nếu có, rồi Thêm. [Hướng dẫn Apple](https://support.apple.com/guide/iphone/iphea86e5236/ios).
2. **Mở PWA online:** mở biểu tượng SideKick từ màn hình chính. Nếu PWA yêu cầu đăng nhập Vercel hoặc SideKick lần nữa, thực hiện khi còn online. Đợi “Đã đồng bộ”, mở Note và màn Lịch để thấy dữ liệu mẫu; giữ PWA online thêm khoảng hai phút. Chỉ “Đã đồng bộ” chưa chứng minh toàn bộ bộ nhớ giao diện cài xong.
3. **Ghi offline:** bật Chế độ máy bay và tắt cả Wi-Fi. Tạo Note tên `iPhone offline 3011`, nội dung là mã ngắn bạn tự chọn; tạo việc chưa lịch `iPhone offline việc` và khoản chi `iPhone offline chi` **12.345 VND**. Kiểm tra “Đã lưu trên máy”. Chỉ ghi dữ liệu giả.
4. **Đóng/mở offline:** vuốt đóng hẳn SideKick khỏi màn chuyển ứng dụng. Vẫn để máy bay/Wi-Fi tắt, mở lại biểu tượng. Kiểm tra còn cả ba bản mới và dữ liệu mẫu; mở Note để đọc lại đúng mã. Nếu chỉ reload được mà đóng/mở mất dữ liệu, ghi rõ; không xóa/cài lại trước khi báo lỗi.
5. **Đồng bộ:** bật lại mạng, mở PWA và đợi “Đã đồng bộ”; nếu cần vào Tài khoản → Thử đồng bộ lại. Báo mẫu iPhone, iOS và kết quả từng bước; gửi mã Note giả để đối chiếu. Tôi sẽ kiểm tra từ máy tính/API cùng tài khoản. Nếu chỉ tạo đúng ba bản mới, dự kiến tổng là **1 việc có lịch, 2 việc chưa lịch, 2 khoản chi, 2 Note**; không thêm lại để chữa lỗi mạng vì queue sẽ tự gửi.

Mẫu báo nhanh: `iPhone … / iOS …; cài: đạt/lỗi; offline lưu: đạt/lỗi; đóng-mở offline: đạt/lỗi; nối mạng: Đã đồng bộ/…; mã Note giả: …`. Nếu bị kẹt ở bảo vệ Vercel, báo bước và thông báo; không tắt bảo vệ, không chuyển sang Production để thử.

Công cụ chuẩn bị có thể chạy lại bằng `node scripts/prepare-iphone-test.mjs`; dùng lại đúng tài khoản và ID, không ghi đè dữ liệu đã thử. Công cụ độc lập `node scripts/check-iphone-test.mjs` chỉ đọc dữ liệu qua phiên user fixture và báo số lượng/bản thêm từ baseline; signout dùng scope local để không đăng xuất iPhone. Nó không ghi đạt thiết bị thật thay người thử. [Bằng chứng chuẩn bị](reviews/staging/iphone-pwa-preparation.json), [quan sát máy chủ](reviews/staging/iphone-server-observation.json).

## Kịch bản điện thoại · khoảng 10 phút

1. Trên Safari iPhone hoặc Chrome Android, mở URL Preview mới nhất. Đăng nhập tài khoản thử và đợi “Đã đồng bộ”. Giữ trang online ít nhất một phút để bộ nhớ giao diện cài xong.
2. iPhone: Chia sẻ → Thêm vào màn hình chính. Android: menu → Cài đặt ứng dụng/Thêm vào màn hình chính. Mở biểu tượng SideKick vừa cài và xác nhận đúng tài khoản.
3. Bật chế độ máy bay, tắt cả Wi-Fi. Trong PWA tạo Note `Điện thoại offline DDMM-HHMM`, nội dung là mã ngắn do bạn chọn; xác nhận “Đã lưu trên máy”. Tạo thêm một việc chưa xếp lịch và một khoản chi giả 12.345 VND.
4. Đóng hẳn PWA khỏi danh sách ứng dụng gần đây. Mở lại khi vẫn offline. Kiểm tra đủ Note, việc và khoản chi, nội dung không mất. Ghi rõ nếu chỉ reload được nhưng đóng/mở không được.
5. Bật mạng, đợi “Đã đồng bộ”. Trên máy tính mở trình duyệt/context trống, đăng nhập cùng tài khoản; kiểm tra đúng ba bản ghi, đúng số tiền, không trùng.
6. Trên máy tính sửa nội dung Note. Trên điện thoại bấm Thử đồng bộ lại và kiểm tra nội dung mới. Sau đó hai máy mở cùng Note, sửa nội dung khác nhau, lưu máy tính trước rồi điện thoại; kiểm tra điện thoại giữ cả hai bản khi xung đột. Chỉ dùng fixture, chọn bản muốn giữ và đợi đồng bộ.
7. Ghi kết quả: mẫu điện thoại, phiên bản OS, browser, thời điểm, cài từ trình duyệt hay PWA, từng bước đạt/chưa đạt và thông báo lỗi. Không gửi mật khẩu, token hoặc ảnh có dữ liệu cá nhân. Để nguyên dữ liệu giả cho đến khi đối chiếu xong; sau đó dọn đúng tài khoản thử theo ID được ghi riêng.

Nếu bước cài không có hoặc Preview yêu cầu đăng nhập Vercel liên tục trong PWA, ghi rõ tình huống. Không tắt bảo vệ cấp project để vượt test. Có thể cần một domain staging được bảo vệ phù hợp và được cấp quyền; không dùng URL production thay thế.

## Khôi phục email qua SMTP staging

Cần sender/domain SMTP đã xác minh và hộp thư thử được phép gửi. Đặt credential trong Supabase Dashboard → sidekick-staging → Authentication → Email/SMTP. Dùng template recovery trong `supabase/templates`; Site URL/allowlist phải là Preview mới nhất. Kiểm tra default/custom template thực tế trước gửi. Bằng chứng phải bao gồm nhận email, mở link, redirect đúng host, đổi mật khẩu và đăng nhập trình duyệt trống bằng mật khẩu mới; mật khẩu cũ bị từ chối. Không lưu link recovery/hash vào report. Tạo tài khoản thử riêng cho ca xóa, không dùng tài khoản chủ.

## Gói duyệt lần triển khai Production đầu tiên

Hiện chưa xác định project ref Supabase production. Không dùng `fc-chep-chep` hoặc staging thay thế. Sau khi chủ dự án xác nhận project production riêng, chỉ đọc metadata, ledger, cấu hình Auth/SMTP/backup và số lượng dữ liệu trước khi chuẩn bị thay đổi.

Gói duyệt cần ghi rõ:

- Vercel project hiện có: `sidekick`, ID `prj_0jMgpFrjw3WuJYoyNG6CNQoFRR8X`, team `minh-nt`. URL chính dự kiến giữ `https://sidekick-vn.vercel.app`; đối chiếu cả alias hiện có trước/sau.
- Supabase production: tên/ref được xác nhận, khác `fcnosvzmzwtqlufpbelr`; dry-run migration, ledger trước/sau, SHA-256 hai file 001/002, trạng thái signup tắt và SMTP/redirect production.
- Source package riêng có `environment=production`, `registration=private`, publishable key đúng project production, CSP chỉ origin production. Không dùng package Preview, không đưa service-role vào Vercel frontend. Lưu digest artifact/source trước khi duyệt.
- Migration không có `reset` hoặc xóa bảng. Nếu database đã có schema/data không tương thích, dừng để lập phương án bảo toàn và backup trước. Xác nhận riêng lần ghi production đầu tiên bao gồm migration và deployment, không suy ra từ quyền đọc project.
- Tài khoản chủ: email được xác nhận, cấp bằng luồng recovery/invite được phép gửi; không tạo mật khẩu cố định hoặc đưa mật khẩu vào chat. Nghiệm thu ban đầu chỉ bằng dữ liệu giả.
- Backup/RPO/RTO và thời hạn giữ bản sao được chốt theo dịch vụ thực tế; ca restore vào target riêng phải có nguồn, đích, thời điểm, Auth/4 nhóm/receipt/rev/RLS và hai danh tính.
- Cảnh báo: nguồn Auth/đồng bộ, đích đã cấp quyền, ngưỡng/lịch, tránh lặp và nội dung chỉ chứa mã kỹ thuật/số queue; xác minh người nhận thực sự thấy cảnh báo.

Chỉ sau khi gói trên có đủ thông tin mới trình xin xác nhận cụ thể. Không có lệnh `--prod` nào được chạy trước xác nhận. Không bật signup trong lần phát hành riêng.

## Quay lại bản trước và sự cố ghi

Production baseline được ghi trong `docs/reviews/staging/vercel-production-unchanged.json`: deployment `dpl_9brqZgqTDkD4iRmtoTNQ8iSQEFX9`. Đối chiếu lại baseline ngay trước phát hành vì người khác có thể deploy trong lúc chờ. Trước thay đổi, đọc cú pháp hiện hành bằng `vercel rollback --help`; chuẩn bị rollback đúng deployment/project/team và xin quyền cùng gói phát hành. Sau rollback kiểm tra URL cũ, CSP và service worker, không chỉ nhìn CLI thành công.

Rollback frontend không xóa database hoặc tự đảo migration. Giữ database, queue và JSON đã xuất. Nếu cần dừng ghi, dùng `private.controls.read_only=true` ở đúng project đã xác nhận; đọc/xuất tiếp tục, không sửa RLS hoặc cấp quyền trực tiếp. Ghi giá trị trước thay đổi và phục hồi giá trị đó sau xử lý. Không phục hồi backup đè lên database nguồn khi chưa có phương án và xác nhận riêng.

## Chuyển dữ liệu, mời và công khai

Mỗi bước có xác nhận riêng: nhập dữ liệu thật; danh sách người nhận lời mời thật; bật signup công khai. Chuyển dữ liệu phải giữ JSON v1 gốc mã hóa ngoài thiết bị, xem trước 4 nhóm, nhập đúng tài khoản, đối chiếu từ trình duyệt trống và cả điện thoại/máy tính trước dọn bản cũ. Chưa có dữ liệu hoặc phản hồi người dùng thì không đánh dấu đạt.

Bản mời giữ signup server tắt; ghi ngày gửi/nhận, đăng nhập, recovery, cách ly, offline và xung đột, cùng phản hồi còn chờ. Trước công khai cần test đăng ký/xác minh/reset/throttle/xuất/xóa trên môi trường được phép diễn tập, restore và cảnh báo thực nhận. Chỉ bật signup sau xác nhận cuối, rồi kiểm tra nhanh bằng tài khoản thử và kiểm tra cảnh báo; không coi việc đổi cờ frontend là đã mở/đóng signup server.

Cú pháp rollback đã đọc từ CLI hiện có: `npx vercel rollback dpl_9brqZgqTDkD4iRmtoTNQ8iSQEFX9 --scope minh-nt --timeout 3m --yes`. Đây là lệnh chuẩn bị, **chưa chạy**; chỉ dùng nếu deployment đó vẫn là baseline đã duyệt. Vercel rollback chỉ đổi deployment phục vụ URL, không đảo database.

## Kiểm tra sức khỏe và đích cảnh báo

`npm run check:staging-health` đọc `private.technical_events` trong 10 phút, tổng hợp số `auth/error/conflict/readonly` và số queue lớn nhất. Chỉ đọc, target ghim staging, không in user ID/email/nội dung/token. Kết quả không có sự kiện sau khi dọn fixture không phủ nhận kết quả test sự cố đã ghi riêng.

Sau khi có đích được chủ dự án xác nhận, đặt URL webhook trong secret `SIDEKICK_ALERT_WEBHOOK_URL`, xác nhận phạm vi gửi bằng `SIDEKICK_ALERT_APPROVED=1`, chạy `node scripts/check-staging-health.mjs --send`. Không đưa URL có token vào chat/repo. Công cụ từ chối gửi khi chưa được cấp quyền, từ chối HTTP và không đi theo redirect. HTTP 2xx chỉ là đích nhận request; vẫn cần người nhận xác nhận cảnh báo thực sự đến đúng nơi. Hiện chưa cấu hình lịch chạy hosted hoặc gửi cảnh báo đến đích thật. Cần bổ sung nguồn lỗi Auth cấp dịch vụ và cơ chế chống lặp theo đích giám sát được chọn, không coi telemetry frontend là toàn bộ hệ thống giám sát.

## Phần bổ sung cho lượt 01/12 · gói còn chờ đầu vào

Preview hiện hành và digest được ghi trong `reviews/staging/guest-release-acceptance.md`; ưu tiên URL ở báo cáo đó thay URL lịch sử phía trên. Tài khoản iPhone giữ nguyên user/ID và dữ liệu baseline ngày 30/11; `prepare:iphone` đọc deployment mới trong bằng chứng và cập nhật file đăng nhập riêng tư. Không tạo thêm dữ liệu để thay kết quả iPhone còn chờ.

Trước đăng nhập trên Safari/PWA: xác nhận thấy SideKick và các màn trống; mở Menu → Đăng nhập rồi hủy; bấm thêm Note để thấy cùng hộp. Đăng nhập và kiểm tra mở đúng form. Sau đó tiếp tục kịch bản offline/đóng-mở/đồng bộ ở trên. Báo rõ Safari hay PWA và bước bị chặn bởi Vercel Auth. Google chưa bật trên staging; không đánh dấu Google đạt.

Gói Production hiện chưa thể chốt target/dry-run: cần ref Supabase production riêng và email chủ. Sau khi có, Codex chỉ đọc schema/ledger/Auth/dữ liệu trước, rồi hoàn thiện gói duyệt bằng digest, ba migration 001/002/003, backup và rollback. Việc kiểm chứng staging không cấp quyền ghi Production. Dữ liệu thật, email/lời mời thật và bật signup vẫn cần các xác nhận riêng như phần trước.

Nội dung lời mời đã chuẩn bị (chưa gửi): “Mời bạn thử SideKick tại URL chính đã được nghiệm thu. Dùng liên kết lời mời riêng trong email để đặt mật khẩu; đăng ký công khai đang đóng. Chỉ dùng dữ liệu giả trong đợt thử. Hãy kiểm tra thêm việc, khoản chi, Note; đăng nhập từ trình duyệt mới; lưu offline và đồng bộ lại. Không chuyển tiếp liên kết lời mời.” Chỉ điền URL Production và gửi khi mốc riêng đạt, SMTP đã thử nhận và danh sách email được chủ dự án xác nhận.

Mẫu phản hồi nhóm thử: ngày giờ, thiết bị/OS/browser, đăng nhập đạt/lỗi, bốn nhóm lấy lại từ máy mới, đổi A/B có dữ liệu lẫn hay không, offline/đóng-mở/reconnect, xung đột giữ hai bản, recovery, mã lỗi kỹ thuật. Không gửi mật khẩu hoặc nội dung riêng. Ghi người thử đã thực sự nhận email và sử dụng; không dùng kết quả Playwright thay phản hồi người thật.


### URL ưu tiên cho lượt iPhone hiện tại

Dùng **https://sidekick-7e4zl24k9-minh-nt.vercel.app** (01/12/2026), đăng nhập Vercel của team nếu được hỏi. Email/mật khẩu thử vẫn ở `tmp/iphone-pwa/THONG-TIN-DANG-NHAP.md`; không dùng mật khẩu chủ. Tài khoản, ID và dữ liệu mẫu ngày 30/11 được giữ nguyên. Hãy thực hiện luồng khách → Menu/Thêm Note → email, rồi kịch bản PWA offline ở trên. Google chưa bật. Báo cáo cần ghi đúng URL đã thử nếu còn mở bản Preview cũ; không tự đánh dấu ca thiết bị thật từ số đếm server.

Chủ dự án đã xác nhận ưu tiên dùng riêng/email và giữ Production. Google, đích restore hosted và cảnh báo thực nhận được hoãn sang mốc sau. Chưa có xác nhận ghi Production hoặc nhập dữ liệu thật.


## Trạng thái hiện hành sau triển khai · 01/12/2026

**Website mới đã được triển khai trên URL chính https://sidekick-vn.vercel.app.** Backend `fcnosvzmzwtqlufpbelr` đã chuyển từ `sidekick-staging` thành `sidekick-production` theo đồng ý của chủ dự án; database/dữ liệu không bị tạo lại. Không dùng project này để chạy fixture staging nữa. Mã đã lên GitHub main `66b27f0`; signup vẫn đóng vì chưa có SMTP, Google tắt. Khách xem giao diện và đăng nhập email hiện có để lưu/đồng bộ. Không cần Vercel login trên URL chính.

Ưu tiên đọc [báo cáo Production](reviews/production-release-20261201.md) và bằng chứng rollout mới; các phần “Production giữ nguyên/chưa triển khai” phía trên là lịch sử trước lần đồng ý triển khai. Tự đăng ký/recovery email, tài khoản chủ/dữ liệu thật, thiết bị thật và các mốc mở rộng chưa được ghi đạt. Chưa có secret SMTP hoặc email chủ được cung cấp; không tự tạo mật khẩu chủ hoặc nhập dữ liệu cá nhân.


## Kết quả hiện hành · đăng ký công khai đã mở

URL **https://sidekick-vn.vercel.app** đã phục vụ commit `c954c65b66533443076bec3c60ef6fe6d4a194e9`, deployment `dpl_A9fHHoLvkfCHtjnNto7KAfwBPLQc`. Supabase production `fcnosvzmzwtqlufpbelr` và frontend đều mở signup; bắt buộc xác minh email, Gmail SMTP hoạt động, Google tắt. Smoke test signup trên Chromium, verified login/resume form/sync trên WebKit mobile và logout về guest trống đều đạt. Recovery SMTP/callback/đổi mật khẩu/chặn mật khẩu cũ đã đạt. Chủ dự án báo thấy thông báo email; kiểm chứng token callback là tự động có scope trên user thử, không đọc hộp thư, không tuyên bố recovery đã được người nhận đọc riêng.

Tài khoản thử lượt email/signup đã được dọn đúng ID, giữ fixture điện thoại cũ và dữ liệu trước chuyển. [Report hiện hành](reviews/staging/public-release-final.json), [smoke đăng ký](reviews/staging/public-registration-smoke.json). Các dòng “signup còn đóng” ở trên là trạng thái lịch sử trước cấu hình SMTP. Việc rollout công khai không tự đánh dấu hoàn thành cả ba mốc: dữ liệu thật/tài khoản chủ, thiết bị thật, hosted restore riêng và cảnh báo thực nhận vẫn cần bằng chứng riêng.
