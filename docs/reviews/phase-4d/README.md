# Review phase-4d · Sidebar

Kế hoạch trước code: PLAN.md. Không sửa đặc tả 01–05 hoặc làm giai đoạn 5–6.

## Lệch trước đây và cách sửa

| Mặt | Trước | Sau |
|---|---|---|
| Vị trí | Chi tiêu/Chưa xếp lịch mở màn riêng toàn chiều rộng | Từ 1024 px có cột phải 448 px cạnh lịch tuần; lịch luôn hiện khi dùng hai phần này |
| Tab | Hai nút trên thanh phụ, không có tab trong cột | Hai nút tab có aria-pressed và nền/gạch chân trong sidebar; lối phụ chỉ giữ ngoài planner để không mất điều hướng từ Note/Sao lưu |
| Đầu cột | Chỉ có ngày chung của trang và tổng ở màn Chi tiêu | Ngày chọn dd/MM/yyyy và Tháng MM/YYYY theo ngày chọn, theo tuần trước/sau |
| Chi tiêu | 7 ô/kéo/bảng tổng đã có ở màn riêng | Đủ 7 ô trong cột, cả ngày trống; kéo đổi ngày, Hoàn tác; nút thêm cạnh tổng ngày, tháng riêng một dòng, bảng 7 nhóm dưới 7 ô, Xóa trong form sửa |
| Chưa xếp lịch | Nút mở form, hàng hành động chung, thiếu thêm nhanh/ô tích | Ô thêm nhanh ở đầu, ô tích độc lập 44 px, tên mở chi tiết, Xếp lịch, nhóm Đã xong mặc định thu gọn; giữ form đầy đủ, Sửa/Xóa/Hoàn tác |
| Hành vi đáp ứng | Chưa thể hiện sidebar | Hẹp vẫn route/tab riêng ở thanh dưới; service giữ sidebarTab/ngày/tuần/nháp/ô thêm nhanh, một form chung không dựng trùng hoặc suy sai loại bản ghi |

## Tự soát 05 §5

- 1024: hai cột vừa màn hình, sidebar có đường kẻ, 7 đích khoản chi vẫn đủ vùng tay cầm 44px. Lịch chỉ còn khoảng 504px nên tên/giờ dài có ellipsis, xem đủ trong chi tiết/danh sách. Khối 1 phút ban đầu bị co mất tên: đã đặt phần tên tối thiểu 1ch, chia giờ còn lại, giữ test tên/giờ nhìn thấy và min-height 20px. Không giảm cỡ chữ dưới token 12px.
- 1440: lịch rộng hơn, vùng phụ có độ rộng cố định vừa đọc bảng và nhập tên việc. Dùng hàng/đường kẻ thay một bộ thẻ trang trí; checkbox/tên/Xếp lịch tách hành động, Sửa/Xóa vẫn có đường trực tiếp và chi tiết.
- 390/768: kiểm tra lại tab dưới và form, không ghép sidebar hoặc lịch tuần. Thêm nhanh và form dùng nháp service; breakpoint không tự ghi dữ liệu hoặc bỏ nội dung.
- Sáng/tối: không thêm mã màu, gradient, bóng hoặc hiệu ứng vào component. Số Chủ nhật giữ đỏ, chrome trung tính, nút Hoàn tác nền đặc. Focus và reduced motion giữ nguyên; axe quét toàn trang không exclude/disable rule.
- Số tiền trong ô ngày hẹp được xuống dòng, giữ nguyên chữ số và VND; tiêu đề ngày dd/MM có datetime/title đầy đủ. Đầu cột luôn có tháng/năm. Đây là giới hạn đọc ở 1024, chưa coi là đã kiểm trên thiết bị vật lý.

## Kéo và bàn phím

Sidebar làm cột lịch hẹp hơn: test cũ giả định tâm khối luôn là thân nay có thể chạm ô tích 44px. Test đổi điểm sang phần thân thật và thêm elementFromPoint, giữ mọi kỳ vọng preview/drop/opacity/không ghi/reduced motion. Ở cột 44–99px, khối cao ≥132px có hai tay cầm 44×44 xếp dọc không chồng nhau; khối không đủ chỗ vẫn sửa bằng form, chuột kéo thân/mép. Test cảm ứng chọn thân nằm giữa ô tích và tay cầm, kiểm tra thân cuộn, tay cầm không cuộn, resize và Hoàn tác.

Ca cũ giữ nháp ngày/tuần/form qua mốc 1024 và route/history đã được chạy lại; ca mới kiểm tra thêm cả tab, nháp khoản chi và ô thêm nhanh/tên/mô tả/màu form Chưa xếp lịch qua 768/1024/390/1440. Test lịch khi đang ở Chi tiêu kiểm tra ghi đúng bảng và danh sách ngày vẫn mở được.

Ảnh `{390|768|1024|1440}-{light|dark}-{expenses|unscheduled|schedule-form}.png`. Ảnh đủ 1024/1440 sáng/tối theo yêu cầu, thêm hai cỡ hẹp để kiểm lại 05. Các JSON axe theo cấu hình cùng thư mục. Lệnh kiểm tra toàn bộ trong README gốc; review riêng: `npx playwright test tests/e2e/phase-4d-review.spec.ts --project=chromium`.
