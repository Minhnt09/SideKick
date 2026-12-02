# Trạng thái phát hành SideKick

Tài liệu hiện hành, cập nhật 02/12/2026. Các báo cáo trước ngày này hoặc các ảnh phase/v0.2 là lịch sử; không dùng chúng để suy ra trạng thái hiện tại.

## Môi trường đang phục vụ

URL chính: https://sidekick-vn.vercel.app. Production đã dùng tài khoản Supabase, đăng ký email dùng ngay, Google chưa bật. Những sửa đổi readiness trong workspace cần được kiểm tra và phát hành mới có hiệu lực trên URL này. Việc có CI trong mã nguồn chưa có nghĩa GitHub đã chạy thành công.

## Thay đổi readiness

- Bỏ bản nháp xóa đúng scope và vô hiệu hóa kết quả lưu cũ trên editor; không khôi phục/tự lưu lại Note đã bỏ.
- Validation bản ghi thống nhất giới hạn ID 512, revision PostgreSQL integer, ngày/năm và ký tự rỗng; kiểm tra lại cả lúc commit import, trước ghi dữ liệu/hàng đợi.
- Máy chủ từ chối dữ liệu: giữ hàng đợi, hiện lựa chọn phục hồi, xuất bản sao trước lựa chọn. Không bỏ riêng lệnh lỗi vì các lệnh sau có thể phụ thuộc vào nó. Giữ bản local không hợp lệ bị từ chối nguyên tử; người dùng có thể lấy bản máy chủ rồi sửa/nhập lại bản sao.
- Recovery hoạt động với phiên cùng/khác tài khoản và khách; chỉ mở đổi mật khẩu sau xác minh, giữ link qua reload trước xác minh, dọn URL sau thành công.
- Note mobile thu gọn trạng thái trống; màn import/xung đột hiển thị nội dung và thời gian, JSON nằm trong chi tiết kỹ thuật.
- Hướng dẫn dữ liệu có đường dẫn từ Tài khoản/Sao lưu; không công bố thời hạn backup chưa xác nhận.

## Bổ sung sau review toàn project ngày 02/12

- Mở/chỉnh sửa/xếp lịch bản ghi khác đều đi qua bảo vệ nháp; lưu nháp rồi mở lại bản mới nhất để tránh stale revision.
- Xóa ghi chú đang mở xóa cả draft; hủy hộp thoại xóa bằng nút hoặc Escape khôi phục autosave. Lỗi ghi vẫn giữ nội dung và thông báo để thử lại chủ động.
- Bỏ giới hạn nhập JSON 10 MB; nhập lớn được phân lệnh theo giới hạn server trong cùng giao dịch local, rollback toàn bộ nếu enqueue lỗi. Retry mất mạng không tạo lệnh trùng.
- So sánh xung đột hiển thị giờ/màu/nhóm chi và tên các trường khác nhau; thêm lối vào Sao lưu trong menu tài khoản, phân biệt lưu trên thiết bị với đã đồng bộ.
- Sửa kiểm thử resize và đồng hồ giả PWA theo trạng thái giao diện/worker thực tế.
- Có workflow backup hằng ngày R2, giữ 7 bản ngày + 4 bản tuần, kiểm checksum tải lại trước retention; [hướng dẫn Secrets, email và restore](11-backup-va-restore.md). Chưa có secrets trong repository, chưa chạy lên R2.

## Kiểm tra và phát hành

`npm run lint`, `npm run test:core`, `npm test -- --watch=false`, `npm run build`, `npm run test:release-ui`, `npm run test:database`, `npm run test:database-sync`, `npm run test:accounts:modes`, `npm run test:account-pwa`, `npm run test:staging-tools`.

Chạy database/PWA riêng với runner đổi mode Auth. `test:release-ui` kiểm các hành trình hiện hành và PWA; `test:e2e` còn giữ bộ ảnh/bố cục các phase cũ. Không xóa bộ cũ hay gọi bộ đầy đủ đã xanh khi chỉ chạy release-ui. Các assertion dựa trên sidebar hai tab, Note đóng form khi lưu, hoặc lưới 00:00–24:00 cần được chuyển đổi theo thiết kế hiện tại. Kết quả thực tế của lượt sửa đặt trong báo cáo readiness đi kèm.

CI chỉ dùng fixture local và không tự deploy. Trước rollout đối chiếu artifact/commit đã kiểm tra, kiểm thử preview trên backend đúng cấu hình, rồi kiểm tra URL chính sau phát hành. Không reset database Production.

## Các mốc còn cần bằng chứng bên ngoài máy phát triển

| Mốc | Điều kiện đóng | Hiện trạng |
| --- | --- | --- |
| Thiết bị thật | Safari/iPhone PWA và Chrome/Android: offline, bàn phím, đóng/mở, cập nhật, hai thiết bị | Chưa có thiết bị thật trong phiên làm việc |
| Backup định kỳ | Đích lưu, mã hóa/quyền đọc, lịch, thời gian giữ, RPO/RTO và người chịu trách nhiệm | Đã chọn R2, 7 ngày + 4 tuần; code xong, còn secrets và lần chạy thật |
| Restore hosted riêng | Nguồn/đích riêng, đăng nhập sau restore, dữ liệu + receipt + tombstone + RLS A/B | Local restore không thay thế mốc này |
| Cảnh báo thực nhận | Kênh nhận đã cấu hình; sự kiện thử tới đúng người nhận, có xác nhận | Đã chọn email GitHub Actions; còn bật nhận và thử lỗi thực nhận |

Không đánh dấu các mốc trên đạt chỉ vì unit/E2E local đạt.

## Quy trình backup và diễn tập

Thực hiện theo [hướng dẫn backup/restore](11-backup-va-restore.md). Bản sao chứa Auth, public/private, schema, ACL/RLS, receipts và tombstones; JSON cá nhân không thay thế backup máy chủ. Giữ 7 bản ngày thành công và 4 bản tuần thành công, dùng bucket private và secrets.

Phải thử tải bản từ R2 và restore ít nhất một lần. Local đã có kiểm thử dữ liệu, receipts, revisions và RLS bằng database tạm; hosted restore riêng và kiểm đăng nhập vẫn còn thiếu. Ghi thời điểm snapshot/restore, checksum, thời gian hoàn thành và kết quả, không ghi thông tin riêng tư. Email Actions chỉ báo run thất bại; việc lịch không chạy cần kiểm tra tuổi backup hoặc giám sát độc lập.

## Xử lý hàng đợi không hợp lệ trên thiết bị

Xuất JSON và xác nhận file tải về trước. Giữ nguyên bản gốc; sửa một bản sao: ID tối đa 512 ký tự, revision 1–2147483647, không có ký tự rỗng; mỗi ID chỉ xuất hiện một lần trong bảng. Với ID dài, đổi sang ID mới nhất quán trong bản sao (ID không phải UUID bắt buộc). Sau khi chọn dùng máy chủ cho toàn bộ lệnh chờ, nhập bản sao đã sửa; đối chiếu từng xung đột và đợi “Đã đồng bộ”. Không xóa IndexedDB hoặc tự bỏ một lệnh khỏi outbox.

## Kết quả kiểm tra lượt sửa 02/12

Lint và production build đạt. Core 137, Angular 25, release UI 69 hành trình (62 Chromium/WebKit + 7 PWA; PWA được chạy lại sau sửa clock), database 15, database-sync 7, tài khoản 52 qua ba mode, account-PWA 2, staging-tools 17, backup tooling 5 đạt. Bộ historical `test:e2e` không được chạy toàn bộ; không xem các con số này là chứng minh không còn lỗi.

Đã xem ảnh giao diện sáng/tối trên viewport điện thoại và desktop; không thay thế nghiệm thu thiết bị thật. Các thay đổi vẫn ở workspace, chưa phát hành lên URL production. Chi tiết có trong [bằng chứng kiểm thử](reviews/readiness-fixes-20261202.json).
