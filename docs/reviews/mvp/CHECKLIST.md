# Bổ sung v0.2 · PWA

PWA đã được đưa vào Bản đầu 01 §6: cài màn hình chính/vỏ offline, manifest/icon/theme, service worker production, cập nhật giữ nháp và trạng thái lưu trữ đã làm. [Review v0.2](../v0.2/README.md), 111 lõi/5 Angular/105 E2E, build 475,65 kB; worker không can thiệp IndexedDB. Chưa deploy hoặc thử cài trên điện thoại vật lý. Phần dưới giữ kết quả nền phase-4d để đối chiếu.

# Đối chiếu MVP · phase-4d

Nhánh `build/all-phases`. Đã đọc 01 §2/§6–§8, 02 §2/§8/§9/§11, 03 §14 và 56 ca 04. Lượt cuối đạt lint, **111 test lõi**, **3 test Angular**, build **466,55 kB** (truyền ước lượng **126,55 kB**), **94 E2E** (78 Chromium, 16 WebKit), exit 0. Axe **106 lượt**, 0 vi phạm; log không có cảnh báo NG0956. Commit chứa bản này gắn tag `phase-4d`, không merge/push.

## 01 §6 · Tất cả mục Bản đầu

| Mục | Trạng thái | Bằng chứng |
|---|---|---|
| Lịch ngày dưới 1024/tuần từ 1024; thêm/sửa/đổi giờ/tích xong/tiến độ | Đã làm | `calendar-2a.spec.ts`, `calendar-2b.spec.ts`, `calendar.spec.ts`, `drag.spec.ts`; `phase-4c.spec.ts` giữ node/focus/cuộn khi tích bằng bàn phím |
| Chưa xếp lịch: sửa/xóa/xếp/bỏ lịch/nhóm Đã xong | Đã làm | `manual.spec.ts`: “việc chưa lịch, xếp và bỏ lịch, hoàn thành”; Hoàn tác và cập nhật hai tab |
| Khoản chi: thêm/sửa/xóa; 7 nhóm; tổng ngày/tháng | Đã làm | `manual.spec.ts`, `expense-summary.test.ts`, `phase-4c.spec.ts`; thêm bảng 7 nhóm cả hàng 0, tháng chứa ngày chọn, tuần hai tháng; sửa/đổi ngày/xóa/Hoàn tác cập nhật số. Rộng dưới 7 ô ngày, hẹp dưới danh sách ngày |
| Nhập nhanh theo mẫu/hỏi lại/Hoàn tác | Đã làm | 56 ca riêng + đối chiếu danh mục ở `parser-cases.test.ts`; `quick.spec.ts`, `hardening.test.ts`, `mvp-hardening.spec.ts` |
| Note riêng: tạo/sửa/tìm/xóa/Hoàn tác | Đã làm | `manual.spec.ts`, `phase-4c.spec.ts`; đầy đủ hai bố cục, tìm không dấu/HOA, preview/time, nháp/rời form/lỗi giữ nháp, menu xóa, trạng thái trống |
| JSON xuất/khôi phục, bản sao trước thay thế | Đã làm | `backup.spec.ts`, `data.test.ts`, `clock-data.test.ts`; đủ việc có/chưa lịch, chi tiêu, Note; xác nhận đã khởi tạo tải xuống, không khẳng định file đã được lưu vào đĩa |

Không còn tính năng ở cột Bản đầu của 01 §6 bị đánh dấu chưa làm. Sidebar và thêm nhanh từng còn thiếu cũng đã hoàn thiện ở phase-4d; phần bản sau và giới hạn kiểm chứng ghi riêng bên dưới.

## 01 §7 · Bốn tiêu chí nghiệm thu

| Tiêu chí | Trạng thái | Test và cách kiểm tra |
|---|---|---|
| 1. Việc chưa giờ → sửa → xếp → bỏ lịch → xong → nhóm Đã xong | Đã làm | `tests/e2e/manual.spec.ts` — `việc chưa lịch, xếp và bỏ lịch, hoàn thành`; còn kiểm tra tab thứ hai cùng context |
| 2. Sửa ngày khoản chi nhầm | Đã làm | `manual.spec.ts` — `sửa khoản chi và Note lưu sau reload, tìm không dấu, xóa hoàn tác`; đổi ngày xem kiểm tra khoản đã sửa; `phase-4c.spec.ts` kiểm tra tổng tháng đổi theo |
| 3. Note lưu/reload/tìm nội dung/sửa/xóa/Hoàn tác | Đã làm | Cùng test trên, tìm `doc bao` trong `Đọc báo cáo`, xóa qua menu và Hoàn tác; thêm kiểm tra nháp/lỗi/giới hạn/bố cục tại phase-4c |
| 4. Xuất rồi khôi phục đủ dữ liệu trong môi trường trống | Đã làm | `backup.spec.ts` — `xuất và khôi phục đủ ba bảng trên trình duyệt trống`, context mới, kiểm đủ 4 loại nội dung và bản sao an toàn |

## 02 §11 · Trang Note từng mục

| Mục | Trước phase-4c | Hiện tại |
|---|---|---|
| Điều hướng rộng/gọn; quay Lịch giữ ngày/tuần | Đã làm | Đã làm, kiểm lại 390/1440 |
| Danh sách/tìm trái, editor phải; gọn danh sách rồi editor toàn màn hình | Chưa | Đã làm, test bounding box hai vùng/chiều rộng editor |
| + Ghi chú, tìm tiêu đề/nội dung không dấu/HOA | Đã làm | Đã làm, test DOC BAO CAO và từ khóa không khớp |
| Mới sửa lên đầu, tiêu đề/preview/time | Chưa đủ | Đã làm, preview 160 ký tự, ngày dd/MM/yyyy + giờ thiết bị, test đổi clock/thứ tự |
| Tiêu đề bắt buộc ≤120, body thuần nhiều dòng ≤50.000, Lưu | Đã làm bằng form chung | Đã làm, dùng cùng schema/draft/operations, Lưu thay đổi theo 05; không làm rich text/checklist tương tác |
| Rời nháp có Lưu/Bỏ thay đổi/Tiếp tục sửa; lỗi giữ nháp | Chưa đủ khi chuyển ghi chú | Đã làm cho chuyển ghi chú/tạo mới/quay danh sách/chuyển màn; route guard giữ history. Test ba lựa chọn và lỗi IndexedDB/retry |
| Xóa trong menu, quay danh sách | Chưa có menu | Đã làm, Tùy chọn ghi chú, trở lại danh sách sau xóa |
| Hoàn tác tạo/sửa/xóa | Đã làm | Đã làm, giữ kiểm tra cũ trên Chromium/WebKit và thêm test mới |
| Chưa có ghi chú / Không tìm thấy ghi chú, tạo/xóa từ khóa | Câu trống chung | Đã làm, hai trạng thái riêng, + Ghi chú và Xóa từ khóa |
| Ẩn nút và thanh Nhập nhanh | Đã làm | Đã làm, test cả 390/1440 |

Chi tiết trước/sau và tự nhận xét ảnh: [phase-4c/README.md](../phase-4c/README.md).

## 02 §2/§8/§9 · Sidebar hoàn thiện phase-4d

| Mục | Trước | Hiện tại / kiểm tra |
|---|---|---|
| Vị trí cạnh lịch từ 1024px | Màn riêng toàn chiều rộng | Đã làm: lịch luôn bên trái, sidebar 448px bên phải; test vị trí 1024/1440 |
| Hai tab trong cột và đầu cột | Nút thanh phụ, thiếu đầu cột | Đã làm: Chi tiêu/Chưa xếp lịch có aria-pressed và hình thái chọn; Ngày chọn dd/MM/yyyy, Tháng MM/YYYY theo ngày/tuần |
| Chi tiêu đủ 7 ô ngày/kéo đổi ngày | Đã có ở màn riêng | Đã làm trong sidebar, kể cả ngày trống; ca kéo khoản chi/Hoàn tác cũ đạt trên bố cục mới |
| Tổng ngày cạnh + Thêm khoản chi; bảng 7 nhóm dưới 7 ô | Còn ở màn riêng | Đã làm, tháng theo ngày chọn, giữ tổng ngày/tháng; form sửa có Xóa/Hoàn tác |
| Chưa lịch thêm nhanh/ô tích/tên mở chi tiết/Xếp lịch | Thiếu thêm nhanh và ô tích riêng | Đã làm, ô tích 44px độc lập, thêm nhanh có Hoàn tác, nhóm Đã xong cuối danh sách mặc định thu gọn |
| Hẹp giữ tab riêng thanh dưới | Đã làm | Giữ nguyên; không ghép lịch tuần/sidebar ở 390/768 |
| Qua 1024 giữ ngày/tuần/tab/bản nháp | Đã có test bố cục cũ | Đã kiểm lại ca cũ trên bố cục mới; thêm nháp Chi tiêu và ô thêm nhanh/tên/mô tả/màu Chưa lịch qua 768/1024/390/1440, chưa Lưu chưa tạo |
| Form lịch trong khi mở Chi tiêu ghi đúng bảng | Trước đây hai màn tách biệt | Đã làm: formScreen tách khỏi route; e2e kiểm tra chỉ tạo việc, danh sách ngày vẫn mở, form khoản chi xóa/Hoàn tác đúng bảng |

[Ảnh, trước/sau và tự nhận xét](../phase-4d/README.md); test `tests/e2e/phase-4d.spec.ts`. Chưa có mục Bản đầu bị để lại vì sidebar.

## Phần còn lại và lý do

| Mục | Trạng thái | Lý do / giới hạn |
|---|---|---|
| 03 §14 giai đoạn 5: tháng/3 ngày/lặp/biểu đồ/kéo từ Chưa xếp lịch | Chưa | Cột Bản sau, không thuộc MVP hoặc phase-4c |
| 03 §14 giai đoạn 6: đồng bộ/LLM/nhắc việc | Chưa | Cột Bản sau. Nếu cần dùng nhiều thiết bị, ưu tiên đồng bộ trước LLM theo 01 §8 |
| Dùng thiết bị thật/trình đọc màn hình thật | Chưa kiểm chứng | Có Playwright mouse/touch/keyboard và axe; chưa suy rộng thành kết quả thiết bị thật |

Giai đoạn 1–4 đã có các chức năng và bốn tình huống dùng thật của 03 §14; Note/bảng tổng nhóm hoàn thiện trong phase-4c. Sidebar/ô thêm nhanh hoàn thiện ở phase-4d; không sửa đặc tả để khớp implementation. Dữ liệu vẫn chỉ thuộc từng trình duyệt/origin/thiết bị, có giải thích và sao lưu, chưa tự đồng bộ (01 §8).

## Tracking, Nhập nhanh và kiểm tra cuối

- Tất cả @for trong src đã soát, không có *ngFor. Bản ghi dùng id, bảng nhóm dùng category, slot tuần dùng id thứ trong tuần, lane dùng ngày; giờ/tùy chọn/picker/gợi ý dùng giá trị nguyên thủy ổn định. `phase-4c/TRACKING.md` liệt kê vị trí. Không tắt cảnh báo Angular.
- NG0956 trước đây còn do identity của 7 chuỗi ngày bị đổi hết khi chuyển tuần; sửa sang slot có id. E2E giữ cùng node/focus và scrollTop khi tích bằng Enter, kiểm tra Hoàn tác/đổi dữ liệu/tuần và console không có NG0956. Log toàn bộ cuối cũng không có cảnh báo này.
- Nhập nhanh vẫn đủ 56 ca. Giới hạn 500, test 5.000 ký tự đo 100 lần; clock tiêm, không `new Date()`/`Date.now()` ở core; regex lint không tắt rule. Test HTML nguyên chữ, emoji, không dấu/HOA/khoảng trắng/số nhóm nghìn giữ nguyên.
- Grep `innerHTML|bypassSecurityTrust` trong src: 0; không có ngoại lệ. ESLint giữ core không import Angular.
- Năm lệnh cuối: [checks-final.log](../phase-4d/checks-final.log). 111 lõi, 3 Angular, build 466,55 kB (budget 500 không đổi), 94 E2E, exit 0. Các test cũ không xóa/skip/nới kỳ vọng; CRUD Note chỉ mở menu mới trước Xóa.

## Accessibility và ảnh

Axe toàn trang không loại rule/DOM: 52 lượt bộ app + 30 lượt Note/tổng nhóm + 24 lượt sidebar = **106**, không vi phạm ở critical/serious/moderate/minor. Review sidebar 390/768/1024/1440 × sáng/tối × Chi tiêu/Chưa xếp lịch/form xếp lịch. JSON `axe-app-*`, `axe-note-*`, `axe-*` và 24 ảnh mới trong [phase-4d](../phase-4d/). README ghi tự nhận xét, sửa tên khối ngắn, tay cầm cột hẹp và các điểm chạm thật.

Giữ token, tương phản, focus, reduced motion; không thêm mã màu component, gradient hoặc hiệu ứng trang trí. Không sửa đặc tả 01–05. Tiến trình và lựa chọn ở PROGRESS.md/DECISIONS.md; ảnh/JSON các giai đoạn cũ được giữ nguyên để đối chiếu lịch sử.
