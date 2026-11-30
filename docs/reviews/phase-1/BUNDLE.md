# Phân tích gói bước 0h

Tổng JS/CSS ban đầu giảm từ 781.52 kB xuống 417.89 kB. Ngưỡng cảnh báo giữ ở 500 kB. Nhập từng hàm Zod thay namespace, không đổi schema. Số byte từng phần được cộng từ bytesInOutput của esbuild.

## Trước tối ưu

| Năm phần lớn nhất | Byte trong đầu ra |
|---|---|
| node_modules/dexie/dist/dexie.js | 100017 |
| node_modules/@angular/core/fesm2022/_debug_node-chunk.mjs | 79190 |
| node_modules/@angular/forms/fesm2022/forms.mjs | 45030 |
| node_modules/zod/v4/core/schemas.js | 37904 |
| node_modules/zod/v4/core/compile.js | 29669 |

## Sau tối ưu

| Năm phần lớn nhất | Byte trong đầu ra |
|---|---|
| node_modules/dexie/dist/dexie.js | 99843 |
| node_modules/@angular/core/fesm2022/_debug_node-chunk.mjs | 79203 |
| node_modules/@angular/forms/fesm2022/forms.mjs | 45030 |
| node_modules/@angular/core/fesm2022/_pending_tasks-chunk.mjs | 24299 |
| node_modules/zod/v4/core/schemas.js | 22093 |
