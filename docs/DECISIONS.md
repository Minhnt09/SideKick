# Quyết định triển khai giai đoạn 1

| Mục | Lựa chọn | Lý do |
|---|---|---|
| Công cụ kiểm tra a–c | Thiết lập ba lệnh kiểm tra cùng lúc trước commit đầu | Mỗi commit cần chạy đủ bốn lệnh theo yêu cầu |
| Vitest | Angular chạy test trong src qua ng test. Lõi chạy tests/core qua vitest.core.config.ts | Hai tập file riêng tránh tải TestBed trong Node |
| Giao diện giai đoạn 1 | Danh sách và form nhập tay theo từng phần | Lưới lịch thuộc giai đoạn 2 |
| Hoàn tác | Có nút trên thông báo ngay khi nối form | Đủ kiểm thử xóa Note và hoàn tác trong tiêu chí giai đoạn 1 |
