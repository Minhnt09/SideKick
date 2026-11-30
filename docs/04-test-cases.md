# SideKick — Ca kiểm thử Nhập nhanh

Dùng đồng hồ giả lập 16:00 ngày 27/11/2026 theo giờ thiết bị, trừ ca có đồng hồ khác. Ngày dạng số thiếu năm dùng năm hiện tại. Việc có giờ và khoản chi dùng hôm nay nếu câu thiếu ngày. Việc chưa xếp lịch thiếu cả ngày, giờ bắt đầu và giờ kết thúc. Khi hỏi lại hoặc báo lỗi, kiểm tra cơ sở dữ liệu chưa đổi. Với lệnh rõ, kiểm tra thông báo có ngày cụ thể nếu bản ghi có ngày và có nút Hoàn tác. Lệnh gồm nhiều khoản phải lưu và hoàn tác cả nhóm.

56 ca dưới đây là ca nghiệm thu cho bộ phân tích ở giai đoạn 4.

- Giờ nhận dạng `7h30`, `7:30`, `7h rưỡi` và kiểm tra phút 00–59.
- Ngày nhận `mốt` (hôm nay cộng hai ngày), `CN` (Chủ nhật sắp tới, tính cả hôm nay), `28/11` và ngày có năm dạng ngày/tháng/năm.
- Với số tiền, nhận các nhóm nghìn đúng dạng như `1.500.000` trước khi xét dấu thập phân. `25.5k` và `25,5k` đều là 25.500đ.

| # | Câu nhập | Kết quả mong đợi |
|---|---|---|
| 1 | Tạo 1 lịch cho tôi vào sáng 7h thứ 7 đi học đến 10h | đi học, 28/11, 07:00–10:00 |
| 2 | Tạo lịch 7h sáng thứ 7 đi học đến 10h | đi học, 28/11, 07:00–10:00 |
| 3 | Thêm việc họp nhóm 3h chiều | họp nhóm, hôm nay, 15:00–16:00 |
| 4 | 7h30 mai đi học | 28/11, 07:30–08:30 |
| 5 | 7:30 mai đi học | 28/11, 07:30–08:30 |
| 6 | 7h rưỡi mai đi học | 28/11, 07:30–08:30 |
| 7 | 7h mốt đi học | 29/11, 07:00–08:00 |
| 8 | 7h CN đi học | 29/11, 07:00–08:00 |
| 9 | 7h 28/11 đi học | 28/11, 07:00–08:00 |
| 10 | 7h 29/2/2026 đi học | Báo ngày không hợp lệ |
| 11 | 7h 31/11 đi học | Báo ngày không hợp lệ |
| 12 | 7h thứ 6 đi học | 27/11, 07:00–08:00 dù đã qua giờ |
| 13 | 7h hôm nay đi học | 27/11, 07:00–08:00 |
| 14 | 7h hôm qua đi học | 26/11, 07:00–08:00 |
| 15 | 7h thứ 7 đi học | Nếu đồng hồ là thứ Bảy 28/11 lúc 16:00, vẫn lưu 28/11 07:00–08:00 |
| 16 | 12h trưa đi ăn | 12:00–13:00 |
| 17 | 1h trưa họp | 13:00–14:00 |
| 18 | 10h trưa họp | 10:00–11:00 |
| 19 | 3h chiều họp | 15:00–16:00 |
| 20 | 9h tối họp | 21:00–22:00 |
| 21 | 11h đêm học | 23:00–24:00 |
| 22 | 2h đêm học | 02:00–03:00 |
| 23 | 12h tối học | Hỏi lại giờ và ngày |
| 24 | 12h đêm học | Hỏi lại giờ và ngày |
| 25 | 23h30 học | 23:30–24:00 |
| 26 | 23h học đến 24h | 23:00–24:00 |
| 27 | 24h học | Báo giờ bắt đầu không hợp lệ |
| 28 | 23h học đến 1h ngày mai | Báo việc qua nửa đêm và gợi ý tạo thủ công hai việc |
| 29 | 7h60 học | Báo phút không hợp lệ |
| 30 | Thêm việc gửi báo giá | Một việc chưa xếp lịch |
| 31 | Đánh dấu xong gửi báo giá | Tích xong nếu có đúng một việc trùng tên |
| 32 | Đánh dấu xong họp nhóm | Nếu có hai việc trùng tên, mở danh sách chọn |
| 33 | Đánh dấu xong việc không tồn tại | Báo không tìm thấy |
| 34 | tiêu 40k ăn cơm, 50k uống nước | Hai khoản Ăn uống, 40.000đ và 50.000đ |
| 35 | hôm nay ăn cơm 40k, uống nước 50k | Hai khoản Ăn uống, 40.000đ và 50.000đ |
| 36 | ăn cơm 40k, uống nước | Báo thiếu số tiền khoản hai, giữ nguyên câu trong ô nhập và chưa lưu khoản nào. Sửa thành `ăn cơm 40k, uống nước 50k` rồi gửi lại, kiểm tra lưu cả hai và một lần Hoàn tác đảo cả nhóm |
| 37 | mua 2 bút 20k | Một khoản 20.000đ, giữ số lượng 2 |
| 38 | ăn cơm 40000 | Một khoản Ăn uống, 40.000đ |
| 39 | ăn cơm 40 | Hỏi đơn vị hoặc số tiền đầy đủ, giữ nguyên câu và chưa lưu |
| 40 | cà phê 25,5k | Một khoản Ăn uống, 25.500đ |
| 41 | cà phê 25.5k | Một khoản Ăn uống, 25.500đ |
| 42 | tiền điện 1.500.000 | Một khoản Hóa đơn, 1.500.000đ |
| 43 | 1.500.000đ tiền điện | Một khoản Hóa đơn, 1.500.000đ |
| 44 | xăng 70k và ăn cơm 40k | Đi lại 70.000đ, Ăn uống 40.000đ |
| 45 | tiền điện 999.999.999đ | Lưu đúng mức tối đa |
| 46 | tiền điện 1.000.000.000đ | Báo vượt giới hạn |
| 47 | cà phê 0đ | Báo số tiền phải lớn hơn 0 |
| 48 | 7h ăn sáng hết 40k | Hiện hai nút **Thêm việc** và **Ghi chi tiêu**. Kiểm tra chưa ghi trước khi chọn. Chạy riêng hai nhánh từ trạng thái ban đầu. Chọn **Thêm việc** tạo một việc “ăn sáng” hôm nay 07:00–08:00. Chọn **Ghi chi tiêu** tạo một khoản “ăn sáng” hôm nay, 40.000đ, nhóm Ăn uống. Mỗi nhánh chỉ tạo bản ghi theo ý định đã chọn và có Hoàn tác |
| 49 | 7h thứ Ba tuần sau đi học | Yêu cầu nhập ngày cụ thể, giữ nguyên câu và chưa lưu. Sửa thành `7h 1/12 đi học` rồi gửi lại, tạo việc ngày 01/12/2026, 07:00–08:00 |
| 50 | 3h chiều họp đến 5h | Tạo việc “họp” hôm nay, 15:00–17:00 |
| 51 | 3h chiều họp đến 2h | Hỏi lại giờ kết thúc, giữ nguyên câu và chưa lưu |
| 52 | 3h chiều họp đến 17h | Tạo việc “họp” hôm nay, 15:00–17:00 |
| 53 | Đánh dấu xong DOC BAO CAO | Nếu có “Đọc báo cáo” và “Đọc báo cáo tháng”, chỉ tích xong việc “Đọc báo cáo” |
| 54 | cà phê 25,5đ | Yêu cầu sửa số tiền, giữ nguyên câu và chưa lưu vì số tiền có phần lẻ dưới 1 đồng |
| 55 | sáng 11h họp đến 1h | Hỏi lại giờ kết thúc, giữ nguyên câu và chưa lưu. Giờ kết thúc suy theo buổi sáng là 01:00, không sau 11:00. Không tự suy ra 13:00 |
| 56 | sáng 11h họp đến 12h | Tạo việc “họp” hôm nay, 11:00–12:00 |
