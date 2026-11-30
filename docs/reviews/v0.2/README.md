# Release v0.2 · Vercel/PWA

Kế hoạch trước code: PLAN.md. Spec commit riêng `d0bcc1e`: chỉ chuyển PWA vào Bản đầu 01 §6 và thêm một dòng 03 §14. Các mục đặc tả khác không đổi.

## Kiểm tra và giới hạn

- Angular worker 22.3.0 chỉ bật production. Ngws config chỉ assetGroups prefetch file tĩnh, `dataGroups: []`, không DB schema/migration/xóa IndexedDB. Offline kiểm đủ việc có lịch, chưa lịch, khoản chi và Note, các route tải lại và phông đã cache.
- Manifest light/dark, tên/lang/start/scope/standalone và cả PNG 192/512 thường/maskable được kiểm thật, gồm header kích thước PNG. Màu manifest so trực tiếp computed CSS token; script theme cùng nguồn, Apple 180. Icon là lịch bloc CN/số 7 đỏ, SVG vector và PNG sắc nét, không gradient hoặc mẫu Angular mặc định.
- Test update chạy worker thật trên server production 43178: index phiên bản 2 đổi nội dung và hash trong ngsw, worker tải/kiểm tra và phát VERSION_READY; không mock dịch vụ Angular. Đang có nháp thì Tải lại bị khóa, không navigation tự động, giá trị giữ nguyên; Lưu rồi Tải lại nhận index phiên bản 2 và giữ việc/Note trong DB. Endpoint thử chỉ tồn tại khi env PWA_TEST_UPDATES=1, không nằm trong thư mục deploy.
- Storage unit test kiểm tra chưa ghi không persist, yêu cầu chỉ một lần khi bị từ chối, đã giữ bền thì không gọi persist. E2E kiểm tra first write/Undo không lặp, Cài đặt báo đúng. Trình duyệt có thể thu hồi dữ liệu; không hứa cài app/bền đồng nghĩa có bản sao.
- Vercel JSON output dist/lich-ai/browser, SPA rewrite và headers được kiểm bằng local static server. Route con reload không 404; SW/json/manifest/index no-cache, nosniff/referrer/CSP, script không unsafe-inline hoặc unsafe-eval. Dexie/phông/download vẫn hoạt động, console error trống trong smoke test. Chưa deploy lên Vercel thật, chưa thử cài trên iPhone/Android vật lý.

## Tự soát theo 05 §5

Giữ màu/token và phông có dấu tiếng Việt. Lịch/sidebar không thiết kế lại. Chỉ thêm thông báo cập nhật trung tính và đoạn trạng thái tại Cài đặt. Không thẻ lặp/gradient/bóng/hover động.

Ảnh 390 cho thấy banner ban đầu ở sau editor Note toàn màn hình: đã cho nổi phía trên. Sau đó phát hiện khoảng cách cố định che một phần toast ghi, đã thay bằng đo hình học toast sau render/resize; ảnh cuối hai thông báo cách nhau 12px, nút Hoàn tác không bị che. Focus ở ô nội dung vẫn rõ; Tải lại bị khóa cùng lời giải thích cách xử lý nháp. Desktop 1440 không thay bố cục và không tự cuộn/reload khi bản mới đến. Reduced motion bật trong chụp/axe.

Ảnh icon 192/512 không bị răng cưa ở cỡ cài, số đỏ có chữ CN để nghĩa Chủ nhật rõ; maskable thu nội dung vào vùng an toàn, nền luôn có màu đúng token. Chế độ tối dùng nền lịch tối và mực tương ứng, không nền đen/xanh chói.

Axe quét toàn trang ở 390/1440 × sáng/tối cho update có nháp và Cài đặt: 8 trạng thái mới, không disable/exclude rule. Kết quả tại axe-*.json. Các audit giao diện cũ vẫn chạy trong bộ E2E, default ghi test-results để không làm bẩn lịch sử.

## Lighthouse

Lighthouse 13.6.0, Chrome headless, mobile mặc định trên localhost với CSP/headers production. Lần cuối: **Performance 99, Accessibility 100, Best practices 100**. Báo cáo rút gọn LIGHTHOUSE.json và lệnh README gốc; điểm phụ thuộc máy, không phải cam kết tốc độ trên thiết bị thật. Insights còn cache TTL, forced reflow và chuỗi tài nguyên/render blocking; không nới budget hay tắt kiểm tra để có điểm.

CLI không có category PWA hiện tại; kiểm tương đương bằng manifest/icons/SW registration/offline/data/update/secure context của Playwright thay vì ghi điểm PWA không tồn tại.

## Chụp ảnh duyệt

Đã chạy `CAPTURE_REVIEW=1 npx playwright test tests/e2e/pwa.spec.ts tests/e2e/release-review.spec.ts --project=production-pwa --project=chromium` sau build production. Ảnh lịch sáng/tối, sidebar, Nhập nhanh, điện thoại và Cài đặt/cập nhật có nháp được nhúng vào README gốc. Default test không ghi lại thư mục này.
