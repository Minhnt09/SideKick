# Kế hoạch giai đoạn 3

Giữ nguyên bộ token 05, Be Vietnam Pro và chrome trung tính. Khối đang kéo hơi trong suốt, nổi trên lưới, đích thả dùng nền và viền nét đứt của token vùng thả. Không animation hoặc bóng mờ; reduced motion không mất phản hồi.

```
[Thanh tuần / ngày lớn / tiến độ]
[Lưới giờ | khối gốc | bản xem trước + giờ mới]
[Đích thả nét đứt]
[Danh sách ngày / Chi tiết / Đổi lịch bằng form]
[✓ Đã đổi lịch ...   Hoàn tác]
```

Thử CDK thật và Pointer Events: bước 15 phút, mép dưới, vuốt cuộn ngoài tay cầm, nhấn giữ 150 ms so với tay cầm riêng trên cảm ứng. Với khối nhỏ/hẹp, nút mở chi tiết vẫn có đường form. Bàn phím kích hoạt tay cầm sẽ mở form thay vì bắt buộc mô phỏng kéo.

Viết test quy đổi pixel/phút, làm tròn và biên ngày trước implementation. E2E: chuột, thả ngoài, cancel, chưa ghi khi đang kéo, Hoàn tác, đổi ngày bằng form, cảm ứng cuộn và kéo. Chụp tám ảnh đang kéo, duyệt lại bố cục và tương phản. Không thêm tính năng Nhập nhanh/thống kê.

03 §14 còn gồm kéo khoản chi: bổ sung bảy đích ngày ở Chi tiêu bố cục rộng, kéo đổi ngày và Hoàn tác; bố cục gọn giữ form đổi ngày. Các phần giao diện Note/chi tiêu còn lại của giai đoạn 2 không được đánh dấu hoàn tất trong lượt này.
