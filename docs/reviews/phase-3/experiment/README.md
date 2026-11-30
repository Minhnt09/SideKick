# Thử kỹ thuật CDK / Pointer Events

Đây là bản thử dùng một lần, không thuộc đặc tả và không nhập vào ứng dụng. Mã thật của Pointer Events dùng chung với app để kết quả không chỉ là mô phỏng thuật toán.

- `main.ts`: Angular standalone, CDK Drag/Handle thật (22.3.0), constrain position theo 12 px = 15 phút, delay touch 150 ms; cạnh bên là Pointer Events và resize riêng.
- `pointer-main.ts`: cùng harness, bỏ CDK để đo chênh lệch gói. Không phải một ứng dụng khác cần duy trì.
- `probe.mjs`: Chrome thật, chuột và CDP touch ở viewport 1180 × 820, có và không có tay cầm CDK. Chờ Angular render kết quả trước khi đọc.
- `results.json`: số đo từ lần chạy, gồm cả phần cuộn dư do quán tính giữa các cử chỉ. Test app dùng dừng ngón tay trước khi nhấc để kiểm tra chính xác không cuộn khi kéo.

| Thử | CDK | Pointer Events |
|---|---|---|
| Chuột dịch 48 px | Dịch 48 px khi constrain trừ đúng điểm cầm | Dịch 48 px |
| Bước 15 phút | Cần constrain tùy chỉnh 12 px | Lõi riêng quy đổi 12 px, dùng cùng quy tắc giờ form |
| Mép dưới tăng 24 px | Không có resize trong Drag; cần phần tự viết | Resize tự viết tăng 160 → 184 px |
| Vuốt thân, có tay cầm | Cuộn 69 px, không kéo | Cuộn 72 px, không kéo |
| Nhấn giữ 200 ms, không tay cầm | Có đổi vị trí đồng thời cuộn khoảng 70 px | Không áp dụng nhấn giữ; dùng tay cầm riêng |
| Kéo tay cầm touch | Đổi vị trí, cuộn dư 2 px trong harness | Đổi vị trí, cuộn dư 0–3 px trong harness |

Chọn **Pointer Events + tay cầm riêng**. Cả hai cần adapter lịch theo phút, biên ngày, preview, resize, hủy ngoài và commit khi thả. Pointer Events dùng chung capture/cancel cho move và resize, không thêm CDK vào bundle vốn 451,02 kB. Bản thử có CDK so với bản Pointer-only đo dưới cùng điều kiện; số cuối ghi ở DECISIONS.md.

Tài liệu tham chiếu: [Angular CDK Drag and Drop](https://angular.dev/guide/drag-drop), [W3C Pointer Events: touch-action và capture](https://www.w3.org/TR/pointerevents/). Tay cầm dùng touch-action:none từ trước pointerdown; thân khối giữ pan-y. Không đổi touch-action sau khi đã nhấn giữ vì trình duyệt đã quyết định hướng xử lý cử chỉ.

Để chạy lại từ lich-ai (các file tạm nằm trong tmp/, không sửa dependency khai báo):

```sh
npm install --no-save --package-lock=false @angular/cdk@22.3.0
# Tạo tsconfig tạm extends ../../../../tsconfig.app.json hoặc theo lệnh bên dưới.
node --input-type=module -e "import {writeFileSync} from 'node:fs'; writeFileSync('tmp/lab.tsconfig.json', JSON.stringify({extends:'../tsconfig.app.json',include:['../docs/reviews/phase-3/experiment/main.ts'],exclude:[]}));"
npx ng build --browser docs/reviews/phase-3/experiment/main.ts --ts-config tmp/lab.tsconfig.json --output-path tmp/cdk-lab
python3 -m http.server 43178 --bind 127.0.0.1 --directory tmp/cdk-lab/browser
# Terminal khác:
node docs/reviews/phase-3/experiment/probe.mjs
```

Sau khi thử, dừng server và `npm prune --ignore-scripts`. Không mang dependency CDK hoặc mã harness vào app.
