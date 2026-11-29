# Tiến độ triển khai

Nhánh build/all-phases từ main tại 5a36a68. Phạm vi lượt hiện tại chỉ bước 0, dừng ở phase-1b.

| Mục | Trạng thái | Commit |
|---|---|---|
| 0a | Đạt năm lệnh | e07355d |
| 0b | Đạt năm lệnh | 9c0c2b2 |
| 0c | Đạt năm lệnh | 3f6ea09 |
| 0d | Đạt năm lệnh | ba88704 |
| 0e | Đạt năm lệnh | f697985 |
| 0f | Đạt năm lệnh | 4977e39 |
| 0g | Đạt năm lệnh | c379f1b |
| 0h | Đo browser-stats trước/sau import từng hàm Zod; giữ budget | commit hiện tại |
| 0i | Chờ | |

## Bảo quản phần giai đoạn 2

Toàn bộ file lịch dở (calendar.spec.ts, layout.test.ts, calendar.ts, layout.ts, PLAN.md và bản App/CSS tích hợp) đã chuyển vào tests/pending/phase-2 rồi cất bằng git stash. Stash mang tên “pending phase 2 originals; restore after phase-1b”. Khi được phép làm giai đoạn 2, dùng git stash apply với stash đó, sau đó chuyển từng file về đúng đường dẫn. Không xóa hoặc đổi kỳ vọng test.

Các thay đổi bước 0 được sao lưu trong tmp/step0-saved (Git bỏ qua) để chia từng commit độc lập. Không phục hồi giai đoạn 2 trong lượt này.

## Kiểm tra ban đầu

CLI thêm analytics UUID vào angular.json trước lượt làm. Đặt analytics false, bỏ qua toàn bộ .vscode và thư mục sinh ra. WebServer E2E dùng cổng 43177 vì 4200 có app chạy sẵn.
