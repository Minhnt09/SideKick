# SideKick · Lịch tuần và lịch ngày

Bản làm việc ngày 13/12/2026. Ảnh chụp từ Chrome chạy bản build cục bộ với tài khoản tắt. Các việc và khoản chi trong ảnh được nhập qua giao diện ở một hồ sơ trình duyệt tạm, với đồng hồ kiểm thử đặt ngày 09/12/2026. Bản cài mới mở với dữ liệu trống.

[Desktop](desktop.png) · [Điện thoại 390 px](screen390.png) · [Điện thoại 320 px](screen320.png) · [Giao diện tối](dark.png) · [Lịch trống](empty.png) · [Chi tiêu](expenses.png)

[Chế độ khách](guest.png) và [bộ chọn ngày](date-picker.png) dùng cấu hình tài khoản thử, chặn toàn bộ yêu cầu ra ngoài máy.

## Vấn đề và quyết định

- Trước đây, trên desktop phải cuộn qua lưới cao 864 px để nhập khoản chi. Việc trong ngày nằm trong mục thu gọn. Lịch mới đặt danh sách theo giờ, tổng chi và nút thêm cạnh lưới. Trang Chi tiêu và Chưa xếp lịch có URL riêng, dùng được cả khi mở trực tiếp. Bảng chi tuần vẫn nằm dưới lịch để xem cùng kế hoạch.
- Trên điện thoại, CSS cũ ẩn bộ chọn ngày. Bộ chọn dùng chung cũng đặt mùng 1 vào cột đầu bất kể thứ. Nay bộ chọn mở đúng tháng, căn tuần từ thứ Hai, cho phép nhập ngày, chuyển tháng và thoát bằng Escape. Khi gõ dở ngày, lịch tiếp tục hiển thị ngày hợp lệ trước đó.
- Ngày lớn, màu đỏ Chủ nhật và Be Vietnam Pro giữ tinh thần lịch bloc trong tài liệu thiết kế. Minh họa thung lũng dùng SVG cùng nguồn. Màu xanh ngọc đánh dấu thao tác và ngày chọn. Màu khối việc thuộc về người dùng. Khi cột quá hẹp, chỉ hiện giờ bắt đầu, khoảng giờ đầy đủ nằm trong tên truy cập và chi tiết việc.
- Giữ Angular 22, signals, Dexie, parser tiếng Việt, hàng đợi đồng bộ và PWA. Không có migration hay dependency mới. Lịch cũ lọc toàn bộ việc bảy lần và vẫn dựng bảy cột trên điện thoại. Calendar và ExpenseWeek nay nhóm bản ghi theo ngày một lượt. Điện thoại chỉ dựng một cột giờ. Đây là thay đổi số lượt duyệt và số phần tử, chưa phải số đo độ trễ trên máy thật.
- DateField, RecordList và TaskDetails được tải theo nhu cầu. Giữ route lịch chính đồng bộ để tránh đua điều hướng khi vừa bỏ nháp rồi quay lại Note. Đổi lại có thêm các tệp JS tải riêng. Sau bước này gói ban đầu còn 499,06 kB. Kết quả sau khi tách Dexie ở cuối báo cáo. Mức trần vẫn là 500 kB. Con số này không bao gồm mọi tài nguyên mà service worker tải trước.
- Workspace vẫn kiêm điều hướng, nháp, thao tác dữ liệu và hoàn tác. Đây là nơi cần tách dần khi mở rộng. CSS chung vẫn còn các quy tắc cũ theo breakpoint. Hai tệp planner.css và week.css dùng stylesheet tĩnh để tương thích CSP. Giữ chính sách chặn style nội tuyến của máy chủ.

## Chạy an toàn với Node 24

Từ thư mục lich-ai, nếu chưa có node_modules thì chạy npm ci trước. Dùng một cổng riêng và hồ sơ trình duyệt mới để dữ liệu thử tách khỏi dữ liệu cá nhân.

```sh
npm run build
SIDEKICK_LOCAL_ONLY_TEST=1 node scripts/serve-production.mjs 43255
```

Mở [SideKick cục bộ](http://127.0.0.1:43255). Chế độ này chỉ thay phản hồi cấu hình tài khoản trên máy chủ thử. Không sửa public/account-config.json. npm start bình thường sẽ đọc cấu hình tài khoản hiện có.

## Kiểm tra

```sh
npm run lint
npm run test:core
npm test -- --watch=false
npm run build
npm run test:release-ui -- --workers=2
npx playwright test --project=chromium --workers=2 tests/e2e/{manual,axe,expense-month,mobile-planner,calendar-2a,calendar-2b,backup,calendar-today,appearance}.spec.ts
```

[Axe](axe.json) ghi danh sách mã vi phạm cho mỗi trạng thái ở 390 và 1440 px, cả sáng lẫn tối. Mảng rỗng nghĩa là công cụ không phát hiện vi phạm. Kiểm tra tự động chưa thay thế kiểm thử trình đọc màn hình và điện thoại thật. Chưa dùng Supabase thật, chưa kiểm tra đồng bộ giữa thiết bị thật và chưa triển khai production.

## Đo trước và sau khi tách Dexie, trước bản sửa kéo thả

Đo bằng `npm run build -- --stats-json` trên cùng máy với cùng cấu hình Angular production. Giữ cả ngưỡng cảnh báo và lỗi ở 500 kB.

| Chỉ số | Trước | Sau |
| --- | ---: | ---: |
| JavaScript ban đầu | 438.135 byte | 338.689 byte |
| CSS ban đầu | 60.927 byte | 60.927 byte |
| Tổng ban đầu | 499.062 byte | 399.616 byte |
| Dung lượng truyền ban đầu ước tính | 130,98 kB | 102,27 kB |
| Toàn bộ tệp JS ở thư mục gốc của bản build | 933.057 byte | 933.964 byte |

DataService chỉ tải Dexie khi mở dữ liệu cục bộ hoặc tài khoản. Phiên khách không yêu cầu tệp database trong thử nghiệm Chrome khi tắt service worker. Phiên dùng dữ liệu cần tải thêm tệp 100,36 kB khi chưa có cache. PWA vẫn tải trước các tệp JS để dùng ngoại tuyến. Tổng JS tăng 907 byte. Chưa đo thời gian mở lịch trên mạng di động thực tế.

Khi đổi phiên, ứng dụng đóng kho cũ và bỏ qua kết quả tải trễ. Đã thêm kiểm thử đổi sang khách khi đang mở kho cục bộ. Đã thử chặn yêu cầu tải tệp database lần đầu trên Chrome, sau đó chọn “Tải lại trang” và xác nhận lịch mở thành công.

So sánh ảnh của hai bản build trên Chrome với cùng dữ liệu kiểm thử, thời điểm cố định và chế độ giảm chuyển động. Cả 11 cặp ảnh khớp từng pixel, gồm [desktop](bundle/desktop.png), [mobile 390](bundle/screen390.png), 320, 1024, giao diện tối, lịch trống, Chi tiêu, Chưa xếp lịch, Note, phiên khách và bộ chọn ngày. CSS biên dịch giống nhau từng byte.

## Kết quả tại `0f2bb20`

**[132/132 bài Playwright đạt](playwright-132.txt)** trên worktree riêng với Node 24.22.3. Đã đối chiếu tên bài, vị trí và trình duyệt với [131 bài trước](playwright-131.txt). Cả 131 bài đều có mặt và thêm một bài giữ chuột sát mép trên lịch. Không bỏ qua bài nào.

| Nhóm | Chromium | WebKit | PWA cục bộ | Tổng |
| --- | ---: | ---: | ---: | ---: |
| Phát hành | 54 | 26 | 7 | 87/87 |
| Bổ sung | 45 | 0 | 0 | 45/45 |
| Tổng | 99 | 26 | 7 | 132/132 |

Build và lint đạt. Core đạt 141/141, Angular đạt 26/26. Hai nhóm Playwright lần lượt mất 1,5 và 1,4 phút với hai worker. SHA-256 của 61 tệp build khớp sau từng nhóm. Angular báo gói ban đầu 399,63 kB, gồm 338.689 byte JS và 60.946 byte CSS. Dung lượng truyền ước tính 102,23 kB. Ngưỡng 500 kB giữ nguyên.

### Hồi quy kéo thả

Trên bản cũ, khi giữ chuột ở 13 px, mép trên lịch tự cuộn tới 19 px nên lần thả bị hủy. Bản sửa giới hạn bước cuộn theo phần lịch còn khuất ở cả hai đầu. Bài mới kiểm tra vị trí qua nhiều khung hình, trạng thái xem trước và giờ đã lưu. Bài gốc kiểm tra cả 06:00 và 24:00. Mỗi bài đạt 12/12 lượt trước khi chạy toàn bộ. 24 lượt này tính riêng.

```sh
npx playwright test -c playwright.release.config.ts --project=chromium -g 'giữ chuột sát|kéo bám biên' --repeat-each=12 --workers=2
```
