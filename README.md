# SideKick · v0.2.3

Lịch cá nhân tiếng Việt, chi tiêu VND và Note, có Nhập nhanh theo mẫu câu. Cài vào màn hình chính, mở offline sau lần tải đầu. Dữ liệu nằm trong IndexedDB của trình duyệt/thiết bị, không tự đồng bộ. [Checklist](docs/reviews/mvp/CHECKLIST.md) và [tiến độ](docs/PROGRESS.md) ghi rõ phạm vi và giới hạn.

Bản tài khoản Supabase được bật riêng bằng cấu hình; bản mặc định tiếp tục lưu cục bộ. Xem [kế hoạch và bằng chứng nghiệm thu](docs/06-ke-hoach-tai-khoan-va-database.md) và [cấu hình, chuyển mốc, khôi phục, chỉ đọc](docs/07-van-hanh-tai-khoan.md). Chưa bật đăng ký công khai trên production.

Bản triển khai tại [sidekick-theta-eight.vercel.app](https://sidekick-theta-eight.vercel.app).

Chọn **Sáng / Tối** cạnh **Hôm nay** để đổi giao diện. Lần đầu chọn màu theo thiết bị, sau đó chỉ đổi khi bấm nút; lựa chọn được giữ trên trình duyệt này, không đưa vào file sao lưu.

## Hình ảnh

Ảnh lấy từ bản production bằng `CAPTURE_REVIEW=1`, không phải mockup.

![Lịch tuần sáng](docs/reviews/v0.2/1440-light-calendar.png)
![Lịch tuần tối](docs/reviews/v0.2/1440-dark-calendar.png)
![Sidebar Chi tiêu](docs/reviews/v0.2/light-sidebar.png)
![Nhập nhanh hỏi ý định](docs/reviews/v0.2/1440-light-quick.png)
![Lịch trên điện thoại](docs/reviews/v0.2/390-light-calendar.png)

## Chạy và kiểm tra

Node 24 theo `.nvmrc`, npm theo `package.json`:

```sh
nvm use
npm ci
npm start
```

Dev server http://localhost:4200 **không đăng ký service worker**. Kiểm tra PWA bằng bản production:

```sh
npm run build
npm run preview
```

Mở http://127.0.0.1:43177. Đầu ra thật: **`dist/lich-ai/browser`** (`angular.json`: outputPath `dist/lich-ai`, builder application tạo nhánh `browser`). Không có SSR. Lần đầu cần mạng; service worker tải vỏ app, mọi chunk/phông/icon để các màn mở offline. Worker không truy cập hay thay đổi IndexedDB.

Năm lệnh kiểm tra:

```sh
npm run lint
npm run test:core
npm test -- --watch=false
npm run build
npm run test:e2e
```

`test:e2e` tự build production, chạy static server có rewrite/header giống cấu hình Vercel. Chromium kiểm UI/axe; WebKit kiểm dữ liệu; project `production-pwa` kiểm worker thật, offline, manifest/icon/CSP và cập nhật có dữ liệu/nháp. Cổng 43178 chỉ phục vụ thử cập nhật, endpoint thử chỉ bật trong server test và không được deploy. Hai tab dữ liệu dùng hai trang trong cùng browser context; khôi phục thử trong context trống riêng. Vitest Angular chạy `src/`; `vitest.core.config.ts` chạy `tests/core/` độc lập.

Cài browser khi cần:

```sh
npx playwright install chrome
npx playwright install --with-deps webkit
```

Các tệp đầu ra Playwright mặc định nằm trong `tmp/playwright/` (Git bỏ qua). Với bộ E2E, dùng `CAPTURE_REVIEW=1` để lưu ảnh/JSON duyệt giao diện vào `docs/reviews/`:

```sh
CAPTURE_REVIEW=1 npm run test:e2e
# Chỉ chụp ảnh phát hành và màn PWA:
CAPTURE_REVIEW=1 npx playwright test tests/e2e/release-review.spec.ts tests/e2e/pwa.spec.ts --project=chromium --project=production-pwa
```

Chạy Lighthouse khi preview đang mở (Chrome đã cài):

```sh
CHROME_PATH=/usr/bin/google-chrome npx lighthouse http://127.0.0.1:43177 --only-categories=performance,accessibility,best-practices --chrome-flags="--headless=new --no-sandbox" --output=json --output-path=tmp/lighthouse.json --quiet
```

PWA được kiểm tương đương bằng các ca production nêu trên; Lighthouse hiện không còn category PWA. Kết quả đo localhost và nhận xét tại [review v0.2](docs/reviews/v0.2/README.md), không thay thế thử iPhone/Android thật.

## Vercel

Trên Vercel, dùng thư mục gốc của repo làm Root Directory. Framework Angular, Node **24.x**, build `npm run build`, Output Directory **`dist/lich-ai/browser`**. `vercel.json` chứa các giá trị build/output và rewrite mọi route về `/index.html` khi không có file tĩnh tương ứng, nên reload `/note`, `/chi-tieu` không 404.

Worker/manifest/index có `Cache-Control: no-cache`; CSP chỉ cho script/phông/worker cùng nguồn, không `unsafe-eval` hoặc inline script. `style-src-attr` cho inline style để lưới Angular đổi vị trí/kích thước; style sheet vẫn cùng nguồn. Dùng HTTPS của Vercel cho cài PWA/service worker; localhost được dùng khi kiểm thử.

## Cài PWA và cập nhật

- **iPhone:** mở URL HTTPS bằng Safari, Chia sẻ → **Thêm vào Màn hình chính**; bật **Mở như ứng dụng web** nếu máy có tùy chọn này, rồi Thêm. [Hướng dẫn Apple](https://support.apple.com/en-az/guide/iphone/iphea86e5236/26/ios/26).
- **Android:** mở bằng Chrome, menu ⋮ → **Cài đặt ứng dụng** hoặc **Thêm vào màn hình chính**, làm theo hộp xác nhận. [Hướng dẫn Chrome](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en).
- Mở online một lần và đợi vỏ app tải xong trước khi dùng offline. Cài app không đồng bộ/chuyển dữ liệu giữa thiết bị. Sao lưu trước khi đổi trình duyệt/origin hoặc cài; nếu app đã cài chưa có dữ liệu, khôi phục JSON trong app đó.
- Khi có phiên bản sẵn sàng, app báo **Có bản mới** và nút **Tải lại**. Không tự reload. Nút bị khóa khi còn nháp form/Nhập nhanh/ô thêm nhanh hoặc đang ghi/đang chọn bản khôi phục; lưu hoặc chủ động bỏ nháp rồi bấm Tải lại. Reload nhận trọn phiên bản, không kích hoạt riêng JS mới giữa màn đang dùng. [Cơ chế Angular](https://angular.dev/ecosystem/service-workers/communications).

Manifest sáng/tối và icon lịch bloc (số 7 Chủ nhật đỏ) sinh trực tiếp từ `src/styles/tokens.css`. Theo chuẩn, mỗi manifest chỉ có một cặp màu: app chọn manifest theo chế độ khi mở; sau cài, cách OS cập nhật màu launch screen/icon phụ thuộc trình duyệt. Giao diện và theme-color trong app luôn theo thiết bị.

## Sao lưu, khôi phục và lưu trữ

Mở **Sao lưu** ở cuối trang để xem trạng thái **đã/chưa được trình duyệt giữ bền**, rồi **Xuất JSON** và giữ file ngoài trình duyệt. App gọi `navigator.storage.persist()` sau lần ghi thành công đầu tiên trong phiên nếu chưa được giữ bền; không lặp yêu cầu sau mỗi thao tác. Safari có thể dọn dữ liệu khi không cài app và ít dùng lâu ngày; giữ bền hoặc cài app vẫn không thay thế bản sao lưu. [Chính sách lưu trữ WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/).

Tên bản sao có dạng `sidekick-sao-luu-YYYY-MM-DD.json` theo ngày địa phương. Để khôi phục, bấm **Chọn bản sao**, xem số lượng, rồi bấm **Thay thế toàn bộ**. Giới hạn mỗi tệp là 10 MB. Các tệp `lich-ai-*.json` cũ vẫn dùng được. App kiểm phiên bản/kiểu, khởi tạo tải bản sao hiện tại trước khi thay thế; không khẳng định trình duyệt đã ghi file vào đĩa. Nếu dữ liệu đổi trong lúc xác nhận, khôi phục bị hủy và yêu cầu thử lại. JSON gồm việc có/chưa lịch, khoản chi và Note; không chứa `dataRev`/`lastRestoreRev`. Xóa dữ liệu trang có thể mất dữ liệu; không có máy chủ đồng bộ.

## Kiến trúc và đặc tả

```text
src/core/               Dexie, Zod, truy vấn, operations, backup, parser và lib
src/app/services/       bọc lõi, signals, liveQuery → from → toSignal; clock/PWA/lưu trữ
src/app/components/     lịch, Pointer Events, form và Nhập nhanh
src/app/pages/          các màn, Note/Chi tiêu/Sao lưu tải khi mở
src/styles/tokens.css   nguồn màu duy nhất, sáng/tối theo prefers-color-scheme
public/                 manifest/icon, giấy phép phông và script theme
scripts/                sinh tài sản PWA, static server kiểm production
tests/core/            Vitest lõi độc lập Angular
tests/e2e/             Playwright/axe, dữ liệu đa tab và PWA thật
docs/                  đặc tả, quyết định, tiến độ và review
```

`src/core/**` không import `@angular/*`, không đọc đồng hồ ngầm; caller tiêm clock. Hoàn tác dùng ảnh trước/sau và `rev`, `dataRev`/`lastRestoreRev` được kiểm/tăng trong cùng giao dịch; lỗi rollback toàn nhóm, thay đổi cũ bị chặn sau khôi phục. Lịch sử Hoàn tác thuộc tab hiện tại. Parser theo mẫu thuần core, không LLM; 56 ca đặc tả cùng ca biên. Mọi thao tác kéo có form/bàn phím thay thế. Không dùng HTML do người nhập, không bỏ/skip/nới test để qua kiểm tra.

Một phông Be Vietnam Pro Latin/Vietnamese 400/600/700, tự host cùng [giấy phép SIL OFL](public/licenses/be-vietnam-pro-OFL.txt). Đặc tả: [01](docs/01-y-tuong.md), [02](docs/02-design.md), [03](docs/03-ky-thuat.md), [04](docs/04-test-cases.md), [05](docs/05-design-direction.md). Lựa chọn triển khai ở [DECISIONS](docs/DECISIONS.md). `docs/preview/` chỉ là bản duyệt màu cũ.
