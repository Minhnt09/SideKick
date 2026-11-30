# SideKick — Thiết kế giao diện (Design)

Khớp với [01-y-tuong.md](01-y-tuong.md) và [03-ky-thuat.md](03-ky-thuat.md).

## 1. Nguyên tắc

| Nguyên tắc | Ý nghĩa |
|---|---|
| Lịch là trung tâm | Lịch chiếm phần lớn màn hình |
| Nhìn là hiểu | Kéo, nhấp, tích là làm được |
| Có đường thay thế cho kéo thả | Mọi thao tác kéo đều làm được bằng form (điện thoại, bàn phím, thẻ nhỏ) |
| Phản hồi tức thì | Mỗi thao tác có thông báo ngắn |
| Dễ sửa sai | Có Hoàn tác và chỉnh lại bất cứ lúc nào |

## 2. Bố cục

Bố cục theo chiều rộng vùng hiển thị của trình duyệt (CSS px). **Dưới 1024 px** dùng bố cục gọn với lịch một ngày. **Từ 1024 px trở lên** dùng bố cục rộng với lịch tuần.

Khi thay đổi kích thước cửa sổ hoặc xoay thiết bị làm giao diện chuyển qua mốc 1024 px theo một trong hai hướng, giữ nguyên tuần đang xem và ngày đang chọn. Form đang mở vẫn mở với đầy đủ dữ liệu đang nhập, kể cả thay đổi chưa lưu.

**Lịch tuần ở bố cục rộng**
```
┌────────────────────────────────────────────────────────────┐
│ SideKick  [Lịch] [Note]   ‹ 23/11–29/11 ›   [Hôm nay]  │
├──────────────────────────────────────────┬─────────────────┤
│ Tiến độ tuần đang xem: 3/8 xong          │                 │
│ T2  T3  T4  T5  T6  T7  CN               │ [Chi tiêu][Chưa xếp lịch]
│ ┌──┬──┬──┬──┬──┬──┬──┐  cuộn 00h–24h     │ Ngày chọn | Tháng MM/YYYY
│ │  │▣ │  │  │  │▣ │  │                    │ Danh sách khoản chi / việc
│ └──┴──┴──┴──┴──┴──┴──┘                    │ theo ngày                │
├──────────────────────────────────────────┴─────────────────┤
│ Thông báo + [Hoàn tác]                                      │
│ ( Nhập nhanh: Tạo lịch 7h sáng thứ 7 đi học… )      [Gửi]   │
└────────────────────────────────────────────────────────────┘
```

**Lịch một ngày ở bố cục gọn**
```
┌─────────────────────┐
│ SideKick  3/8 xong│
│ ‹ 23/11–29/11 › Hôm nay │
│ T2 T3 T4 T5 T6 [T7] CN │  ← thanh chọn ngày trong tuần
│ ┌─────────────────┐ │
│ │ 07:00 Đi học    │ │  ← cột một ngày, cuộn dọc
│ └─────────────────┘ │
│            [+ Nhập nhanh]
├─────────────────────┤
│ Lịch │ Chưa xếp │ Chi tiêu │ Note │  ← thanh tab cố định
└─────────────────────┘
```
Nút **Nhập nhanh** mở thanh nhập lệnh phía trên bàn phím. Thông báo hiện ngay trên thanh đó.

**Ngày đang chọn:** khi mở hoặc chuyển tuần, chọn hôm nay nếu hôm nay thuộc tuần đang xem, nếu không chọn thứ Hai của tuần đó. Trong lịch tuần, bấm tiêu đề cột để chọn ngày. Trong lịch một ngày, ngày được chọn là ngày hiện trên lưới. Nút **Hôm nay** đưa lịch về tuần hiện tại và chọn hôm nay.

Liên kết **Sao lưu** nằm ở cuối trang. Thanh chính không có mục Cài đặt hoặc biểu tượng bánh răng.

## 3. Màn hình

| Màn hình | Giai đoạn |
|---|---|
| Lịch một ngày dưới 1024 px, lịch tuần từ 1024 px trở lên | Bản đầu |
| Chưa xếp lịch | Bản đầu |
| Sổ chi tiêu (thêm, sửa, xóa, nhóm có sẵn) | Bản đầu |
| Note: danh sách, tìm kiếm và trình soạn thảo văn bản | Bản đầu |
| Sao lưu: xuất, khôi phục, giải thích dữ liệu lưu cục bộ | Bản đầu |
| Lịch tháng, chế độ 3 ngày, thống kê chi tiêu | Bản sau |

## 4. Thời gian hiển thị

- Lưới phủ trọn **00:00–24:00**, mặc định cuộn tới 06:00.
- Cùng một quy tắc cho form, kéo thả và nhập nhanh: giờ bắt đầu từ 00:00 đến trước 24:00, thời lượng tối thiểu 1 phút và giờ kết thúc có thể đến 24:00. Form và Nhập nhanh mặc định một giờ khi thiếu giờ kết thúc, rút ngắn đến 24:00 nếu cần. Thông báo sau lưu hiện giờ thực và nút Hoàn tác. “24h” là 24:00 và chỉ dùng làm giờ kết thúc, “12h trưa” là 12:00, còn “12h đêm” và “12h tối” thì hỏi lại.
- Việc qua nửa đêm: form chỉ gợi ý tạo thủ công hai Task riêng, một việc đến 24:00 và một việc bắt đầu từ 00:00 hôm sau. App không tự tách hoặc lưu hộ.
- Trong Nhập nhanh, giờ kết thúc thiếu buổi dùng buổi của giờ bắt đầu nếu cách đọc hợp lệ và kết thúc sau giờ bắt đầu. Ví dụ `3h chiều họp đến 5h` là 15:00–17:00. Nếu vẫn mơ hồ, app hỏi lại.
- Bước kéo 15 phút; mỗi giờ cao 48px.

## 5. Tạo, xem và sửa việc

| Thao tác | Kết quả |
|---|---|
| Nhấp ô trống | Mở **form nhỏ**, ngày giờ điền sẵn (mặc định 1 tiếng), con trỏ ở ô tên; **chỉ tạo khi bấm Lưu** |
| Bấm vào khối việc | Mở **chi tiết** với Sửa, Đổi lịch, **Bỏ xếp lịch**, Xóa, Tích xong |
| Sửa / Đổi lịch | Form có tên, ngày, giờ bắt đầu, giờ kết thúc, màu do người dùng chọn, mô tả |
| Kéo khối việc | Trong lịch tuần, kéo để đổi giờ hoặc ngày. Trong lịch một ngày, kéo để đổi giờ và dùng form để đổi ngày. Thả để lưu vị trí mới |
| Kéo mép dưới | Đổi độ dài |
| Xóa | Có Hoàn tác trong thông báo |

Giờ bắt đầu và giờ kết thúc dùng ô tự làm hoặc ô văn bản `HH:mm` có kiểm tra, hiển thị theo hệ 24 giờ. Quy định này loại trừ `<input type="time">` gốc vì giao diện có thể hiện AM/PM theo cài đặt thiết bị và ô gốc không nhận `24:00`. Giờ bắt đầu nhận `00:00` đến `23:59`. Giờ kết thúc nhận thêm `24:00` và phải sau giờ bắt đầu. Khi nhập sai, báo rõ khoảng giờ hợp lệ và giữ nội dung để sửa.

## 6. Khối việc

| Thành phần | Quy định |
|---|---|
| Nội dung | Tên và giờ |
| Chiều cao | Tối thiểu 20px để nhìn thấy việc rất ngắn. Giờ và thời lượng lưu vẫn theo thời gian thực |
| Ô tích ✓ | Chỉ hiện trên khối cao từ 44px (khoảng 55 phút trở lên) để đủ vùng chạm |
| Khối ngắn hơn 44px | Không có ô tích; chạm để mở chi tiết, tích xong trong đó |
| Đã xong | Chữ gạch ngang, ✓, nền và chữ trung tính. Giữ viền màu đã chọn |
| Đang kéo | Hơi trong suốt, nổi lên trên |

**Màu và tương phản.** Dùng sáu màu người dùng có thể chọn theo [bảng màu khối việc và tỷ lệ tương phản](05-design-direction.md#6-bảng-màu-khối-việc). Kiểm tra tương phản ở cả giao diện sáng và tối, gồm trạng thái đã xong.

## 7. Việc trùng giờ

Cụm trùng là chuỗi việc nối nhau qua các khoảng thời gian chồng lấn trong cùng một ngày. Hai việc chỉ chạm mốc kết thúc và bắt đầu không được tính là chồng lấn.

Lịch tuần hiện tối đa 3 cột việc trong cụm, lịch một ngày tối đa 2 cột. Nếu có việc bị ẩn, đặt nhãn **+N việc** ở góc cụm, với N là số việc bị ẩn. Nhãn không chiếm cột. Bấm nhãn để mở danh sách việc của ngày.

Ưu tiên việc bắt đầu sớm hơn. Nếu cùng giờ bắt đầu, ưu tiên việc kết thúc muộn hơn, rồi dùng ID để giữ thứ tự ổn định. Tái sử dụng cột khi việc trước trong cột đã kết thúc.

**Danh sách việc của ngày:** trong lịch một ngày, đặt ngay dưới lưới giờ. Trong lịch tuần, chọn ngày ở tiêu đề và dùng nút **Xem danh sách việc** tại tiêu đề đó. Hàng cao tối thiểu 44px, hiển thị tên, giờ và trạng thái. Bấm hàng để mở chi tiết.

## 8. Chưa xếp lịch

- Danh sách trong tab bên phải ở bố cục rộng hoặc tab riêng ở bố cục gọn.
- Mỗi dòng có ô tích, tên việc và nút **Xếp lịch** để mở form chọn ngày giờ. Bấm vào dòng để mở chi tiết có **Sửa** (gồm sửa tên) và **Xóa**. Ô tích và nút Xếp lịch có hành động riêng.
- Có ô thêm nhanh ở đầu danh sách.
- Việc đã xếp xuất hiện trên lịch. Từ chi tiết trên lịch, chọn **Bỏ xếp lịch** để đưa việc về danh sách và bỏ ngày, giờ bắt đầu, giờ kết thúc. Tên và trạng thái được giữ nguyên.
- Việc chưa có lịch khi tích xong chuyển vào nhóm **Đã xong** ở cuối danh sách, mặc định thu gọn. Mở nhóm và bỏ tích để đưa việc về nhóm đang làm. Việc đã xong được bỏ xếp lịch cũng vào nhóm này.

## 9. Sổ chi tiêu

- Hai tổng: **Ngày đang chọn** và **Tháng MM/YYYY** (tháng của ngày đang chọn). Khi xem tuần trước, hai tổng đi theo đó, không cố định theo hôm nay.
- Nút **+ Thêm khoản chi** nằm cạnh tổng ngày và mở form tạo. Form điền sẵn ngày đang chọn và nhóm **Khác**. Người dùng có thể đổi nhóm ngay trong form. Trong form sửa có nút **Xóa**.
- Mỗi khoản: nội dung, số tiền VND, nhóm (7 nhóm có sẵn); bấm vào để **sửa** nội dung, ngày, số tiền, nhóm.
- Tab Chi tiêu ở bố cục rộng hiện đủ 7 ô ngày của tuần đang xem, kể cả ngày chưa có khoản chi, để luôn có đích thả.
- Ở bố cục rộng, kéo khoản chi sang ô ngày khác để đổi ngày. Ở bố cục gọn, đổi ngày trong form sửa.
- Nhóm: Ăn uống, Đi lại, Mua sắm, Hóa đơn, Giải trí, Sức khỏe, Khác. Bảng tổng theo nhóm của tháng chứa ngày đang chọn nằm trong tab Chi tiêu, dưới 7 ô ngày ở bố cục rộng và dưới danh sách ngày ở bố cục gọn. Khoản nhập nhanh được gợi ý nhóm theo từ khóa, người dùng có thể sửa sau.

## 10. Nhập nhanh và thông báo

Sau mỗi lần ghi thành công cho việc, khoản chi hoặc Note, hiện thông báo trung tính với **✓ và câu xác nhận**. Dùng nút **Hoàn tác** nền đặc tương phản, gắn đúng với thay đổi vừa báo. Thông báo tự tắt sau 5 giây. Áp dụng cho form, kéo thả, tích xong và Nhập nhanh. Thông báo lỗi bắt đầu bằng **“Lỗi:”**, có biểu tượng cảnh báo, dòng chính in đậm, viền Mực phụ 2 px và `role="alert"`. Lỗi không tự tắt. [Màu thông báo và lỗi](05-design-direction.md#7-màu-của-trạng-thái-giao-diện).

| Tình huống | Giao diện |
|---|---|
| Câu theo mẫu | Lưu ngay và hiện thông báo thành công với **✓**, câu xác nhận và nút **Hoàn tác** nổi bật |
| Nhiều khoản trong một câu | Chỉ lưu khi hiểu đủ các khoản. Sau khi lưu, có một thông báo và một lần Hoàn tác cho cả nhóm |
| Câu có cả giờ lẫn tiền | Hỏi người dùng bằng hai nút **Thêm việc** và **Ghi chi tiêu**. Chỉ xử lý theo ý định đã chọn và chỉ lưu khi đủ dữ liệu |
| Thiếu dữ liệu hoặc cần làm rõ ngày giờ | Nêu phần cần sửa, giữ nguyên cả câu trong ô nhập để người dùng sửa và gửi lại. Nếu nói về tuần khác, hướng dẫn nhập ngày cụ thể. Chưa ghi dữ liệu |
| Không hiểu | Hiện thông báo lỗi theo quy tắc trên và 2–3 câu gợi ý bấm một lần để điền |
| Trùng tên khi tích xong | Hiện danh sách việc để chọn, kèm ngày giờ hoặc nhãn **Chưa xếp lịch** |
| Sau này có LLM | Hiện **bản xem trước** kết quả suy diễn, bấm Áp dụng mới lưu |

## 11. Trang Note

- **Điều hướng:** bố cục rộng mở Note từ nút trên thanh chính cạnh Lịch. Bố cục gọn mở từ tab Note. Khi quay lại Lịch, giữ ngày và tuần đang xem.
- **Bố cục rộng:** danh sách ghi chú và ô tìm kiếm bên trái, trình soạn thảo bên phải. **Bố cục gọn:** mở danh sách trước, bấm một ghi chú để mở trình soạn thảo toàn màn hình.
- **Danh sách:** nút **+ Ghi chú**, tìm theo tiêu đề hoặc nội dung, không phân biệt hoa/thường và có thể gõ không dấu (“hop nhom” tìm được “họp nhóm”). Mục sửa gần nhất ở đầu. Mỗi mục có tiêu đề, đoạn xem trước và thời gian cập nhật.
- **Soạn thảo:** tiêu đề bắt buộc (tối đa 120 ký tự), nội dung văn bản thuần nhiều dòng (tối đa 50.000 ký tự), nút **Lưu**. Checklist là các dòng tự gõ, chưa có định dạng hoặc ô tích tương tác. Khi rời trình soạn thảo trong app mà có thay đổi, cho chọn **Lưu**, **Bỏ thay đổi** hoặc **Tiếp tục sửa**. Nếu lưu lỗi, giữ bản đang nhập để thử lại.
- **Xóa:** đặt trong menu của ghi chú. Xóa xong quay về danh sách.
- **Hoàn tác:** hiện sau khi tạo, sửa hoặc xóa ghi chú thành công.
- **Trạng thái trống:** “Chưa có ghi chú” kèm nút tạo. Khi tìm không thấy, hiện “Không tìm thấy ghi chú” và cho xóa từ khóa.
- Ẩn cả nút lẫn thanh Nhập nhanh khi vào Note. Tạo ghi chú bằng nút **+ Ghi chú**.

## 12. Màu và chữ

Dùng bảng token trong [định hướng thiết kế](05-design-direction.md#2-token-giao-diện). Số ngày đang chọn là điểm nhấn kiểu lịch bloc Việt Nam. Màu đỏ dành riêng cho số Chủ nhật.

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

Dùng bước khoảng cách 4 px. Cách 4 px cho chữ đi cùng biểu tượng, 8–12 px giữa các mục liên quan, 16 px cho đệm form, 24–32 px giữa các nhóm hoặc vùng. Giữ vùng chạm tối thiểu 44 px cho nút và mục thao tác. Chỉ có hai lựa chọn Sáng và Tối bằng nút chữ cạnh Hôm nay. Lần đầu chọn theo thiết bị, sau đó lưu lựa chọn và không tự đổi theo thiết bị.

Thử Be Vietnam Pro cho cả chữ và số. Kiểm tra dấu tiếng Việt ở cỡ 12 px và chiều cao dòng của số ngày lớn. Giữ thanh điều hướng, nút, form và thông báo trung tính. Dùng [bảng màu khối việc](05-design-direction.md#6-bảng-màu-khối-việc) và [bảng màu trạng thái](05-design-direction.md#7-màu-của-trạng-thái-giao-diện) cho hôm nay, ngày đang chọn, focus và vùng thả. Dùng **Mực chính** cho vòng focus. Dùng **Mực phụ** cho viền ô nhập, nút có viền và ô tích, với tương phản ít nhất 3:1. Token **Đường kẻ** chỉ dùng để ngăn vùng.

## 13. Trạng thái đặc biệt

| Tình huống | Giao diện |
|---|---|
| Tuần/ngày chưa có việc | "Nhấp vào ô trống hoặc dùng Nhập nhanh để thêm việc" |
| Chưa có chi tiêu | "Chưa có khoản chi" |
| Lưu lỗi | Hiện `role="alert"` với biểu tượng cảnh báo, dòng đậm bắt đầu bằng “Lỗi:” và viền Mực phụ 2 px. Nêu lỗi và cách sửa, **giữ nguyên nội dung form** để thử lại. Thông báo không tự tắt |
| Lưu thành công | Hiện ✓, câu xác nhận và nút **Hoàn tác** nổi bật. Thông báo tự tắt sau 5 giây |
| Tuần đang xem có ít nhất một việc đã xếp lịch và tất cả đều xong | "Đã xong mọi việc trong tuần này" |

## 14. Dễ tiếp cận

- Tương phản đạt mức dễ đọc ở cả hai giao diện.
- Trạng thái xong luôn có ✓ và gạch ngang, không chỉ dựa vào màu.
- Dùng được bằng bàn phím: Tab, Enter, mở form để đổi giờ thay cho kéo.
- Nút và mục thao tác dùng vùng chạm tối thiểu 44px. Với khối lịch ngắn, bổ sung danh sách việc của ngày với hàng đủ cao để mở chi tiết. Người dùng chọn Sáng hoặc Tối; lần đầu lấy màu theo thiết bị. Nút chọn có tên truy cập, vùng chạm tối thiểu 44px, dùng được bằng bàn phím và trạng thái được đánh dấu bằng hình thái.

## 15. Giọng văn

Ngắn, thân thiện. Ví dụ: "Đã tạo "Đi học" thứ Bảy 28/11, 07:00–10:00" thay cho "Sự kiện đã được tạo thành công"; "Chưa hiểu ý bạn, thử như ví dụ nhé" thay cho "Lỗi phân tích".

## 16. Luồng chính

1. **Thêm bằng nhập nhanh:** gõ câu → lưu ngay (hoặc hỏi lại) → thông báo + Hoàn tác.
2. **Thêm bằng tay:** nhấp ô trống → form → Lưu → kéo chỉnh nếu cần.
3. **Việc chưa có giờ:** thêm vào Chưa xếp lịch → sửa tên nếu cần → Xếp lịch → có thể Bỏ xếp lịch. Việc đã xong nằm trong nhóm Đã xong.
4. **Hoàn thành:** tích (hoặc trong chi tiết) → gạch ngang → cập nhật tiến độ nếu việc đã được xếp lịch trong tuần đang xem.
5. **Ghi chi tiêu:** nhập → sửa nếu nhầm ngày hoặc số tiền.
6. **Ghi chú:** Note → + Ghi chú → nhập tiêu đề và nội dung → Lưu → tìm lại theo từ khóa.
7. **Sao lưu:** xuất JSON từ mục Sao lưu ở cuối trang. Khi khôi phục, xem bốn số (việc có lịch, việc chưa xếp lịch, khoản chi, ghi chú) và xác nhận thay thế. App khởi tạo tải bản sao dữ liệu hiện tại rồi kiểm tra dữ liệu vẫn khớp trước khi thay thế. Nếu không khởi tạo được tải xuống, app dừng và báo lỗi. Nếu dữ liệu đã đổi, app hủy khôi phục và báo thử lại.
