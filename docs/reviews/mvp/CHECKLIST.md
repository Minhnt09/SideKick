# Đối chiếu MVP · phase-4b

**Trạng thái cuối: đạt đủ năm lệnh.** Lint, 109 test lõi, 3 test Angular, build và 70 E2E đạt; mã thoát 0. Commit chứa tài liệu này gắn tag `phase-4b`.

Phạm vi: kiểm tra mã ở nhánh `build/all-phases`, không thêm tính năng, không merge/push. Đọc 01 §6–§8, 03 §14 và PROGRESS. “Đã làm” chỉ áp dụng cho mục trong hàng; không đồng nghĩa toàn bộ giao diện đặc tả đã hoàn thiện.

## 01 §6 · Cột Bản đầu

| Mục | Trạng thái | Bằng chứng / giới hạn |
|---|---|---|
| Lịch ngày dưới 1024 px, tuần từ 1024 px | Đã làm | `tests/e2e/calendar-2a.spec.ts`, `calendar.spec.ts`; giữ ngày/tuần/nháp qua breakpoint |
| Thêm, sửa, đổi giờ, tích xong, tiến độ tuần | Đã làm | `calendar-2b.spec.ts`, `manual.spec.ts`; bước 15 phút, đổi ngày/độ dài, Hoàn tác ở `drag.spec.ts` |
| Chưa xếp lịch: sửa, xóa, xếp/bỏ xếp lịch, nhóm Đã xong | Đã làm | `manual.spec.ts`, `calendar-2b.spec.ts`; nhóm đã xong thu gọn |
| Khoản chi: thêm/sửa/xóa, 7 nhóm cố định | Đã làm | `manual.spec.ts`, `tests/core/data.test.ts`, form có 7 lựa chọn |
| Tổng chi ngày và tháng | Đã làm | Tổng ở `workspace.ts`, hiển thị tại `pages/expenses.html`; chưa có test riêng đối chiếu tổng ngày/tháng; **chưa có bảng tổng theo nhóm** yêu cầu thêm ở 03 §14 giai đoạn 2 |
| Nhập nhanh theo mẫu, hỏi lại, Hoàn tác | Đã làm | `tests/core/parser-cases.test.ts`: 56 ca riêng + đối chiếu danh mục 04; `tests/e2e/quick.spec.ts`; không dùng LLM |
| Note riêng: tạo/sửa/tìm/xóa/Hoàn tác | Đã làm | `manual.spec.ts`, dữ liệu giữ sau reload; bố cục chi tiết còn thiếu như bảng bên dưới |
| Xuất/khôi phục JSON, bản sao hiện tại trước thay thế | Đã làm | `backup.spec.ts`, `tests/core/data.test.ts`, `clock-data.test.ts`; chỉ xác nhận đã khởi tạo tải xuống, không xác nhận file đã lưu vào đĩa |

## 01 §7 · Bốn tiêu chí hoàn thành

| Tiêu chí | Trạng thái | Test và cách kiểm tra |
|---|---|---|
| 1. Việc chưa giờ → sửa → xếp → bỏ lịch → xong → nhóm Đã xong | Đã làm | `tests/e2e/manual.spec.ts` — `việc chưa lịch, xếp và bỏ lịch, hoàn thành`; còn kiểm tra cập nhật tab thứ hai cùng context |
| 2. Sửa ngày khoản chi ghi nhầm | Đã làm | `tests/e2e/manual.spec.ts` — `sửa khoản chi và Note lưu sau reload, tìm không dấu, xóa hoàn tác`: sửa ngày, chuyển ngày xem và kiểm tra khoản xuất hiện |
| 3. Note lưu/reload/tìm nội dung/sửa/xóa/Hoàn tác | Đã làm | Cùng test trên: reload, tìm `doc bao` trong nội dung `Đọc báo cáo`, sửa, xóa và khôi phục bằng Hoàn tác |
| 4. Xuất rồi khôi phục đủ dữ liệu trên môi trường trống | Đã làm | `tests/e2e/backup.spec.ts` — `xuất và khôi phục đủ ba bảng trên trình duyệt trống`: context mới; kiểm tra đủ việc có lịch, chưa lịch, khoản chi và Note, cùng bản sao an toàn |

Bốn tình huống đã có kiểm thử đạt. Chưa nên gọi toàn bộ đặc tả bản đầu hoàn tất: các phần giao diện dưới đây còn thiếu/làm chưa tốt.

## 03 §14 · Lộ trình và phần còn lại

| Giai đoạn / yêu cầu | Trạng thái | Phần còn lại |
|---|---|---|
| 1. Angular, dữ liệu, form, lõi Hoàn tác, sao lưu | Đã làm | Có rev/dataRev/lastRestoreRev, transaction rollback, clock tiêm vào, kiểm tra phiên bản/kiểu file |
| 2. Lịch đáp ứng, tích xong, tiến độ, trùng giờ, tương phản | Đã làm | Các test `calendar-2a`, `calendar-2b`, appearance; chưa kiểm tra thiết bị và trình đọc màn hình thật |
| 2. Bảng tổng chi theo nhóm | Chưa | Có tổng ngày/tháng, chưa phân rã tổng tháng theo 7 nhóm |
| 2. Danh sách và trình soạn thảo Note ở hai bố cục | Làm chưa tốt | CRUD/tìm có; chưa đúng bố cục hai vùng trên màn rộng và trình soạn toàn màn hình trên màn hẹp; preview/thời điểm cập nhật và trạng thái trống chưa đủ |
| 2. Bố cục vùng phụ Chi tiêu/Chưa xếp lịch | Làm chưa tốt | Hiện dùng màn riêng; chưa đúng toàn bộ bố cục vùng phụ lịch màn rộng trong 02. Thêm nhanh tại chỗ Chưa xếp lịch chưa đủ |
| 3. Kéo việc, đổi độ dài, cảm ứng, kéo khoản chi, Hoàn tác | Đã làm | `drag.spec.ts`, `drag-touch.spec.ts`, `phase-4-preparation.spec.ts`; tay cầm riêng và form/bàn phím thay thế; còn cần thử iPad thật |
| 4. ruleParser, hỏi lại, gợi ý, test | Đã làm | 56 ca + hardening; giới hạn 500, HTML là chữ, không đồng hồ ngầm |
| 5. Lịch tháng/3 ngày/lặp/biểu đồ/kéo từ Chưa xếp lịch | Chưa | Phạm vi bản sau; không triển khai trong lượt này |
| 6. Đồng bộ nếu cần, LLM có xem trước, PWA, nhắc việc | Chưa | Phạm vi bản sau; đồng bộ cần ưu tiên trước LLM nếu dùng nhiều thiết bị (01 §8) |

## 01 §8 · Dùng thật và dữ liệu

| Mục | Trạng thái | Kiểm tra |
|---|---|---|
| Lưu riêng trình duyệt/thiết bị, giải thích và nút sao lưu | Đã làm | Màn Sao lưu và README; IndexedDB cục bộ, không tự đồng bộ |
| Đồng bộ máy tính/điện thoại | Chưa | Đúng phạm vi bản sau hiện tại; không đáp ứng nhu cầu chuyển thiết bị tự động |

## Củng cố Nhập nhanh và bảo mật hiển thị

- `tests/core/hardening.test.ts`: 500/501/5.000 ký tự; đo 100 lần từ chối chuỗi dài, ngưỡng mỗi lần <100 ms. Báo số đo lần kiểm tra cuối tại `parser-performance.json` (phụ thuộc máy, không phải cam kết thời gian sản phẩm).
- Đồng hồ tiêm từ `ClockService`; lõi không gọi `new Date()`/`Date.now()`. Test thay ngày cố định qua nửa đêm, cuối tháng, năm, năm nhuận; phép tính lịch được đối chiếu thêm với Date UTC trong **test**.
- Kiểm tra regex bằng `eslint-plugin-regexp` (`no-super-linear-backtracking`, `no-super-linear-move`), không tắt quy tắc. Đã bỏ mẫu có khoảng trắng chồng lấn và giới hạn độ dài trước chuẩn hóa/regex. Đây là phân tích tĩnh cộng giới hạn đầu vào, không phải chứng minh toán học cho mọi chuỗi.
- Test không dấu/HOA/khoảng trắng, `ăn cơm 1.500.000`, HTML và emoji. E2E kiểm tra HTML hiện nguyên chữ và không tạo phần tử/handler.
- `rg -n 'innerHTML|bypassSecurityTrust' src`: **0 kết quả**; không có ngoại lệ cần biện minh. Test tĩnh giữ ràng buộc này.

## Accessibility và duyệt ảnh

`tests/e2e/axe.spec.ts`: 13 trạng thái × 390/1440 × sáng/tối = **52 lượt audit**, không loại rule hoặc vùng DOM. Lịch ngày ở 390, tuần ở 1440 theo breakpoint. Bao gồm Lịch, đã xong, chi tiết, Chưa xếp lịch, Chi tiêu, Note, Sao lưu, bốn loại form, thông báo thành công/lỗi.

Bốn file `axe-{width}-{theme}.json` ghi toàn bộ vi phạm. Sau sửa nhãn chứa đúng chữ nhìn thấy, khoảng trắng giữa các phần nhãn và heading form: **0 critical, 0 serious, 0 moderate, 0 minor** trong các trạng thái đã kiểm tra. Không còn lỗi axe được ghi nhận; không suy rộng sang mọi dữ liệu/trạng thái có thể có. Chưa có đánh giá thủ công bằng trình đọc màn hình hoặc thiết bị cảm ứng thật.

Ảnh `{width}-{theme}-{screen}.png` cùng thư mục. Tự soát: giữ token, chữ Việt rõ, số ngày bloc và đỏ chủ nhật, focus/viền form rõ; bổ sung bộ đếm không biến thành thẻ trang trí, không đổi màu/gradient/hiệu ứng. Form Note còn kiểu form chung, bố cục phụ còn rời lịch: đã ghi thiếu, không tự bổ sung tính năng trong phase-4b.

Không sửa đặc tả 01–05. Việc còn lại của giai đoạn 2 phải được xử lý riêng trước khi tuyên bố toàn bộ giao diện MVP hoàn thiện.


## Kiểm tra cuối sau khi tiếp tục

| Mục | Trạng thái | Bằng chứng |
|---|---|---|
| Đóng chi tiết việc bằng Escape sau mở bằng bàn phím | Đã sửa và test đạt | Bỏ timer focus có thể chạy trước render; dùng Autofocus/afterNextRender. `calendar-2b.spec.ts` kiểm tra dialog được focus rồi Escape đóng; đạt trong bộ E2E đầy đủ |
| Cả năm lệnh xanh | Đạt | `checks-final.log`: lint, 109 core, 3 Angular, build 453,75 kB (ước lượng truyền 123,93 kB), 70 E2E; exit 0 |
| Cảnh báo Angular NG0956 | Làm chưa tốt | Log dev server còn báo dựng lại danh sách 7 phần tử do track identity khi dữ liệu đổi. Chưa tối ưu trong phase-4b; các kiểm tra hành vi/dữ liệu vẫn đạt |

Ba log checks-attempt-1/2/3.log giữ lịch sử các lượt chưa đạt, không phải kết quả cuối. Người dùng đã yêu cầu tiếp tục sau lần dừng; lượt tiếp tục đầu tiên đạt đủ năm lệnh. Axe không thay cho kiểm tra hành vi bàn phím. Bốn tiêu chí 01 §7 đạt, nhưng phần giao diện còn thiếu trong bảng trên vẫn chưa hoàn thiện.
