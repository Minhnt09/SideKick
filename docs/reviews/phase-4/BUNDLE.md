# Gói giai đoạn 4

Số đo production từ Angular CLI, JS/CSS initial. Không tính font/ảnh như byte JavaScript, không giấu lịch vào chunk tải ngay. TaskPage vẫn eager; form nhập tay chỉ tải khi mở.

| Mốc | Initial |
|---|---:|
| Trước giai đoạn 4 (phase-3, đo lại) | 464,20 kB |
| Chỉ tách route, form còn eager | 477,12 kB |
| Tách route + Zod Mini + form chỉ tải khi mở | 432,15 kB |
| Hoàn thiện Nhập nhanh | 451,20 kB |

Kết quả cuối giảm 13,00 kB so với trước giai đoạn 4, dù đã thêm router và parser/UI Nhập nhanh. Còn 48,80 kB trước ngưỡng cảnh báo 500 kB. Ước lượng truyền của initial cuối là 123,33 kB. Không tăng budget.

| Chunk tải khi cần | Kích thước raw |
|---|---:|
| Phần dùng chung form/Angular Forms | 50,73 kB |
| Chi tiêu | 4,13 kB |
| Lõi sao lưu/khôi phục | 1,99 kB |
| Màn Sao lưu | 1,16 kB |
| Note | 868 byte |
| Entry form | 93 byte |

Note, Chi tiêu và Sao lưu dùng loadComponent, không preload. Lịch chính không chờ tải route phụ. Người mở form/route phụ phải trả chi phí chunk tương ứng; không coi phần đó là đã biến mất khỏi toàn app. Backup core cũng dùng dynamic import khi xuất/đọc/khôi phục. Không có date-fns trong dependency hoặc import app, nên không cần đổi import hoặc thêm package.

Dùng Zod Mini theo API chức năng để giữ được kiểm tra strict/trim/giới hạn và giảm chi phí runtime. Giữ nguyên toàn bộ test schema, dữ liệu và sao lưu cũ; không bỏ validation để giảm gói.
