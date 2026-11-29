# Bản xem thử bảng màu

[palette.html](palette.html) và các ảnh trong `images/` chỉ dùng để duyệt bảng màu và cách thể hiện trạng thái. Bố cục điện thoại trong bản xem thử xếp cả tuần thành các hàng để so sánh đủ sáu màu. App thật dùng lịch một ngày dưới 1024 CSS px và lịch tuần từ 1024 CSS px trở lên theo [02 §2](../02-design.md#2-bố-cục).

Khi triển khai giao diện thật, chuyển ca kiểm thử thông báo sáng/tối trong [palette.spec.cjs](palette.spec.cjs) sang bộ Playwright của app. Dùng thao tác lưu thật để tạo thông báo lỗi và thành công, rồi kiểm tra vai trò, kiểu hiển thị và thời điểm tự ẩn theo [05 §7](../05-design-direction.md#7-màu-của-trạng-thái-giao-diện).
