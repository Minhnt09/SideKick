# Review phase-4c

Kế hoạch trước code: PLAN.md. Chỉ hoàn thiện 02 §9/§11 và tracking, không làm phần bản sau, không sửa đặc tả 01–05.

## 02 §11 · Trước và sau

| Mục | Trước | Sau / kiểm tra |
|---|---|---|
| Điều hướng rộng/gọn, giữ ngày/tuần khi về Lịch | Đã làm | Giữ nguyên, `phase-4c.spec.ts`: Note đủ luồng ở 390/1440 |
| Danh sách trái, editor phải; gọn mở danh sách rồi editor toàn màn hình | Chưa | `.notes-layout` hai cột từ 1024; dưới mốc editor phủ màn hình, Quay lại danh sách; test vị trí hai vùng/chiều rộng editor |
| + Ghi chú, tìm tiêu đề/nội dung không dấu/HOA | Đã có CRUD/tìm | Giữ lõi searchNotes, thêm test DOC BAO CAO, không kết quả/xóa từ khóa |
| Mới sửa lên đầu; tiêu đề/preview/thời gian cập nhật | Thiếu preview/thời gian | Preview 160 ký tự văn bản thuần, ngày dd/MM/yyyy + giờ thiết bị; test thứ tự khi clock thay đổi |
| Tiêu đề bắt buộc ≤120, body văn bản thuần nhiều dòng ≤50.000, Lưu | Đã có form chung | Giữ schema/DraftService/form, editor riêng vùng Note. Giữ Lưu thay đổi theo 05, không thêm rich text/checklist tương tác |
| Rời nháp: Lưu/Bỏ thay đổi/Tiếp tục sửa, lưu lỗi giữ nháp | Chưa đủ khi đổi ghi chú | Cùng xác nhận cho chuyển ghi chú, tạo mới, về danh sách, đổi màn và history guard. Test cả ba lựa chọn và lỗi put IndexedDB/retry |
| Xóa trong menu, quay danh sách, Hoàn tác tạo/sửa/xóa | Xóa là nút trực tiếp | Menu Tùy chọn ghi chú; giữ toàn bộ kỳ vọng CRUD/undo cũ và mở menu trước Xóa |
| Chưa có ghi chú / Không tìm thấy ghi chú, nút tạo/xóa từ khóa | Câu trống chung | Hai trạng thái riêng, + Ghi chú và Xóa từ khóa |
| Ẩn nút/thanh Nhập nhanh trong Note | Đã làm | Giữ nguyên và kiểm tra ở cả 390/1440 |

“Bố cục Note” trước đây là thiếu hai vùng/toàn màn hình và chi tiết danh sách nói trên, nay đã hoàn thiện. “Vùng phụ” trong checklist cũ là vấn đề **khác**: 02 §2 phác lịch tuần với sidebar Chi tiêu/Chưa xếp lịch, trong khi app hiện dùng các màn riêng. Phase-4c chỉ yêu cầu tab Chi tiêu đúng vị trí bảng và Note; không tự viết lại shell/sidebar hoặc thêm ô nhanh Chưa xếp lịch. Tình trạng này được ghi riêng, không che dưới trạng thái Note hoặc tính năng 01 §6.

## Tự nhận xét theo 05 §5

Đã xem ảnh Chi tiêu, danh sách/empty/editor/xác nhận Note. Bảng dùng đường kẻ, không tạo 7 thẻ cùng bóng; form/chrome trung tính. Ghi chú chọn có viền trái/nền và trạng thái aria, không chỉ màu. Lượt đầu chữ trong nút ghi chú bị gạch chân toàn bộ bởi style pressed chung: đã bỏ gạch chân preview/thời gian, giữ viền/nền nhận biết. Editor desktop ban đầu giống textarea ngắn của form nhập tay: tăng vùng soạn tối thiểu 280 px.

- 390: danh sách trước, editor che toàn màn hình; chữ Việt và focus tên rõ, nút trở về tách khỏi Lưu. Bảng nằm sau danh sách khoản chi và cuộn được; notice/Hoàn tác cố định có thể che tạm một phần bảng khi mới lưu, tự tắt sau 5 giây, không làm mất hàng hoặc chặn cuộn.
- 768: dùng cùng bố cục gọn, giữ khoảng trắng và không ép hai cột. Editor vẫn toàn màn hình, các nút có vùng chạm ≥44 px.
- 1440: danh sách/tìm bên trái, editor rộng bên phải, đường kẻ ngăn vùng. Bảng dưới đủ 7 ô ngày, hiển thị cả các nhóm 0. Còn khoảng trắng khi dữ liệu ít là chủ ý, không lấp bằng thẻ/gradient trang trí.
- Sáng/tối: dùng nguyên token 05; không thêm mã màu component. Focus theo token, reduced motion được bật trong review; không thêm animation. Axe quét toàn trang, không loại rule hoặc vùng DOM. Cần thử trình đọc màn hình và thiết bị thật sau này; không suy rộng kết quả axe thành kiểm tra thủ công đầy đủ.

Ảnh `{390|768|1440}-{light|dark}-{expenses|notes-empty|notes-list|notes-editor|notes-confirm}.png`. JSON axe cùng tên chiều rộng/chế độ. Lệnh chạy lại toàn bộ ở README gốc; review riêng: `npx playwright test tests/e2e/phase-4c-review.spec.ts --project=chromium`.
