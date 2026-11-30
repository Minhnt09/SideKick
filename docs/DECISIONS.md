# Quyết định triển khai giai đoạn 1

| Mục | Lựa chọn | Lý do |
|---|---|---|
| Công cụ kiểm tra a–c | Thiết lập ba lệnh kiểm tra cùng lúc trước commit đầu | Mỗi commit cần chạy đủ bốn lệnh theo yêu cầu |
| Vitest | Angular chạy test trong src qua ng test. Lõi chạy tests/core qua vitest.core.config.ts | Hai tập file riêng tránh tải TestBed trong Node |
| Giao diện giai đoạn 1 | Danh sách và form nhập tay theo từng phần | Lưới lịch thuộc giai đoạn 2 |
| Hoàn tác | Có nút trên thông báo ngay khi nối form | Đủ kiểm thử xóa Note và hoàn tác trong tiêu chí giai đoạn 1 |
| Mốc 1024 px | Giữ trạng thái form ở component, chỉ dùng CSS thay đổi bố cục | Đổi kích thước giữ dữ liệu chưa lưu |
| Sao lưu | File JSON tải bằng Blob và link download; chờ khởi tạo trước transaction thay thế | Theo khả năng xác nhận của trình duyệt trong 03 §9 |
| Lưu ghi chú | Form có nút lưu, khi rời có Lưu, Bỏ thay đổi, Tiếp tục sửa | Giữ bản nháp khi lưu lỗi |
| Hợp đồng thao tác | applyBatch nhận table, ID và patch đã được schema xác thực | Dùng cùng transaction cho form và các caller tương lai |
| Kiểm tra giao diện | Chuyển kiểm tra thông báo của palette sang manual.spec.ts; giữ bản minh họa cũ làm tài liệu | App thật đã có đường lưu lỗi và thành công |
| Giao diện tạm | Form giữ một bản nháp trong bộ nhớ component, Note tìm trong tiêu đề và nội dung | Đủ thao tác tay và lưu lỗi, chưa làm bố cục lịch giai đoạn 2 |
| Kích thước bundle | Giữ budget mặc định, báo cảnh báo initial bundle trong báo cáo | Chưa tối ưu tải theo màn hình ở giai đoạn dữ liệu |

## Bước 0e

Bản nháp form nằm trong signal của DraftService dùng chung. Các getter/setter của App chuyển tiếp để giữ liên kết ngModel. Kiểm tra Angular xác nhận dữ liệu còn khi component được tạo lại, E2E xác nhận qua resize 768/1024. Quyết định này thay lựa chọn giữ bản nháp riêng trong component ở giai đoạn 1.


## Bước 0f

| Màu tối | Nền lịch #1B2026 | Mặt form #232A31 | Ngày chọn #353F49 |
|---|---|---|---|
| #FF9AA1 | 8,11:1 | 7,18:1 | 5,30:1 |
| #FF8089 | 6,79:1 | 6,01:1 | 4,44:1 |
| #FF6B76 | 5,94:1 | 5,26:1 | 3,89:1 |

Theo lựa chọn đã duyệt, số lớn dùng #FF6B76 vì đạt 3:1 trên cả ba nền. Số nhỏ giữ #FF9AA1 để đạt 4,5:1. CSS tách sunday-large-text và sunday-small-text, cùng mang nghĩa Chủ nhật. Cập nhật bảng ở 02 §12 và 05 §2 cho nhất quán.

## Bước 0g

Giữ nền trung tính cho mọi nút hành động thường. Chỉ nút Hoàn tác dùng nền đặc đảo ngược. Thanh điều hướng dùng gạch chân và viền dưới dày cùng aria-pressed cho mục đang chọn. E2E kiểm tra màu theo token và hình thái của mục chọn ở cả sáng/tối.

## Bước 0h

Nhập từng hàm Zod thay namespace z để bundler loại bỏ API không dùng. Giữ toàn bộ kiểm tra schema và ngưỡng budget 500 kB. Không có date-fns trong dependency hiện tại nên không có import date-fns để tối ưu. Đo trước/sau bằng ng build --stats-json, xem docs/reviews/phase-1/BUNDLE.md.


## Bước 0i

WebKit hiện đã có đủ thư viện hệ thống và khởi chạy thành công. Bật project webkit-data, chạy cùng app.spec.ts, backup.spec.ts và manual.spec.ts với Chromium. Hai trang kiểm tra đồng bộ dùng cùng browser context. Giới hạn hai worker để giảm tranh tài nguyên trên máy.

Kết quả 26 E2E đạt, gồm 15 Chromium và 11 WebKit. Không ghi nhận khác biệt kết quả hành vi giữa hai browser trong các ca dữ liệu. Có khác thời gian chạy, không thay đổi kỳ vọng hoặc bỏ qua ca kiểm thử.

## Giai đoạn 2a

- 2a là phần đầu giai đoạn 2 của 03 §14. Trùng giờ và các phần giao diện khác vẫn giữ trong các phần tiếp theo, không thay đổi lộ trình.
- Tuần đang xem và ngày đang chọn nằm trong CalendarState dùng chung. Header và lịch cùng đọc signals để giữ trạng thái khi đổi màn hình hoặc kích thước.
- Giữ tên truy cập “Việc có lịch” cho nút Lịch và “Sao lưu” cho nút Cài đặt để các caller và test giai đoạn 1 tiếp tục làm việc.
- Từ nhánh wip chỉ đưa test chuyển bố cục vào tập test đang chạy. Mã calendar được chỉnh theo phạm vi 2a, phần trùng giờ và bản App cũ vẫn lưu nguyên trong tests/pending.
- Mở khối việc dùng form sửa hiện có. Công cụ nhập tay tiếp tục nằm dưới lịch để dùng trên mọi kích thước.

Các test cũ đọc dữ liệu trong danh sách được định vị bằng region Danh sách sau khi cùng việc xuất hiện thêm trên lưới. Giữ tất cả kỳ vọng nội dung và trạng thái, bổ sung test riêng cho khối trên lịch. Kiểm tra focus mới dùng trạng thái bàn phím trước khi mở khối. Ô ngày đồng bộ lại phần chữ hiển thị khi ngày được đổi từ thanh tuần.

## Giai đoạn 2b

- 2b tiếp tục giai đoạn 2 theo 03 §14. Các màn hình phụ và thống kê không thuộc phần này.
- Khi chưa có Nhập nhanh, trạng thái trống mời “Nhấp vào ô trống để thêm việc”, tránh hướng dẫn dùng tính năng chưa có.
- Click ô trống lấy phút theo vị trí thật trên lưới; bàn phím dùng các ô giờ với nhãn ngày và giờ. Form cho sửa tới từng phút và mặc định một giờ, kẹp đến 24:00.
- Mỗi cụm có tối đa ba cột ở chiều rộng từ 1024 px, hai cột dưới mốc đó. Nhãn đặt trên góc phải cụm, không cấp cột cho nhãn. Danh sách ngày giữ đủ cả việc ẩn.
- Form việc có lịch rộng tối đa 520 px, mở nổi và focus ô tên. Chi tiết là vùng riêng với đầy đủ hành động, dùng chung operations và Hoàn tác.
- Chỉ số viewport cập nhật bằng resize và được hủy listener khi service bị hủy. Cách này chạy được trong cả trình duyệt thật và môi trường test Angular không có matchMedia.
- Test 2a cho ô trống được mở rộng theo hành vi mới của 2b, vẫn kiểm tra không ghi dữ liệu trước khi Lưu. Test mở khối nay đi qua Chi tiết rồi Sửa, giữ nguyên kiểm tra dữ liệu form.

- Danh sách ngày dùng lại vùng danh sách nhập tay của giai đoạn 1 để tránh lặp dữ liệu. Luôn có dưới lưới; ở lịch tuần, nút **Xem danh sách việc** và nhãn **+N việc** đưa focus tới danh sách của ngày tương ứng. Giữ các nút thao tác nhập tay đã có. Hàng vẫn mở chi tiết, có đủ tên, giờ, trạng thái, kể cả việc đã xong và việc bị ẩn trên lưới.
- Danh sách ngày xếp theo giờ bắt đầu, giờ kết thúc giảm dần rồi ID, cùng thứ tự ưu tiên trên lưới. Khối nhiều cột cao từ 64 px tách giờ bắt đầu và kết thúc thành hai dòng để đọc được ở 1024 px. Tên vẫn có thể rút gọn, nội dung đầy đủ nằm ở danh sách và chi tiết.
- Chi tiết dùng ngày dd/MM/yyyy, đóng được bằng Escape. Thông báo trống xét ngày đang chọn ở lịch một ngày, xét tuần đang xem ở lịch tuần; tiến độ luôn xét cả tuần.

## Giai đoạn 3 · Kéo thả

- So sánh bằng Angular CDK 22.3.0 thật với Pointer Events trong [bản thử](reviews/phase-3/experiment/README.md). Cùng một cử chỉ chuột 48 px, hai cách đều đi đúng 48 px theo bước 12 px (15 phút). CDK cần constrain trừ điểm cầm, không có resize sẵn. Nhấn giữ 200 ms không tay cầm có đổi vị trí đồng thời cuộn khoảng 70 px trong Chrome touch giả lập. Có tay cầm thì cả hai giữ thân khối cho cuộn được.
- Chọn Pointer Events, tay cầm cảm ứng riêng thay vì nhấn giữ. Thân khối `pan-y`, tay cầm `touch-action:none`; capture nút gốc từ pointerdown để không mất dịch chuyển nhanh ra ngoài khối ngắn; vượt 4 px mới bắt đầu kéo và chuyển capture sang khối. Nhấp thường vẫn đến đúng nút. Không thêm CDK vào package.json/lock hoặc bundle app. Nguồn tham chiếu chính thức được ghi trong bản thử.
- Tay cầm đủ vùng chạm 44 × 44 px khi khối cao ít nhất 88 px, rộng ít nhất 100 px. Khối ngắn/hẹp vẫn kéo bằng chuột trên thân/mép dưới; cảm ứng và bàn phím dùng Chi tiết → Đổi lịch bằng form có ngày/giờ. Tránh hai vùng chạm chồng lấn hoặc che toàn bộ tên ở cụm ba cột hẹp. Enter trên tay cầm mở ngay form; nút trên thân vẫn mở chi tiết.
- Làm tròn giờ đích về bước 15 phút, giữ thời lượng thật khi dời, kẹp trong [0,1440-duration]. Resize kẹp end trong [start+1,1440], nên khoảng cuối ngày/khối một phút vẫn hợp lệ dù biên không trùng bước 15. Cùng schema giờ với form.
- Preview chỉ là signal giao diện. Thả trong viewport lưới và cột ngày hợp lệ mới applyBatch; ngoài lưới, Escape, pointercancel, mất capture, blur hoặc đổi kích thước hủy và giữ dữ liệu gốc. Cuộn tự động 6 px/frame khi con trỏ ở 24 px sát mép trong lưới; pixel quy đổi tính thêm độ cuộn.
- Chụp rev lúc bắt đầu và kiểm tra expectedRev trong cùng giao dịch ghi, tránh đè sửa từ tab khác. Xung đột rollback toàn nhóm, không tăng dataRev; báo thử lại, không tạo mục Hoàn tác giả. Mọi thả thành công dùng cùng operations/history và thông báo trung tính kèm Hoàn tác.
- Đổi ngày bằng kéo ở lịch tuần, lịch ngày chỉ đổi giờ. Resize không đổi ngày. Sau thả thành công chọn ngày đích để danh sách theo việc. Khoản chi ở bố cục rộng có bảy ô nhận thả; bố cục gọn dùng form. Không thêm thống kê ngoài tổng ngày/tháng đã có.
- Không thêm chuyển động. Khối gốc opacity 0,5, preview opacity 0,85 và z-index cao, đích dùng token vùng thả. Reduced motion không làm mất preview/focus.

Đo harness production ở cùng mã Pointer Events và CSS: CDK + Pointer 192,79 kB, Pointer-only 133,44 kB, chênh 59,35 kB. Đây là số đo harness để so sánh, không cộng thẳng vào bundle app vì bundler có thể dùng chung một phần Angular. Ứng dụng trước giai đoạn 3 là 451,02 kB; chọn giải pháp không thêm CDK để giữ khoảng trống dưới 500 kB. Không nới budget, không cần tách tải lúc này.

Chụp trạng thái kéo bằng ảnh viewport, không dùng fullPage: thao tác fullPage của Playwright có thể đổi viewport để chụp, kích hoạt cơ chế hủy kéo khi resize. Test kiểm tra preview/đích thả cả trước và sau khi chụp; không tắt cơ chế hủy trong mã sản phẩm để phục vụ ảnh.

## Giai đoạn 4 · Chuẩn bị và Nhập nhanh

- 03 §14 xác nhận giai đoạn 4 là Nhập nhanh. Giữ scope này; không đánh dấu các phần giao diện giai đoạn 2 còn lại hoặc tính năng bản sau là đã xong.
- Route `/note`, `/chi-tieu`, `/sao-luu` dùng Angular loadComponent, không prefetch. Lịch và Chưa xếp lịch dùng lại TaskPage. Workspace service chứa signals ngày/tuần, nháp form, thông báo và lịch sử Hoàn tác nên đổi route không tạo bản sao dữ liệu hoặc reset lịch. CanDeactivate giữ luồng Lưu / Bỏ thay đổi / Tiếp tục sửa, kể cả history.back. Nội dung form nhập tay chỉ tải khi mở bằng @defer; thao tác nghiệp vụ không bị trì hoãn theo form.
- Không có date-fns trong dependency hoặc import app, nên không thêm thư viện chỉ để đổi kiểu import. Chuyển Zod hiện có sang API chức năng `zod/mini`, giữ strictObject, trim, giới hạn, kiểm tra ngày/giờ, trường lạ và phiên bản sao lưu. Toàn bộ test dữ liệu cũ giữ nguyên; dùng $ZodError chung từ zod/v4/core để nhận lỗi.
- Gói trước thay đổi 464,20 kB. Lượt chỉ tách route nhưng còn form eager tăng lên 477,12 kB do chi phí router; không giữ kết luận rằng chỉ thêm router là giảm gói. Hoãn tải form giảm về 432,15 kB. Sau thêm Nhập nhanh khoảng 449 kB, dưới cả mốc cũ và budget 500 kB; số cuối ghi ở PROGRESS và báo cáo. Chỉ số initial không giấu lịch vào chunk tải ngay; TaskPage vẫn nằm trong initial. Form/chức năng phụ chỉ tải khi thực sự dùng.
- Auto-scroll đã có từ giai đoạn 3. Bổ sung test thực tế cho cả hai mép, giới hạn cuộn và không ghi khi đang kéo; test dùng setFixedTime giữ ngày nhưng giữ rAF thực, không dùng clock.runFor cho tương tác cuộn. Vùng kéo hợp lệ lấy phần lưới nhìn thấy, trừ thanh Nhập nhanh/thông báo cố định che bên dưới. Có form/bàn phím cho cả đổi ngày, giờ và độ dài; khối nhỏ dùng hàng danh sách để vào chi tiết.
- Parser thuần TypeScript trong src/core, không Angular, mạng hoặc LLM. Nhận hôm nay từ caller để kiểm thử và không lấy ngày đang xem làm ngữ cảnh lệnh. Đơn vị/tên/ngày/giờ được kiểm tra trước khi tạo Change; applyBatch và schema là lớp kiểm tra cuối trong một transaction. Không có ghi dữ liệu trong parser.
- Bộ 56 câu được chép nguyên văn thành 56 test độc lập, cộng một test đối chiếu danh mục với 04. Mỗi ca kiểm tra không ghi khi phân tích, dữ liệu được lưu khi đủ, và undo toàn nhóm. Ca 36/49 có gửi lại câu sửa; ca 48 kiểm riêng hai ý định; 32 chọn ID từ danh sách hiện tại, 53 so tên toàn bộ sau chuẩn hóa, không tìm chuỗi con.
- Giới hạn ô Nhập nhanh 2.000 ký tự để chặn câu quá dài; tên/nội dung/tiền vẫn theo schema hiện có. Không tự đoán phần chưa rõ hoặc tự đổi buổi để làm giờ kết thúc hợp lệ. Câu có giờ và tiền luôn hỏi ý định bằng nút; thiếu dữ liệu/giờ thì giữ câu để sửa và thực hiện lại.
- Nút thực hiện mang tên “Thực hiện” vì một ô phục vụ nhiều ý định. Gợi ý chỉ điền ô, không ghi. Chỉ xóa câu sau khi transaction thành công; lỗi lưu giữ nguyên câu và cho thử lại. Nhiều khoản dùng đúng một mục Hoàn tác. Nếu tên trùng, hàng chọn cao ít nhất 44 px, kèm ngày/giờ hoặc Chưa xếp lịch; phân tích lại trước khi áp dụng để tránh ID đã đổi.
- Dưới 1024 px dùng nút Nhập nhanh và tab cố định; thanh mở nằm trên bàn phím theo VisualViewport, không thay đổi nội dung khi qua breakpoint. Từ 1024 px thanh luôn có sẵn. Note ẩn cả nút/thanh; câu nháp nằm trong Workspace và trở lại khi rời Note. Thông báo thành công ở trên thanh với Hoàn tác; lỗi trong thanh có role=alert, viền 2 px và không tự tắt. Không thêm màu ngoài token.

- Vùng cuộn tự giới hạn chiều cao theo phần viewport còn trống trước thanh Nhập nhanh, thông báo và tab cố định. Giữ tọa độ 48 px/giờ và cả ngày trong nội dung; chỉ đổi cửa sổ nhìn, không đổi giờ hoặc xóa việc. ResizeObserver/MutationObserver có cleanup, cập nhật khi thanh hỏi/lỗi đổi chiều cao để vẫn chạm tới 24:00. Giữ trần 480 px (432 px ở cỡ nhỏ) và form thay thế khi thanh nhập đang chiếm nhiều chỗ.
- Các test nhập tay xác định `form.form-panel`, giữ nguyên số lượng/giá trị/kỳ vọng cũ. Nhập nhanh có form HTML riêng có tên và test Enter riêng. Form nổi/chi tiết nằm trên thanh Nhập nhanh để nút Lưu không bị chặn.
- Test giả lập thiếu dung lượng chỉ hỏng đúng một transaction, không hỏng vĩnh viễn hàm Dexie cache. Cả hai engine kiểm tra giữ câu, không ghi một phần, retry thành công và Hoàn tác.
- Số tiền âm bị từ chối, không bỏ dấu âm thành tiền dương. Hai giờ bắt đầu không có “đến” hỏi lại thay vì chèn giờ thứ hai vào tên. Đây là cách xử lý bảo thủ phù hợp mẫu 03 §8, không thêm mẫu suy đoán.

## Giai đoạn 4b · Củng cố, không thêm tính năng

- Theo chỉ dẫn mới, thay mặc định 2.000 ký tự của giai đoạn 4 bằng **500 UTF-16 code unit**, cùng cách đếm của maxlength trình duyệt. Hiện mô tả và bộ đếm 500; paste vượt giới hạn bị từ chối, có lỗi và giữ nháp, không âm thầm cắt câu. Core chặn raw input quá dài trước normalize/regex, nên câu 5.000 ký tự không đi vào bộ phân tích mẫu.
- Clock được tiêm bằng callback từ ClockService của Angular; parser cũng tiếp tục nhận ngày cố định từ caller để giữ hợp đồng test 56 ca. Không có fallback đọc đồng hồ môi trường trong core. Operations và backup nhận clock bắt buộc cho timestamp; phép tính ngày/weekday/leap year là Gregorian thuần, không dùng new Date trong core. Kiểm tra lint cấm Date constructor/Date.now và import Angular ở core.
- Bật eslint-plugin-regexp no-super-linear-backtracking/no-super-linear-move cho parser, không bỏ qua rule. Audit phát hiện mẫu “đánh dấu xong” có hai vùng whitespace/chuỗi trao đổi ký tự; thay bằng dấu cách đơn sau bước chuẩn hóa khoảng trắng. Tiền và ngày vẫn dùng các mẫu giới hạn, không biên dịch regex từ câu nhập; từ khóa nhóm là danh sách tĩnh.
- Grep src không có innerHTML hoặc bypassSecurityTrust. Giữ HTML và emoji là văn bản, dùng interpolation/ngModel; test HTML không tạo phần tử hay chạy handler. Không có ngoại lệ HTML sink cần biện minh.
- Axe chạy toàn trang, không exclude hoặc disable rule, tại 390/1440 × sáng/tối. Lịch ngày ở 390 và lịch tuần ở 1440 theo 02 §2, không ép cả hai loại vào chiều rộng trái đặc tả. Có audit cả task đã xong, chi tiết, form từng loại và thông báo.
- Sửa nhãn truy cập để chứa chữ nhìn thấy: Cài đặt/Sao lưu, Chọn ngày, thứ/số ngày và tên/giờ khối việc. Locator đổi theo tên đúng, giữ nguyên các kỳ vọng nghiệp vụ; không tắt rule label-content-name-mismatch. Tiêu đề form dùng h2 với kích thước chữ cũ để không nhảy h1→h3.
- CHECKLIST phân biệt bốn tình huống 01 §7 đã chạy được với toàn bộ hạng mục giao diện 03 §14 còn thiếu. Không triển khai tổng nhóm hoặc bố cục Note/side panel trong lượt củng cố này. Giai đoạn 5/6 là phạm vi tương lai, không nằm trong bản đầu hiện tại.
- Khi kiểm tra đầy đủ, hai test cũ thao tác tiếp ngay sau click Lưu mà chưa chờ IndexedDB/form hoàn tất (reload Note và kéo cuối ngày). Thêm kiểm tra form đã đóng và nội dung/giờ đã lưu trước bước kế tiếp; ca kéo còn kiểm tra preview trước thả. Giữ nguyên mọi kỳ vọng dữ liệu cuối, không tăng timeout hoặc bỏ kiểm tra. Cập nhật locator Phút cuối ngày theo nhãn mới gồm giờ.
- Ca hỏi ý định chờ Hoàn tác hoàn tất (không còn khối, Thực hiện bật) trước gửi câu mới. Busy cố ý chặn thao tác ghi đồng thời; test không được giả định click đã đồng nghĩa transaction hoàn tất. Kiểm tra riêng cùng ca trên Chromium/WebKit đều đạt, không thay timeout hay các kỳ vọng hỏi lại.
- Tiếp tục phase-4b theo yêu cầu mới: bỏ setTimeout truy vấn DOM để focus Chi tiết việc. Dùng directive Autofocus hiện có với afterNextRender ngay trên dialog, mở rộng kiểu phần tử thành HTMLElement; focus chỉ chạy sau khi view đã dựng. Thêm kỳ vọng dialog được focus trước Escape, giữ kỳ vọng đóng và ngày trống. Test mục tiêu đạt; không thêm tính năng.

## Phase-4c · Hoàn thiện các mục đã có trong đặc tả

- Bảng tổng tháng luôn có 7 hàng gồm nhóm bằng 0; tính thuần trong core cùng tổng ngày/tháng. Bố cục rộng đặt ngay dưới 7 ô tuần; hẹp đặt sau danh sách ngày. Ngày chọn là nguồn tháng duy nhất, dùng lại quy tắc chọn ngày khi đổi tuần.
- Các ô cố định trong tuần dùng id thứ trong tuần, không dùng identity của chuỗi ngày đổi hết sau điều hướng tuần. Header/ô Chi tiêu giữ node theo slot; lane theo ngày; việc/ghi chú theo id, nhóm tổng theo category. Các vòng primitive khác (giờ, tùy chọn cố định, ngày picker) dùng giá trị ổn định, không có *ngFor. Không tắt Angular diagnostics.
- Note dùng danh sách bên trái và form bên phải từ 1024 px, dưới mốc đó dùng trình soạn phủ toàn màn hình và nút Quay lại danh sách. Tái sử dụng draft/operations/Hoàn tác chung, không làm rich text. Giữ nhãn Lưu thay đổi theo 05 và hành động hiện có; hộp rời nháp có Lưu/Bỏ thay đổi/Tiếp tục sửa như 02 §11. Đổi ghi chú/tạo mới/quay về danh sách cũng đi qua cùng xác nhận, không âm thầm ghi đè nháp.
- Preview là 160 ký tự đầu văn bản thuần, thời gian cập nhật theo giờ thiết bị với ngày dd/MM/yyyy; không dùng dấu chấm giữa nối thông tin. Xóa nằm trong menu Tùy chọn ghi chú. Test CRUD cũ mở menu trước Xóa, giữ các kỳ vọng dữ liệu và Hoàn tác.

## Phase-4d · Sidebar theo 02 §2/§8/§9

- Shell lịch có hai cột từ 1024 CSS px: lịch trái và sidebar 448 px bên phải, ngăn bằng đường kẻ token. Tab dùng nút có aria-pressed và chỉ dấu hình thái như các tab hiện có, giữ tên/route cho bố cục hẹp. Service nhớ sidebarTab; mở Lịch không xóa lựa chọn sidebar trước đó, còn hẹp chỉ hiện route/tab đang xem. Note/Sao lưu giữ màn riêng.
- Tách formScreen khỏi screen/route để form lịch và khoản chi không suy nhầm bảng khi cùng hiện. Chỉ một form nhập tay ngoài Note, defer khi cần; nháp service và form không phụ thuộc breakpoint. Thao tác xóa nhận bảng từ loại bản ghi, không từ tab đang mở. Danh sách lịch có tên vùng riêng khi sidebar là phần đang xem; mọi thao tác vẫn mở được trong chi tiết.
- Ô thêm nhanh Chưa xếp lịch dùng input/form thường, tối đa 120 ký tự, lõi operations/transaction/Hoàn tác sẵn có; giữ tên khi lưu lỗi. Tránh FormsModule eager để gói dưới 500 kB, không nới budget. Nút + Thêm việc cũ vẫn mở form đầy đủ.
- 7 ô chi tiêu giữ đủ đích kéo ở cột phải. Tiêu đề ô dùng dd/MM (datetime/title đầy đủ); đầu cột có Ngày chọn và Tháng MM/YYYY. Số tiền có thể xuống dòng ở 1024 để giữ vùng chạm; không rút gọn giá trị tiền. Nhóm tháng nằm dưới 7 ô; nút thêm cạnh tổng ngày, tháng riêng một dòng.
- Khối 1 phút trong cột lịch hẹp chia phần tên/giờ bằng flex và min-width để tên không co về 0; phần dài có ellipsis, aria/chi tiết giữ đủ. Giữ min-height 20, giờ 48px/giờ và vùng ô tích 44, không nới test.
- Cột lịch thu hẹp bởi sidebar: với container 44–99 px và khối cao ít nhất 132 px, xếp hai tay cầm 44×44 theo chiều dọc để không chồng nhau; khối chưa đủ chỗ dùng form thay thế và chuột kéo thân/mép như trước. Test chọn điểm thuộc thân thật bằng elementFromPoint, tránh ô tích/tay cầm thay vì giả định tâm luôn là thân; giữ toàn bộ kiểm tra cuộn/drag/resize.
- Ngoài planner (Note/Sao lưu) giữ lối điều hướng phụ Chi tiêu/Chưa xếp lịch như trước để bảo vệ luồng rời nháp/route cũ. Trong planner chỉ có hai tab ở sidebar, không nhân đôi điều hướng. Nút mở form chưa lịch khi ở màn Lịch có nhãn rõ + Thêm việc chưa xếp lịch để không trùng nút + Thêm việc trên lịch.

## release/v0.2 · Vercel/PWA

- Chỉ đưa cài màn hình chính/vỏ offline lên Bản đầu, không đồng bộ/LLM/nhắc việc. Đặc tả sửa đúng 01 §6 và thêm một dòng 03 §14, commit riêng.
- Angular service-worker 22.3.0 cùng framework, registerImmediately chỉ khi !isDevMode. Prefetch các file build/chunk/media/icon/manifest, không dataGroups hoặc URL dữ liệu, không thay schema/IndexedDB. Có bản mới chỉ reload khi người dùng chọn; khóa nếu nháp form/quick/ô thêm nhanh/import còn hoặc đang ghi. Không activateUpdate giữa chừng.
- Manifest không hỗ trợ media query màu nên sinh bản light/dark từ tokens.css và đổi link theo matchMedia. Bản mặc định manifest.webmanifest là light; script cùng nguồn chọn dark, meta theme-color đọc CSS. Màu/icon launch screen đã cài phụ thuộc OS cập nhật manifest; không hứa tự đổi ngay. Icon vector lịch bloc CN/số 7 đỏ, bitmap sinh bằng sharp; maskable thu nội dung vào safe zone, Apple 180.
- Vercel output thật dist/lich-ai/browser; SPA rewrite, no-cache index/ngsw-worker/ngsw.json/các manifest, CSP không unsafe-inline script/unsafe-eval. Tắt inlineCritical để không cần onload handler/inline CSS; style-src-attr unsafe-inline giữ các vị trí/kích thước động của lịch, style sheet/font tự host. Server local thử cùng headers, endpoints chuyển phiên bản chỉ bật cổng PWA test, không nằm trong output Vercel.
- StorageService hỏi persisted lúc mở, persist sau successful write đầu nếu chưa giữ bền, một lần mỗi phiên kể cả từ chối/không hỗ trợ; adapter Angular bọc applyBatch/undo, khôi phục gọi sau transaction. Không cản thông báo ghi thành công hoặc lặp hỏi mỗi save; lỗi persist không làm lỗi dữ liệu. Safari ghi chú có thể thu hồi, không hứa cài app thay cho sao lưu.
- E2E toàn bộ chuyển sang production static server, test:e2e tự build. Test PWA dùng worker thật; bản thứ hai đổi index/hash ngsw trên server thử, không mock SwUpdate. Không có migration DB trong update. Màn cập nhật nổi trên editor Note nhưng đo chiều cao thông báo thực tế để không che Hoàn tác.
- JSDOM không có navigator.storage, unit test định nghĩa descriptor có kiểm soát và phục hồi sau ca; không bỏ kiểm tra. Lighthouse hiện bỏ category PWA: đo performance/accessibility/best-practices, kết hợp manifest/SW/offline/update/axe làm kiểm tra PWA tương đương. Kết quả localhost không chứng minh cài trên thiết bị vật lý.
- Production chạy nhanh hơn dev: ca auto-scroll cũ trông vào thời gian mở tab thứ hai để toast đã tự tắt, nay dùng clock install/runFor đúng 5 giây sau xác nhận lưu, resume trước cử chỉ để rAF tiếp tục chạy. Giữ kỳ vọng thông báo tắt, cuộn hai mép/giới hạn, chưa thả chưa ghi. Ca lỗi ghi Quick dùng native IDBObjectStore.put một lần thay prototype transaction bị Dexie giữ sau khởi tạo; cùng fixture đã dùng cho Note, giữ kiểm tra lỗi/không ghi/retry/Hoàn tác trên hai engine.
- package.json ghim engines.node 24.x cùng .nvmrc để Vercel chọn runtime build đúng; outputPath trong angular.json và outputDirectory trong vercel.json cùng nhánh dist/lich-ai/browser, không dùng SSR hoặc máy chủ DB.

## Đổi tên SideKick và bỏ Cài đặt

- Đổi tên hiển thị, tiêu đề trình duyệt, tên PWA/Apple và đặc tả hiện hành thành SideKick. Giữ nguyên id PWA, origin, tên DB và đường dẫn dự án để không tạo app/vùng dữ liệu mới hoặc mất dữ liệu đã có.
- Bỏ nút Cài đặt ở thanh chính, không còn biểu tượng bánh răng. Vì màn cũ chủ yếu là sao lưu dữ liệu cục bộ, giữ chức năng xuất/khôi phục dưới liên kết Sao lưu riêng ở cuối trang, không giữ mục Cài đặt hoặc thay thế bằng nút mới trên thanh chính. Không xóa dữ liệu/Hoàn tác/PWA.
- Ca review 30 ảnh giữ cùng timeout/kỳ vọng: sau chuyển màn, bỏ focus điều khiển vừa bấm và đưa trang về đầu trước chụp để footer không kéo vị trí cuộn theo thao tác screenshot full-page. Kiểm tra riêng đạt 30 ảnh trong 6,9 giây; không nới timeout, bỏ hoặc giảm ảnh/test.

## v0.2.2 · lựa chọn giao diện

- Ba nút chữ trong nhóm Giao diện cạnh Hôm nay, aria-pressed và gạch chân biểu thị lựa chọn. localStorage `sidekick-theme` chỉ chứa auto/light/dark; rỗng, sai hoặc không đọc được dùng auto. Không đưa vào JSON sao lưu. Khi không ghi được storage vẫn áp dụng trong phiên.
- Script pwa-theme.js đồng bộ đặt data-theme theo màu thực tế (kể cả auto), trong head trước app-root/stylesheet để chọn màu trước lần vẽ đầu; đọc lại token ở DOMContentLoaded khi stylesheet đã tải. data-theme-preference giữ lựa chọn. Auto nghe matchMedia; màu token giữ nguyên, selector dark dựa trên thuộc tính thay vì media query. Không lặp bảng màu. CSP script-src self cho phép file ngoài, không thêm inline/unsafe-eval.
- Meta theme-color, manifest và Apple icon theo màu đang hiển thị. Lựa chọn không thay đổi dữ liệu hoặc bản nháp form.
- Test tương phản đọc khối selector data-theme="dark" thay vì tách @media cũ; giữ nguyên toàn bộ màu kỳ vọng và ngưỡng 3:1/4,5:1. Axe ép Sáng/Tối trong khi màu thiết bị đối nghịch để kiểm tra cơ chế ghi đè thật.
- Giảm Playwright workers từ 2 xuống 1 vì lượt kiểm tra ghi nhận RAM gần đầy (6,9/7,1 GB), swap đầy và một ca cũ hết 30 giây. Không tăng timeout, không bỏ hoặc sửa kỳ vọng test; chạy lại toàn bộ tuần tự.

## Chỉ giữ Sáng và Tối

Theo yêu cầu mới, bỏ hoàn toàn lựa chọn Tự động. Lần đầu (hoặc giá trị auto cũ/sai) chọn Sáng/Tối theo thiết bị và lưu ngay; từ đó chỉ đổi bằng nút, không nghe thay đổi màu thiết bị. Khi storage lỗi vẫn dùng lựa chọn trong phiên. Giữ apply trước vẽ, meta/manifest/icon và vùng chạm/bàn phím. Test chế độ tự động cũ được thay bằng kiểm tra không còn nút Tự động và không tự đổi màu; giữ kiểm tra lưu/reload/CSP/first-paint/axe/PWA.
