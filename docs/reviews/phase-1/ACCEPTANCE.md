# Đối chiếu 01 §7

| Tiêu chí | Kết quả trong giai đoạn 1 | Bằng chứng |
|---|---|---|
| Việc chưa lịch, sửa tên, xếp và bỏ lịch, tích xong và tìm nhóm Đã xong | Đạt qua danh sách và form nhập tay | manual.spec.ts |
| Sửa ngày khoản chi | Đạt | manual.spec.ts |
| Note lưu sau reload, tìm theo nội dung, sửa, xóa và Hoàn tác | Đạt | manual.spec.ts |
| Xuất rồi khôi phục đủ bốn loại dữ liệu trên môi trường trống | Đạt | backup.spec.ts |

Lưới lịch, kéo thả và Nhập nhanh thuộc các giai đoạn sau. Bộ câu 04 chưa được triển khai. Cảnh báo build initial bundle khoảng 774 kB vượt mức cảnh báo 500 kB, vẫn dưới mức lỗi 1 MB. Cần đánh giá tải theo màn hình khi mở rộng app.

Vitest mặc định Angular và Vitest lõi chạy trên hai tập file riêng. Cấu hình gốc không tự nạp vitest.core.config.ts, nên không có xung đột khi chạy cả hai lệnh.

Tiêu chí 3 được kiểm qua test “sửa khoản chi và Note lưu sau reload, tìm không dấu, xóa hoàn tác” trong tests/e2e/manual.spec.ts. Test tạo Note có nội dung Đọc báo cáo, tải lại trang, tìm doc bao, sửa nội dung, xóa rồi bấm Hoàn tác để xác nhận Note xuất hiện lại.
