# SideKick · Sắp lịch và nhập chi tiêu nhanh hơn, sửa kéo thả ở đầu ngày

Đề xuất gộp `codex/planner-ux` vào `main`. Phạm vi đã review từ `c6fb745` đến `0f2bb20`.

## Trải nghiệm

Trên desktop, người dùng xem việc trong ngày, xếp lịch và thêm khoản chi ngay cạnh lịch tuần. Trên điện thoại, lịch chỉ dựng ngày đang chọn. Bộ chọn ngày căn đúng thứ, cho phép nhập trực tiếp và trả tiêu điểm về nút mở khi nhấn Escape.

Khi kéo việc về 06:00, lịch dừng cuộn ngay khi đã hiện hàng đầu tiên. Người dùng có thể giữ chuột để kiểm tra giờ trước khi thả. Thả ngoài lịch vẫn hủy thao tác.

[Desktop](desktop.png) · [Điện thoại](screen390.png) · [Giao diện tối](dark.png) · [Chọn ngày](date-picker.png)

## Thay đổi kỹ thuật

- `a46d63d` cập nhật giao diện và nhóm việc, khoản chi theo ngày trong một lượt duyệt.
- `9ca7551` tải Dexie khi cần dữ liệu, đóng kho cũ khi đổi phiên và bỏ qua kết quả khởi tạo trễ.
- `3d809b4` bổ sung ảnh và báo cáo kiểm thử trước bản sửa kéo thả.
- `0f2bb20` giới hạn tự cuộn ở cả hai đầu lịch và thêm bài hồi quy.

So với bản ngay trước khi tách Dexie, gói ban đầu giảm từ 499,06 xuống 399,63 kB. Phiên cục bộ và tài khoản vẫn cần tải module dữ liệu khoảng 100 kB. PWA tiếp tục tải trước JS để dùng ngoại tuyến. Không thay đổi schema, dependency, cấu hình tài khoản hoặc ngưỡng build.

## Kiểm chứng

Build và lint đạt. Core 141/141, Angular 26/26, Playwright 132/132 gồm 87 bài phát hành và 45 bài bổ sung. Hai bài kéo thả đạt thêm 24/24 lượt lặp. [Báo cáo và lệnh tái hiện](README.md).

## Điểm cần duyệt

- Thử kéo về 06:00, giữ chuột, thả và hoàn tác. Kiểm tra cả khung giờ cuối ngày.
- Kiểm tra đổi ngày, nhập chi tiêu và quay lại ghi chú trên màn hình hẹp.
- Trước phát hành, kiểm tra trên điện thoại thật và đồng bộ hai thiết bị bằng tài khoản thử. Kiểm thử hiện tại dùng máy chủ cục bộ và chưa xác nhận các luồng này trên Supabase thật.
