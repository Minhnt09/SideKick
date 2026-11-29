# Lịch AI

Ứng dụng lịch cá nhân. Đặc tả và định hướng thiết kế nằm trong [docs/](docs/).

## Chạy trên máy

Dùng Node đã ghim trong `.nvmrc`.

```sh
nvm use
npm ci
npm start
```

Mở `http://localhost:4200`. Chạy `npm run build` để tạo bản dựng và `npm test -- --watch=false` để chạy bộ kiểm thử Angular một lần.

## Kiểu giao diện

[src/styles/tokens.css](src/styles/tokens.css) chứa màu sáng/tối và ánh xạ token sang các utility Tailwind. Khi viết giao diện, dùng các utility màu theo token. Màu theo lựa chọn sáng/tối của thiết bị.

Be Vietnam Pro được đóng gói từ `@fontsource/be-vietnam-pro` với các subset Latin và Vietnamese ở độ đậm 400, 600 và 700. [Giấy phép SIL OFL](public/licenses/be-vietnam-pro-OFL.txt) được phân phối cùng bản dựng.

## Kiểm tra giai đoạn 1

```sh
npm run lint
npm run test:core
npm test -- --watch=false
npm run build
npm run test:e2e
```

Playwright khởi chạy webServer tự động trên cổng 43177. Project chromium dùng Chrome cài trên máy, project webkit-data chạy cùng các ca dữ liệu bằng WebKit. Cài browser bằng npm exec -- playwright install webkit nếu cần. Ảnh kiểm tra nằm trong `docs/reviews/phase-1/`. Vitest của Angular chỉ chạy test trong `src/`; `vitest.core.config.ts` chạy riêng `tests/core/`.
