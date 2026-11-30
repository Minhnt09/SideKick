# Lịch AI

Lịch cá nhân bằng tiếng Việt: xem ngày/tuần, lên lịch và tích xong việc, giữ việc chưa xếp lịch, ghi chi tiêu VND, viết Note và nhập nhanh theo mẫu câu. Angular standalone + signals, Dexie/IndexedDB lưu ngay trong trình duyệt; bộ phân tích theo quy tắc, không dùng LLM.

![Lịch tuần, chế độ sáng](docs/reviews/mvp/1440-light-calendar-week.png)
![Lịch ngày, chế độ tối](docs/reviews/mvp/390-dark-calendar-day.png)

Bốn tình huống nghiệm thu đã có kiểm thử. Bảng tổng chi theo nhóm và Note hoàn thiện ở phase-4c; sidebar cạnh lịch tuần và ô thêm nhanh Chưa xếp lịch hoàn thiện ở phase-4d. Xem [checklist MVP](docs/reviews/mvp/CHECKLIST.md) và [tiến độ](docs/PROGRESS.md), không coi mọi phần đặc tả đã hoàn tất.

## Chạy tại máy

Node 24 theo `.nvmrc`, npm theo `package.json`:

```sh
nvm use
npm ci
npm start
```

Mở http://localhost:4200. `npm run build` tạo bản sản xuất trong `dist/lich-ai/`. Không cần máy chủ dữ liệu hay API key. Dữ liệu chỉ thuộc trình duyệt, origin và thiết bị hiện tại; không tự sang máy khác.

## Kiểm tra

Cài Chrome và WebKit cho Playwright (thư viện hệ thống có thể cần quyền quản trị):

```sh
npx playwright install chrome
npx playwright install --with-deps webkit
```

Chạy đủ năm lệnh theo thứ tự:

```sh
npm run lint
npm run test:core
npm test -- --watch=false
npm run build
npm run test:e2e
```

Playwright tự khởi chạy webServer cổng 43177. Chromium chạy giao diện; project `webkit-data` kiểm tra các luồng dữ liệu trên WebKit. Kiểm tra hai tab dùng hai trang trong cùng browser context; kiểm tra khôi phục dùng context trống riêng. Axe audit ở 390/1440, sáng/tối. Mặc định, ảnh và JSON axe ghi trong thư mục riêng của từng test dưới `test-results/` (Git bỏ qua), không ghi đè ảnh duyệt đã lưu.

Để chủ động chụp lại ảnh duyệt và cập nhật JSON axe trong `docs/reviews/`:

```sh
CAPTURE_REVIEW=1 npm run test:e2e
```

Hoặc chỉ chụp lại sidebar:

```sh
CAPTURE_REVIEW=1 npx playwright test tests/e2e/phase-4d-review.spec.ts --project=chromium
```

Chỉ giá trị `CAPTURE_REVIEW=1` bật ghi vào tài liệu. Chế độ này cố ý tạo thay đổi Git ở ảnh/JSON; xem lại trước khi commit. Chạy kiểm tra thường bằng `npm run test:e2e` để giữ cây làm việc sạch.

Vitest Angular chỉ chạy test trong `src/`; `vitest.core.config.ts` chạy độc lập `tests/core/`. Không dùng `.skip`, `.only` hoặc nới ngưỡng để vượt kiểm tra.

## Cấu trúc và quy tắc

```text
src/core/              db, schema, truy vấn, operations/Hoàn tác, backup, parser, lib
src/app/services/      bọc lõi, signals, liveQuery → from → toSignal, clock
src/app/components/    lịch, kéo bằng Pointer Events, form, Nhập nhanh
src/app/pages/         các màn; Note/Chi tiêu/Sao lưu tải khi mở
src/styles/tokens.css  nguồn màu duy nhất, sáng/tối theo prefers-color-scheme
tests/core/           test lõi không Angular
tests/e2e/            Playwright, accessibility, ảnh duyệt
docs/                 đặc tả, quyết định, tiến độ và review
```

`src/core/**` không được import `@angular/*`, không đọc đồng hồ hệ thống ngầm; service truyền clock vào. ESLint kiểm tra ranh giới này và regex parser. Màu component đọc token; dùng Be Vietnam Pro Latin/Vietnamese 400/600/700 với [giấy phép SIL OFL](public/licenses/be-vietnam-pro-OFL.txt). Không dùng HTML từ nội dung người nhập. Mọi thao tác kéo có đường thay thế bằng form/bàn phím.

Đặc tả: [01 Ý tưởng](docs/01-y-tuong.md), [02 Thiết kế](docs/02-design.md), [03 Kỹ thuật](docs/03-ky-thuat.md), [04 Ca kiểm thử](docs/04-test-cases.md), [05 Định hướng thiết kế](docs/05-design-direction.md). Lựa chọn triển khai: [DECISIONS.md](docs/DECISIONS.md). Bản xem màu trong `docs/preview/` không thuộc đặc tả sản phẩm.

## Sao lưu dữ liệu

Mở **Cài đặt**, chọn **Xuất JSON** và giữ file tải xuống. File gồm việc có lịch/chưa lịch, khoản chi và Note; không xuất bộ đếm nội bộ `dataRev`/`lastRestoreRev`.

Để khôi phục: **Chọn bản sao**, kiểm tra số lượng xem trước, rồi **Thay thế toàn bộ**. App kiểm tra phiên bản/kiểu dữ liệu và khởi tạo tải bản sao dữ liệu hiện tại trước khi thay thế. Trình duyệt không xác nhận file đã được lưu vào đĩa. Nếu dữ liệu đổi trong lúc xác nhận, khôi phục bị hủy và yêu cầu thử lại; Hoàn tác cũ bị chặn sau khôi phục. Hoàn tác chỉ thuộc tab hiện tại. Xóa dữ liệu trang có thể mất IndexedDB, nên giữ bản sao JSON bên ngoài trình duyệt.
