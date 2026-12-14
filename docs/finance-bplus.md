# Chi tiêu B+ · v0.3 đợt 1

Bản cơ sở 9f717c7. Chỉ trang Chi tiêu độc lập dùng bố cục mới. Bảng trong Lịch giữ nguyên. Tổng thu và ngân sách chưa có dữ liệu nên chưa hiển thị. Không có migration hay thay đổi giao thức đồng bộ.

## Đối soát

- Tải /chi-tieu với dữ liệu thử và đối chiếu /chi-tieu?finance=classic trong cùng trình duyệt. Tổng tháng, tổng ngày và phân nhóm phải bằng nhau.
- Thử tháng trống, tháng nhuận, một nhóm, nhiều nhóm, chuyển năm, sửa khoản chi, tải lại, kéo đổi ngày và Hoàn tác. Thử cả hai theme và chế độ ngoại tuyến.
- Chạy npm run test:release-ui sau khi build. Chạy thêm npx playwright test expense-month.spec.ts backup.spec.ts mobile-planner.spec.ts --project=chromium cho giao diện dự phòng, sao lưu và mobile.

## Quay lui

Mở trực tiếp /chi-tieu?finance=classic để dùng giao diện cũ. Nếu cần quay lui toàn bộ, dùng Vercel rollback về bản production đã xác minh ngay trước lần phát hành này, kiểm tra alias, tải lại và kiểm tra bản cập nhật PWA. Không xóa dữ liệu trang, hàng đợi hoặc phục hồi database cho lỗi giao diện.

Bản gốc trước đợt 1 trên Vercel là dpl_C7m79UofjvKLjx3XVZdu5jswardt. Đã thử khôi phục bản sao chỉ đọc vào cơ sở dữ liệu cục bộ tạm và kiểm tra RLS. Bản sao máy chủ không bao gồm dữ liệu chưa đồng bộ của từng thiết bị. Cần cấu hình riêng workflow sao lưu hằng ngày theo tài liệu 11-backup-va-restore.md.
