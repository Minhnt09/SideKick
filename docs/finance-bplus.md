# Chi tiêu B+ · v0.3.0

Dùng nút mắt bên cạnh tiêu đề Chi tiêu để che hoặc hiện số tiền. Thiết bị nhớ lựa chọn theo tài khoản, cùng tab, lịch và nhóm chi gần nhất đã lưu từ biểu mẫu. Dùng Esc để đóng trình chỉnh ngân sách hoặc bỏ lọc. Trên điện thoại, vuốt ngang để chuyển tab. Dữ liệu tự do, lệnh nhập nhanh và bản sao lưu vẫn có thể chứa số tiền.

Đợt 2 đã thêm thu nhập, ngân sách, IndexedDB v3, backup V2 và giao thức đồng bộ V2. Đợt 3 giữ nguyên các phiên bản này. Khi nhập bản sao V1, không xóa dữ liệu thu nhập và ngân sách.

## Đối soát

- Tải /chi-tieu với dữ liệu thử và đối chiếu /chi-tieu?finance=classic trong cùng trình duyệt. Tổng tháng, tổng ngày và phân nhóm phải bằng nhau.
- Thử tháng trống, tháng nhuận, một nhóm, nhiều nhóm, chuyển năm, sửa khoản chi, tải lại, kéo đổi ngày và Hoàn tác. Thử cả hai theme và chế độ ngoại tuyến.
- Chạy npm run test:release-ui sau khi build. Chạy thêm npx playwright test expense-month.spec.ts backup.spec.ts mobile-planner.spec.ts --project=chromium cho giao diện dự phòng, sao lưu và mobile.

## Quay lui

Mở trực tiếp /chi-tieu?finance=classic để dùng giao diện cũ. Nếu cần quay lui toàn bộ, dùng Vercel rollback về bản production đã xác minh ngay trước lần phát hành này, kiểm tra alias, tải lại và kiểm tra bản cập nhật PWA. Không xóa dữ liệu trang, hàng đợi hoặc phục hồi database cho lỗi giao diện.

Mốc quay lui của Đợt 3 là commit 918ba12 (Đợt 2), Vercel dpl_6vPdepSSZ2FAvLi3nPgJt6QTqwPP. Tránh quay về Đợt 1 do khác phiên bản IndexedDB. Khi quay lui, giao diện cũ có thể hiện lại số tiền. Đối chiếu hàng đợi và bản nháp trước khi kiểm thử. Bản sao máy chủ không chứa thay đổi chưa đồng bộ. Xem tài liệu 11-backup-va-restore.md.
