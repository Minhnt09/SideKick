# Duyệt giao diện 2a

| Chiều rộng | Sáng | Tối |
|---|---|---|
| 390 px | [Ảnh](390-light.png) | [Ảnh](390-dark.png) |
| 768 px | [Ảnh](768-light.png) | [Ảnh](768-dark.png) |
| 1024 px | [Ảnh](1024-light.png) | [Ảnh](1024-dark.png) |
| 1440 px | [Ảnh](1440-light.png) | [Ảnh](1440-dark.png) |

## Nhận xét

- 390 px dùng một cột ngày, header chia hàng. Đã giảm chiều cao vùng ngày và ô nhập để dành thêm chỗ cho lịch. Form và danh sách vẫn cần cuộn dọc.
- 768 px dùng một cột ngày. Số ngày lớn và tháng/năm đọc rõ, dấu tiếng Việt không bị cắt.
- Đúng 1024 px hiển thị bảy cột. Tên dài rút gọn bằng dấu ba chấm, tên đầy đủ ở nhãn truy cập và form chi tiết. Đã thu hình vẽ ô tích còn 18 px trong vùng chạm 44 px để giờ đọc được.
- 1440 px có đủ chỗ cho tên và giờ. Đường kẻ chia vùng, không dùng bóng mờ, gradient, thẻ lặp hoặc hiệu ứng xuất hiện.
- Khối 20 px dùng tên và giờ cùng hàng. Ở cột tuần hẹp, tên có thể bị rút gọn mạnh. Có thể mở chi tiết hoặc đọc tên ở danh sách ngày.
- Chế độ tối dùng hai token đỏ Chủ nhật đúng cỡ chữ. Các khối đã xong giữ viền màu, chữ gạch ngang và ✓.
- Test kiểm tra vòng focus bàn phím, reduced motion, không tràn ngang, 48 px mỗi giờ, cuộn ban đầu 06:00, giữ bản nháp qua mốc 1024 và cập nhật Dexie giữa hai trang.
- Tỷ lệ tương phản dùng nguyên bộ token đã đo trong 05 và kiểm tra bằng tests/core/contrast.test.ts. Không thêm màu mới. Chưa kiểm tra trên điện thoại hoặc iPad thật.

## Kết quả

Lint đạt. 23 test lõi, 3 test Angular và 35 E2E đạt. Build khoảng 440 kB, dưới budget 500 kB. Trùng giờ, +N việc, kéo thả và tạo từ ô trống tiếp tục để ngoài 2a.

[Toàn cảnh sáng](overview-light.png), [toàn cảnh tối](overview-dark.png).
