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
