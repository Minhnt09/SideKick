# SideKick — Ý tưởng (bản chốt MVP)

> Một cuốn lịch cá nhân kéo thả trực quan, kèm sổ chi tiêu, trang Note và một ô nhập nhanh để thêm việc hay ghi chi tiêu bằng một câu tiếng Việt.

## 1. Ý tưởng là gì?

SideKick giống một cuốn lịch giấy treo tường nhưng thông minh hơn. Bạn thấy cả tuần của mình trải ra: việc nào ở ngày nào, giờ nào. Muốn dời buổi họp sang chiều, bạn kéo nó sang chỗ mới. Muốn buổi học dài thêm, bạn kéo mép dưới xuống.

Bên cạnh là sổ chi tiêu: mỗi ngày một ô để ghi hôm nay tiêu gì, bao nhiêu. Ghi nhầm ngày thì kéo khoản đó sang đúng ngày.

**Trọng tâm là theo dõi và lên kế hoạch công việc.** Chi tiêu là phần đi kèm, ô nhập nhanh chỉ là lối tắt.

## 2. Các phần của app

**Lịch kế hoạch (chính).** Xem theo ngày khi cửa sổ dưới 1024 px và theo tuần từ 1024 px trở lên. Thêm, sửa, đổi giờ, xóa. Việc xong thì tích ✓ và chữ gạch ngang. Luôn thấy tiến độ của các việc đã xếp lịch trong tuần đang xem ("Đã xong 3/8 việc").

**Chưa xếp lịch.** Không phải việc nào cũng có giờ ngay, ví dụ "gửi báo giá trong tuần này". Danh sách này giữ những việc đó, mỗi việc có tên, trạng thái và nút **Xếp lịch** để chọn ngày giờ. Mở chi tiết để sửa hoặc xóa. Có thể bỏ xếp lịch để đưa việc về danh sách, giữ nguyên tên và trạng thái. Các việc đã hoàn thành nằm trong nhóm **Đã xong**, mặc định thu gọn. (Kéo từ danh sách vào lịch để bản sau.)

**Sổ chi tiêu.** Ghi khoản đã chi bằng VND. Mỗi khoản có nội dung, ngày, số tiền (sửa được cả ba) và một trong các nhóm có sẵn: Ăn uống, Đi lại, Mua sắm, Hóa đơn, Giải trí, Sức khỏe, Khác. Có tổng theo ngày và theo tháng, để cuối tháng biết tiền đi đâu.

**Note (Ghi chú).** Một trang riêng để lưu nội dung cần xem lại, ví dụ checklist học dịch vụ mới: cách hoạt động, cách cấu hình, màn hình View và cách đọc Bill Details. Mỗi ghi chú có tiêu đề tối đa 120 ký tự và nội dung văn bản thuần nhiều dòng tối đa 50.000 ký tự. Checklist là các dòng tự gõ, chưa có định dạng hoặc ô tích tương tác. Tạo ghi chú từ trang Note. Nhập nhanh chỉ dùng cho việc và chi tiêu. Có thể tạo, sửa, tìm theo tiêu đề hoặc nội dung và xóa kèm Hoàn tác.

**Nhập nhanh.** Gõ một câu, app tự làm phần thao tác. Câu rõ ràng thì lưu ngay và có Hoàn tác; câu mơ hồ thì app hỏi lại trước khi lưu.

## 3. Những mẫu câu bản đầu hiểu

| Loại | Mẫu câu | Kết quả |
|---|---|---|
| Việc có giờ | "Tạo 1 lịch cho tôi vào sáng 7h thứ 7 đi học đến 10h" | Việc xuất hiện thứ Bảy, 07:00–10:00 |
| Việc có giờ | "2h chiều mai họp nhóm" | Ngày mai 14:00–15:00 (mặc định 1 tiếng) |
| Việc chưa có giờ | "Thêm việc gửi báo giá" | Vào danh sách Chưa xếp lịch |
| Chi tiêu | "Hôm nay ăn cơm 40k, uống nước 50k" | Hai khoản chi nhóm Ăn uống, lưu cùng một lần |
| Tích xong | "Đánh dấu xong họp nhóm" | Việc được tích ✓ (nếu trùng tên, app cho chọn) |

App hỏi lại khi câu mơ hồ, ví dụ vừa có giờ vừa có tiền ("7h ăn sáng hết 40k") hoặc khi cách nói về ngày có nhiều cách hiểu. Nếu chỉ ghi "thứ 7", app chọn thứ Bảy sắp tới, tính cả hôm nay. Nếu hôm nay là thứ Bảy, giờ đã qua vẫn lưu hôm nay. Thông báo hiện ngày cụ thể và có Hoàn tác. Hiểu câu tự do bằng LLM là bản sau.

Ví dụ viết số tiền trước nội dung: “tiêu 40k ăn cơm, 50k uống nước”. Nếu một khoản thiếu số tiền, app hỏi lại và giữ cả câu chưa lưu.

## 4. Một ngày dùng app

- **Sáng:** mở app, thấy hôm nay có gì và tuần này đã xong bao nhiêu.
- **Giữa ngày:** nhớ ra việc, gõ một câu hoặc nhấp ô trống để thêm.
- **Việc chưa biết giờ:** ghi vào Chưa xếp lịch, khi nào rõ thì bấm Xếp lịch.
- **Xong việc:** bấm tích, chữ gạch ngang, tiến độ tăng.
- **Sau buổi học hoặc họp:** mở Note để ghi lại nội dung và tìm lại khi cần.
- **Tối:** ghi mấy khoản đã tiêu; ghi nhầm ngày thì sửa hoặc kéo sang ngày đúng.

## 5. Dành cho ai?

Sinh viên, người đi làm, và ai có nhiều việc rải rác trong tuần, hay quên mình đã tiêu gì. Cần một nơi đơn giản, không cần công cụ quản lý dự án phức tạp.

## 6. Phạm vi

| Bản đầu | Bản sau |
|---|---|
| Lịch ngày dưới 1024 px và lịch tuần từ 1024 px trở lên; thêm, sửa, đổi giờ, tích xong, tiến độ tuần | Lịch tháng, chế độ 3 ngày, việc lặp, nhắc việc |
| Chưa xếp lịch: sửa, xóa, xếp hoặc bỏ xếp lịch, nhóm Đã xong | Kéo việc từ danh sách vào lịch, bộ lọc nâng cao |
| Thêm, sửa, xóa khoản chi; 7 nhóm có sẵn; tổng ngày và tháng | Biểu đồ, ngân sách, thu nhập, nhóm tùy chỉnh |
| Nhập nhanh theo mẫu câu, hỏi lại khi mơ hồ, Hoàn tác | LLM, hỏi đáp thống kê |
| Trang Note riêng: tạo, sửa, tìm, xóa và hoàn tác | Ghim, thẻ, ảnh đính kèm, liên kết ghi chú với việc |
| Sao lưu và khôi phục bằng file JSON, tải bản sao dữ liệu hiện tại trước khi thay thế; PWA cài vào màn hình chính, chạy offline phần vỏ app | Đồng bộ nhiều thiết bị (xem mục 8) |

## 7. Tiêu chí hoàn thành bản đầu

Bản đầu đạt khi làm được bốn tình huống dùng thật:

1. Có một việc chưa biết giờ, ghi vào Chưa xếp lịch, sửa tên, xếp rồi bỏ xếp lịch, đánh dấu xong và tìm lại trong nhóm Đã xong.
2. Ghi nhầm ngày một khoản chi, sửa lại cho đúng.
3. Tạo một Note, tải lại trang, tìm bằng một cụm từ trong nội dung, sửa rồi xóa và hoàn tác được.
4. Xuất bản sao lưu rồi khôi phục trên môi trường thử nghiệm trống. Kiểm tra đủ việc có lịch, việc chưa xếp lịch, chi tiêu và Note.

## 8. Dùng thật hay làm portfolio, và chuyện đồng bộ

Dữ liệu bản đầu **lưu trong trình duyệt của từng thiết bị**, không tự sang máy khác. App có dòng giải thích rõ điều này và nút sao lưu để không mất dữ liệu.

| Cách bạn dùng | Quyết định |
|---|---|
| Chủ yếu một thiết bị, hoặc làm cho portfolio | Giữ nguyên, dời đồng bộ |
| Lên lịch trên máy tính, ghi chi tiêu trên điện thoại | Đồng bộ là yêu cầu thật, đưa lên **trước** việc thêm LLM |

## 9. Nguyên tắc

1. Kéo thả và đọc ghi trực quan là chính; nhập nhanh chỉ là lối tắt.
2. Mọi thứ nhập nhanh làm đều xem và sửa được bằng tay.
3. Câu rõ thì lưu ngay có Hoàn tác, câu mơ hồ thì hỏi lại.
4. Làm đơn giản trước, thêm tính năng sau.
