# Duyệt giao diện 2b

Kế hoạch trước code: [PLAN.md](PLAN.md).

| Chiều rộng | Sáng | Tối |
|---|---|---|
| 390 px | [Ảnh](390-light.png) | [Ảnh](390-dark.png) |
| 768 px | [Ảnh](768-light.png) | [Ảnh](768-dark.png) |
| 1024 px | [Ảnh](1024-light.png) | [Ảnh](1024-dark.png) |
| 1440 px | [Ảnh](1440-light.png) | [Ảnh](1440-dark.png) |

## Tự soát theo 05 §5

- 390 và 768 px dùng lịch một ngày, hai cột việc. Bộ dữ liệu sáu việc có năm việc trong cùng cụm, vì vậy nhãn là **+3 việc**; việc một phút nằm ở cụm riêng, cao 20 px và mở chi tiết để tích xong.
- Đúng 1024 và 1440 px dùng bảy ngày, tối đa ba cột việc, nhãn **+2 việc**. Nhãn nằm ở góc cụm, không chiếm cột. Việc ẩn vẫn có đầy đủ ở danh sách ngày.
- Đã sửa giờ bị cắt ở 1024 px: trên khối nhiều cột đủ cao, giờ bắt đầu và kết thúc tách hai dòng; ô tích chuyển xuống cuối khối. Tên dài vẫn rút gọn trong cột hẹp, đọc đủ ở danh sách hoặc chi tiết.
- Đã bỏ danh sách ngày bị lặp. Danh sách nhập tay hiện có trở thành danh sách ngày, có hàng mở chi tiết, tên, giờ và trạng thái. Hàng xếp theo giờ và giữ đủ việc đã xong. Các nút thao tác trực tiếp vẫn được giữ; trên điện thoại danh sách còn dài khi có nhiều việc.
- Phần chrome trung tính, số ngày bloc và đỏ Chủ nhật giữ vai trò riêng; màu dành cho khối việc. Dấu tiếng Việt rõ ở cả hai chế độ. Không thêm màu ngoài tokens.css.
- Không dùng thẻ lặp, bóng mờ, chữ HOA cho nhãn, gradient, hiệu ứng xuất hiện hoặc hover động. Nút mặc định có viền nên phần danh sách còn khá nhiều nét; đây là điểm cần theo dõi khi duyệt trên thiết bị thật.
- Form nổi dùng mặt form và viền mực phụ, không dùng bóng. Focus ô tên khi tạo từ lưới, lỗi giữ nguyên bản nháp và thông báo không tự tắt. Chi tiết có thao tác thay thế cho mọi thay đổi dữ liệu; chưa có kéo thả.
- E2E kiểm tra focus nhìn thấy, Enter mở ô giờ và hàng danh sách, Escape đóng chi tiết, giữ bản nháp ở 768 → 1024 → 768. Không dùng hiệu ứng hoặc cuộn mượt, ảnh chạy với reduced motion. Bộ token tương phản tiếp tục qua test lõi; dữ liệu chạy cả Chromium và WebKit theo cấu hình hiện có.
- Không tràn ngang ở tám cấu hình. Chưa kiểm tra trực tiếp trên điện thoại/iPad thật hoặc trình đọc màn hình.

## Phạm vi kiểm tra

- `tests/core/layout.test.ts`: 2/3/4 việc, giới hạn cột và số ẩn, A-B-C nối nhau, tái dùng cột, ưu tiên cùng giờ, đầu mút và một phút.
- `tests/core/progress.test.ts`: chỉ đếm việc có lịch trong tuần, biên tuần, tuần trống và tuần hoàn thành.
- `tests/e2e/calendar-2b.spec.ts`: ô trống, lỗi giữ form, chỉ ghi khi lưu, chi tiết và Hoàn tác, nhãn mở đủ danh sách, bàn phím, bản nháp qua breakpoint, tiến độ và ngày trống.
- `tests/e2e/calendar-2b-review.spec.ts`: tái tạo tám ảnh nhiều việc trùng giờ.
- `tests/e2e/calendar-2a.spec.ts`: giữ nguyên kiểm tra bố cục và bản nháp đầy đủ trên lịch thật; luồng mở khối đi qua chi tiết theo 2b.

Kéo thả, Nhập nhanh và thống kê chưa triển khai trong 2b. Không đánh dấu toàn bộ giai đoạn 2 là hoàn tất.

## Kết quả cuối

Cả năm lệnh kết thúc mã 0: lint đạt, test:core 29 đạt, test Angular 3 đạt, build 451,02 kB dưới budget 500 kB, E2E 42 đạt (31 Chromium, 11 WebKit). Không sửa đặc tả 01–05; giả định triển khai ghi ở [DECISIONS.md](../../DECISIONS.md).

Chạy lại từ thư mục lich-ai với Node theo .nvmrc:

```sh
npm run lint
npm run test:core
npm test -- --watch=false
npm run build
npm run test:e2e
```
