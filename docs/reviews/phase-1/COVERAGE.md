# Ma trận kiểm thử 03 §5, §6, §9, §12

Đường dẫn tính từ gốc dự án. “Chưa có” là phần cần kiểm tra ở giai đoạn tiếp theo, không phải bằng chứng đã đạt.

| Yêu cầu | Test |
|---|---|
| §5 tạo, cập nhật, xóa việc, xếp và bỏ lịch, tích xong | tests/e2e/manual.spec.ts — việc chưa lịch, xếp và bỏ lịch, hoàn thành |
| §5 tạo, cập nhật, xóa khoản chi | tests/e2e/manual.spec.ts — sửa khoản chi và Note lưu sau reload, tìm không dấu, xóa hoàn tác. Xóa và hoàn tác khoản chi được kiểm trong khoản chi và Note có Hoàn tác sau mỗi lần ghi |
| §5 tạo, cập nhật, xóa Note | tests/e2e/manual.spec.ts — sửa khoản chi và Note lưu sau reload, tìm không dấu, xóa hoàn tác |
| §5 moveTask, resizeTask và moveExpense qua kéo | Chưa có |
| §5 applyBatch transaction cả nhóm | tests/core/data.test.ts — giao dịch nhóm rollback khi một bản ghi sai |
| §5 tăng rev khi sửa và Hoàn tác, giữ ID | tests/core/data.test.ts — xếp và bỏ lịch giữ ID, tăng rev và dataRev, hoàn tác đúng thay đổi |
| §5 kiểm tra rev và Hoàn tác nhóm nguyên tử | tests/core/data.test.ts — undo nhóm không đảo một phần khi có xung đột |
| §5 khôi phục bản ghi xóa với rev tăng | tests/core/data.test.ts — tìm Note không dấu, hoàn tác xóa |
| §5 kiểm tra ID khi Hoàn tác xóa | tests/core/data.test.ts — Hoàn tác xóa từ chối khi ID xuất hiện lại |
| §5 dataRev cùng transaction, rollback không tăng | tests/core/data.test.ts — Hoàn tác tăng dataRev một lần và rollback không tăng khi ghi lỗi giữa chừng; giao dịch nhóm rollback khi một bản ghi sai |
| §5 lastRestoreRev chặn Hoàn tác cũ | tests/core/data.test.ts — khôi phục cùng ID và rev vẫn chặn hoàn tác cũ, settings không xuất; Hoàn tác xóa cũ bị chặn kể cả ID vắng mặt sau khôi phục |
| §5 lịch sử 20 mục và reset khi reload | Giới hạn 20 mục trong tests/core/data.test.ts — lịch sử chỉ giữ 20 mục, thao tác sửa giữ createdAt và tăng rev. Chưa có test riêng reset khi reload |
| §5 lỗi lưu giữ form | tests/e2e/manual.spec.ts — thông báo lỗi bền và thành công tự tắt light/dark |
| §5 mọi thay đổi có nút Hoàn tác | tests/e2e/manual.spec.ts — Hoàn tác sau tạo sửa tích bỏ lịch và xóa; khoản chi và Note có Hoàn tác sau mỗi lần ghi |
| §6 mốc 00:00, 23:59, 24:00 chỉ kết thúc | tests/core/time.test.ts — mốc giờ đầu cuối ngày và phút cuối; 24:00 chỉ hợp lệ làm giờ kết thúc |
| §6 kết thúc bằng hoặc trước bắt đầu | tests/core/data.test.ts — kết thúc bằng hoặc trước bắt đầu bị từ chối trong transaction |
| §6 giờ HH:mm, nhập 24:00, không AM/PM | tests/e2e/manual.spec.ts — việc chưa lịch, xếp và bỏ lịch, hoàn thành. Chưa có test locale vi-VN/en-US riêng |
| §6 ngày thiết bị và đổi múi giờ không đổi ngày đã lưu | Chưa có |
| §6 ngày tương đối, thứ N, CN, ngày thiếu năm | Chưa có, thuộc parser giai đoạn 4 |
| §6 hỏi lại qua nửa đêm, buổi sáng/trưa/chiều/tối/đêm | Chưa có, thuộc parser giai đoạn 4 |
| §6 giờ kết thúc thiếu buổi, mặc định một giờ kẹp 24:00 | Chưa có test riêng, parser giai đoạn 4 |
| §6 ngày đang xem không làm ngữ cảnh lệnh | Chưa có, thuộc parser |
| §9 xuất đủ ba bảng, ngoài settings | tests/core/data.test.ts — khôi phục cùng ID và rev vẫn chặn hoàn tác cũ, settings không xuất |
| §9 v1, kiểu dữ liệu, thời gian ISO | tests/core/data.test.ts — sao lưu sai phiên bản hoặc sai kiểu không ghi và không tải bản sao |
| §9 ngày, giờ, số tiền, giới hạn Note | tests/core/data.test.ts — schema chặn ngày sai, tiền lẻ, tên trắng, note quá dài |
| §9 ID trùng trong cùng bảng | tests/core/data.test.ts — lỗi tải bản sao không thay dữ liệu, ID trùng bị từ chối |
| §9 bốn số và xác nhận thay thế, khởi tạo tải bản sao | tests/e2e/backup.spec.ts — xuất và khôi phục đủ ba bảng trên trình duyệt trống |
| §9 lỗi tạo/tải bản sao giữ dữ liệu | tests/core/data.test.ts — lỗi tải bản sao không thay dữ liệu, ID trùng bị từ chối |
| §9 transaction thay toàn bộ, rollback lỗi ghi | tests/core/data.test.ts — lỗi ghi khôi phục rollback cả bảng và phiên bản |
| §9 khôi phục hủy khi dữ liệu đổi | tests/core/data.test.ts — khôi phục bị hủy nếu dữ liệu đổi sau lúc chụp bản sao |
| §9 tăng dataRev, đặt lastRestoreRev | tests/core/data.test.ts — khôi phục cùng ID và rev vẫn chặn hoàn tác cũ, settings không xuất |
| §9 navigator.storage.persist từ chối vẫn dùng được | Chưa có |
| §12 parser đủ 56 ca và gợi ý nhóm | Chưa có, giai đoạn 4 |
| §12 tiến độ tuần và tháng theo nhóm | Chưa có, giai đoạn 2 |
| §12 Note tìm không dấu | tests/core/data.test.ts — tìm Note không dấu, hoàn tác xóa |
| §12 giao dịch, Hoàn tác, sao lưu | Các test §5/§9 ở trên |
| §12 bốn tình huống nghiệm thu | tests/e2e/manual.spec.ts và tests/e2e/backup.spec.ts |
| §12 tuần giao tháng, việc 1 phút, cụm trùng, 2 cột, danh sách ngày | Chưa có, giai đoạn 2 |
| §12 ẩn Nhập nhanh khi Note | Chưa có, giai đoạn 4 |
| §12 form và lỗi/thành công sáng/tối | tests/e2e/manual.spec.ts — thông báo lỗi bền và thành công tự tắt light/dark |
| §12 chưa xếp lịch đủ chu trình | tests/e2e/manual.spec.ts — việc chưa lịch, xếp và bỏ lịch, hoàn thành |
| §12 cảm ứng trên điện thoại/iPad thật | Chưa có |
| §12 giữ bản nháp qua 768/1024 | tests/e2e/manual.spec.ts — đổi kích thước giữ bản nháp và chặn Hoàn tác xung đột giữa hai tab |
| §12 lưới ngày tại 768 và tuần tại 1024 | Chưa có, giai đoạn 2 |
| Ngày dd/MM/yyyy, năm nhuận, từ chối ngày sai | tests/core/date.test.ts và tests/e2e/manual.spec.ts — ngày nhập dd/MM/yyyy có bộ chọn và từ chối ngày sai |
| Ngày tự làm, có bộ chọn, không dùng input date | tests/core/date.test.ts và tests/e2e/manual.spec.ts — ngày nhập dd/MM/yyyy có bộ chọn và từ chối ngày sai |

Bổ sung rollback giữa nhóm với bản ghi đã sửa và lastRestoreRev khi khôi phục lỗi trong tests/core/data.test.ts.

Bộ dữ liệu E2E trong app.spec.ts, backup.spec.ts và manual.spec.ts được cấu hình chạy cùng mã test trên chromium và webkit-data. Chi tiết kết quả ở PROGRESS.md.
