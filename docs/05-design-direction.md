# SideKick — Định hướng thiết kế

## Than chì gốc · 24/12/2026

Bảng màu và kích thước dùng chung nằm trong [tokens.css](../src/styles/tokens.css). Khi thay đổi chủ đề, cập nhật biểu tượng PWA bằng lệnh build và chạy kiểm tra độ tương phản ở cả hai chế độ.

| Vai trò | Sáng | Tối |
|---|---|---|
| Nền trang | `#F3F4F2` | `#161816` |
| Bề mặt | `#FFFFFF` | `#252924` |
| Chữ chính | `#202320` | `#F5F7F1` |
| Chữ phụ | `#595E58` | `#BFC5BB` |
| Nhấn và focus | `#252A23` | `#D0F685` |
| Đường phân cách | `#D7DBD5` | `#474E43` |
| Nền xanh chanh | `#C9ED63` | `#C9ED63` |
| Chữ trên nền xanh chanh | `#1E2414` | `#1C2413` |
| Chủ nhật chưa chọn | `#AA392B` | `#FFAB90` |

- Dùng Be Vietnam Pro cho giao diện và Lora cho các chi tiết lịch. Các cỡ chữ chính là 24, 18, 16, 14 và 12 px. Dùng bước 4 px cho khoảng cách, bo góc 3 px cho khối giờ, 6 px cho nút và 8 px cho thẻ theo [quy tắc giao diện](../src/styles/refinements.css).
- Dùng xanh chanh cho ngày đang chọn, số dư còn lại và nút tạo mới. Dùng nền dịu và vạch nhấn khi chọn trang hoặc ghi chú. Giữ chữ đậm màu trên nền xanh chanh ở cả hai chế độ.
- Ưu tiên một hành động chính trong mỗi nhóm. Vùng chạm mục tiêu 44 px. Hành động phụ của công việc nằm trong menu mở rộng. Giữ cảnh báo, lỗi, xác nhận và hoàn tác ở nơi cần quyết định.
- Từ 1024 px, đặt thẻ ghi chú bên trái và trình soạn bên phải. Ở màn hình nhỏ, chỉ hiện danh sách hoặc trình soạn. Khi đóng, trả tiêu điểm về thẻ vừa mở.
- Biểu mẫu di động mở sát đáy. Giữ chỗ cho bàn phím và vùng an toàn. Giữ dữ liệu nháp khi thay đổi kích thước màn hình.
- Khoản chi mới bắt đầu với ô số tiền trống. Dùng dấu chấm phân cách hàng nghìn. Tách hàng chờ ảnh và văn bản khỏi hộp thư ngân hàng. Luôn yêu cầu xác nhận trước khi ghi giao dịch.

### Chế độ xem và dữ liệu

- Từ 1024 px, cột trái có lịch tháng, việc chưa xếp lịch và Nhập nhanh. Khi cột trái mở, lịch tuần chỉ hiện thứ. Ẩn cột để hiện lại số ngày và dùng hết chiều ngang. Tra cứu việc trước 06:00 bằng Tìm kiếm. Thu gọn tự điều chỉnh từ 24 đến 32 px mỗi giờ, Tiêu chuẩn dùng 48 px và Mở rộng dùng 64 px. Kéo việc chờ vào lưới để đặt lịch một giờ, tối đa đến 24:00. Mở trình sửa giữa màn hình và giữ vị trí cuộn khi lưu hoặc đóng.
- Thanh tuần gộp điều hướng và công cụ lịch. Lịch chỉ ghi kế hoạch. Đánh dấu hoàn thành trong Công việc. Chấm dưới ngày mang màu của việc đầu tiên. Rê chuột lên thẻ để xem giờ và mô tả.
- Nhấn / khi không nhập văn bản để mở Nhập nhanh. Kéo việc chờ trong cột hoặc dùng Alt + phím lên, xuống để đổi thứ tự. Thứ tự lưu riêng theo tài khoản trên trình duyệt.
- Điện thoại mở lịch hôm nay gần giờ hiện tại. Vuốt ngang trên lưới để đổi ngày. Nút + nổi mở biểu mẫu.
- Chuột phải hoặc nhấn giữ mở các thao tác nhanh. Ctrl+D trên khối đang chọn mở bản sao chưa lưu. Alt + kéo tạo bản sao ngay khi thả. Bản sao giữ thời lượng, màu và mô tả, bắt đầu ở trạng thái chưa hoàn thành.
- Ctrl+Enter lưu biểu mẫu. Esc đóng, hỏi lại nếu có thay đổi. Ctrl+Z hoàn tác giao dịch công việc gần nhất khi con trỏ ở ngoài ô nhập.
- Lịch thu gọn ca “Đi làm” từ bốn giờ vào hàng riêng. Nút mở ca trả các khối về đúng lưới giờ.
- Kanban và danh sách mặc định xếp việc theo thời điểm tạo, việc tạo trước đứng trên. Sửa tên không làm đổi thứ tự. Bấm tiêu đề cột để sắp xếp tăng dần, giảm dần, rồi trở về thứ tự tạo. Cột Đã xong dùng trường trạng thái hoàn thành. Đổi cột bằng cách kéo hoặc dùng ô chọn trên thẻ.
- Màu tím lavender và hồng san hô dùng mã dự phòng `purple` cùng thông tin bổ sung trong phần mô tả khi đồng bộ. Phiên bản cũ có thể hiển thị màu dự phòng và phần thông tin này. Giới hạn 2.000 ký tự khi đồng bộ bao gồm phần bổ sung.
- Tên nhóm màu và ghi chú ghim lưu trong trình duyệt theo tài khoản. Xóa dữ liệu trang web sẽ xóa các tùy chọn này.
- Tiền vào, tiền ra và số dư chỉ tính theo tháng đang xem. Tháng chưa có giao dịch hiển thị 0 đ ở cả ba ô. Lịch chi tiêu so sánh tổng của tháng đang xem với tổng của cả tháng trước khi có dữ liệu. Khi ẩn tiền, bỏ màu theo mức chi, dòng so sánh và các khoản gần nhất.

## Tài liệu thiết kế ban đầu

Các mục 1–9 bên dưới ghi lại thiết kế cũ và số đo của phiên bản đó. Khi triển khai giao diện hiện hành, dùng quy ước ở đầu trang và các giá trị trong mã nguồn.

## 1. Hướng thị giác

- Dùng số ngày lớn kiểu lịch bloc Việt Nam làm điểm nhìn của ngày đang chọn. Mọi số ngày Chủ nhật dùng đỏ, kể cả số lớn khi chọn Chủ nhật. Đặt thứ, tháng và năm gần số ngày để đọc được ngày đầy đủ.
- Giữ thanh điều hướng, nút và form trung tính. Màu phân loại dành cho khối việc. Dùng đường kẻ và khoảng trắng để chia nhóm. Dành thẻ cho nội dung cần nền riêng, như form hoặc hộp thoại.
- Thử một phông Be Vietnam Pro cho toàn bộ giao diện. Kiểm tra dấu với “Thứ Tư”, “Chủ nhật”, “Đổi lịch” và “Ứng trước” ở cỡ nhỏ, đậm và thường. Kiểm tra số ngày hai chữ số ở cỡ lớn để tránh cắt chữ hoặc làm lệch bố cục.
- Dùng chuyển động để phản hồi thao tác, như chỉ ra khối đang được kéo hoặc trạng thái sau khi lưu.

## 2. Token giao diện

| Màu | Dùng cho | Sáng | Tối |
|---|---|---|---|
| Nền lịch | Nền trang và lưới giờ | `#F5F6F7` | `#1B2026` |
| Mặt form | Nền form, hộp thoại và vùng cần tách khỏi nền lịch | `#FFFFFF` | `#232A31` |
| Mực chính | Chữ chính, số ngày và viền focus | `#1C252D` | `#F0F3F5` |
| Mực phụ | Chữ phụ và viền ô nhập, nút, ô tích | `#51606C` | `#AEB9C3` |
| Đường kẻ | Chỉ ngăn các vùng, hàng hoặc cột | `#D2D8DE` | `#434E59` |
| Đỏ Chủ nhật nhỏ | Số ngày dưới ngưỡng chữ lớn | `#A12835` | `#FF9AA1` |
| Đỏ Chủ nhật lớn | Số ngày bloc lớn, độ đậm 700 | `#A12835` | `#FF6B76` |

| Vai trò chữ | Cỡ chữ / chiều cao dòng | Độ đậm |
|---|---|---|
| Số ngày đang chọn | 56/64 px trên điện thoại, 72/80 px trên tablet và desktop | 700 |
| Tiêu đề màn hình | 24/32 px | 600 |
| Tiêu đề nhóm, nhãn hành động | 16/24 px | 600 |
| Nội dung và trường nhập | 14/20 px | 400 |
| Giờ trên lưới và thông tin phụ | 12/16 px | 400 |

| Cấp bo góc | Bán kính |
|---|---|
| Khối việc | 4 px |
| Nút | 6 px |
| Form và hộp thoại | 12 px |

Dùng bước khoảng cách 4 px. Cách 4 px cho chữ đi cùng biểu tượng, 8–12 px giữa các mục liên quan, 16 px cho đệm form, 24–32 px giữa các nhóm hoặc vùng. Giữ vùng chạm tối thiểu 44 px cho nút và mục thao tác. Chế độ sáng/tối theo thiết bị.

Thử Be Vietnam Pro cho cả chữ và số. Kiểm tra dấu tiếng Việt ở cỡ 12 px và chiều cao dòng của số ngày lớn. Giữ thanh điều hướng, nút, form và thông báo trung tính. Dùng [bảng màu khối việc](#6-bảng-màu-khối-việc) và [bảng màu trạng thái giao diện](#7-màu-của-trạng-thái-giao-diện). Dùng **Mực chính** cho vòng focus. Viền ô nhập, nút có viền và ô tích dùng **Mực phụ**, đạt tương phản tối thiểu 3:1 với nền sát viền. Cặp thấp nhất trên nền lịch và mặt form là 5,99:1. Token **Đường kẻ** chỉ dùng để ngăn vùng.

## 3. Danh sách cấm

- Thẻ giống hệt nhau cho mọi nội dung hoặc dùng cùng một kiểu bóng mờ trên mọi thành phần.
- Nhãn viết toàn chữ HOA, dấu chấm giữa (`·`) để nối thông tin, mũi tên `→` đặt sau nút.
- Gradient trang trí, hiệu ứng trượt-mờ khi xuất hiện, hiệu ứng hover động trên mọi thẻ.
- Nền kem phối chữ serif và màu đất nung, hoặc nền đen phối một màu xanh chói.

## 4. Văn bản giao diện

- Viết câu ngắn và đặt tên nút bằng động từ chỉ rõ kết quả. Dùng “Lưu thay đổi” cho thao tác cập nhật. “Gửi” quá chung cho thao tác này.
- Giữ tên hành động nhất quán giữa nút, bước xác nhận và thông báo. Ví dụ, “Bỏ xếp lịch” đi cùng “Đã bỏ xếp lịch cho ‘Họp nhóm’”.
- Nêu lỗi và cách sửa. Ví dụ, “Giờ kết thúc phải sau giờ bắt đầu. Chọn giờ kết thúc muộn hơn.”
- Dùng trạng thái trống để mời thao tác. Ví dụ, “Thêm khoản chi đầu tiên cho ngày này.”

## 5. Quy trình bắt buộc từ giai đoạn 2

Áp dụng cho mọi màn hình mới hoặc được chỉnh thiết kế.

1. **Trước khi viết code.** Lập kế hoạch ngắn gồm token màu, cấp chữ và sơ đồ ASCII thể hiện bố cục. Tự soát xem màn hình có giống giao diện mặc định vì lặp thẻ, bóng mờ, nhãn hoặc hiệu ứng hay không. Chỉnh bản phác trước khi triển khai.
2. **Sau khi viết code.** Dùng Playwright chụp đủ sáu ảnh cho mỗi màn hình. Dùng điện thoại 390 × 844, tablet 768 × 1024 và desktop 1440 × 900, mỗi cỡ chụp ở cả sáng và tối. Khi chụp màn hình Lịch, ảnh ở 390 px và 768 px phải dùng lịch một ngày, ảnh ở 1440 px phải dùng lịch tuần theo [02 §2](02-design.md#2-bố-cục). Cỡ chữ số ngày vẫn theo bảng token ở mục 2. Tự nhận xét từng cỡ về bố cục, cỡ chữ, dấu tiếng Việt và độ rõ của hành động. Sửa lỗi phát hiện được rồi chụp lại các ảnh bị ảnh hưởng.
3. **Trước khi hoàn tất màn hình.** Dùng bàn phím để kiểm tra viền focus luôn nhìn thấy khi Tab qua các điều khiển. Giả lập `prefers-reduced-motion: reduce` và kiểm tra các hiệu ứng chuyển động được giảm hoặc tắt, trong khi phản hồi thao tác vẫn rõ. Đo tương phản ở cả hai chế độ, gồm chữ trên nền, focus, viền điều khiển và chữ trên khối việc. Dùng ngưỡng kiểm tra tối thiểu 4,5:1 cho chữ thường và 3:1 cho chữ lớn, viền điều khiển cần nhận biết và focus.

## 6. Bảng màu khối việc

Các bộ màu theo thứ tự **nền / chữ / viền**. Nền lưới dùng token **Nền lịch**. Cam hổ phách ngả vàng, cách xa sắc đỏ Chủ nhật. Sáu lựa chọn màu khối việc dùng Xám đá cho lựa chọn trung tính.

| Màu khối việc | Sáng | Tối |
|---|---|---|
| Xanh dương (`blue`) | `#E7F0FF` / `#153B71` / `#4A6EA6` | `#202F47` / `#D5E5FF` / `#86ABEF` |
| Xanh lá (`green`) | `#E7F4EA` / `#17472E` / `#487856` | `#22382B` / `#CCF1D6` / `#81C899` |
| Cam hổ phách (`orange`) | `#FFF2D5` / `#543400` / `#956000` | `#412F15` / `#FFE4A8` / `#F6BA62` |
| Tím (`purple`) | `#F1E9FA` / `#472B65` / `#795498` | `#362943` / `#ECDAFC` / `#C09AE2` |
| Xanh lơ (`cyan`) | `#E3F4F6` / `#13434D` / `#387480` | `#19363D` / `#C9EFF5` / `#73C4D3` |
| Xám đá (`slate`) | `#EBEDF0` / `#363B44` / `#626B77` | `#30343D` / `#E2E7EE` / `#A7AFBC` |
| Đã xong | `#F5F6F7` / `#51606C` / giữ viền màu đã chọn | `#1B2026` / `#AEB9C3` / giữ viền màu đã chọn |

Việc đã xong có ✓ và tên gạch ngang. Dùng trực tiếp màu nền và chữ của hàng **Đã xong**. Giữ viền màu đã chọn để nhận ra màu ban đầu. Với khối ngắn, dấu ✓ chỉ biểu thị trạng thái. Ô tích vẫn nằm trong chi tiết theo [02 §6](02-design.md#6-khối-việc).

### Tỷ lệ tương phản khối việc

Tính trên các cặp màu sRGB, làm tròn hai chữ số. Viền được kiểm tra với cả nền bên trong và nền bên ngoài khối. Ở trạng thái đã xong, nền khối bằng nền lưới nên tỷ lệ viền / nền khối đã xong chính là cột **Viền / lưới**. Cột **Viền / vùng thả** kiểm tra trường hợp nền lưới kế bên khối đổi sang màu vùng thả.

| Màu | Chế độ | Chữ / nền khối | Viền / nền khối | Viền / lưới | Chữ / nền đã xong | Viền / vùng thả |
|---|---|---|---|---|---|---|
| Xanh dương | Sáng | 9,66:1 | 4,50:1 | 4,77:1 | 5,99:1 | 4,43:1 |
| Xanh dương | Tối | 10,57:1 | 5,83:1 | 7,09:1 | 8,22:1 | 5,62:1 |
| Xanh lá | Sáng | 9,37:1 | 4,52:1 | 4,74:1 | 5,99:1 | 4,40:1 |
| Xanh lá | Tối | 10,26:1 | 6,39:1 | 8,32:1 | 8,22:1 | 6,59:1 |
| Cam hổ phách | Sáng | 10,12:1 | 4,79:1 | 4,91:1 | 5,99:1 | 4,56:1 |
| Cam hổ phách | Tối | 10,30:1 | 7,38:1 | 9,46:1 | 8,22:1 | 7,50:1 |
| Tím | Sáng | 9,87:1 | 5,03:1 | 5,49:1 | 5,99:1 | 5,10:1 |
| Tím | Tối | 10,29:1 | 5,76:1 | 6,99:1 | 8,22:1 | 5,55:1 |
| Xanh lơ | Sáng | 9,57:1 | 4,66:1 | 4,88:1 | 5,99:1 | 4,53:1 |
| Xanh lơ | Tối | 10,48:1 | 6,46:1 | 8,25:1 | 8,22:1 | 6,54:1 |
| Xám đá | Sáng | 9,60:1 | 4,60:1 | 4,99:1 | 5,99:1 | 4,64:1 |
| Xám đá | Tối | 10,03:1 | 5,64:1 | 7,42:1 | 8,22:1 | 5,88:1 |

Cặp thấp nhất trong bảng là **4,40:1**, giữa viền **Xanh lá** `#487856` và nền vùng thả sáng `#EBEEF1`. Trong các cặp chữ / nền của khối việc, thấp nhất là **5,99:1** ở trạng thái đã xong chế độ sáng. Riêng các khối chưa xong, thấp nhất là **9,37:1** ở Xanh lá sáng.

## 7. Màu của trạng thái giao diện

Màu **Đỏ Chủ nhật** ở mục 2 có hai token theo cỡ chữ và chỉ dùng cho số ngày Chủ nhật. Số này vẫn đỏ khi trùng với hôm nay hoặc ngày đang chọn. Thông báo lỗi bắt đầu bằng **“Lỗi:”**, dùng biểu tượng cảnh báo, dòng chính in đậm, viền **Mực phụ** dày 2 px và `role="alert"`. Thông báo lỗi giữ nguyên cho đến khi người dùng sửa lỗi hoặc chủ động đóng. Thông báo thành công dùng ✓ và chữ, với nút **Hoàn tác** có nền đặc tương phản, rồi tự tắt sau 5 giây.

| Trạng thái | Sáng | Tối | Dấu hiệu nhận biết |
|---|---|---|---|
| Hôm nay | Chữ và gạch chân `#1C252D` | Chữ và gạch chân `#F0F3F5` | Gạch chân số ngày. Chủ nhật giữ màu số đỏ |
| Ngày đang chọn | Nền `#E2E8ED`, chữ `#1C252D` | Nền `#353F49`, chữ `#F0F3F5` | Nền đặc sau ngày đang chọn. Số Chủ nhật giữ màu đỏ |
| Focus bàn phím | Vòng `#1C252D` | Vòng `#F0F3F5` | Viền ngoài dày 2 px, cách điều khiển 2 px |
| Vùng thả hợp lệ | Nền `#EBEEF1`, viền `#51606C` | Nền `#2A323A`, viền `#AEB9C3` | Viền nét đứt, chỉ hiện khi kéo vào vùng có thể thả |
| Thông báo thành công | Nền `#FFFFFF`, ✓ và chữ `#1C252D` | Nền `#232A31`, ✓ và chữ `#F0F3F5` | ✓ đi cùng câu xác nhận, tự tắt sau 5 giây |
| Nút Hoàn tác | Nền `#1C252D`, chữ `#FFFFFF` | Nền `#F0F3F5`, chữ `#232A31` | Nút nền đặc tương phản trong thông báo |
| Lỗi | Nền `#FFFFFF`, biểu tượng và chữ `#1C252D`, viền `#51606C` | Nền `#232A31`, biểu tượng và chữ `#F0F3F5`, viền `#AEB9C3` | Cảnh báo, “Lỗi:” in đậm, viền 2 px, `role="alert"`, không tự tắt |

Nếu hôm nay cũng là ngày đang chọn, giữ cả gạch chân và nền đặc. Dấu hiệu focus vẫn hiện khi các trạng thái này trùng nhau. Với nút nền đặc như **Hoàn tác**, khoảng cách 2 px giữa nút và vòng focus để lộ nền thông báo.

Ở trạng thái giao diện trên, số đỏ Chủ nhật nhỏ trên nền ngày chọn có tương phản **5,92:1** ở sáng và **5,30:1** ở tối. Số lớn tối dùng `#FF6B76` với tương phản **3,89:1** trên cùng nền. Viền vùng thả so với nền bên trong có tương phản **5,57:1** và **6,52:1**. Chữ nút **Hoàn tác** có tương phản **15,53:1** và **13,02:1**.

### Ca Playwright · Phân biệt lỗi và thành công

Chạy cùng một ca ở cả `colorScheme: 'light'` và `'dark'`. Gây lỗi lưu, kiểm tra thông báo có `role="alert"`, dòng đậm bắt đầu bằng “Lỗi:”, biểu tượng cảnh báo và viền 2 px đúng token **Mực phụ**. Dùng đồng hồ Playwright tiến 6 giây và kiểm tra lỗi vẫn hiện. Sửa dữ liệu và lưu thành công. Kiểm tra thông báo trung tính có ✓, câu xác nhận và nút **Hoàn tác** nền đặc, rồi kiểm tra thông báo tự ẩn sau 5 giây.

[Ca Playwright của bản xem thử](preview/palette.spec.cjs) chạy trên Chrome với `@playwright/test`, kiểm tra các bước trên và chụp sáu ảnh từ [palette.html](preview/palette.html).

## 8. Token đỏ theo cỡ chữ

Dùng sunday-small-text cho số nhỏ với tương phản tối thiểu 4,5:1. Dùng sunday-large-text cho số ngày bloc 56/72 px, đậm 700, với tương phản tối thiểu 3:1. Cả hai token cùng mang nghĩa Chủ nhật. Ở sáng, hai token dùng #A12835. Ở tối, số nhỏ dùng #FF9AA1 và số lớn dùng #FF6B76. [Bảng tỷ lệ](DECISIONS.md#bước-0f).

## 9. Phân cấp hành động

Nút Thêm việc, Lưu thay đổi và các hành động thường dùng nền Mặt form và viền Mực phụ. Nền đặc đảo ngược dành cho Hoàn tác trong thông báo. Mục điều hướng đang chọn có gạch chân và nền Ngày đang chọn, cùng aria-pressed, để nhận biết bằng hình thái.
