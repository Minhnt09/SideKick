# Hộp thư ngân hàng và dữ liệu trên máy

## Phạm vi bản này

Mọi giao dịch mới từ Phím tắt vào Hộp thư trước. Smart, Auto và biên lai không tự ghi sổ. Lịch sử tự ghi cũ vẫn có thể xem và hoàn tác theo điều kiện cũ. Khi mở thông báo, ứng dụng lấy danh sách bằng phiên hiện tại rồi mới mở đúng mục chờ duyệt. Nếu mục đó đã được xử lý hoặc tài khoản khác đang mở, ứng dụng không tự tạo hoặc lưu giao dịch.

Tài khoản công khai được cấu hình với `deviceWorkspace` cho phép dùng lịch, ghi chú, thu chi, quét ảnh và sao lưu trong trình duyệt. Người dùng chung trình duyệt có thể xem dữ liệu thiết bị. Đăng xuất đưa về vùng này, tách biệt với cơ sở dữ liệu từng tài khoản và cấu hình cục bộ cũ. Không xóa dữ liệu trang để xử lý lỗi đăng nhập.

Sau khi đăng nhập, chọn **Sao lưu → Xem trước dữ liệu trên thiết bị**. Kiểm tra đúng tài khoản, số bản ghi mới, bản trùng và các lựa chọn xung đột trước khi xác nhận nhập. Bản trên thiết bị vẫn còn. Xuất JSON riêng nếu cần sao lưu cả hai vùng. Hộp thư và khóa Phím tắt nằm ngoài bản JSON.

## Cài Auto mới sau khi phát hành

1. Cài SideKick từ Safari lên màn hình chính, đăng nhập một lần. Mở **Chi tiêu → Hộp thư** và bật thông báo. Thử gửi thông báo trước khi ghép nối.
2. Nếu màn hình tải còn ghi v0.4.1, đó là bản cũ. Chỉ làm các bước sau với bản **Review** đã ký. Giữ bản cũ để dự phòng, tắt tự động hóa trùng ngân hàng.
3. Cài mẫu sạch tên SideKick Auto. Trong Phím tắt, tạo một tự động hóa Thông báo cho các ứng dụng ngân hàng đã chọn. Thêm Text gồm ba dòng như bên dưới. Thay phần trong ngoặc bằng biến của Notification. Chuyển kết quả Text cho Run Shortcut → SideKick Auto. Chọn chạy ngay nếu thiết bị cho phép.
4. Dùng mã ghép nối từ đúng tài khoản. Sau khi kết nối, chạy tay và nhập `TEST` để kiểm tra khóa. Bước này chưa xác nhận tự động hóa thực sự chạy.
5. Đợi một giao dịch bình thường. Đối chiếu tên ngân hàng, chiều, số tiền và thời gian. Kiểm tra một lần mở máy và một lần khóa máy. Chạm thông báo, thử Để sau, rồi duyệt khi đã đối chiếu. Không cần chuyển tiền chỉ để thử.

```text
App: [App]
Title: [Title]
Body: [Body]
```

Mẫu nhận cả định dạng hai dòng trước đây khi không có tiêu đề. Định dạng bị ẩn hoặc không đủ chắc chắn có thể bị bỏ qua. Không gửi OTP, ảnh hoặc thông báo thật khi báo lỗi. Mẫu lọc trên iPhone, chỉ gửi khóa, tên ứng dụng, biến động có dấu, thời gian, mã sự kiện ngẫu nhiên và nhãn thuộc danh sách hỗ trợ. Storage có thể đồng bộ theo iCloud. Không chia sẻ bản đã ghép nối.

Nếu mất mạng, mẫu lưu mục đã phân tích trước khi gọi API. Có thể chạy tay `RETRY` hoặc chờ lần chạy có giao dịch tiếp theo. Dùng cùng khóa và gửi lại trước khi ghép nối lại. Chỉ nhận giao dịch trong 7 ngày và tối đa 60 mục mới mỗi giờ. Nếu quá hạn, đối chiếu và nhập tay. Khi đồng hồ ngoài múi giờ +07, mẫu dừng trước khi xếp hàng. Storage của Shortcuts không có khóa giao dịch được kiểm chứng khi hai tự động hóa cùng chạy. Cần kiểm tra thực tế trên iPhone, nhất là thông báo đồng thời và khi khóa máy.

Cùng event_id được xác nhận lại nếu ngân hàng, số tiền và thời gian trùng. Hai sự kiện mới cùng số tiền và mốc thời gian vẫn được giữ để người dùng đối chiếu. Phím tắt cũ thiếu mã sự kiện vẫn dùng quy tắc cũ. Không chạy nhiều nguồn cho cùng một ngân hàng.

## Kiểm thử và phát hành

- Chạy `scripts/verify-inbox.sh` trên máy có Docker. Script tạo PostgreSQL riêng không có mạng, mô phỏng phiên Auth, áp dụng các migration, thử nâng cấp, xác nhận đồng thời và dọn container. Không trỏ script vào database đang sử dụng.
- Chạy `npm run test:core`, `npm test -- --watch=false`, `npm run test:staging-tools`, `npm run lint`, `npm run build` và `npx playwright test inbox-review.spec.ts capture.spec.ts backup.spec.ts`. Các bài inbox-review giả lập HTTP để không gọi máy chủ thật. Kiểm tra Edge Function bằng `deno test --allow-env supabase/functions/bank-push/handler_test.ts` với Web Push giả lập.
- Trước khi phát hành, đối chiếu phiên bản đang chạy, bản sao lưu và khả năng khôi phục. Kiểm tra lịch sử migration trên staging. Dùng các migration còn thiếu theo thứ tự, không chạy lại các file đã áp dụng. Nếu đang ở 014, áp dụng 015–017 trong cùng đợt bảo trì, tránh mở nhận Smart giữa các bước. Tắt tác vụ tự ghi cũ trước khi mở lại tiếp nhận. Kiểm tra quyền cron, Vault, pg_net và tên miền đích trong 017. Không dùng khóa hook production cho staging.
- Phát hành Edge Function bank-push cùng thay đổi database, rồi PWA. Theo dõi một luồng với hai thiết bị, mất kết nối, đăng xuất, đổi khóa và hai khoản bằng nhau cùng phút. Kiểm tra chỉ lần duyệt mới làm thay đổi số liệu. Giao hàng push tối đa 5 lần, thử lại sau 1, 2, 4 và 8 phút. Mã tag theo giao dịch giúp thay thế lần gửi lại cùng mục. Máy chủ chấp nhận push không đảm bảo người dùng nhìn thấy thông báo.
- Biên dịch bằng `python3 scripts/iphone/build.py /path/to/cherri tmp/unsigned` với Cherri 2.4.0 và cấu hình public đúng dự án. Chỉ ký mẫu sạch bằng Shortcuts trên Mac. Kiểm tra nội dung trước khi phân phối, đặt bản đã ký tại `public/SideKick-Auto.shortcut`, rồi đặt `SIDEKICK_REVIEW_AUTO=1` khi đóng gói. Không đổi liên kết sang file chưa ký. Kiểm tra thực tế trên từng ngân hàng trước khi công bố hỗ trợ.
- Khi gặp sự cố, tắt phân phối mẫu mới, giữ API nhận cả hai phiên bản. Có thể tạm ngừng cron thử lại để xử lý lỗi push. Không phục hồi logic tự ghi, không khôi phục ràng buộc duy nhất cũ lên dữ liệu mới và không xóa Hộp thư. Khi cần tắt chế độ thiết bị bằng `SIDEKICK_DEVICE_WORKSPACE=0`, thông báo cho người dùng sao lưu trước vì chế độ này sẽ tạm ẩn dữ liệu thiết bị.
