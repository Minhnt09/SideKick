# Tiến độ triển khai

Nhánh build/all-phases từ main tại 5a36a68. Phạm vi lượt hiện tại: đã hoàn tất giai đoạn 3, dừng tại tag phase-3. Bước 0, 2a và 2b đã hoàn tất.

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
