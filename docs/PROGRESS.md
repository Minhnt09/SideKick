# Tiến độ triển khai

Nhánh build/all-phases từ main tại 5a36a68. Giai đoạn 4 đã có tag phase-4. Phase-4d đã hoàn tất; đủ năm lệnh và axe đạt, tag phase-4d. Xem kết quả cuối.

Release v0.2: PWA/Vercel đã kiểm thử production; xem mục release/v0.2 ở cuối và docs/reviews/v0.2/.

| Mục | Trạng thái | Commit |
|---|---|---|
| 0a | Đạt năm lệnh | e07355d |
| 0b | Đạt năm lệnh | 9c0c2b2 |
| 0c | Đạt năm lệnh | 3f6ea09 |
| 0d | Đạt năm lệnh | ba88704 |
| 0e | Đạt năm lệnh | f697985 |
| 0f | Đạt năm lệnh | 4977e39 |
| 0g | Đạt năm lệnh | c379f1b |
| 0h | Đạt năm lệnh | 5d52f67 |
| 0i | Đạt năm lệnh, 26 E2E gồm 11 WebKit | phase-1b |
| 2a | Đạt năm lệnh, 35 E2E | 3756a7e, tag phase-2a |
| 2b | Đạt năm lệnh, 42 E2E | tag phase-2b |
| 3 | Đạt năm lệnh, 51 E2E | tag phase-3 |
| 4 | Đạt năm lệnh, 97 lõi, 3 Angular, 64 E2E | tag phase-4 |
| 4b | Đạt năm lệnh, 109 lõi, 3 Angular, 70 E2E | tag phase-4b |
| 4c | Đạt năm lệnh, 111 lõi, 3 Angular, 81 E2E; 82 axe không vi phạm | tag phase-4c |
| 4d | Đạt năm lệnh, 111 lõi, 3 Angular, 94 E2E; 106 axe không vi phạm | Commit chứa mục này, tag phase-4d |

## Bảo quản phần giai đoạn 2

Toàn bộ file lịch dở (calendar.spec.ts, layout.test.ts, calendar.ts, layout.ts, PLAN.md và bản App/CSS tích hợp) đã chuyển vào tests/pending/phase-2 rồi cất bằng git stash. Stash mang tên “pending phase 2 originals; restore after phase-1b”. Khi được phép làm giai đoạn 2, dùng git stash apply với stash đó, sau đó chuyển từng file về đúng đường dẫn. Không xóa hoặc đổi kỳ vọng test.

Các thay đổi bước 0 được sao lưu trong tmp/step0-saved (Git bỏ qua) để chia từng commit độc lập. Không phục hồi giai đoạn 2 trong lượt này.

## Kiểm tra ban đầu

CLI thêm analytics UUID vào angular.json trước lượt làm. Đặt analytics false, bỏ qua toàn bộ .vscode và thư mục sinh ra. WebServer E2E dùng cổng 43177 vì 4200 có app chạy sẵn.

## Kết quả năm lệnh trước từng commit

| Mục | Lint | test:core | test Angular | Build | test:e2e |
|---|---|---|---|---|---|
| 0a | Đạt | 12 đạt | 2 đạt | Đạt | 8 đạt |
| 0b | Đạt | 20 đạt | 2 đạt | Đạt | 8 đạt |
| 0c | Đạt | 20 đạt | 2 đạt | Đạt | 10 đạt |
| 0d | Đạt | 21 đạt | 2 đạt | Đạt | 12 đạt |
| 0e | Đạt | 21 đạt | 3 đạt | Đạt | 12 đạt |
| 0f | Đạt | 22 đạt | 3 đạt | Đạt | 13 đạt |
| 0g | Đạt | 22 đạt | 3 đạt | Đạt | 15 đạt |
| 0h | Đạt | 22 đạt | 3 đạt | Đạt | 15 đạt |
| 0i | Đạt | 22 đạt | 3 đạt | Đạt | 26 đạt |

Stash giai đoạn 2 có ID 4dc9bc1fe1a3ad5c81e24d81415c2003a2d3a9a9. Đã dừng ở bước 0. Tag phase-1b trỏ commit 0i. Gói cuối 417,89 kB, không tăng budget.

## Giai đoạn 2a

Đang thực hiện phần đầu giai đoạn 2 theo 03 §14. Đây là chia nhỏ tiến độ, không thay thứ tự lộ trình. Phần trùng giờ, tiến độ và giao diện các màn hình phụ còn lại thuộc các phần tiếp theo của giai đoạn 2.

Khôi phục commit c4db6d4 từ wip/phase-2-tests bằng cherry-pick --no-commit để kiểm tra đầy đủ trước khi tạo commit. Test chuyển bố cục được đưa vào tests/e2e nguyên kỳ vọng. Các file layout trùng giờ và bản tích hợp cũ được giữ trong tests/pending cho các phần sau.

### Kiểm tra 2a, lượt đầu

Lint, 23 test lõi, 3 test Angular và build đạt. E2E có lỗi locator do dữ liệu xuất hiện ở cả lịch và danh sách, focus thử từ trạng thái chuột, và select Màu chưa có tên truy cập chính xác. Đang sửa cùng lượt đầu, giữ nguyên mọi kỳ vọng của test cũ. Bổ sung chụp tám cấu hình và kiểm tra đồng bộ chữ trong ô ngày khi chọn bằng thanh tuần.

### Lượt hai và duyệt ảnh

33 E2E đạt. Shell lượt hai kết thúc với mã 143 sau dòng tổng kết đạt, nên sẽ chạy lại toàn bộ để lấy mã thoát 0 trước commit. Khi duyệt ảnh, phát hiện ô tích chiếm quá nhiều chiều ngang ở 1024 px và tên khối 20 px bị co về chiều cao 0. Chỉnh vùng vẽ ô tích 18 px trong vùng chạm 44 px, khối ngắn dùng một hàng tên/giờ, gọn vùng ngày trên điện thoại. Thêm test giữ tên khối ngắn, vùng chạm, ô trống và phút cuối ngày.


### Hoàn tất 2a

Commit gắn tag phase-2a. Đã khôi phục WIP bằng cherry-pick --no-commit, giữ nguyên test chuyển 768/1024. Mã lịch giới hạn ở bố cục, ngày/tuần, giờ, khối và ô tích. Phần trùng giờ được bảo quản trong tests/pending.

Năm lệnh lượt cuối đều kết thúc mã 0. Lint đạt, 23 test lõi, 3 test Angular, 35 E2E đạt. Tám cấu hình ảnh cùng nhận xét ở docs/reviews/phase-2a/README.md. Test đầy đủ bản nháp giữ tên, mô tả, màu, ngày và giờ khi chuyển 768 → 1024 → 768 trên lịch thật.

Không sửa đặc tả 01–05. 2a là một phần giai đoạn 2, các mục còn lại chưa đánh dấu hoàn tất. Dừng sau tag phase-2a.

## Giai đoạn 2b

Đang làm phần tiếp theo giai đoạn 2 trong 03 §14: tương tác nhập tay trên lịch, chi tiết, trùng giờ, danh sách ngày và tiến độ. Cách chia 2a/2b là chia nhỏ cùng giai đoạn, không đổi lộ trình. Kéo thả và Nhập nhanh vẫn ở giai đoạn sau. Kế hoạch trước code ở docs/reviews/phase-2b/PLAN.md.

### Kiểm tra 2b lượt đầu

Lint và 29 test lõi đạt. Test Angular phát hiện matchMedia không có trong môi trường jsdom. Chuyển theo dõi chiều rộng sang resize/innerWidth với cleanup. Chưa chạy E2E lượt đầu vì chuỗi kiểm tra dừng đúng tại lỗi Angular. Đã thêm test và ảnh nhiều việc trùng giờ, giữ nguyên test layout từ WIP và bổ sung các trường hợp 2/3/4 việc, A-B-C, cùng giờ và 1 phút.

### Lượt hai, ba và duyệt ảnh 2b

Lượt hai và ba: năm lệnh đạt, 29 test lõi, 3 test Angular, 41 E2E. Lượt ba kết thúc mã 0. Không có ba lượt sửa thất bại liên tiếp.

Qua ảnh: gộp danh sách ngày với danh sách nhập tay để không lặp việc; tách giờ trên khối nhiều cột cao; chuyển ô tích xuống cuối các khối đó để không che tên. Chờ giao dịch lưu hoàn tất rồi chạy đúng 5 giây trong fixture chụp ảnh, tránh chụp khi thông báo chưa hết hạn. Thêm ca danh sách theo thứ tự giờ, focus bằng bàn phím, Escape đóng chi tiết và ngày trống trong tuần vẫn có việc.

Không sửa đặc tả 01–05. Những cách xử lý chi tiết được ghi trong DECISIONS.md. Giữ nguyên toàn bộ kỳ vọng test cũ; các bước mở khối được cập nhật qua Chi tiết rồi Sửa theo luồng 2b. Không xóa hoặc bỏ qua test từ WIP.

### Hoàn tất 2b

Lượt cuối (tmp/phase-2b-4.log): cả chuỗi năm lệnh kết thúc mã 0. Lint đạt, 29 test lõi, 3 test Angular, build 451,02 kB (budget 500 kB không đổi), 42 E2E đạt gồm 31 Chromium và 11 WebKit. Ca bản nháp đầy đủ trên bố cục thật 2a và ca form ô trống mới 2b đều đạt qua mốc 1024 px.

Đã duyệt tám ảnh 390/768/1024/1440 × sáng/tối ở docs/reviews/phase-2b, gồm cụm có nhiều việc ẩn. Kế hoạch, nhận xét và phạm vi test ở PLAN.md và README.md cùng thư mục. Ảnh giai đoạn trước được phục hồi về bản đã commit sau khi các test chụp ảnh chạy lại, giữ lịch sử duyệt ảnh riêng từng giai đoạn.

Commit chứa mục này được gắn tag phase-2b. Không merge, không đẩy remote. Dừng ở 2b; chưa kéo thả, Nhập nhanh hoặc thống kê. Các phần giao diện Note/chi tiêu còn lại vẫn thuộc phần tiếp theo của giai đoạn 2.

## Giai đoạn 3 · Đang thực hiện

Đọc lại 03 §14, 02 §5/§7 và 05. Các test còn được yêu cầu (chuỗi A-B-C, một phút, cùng giờ bắt đầu) đã có trong tests/core/layout.test.ts, giữ nguyên. Build đo lại trước code: 451,02 kB / 500 kB. Không tăng budget. So sánh CDK thật trong bản thử rồi loại dependency thử khỏi ứng dụng nếu chọn Pointer Events. Kế hoạch trước code ở docs/reviews/phase-3/PLAN.md. Lõi quy đổi pixel/phút và biên ngày được viết test trước/cùng implementation.

Phạm vi theo 03 §14 còn có kéo khoản chi giữa bảy ngày ở bố cục rộng; thực hiện cùng giai đoạn này, không đưa Nhập nhanh/thống kê vào. Phần giao diện giai đoạn 2 khác vẫn chưa đánh dấu hoàn tất.

### Thử nghiệm và các lượt sửa giai đoạn 3

Bản thử CDK 22.3.0 và Pointer Events chạy Chrome thật + CDP touch, dữ liệu ở docs/reviews/phase-3/experiment/results.json. Cùng harness production: có CDK 192,79 kB, bỏ CDK 133,44 kB, chênh 59,35 kB. Chọn Pointer Events và tay cầm riêng; chưa thêm dependency vào package.json hoặc lock. Build app thử: 463,76 kB, budget giữ 500 kB.

Lint ban đầu quét cả JavaScript build thử trong tmp/ (đã được Git bỏ qua); thêm tmp/** vào danh sách output bỏ qua của ESLint, không thay rule hoặc test.

- Targeted ban đầu: 3/5 đạt. Phát hiện nhấp thường bị capture vào div và Enter chưa vào form.
- Sửa 1: chặn click sau kéo và cho keyboard click đi qua. 5/8 đạt, gồm hai ca touch ở 390/1180; còn preview khi đổi kích thước, phím vào form và nhấp khối.
- Sửa 2: defer capture và tách output mở form. 4/8 đạt; keyboard đúng nhưng bắt đầu kéo nhanh trên khối thấp đi ra khỏi khối trước khi capture; implicit capture touch phát sinh lostpointercapture ở nút con.
- Sửa 3: capture nút gốc để giữ nhấp thường, chuyển capture khi kéo và chỉ hủy khi thực sự mất capture; giữ chặn click sau Escape đến mouseup. Focus form không cuộn trang. Fixture chờ hết thông báo và viewport ổn định trước chụp. Lượt sửa 3 đạt 8/8 ca kéo thả, gồm hai ca cảm ứng, biên ngày và bàn phím. Chuỗi sửa không thất bại sau lượt thứ ba.


### Duyệt ảnh và chuẩn bị kiểm tra đầy đủ

Ảnh fullPage làm Playwright thay viewport để chụp, kích hoạt đúng cơ chế hủy kéo khi resize; preview vì vậy không còn trong ảnh dù có trước chụp. Chuyển fixture sang chụp viewport và thêm kiểm tra preview còn hiện sau khi chụp. Không đổi hành vi hủy kéo hoặc nới test. Bổ sung ảnh Chi tiêu để duyệt bảy đích nhận thả mới.


### Hoàn tất giai đoạn 3

Chuỗi năm lệnh ở tmp/phase-3-full.log kết thúc mã 0: npm run lint đạt; npm run test:core 35 đạt; npm test -- --watch=false 3 đạt; npm run build đạt 464,20 kB (ước lượng truyền 123,76 kB); npm run test:e2e 51 đạt, gồm 40 Chromium và 11 WebKit. Không bỏ qua/làm yếu test; giữ nguyên toàn bộ ca trùng giờ từ 2b và kiểm tra bản nháp qua 1024 px. Không tăng budget 500 kB.

So với trước giai đoạn 3, gói tăng 451,02 → 464,20 kB, còn 35,80 kB dưới ngưỡng cảnh báo. Không thêm CDK vào dependency khai báo; đã prune package thử. Tất cả source và ảnh trong lich-ai, không sửa đặc tả 01–05.

Đã chụp và duyệt 16 ảnh ở docs/reviews/phase-3/: tám ảnh lịch đang kéo ở 390/768/1024/1440 × sáng/tối, và tám ảnh Chi tiêu (bố cục rộng có đích thả đang hoạt động). Test xác nhận preview/đích thả còn hiện sau chụp, không hủy kéo để tạo ảnh. Nhận xét, giới hạn khối ngắn/hẹp trên cảm ứng và lệnh chạy lại ở README.md cùng thư mục. Chưa kiểm tra iPad/iPhone vật lý.

Đã làm kéo việc đổi giờ/ngày ở lịch tuần, lịch ngày đổi giờ; resize, bước 15, kẹp biên, preview/đích thả, cuộn sát mép, hủy ngoài/cancel/Escape/resize, form thay thế bằng bàn phím, rev chống ghi đè và Hoàn tác khi thả. Theo 03 §14 có thêm kéo khoản chi giữa bảy ngày ở bố cục rộng; nhỏ hơn 1024 px dùng form. Các quyết định và thử CDK thật ghi trong DECISIONS.md và thư mục experiment.

Commit chứa mục này gắn tag phase-3 trên build/all-phases. Không merge hoặc push. Dừng ở giai đoạn 3; chưa làm Nhập nhanh, thống kê hoặc phần giao diện giai đoạn 2 còn lại. Ảnh các giai đoạn cũ bị test chụp lại đã phục hồi về bản đã commit để giữ lịch sử duyệt ảnh.

## Giai đoạn 4 · Đang thực hiện

Đã đọc 03 §14/§6/§8, toàn bộ 56 ca của 04, 02 §2/§10 và 05. Giai đoạn 4 đúng là Nhập nhanh. Kế hoạch trước code ở docs/reviews/phase-4/PLAN.md.

### Chuẩn bị

Build trước: 464,20 kB. Chỉ tách route mà form còn eager: 477,12 kB; bổ sung hoãn tải form khi mở giảm còn 432,15 kB. Note, Chi tiêu, Sao lưu dùng loadComponent; logic ngày/tuần/nháp/Hoàn tác ở service chung. Kiểm tra không có date-fns. Zod Mini giữ nguyên mọi ràng buộc và test dữ liệu. Không nâng budget.

Auto-scroll đã có nhưng thiếu test. Lượt đầu 52/53 E2E cũ + chuẩn bị đạt, còn test đổi từ mép dưới lên trên dùng clock.runFor và gặp rAF/cử chỉ bị giữ. Bổ sung giới hạn theo phần lưới thực sự nhìn thấy và dùng setFixedTime với frame thật cho phép thử cuộn; giữ mọi kỳ vọng tăng/giảm/cả hai giới hạn/chưa ghi. Lượt kiểm tra riêng sau sửa đạt cả auto-scroll và route. Bàn phím đã có đường thay thế; giữ test Enter mở form, sửa ngày/giờ và độ dài, focus và nháp qua 1024.

### Parser và UI

Đã viết 56 test độc lập trước parser, cùng test thứ 57 đối chiếu từng câu và ID với 04. Chạy stub đỏ xác nhận 56 ca thất bại trước implementation. Lượt parser đầu 56/57 đạt, còn ca 36: regex không nhận tiền trước dấu phẩy. Sửa đúng ranh giới token, lượt sau 57/57 đạt, gồm gửi lại và undo nguyên nhóm.

Build strict phát hiện kiểu RegExpMatchArray làm index có thể undefined; đổi về RegExpExecArray đúng với matchAll, không dùng any/cast né kiểm tra. Lượt E2E đầu UI còn label region trùng label ô nhập; đổi tên region thành Thanh Nhập nhanh, giữ label input. Sau sửa 4/4 ca UI đạt. Bổ sung thử lỗi ghi IndexedDB giữ câu và retry, guard nháp cả nút và history.back, cùng bộ ảnh 24 trạng thái.

Đang chạy toàn bộ năm lệnh trước commit. Chưa đặt tag phase-4 trong lúc chưa có kết quả đầy đủ.

### Kiểm tra tích hợp lượt đầu

Lint, 92 test lõi (gồm 56 ca + đối chiếu danh mục), 3 test Angular và build 449,97 kB đạt. E2E phát hiện thanh Nhập nhanh z-index cao che nút Lưu của form nổi, cùng các locator form chung nay gặp cả form Nhập nhanh. Dừng lượt đã thất bại để sửa: form nổi/chi tiết lên trên thanh, lỗi form trên cùng; các test nhập tay dùng đúng `form.form-panel` thay `form`, giữ nguyên mọi kỳ vọng nội dung/trạng thái/số lượng. Form Nhập nhanh vẫn là form HTML thật, có tên truy cập và test Enter riêng. Không xóa/skip hoặc nới test.

Bật thêm quick.spec.ts trong project WebKit dữ liệu để kiểm tra luồng ghi mới trên cả hai engine; CDP touch vẫn chỉ ở Chromium. Chạy lại cả năm lệnh sau sửa.

### Lượt tích hợp hai và sửa điểm còn lại

Lượt hai: 92 lõi, 3 Angular, build 450,07 kB đạt; 61/64 E2E đạt. Còn kéo sát 24:00 bị thanh cố định che và ca tiêm lỗi lưu trên cả Chromium/WebKit. Sửa chiều cao vùng cuộn theo phần viewport còn lại, vẫn 48 px/giờ và đủ 00:00–24:00. Tiêm lỗi IndexedDB dùng cờ một lần vì Dexie có thể giữ hàm transaction đã chụp; phục hồi prototype đơn thuần không phục hồi hàm cache. Không đổi kỳ vọng lỗi/không ghi/retry/Hoàn tác. Sau sửa 11/11 ca mục tiêu đạt, gồm biên 24:00 và retry.

Bổ sung 5 test biên parser ngoài 56 ca: số âm, nhiều giờ thiếu “đến”, nhóm từ đầy đủ/đồng hạng, CN/năm hiện tại và giới hạn tên/câu. Sửa không bỏ dấu âm để thành chi dương, không giấu giờ thứ hai trong tên. Test đồng hạng dùng Grab/giày cùng độ dài; xăng/thuốc không ngang nhau nên không dùng làm fixture đồng hạng. Tổng lõi hiện 97 đạt.

Ảnh đã có 24 cấu hình/trạng thái. Duyệt ảnh phát hiện thông báo Hoàn tác trước đó còn trong ảnh hỏi/lỗi do fixture chưa chờ giao dịch undo hoàn tất; chờ xác nhận thật rồi tiến 5 giây và kiểm tra đã ẩn. Không đổi timer sản phẩm hoặc làm yếu ca kiểm thử. Chạy lại năm lệnh trên mã cuối trước commit/tag.


### Xác nhận tiến trình kiểm tra cuối

Lượt tmp/phase-4-full-final.log: lint, 97 lõi, 3 Angular, build 451,20 kB và 64 E2E đều báo đạt. Session tổng kết thúc mã 143 khi dọn webServer nên chưa commit. Đang chạy lại cùng mã trong session riêng (tmp/phase-4-verified.log) để xác nhận cả chuỗi mã 0. Không đổi test hoặc ngưỡng vì mã thoát tiến trình.


### Hoàn tất giai đoạn 4

Lượt xác nhận tmp/phase-4-verified.log chạy trong session riêng kết thúc mã 0 cho cả chuỗi năm lệnh. Lint đạt; test:core 97 đạt (56 ca 04 độc lập + 1 đối chiếu danh mục + 5 biên parser + 35 ca cũ); test Angular 3 đạt; build 451,20 kB, ước lượng truyền 123,33 kB; E2E 64 đạt gồm 48 Chromium và 16 WebKit. Không có ba lượt sửa thất bại liên tiếp cho một điểm mà vẫn tiếp tục; các điểm được kiểm tra riêng đạt trước lượt đầy đủ cuối. Không xóa/skip, nới ngưỡng hoặc dùng any/ts-ignore/eslint-disable.

Gói trước 464,20 kB, sau chuẩn bị tối ưu 432,15 kB, hoàn thiện Nhập nhanh 451,20 kB: cuối cùng giảm 13,00 kB so với trước, còn 48,80 kB dưới 500 kB. Không tăng budget hoặc ẩn lịch chính vào chunk tải ngay. Không có date-fns. Bảng chunk tại docs/reviews/phase-4/BUNDLE.md.

Parser thuần core không Angular/LLM/mạng, đúng 56 ca kể cả ca chọn ý định, hỏi giờ, đa khoản và trùng tên. UI có thanh desktop, nút/tab mobile, ẩn tại Note, giữ câu/nháp, chọn bằng nút và gợi ý chỉ điền; lưu thành công có một Hoàn tác cho cả nhóm. Kiểm tra lỗi IndexedDB, retry, auto-scroll hai mép/giới hạn, bàn phím, giữ nháp qua 1024 và route/back đều đạt.

Đã lưu 24 ảnh (390/768/1024/1440 × sáng/tối × hỏi/lỗi/thành công), duyệt và sửa theo 05 §5. Kế hoạch, ảnh, nhận xét, giới hạn thiết bị thật và lệnh chạy lại ở docs/reviews/phase-4/README.md. Những ảnh giai đoạn cũ do test chụp lại được phục hồi về bản đã commit để giữ lịch sử.

Không sửa đặc tả 01–05. Giả định/lựa chọn trong DECISIONS.md. Commit chứa mục này gắn tag phase-4 trên build/all-phases; không merge hoặc push. Dừng tại giai đoạn 4. Các phần giao diện giai đoạn 2 còn lại không được tự đánh dấu xong hoặc triển khai thêm trong lượt này.

## Giai đoạn 4b · Đang củng cố và kiểm toán MVP

Đọc lại PROGRESS, 01 §6–§8 và 03 §14. Không làm tính năng mới hoặc phần còn lại của giai đoạn 2, không merge/push. Kế hoạch tại docs/reviews/mvp/PLAN.md; đối chiếu từng mục tại CHECKLIST.md. Bốn tiêu chí 01 §7 có test, nhưng bảng tổng theo nhóm, bố cục Note/vùng phụ giai đoạn 2 còn thiếu; không đánh dấu toàn bộ MVP hoàn thiện. Giai đoạn 5–6 là bản sau.

Đã thêm giới hạn Nhập nhanh 500, thông báo/bộ đếm, paste quá dài giữ nháp; test 5.000 ký tự đo 100 lần, không dấu/HOA/khoảng trắng/1.500.000/HTML/emoji. Clock bắt buộc cho operations/backup và được tiêm vào parser, tính lịch thuần; test nửa đêm/cuối tháng/năm/năm nhuận. ESLint cấm Date ngầm ở core và hai quy tắc regex; sửa mẫu đánh dấu xong có khả năng chạy siêu tuyến tính. Grep HTML sink trong src bằng 0. Không sửa đặc tả 01–05.

Axe ban đầu phát hiện label-content-name-mismatch ở Cài đặt, bộ chọn ngày, ngày lịch và khối việc; heading form bỏ bậc. Sửa tên truy cập chứa chữ hiện ra, heading h2 giữ kiểu chữ cũ. Lượt đầu sửa còn thiếu khoảng trắng DOM giữa các span, bổ sung khoảng trắng thật. Lượt mục tiêu sau đó 4/4 test axe đạt: 52 trạng thái, không còn vi phạm ở mọi mức. Không tắt rule hoặc loại DOM. README gốc đã bổ sung hướng dẫn và ảnh.

Lượt năm lệnh đầu: lint, 109 lõi, 3 Angular, build 453,61 kB đạt; E2E 67/70. Còn locator Phút cuối ngày chưa cập nhật giờ trong aria-label, test Note reload trước khi save hoàn thành, và kéo biên 24:00. Đang sửa/kiểm tra riêng; chưa commit hoặc đặt tag phase-4b. Giữ nguyên kỳ vọng giờ/dữ liệu, không bỏ test hoặc tăng timeout cũ.

### Sửa ba điểm tích hợp

Locator cuối ngày đã có tên và giờ đầy đủ. Hai ca còn lại bắt đầu reload/kéo ngay sau click Lưu trước khi thao tác bất đồng bộ hoàn tất; thêm kỳ vọng form đóng và nội dung/giờ đã lưu, cùng preview đúng trước thả. Kiểm tra riêng ba ca đạt 3/3; chạy lại ca kéo không có instrumentation cũng đạt 1/1. Không thêm chờ theo thời gian hoặc giảm kỳ vọng. Đang chạy lại đủ năm lệnh trên mã cuối.

### Lượt đầy đủ hai

Lint, 109 lõi, 3 Angular, build đạt; E2E 69/70. Ca hỏi ý định ở Chromium gửi câu tiếp theo trong khi Hoàn tác vẫn busy nên submit không chạy; thêm kỳ vọng khối đã bị Hoàn tác và nút Thực hiện đã bật trước gửi tiếp. Giữ toàn bộ kỳ vọng hỏi giờ/không ghi/gợi ý/chỉ điền. Ca mục tiêu chạy cả Chromium và WebKit đạt 2/2. Chạy lại đủ năm lệnh; nếu lượt sửa tiếp thất bại sẽ dừng và ghi rõ, không commit mã chưa đạt.


### DỪNG theo quy tắc ba lượt · Chưa hoàn tất phase-4b

Lượt đầy đủ thứ ba `docs/reviews/mvp/checks-attempt-3.log`: lint đạt, 109 test lõi đạt, 3 test Angular đạt, build 453,61 kB (ước lượng truyền 123,97 kB, budget vẫn 500 kB), E2E **69/70**, mã thoát 1. Những ca lỗi đã sửa ở hai lượt trước đều đạt trong lượt này. Ca lỗi mới: `tests/e2e/calendar-2b.spec.ts:138`, “danh sách ngày xếp theo giờ, bàn phím mở chi tiết; ngày trống vẫn có lời mời”, dòng 155: sau Escape, kỳ vọng 0 dialog Chi tiết việc nhưng còn 1. Chưa xác định vì sao Escape không đóng trong lượt này; không kết luận là flake hoặc lỗi sản phẩm khi chưa có bằng chứng. Không sửa hoặc chạy lượt thứ tư sau ngưỡng.

Tóm tắt những gì đã thử: (1) sửa label/heading và khoảng trắng DOM, axe mục tiêu 4/4 đạt; lượt đầy đủ 67/70, (2) cập nhật locator và chờ save hoàn tất trước reload/kéo, các ca mục tiêu đạt; lượt đầy đủ 69/70, (3) chờ undo hoàn tất trước gửi câu tiếp, mục tiêu Chromium/WebKit 2/2 đạt; lượt đầy đủ cuối 69/70 nhưng còn lỗi Escape nêu trên. Không xóa/skip/nới test; không commit mã chưa qua đủ năm lệnh.

Kết quả axe riêng vẫn 52 audit/52 ảnh, không có vi phạm; kiểm tra axe không thay thế test bàn phím thất bại. Câu 5.000 ký tự đo 100 lần: max 0,092586 ms, trung bình 0,010761 ms (file parser-performance.json). Grep HTML sink 0/45 file src, đồng hồ ngầm 0/12 file core. Bốn tiêu chí 01 §7 có test đạt trong lượt cuối; các thiếu sót giao diện giai đoạn 2 và lỗi Escape ghi tại CHECKLIST.md. README và tài liệu/ảnh đang ở cây làm việc.

Các ảnh giai đoạn cũ bị E2E chụp lại được phục hồi về bản đã commit; giữ ảnh MVP mới. Nhánh vẫn build/all-phases, HEAD f49902e (phase-4), main không đổi; không merge/push, **không có tag phase-4b**. Khi được yêu cầu tiếp tục, bắt đầu bằng điều tra ca Escape; không làm lại phần củng cố đã có.

### Tiếp tục theo yêu cầu mới · Sửa focus Chi tiết việc

Người dùng yêu cầu tiếp tục sau lần dừng. Đọc lại phần dở, không làm lại các mục đã đạt. showDetails dùng setTimeout truy vấn .task-details, không gắn thời điểm render nên có thể bỏ lỡ phần tử; Escape chỉ xử lý khi sự kiện ở trong dialog. Bỏ timer, áp dụng Autofocus/afterNextRender hiện có trên dialog, kiểu HTMLElement. Test thêm kỳ vọng focus trước Escape, vẫn giữ kiểm tra đóng dialog và ngày trống. Ca mục tiêu đạt 1/1. Đang chạy đủ năm lệnh trên mã mới; chưa commit/tag.


### Hoàn tất phase-4b sau yêu cầu tiếp tục

Lượt `docs/reviews/mvp/checks-final.log` chạy đủ năm lệnh trong session riêng và kết thúc **exit 0**: lint đạt; test:core **109**; Angular **3**; build **453,75 kB**, truyền ước lượng **123,93 kB**, budget vẫn 500 kB; E2E **70** (54 Chromium, 16 WebKit). Ca focus/Escape và các ca từng lỗi đều đạt, không giảm kỳ vọng, không thêm skip/only/any/ts-ignore/eslint-disable.

Axe: 13 trạng thái × 2 chiều rộng × 2 chế độ = **52 audit, 52 ảnh**, 0 vi phạm trong bốn JSON. Grep innerHTML/bypassSecurityTrust ở src bằng 0; new Date/Date.now trong core bằng 0. Câu 5.000 ký tự bị chặn trước parse, 100 lần đo max **0,017153 ms**, trung bình **0,008499 ms**, lưu parser-performance.json. Thêm clock và test lịch cố định/các biên; regex audit bật, không vô hiệu quy tắc.

CHECKLIST.md đối chiếu từng mục 01 §6/§7/§8, 03 §14. Bốn tiêu chí nghiệm thu đạt; bảng tổng chi theo nhóm, bố cục Note/vùng phụ còn thiếu/làm chưa tốt, chưa thử trình đọc màn hình/iPad thật. Log dev server còn NG0956 về dựng lại danh sách 7 phần tử do track identity; ghi rõ tại checklist, không coi là đã tối ưu. Không thêm tính năng hoặc triển khai giai đoạn 5–6. Không sửa đặc tả 01–05; các quyết định bổ sung ở DECISIONS.md. README gốc có giới thiệu, ảnh, cách chạy/test, cấu trúc/ràng buộc core và sao lưu.

Ảnh/JSON/checklist/log tại docs/reviews/mvp/. Phục hồi ảnh các giai đoạn cũ do E2E chụp lại để giữ lịch sử; giữ toàn bộ ảnh review MVP mới. Commit chứa mục này gắn tag phase-4b trên build/all-phases; không merge/push. Dừng sau phase-4b.

## Phase-4c · Đang thực hiện

Đã đọc PROGRESS, CHECKLIST MVP, 01 §2/§6, 02 §9/§11, toàn bộ 56 ca 04 và 05. Kế hoạch trước code: docs/reviews/phase-4c/PLAN.md. Không merge/push hoặc mở rộng bản sau. Đang hoàn thiện bảng tổng 7 nhóm theo tháng của ngày chọn (core thuần và test giao dịch/Hoàn tác), tracking và Note đúng hai bố cục. Note còn thiếu được liệt kê trước triển khai trong PLAN; dùng form/operations/nháp chung, giữ Lưu thay đổi theo 05.

Core mới: 111 test đạt, lint/build lượt đầu đạt 456,12 kB. Lượt E2E mục tiêu đầu chỉ ra nhãn select Nhóm chưa có tên độc lập; ngày Note dùng định dạng short năm hai chữ số; NG0956 khi đổi toàn bộ tuần vì track identity trên chuỗi ngày. Sửa aria-label Nhóm, ngày dd/MM/yyyy, các ô tuần dùng khóa thứ trong tuần từ calendar.slots (đối tượng có id), lane dùng day, task/row dùng id. Không tắt cảnh báo. Test lỗi lưu Note tiêm ở IDBObjectStore.put vì Dexie đã giữ transaction sau các lần ghi trước; giữ kỳ vọng lỗi/nháp/retry. Đã dừng lượt mục tiêu đã thất bại để sửa, đang chạy lượt mục tiêu hai, chưa commit.

### Kiểm tra mục tiêu và review

Lượt mục tiêu hai: 10/11 đạt, ca vị trí bảng sau resize đọc bounding box trước khi Angular đổi bố cục. Thêm kỳ vọng 7 ô tuần đã biến mất trước đo vị trí (không giảm so sánh hoặc nới timeout). Lượt ba 5/5 ca chức năng mới đạt; 6/6 ca review/axe đã đạt ở lượt hai. Bỏ gạch chân toàn preview/thời gian ghi chú được chọn, tăng textarea để editor không còn giống ô form ngắn mặc định. Đang chạy toàn bộ năm lệnh trên mã cuối; chưa commit/tag.


### Hoàn tất phase-4c

Lượt đầy đủ đầu trên mã cuối chạy trong session riêng và kết thúc exit 0. Lint đạt; test:core 111 đạt (giữ đủ 56 ca 04 và toàn bộ hardening); Angular 3 đạt; build **456,65 kB**, truyền ước lượng **124,82 kB**, budget vẫn 500 kB; E2E **81/81** (65 Chromium, 16 WebKit). Axe toàn trang **82 audit, 0 vi phạm**, không tắt rule hoặc loại DOM. Log cuối không có cảnh báo NG0956; tên test vẫn chứa chuỗi này để kiểm tra.

Tổng 7 nhóm/tháng và ngày dùng core expenseSummary; test tuần qua hai tháng, tháng trống, sửa tiền/nhóm/đổi ngày/xóa/undo trả số cũ. E2E kiểm tra vị trí bảng hai bố cục, đổi tuần đổi tháng. Tracking toàn bộ @for đã audit: id bản ghi, category, slot thứ trong tuần; không *ngFor hoặc object identity. E2E tích bằng Enter giữ node/focus/scrollTop, Hoàn tác và đổi tuần không warning.

Note hoàn thiện từng mục 02 §11: hai vùng rộng, editor toàn màn hình gọn, danh sách/tìm không dấu/HOA, preview/thời gian/thứ tự, nháp chung, ba lựa chọn khi chuyển ghi chú/rời editor/màn, lỗi ghi giữ nháp và retry, menu xóa/Hoàn tác, hai trạng thái trống, ẩn Nhập nhanh, quay Lịch giữ ngày/tuần. Giữ tên Lưu thay đổi theo 05; không thêm rich text hoặc tính năng bản sau. Test CRUD cũ chỉ thêm mở menu trước Xóa, không xóa hoặc nới kỳ vọng.

Đã chụp 30 ảnh ở 390/768/1440 × sáng/tối (Chi tiêu, Note trống/danh sách/editor/xác nhận), xem và chỉnh gạch chân thừa trên preview/time, tăng vùng soạn. Kế hoạch, nhận xét, tracking, ảnh, JSON axe và log ở docs/reviews/phase-4c/. Các ảnh/JSON của giai đoạn cũ bị test chụp lại đã phục hồi, giữ bản mới trong phase-4c và 52 kết quả axe app sao chép ở axe-app-*.json.

CHECKLIST.md cập nhật toàn bộ cột Bản đầu 01 §6 thành Đã làm kèm test, bốn tiêu chí vẫn đạt; liệt kê từng mục Note trước/sau. “Vùng phụ” cũ nói đến sidebar của 02 §2 cạnh lịch tuần; hiện vẫn là màn riêng, cùng ô thêm tại chỗ Chưa xếp lịch còn ghi rõ chưa đúng chi tiết. Không tự viết lại shell/sidebar trong lượt bảng nhóm/Note, không giấu phần này dưới trạng thái Note. Giai đoạn 5–6 ngoài bản đầu chưa làm. Không sửa đặc tả 01–05. Giả định ở DECISIONS.md.

Commit chứa mục này gắn tag phase-4c trên build/all-phases. Không merge/push; dừng sau phase-4c.

## Phase-4d · Đang thực hiện

Đọc PROGRESS, CHECKLIST, 02 §2/§8/§9 và 05. Lệch trước sửa: nút trên thanh phụ mở các màn riêng, không có cột/tab/đầu cột cạnh lịch; thiếu thêm nhanh và ô tích ở danh sách chưa lịch. Kế hoạch trước code tại docs/reviews/phase-4d/PLAN.md. Không sửa đặc tả, merge hoặc push.

Đã đưa lịch và sidebar vào shell dùng chung từ 1024; hẹp giữ route/tab dưới. sidebarTab, ngày/tuần/nháp ở service; formScreen tách khỏi route để lịch và sidebar ghi đúng bảng, một form dùng chung không nhân đôi DOM. Chi tiêu có đầu cột, tổng ngày cạnh nút thêm, 7 đích ngày và bảng tháng; Chưa xếp lịch có ô thêm nhanh, ô tích, tên mở chi tiết, Xếp lịch, nhóm Đã xong. Thêm Xóa ở form sửa khoản chi đúng 02 §9.

Build đầu 509,99 kB do FormsModule bị kéo eager bởi ô thêm nhanh; đổi ô này sang form/input thường, giữ form đầy đủ lazy, build sau 463,77 kB. Không tăng budget. Lượt mục tiêu đầu 23/24 đạt, còn khối 1 phút khi cột hẹp làm tên co về 0; chia phần tên/giờ có min-width và ellipsis, vẫn full aria/chi tiết. Lượt mục tiêu hai 18/18 đạt (ca cũ qua 1024, sidebar và axe 8 cấu hình). Đang bổ sung giữ danh sách ngày hoạt động khi tab Chi tiêu mở và test ghi đúng loại bản ghi; tự soát ảnh rồi chạy toàn bộ.

### Lượt đầy đủ đầu và sửa hồi quy

Lint/111 lõi/3 Angular/build 465,73 kB đạt; E2E 90/93. Còn: ảnh kéo ở 1024 dùng tâm thân khối nay bị ô tích 44px phủ; tay cầm bị ngưỡng container 100px ẩn ở lịch tuần 1180; lối Chi tiêu từ Note bị bỏ cùng thanh phụ của planner. Khôi phục thanh phụ chỉ ngoài planner (Note/Sao lưu), hai tab planner vẫn trong sidebar. Với cột 44–99 px và khối đủ cao 132 px, hai tay cầm 44px xếp dọc không chồng nhau; khối không đủ chỗ vẫn có form thay thế.

Test drag-review dùng điểm lộ thực sự của thân khối (tránh ô tích) và thêm assert elementFromPoint; test cảm ứng dùng phần thân nằm giữa ô tích và tay cầm, thêm kiểm tra đích chạm và 44×44. Giữ mọi kỳ vọng preview/opacity/reduced motion/không ghi, cuộn bằng thân, kéo không cuộn, resize/undo; không giảm test hoặc tăng timeout. Đang kiểm tra riêng ba ca trước chạy lại toàn bộ.

### Kiểm tra riêng sau sửa

6/6 ca mục tiêu đạt: ảnh drag tám cấu hình, cảm ứng 390/1180 giữ cuộn/giờ/undo/resize, auto-scroll và route/nháp. Thêm ca giữ cả ô thêm nhanh lẫn tên/mô tả/màu của form Chưa xếp lịch qua 768/1024/390/1440, kiểm tra chưa ghi tự động. Chạy lại đủ năm lệnh trên mã cuối. Chưa commit/tag.


### Hoàn tất phase-4d

Lượt docs/reviews/phase-4d/checks-final.log: cả chuỗi năm lệnh exit 0. Lint đạt; 111 test lõi, 3 Angular; build **466,55 kB**, truyền ước lượng **126,55 kB**, dưới 500 kB và không nâng budget; E2E **94/94** (78 Chromium, 16 WebKit). Axe **106 audit, 0 vi phạm** toàn bộ các mức; không disable/exclude rule. Không có warning NG0956. Ca cũ giữ nháp qua 1024, ngày/tuần, keyboard/focus/scroll, dữ liệu và Hoàn tác đều đạt. Không xóa/skip/nới kiểm tra; các điểm kéo chọn đúng thân thật có thêm assert hit-test và 44×44.

Sidebar đúng vị trí/tabs/đầu cột từ 1024. Chi tiêu có tổng ngày cạnh nút thêm, 7 ô đủ đích kéo, bảng nhóm tháng bên dưới, form sửa có Xóa. Chưa lịch thêm nhanh/ô tích/tên mở chi tiết/Xếp lịch, nhóm Đã xong thu gọn; giữ nguyên tab riêng dưới 1024. FormScreen và nháp singleton bảo vệ đúng bảng và giữ nội dung khi đổi bố cục, sidebarTab nhớ lựa chọn, lịch và danh sách ngày vẫn hoạt động khi mở phần phụ.

Đã chụp và xem 24 ảnh 390/768/1024/1440 × sáng/tối cho Chi tiêu/Chưa lịch/form; 1024/1440 theo yêu cầu, thêm cỡ hẹp theo 05. Kế hoạch, ảnh, tự nhận xét, JSON axe và log ở docs/reviews/phase-4d/. Sao chép kết quả audit app/Note mới vào thư mục đó, phục hồi các ảnh/JSON giai đoạn cũ bị test chụp lại. CHECKLIST.md xác nhận toàn bộ Bản đầu 01 §6 và sidebar/thêm nhanh đã làm; chỉ còn bản sau 03 §14 giai đoạn 5–6 và kiểm chứng thiết bị thật. Không sửa đặc tả 01–05, không thêm tính năng ngoài phạm vi.

Khi kiểm tra Git cuối lượt, workspace ở main b1f761c (v0.1.0, merge commit có từ 09:36 trước lần build phase-4d đầu). Cây main và build/all-phases tại phase-4c giống hệt nhau (`git diff --quiet` đạt); đã chuyển các thay đổi còn chưa commit sang build/all-phases. Không thực hiện merge/push hoặc sửa tag v0.1.0. Các kiểm tra trên cùng cây mã vẫn có hiệu lực. Main giữ nguyên b1f761c. Commit chứa mục này gắn tag phase-4d trên build/all-phases; dừng sau phase-4d.


## release/v0.2 · PWA và sẵn sàng Vercel

Tạo release/v0.2 từ main 3fbb812. Commit spec riêng d0bcc1e chỉ sửa 01 §6 (PWA vào Bản đầu) và thêm một dòng 03 §14; không sửa mục khác trong đặc tả. Kế hoạch trước code, ảnh và nhận xét tại docs/reviews/v0.2/.

Đã làm vercel.json (SPA rewrite, no-cache index/ngsw/manifest, nosniff/referrer/CSP script self không unsafe-eval), output thật dist/lich-ai/browser, engines Node 24.x. Angular service-worker 22.3.0 chỉ đăng ký production, prefetch toàn bộ vỏ/chunk/phông/icon, không dataGroups và không IndexedDB worker/migration. Manifest sáng/tối và icon bloc CN/số 7 đỏ sinh từ tokens.css; PNG 192/512 và maskable, Apple 180. Theme script ngoài cùng nguồn; không thêm inline script hay phông bên ngoài.

Có bản mới báo banner/nút Tải lại, không auto reload hoặc activateUpdate giữa chừng. Dirty form/Quick/ô thêm nhanh/import/busy chặn reload; banner đo vị trí toast để không che Hoàn tác, kể cả editor Note toàn màn hình. StorageService đọc persisted, chỉ hỏi persist sau write thành công đầu trong phiên nếu chưa giữ bền, adapter Angular bọc operations/undo và restore sau transaction; không lặp mỗi save. Cài đặt giải thích cục bộ/không đồng bộ, trạng thái giữ bền và Safari/Sao lưu.

Bộ E2E chuyển toàn bộ sang production static server theo headers, project PWA dùng worker thật và index/hash v2, không mock SwUpdate. Ca cũ auto-scroll trông vào dev load chậm để toast biến mất: đổi dùng clock đúng 5s rồi resume trước rAF; ca lỗi Quick dùng native put thay transaction bị Dexie cache. Giữ mọi kỳ vọng, kiểm tra riêng 3/3 đạt trên Chromium/WebKit. JSDOM thiếu storage: fixture định nghĩa/restores descriptor; 5 Angular đạt. Không skip/nới test.

Lượt đầy đủ tmp/v02-full-2.log (bản sao CHECKS.log): exit 0; lint đạt, **111 core**, **5 Angular**, build **475,65 kB** (ước lượng truyền **128,67 kB**, budget tối đa **500 kB** đã chặn bằng maximumError), **105 E2E** gồm 82 Chromium/16 WebKit/7 production-pwa. Axe **114 trạng thái, 0 vi phạm**, trong đó 8 trạng thái PWA/Cài đặt mới. Lighthouse 13.6.0 lần cuối **99 hiệu năng, 100 trợ năng, 100 best practices**; kiểm PWA tương đương bằng manifest/icon/worker/offline/update vì CLI không có category PWA. Offline mở lại đủ việc có lịch/chưa lịch/chi tiêu/Note, phông cached; update thật giữ dữ liệu và bản nháp.

Đã chạy CAPTURE_REVIEW=1 cho release-review/pwa (11/11 đạt), chụp ảnh lịch sáng/tối, sidebar, Quick, điện thoại, Cài đặt/cập nhật, nhúng README. Review ghi sửa banner/editor/Hoàn tác và giới hạn OS/thiết bị vật lý. README có cài iPhone/Android, Vercel root/output, lệnh test, sao lưu/khôi phục/kiến trúc và link deployment để trống. Không deploy/push, không thay tag v0.1.0.

Commit triển khai chứa mục này; sau đó chạy lại đủ năm lệnh từ cây sạch để xác nhận default output không làm bẩn Git, rồi merge main bằng --no-ff và tag v0.2.0. Kết quả cuối phải được đối chiếu Git thực tế; không chạy tính năng giai đoạn 5/6 khác.

## SideKick · bỏ mục Cài đặt

Theo yêu cầu mới: đổi tên hiển thị/trình duyệt/PWA thành SideKick, bỏ Cài đặt khỏi thanh chính. Giữ Sao lưu qua liên kết cuối trang và giữ nguyên định danh DB/PWA để bảo toàn dữ liệu. Đồng bộ đặc tả, README, manifest và test; chụp lại ảnh README bằng CAPTURE_REVIEW=1. Quyết định và sửa ổn định vị trí cuộn khi chụp review ghi ở DECISIONS.md.

Kiểm tra đầy đủ tmp/sidekick-full-final.log: lint đạt, 111 test lõi, 5 test Angular, build 475,87 kB (128,63 kB truyền), 109 E2E đạt gồm Chromium/WebKit/PWA và axe. Không push hoặc dời tag phát hành.

## release/v0.2.2 · chọn giao diện

Tạo nhánh từ main ce103d9. Spec riêng f065d94 chỉ cập nhật 02 §12/§14. Thêm Tự động/Sáng/Tối cạnh Hôm nay, nút chữ 44px, aria-pressed/gạch chân; lưu localStorage có try/catch, không đưa vào JSON. Script ngoài trong head áp dụng data-theme trước app/stylesheet, theo CSP self, đồng bộ meta/manifest/icon; Auto nghe thay đổi thiết bị. Token giữ nguyên giá trị. README và DECISIONS cập nhật.

Lượt đầy đủ tmp/v022-full-3.log exit 0: lint đạt, 111 core, 5 Angular, build 476,52 kB (truyền 128,80 kB, dưới 500 kB), 112 E2E gồm axe/PWA đạt. Test tương phản đổi bộ chọn khối CSS theo cấu trúc mới, giữ ngưỡng; giảm worker xuống 1 do một timeout khi RAM/swap đầy, không nới timeout/kỳ vọng. Capture riêng 3/3 đạt bằng CAPTURE_REVIEW=1. Đã xem bốn ảnh 390/1440 × sáng/tối, nhận xét tại docs/reviews/v0.2.2/REVIEW.md.

Commit triển khai chứa mục này; merge --no-ff vào main, tag v0.2.2. Không push. Kết quả Git cuối đối chiếu bằng git status/git log/git rev-parse.

## Bỏ Tự động, chỉ giữ Sáng/Tối

Theo yêu cầu mới, bỏ nút và chế độ Tự động; lần đầu/giá trị auto cũ chọn theo thiết bị rồi lưu Sáng/Tối, không theo dõi thiết bị sau đó. Giữ lưu có try/catch, first-paint, meta/manifest/icon và bàn phím. Cập nhật README, 02, DECISIONS và test tương ứng. Không dời tag v0.2.2 hoặc push.

Đủ năm lệnh đạt (tmp/theme-two-full.log): 111 core, 5 Angular, build 476,38 kB (128,78 kB truyền), 112 E2E gồm axe/PWA. CAPTURE_REVIEW=1 chụp 4 ảnh và kiểm tra riêng 3/3 đạt; đã xem ảnh tại docs/reviews/theme-two-options/.
