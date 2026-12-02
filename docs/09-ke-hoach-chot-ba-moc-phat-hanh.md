# SideKick · Kế hoạch hoàn tất ba mốc phát hành

Cập nhật ngày 01/12/2026. Đây là thứ tự thực hiện từ bản đã kiểm chứng trên Preview đến phát hành riêng, mời dùng thử và mở công khai. [Checklist 06](06-ke-hoach-tai-khoan-va-database.md) giữ yêu cầu và bằng chứng. [Tài liệu 07](07-van-hanh-tai-khoan.md) giữ lệnh vận hành. [Tài liệu 08](08-nghiem-thu-thiet-bi-va-phat-hanh.md) giữ kịch bản iPhone và gói xác nhận Production.

## Điểm xuất phát

| Hạng mục | Trạng thái |
| --- | --- |
| Vercel Production | Project `sidekick`, team `minh-nt`. [URL chính](https://sidekick-vn.vercel.app) đang phục vụ bản lưu trên trình duyệt |
| Vercel Preview | Cùng project Vercel. [Preview hiện hành](https://sidekick-7e4zl24k9-minh-nt.vercel.app) yêu cầu quyền Vercel của team. Kiểm tra lại URL trước mỗi lượt |
| Supabase staging | `sidekick-staging`, ref `fcnosvzmzwtqlufpbelr`. Ba migration 001/002/003 đã áp dụng, signup đóng và RLS A/B đã đạt |
| Luồng sử dụng | Đăng nhập, nhập JSON v1, khôi phục từ trình duyệt trống, cách ly tài khoản, đồng bộ offline và xung đột đã kiểm chứng với dữ liệu giả trên Preview |
| Vận hành | Readonly và telemetry đạt trên hosted. Bản sao từ hosted đã khôi phục xuống local. Còn chờ email thật, iPhone thật, khôi phục sang đích hosted và cảnh báo thực nhận |
| Mã nguồn | Có digest source/gói dựng lại và bằng chứng Preview ở báo cáo 01/12. Supabase production và tài khoản chủ chưa được xác nhận |

## Cách thực hiện liên tục

1. Đầu mỗi lượt, đọc checklist và các báo cáo mới nhất. Đối chiếu ref Supabase, project Vercel, deployment và trạng thái Git. Dùng lại kết quả đã kiểm chứng nếu môi trường và mã liên quan chưa đổi.
2. Tự thực hiện các phần đủ quyền, gồm chuẩn bị môi trường, chạy kiểm thử, sửa lỗi, chạy lại, kiểm tra kết quả và cập nhật bằng chứng. Nếu một đầu việc bị chặn, chuyển ngay sang đầu việc độc lập. Hỏi một lần theo nhóm các đầu vào còn thiếu, ghi rõ hạng mục nào đang chờ và vì sao.
3. Báo một mốc đạt khi có bằng chứng trên đúng môi trường. Ghi commit hoặc digest artifact, URL, ref database, dữ liệu thử, kết quả và ngày giờ. Bằng chứng tóm tắt đặt ở `docs/reviews/staging/`; trace, ảnh và log tạm đặt ở `tmp/playwright/`. Kiểm tra phạm vi file và secret trước khi lưu mốc Git.
4. Các điểm cần chủ dự án gồm cấp quyền hoặc thông tin bên ngoài, thao tác trên iPhone thật, xác nhận lần ghi Production đầu tiên, nhập dữ liệu thật, gửi lời mời thật và mở signup công khai. Xin xác nhận riêng nếu cần mua dịch vụ hoặc thay thế dữ liệu. Khi đã được xác nhận một việc, thực hiện trong đúng phạm vi và chuyển tiếp đến điểm chặn kế tiếp.

## Trải nghiệm mới · Xem ngay, đăng nhập khi muốn lưu

Web và PWA ở chế độ tài khoản mở thẳng vào SideKick. Khách có thể chuyển giữa Lịch, Chưa xếp lịch, Chi tiêu và Note, chọn ngày hoặc đổi giao diện. Mỗi màn dùng trạng thái trống có hướng dẫn và nằm ngoài dữ liệu của mọi tài khoản.

- [x] **Mở tài khoản từ menu ba gạch.** Đặt nút **☰** trên thanh đầu trang, với nhãn truy cập **Menu**, trên cả máy tính và điện thoại. Khách có thể chủ động chọn **Đăng nhập** hoặc **Đăng ký** khi môi trường mở đăng ký. Hai mục mở cùng hộp tài khoản ở đúng chế độ đã chọn. Sau khi đăng nhập, menu hiện **Tài khoản** và **Đăng xuất**.
- [x] **Chặn ở thời điểm bắt đầu nhập.** Khi khách bấm ô lịch, **+ Thêm việc**, **+ Thêm khoản chi**, **+ Ghi chú**, mở ô thêm nhanh/Nhập nhanh hoặc chọn nhập file sao lưu, mở cùng một hộp đăng nhập trước khi thu nội dung. Nếu khách đóng hộp, trả focus về nút vừa bấm và giữ màn đang xem.
- [x] **Tiếp tục đúng chỗ sau đăng nhập.** Giữ màn, ngày, giờ và loại thao tác vừa chọn. Chỉ mở form sau khi tài khoản đã sẵn sàng. Khi chuyển hướng OAuth, giữ ngữ cảnh điều hướng tối thiểu trong phiên trình duyệt và bỏ nó sau khi dùng. Nội dung cá nhân không đi vào URL hoặc bộ nhớ của khách.
- [x] **Tách phạm vi dữ liệu.** Chế độ khách chỉ nhận trạng thái trống, kể cả khi vừa đăng xuất hoặc đổi tài khoản. Dữ liệu IndexedDB cũ, bản sao của tài khoản trước, bản nháp và hàng đợi chỉ đi qua luồng đã có quyền. Giữ cơ chế RLS và kiểm tra chủ sở hữu ở máy chủ. Chế độ lưu cục bộ cũ vẫn dùng cho bản hiện hành và chuyển dữ liệu theo quy trình đã duyệt.
- [x] **Giữ hộp đăng nhập gọn.** Có **Đăng nhập bằng email** và, khi nhà cung cấp đã cấu hình, **Tiếp tục với Google**. **Tạo tài khoản** xuất hiện khi môi trường đã mở đăng ký. Quên mật khẩu nằm trong lựa chọn email.
- [ ] **Tích hợp Google khi có quyền cấu hình.** Dùng Supabase Auth với chuyển hướng OAuth/PKCE. Cấu hình Google OAuth Client và callback Supabase cho đúng project, cùng URL quay lại vào SideKick trong allowlist. Lưu Client Secret trong cấu hình provider. Kiểm tra quay về đúng thao tác, hủy ở Google, đăng nhập lại cùng người dùng và xử lý tài khoản email đã tồn tại để tránh tách dữ liệu. Bổ sung xác nhận lại danh tính bằng Google cho thao tác xóa đối với tài khoản chỉ dùng Google. Kiểm tra trên web và iPhone PWA.
- [ ] **Kiểm tra theo chế độ phát hành.** Trong mốc dùng riêng và bản mời, khách vẫn xem được giao diện sau khi qua lớp bảo vệ của môi trường nếu có. Signup phía Supabase vẫn đóng. Chỉ bật Google ở các mốc này nếu đã xác minh người ngoài không tạo được tài khoản. Khi mở công khai, kiểm tra tài khoản mới qua cả email và Google nếu Google đã được bật.

**Nghiệm thu** bằng trình duyệt trống và phiên vừa đăng xuất. Khách vào thẳng giao diện, chuyển màn được và có thể chủ động mở hộp Đăng nhập hoặc Đăng ký từ menu **☰**. Khi môi trường đóng đăng ký, menu khách chỉ hiện **Đăng nhập** trong nhóm tài khoản. Nếu khách bấm thêm dữ liệu thì hiện cùng hộp đăng nhập và việc đó chưa tạo bản ghi. Sau đăng nhập, mở đúng màn hoặc form vừa chọn, đồng thời menu chuyển sang **Tài khoản** và **Đăng xuất**. Sau đăng xuất, giao diện trở về trạng thái khách và các yêu cầu dữ liệu tài khoản bị từ chối. Thử lại trên màn hình điện thoại và máy tính.

[Cấu hình Google trên Supabase Auth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

## Mốc 1 · Phát hành riêng

### A. Chuẩn bị trong khi chờ quyền

- [x] Hoàn thành và kiểm thử luồng xem giao diện khi chưa đăng nhập trên Preview. Email là đường đăng nhập sẵn có. Chuẩn bị Google riêng để việc cấu hình nhà cung cấp không chặn bản dùng riêng.
- [x] Rà diff và tệp chưa theo dõi, kiểm tra migration, script, cấu hình và fixture. Tạo mốc Git cục bộ hoặc digest source có thể dựng lại, giữ riêng thay đổi của chủ dự án nếu có. Kiểm tra bundle, lint, core, Angular, database/API local và các E2E bị ảnh hưởng. Chỉ push khi đã được giao quyền thực hiện.
- [x] Đối chiếu Preview đã deploy với mốc mã nguồn. Nếu có khác biệt ảnh hưởng đăng nhập, nhập dữ liệu, phân quyền hoặc đồng bộ, deploy lại Preview, cập nhật redirect và chạy lại các ca liên quan. Mỗi báo cáo ghi rõ deployment đã kiểm.
- [ ] Sẵn sàng cho iPhone thật bằng tài khoản thử đã cấp. Khi người dùng thực hiện kịch bản, dùng `npm run check:iphone` để đối chiếu ba bản ghi trên server. Nếu Safari cài được nhưng lần mở từ màn hình chính lỗi, xác định lỗi ở Vercel Auth, app shell, dữ liệu cục bộ hay sync, sửa trong phạm vi staging rồi chạy lại.
- [ ] Khi có SMTP và hộp thư được phép, kiểm tra nhận email recovery, redirect đúng URL, đổi mật khẩu, đăng nhập lại từ phiên mới. Chạy ca mất phiên còn hàng đợi sau khi đổi mật khẩu nếu cấu hình hoặc mã liên quan thay đổi.
- [ ] Xác định cách sao lưu trước lần ghi Production đầu tiên, nơi giữ bản sao và đường khôi phục. Nếu chưa có đích restore hosted riêng, ghi rõ bằng chứng hiện tại là hosted → local, chuẩn bị ca hosted → hosted ở mốc công khai. Cảnh báo tự động và lịch giám sát là công việc mốc 3. Chúng không cần chặn chuẩn bị gói phát hành riêng.

### B. Triển khai Production với signup đóng

1. Khi có ref Supabase production và email chủ, xác nhận đó là project riêng, kiểm tra ledger, Auth và số lượng dữ liệu từ quyền đọc. Nếu có schema hoặc dữ liệu sẵn cần bảo toàn, lập phương án trước khi xin quyền ghi.
2. Chuẩn bị một gói duyệt gồm commit/digest, danh sách migration từ dry-run, Vercel project/alias, giá trị cấu hình công khai, trạng thái signup đóng, cách tạo hoặc khôi phục tài khoản chủ, đường sao lưu và deployment quay lại. Dùng một lần xác nhận cho các thao tác production ghi rõ trong gói.
3. Sau khi được duyệt, áp dụng migration theo thứ tự, đối chiếu ledger, kiểm tra RLS với fixture, cập nhật Production của project Vercel hiện có. Kiểm tra URL chính, Auth redirect, CSP, app shell và kết nối đúng Supabase production. Thử đăng nhập, ghi nhóm, đọc lại từ trình duyệt mới, rồi dọn đúng các tài khoản thử do lượt này tạo.
4. Nếu ca smoke test lỗi và ảnh hưởng đường dùng chính, quay lại deployment cũ theo phạm vi đã xác nhận. Giữ dữ liệu và bản sao. Ghi nguyên nhân, sửa trên Preview, chạy lại ca lỗi rồi trình phần thay đổi cần duyệt nếu phạm vi triển khai đổi.

### C. Chuyển dữ liệu của chủ dự án

1. Chủ dự án xuất JSON v1 từ những trình duyệt đã dùng, giữ bản gốc có mã hóa bên ngoài thiết bị và cấp quyền nhập đúng bản sao vào đúng tài khoản. Nếu có nhiều bản sao hoặc cùng ID khác nội dung, hiện trước các lựa chọn cần quyết định.
2. Xem trước bốn nhóm, nhập, chờ **Đã đồng bộ**. Đăng nhập trên trình duyệt trống để đối chiếu số lượng, ID, ngày giờ, số tiền và Note. Xuất bản sao từ tài khoản mới và lưu cùng bằng chứng kỹ thuật đã ẩn dữ liệu riêng.
3. Chủ dự án xác nhận dùng được trên URL chính. Kiểm tra một vòng đồng bộ giữa iPhone và máy tính nếu đó là cách dùng thường xuyên. Giữ dữ liệu cũ đến khi chủ dự án xác nhận đối chiếu xong.

**Mốc đạt** khi chủ dự án đăng nhập trên URL chính và lấy lại đủ bốn nhóm trên trình duyệt trống. Có bản sao có thể phục hồi, có cách lấy lại quyền truy cập, signup vẫn đóng và kết quả đã được ghi vào checklist.

## Mốc 2 · Mời dùng thử

1. Tự chuẩn bị danh sách ca thử, nội dung lời mời, mẫu phản hồi và kiểm thử SMTP. Dùng fixture để thử nhận lời mời, đặt mật khẩu, nhận email recovery và mở đúng URL trước khi gửi tới người thật.
2. Xin xác nhận danh sách người nhận và quyền gửi. Sau khi được duyệt, mời đúng nhóm đã xác nhận. Giữ signup server đóng và ghi thời điểm cùng trạng thái lời mời.
3. Kiểm tra đăng nhập trên trình duyệt mới, đổi tài khoản trong cùng trình duyệt, cách ly A/B, đồng bộ giữa hai thiết bị, lưu offline rồi mở lại, hết phiên khi còn lệnh chờ, sửa cùng bản ghi và nhận xóa từ thiết bị khác. Tận dụng kết quả iPhone thật đã đạt trên cùng luồng, chạy lại nếu bản phát hành có thay đổi liên quan.
4. Tổng hợp phản hồi, sửa các lỗi chặn lưu/khôi phục hoặc ảnh hưởng cách ly tài khoản. Chạy lại test liên quan và cập nhật nhóm thử nếu cần xác nhận kết quả.

**Mốc đạt** khi người được mời thực sự nhận lời, đăng nhập và sử dụng được. Có bằng chứng cách ly tài khoản và đồng bộ trong nhóm thử, các lỗi chặn đã xử lý và signup vẫn đóng.

## Mốc 3 · Mở đăng ký công khai

1. Diễn tập trên môi trường được phép với tài khoản giả. Kiểm tra tạo tài khoản, xác minh email, gửi lại, đặt lại mật khẩu, giới hạn tần suất, xuất dữ liệu và xóa sau xác nhận lại danh tính. Đối chiếu xóa dữ liệu theo tài khoản và quyền truy cập sau khi xóa.
2. Xác nhận đích restore hosted riêng. Khôi phục một bản sao đã kiểm tra vào đích đó. Đối chiếu schema, đăng nhập Auth qua HTTP, bốn nhóm dữ liệu, receipt/revision và RLS A/B. Ghi thời điểm bản sao và thời gian khôi phục thực tế. Chốt cách giữ bản sao và công khai thông tin liên quan đến dữ liệu tài khoản.
3. Cấu hình cảnh báo theo đích được cấp quyền. Bổ sung nguồn lỗi Auth và đồng bộ, lịch chạy và chống gửi lặp. Diễn tập một sự cố, xác minh người nhận thấy cảnh báo, app vẫn xem/xuất khi chỉ đọc và lệnh chờ được gửi khi khôi phục đường ghi.
4. Trình gói mở công khai với các bằng chứng trên, trạng thái hiện tại và cách đóng signup lại. Sau xác nhận, bật đăng ký đúng project Production và chạy smoke test bằng tài khoản giả từ luồng khách bấm thêm dữ liệu. Kiểm tra Google nếu đã cấu hình và nghiệm thu. Nếu xuất hiện lỗi chặn, đóng signup theo phạm vi gói đã duyệt, giữ quyền đăng nhập của tài khoản hiện hữu và xử lý trên Preview.

**Mốc đạt** khi đăng ký, xác minh, đăng nhập, recovery, xuất và xóa đều có bằng chứng hosted, backup và cảnh báo đã diễn tập, signup mở theo xác nhận của chủ dự án và báo cáo cuối có URL cùng trạng thái từng mốc.

## Đầu vào và thời điểm cần chủ dự án

| Khi cần | Thông tin hoặc thao tác |
| --- | --- |
| Chuẩn bị mốc 1 | Ref Supabase production đã chọn, email tài khoản chủ, SMTP và hộp thư thử được phép sử dụng, kết quả ca iPhone thật |
| Khi bật Google | Quyền cấu hình OAuth trong Google Auth Platform và provider tương ứng trên Supabase |
| Production sẵn sàng | Xác nhận gói lần ghi đầu tiên. Sau khi smoke test đạt, cấp bản JSON hoặc thực hiện xuất từ trình duyệt đang giữ dữ liệu và xác nhận lần nhập thật |
| Bản riêng đạt | Xác nhận nhóm người nhận và quyền gửi lời mời |
| Trong lúc thử nhóm | Cấp đích restore hosted riêng, đích nhận cảnh báo và người xác nhận đã nhận. Có thể cung cấp sớm để Codex chuẩn bị song song |
| Mở công khai | Xác nhận bật signup sau khi xem bằng chứng nghiệm thu |

## Prompt tiếp tục thực hiện

```text
Hãy thực hiện kế hoạch docs/09-ke-hoach-chot-ba-moc-phat-hanh.md trong repo SideKick.
Đọc checklist 06, runbook 07 và kịch bản 08. Xác minh trạng thái mới nhất rồi
bắt đầu từ việc mở đầu tiên có đủ quyền. Chủ động sửa lỗi, chạy lại test,
lưu bằng chứng và cập nhật checklist. Dùng cùng project Vercel hiện có.
Ưu tiên luồng khách xem ngay, đăng nhập khi bắt đầu nhập dữ liệu.
Chuẩn bị đăng nhập Google song song với luồng email theo kế hoạch.

Khi thiếu đầu vào của tôi, thực hiện hết các phần độc lập đang mở rồi hỏi
gộp thông tin thực sự còn thiếu. Chỉ dừng khi cả ba mốc đã được kiểm chứng,
hoặc toàn bộ việc còn lại đang chờ quyền, thao tác hay phản hồi của tôi.
Giữ phạm vi xác nhận Production, dữ liệu thật, gửi lời mời và mở signup
đúng như kế hoạch. Khi tôi cấp thông tin, tiếp tục từ bước đang chờ.
Lưu đầu ra Playwright dưới tmp/playwright và giữ báo cáo bằng chứng trong docs/reviews.
```


## Kết quả lượt 01/12/2026 · ưu tiên dùng riêng

[Báo cáo nghiệm thu](reviews/staging/guest-release-acceptance.md) giữ URL, deployment, digest source, archive dựng lại và phạm vi kiểm chứng. Hosted Preview cuối đạt **12/12** trên Chromium/WebKit, desktop/mobile và PWA offline/reopen/reconnect mô phỏng. Local/API, signup private, RLS A/B, JSON v1/retry, Hoàn tác và xung đột đã kiểm lại. Hộp tài khoản trả focus đúng khi hủy; bốn màn khách không mở dữ liệu/draft/queue của tài khoản cũ. Các kết quả Google dùng provider/JWT fixture, không phải nghiệm thu Google thật.

Theo phản hồi mới của chủ dự án: **ưu tiên chốt mốc dùng riêng qua email và giữ Production hiện tại**. Chủ dự án sẽ thử iPhone và bổ sung ref Supabase production riêng, email chủ, SMTP. **Google OAuth để sau; restore hosted và cảnh báo thực nhận thuộc mốc sau**. Giữ các mục này mở; không để chúng chặn phần chuẩn bị mốc riêng đã được giao.

Mốc 1 còn chờ iPhone thật và đầu vào Production/SMTP để đọc target, dry-run và hoàn thiện gói duyệt lần ghi đầu. Dữ liệu thật chưa được nhập. Mốc 2/3 chưa phát hành; các kịch bản/lời mời/mẫu phản hồi và công cụ giám sát đã chuẩn bị, không gửi thật hoặc cài lịch chưa có đích. Production vẫn ở deployment `dpl_9brqZgqTDkD4iRmtoTNQ8iSQEFX9`, URL `https://sidekick-vn.vercel.app`. Không có xác nhận ghi Production, nhập thật hoặc mở signup được suy ra từ lượt này.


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
